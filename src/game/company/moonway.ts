import { CREW } from '../../data/company/astronauts.ts';
import { COMEBACK_NEEDS, LANDING_PLACES } from '../../data/company/comeback.ts';
import { ROCKET_JOBS } from '../../data/company/rockets.ts';
import { NOT_BUILT, TECHNOLOGIES } from '../../data/company/technologies.ts';
import { CREW_JOBS, ESCAPE_TEST } from '../../data/company/capsules.ts';
import { centreOf, flightsStopped, isReady } from './astronauts/crew.ts';
import { beginChoice, freePlaces } from './astronauts/choose.ts';
import { testIn } from './astronauts/train.ts';
import { chaptersOf } from './chapters.ts';
import type { Change } from './engine.ts';
import { canComeBack, placesIn } from './rocket/again.ts';
import { capsuleOf, escapeClosed, wantsEscapeTest } from './rocket/capsule.ts';
import { chapterOf, hangarOf } from './rocket/hangar.ts';
import type { Company } from './state.ts';

/**
 * The way through chapter 3: the astronauts, the first stage that comes back, and the robot on the
 * Moon. way.ts asks it for the jobs and ideas of the way, and guide.ts for the steps between them.
 */

/** The first person in space, and the week of three that nobody has to fly for the Moon. */
export const FIRST_HUMAN = 'first-human';
export const WEEK_ABOVE = 'week-above';

/** The jobs that lead through the chapter. One that is not in the game yet is left out. */
export const MOON_JOBS: readonly string[] = [
  'dummy-first',
  FIRST_HUMAN,
  'moon-robot',
  'moon-lander-up',
  'moon-crew',
].filter((job) => Object.hasOwn(ROCKET_JOBS, job));
/** The first flight whose lower half should come home: somebody pays for it, and it is heavy. */
export const COMEBACK_JOB = 'groceries';

/** An idea with everything that has to be known before it, the first one in front. */
const withNeeds = (key: string): string[] => [
  ...(TECHNOLOGIES[key]?.needs ?? []).flatMap(withNeeds),
  key,
];
const needsOf = (jobs: readonly string[]) => jobs.flatMap((job) => ROCKET_JOBS[job]?.needs ?? []);
const isRobot = (job: string) => job.startsWith('moon-');
/** What the lab has to find out in this chapter: for the people, for the legs, and for the Moon. */
export const MOON_IDEAS: readonly string[] = [
  ...new Set(
    [
      ...needsOf(MOON_JOBS.filter((job) => !isRobot(job))),
      COMEBACK_NEEDS,
      ...needsOf(MOON_JOBS.filter(isRobot)),
    ].flatMap(withNeeds),
  ),
].filter((key) => !NOT_BUILT.has(key));

/** Whether chapter 2 has ended, so that the next one can begin. */
export const canBeginMoon = (company: Company): boolean =>
  chapterOf(company) === 2 && chaptersOf(company)[1]?.state === 'done';

/** The player turns the page, and the first letters lie on the table. */
export const beginMoon = (): Change => (company) => {
  if (chapterOf(company) > 2) return 'chapter-already-open';
  if (!canBeginMoon(company)) return 'chapter-not-open';
  company.chapter = 3;
  // Whoever has astronauts already has read them.
  beginChoice()(company);
  return null;
};

/** What there is to do with the astronauts, beside the rockets. */
export type CrewWhy = 'letters' | 'centre' | 'train' | 'test' | 'cause' | 'more';
export type MoonStep =
  | { readonly kind: 'astronauts'; readonly why: CrewWhy }
  /** The dummy is home, and nobody knows yet whether the escape rocket of that capsule works. */
  | { readonly kind: 'escape'; readonly job: string }
  /** The first stage can stand on legs, and has nowhere to do it. */
  | { readonly kind: 'place' };

/** Weeks of training before the first test makes sense. */
const FIRST_WEEKS = 3;

/** The next thing about the people or the landing field, or null. `left`: M that have to stay. */
export function moonStep(company: Company, left: number): MoonStep | null {
  if (chapterOf(company) < 3) return null;
  const crew = crewStep(company, left);
  if (crew) return { kind: 'astronauts', why: crew };
  const job = escapeFor(company);
  if (job && company.money >= ESCAPE_TEST.cost + left && escapeClosed(company) === null)
    return { kind: 'escape', job };
  return canComeBack(company) &&
    Object.keys(hangarOf(company).places ?? {}).length === 0 &&
    company.money >= LANDING_PLACES.field.price + left
    ? { kind: 'place' }
    : null;
}

/** The flight that the escape rocket should be tried for now, or null. */
export function escapeFor(company: Company): string | null {
  const { jobs } = hangarOf(company);
  const wanted = [
    ['dummy-first', FIRST_HUMAN],
    ['dummy-three', WEEK_ABOVE],
  ].find(([dummy = '', human = '']) => jobs[dummy] && !jobs[human]);
  const job = wanted?.[1];
  return job !== undefined && wantsEscapeTest(company, job) ? job : null;
}

/** Whether enough healthy people have practised for this flight, or it needs nobody. */
export function crewIsFit(company: Company, job: string): boolean {
  const info = CREW_JOBS[job];
  if (!info || info.dummy) return true;
  if (flightsStopped(company)) return false;
  const fit = company.astronauts?.crew.filter(
    (one) => isReady(one) && (one.tests > 0 || (one.weeks.simulator ?? 0) > 0),
  );
  return (fit?.length ?? 0) >= info.seats;
}
/** Whether somebody may be sent to this flight: with enough people, and in a capsule that was tried. */
export function mayBeSent(company: Company, job: string): boolean {
  const info = CREW_JOBS[job];
  if (!info || info.dummy) return true;
  const { dummy, escape } = capsuleOf(company);
  return crewIsFit(company, job) && dummy.includes(info.seats) && escape.includes(info.seats);
}

function crewStep(company: Company, left: number): CrewWhy | null {
  const { astronauts: corps } = company;
  if (!corps) return null;
  if (corps.choice) return 'letters';
  if (corps.open !== null) return 'cause';
  // After a loss there are free places, and somebody else would like to come.
  if (corps.weeks > 0 && freePlaces(corps) > 0 && flightsStopped(company) === null) return 'more';
  if (corps.crew.length === 0) return null;
  const centre = centreOf(company);
  if (!centre) return company.money >= CREW.centre.cost + left ? 'centre' : null;
  if (centre.step !== 0) return null;
  const ready = corps.crew.filter(isReady);
  const weeks = corps.crew.map(({ weeks: all }) =>
    Object.entries(all).reduce((sum, [at, n]) => sum + (at === 'rest' ? 0 : n), 0),
  );
  if (
    ready.length > 0 &&
    ready.every(({ station }) => station === 'rest') &&
    Math.max(...weeks) < 1
  )
    return 'train';
  return corps.tests === 0 && Math.min(...weeks) >= FIRST_WEEKS && testIn(company) === 0
    ? 'test'
    : null;
}

/** How far the money for the training centre is, or null if nobody saves for it. */
export function savingsForCentre(
  company: Company,
  left: number,
): { readonly have: number; readonly needed: number } | null {
  const { astronauts: corps } = company;
  if (chapterOf(company) < 3 || !corps || corps.crew.length === 0 || corps.centre !== null)
    return null;
  const needed = CREW.centre.cost + left;
  return { have: Math.max(0, Math.min(needed, company.money)), needed };
}

/** Whether one of the astronauts waits for an answer, so that no day passes until there is one. */
export const asksNow = ({ astronauts: corps }: Company): boolean =>
  !!corps && (corps.exam !== null || corps.tells !== null || corps.open !== null);

/** Whether the next rocket should bring its first stage home, because none has come back yet. */
export const wantsComeback = (company: Company): boolean =>
  canComeBack(company) &&
  placesIn(company).length > 0 &&
  (hangarOf(company).lessons?.landed ?? 0) === 0;
