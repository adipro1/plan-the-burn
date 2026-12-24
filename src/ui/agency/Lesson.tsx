import { BUILDINGS } from '../../data/company/buildings.ts';
import { FIRST_MISSION, findMission } from '../../data/company/missions.ts';
import { HOME } from '../../data/land.ts';
import { payOf, openOffers, sign } from '../../game/company/contracts.ts';
import { launch, launchOffer } from '../../game/company/flight.ts';
import {
  applicantsFor,
  hireFirstTeam,
  type Lesson as LessonStep,
  lessonOf,
} from '../../game/company/guide.ts';
import { placeBuilding } from '../../game/company/land.ts';
import type { Company } from '../../game/company/state.ts';
import { doIt, open, useAgency } from '../../state/agencyStore.ts';
import { leaderName, lessonText as text, refusalText } from '../../text/agency.ts';
import { MainButton } from '../MainButton.tsx';
import { million } from '../format.ts';
import { Badge } from './Badge.tsx';
import { useCompany, WorkBar } from './parts.tsx';
import { Talk } from './Talk.tsx';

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
  const why = useAgency((s) => s.why);
  const step = lessonOf(company);
  if (!step) return null;
  return (
    <section key={step} className="guide land-sheet pops" aria-live="polite">
      <Steps step={step} />
      <Task step={step} company={company} />
      {why && <p className="px-5 pb-4 text-danger">{refusalText(why)}</p>}
    </section>
  );
}

export function Steps({ step }: { step: LessonStep }) {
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
      const { pay } = findMission(FIRST_MISSION);
      const { now, later } = payOf(offer ?? { mission: FIRST_MISSION, pay });
      return (
        <Ask title={text.job.title} about={text.job.text(million(now), million(later))}>
          <MainButton onClick={() => offer && doIt(sign(offer.id))}>{text.job.button}</MainButton>
        </Ask>
      );
    }
    case 'team':
      return (
        <div className="px-5 py-4">
          <h1 className="text-xl">{text.team.title}</h1>
          <p>{text.team.text}</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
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
        </div>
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
    <Talk title={title} text={about}>
      <div className="mt-3 pb-1">{children}</div>
    </Talk>
  );
}

function Wait({ name, left }: { name: string; left: number }) {
  return (
    <Talk title={name}>
      <WorkBar name={name} left={left} />
    </Talk>
  );
}
