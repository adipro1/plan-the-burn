import { type CSSProperties, useEffect, useMemo } from 'react';
import { ROCKET_JOBS, SPACE } from '../../data/company/rockets.ts';
import { flightOfReport } from '../../game/company/rocket/agency.ts';
import { learnedInFlight } from '../../game/company/rocket/faults.ts';
import { LOST, hangarOf, type RocketReport } from '../../game/company/rocket/hangar.ts';
import { adviceFor } from '../../game/company/rocket/preview.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { ownFilm } from '../../render/land/own/schedule.ts';
import { closeOwnResult } from '../../state/ownFlight.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { rocketText } from '../../text/rocket.ts';
import { ownFlightText as text } from '../../text/own-flight.ts';
import { play } from '../agency/effects.ts';
import { climbed, climbedOf, million } from '../format.ts';
import { FreshPatches } from './FreshPatches.tsx';
import { FiringResult } from './OwnFiring.tsx';
import { enlarged } from '../land/scale.ts';
import { MainButton } from '../MainButton.tsx';

/** What a flight was, in the fewest words. Higher than ever counts only if it came back whole. */
export function verdictOf(
  report: RocketReport,
  hard = false,
): {
  readonly title: string;
  readonly good: boolean;
  readonly record: boolean;
} {
  const { end, highest, success, record, job } = report;
  const { title } = text;
  if (end === 'orbit' && success) return { title: title.orbit, good: true, record };
  if (LOST.includes(end) || end === 'wrong-orbit')
    return { title: title.lost(end), good: false, record: false };
  if (!success && job !== null) return { title: title.short, good: false, record };
  if (!success && highest < 1) return { title: title.short, good: false, record: false };
  if (highest >= SPACE) return { title: title.space, good: true, record };
  return { title: record ? title.record : hard ? title.hard : title.back, good: true, record };
}

/** Why it went wrong and the one change that helps, from the same calculation. */
function causeOf(report: RocketReport) {
  const flight = flightOfReport(report);
  const broken = flight.failures.length > 0;
  // A test flight counts as flown at any height. Something that broke still wants to be said.
  const advice = adviceFor(report.plan, broken ? { ...flight, delivered: false } : flight);
  if (advice) return advice;
  const wanted = report.job === null ? 0 : (ROCKET_JOBS[report.job]?.height ?? 0);
  return report.highest < wanted ? { problem: 'too-low', change: 'longer-tank' } : null;
}

/** The height that is still ahead: the one of the job, or space as long as nobody was there. */
function goalAhead({ job, highest, end }: RocketReport, best: number) {
  if (end === 'no-liftoff' || end === 'orbit') return null;
  const height = job === null ? SPACE : (ROCKET_JOBS[job]?.height ?? 0);
  if (job === null && best >= SPACE) return null;
  return highest < height ? { height, name: job === null ? text.toSpace : text.toJob } : null;
}

/** What came of a flight of an own rocket. */
export function OwnResult({ report, stage }: { report: RocketReport; stage: LandStage }) {
  // One that comes down with its engines on has no parachute left to open.
  const hard = useMemo(() => ownFilm(flightOfReport(report)).loss === 'impact', [report]);
  const { title, good, record } = verdictOf(report, hard);
  const cause = good && report.failures.length === 0 ? null : causeOf(report);
  const { highest, pay, job, end } = report;
  const company = useAgency((s) => s.company);
  const hangar = company && hangarOf(company);
  const goal = goalAhead(report, hangar?.highest ?? 0);
  // Only what the rules have really counted.
  const safer = [...new Set(report.plan.stages.map(({ engine }) => engine))].find((engine) =>
    learnedInFlight(hangar?.engines[engine]),
  );
  useEffect(() => {
    stage.cover(400 * enlarged(), 0);
    if (!good) return () => stage.cover(0, 0);
    const timer = setTimeout(() => play('stamp'), 420);
    return () => {
      clearTimeout(timer);
      stage.cover(0, 0);
    };
  }, [stage, good]);
  useEffect(() => {
    if (pay <= 0) return undefined;
    const timer = setTimeout(() => play('coin'), 900);
    return () => clearTimeout(timer);
  }, [pay]);
  const leave = () => stage.home(closeOwnResult);
  return (
    <dialog open aria-label={title} className="outcome own-result land-sheet m-0 ml-auto text-text">
      <h1 className="text-2xl">{title}</h1>
      {end !== 'no-liftoff' && (
        <p className="own-height" data-good={good || undefined}>
          <span>{text.highest}</span>
          <strong>{climbed(highest)}</strong>
          {record && <em>{text.record}</em>}
          {goal && (
            <span className="own-climb">
              <i style={{ '--way': Math.min(1, highest / goal.height) } as CSSProperties} />
              <b>{climbedOf(highest, goal.height)}</b>
              <small>{goal.name}</small>
            </span>
          )}
        </p>
      )}
      <FreshPatches report={report} />
      {cause && (
        <div className="own-cause">
          <p>{text.problems[cause.problem]}</p>
          <p>
            <span>{text.helps}</span>
            <b>{text.changes[cause.change]}</b>
          </p>
        </div>
      )}
      {pay > 0 ? (
        <p className="outcome-money">
          <strong>{million(pay)}</strong>
          {text.paid}
        </p>
      ) : (
        <p className="mt-4 text-muted">{job === null ? text.test : text.unpaid}</p>
      )}
      {safer && <p className="own-learned">{text.safer(rocketText.engines[safer] ?? safer)}</p>}
      <div className="outcome-buttons">
        <MainButton onClick={leave}>{text.home}</MainButton>
      </div>
    </dialog>
  );
}

/** The card as soon as the film is over, or again after loading a game that was left with it. */
export function OwnOutcome({ stage }: { stage: LandStage }) {
  const own = useAgency((s) => s.own);
  const fired = useAgency((s) => s.firing);
  const firing = fired?.rocket.firings?.at(-1);
  if (fired?.step === 'result' && firing)
    return <FiringResult rocket={fired.rocket} firing={firing} stage={stage} />;
  return own?.step === 'result' ? <OwnResult report={own.report} stage={stage} /> : null;
}
