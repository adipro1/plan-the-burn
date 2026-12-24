import { useEffect, useRef } from 'react';
import { EARTH } from '../../data/bodies.ts';
import type { Mission } from '../../data/company/missions.ts';
import { CASES } from '../../data/company/troubles.ts';
import { damages, progress } from '../../game/company/contracts.ts';
import { IDLE } from '../../game/company/flightPlan.ts';
import { INSURANCE } from '../../game/company/flight.ts';
import { openJobs } from '../../game/company/guide.ts';
import { goalOfFlight } from '../../game/company/journey.ts';
import { levelOf, ownPlots } from '../../game/company/land.ts';
import { people } from '../../game/company/people.ts';
import type { Company, FlightReport } from '../../game/company/state.ts';
import { TESTS } from '../../game/company/workshop.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { open } from '../../state/agencyStore.ts';
import { agencyText } from '../../text/agency.ts';
import { jobsText } from '../../text/crew.ts';
import { flightText } from '../../text/flight.ts';
import { playText } from '../../text/play.ts';
import { MainButton, SideButton } from '../MainButton.tsx';
import { enlarged } from '../land/scale.ts';
import { sendOff } from '../agency/carry.ts';
import { GoalReached } from '../agency/JourneyMark.tsx';
import { Patch } from '../agency/Patch.tsx';
import { play } from '../agency/effects.ts';
import { useCompany } from '../agency/parts.tsx';
import { duration, km, kmPerHour, million } from '../format.ts';

interface Cure {
  readonly name: string;
  readonly go: () => void;
}

/** What would have helped, as a button that goes there. */
function cureOf(company: Company, stage: LandStage, cause: string | undefined): Cure | null {
  const cure = cause === undefined ? undefined : CASES[cause]?.cure;
  const { cures } = flightText.result;
  if (cure === undefined) return null;
  if (cure === 'crew')
    return people(company, 'operations') > 2
      ? null
      : { name: cures.crew, go: () => open('people') };
  const owned = levelOf(company, 'tests');
  const centre = company.buildings.find(({ kind }) => kind === 'tests');
  if (owned >= TESTS[cure].level) return { name: cures[cure], go: () => open('craft') };
  if (centre)
    return {
      name: cures.enlarge,
      go: () => {
        open('build', { plot: centre.plot });
        stage.visit(centre.plot);
      },
    };
  const free = ownPlots(company).some(
    (plot) => !company.buildings.some((one) => one.plot === plot),
  );
  return free ? { name: cures.build, go: () => open(null, { placing: 'tests' }) } : null;
}

/** What came of it: the patch goes onto the wall and the money comes in. The satellite stays in view. */
export function Outcome({
  report,
  mission,
  stage,
  flown,
  onClose: closeCard,
}: {
  report: FlightReport;
  mission: Mission;
  stage: LandStage;
  flown: boolean;
  onClose: (then: (() => void) | null) => void;
}) {
  const onClose = (then: (() => void) | null) => {
    sendOff();
    closeCard(then);
  };
  const company = useCompany();
  const text = flightText.result;
  const { outcome, pay, cause, saved, solved, choice } = report;
  const silent = choice === IDLE;
  const lost = outcome === 'lost';
  const first = outcome === 'success' && company.reports.length === 1;
  const craft = company.crafts.find((one) => one.id === report.craft);
  const contract = company.contracts.find((one) => one.id === craft?.contract);
  const own =
    lost || mission.ownIncome === null
      ? undefined
      : company.satellites.filter((one) => one.design === craft?.design).at(-1);
  const amount = lost && craft?.insured ? craft.cost * INSURANCE.pays : pay;
  const damage = lost
    ? damages(company, (mission.penalty?.money ?? 0) + (contract?.penalty ?? 0))
    : 0;
  const cure = lost ? cureOf(company, stage, cause) : null;
  const goal = goalOfFlight(company, report);
  const { done, needed } = progress(company, mission);
  const again = lost && contract !== undefined && openJobs(company).includes(contract);
  // The satellite moves out from under the card.
  useEffect(() => {
    if (!flown) return undefined;
    stage.cover(400 * enlarged(), 0);
    return () => stage.cover(0, 0);
  }, [stage, flown]);
  useEffect(() => {
    if (lost) return undefined;
    const timer = setTimeout(() => play('stamp'), 780);
    return () => clearTimeout(timer);
  }, [lost]);
  return (
    <dialog
      open
      aria-label={first ? text.titles.first : text.titles[outcome](mission.key)}
      className="outcome land-sheet m-0 ml-auto text-text"
    >
      <span
        className="outcome-patch"
        data-stamped={lost ? undefined : ''}
        data-lost={lost ? '' : undefined}
      >
        <Patch mission={mission.key} size={124} />
      </span>
      <h1 className="text-2xl">{first ? text.titles.first : text.titles[outcome](mission.key)}</h1>
      {saved && (
        <p className="mt-2 font-semibold text-go">{report.alone ? text.savedAlone : text.saved}</p>
      )}
      {lost ? (
        <p className="mt-2">
          {text.learned[solved ?? 'skipped']} {again && text.again}
          {report.untested && <span className="mt-2 block text-danger">{playText.untested}</span>}
        </p>
      ) : (
        flown && !saved && !silent && <Orbit stage={stage} />
      )}
      {silent && (
        <p className="mt-2 font-semibold text-danger">
          {outcome === 'success' ? text.lucky : text.asleep}
        </p>
      )}
      {outcome === 'partial' && <p className="mt-2 text-muted">{text.stands}</p>}
      {amount > 0 ? (
        <p className="outcome-money">
          <CountUp to={amount} />
          {lost ? text.insurance : text.pay}
        </p>
      ) : (
        <p className={`mt-4 ${damage > 0 ? 'text-danger' : 'text-muted'}`}>
          {damage > 0 ? jobsText.noPay(million(damage)) : text.none}
        </p>
      )}
      {needed > 1 && !lost && (
        <p className="mt-3 font-semibold">{agencyText.jobs.progress(done, needed)}</p>
      )}
      {own && <p className="mt-3 text-muted">{text.own(million(own.income))}</p>}
      {goal && <GoalReached company={company} goal={goal} />}
      <div className="outcome-buttons">
        {cure ? (
          <>
            <MainButton onClick={() => onClose(cure.go)}>{cure.name}</MainButton>
            <SideButton onClick={() => onClose(null)}>{flown ? text.home : text.goOn}</SideButton>
          </>
        ) : (
          <MainButton onClick={() => onClose(null)}>{flown ? text.home : text.goOn}</MainButton>
        )}
      </div>
    </dialog>
  );
}

/** Millions that run up, as on an old till. */
function CountUp({ to }: { to: number }) {
  const element = useRef<HTMLElement>(null);
  useEffect(() => {
    const begin = performance.now() + 1050;
    let frame = 0;
    let rung = false;
    const step = (now: number) => {
      const share = Math.min(1, Math.max(0, (now - begin) / 900));
      if (share > 0 && !rung) {
        rung = true;
        play('pay');
      }
      if (element.current) element.current.textContent = million(to * (1 - (1 - share) ** 3));
      if (share < 1) frame = requestAnimationFrame(step);
      else play('coin');
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <strong ref={element}>{million(0)}</strong>;
}

function Orbit({ stage }: { stage: LandStage }) {
  const { altitude, orbitalSpeed } = stage.launch.state(stage.launch.end);
  const round = 2 * Math.PI * Math.sqrt((EARTH.radius + altitude) ** 3 / EARTH.mu);
  return (
    <p className="mt-2">
      {flightText.result.orbit(km(altitude), kmPerHour(orbitalSpeed), duration(round))}
    </p>
  );
}
