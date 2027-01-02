import { type MarsKind, MARS_JOB_OF, SCOUTS, YARD } from '../../../data/company/mars.ts';
import { ROCKET_JOBS } from '../../../data/company/rockets.ts';
import { NOT_BUILT, TECHNOLOGIES } from '../../../data/company/technologies.ts';
import { people } from '../people.ts';
import { daysLeft, isRunning, knows, researchEnds, scientistsBusy } from '../research.ts';
import { gearDays } from '../rocket/agency.ts';
import { chapterOf, hangarOf } from '../rocket/hangar.ts';
import type { Company } from '../state.ts';
import {
  canDrawRover,
  driversOf,
  jobOfRover,
  marsWants,
  reachesWindow,
  roverOf,
  windowOf,
  yardClosed,
  yardOf,
} from './agency.ts';

/**
 * The way through chapter 4: what the lab has to find out, what should be built for which window,
 * and what there is to do at the yard and with the rover. way.ts and guide.ts ask it, as they ask
 * moonway.ts for chapter 3.
 */

/** An idea with everything that has to be known before it, the first one in front. */
const withNeeds = (key: string): string[] => [
  ...(TECHNOLOGIES[key]?.needs ?? []).flatMap(withNeeds),
  key,
];
/** The jobs in the order in which they lead through the chapter. */
const JOBS: readonly string[] = (['orbiter', 'lander', 'small-rover', 'rover'] as const).map(
  (kind) => MARS_JOB_OF[kind],
);
export const MARS_IDEAS: readonly string[] = [
  ...new Set(JOBS.flatMap((job) => ROCKET_JOBS[job]?.needs ?? []).flatMap(withNeeds)),
].filter((key) => !NOT_BUILT.has(key));

/** A finished rocket should not stand much longer than this before its window opens, days. */
const STANDS = 40;

/** Whether everything for it is known, or will be in so many days. */
const knowsFor = (company: Company, job: string, ahead: number): boolean =>
  (ROCKET_JOBS[job]?.needs ?? []).every(
    (one) => knows(company, one) || (ahead > 0 && (daysLeft(company, one) ?? Infinity) <= ahead),
  );
/** About how long it takes until it stands on the pad. The rocket itself is made beside its load. */
const daysFor = (company: Company, job: string): number => Math.max(30, gearDays(company, job));

/** Everything that somebody waits for and that is known well enough to be built. */
function wanted(company: Company, ahead = 0): string[] {
  const { mars } = company;
  if (!mars || chapterOf(company) < 4 || roverOf(company)) return [];
  const rover = jobOfRover(company);
  const gone = mars.voyages.some(({ kind }) => kind === 'rover' || kind === 'small-rover');
  // Scouts that arrive on the same day as the rover are of no use to it, so it goes first.
  const jobs = [
    ...(rover ? [rover] : []),
    ...(gone ? [] : SCOUTS.map((kind: MarsKind) => MARS_JOB_OF[kind])),
  ];
  return jobs.filter((job) => marsWants(company, job) && knowsFor(company, job, ahead));
}

/**
 * What the hall should build now for the window that is open or comes next. The rover alone, or the
 * scouts between which the player chooses. `ahead`: what it should build in so many days.
 */
export function marsAims(company: Company, ahead = 0): string[] {
  const { opens } = windowOf(company);
  const now = wanted(company, ahead).filter((job) => {
    const days = daysFor(company, job);
    return company.day + ahead + days >= opens - STANDS && reachesWindow(company, days);
  });
  const rover = now.find((job) => job === jobOfRover(company));
  return rover ? [rover] : now;
}

/** The next day on which something for a window should be begun, or null if that is not known. */
export function buildDay(company: Company): number | null {
  const { mars, day } = company;
  if (!mars || hangarOf(company).rocket || marsAims(company).length > 0) return null;
  const { opens, best, next } = windowOf(company);
  const days = wanted(company).map((job) => {
    const takes = daysFor(company, job);
    const first = opens - STANDS - takes;
    // Too late for this window, so it is about the one after it.
    return first > day ? first : first + next - best;
  });
  return days.length > 0 ? Math.min(...days) : null;
}

/** What the lab still has to find out for something that flies to Mars. */
export interface MarsNeed {
  /** The key of the idea: the one that somebody works on, or else the next one. */
  readonly idea: string;
  /** The day on which it is known, or null if nobody works on it. */
  readonly readyOn: number | null;
  /** Scientists that are missing before the work can begin. 0 if there are enough. */
  readonly scientists: number;
}
/** What is still in the way of one job, or null if everything for it is known. */
export function needOf(company: Company, job: string): MarsNeed | null {
  const missing = missingFor(company, job);
  const idea = missing.find((one) => isRunning(company, one)) ?? missing[0];
  if (idea === undefined) return null;
  const readyOn = researchEnds(company).find(({ technology }) => technology === idea)?.day ?? null;
  if (isRunning(company, idea)) return { idea, readyOn, scientists: 0 };
  const free = people(company, 'research') - scientistsBusy(company);
  const wants = TECHNOLOGIES[idea]?.scientists ?? 0;
  return { idea, readyOn, scientists: Math.max(0, wants - free) };
}
const missingFor = (company: Company, job: string): string[] =>
  [...new Set((ROCKET_JOBS[job]?.needs ?? []).flatMap(withNeeds))].filter(
    (one) => !knows(company, one),
  );
/** The same for the scout that can be known first, or null as soon as one of them can be built. */
export function marsNeeds(company: Company): MarsNeed | null {
  if (chapterOf(company) > 4) return null;
  const jobs = SCOUTS.map((kind) => MARS_JOB_OF[kind]).filter((job) => marsWants(company, job));
  const left = (job: string) =>
    missingFor(company, job).reduce((sum, one) => {
      const done = company.research.find(({ technology }) => technology === one)?.done ?? 0;
      return sum + (TECHNOLOGIES[one]?.work ?? 0) - done;
    }, 0);
  const [first] = jobs.toSorted((a, b) => left(a) - left(b));
  return first === undefined ? null : needOf(company, first);
}

export type MarsWhy = 'draw' | 'yard' | 'driver' | 'drive' | 'order' | 'letter' | 'names';
export interface MarsStep {
  readonly kind: 'mars';
  readonly why: MarsWhy;
}
/** What there is to do in the Mars room, the most important one first. `left`: M that have to stay. */
export function marsStep(company: Company, left: number): MarsStep | null {
  const why = whyMars(company, left);
  return why ? { kind: 'mars', why } : null;
}
function whyMars(company: Company, left: number): MarsWhy | null {
  const { mars, day } = company;
  if (!mars) return null;
  const { drive, driver, letter, names, told } = mars;
  if (told) return null;
  if (names?.first === null) return 'names';
  if (letter?.answer === null) return 'letter';
  if (drive && !drive.end && drive.until === null && !drive.unseen) return 'order';
  if (roverOf(company) && !drive) return 'drive';
  if (drive) return null;
  if (yardOf(company)?.step === 0 && !driver && driversOf(company).length > 0) return 'driver';
  if (!mars.rover && knows(company, 'folding-rover-bay') && canDrawRover(company)) return 'draw';
  // The hermit is asked when something of the agency has shown the way. Nobody has to buy his yard.
  const rover = mars.voyages.find(({ kind }) => kind === 'rover' || kind === 'small-rover');
  const lately = [mars.swung, rover?.left].some(
    (since) => since !== undefined && day < since + ASKS,
  );
  if (lately && yardClosed(company) === null && company.money >= YARD.cost + left) return 'yard';
  return null;
}
/** Days for which the guide speaks of the yard: after the first swing, and after the rover has left. */
const ASKS = 45;
