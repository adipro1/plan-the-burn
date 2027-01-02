import { BUILDINGS } from '../../data/company/buildings.ts';
import { FIRST_ORBIT, ROCKET_JOBS } from '../../data/company/rockets.ts';
import { TECHNOLOGIES } from '../../data/company/technologies.ts';
import { levelOf } from './land.ts';
import { CREW_JOBS } from '../../data/company/capsules.ts';
import {
  COMEBACK_JOB,
  crewIsFit,
  shouldPractise,
  mayBeSent,
  MOON_IDEAS,
  MOON_JOBS,
  wantsComeback,
  WEEK_ABOVE,
} from './moonway.ts';
import { halfOfJob } from '../../data/company/europa.ts';
import { kindOfJob } from '../../data/company/mars.ts';
import { EUROPA_IDEAS, europaAims } from './europa/way.ts';
import { MARS_IDEAS, marsAims } from './mars/way.ts';
import { isRunning, knows, runningProjects } from './research.ts';
import {
  canFlyFor,
  firstInSpace,
  gearBill,
  jobDone,
  openPhase,
  rocketJobs,
  taskOf,
} from './rocket/agency.ts';
import { chapterOf, hangarOf, type RocketReport, savesForPad } from './rocket/hangar.ts';
import type { Building, BuildingKind, Company, Level } from './state.ts';

/**
 * The way through chapter 2, from the first small rocket to the craft that docks with the station.
 * The guide asks it what comes next, what that needs, and how far the money for it is.
 */

/** The first job for an own rocket. */
export const FIRST_ROCKET_JOB = 'weather-balloon';
/** The jobs that lead to the end of the chapter. Where there are two, the player takes one. */
const WAY: readonly (readonly string[])[] = [
  [FIRST_ROCKET_JOB],
  [FIRST_ORBIT],
  ['there-and-back'],
  ['lost-satellite', 'sweeping'],
  ['station'],
  ['docking'],
];
/** With the jobs of chapter 3 as soon as that has begun. */
const wayOf = (company: Company): readonly (readonly string[])[] =>
  chapterOf(company) > 2 ? [...WAY, ...MOON_JOBS.map((job) => [job])] : WAY;
/** What is still great after the last craft has docked. One after the other becomes the next goal. */
const GREAT = ['the-eye', 'far-watcher', 'polar-weather', 'lost-satellite', 'sweeping'] as const;
/** What the lab needs to know for all of them, in this order. */
export const WAY_IDEAS = [
  'light-frame',
  'rocket-stages',
  'small-thrusters',
  'rocket-engine',
  'star-tracker',
  'precise-burns',
  'insulating-foil',
  'radiators',
] as const;

/** Why a larger building is needed: for the first rocket into orbit, the one with the station, or for people. */
export type WorksFor = 'orbit' | 'station' | 'people' | 'moon';
interface Works {
  readonly kind: BuildingKind;
  readonly level: Level;
  readonly why: WorksFor;
}
const FOR_ORBIT: readonly Works[] = [{ kind: 'hall', level: 2, why: 'orbit' }];
const FOR_STATION: readonly Works[] = [
  { kind: 'hall', level: 3, why: 'station' },
  { kind: 'pad', level: 2, why: 'station' },
];
/** People have to get up to their hatch. */
const FOR_PEOPLE: readonly Works[] = [
  { kind: 'hall', level: 3, why: 'people' },
  { kind: 'pad', level: 2, why: 'people' },
];
/** 14 tons on top need the widest rocket of all. */
const FOR_MOON: readonly Works[] = [
  { kind: 'hall', level: 3, why: 'moon' },
  { kind: 'pad', level: 3, why: 'moon' },
];
const MOONSHIPS: ReadonlySet<string> = new Set([
  'moon-lander-up',
  'moon-crew',
  'mars-rover',
  'europa-tank',
  'europa-ship',
]);
/** Jobs for the largest rocket. */
const LARGE: ReadonlySet<string> = new Set([
  'station',
  COMEBACK_JOB,
  'moon-robot',
  'mars-orbiter',
  'mars-lander',
  'mars-small-rover',
  'asteroid',
]);
/** Every rocket into orbit needs the larger hall, also when somebody has sold it since the first one. */
const worksFor = (job: string): readonly Works[] =>
  job === FIRST_ROCKET_JOB
    ? []
    : MOONSHIPS.has(job)
      ? FOR_MOON
      : CREW_JOBS[job]
        ? FOR_PEOPLE
        : LARGE.has(job)
          ? FOR_STATION
          : FOR_ORBIT;

/** What the next rocket is for. */
export type RocketWhy =
  | 'first'
  | 'again'
  | 'job'
  | 'orbit'
  | 'home'
  | 'meet'
  | 'station'
  | 'dock'
  | 'comeback'
  | 'moon'
  | 'dummy'
  | 'human'
  | 'lander'
  | 'moonwalk'
  | 'orbiter'
  | 'weather'
  | 'asteroid'
  | 'rover'
  | 'ship-tank'
  | 'ship-tools'
  | 'great';
const WHY: Readonly<Record<string, RocketWhy>> = {
  [FIRST_ROCKET_JOB]: 'job',
  [FIRST_ORBIT]: 'orbit',
  'there-and-back': 'home',
  'lost-satellite': 'meet',
  sweeping: 'meet',
  station: 'station',
  docking: 'dock',
  'moon-robot': 'moon',
  'dummy-first': 'dummy',
  'first-human': 'human',
  'moon-lander-up': 'lander',
  'moon-crew': 'moonwalk',
  'mars-orbiter': 'orbiter',
  'mars-lander': 'weather',
  'mars-small-rover': 'rover',
  'mars-rover': 'rover',
  asteroid: 'asteroid',
  'europa-tank': 'ship-tank',
  'europa-ship': 'ship-tools',
};
/** Several clients call, and the player says who comes first. */
export type ChooseWhy = 'meet' | 'earn' | 'more' | 'practise' | 'scouts';

export type FlightStep =
  | { readonly kind: 'rocket'; readonly why: RocketWhy; readonly job: string | null }
  | { readonly kind: 'choose'; readonly why: ChooseWhy };
export interface WorksStep {
  readonly kind: 'enlarge';
  readonly building: BuildingKind;
  readonly id: number;
  readonly why: WorksFor;
}

/** M that stay in the bank for the next satellite when something large is suggested. */
export const KEEP = 2;
/** M that have to be left after an enlargement: the next satellite and its launch. */
export const LEFT = 3;

/** The jobs that are next on the way, or none when the chapter is over. */
export const aimOf = (company: Company): readonly string[] =>
  chapterOf(company) < 2
    ? []
    : (wayOf(company).find((keys) => !keys.some((key) => jobDone(company, key))) ??
      (chapterOf(company) > 4 ? europaAims(company) : marsAims(company)));

/** Whether a flight was the first of its kind that worked, so that the whole land celebrates. */
export function greatFlight(company: Company, report: RocketReport): boolean {
  const { job, success, phase } = report;
  if (firstInSpace(company, report)) return true;
  if (!success || (phase && phase.end === null)) return false;
  if (report.end === 'orbit' && hangarOf(company).orbits === 1) return true;
  if (job === WEEK_ABOVE && hangarOf(company).jobs[job] === 1) return true;
  // Both halves of the ship.
  if (halfOfJob(job)) return true;
  // The first one that leaves the Earth for good, and the rover.
  if (job !== null && kindOfJob(job))
    return company.mars?.swung === undefined || job.endsWith('rover');
  return (
    wayOf(company)
      .slice(1)
      .some((keys) => keys.some((key) => key === job)) &&
    job !== null &&
    hangarOf(company).jobs[job] === 1
  );
}

/** Whether the last craft has docked. */
export const chapterFlown = (company: Company): boolean =>
  chapterOf(company) > 4
    ? !!company.europa?.end
    : chapterOf(company) > 3
      ? !!company.mars?.drive?.end
      : chapterOf(company) > 1 && aimOf(company).length === 0;

/** About what a rocket for a job costs with its launch, M. The workshop knows it exactly. */
function roughPrice(job: string | null): number {
  const info = job === null ? undefined : ROCKET_JOBS[job];
  // The first one of all is the smallest that there is.
  if (!info) return 0.6;
  if (info.goal === 'height') return 1;
  if (info.payload > 10_000) return 22.9;
  if (info.payload > 1000) return 7.6;
  if (info.goal === 'transfer') return 3.6;
  return info.payload > 230 ? 2.8 : 2.5;
}

/** M that have to be there before the building of that rocket begins, with something left over. */
export function neededFor(company: Company, job: string | null): number {
  const { gear, advance } = gearBill(company, job);
  return Math.max(0, roughPrice(job) + gear - advance) + KEEP;
}
const canPay = (company: Company, job: string | null) => company.money >= neededFor(company, job);

/** The buildings that the next step still needs and that nobody works on yet. */
function missingWorks(company: Company): (Works & { readonly building: Building })[] {
  return aimOf(company).flatMap((job) =>
    worksFor(job).flatMap((one) => {
      const building = company.buildings.find(({ kind }) => kind === one.kind);
      if (!building || building.works || levelOf(company, one.kind) >= one.level) return [];
      return [{ ...one, building }];
    }),
  );
}
/** Whether all buildings for the next step are open. */
const worksDone = (company: Company): boolean =>
  aimOf(company).every((job) =>
    worksFor(job).every(({ kind, level }) => levelOf(company, kind) >= level),
  );

const costOf = ({ kind, level }: Works) => BUILDINGS[kind][level].cost;

/** The next larger building on the way, as soon as it can be paid. */
export function worksStep(company: Company): WorksStep | null {
  const found = missingWorks(company).find((one) => company.money >= costOf(one) + LEFT);
  return found
    ? { kind: 'enlarge', building: found.kind, id: found.building.id, why: found.why }
    : null;
}

/** How far the money for the next larger building on the way is, or null if none is needed. */
export function savingsForWorks(company: Company): {
  readonly have: number;
  readonly needed: number;
  readonly building: Building;
  readonly why: WorksFor;
} | null {
  const [next] = missingWorks(company);
  if (!next) return null;
  const needed = costOf(next) + LEFT;
  const have = Math.max(0, Math.min(needed, company.money));
  return { have, needed, building: next.building, why: next.why };
}

/** The idea that the lab should work on next for the way, or null when all are known or begun. */
export function nextIdea(company: Company): string | null {
  if (chapterOf(company) < 2) return null;
  return (
    [
      ...WAY_IDEAS,
      ...(chapterOf(company) > 2 ? MOON_IDEAS : []),
      // What is missing for the ship comes before whatever was left out on the way to Mars.
      ...(chapterOf(company) > 4 ? EUROPA_IDEAS : []),
      ...(chapterOf(company) === 4 ? MARS_IDEAS : []),
    ].find(
      (key) =>
        !knows(company, key) &&
        !isRunning(company, key) &&
        TECHNOLOGIES[key]?.needs.every((one) => knows(company, one)),
    ) ?? null
  );
}

/** Whether something other than money and flights is in the way of the next step. */
export function waitsFor(company: Company): 'research' | 'build' | null {
  const [job = ''] = aimOf(company);
  if (!worksDone(company)) return 'build';
  return ROCKET_JOBS[job]?.needs.some((one) => !knows(company, one)) ? 'research' : null;
}

/** M that a job has to bring besides what it costs, so that somebody is sent to it. */
const WORTH = 1;
const winOf = (company: Company, job: string): number =>
  taskOf(company, job).pay - roughPrice(job) - gearBill(company, job).gear;

/** Jobs beside the way that bring more than they cost and could begin today. */
export function earners(company: Company): string[] {
  if (hangarOf(company).orbits === 0 || levelOf(company, 'hall') < 2) return [];
  const aim = aimOf(company);
  return rocketJobs(company).filter(
    (key) =>
      !aim.includes(key) &&
      // What waits for the planets has its own time.
      (!kindOfJob(key) || key === 'asteroid') &&
      winOf(company, key) > WORTH &&
      canPay(company, key) &&
      mayBeSent(company, key),
  );
}

/** After the chapter: whether somebody still calls whom nobody has helped yet. */
const newToDo = (company: Company): boolean =>
  earners(company).some((key) => hangarOf(company).jobs[key] === undefined);

/** M for everything that the next step still needs. */
const priceOfAim = (company: Company): number =>
  missingWorks(company).reduce((sum, one) => sum + costOf(one), 0) +
  neededFor(company, aimOf(company)[0] ?? null);

/** Whether the hall has room for a new rocket and somebody could think about one. */
const hallIsFree = (company: Company): boolean =>
  chapterOf(company) > 1 &&
  hangarOf(company).rocket === null &&
  !savesForPad(company) &&
  openPhase(company) === null;

/** The last flight went wrong, and its job is still wanted. */
function onceMore(company: Company): FlightStep | null {
  const last = hangarOf(company).reports.at(-1);
  if (!last || last.success) return null;
  const { job } = last;
  const wanted =
    job === null
      ? !jobDone(company, FIRST_ROCKET_JOB)
      : !jobDone(company, job) && canFlyFor(company, job) && crewIsFit(company, job);
  return wanted ? { kind: 'rocket', why: 'again', job } : null;
}

/** The next rocket that the player should build, if it can be paid. */
export function flightStep(company: Company): FlightStep | null {
  if (!hallIsFree(company)) return null;
  const step = wantedFlight(company);
  // Whoever cannot pay for it yet hears of somebody who would pay for another flight.
  if (step?.kind === 'rocket' && !canPay(company, step.job))
    return earners(company).length > 0 ? { kind: 'choose', why: 'earn' } : null;
  return step;
}

/** Whether this flight could begin today, with everything that it needs. */
const isNext = (company: Company, job: string): boolean =>
  worksFor(job).every(({ kind, level }) => levelOf(company, kind) >= level) &&
  canFlyFor(company, job) &&
  crewIsFit(company, job) &&
  canPay(company, job);

function wantedFlight(company: Company): FlightStep | null {
  if (hangarOf(company).reports.length === 0) return { kind: 'rocket', why: 'first', job: null };
  const again = chapterFlown(company) ? null : onceMore(company);
  if (again) return again;
  // Whoever has practised for it comes before everything else.
  const [people = ''] = aimOf(company);
  if (CREW_JOBS[people] && isNext(company, people))
    return { kind: 'rocket', why: WHY[people] ?? 'job', job: people };
  // One that is paid for anyway, and its first stage is the thing.
  if (wantsComeback(company) && canFlyFor(company, COMEBACK_JOB) && canPay(company, COMEBACK_JOB))
    return { kind: 'rocket', why: 'comeback', job: COMEBACK_JOB };
  if (chapterFlown(company)) {
    const great = GREAT.find((job) => !jobDone(company, job) && canFlyFor(company, job));
    if (great) return { kind: 'rocket', why: 'great', job: great };
    return newToDo(company) ? { kind: 'choose', why: 'more' } : null;
  }
  const earn = () =>
    earners(company).length > 0 ? ({ kind: 'choose', why: 'earn' } as const) : null;
  if (chapterOf(company) > 3 && people === '') return betweenWindows(company);
  // The robot for the Moon does not have to wait until somebody is well again.
  if (CREW_JOBS[people] && !crewIsFit(company, people)) {
    const [other] = MOON_JOBS.filter((job) => !CREW_JOBS[job] && !jobDone(company, job));
    if (other !== undefined && isNext(company, other))
      return { kind: 'rocket', why: WHY[other] ?? 'job', job: other };
    // They still practise, or somebody has to get well.
    return shouldPractise(company, people) ? { kind: 'choose', why: 'practise' } : earn();
  }
  const ready = worksDone(company) ? aimOf(company).filter((job) => canFlyFor(company, job)) : [];
  if (ready.length > 1) {
    const why = ready.some(kindOfJob) ? 'scouts' : 'meet';
    return ready.some((job) => canPay(company, job)) ? { kind: 'choose', why } : earn();
  }
  const [job] = ready;
  // Whoever has the money for all that is ahead may wait for it, and is not sent to work.
  if (job === undefined) return company.money < priceOfAim(company) ? earn() : null;
  return canPay(company, job) ? { kind: 'rocket', why: WHY[job] ?? 'job', job } : earn();
}

/** M with which nobody has to look for work while the planets take their time. */
const SAVED = 14;
/** What the hall can do while everybody waits for the planets. Nothing, if a window is near. */
function betweenWindows(company: Company): FlightStep | null {
  if (chapterOf(company) === 4 && marsAims(company, HALL_TIME).length > 0) return null;
  // The lab comes first: what it finds out decides what can fly in the next window.
  if (nextIdea(company) !== null && runningProjects(company).length === 0) return null;
  const stone = 'asteroid';
  if (canFlyFor(company, stone) && canPay(company, stone))
    return { kind: 'rocket', why: 'asteroid', job: stone };
  if (company.money < SAVED && earners(company).length > 0) return { kind: 'choose', why: 'earn' };
  const great = GREAT.find((job) => !jobDone(company, job) && canFlyFor(company, job));
  // Everything else is offered beside the waiting, so that whoever wants to can skip to the planets.
  return great ? { kind: 'rocket', why: 'great', job: great } : null;
}
/** Days for which some other rocket takes the hall. */
const HALL_TIME = 60;

/** A rocket that could be built beside the waiting, for whoever wants to. */
export const couldFly = (company: Company): boolean =>
  hallIsFree(company) && (flightStep(company) !== null || earners(company).length > 0);

/** The jobs that the golden button is about when several clients call. */
export function chosenJobs(company: Company): readonly string[] {
  const step = flightStep(company);
  if (step?.kind === 'rocket') return step.job === null ? [] : [step.job];
  if (step?.kind !== 'choose') return [];
  return step.why !== 'meet' && step.why !== 'scouts'
    ? earners(company)
    : aimOf(company).filter((job) => canFlyFor(company, job));
}
