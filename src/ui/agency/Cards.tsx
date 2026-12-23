import type { ReactNode } from 'react';
import { EARTH } from '../../data/bodies.ts';
import { findMission } from '../../data/company/missions.ts';
import { INSURANCE } from '../../game/company/flight.ts';
import { openJobs } from '../../game/company/guide.ts';
import type { FlightReport, Notice } from '../../game/company/state.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { closeAlert, isWaiting, open, useAgency } from '../../state/agencyStore.ts';
import {
  agencyText,
  faultText,
  noticeText,
  testMissed,
  testWouldHaveFound,
} from '../../text/agency.ts';
import { jobsText } from '../../text/crew.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { duration, km, kmPerHour, million } from '../format.ts';
import { craftName } from './names.ts';
import { RescueList } from './RescueList.tsx';
import { Facts, useCompany } from './parts.tsx';

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <dialog
      open
      aria-label={title}
      className="guide land-sheet pops m-0 max-h-[calc(100dvh-6rem)] overflow-y-auto px-6 py-5 text-text"
    >
      <h1 className="text-2xl">{title}</h1>
      {children}
    </dialog>
  );
}

/** Something has happened and time waits until the player has seen it. */
export function AlertCard({ notice }: { notice: Notice }) {
  const { title, text } = noticeText(notice);
  const goOn = () => {
    closeAlert(notice);
    const { company } = useAgency.getState();
    // Time goes on only if there is nothing else for the player to do.
    useAgency.setState({ running: company !== null && isWaiting(company) });
  };
  const look = {
    'test-done': 'craft',
    'research-done': 'research',
    'deadline-missed': 'jobs',
  } as const;
  const screen = look[notice.kind as keyof typeof look];
  return (
    <Card title={title}>
      <p className="mt-2">{text}</p>
      {notice.kind === 'milestone-reached' && <ChapterEnd />}
      <div className="mt-5 flex gap-3">
        {screen && (
          <MainButton
            onClick={() => {
              closeAlert(notice);
              open(screen);
            }}
          >
            {agencyText.look}
          </MainButton>
        )}
        {screen ? (
          <SideButton onClick={goOn}>{agencyText.goOn}</SideButton>
        ) : (
          <MainButton onClick={goOn}>{agencyText.goOn}</MainButton>
        )}
      </div>
    </Card>
  );
}

const count = (list: readonly unknown[]) => String(list.length);

/** What the player has done in this chapter. */
function ChapterEnd() {
  const { day, reports, contracts, satellites, name } = useCompany();
  const text = agencyText.chapter;
  return (
    <div className="mt-4">
      <Facts
        list={[
          [text.since(name), agencyText.days(day)],
          [text.flights, count(reports)],
          [text.lost, count(reports.filter(({ outcome }) => outcome === 'lost'))],
          [text.jobs, count(contracts.filter(({ stage }) => stage === 'done'))],
          [text.own, count(satellites.filter(({ until }) => until > day))],
        ]}
      />
      <p className="mt-4">{text.next}</p>
    </div>
  );
}

export function RescueCard() {
  const text = agencyText.rescue;
  return (
    <Card title={text.title}>
      <p className="mt-2 mb-4">{text.text}</p>
      <RescueList />
    </Card>
  );
}

export function LaunchCard({
  craft: id,
  onWatch,
  onSkip,
}: {
  craft: number;
  onWatch: () => void;
  onSkip: () => void;
}) {
  const company = useCompany();
  const craft = company.crafts.find((one) => one.id === id);
  const text = agencyText.launch;
  return (
    <Card title={text.title}>
      <p className="mt-2">{text.text(craft ? craftName(company, craft) : '')}</p>
      <div className="mt-5 flex gap-3">
        <MainButton onClick={onWatch}>{text.watch}</MainButton>
        {/* The first launch is the moment that everything before was for. */}
        {company.reports.length > 0 && <SideButton onClick={onSkip}>{text.skip}</SideButton>}
      </div>
    </Card>
  );
}

/** What came of a flight, and why. */
export function ResultCard({
  report,
  stage,
  flown,
  onClose,
}: {
  report: FlightReport;
  stage: LandStage;
  /** The player has watched it, so the numbers of the flight belong to it. */
  flown: boolean;
  onClose: () => void;
}) {
  const company = useCompany();
  const text = agencyText.result;
  const { outcome, fault, test, pay } = report;
  const first = outcome === 'success' && company.reports.length === 1;
  const craft = company.crafts.find((one) => one.id === report.craft);
  const contract = company.contracts.find((one) => one.id === craft?.contract);
  const mission = contract ? findMission(contract.mission) : null;
  const own = company.satellites.filter((one) => one.design === craft?.design).at(-1);
  const facts: (readonly [string, string])[] = [
    [
      text.pay,
      pay > 0
        ? million(pay)
        : mission?.penalty && outcome === 'lost'
          ? jobsText.noPay(million(mission.penalty.money))
          : text.noPay,
    ],
  ];
  if (outcome === 'lost' && craft?.insured)
    facts.push([text.insurance, million(craft.cost * INSURANCE.pays)]);
  return (
    <Card title={first ? text.titles.first : text.titles[outcome]}>
      {outcome === 'lost' ? <p className="mt-2">{text.lost}</p> : flown && <Orbit stage={stage} />}
      {fault && (
        <>
          <h2 className="mt-4 font-medium">{text.why}</h2>
          <p>
            {faultText(fault.kind)}{' '}
            {test && (craft?.tests.includes(test) ? testMissed(test) : testWouldHaveFound(test))}
          </p>
          <p className="mt-1 text-muted">
            {text.learned} {outcome === 'lost' && text.trust}
          </p>
        </>
      )}
      {outcome === 'success' && !first && <p className="mt-3">{text.proven}</p>}
      <div className="mt-4">
        <Facts list={facts} />
      </div>
      {mission?.ownIncome != null && outcome !== 'lost' && own && (
        <p className="mt-3">{text.own(million(own.income))}</p>
      )}
      {outcome === 'lost' && contract && openJobs(company).includes(contract) && (
        <p className="mt-3">{text.again}</p>
      )}
      <div className="mt-5">
        <MainButton onClick={onClose}>{flown ? text.home : agencyText.goOn}</MainButton>
      </div>
    </Card>
  );
}

function Orbit({ stage }: { stage: LandStage }) {
  const { altitude, orbitalSpeed } = stage.launch.state(stage.launch.end);
  const round = 2 * Math.PI * Math.sqrt((EARTH.radius + altitude) ** 3 / EARTH.mu);
  return (
    <p className="mt-2">
      {agencyText.result.orbit(km(altitude), kmPerHour(orbitalSpeed), duration(round))}
    </p>
  );
}
