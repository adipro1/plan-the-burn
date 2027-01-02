import { chapterThreeText } from '../../text/chapter-three.ts';
import { type CSSProperties, Suspense, lazy, useEffect, useMemo } from 'react';
import { LAST_JOB, ROCKET_JOBS, SPACE } from '../../data/company/rockets.ts';
import { GUEST_JOB, LIVE_JOB, SUPPLY_JOB } from '../../data/company/orbital.ts';
import { flightOfReport } from '../../game/company/rocket/agency.ts';
import { HALVES, halfOfJob } from '../../data/company/europa.ts';
import { kindOfJob } from '../../data/company/mars.ts';
import type { Company } from '../../game/company/state.ts';
import type { Voyage } from '../../game/company/mars/state.ts';
import { FIRST_HUMAN } from '../../game/company/moonway.ts';
import { learnedInFlight } from '../../game/company/rocket/faults.ts';
import { LOST, hangarOf, type RocketReport } from '../../game/company/rocket/hangar.ts';
import type { ComebackEnd } from '../../game/company/rocket/comeback.ts';
import type { CrewEnd } from '../../game/company/rocket/crewFlight.ts';
import type { HomeEnd } from '../../game/company/rocket/home.ts';
import { goalOf } from '../../game/company/rocket/design.ts';
import { adviceFor } from '../../game/company/rocket/preview.ts';
import type { RocketFlight } from '../../sim/rocketAscent.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import { ownFilm } from '../../render/land/own/schedule.ts';
import { EARTH } from '../../data/bodies.ts';
import { closeOwnResult } from '../../state/ownFlight.ts';
import { open, useAgency } from '../../state/agencyStore.ts';
import { firstName } from '../../text/astronauts.ts';
import { crewText } from '../../text/crewFlight.ts';
import { rocketText } from '../../text/rocket.ts';
import { homeText } from '../../text/home.ts';
import { moonEndText, moonTitle } from '../../text/moon.ts';
import { comebackText } from '../../text/comeback.ts';
import { TOUCH } from '../../game/company/rocket/meet.ts';
import { europaLandText } from '../../text/europa-land.ts';
import { endText, endTitle, meetText } from '../../text/meet.ts';
import { ownFlightText as text } from '../../text/own-flight.ts';
import { play } from '../agency/effects.ts';
import { climbed, climbedOf, date, duration, kg, million } from '../format.ts';
import { Portrait } from '../astronauts/looks.tsx';
import { DummyFace } from './DummyFace.tsx';
import { forgetCrew } from './crewScene.ts';
import { StationPage } from './ChapterEnd.tsx';
import { FreshPatches } from './FreshPatches.tsx';
import { FiringResult } from './OwnFiring.tsx';
import { SmallEarth } from '../land/SmallEarth.tsx';
import { enlarged } from '../land/scale.ts';
import { MainButton, SideButton } from '../MainButton.tsx';

const FirstHuman = lazy(() => import('./FirstHuman.tsx'));
const MoonwalkResult = lazy(() => import('./MoonwalkResult.tsx'));

/** What later flights bring along. Reports of old games know none of it. */
type Told = RocketReport & {
  /** M that the client has paid with the signature. */
  readonly advance?: number;
  /** An own satellite was on board. */
  readonly craft?: number;
  readonly seats?: readonly { readonly pay: number }[];
  readonly refund?: number;
  readonly full?: true;
};

/** Either half of the ship to Europa may go first. With the second one they meet. */
function halfUpText(job: string | null, company: Company | null): readonly [string, string] | null {
  const words = europaLandText.up[job ?? ''];
  if (!words) return null;
  const both = HALVES.every(
    (half) => half === halfOfJob(job) || company?.europa?.up[half] !== undefined,
  );
  return both ? [words[0], europaLandText.upBoth] : words;
}

/** What came of the part after the climb, in a few words and in one sentence. */
function storyOf(phase: RocketReport['phase']): readonly [string, string] | null {
  if (!phase?.end) return null;
  if (phase.kind === 'home') return homeText.story[phase.end.story];
  if (phase.kind === 'crew')
    return (phase.plan.crew.length > 0 ? crewText.story : crewText.dummy)[phase.end.story];
  if (phase.kind === 'moon') return [moonTitle(phase.end), moonEndText(phase.end)];
  // Its words come with its own card.
  if (phase.kind === 'moonwalk') return null;
  const { plan, end } = phase;
  return [endTitle(plan.kind, plan.leg, end), endText(plan.kind, end, plan.leg)];
}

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
  const { phase } = report;
  if (phase?.end)
    return {
      title: storyOf(phase)?.[0] ?? title.phase,
      good: phase.end.outcome !== 'lost',
      record,
    };
  if (end === 'orbit' && success) return { title: title.orbit, good: true, record };
  if (LOST.includes(end) || end === 'wrong-orbit')
    return { title: title.lost(end), good: false, record: false };
  // As high as it was meant to be is not enough for an orbit.
  if (!success && highest >= SPACE && goalOf(report.goal).kind === 'orbit')
    return { title: title.slow, good: false, record };
  if (!success && job !== null) return { title: title.short, good: false, record };
  if (!success && highest < 1) return { title: title.short, good: false, record: false };
  if (highest >= SPACE) return { title: title.space, good: true, record };
  return { title: record ? title.record : hard ? title.hard : title.back, good: true, record };
}

/** Something broke on a flight that did its job. Nothing has to be better then, so it is one line. */
function heldOf({ plan }: RocketReport, { failures }: RocketFlight): string | null {
  const [first] = failures;
  if (!first) return null;
  const stops = failures.filter(({ kind, stage }) => kind === first.kind && stage === first.stage);
  const left = (plan.stages[first.stage]?.count ?? 0) - stops.length;
  return first.kind === 'engine-stop' && left > 0
    ? text.held.engines(stops.length, left)
    : text.held.other(text.problems[first.kind] ?? '');
}

/** Why it went wrong and the one change that helps, from the same calculation. */
function causeOf(report: RocketReport, flight: RocketFlight) {
  const advice = adviceFor(report.plan, flight, report.fired);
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

/** The heights of an orbit, in one number if it is as good as round. */
function heightsOf({ perigee, apogee }: Orbit): string {
  if (apogee - perigee < Math.max(40, perigee * 0.12)) return climbed((perigee + apogee) / 2);
  return `${climbed(perigee).replace(' km', '')} to ${climbed(apogee)}`;
}
type Orbit = NonNullable<RocketFlight['orbit']>;

/** Where it flies now: the ring closes around the Earth, and below it is how high and how fast. */
function InOrbit({ orbit, first }: { orbit: Orbit; first: boolean }) {
  const half = EARTH.radius + (orbit.perigee + orbit.apogee) / 2;
  const every = 2 * Math.PI * Math.sqrt(half ** 3 / EARTH.mu);
  return (
    <div className="own-height own-orbit" data-first={first || undefined}>
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <g transform="scale(0.52)">
          <SmallEarth />
        </g>
        <circle className="own-ring" r="41" pathLength={1} />
        <g className="own-round">
          <circle cy="-41" r="4" />
        </g>
      </svg>
      <span>{text.up.orbit}</span>
      <strong data-long={orbit.apogee >= 1e4 || undefined}>{heightsOf(orbit)}</strong>
      <small>{text.up.round(duration(every))}</small>
      {first && <em>{text.up.first}</em>}
    </div>
  );
}

/** The robot is still there. */
const STANDS: ReadonlySet<string> = new Set(['soft', 'tilted', 'lies', 'hard', 'far']);

/** From the Moon the field at home is a blue dot, and this is how far away it is. */
function OnTheMoon() {
  const { far, farName, farAbout } = chapterThreeText.moon;
  return (
    <div className="own-height own-orbit">
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        <path d="M0-38a38 38 0 010 76 38 38 0 010-76z" fill="#cfd3dc" />
        <path d="M8-37a38 38 0 010 74 46 46 0 000-74z" fill="#9da5b7" />
        <path
          d="M-14-18a8 8 0 010 16 8 8 0 010-16zM4 9a5 5 0 010 10 5 5 0 010-10zM-20 13a3 3 0 010 6 3 3 0 010-6z"
          fill="#aab1c0"
        />
      </svg>
      <span>{farName}</span>
      <strong data-long>{far}</strong>
      <small>{farAbout}</small>
    </div>
  );
}

/** A capsule that has left its orbit again: what its passenger went through. */
function CameDown({ orbit, end }: { orbit: Orbit; end: HomeEnd }) {
  const { down } = text;
  const rows = [
    [down.orbit, heightsOf(orbit)],
    ...(end.push > 0.5 ? [[down.push, homeText.g(end.push)] as const] : []),
    ...(end.touchdown > 0 ? [[down.touch, homeText.line.speed(end.touchdown)] as const] : []),
  ] as const;
  return (
    <dl className="own-rows own-down">
      {rows.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const FACES = {
  proud: 'happy',
  fine: 'happy',
  scared: 'worried',
  hurt: 'worried',
  retired: 'calm',
  lost: 'calm',
} as const;

/** Whoever was on board, and how they are. */
function OnBoard({
  end: { people, push, touchdown },
  found,
  brief = false,
}: {
  end: Pick<CrewEnd, 'people' | 'push' | 'touchdown'>;
  found: CrewEnd['found'];
  /** Only the faces, side by side. */
  brief?: boolean;
}) {
  // Nobody reads numbers beside somebody who did not come back.
  const quiet = brief || people.some(({ fate }) => fate === 'lost');
  const { down } = text;
  return (
    <>
      <ul className="own-people" data-row={brief || undefined}>
        {people.map(({ person, fate }) => (
          <li key={person} data-fate={fate}>
            <Portrait person={person} mood={FACES[fate]} suited={fate === 'proud'} />
            <b>{firstName(person)}</b>
            <small>{crewText.fates[fate]}</small>
          </li>
        ))}
        {people.length === 0 && (
          <li>
            <DummyFace />
            <b>{homeText.name}</b>
          </li>
        )}
      </ul>
      {!quiet && (
        <dl className="own-rows own-down">
          {push > 0.5 && (
            <div>
              <dt>{down.push}</dt>
              <dd>{homeText.g(push)}</dd>
            </div>
          )}
          {touchdown > 0 && (
            <div>
              <dt>{down.touch}</dt>
              <dd>{homeText.line.speed(touchdown)}</dd>
            </div>
          )}
        </dl>
      )}
      {found.map((what) => (
        <p key={what} className="own-learned">
          {crewText.found[what]}
        </p>
      ))}
    </>
  );
}

/** The first stage, which came back or tried to. */
function CameBack({ end: { story, cause, outcome } }: { end: ComebackEnd }) {
  const [title, words] = comebackText.story[story];
  return (
    <div className="own-back" data-good={outcome !== 'lost' || undefined}>
      <span>{comebackText.stage}</span>
      <b>{title}</b>
      <p>{cause ? comebackText.lessons[cause] : words}</p>
    </div>
  );
}

/** What has been set free up there, and what came of the part after it. */
function Delivered({ report, voyage }: { report: Told; voyage: Voyage | null }) {
  const { craft, seats = [], phase, payload, full = false, success } = report;
  if (phase) {
    const line = storyOf(phase)?.[1];
    return line ? <p className="own-free">{line}</p> : null;
  }
  if (!success) return null;
  if (voyage) {
    const { loop, straight } = text.up.leaves;
    const { kind, swings, arrives } = voyage;
    return (
      <p className="own-free">
        {kind === 'asteroid' ? straight(date(arrives)) : loop(date(swings))}
      </p>
    );
  }
  return (
    <>
      {craft !== undefined && <p className="own-free">{text.up.craft}</p>}
      {seats.length > 0 && <p className="own-free">{text.up.seats(seats.length, full)}</p>}
      {craft === undefined && seats.length === 0 && (
        <p className="own-free">{text.up.delivered(kg(payload))}</p>
      )}
    </>
  );
}

/** The money around a flight, in one large line and small ones for what was paid before. */
function Paid({ report }: { report: Told }) {
  const { pay, job, advance = 0, refund = 0, seats = [], craft } = report;
  const fares = refund > 0 ? 0 : seats.reduce((sum, seat) => sum + seat.pay, 0);
  const rows = [
    { name: text.money.before, money: advance },
    { name: text.money.seats, money: fares },
    { name: text.money.refund, money: -refund },
    { name: text.money.owed, money: -(report.owed ?? 0) },
  ].filter(({ money }) => money !== 0);
  // Whoever flies for passengers or a satellite of their own has not flown for nothing.
  const quiet = rows.length > 0 || craft !== undefined || report.end === 'orbit';
  return (
    <>
      {pay > 0 ? (
        <p className="outcome-money">
          <strong>{million(pay)}</strong>
          {text.paid}
        </p>
      ) : (
        !(quiet && (job === null || report.success)) && (
          <p className="mt-4 text-muted">{job === null ? text.test : text.unpaid}</p>
        )
      )}
      {rows.length > 0 && (
        <dl className="own-rows">
          {rows.map(({ name, money }) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd data-less={money < 0 || undefined}>{million(money)}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}

/** What came of a flight of an own rocket. */
export function OwnResult({
  report,
  stage,
  words,
  onLeave,
}: {
  report: RocketReport;
  stage: LandStage;
  /** Title and sentence, where they do not follow from the report alone. */
  words?: readonly [title: string, about: string];
  /** What the button does, in place of going back to the land. */
  onLeave?: () => void;
}) {
  // One that comes down with its engines on has no parachute left to open.
  const flight = useMemo(() => flightOfReport(report), [report]);
  const { orbit } = flight;
  const hard = useMemo(() => !orbit && ownFilm(flight).loss === 'impact', [orbit, flight]);
  const verdict = verdictOf(report, hard);
  const { good, record } = verdict;
  // The rocket has done its part, so nothing about it has to be better.
  const { phase } = report;
  const over = phase !== undefined;
  /** Two craft have touched at walking pace, or slower. A net has flown on its own. */
  const touched =
    phase?.kind === 'meet' &&
    phase.end !== null &&
    ['rescue', 'telescope', 'dock'].includes(phase.plan.kind) &&
    phase.plan.kind + String(phase.plan.leg) !== 'telescope1' &&
    phase.end.outcome !== 'lost';
  const fell = phase?.kind === 'home' ? phase.end : null;
  const moon = phase?.kind === 'moon' && phase.end !== null && STANDS.has(phase.end.story);
  const crew = phase?.kind === 'crew' || phase?.kind === 'moonwalk' ? phase.end : null;
  /** Somebody did not come back. Then this card is quiet. */
  const lost = crew?.people.some(({ fate }) => fate === 'lost') ?? false;
  const broke = phase?.kind === 'crew' && phase.plan.lift.how !== 'orbit';
  const cause = lost || (!broke && (over || report.success)) ? null : causeOf(report, flight);
  const held = !over && report.success ? heldOf(report, flight) : null;
  const { highest, pay, end } = report;
  const company = useAgency((s) => s.company);
  const hangar = company && hangarOf(company);
  const first = good && !phase && report.end === 'orbit' && hangar?.orbits === 1;
  // The first person who has been up there and is back. It never happens a second time.
  const [pioneer] = crew?.people ?? [];
  const ever = report.job === FIRST_HUMAN && report.success && hangar?.jobs[FIRST_HUMAN] === 1;
  /** Then the card is about that person, and about nothing else. */
  const hero = ever ? (pioneer?.person ?? null) : null;
  // Whatever was for the own station is there now, and can be looked at.
  const above = report.success ? stationUp(report.job) : null;
  /** One half of the ship to Europa. */
  const half = report.success ? halfUpText(report.job, company) : null;
  // It leaves the Earth for good, so its orbit is only the first step.
  const kind = report.success ? kindOfJob(report.job) : null;
  const voyage = (kind && company?.mars?.voyages.findLast((one) => one.kind === kind)) ?? null;
  const title = voyage
    ? text.up.leaves[voyage.kind === 'asteroid' ? 'asteroid' : 'mars']
    : ever && pioneer
      ? crewText.firstEver(firstName(pioneer.person))
      : first
        ? text.title.first
        : (words?.[0] ?? above?.[0] ?? half?.[0] ?? verdict.title);
  const goal = goalAhead(report, hangar?.highest ?? 0);
  // Only what the rules have really counted.
  const safer = [...new Set(report.plan.stages.map(({ engine }) => engine))].find((engine) =>
    learnedInFlight(hangar?.engines[engine]),
  );
  useEffect(() => {
    stage.cover(400 * enlarged(), 0);
    if (!good) return () => stage.cover(0, 0);
    const timer = setTimeout(() => play('stamp'), 420);
    const party = first ? setTimeout(() => play('win'), 700) : undefined;
    return () => {
      clearTimeout(timer);
      clearTimeout(party);
      stage.cover(0, 0);
    };
  }, [stage, good, first]);
  useEffect(() => {
    if (pay <= 0) return undefined;
    const timer = setTimeout(() => play('coin'), 900);
    return () => clearTimeout(timer);
  }, [pay]);
  // Whoever comes home for the first time gets more than a stamp.
  const great = crew?.outcome === 'success' && crew.people.length > 0;
  useEffect(() => {
    if (!great) return undefined;
    const timer = setTimeout(() => play('win'), 700);
    return () => clearTimeout(timer);
  }, [great]);
  const leave =
    onLeave ??
    (() =>
      stage.home(() => {
        closeOwnResult();
        forgetCrew();
      }));
  return (
    <dialog open aria-label={title} className="outcome own-result land-sheet m-0 ml-auto text-text">
      <h1 className="text-2xl">{title}</h1>
      <div className="own-body">
        {orbit && fell && <CameDown orbit={orbit} end={fell} />}
        {touched && (
          <p className="own-height">
            <span>{meetText.touch.name}</span>
            <strong>{meetText.touch.value(TOUCH)}</strong>
            <small className="text-muted">{meetText.touch.like}</small>
          </p>
        )}
        {moon && <OnTheMoon />}
        {hero && (
          <Suspense>
            <FirstHuman report={report} person={hero} />
          </Suspense>
        )}
        {crew && !hero && <p className="own-free">{words?.[1] ?? storyOf(phase)?.[1]}</p>}
        {crew && !hero && (
          <OnBoard
            brief={phase?.kind === 'moonwalk'}
            end={crew}
            found={phase?.kind === 'crew' && phase.end ? phase.end.found : []}
          />
        )}
        {orbit && !fell && !touched && !moon && !crew && <InOrbit orbit={orbit} first={first} />}
        {end !== 'no-liftoff' && !orbit && !crew && (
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
        {!hero && <FreshPatches report={report} />}
        {(above ?? half) && <p className="own-free">{(above ?? half)?.[1]}</p>}
        {cause && (
          <div className="own-cause">
            <p>{text.problems[cause.problem]}</p>
            <p>
              <span>{text.helps}</span>
              <b>{text.changes[cause.change]}</b>
            </p>
          </div>
        )}
        {held && <p className="own-held">{held}</p>}
        {orbit && !crew && !above && !half && <Delivered report={report} voyage={voyage} />}
        {report.back?.end && <CameBack end={report.back.end} />}
        {hero && pay > 0 && (
          <p className="mt-3 text-sm text-muted">{crewText.paid(million(pay))}</p>
        )}
        {!lost && !hero && <Paid report={report} />}
        {safer && !lost && !hero && (
          <p className="own-learned">{text.safer(rocketText.engines[safer] ?? safer)}</p>
        )}
      </div>
      <div className="outcome-buttons">
        {above ? (
          <>
            <SideButton onClick={leave}>{text.home}</SideButton>
            <MainButton
              onClick={() =>
                stage.home(() => {
                  closeOwnResult();
                  forgetCrew();
                  open('station');
                })
              }
            >
              {chapterThreeText.station.go}
            </MainButton>
          </>
        ) : lost ? (
          // The stone by the sea comes next.
          <SideButton onClick={leave}>{crewText.on}</SideButton>
        ) : (
          <MainButton onClick={leave}>{text.home}</MainButton>
        )}
      </div>
    </dialog>
  );
}

/** What came of a good flight to the own station. */
function stationUp(job: string | null): readonly [string, string] | null {
  const { up } = chapterThreeText.station;
  if (job?.startsWith('module-')) return up.module;
  if (job === SUPPLY_JOB) return up.supplies;
  if (job === LIVE_JOB) return up.crew;
  return job === GUEST_JOB ? up.guest : null;
}

/** The card as soon as the film is over, or again after loading a game that was left with it. */
export function OwnOutcome({ stage }: { stage: LandStage }) {
  const own = useAgency((s) => s.own);
  const fired = useAgency((s) => s.firing);
  const firing = fired?.rocket.firings?.at(-1);
  if (fired?.step === 'result' && firing)
    return <FiringResult rocket={fired.rocket} firing={firing} stage={stage} />;
  // The end of the chapter is told on a page of its own, over the picture of the station.
  if (own?.step === 'result' && own.report.job === LAST_JOB && own.report.success)
    return <StationPage onClose={() => stage.home(closeOwnResult)} />;
  if (own?.step === 'result' && own.report.phase?.kind === 'moonwalk')
    return (
      <Suspense>
        <MoonwalkResult report={own.report} stage={stage} />
      </Suspense>
    );
  return own?.step === 'result' ? <OwnResult report={own.report} stage={stage} /> : null;
}
