import { useState } from 'react';
import { BUILDINGS } from '../../data/company/buildings.ts';
import { FIRST_MISSION, findMission } from '../../data/company/missions.ts';
import { HOME } from '../../data/land.ts';
import { ADVANCE, openOffers, sign } from '../../game/company/contracts.ts';
import { launch, launchOffer } from '../../game/company/flight.ts';
import {
  applicantsFor,
  hireFirstTeam,
  type Lesson as LessonStep,
  lessonOf,
  openJobs,
} from '../../game/company/guide.ts';
import { placeBuilding } from '../../game/company/land.ts';
import type { Company } from '../../game/company/state.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { leaderName, lessonText as text, refusalText } from '../../text/agency.ts';
import { MainButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { Badge } from './Badge.tsx';
import { buildDesign, freshName, priceOfPlan } from './plan.ts';
import { SatelliteDrawing } from './SatelliteDrawing.tsx';
import { useCompany, WorkBar } from './parts.tsx';

const PLACE_IN_LIST: Readonly<Record<LessonStep, number>> = {
  hall: 0,
  works: 0,
  job: 1,
  team: 2,
  design: 3,
  making: 4,
  send: 5,
  rocket: 5,
};

export const buildHall = () => doIt(placeBuilding('hall', HOME.hall));

/** The first satellite: one task at a time, and nothing else on the screen. */
export function Lesson() {
  const company = useCompany();
  const screen = useAgency((s) => s.screen);
  const why = useAgency((s) => s.why);
  const step = lessonOf(company);
  if (!step) return null;
  if (step === 'design' && screen === 'craft') return <FirstDesign />;
  return (
    <section className="guide land-sheet" aria-live="polite">
      <Steps step={step} />
      <div className="px-6 py-5">
        <Task step={step} company={company} />
        {why && <p className="mt-3 text-danger">{refusalText(why)}</p>}
      </div>
    </section>
  );
}

function Steps({ step }: { step: LessonStep }) {
  const now = PLACE_IN_LIST[step];
  return (
    <ol className="guide-steps">
      {text.steps.map((name, i) => (
        <li
          key={name}
          data-done={i < now ? '' : undefined}
          aria-current={i === now ? 'step' : undefined}
        >
          {name}
        </li>
      ))}
    </ol>
  );
}

function Task({ step, company }: { step: LessonStep; company: Company }) {
  const [craft] = company.crafts.filter((one) => one.stage !== 'gone');
  const left = (until: number | null | undefined) =>
    Math.max(0, (until ?? company.day) - company.day);
  switch (step) {
    case 'hall':
      return (
        <Ask title={text.hall.title} about={text.hall.text}>
          <MainButton onClick={buildHall}>
            {text.hall.button(million(BUILDINGS.hall[1].cost))}
          </MainButton>
        </Ask>
      );
    case 'works': {
      const works = company.buildings.find((one) => one.kind === 'hall')?.works;
      return <Wait name={text.works} left={left(works?.ready)} />;
    }
    case 'job': {
      const offer = openOffers(company).find((one) => one.mission === FIRST_MISSION);
      const pay = offer?.pay ?? findMission(FIRST_MISSION).pay;
      return (
        <Ask
          title={text.job.title}
          about={text.job.text(million(pay * ADVANCE), million(pay * (1 - ADVANCE)))}
        >
          <MainButton onClick={() => offer && doIt(sign(offer.id))}>{text.job.button}</MainButton>
        </Ask>
      );
    }
    case 'team':
      return (
        <>
          <h1 className="text-xl font-medium">{text.team.title}</h1>
          <p>{text.team.text}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {applicantsFor(company, 'assembly')
              .slice(0, 2)
              .map((person) => (
                <Badge
                  key={person}
                  person={person}
                  onChoose={() => doIt(hireFirstTeam(person)) && open('craft')}
                />
              ))}
          </div>
        </>
      );
    case 'design':
      return (
        <Ask title={text.design.title} about={text.design.text}>
          <MainButton onClick={() => open('craft')}>{text.design.button}</MainButton>
        </Ask>
      );
    case 'making': {
      const leader = company.teams.assembly.leader?.person;
      const name =
        craft?.stage === 'parts' || !leader
          ? text.parts
          : text.assembly(leaderName(leader).split(' ')[0] ?? '');
      return <Wait name={name} left={left(craft?.until)} />;
    }
    case 'send': {
      if (!craft) return null;
      const offer = launchOffer(company, craft);
      return (
        <Ask title={text.send.title} about={text.send.text}>
          <MainButton onClick={() => doIt(launch(craft.id, { insured: false }))}>
            {text.send.button(million(offer.launch + offer.control))}
          </MainButton>
        </Ask>
      );
    }
    case 'rocket':
      return <Wait name={text.rocket} left={left(craft?.until)} />;
  }
}

function Ask({
  title,
  about,
  children,
}: {
  title: string;
  about: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <h1 className="text-xl font-medium">{title}</h1>
      <p className="mt-1">{about}</p>
      <div className="mt-4">{children}</div>
    </>
  );
}

function Wait({ name, left }: { name: string; left: number }) {
  return (
    <>
      <h1 className="text-xl font-medium">{name}</h1>
      <WorkBar name={name} left={left} />
    </>
  );
}

const ORDER = ['antenna', 'battery', 'panels'] as const;
const PARTS = { antenna: 'rod-antenna', battery: 'small-battery', panels: 'fixed-panels' };

/** Three clicks on the drawing, and each one adds a part. */
function FirstDesign() {
  const company = useCompany();
  const why = useAgency((s) => s.why);
  const [parts, setParts] = useState<Record<string, string>>({});
  const spot = ORDER.find((one) => parts[one] === undefined) ?? null;
  const plan = { body: 'small-satellite', parts };
  const { total } = priceOfPlan(company, plan, 'standard');
  const fit = () => {
    if (spot) setParts({ ...parts, [spot]: PARTS[spot] });
  };
  const order = () => {
    const [contract] = openJobs(company);
    if (contract && doIt(buildDesign(plan, freshName(company, contract), contract.id, 'standard')))
      open(null);
  };
  const [line, button] = spot
    ? (text.design.parts[spot] ?? ['', ''])
    : [text.design.done, text.design.order(million(total))];
  return (
    <section className="guide land-sheet" aria-live="polite">
      <Steps step="design" />
      <div className="blueprint px-20 pt-5 pb-4">
        <SatelliteDrawing
          parts={parts}
          spots={ORDER}
          chosen={null}
          now={spot}
          onChoose={(chosen) => chosen === spot && fit()}
        />
      </div>
      <div className="flex min-h-21 items-center justify-between gap-6 px-6 py-4">
        <div>
          <h1 className="text-xl font-medium">{line}</h1>
          {why && <p className="text-danger">{refusalText(why)}</p>}
        </div>
        <span className="shrink-0">
          <MainButton onClick={spot ? fit : order}>{button}</MainButton>
        </span>
      </div>
    </section>
  );
}
