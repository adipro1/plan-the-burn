import { GOALS } from '../../data/company/goals.ts';
import type { Count } from '../../data/company/goals.ts';
import { MISSIONS, findMission } from '../../data/company/missions.ts';
import { massOf } from './design.ts';
import { book, tell } from './engine.ts';
import { addFame } from './fame.ts';
import { relieve } from './money.ts';
import { ABOVE_STATIONS, ROCKET_JOBS, SHARED_RIDE, SPACE } from '../../data/company/rockets.ts';
import { chapterOf, hangarOf } from './rocket/hangar.ts';
import type { RocketReport } from './rocket/hangar.ts';
import type { Company, FlightReport } from './state.ts';

/** The job of a flight, also after its contract has been forgotten. */
export function missionOfReport(company: Company, report: FlightReport): string {
  if (report.mission !== undefined) return report.mission;
  const contract = company.crafts.find((one) => one.id === report.craft)?.contract;
  return company.contracts.find((one) => one.id === contract)?.mission ?? '';
}

/** Successes since the last flight that was not one. */
export function run(company: Company): number {
  const at = company.reports.findLastIndex(({ outcome }) => outcome !== 'success');
  return company.reports.length - 1 - at;
}

/** Small jobs share a patch, whatever their orbit is. */
export const patchOf = (mission: string): string =>
  mission.startsWith('small-') ? mission.split('-').slice(0, 2).join('-') : mission;

/** Every patch that satellites can earn, and those that the agency has. */
export const ALL_PATCHES: readonly string[] = [
  ...new Set(MISSIONS.filter(({ type }) => type !== 'rescue').map(({ key }) => patchOf(key))),
];
/** Patches for own rockets: one for each of their jobs, and one for each height. */
const HEIGHTS: readonly (readonly [string, number])[] = [
  ['edge-of-space', SPACE],
  ['above-stations', ABOVE_STATIONS],
];
export const ROCKET_PATCHES: readonly string[] = [
  ...HEIGHTS.map(([key]) => key),
  ...Object.keys(ROCKET_JOBS).filter((key) => key !== SHARED_RIDE),
];
/** Everything that has a place on the wall in the chapter that is played. */
export const allPatches = (company: Company): readonly string[] =>
  chapterOf(company) < 2 ? ALL_PATCHES : [...ALL_PATCHES, ...ROCKET_PATCHES];

/** Own rockets that are remembered with a picture: the first in space, and the one that went highest. */
export function famousRockets(company: Company): RocketReport[] {
  const { reports } = hangarOf(company);
  const first = reports.find(({ highest }) => highest >= SPACE);
  const best = reports.reduce<RocketReport | undefined>(
    (top, one) => (one.highest > (top?.highest ?? 0) ? one : top),
    first,
  );
  return first && best ? [...new Set([first, best])] : [];
}

/** Flights until a job is done. The patch of the telescope waits for its last piece. */
const piecesOf = (job: string): number => ROCKET_JOBS[job]?.flights ?? 1;

/** Patches that the last flight of an own rocket has just earned. */
export function freshPatches(
  company: Company,
  { id, highest, job, success }: RocketReport,
): string[] {
  const { reports, jobs } = hangarOf(company);
  const before = reports
    .filter((one) => one.id !== id)
    .reduce((top, one) => Math.max(top, one.highest), 0);
  return [
    ...HEIGHTS.filter(([, height]) => highest >= height && before < height).map(([key]) => key),
    ...(job !== null && success && jobs[job] === piecesOf(job) ? [job] : []),
  ];
}

export function patches(company: Company): string[] {
  const won = company.reports
    .filter(({ outcome }) => outcome === 'success')
    .map((report) => patchOf(missionOfReport(company, report)));
  const has = new Set([...won, ...company.achieved.map(patchOf)]);
  const { highest, jobs } = hangarOf(company);
  for (const [key, height] of HEIGHTS) if (highest >= height) has.add(key);
  for (const [key, times] of Object.entries(jobs)) if (times >= piecesOf(key)) has.add(key);
  return allPatches(company).filter((key) => has.has(key));
}

export interface Records {
  /** kg on the way up, M for the whole satellite, days in a row, M for one flight. */
  readonly heaviest: { readonly value: number; readonly mission: string } | null;
  readonly cheapest: { readonly value: number; readonly mission: string } | null;
  readonly dearest: { readonly value: number; readonly mission: string } | null;
  readonly longestRun: number;
}

/** The best of everything that has worked so far. */
export function recordsOf(company: Company): Records {
  const won = company.reports.flatMap((report) => {
    if (report.outcome !== 'success') return [];
    const craft = company.crafts.find((one) => one.id === report.craft);
    const design = company.designs.find((one) => one.id === craft?.design);
    const mission = missionOfReport(company, report);
    if (!craft || !design || mission === '') return [];
    const mass = massOf(design, findMission(mission).cargo);
    return [{ mission, mass, cost: craft.cost, pay: report.pay }];
  });
  const best = (value: (one: (typeof won)[number]) => number, sign: 1 | -1) => {
    const [first] = won.toSorted((a, b) => sign * (value(b) - value(a)));
    return first ? { value: value(first), mission: first.mission } : null;
  };
  let [longest, now] = [0, 0];
  for (const { outcome } of company.reports) {
    now = outcome === 'success' ? now + 1 : 0;
    longest = Math.max(longest, now);
  }
  return {
    heaviest: best(({ mass }) => mass, 1),
    cheapest: best(({ cost }) => cost, -1),
    dearest: best(({ pay }) => pay, 1),
    longestRun: longest,
  };
}

/** M that a satellite with its launch may cost to count as small change. */
const CHEAP = 1.55;

export function countOf(company: Company, what: Count): number {
  const won = company.reports.filter(({ outcome }) => outcome === 'success');
  const missions = () => won.map((report) => missionOfReport(company, report));
  switch (what) {
    case 'wins':
      return won.length;
    case 'run':
      return recordsOf(company).longestRun;
    case 'bets':
      return missions().filter((mission) => mission.startsWith('bet-')).length;
    case 'saves':
      return won.filter(({ saved }) => saved).length;
    case 'kept':
      return company.satellites.filter(({ until }) => until > company.day).length;
    case 'patches':
      return patches(company).length;
    case 'scrap':
      return won.filter(({ scrap }) => scrap).length;
    case 'cheap': {
      const best = recordsOf(company).cheapest;
      return best && best.value <= CHEAP ? 1 : 0;
    }
    case 'heavy':
      return Math.round(recordsOf(company).heaviest?.value ?? 0);
    case 'cases':
      return company.reports.filter(({ solved }) => solved === 'right').length;
    case 'photos':
      return missions().filter(
        (mission) => mission !== '' && findMission(mission).equipment.includes('camera'),
      ).length;
    case 'milestone':
      return company.achieved.includes('earth-photos') ? 1 : 0;
    case 'height':
      return Math.floor(hangarOf(company).highest);
  }
}

/** The goals that are still open, the nearest one first. */
export function openGoals(company: Company): { key: string; done: number; needed: number }[] {
  return Object.entries(GOALS)
    .filter(
      ([key, { chapter = 1 }]) => !company.goals?.includes(key) && chapter <= chapterOf(company),
    )
    .map(([key, { counts, needed }]) => ({ key, needed, done: countOf(company, counts) }))
    .toSorted((a, b) => b.done / b.needed - a.done / a.needed);
}

/** Looks after every flight, own rockets too, and every solved case whether something has been reached. */
export function checkGoals(company: Company): void {
  for (const { key, done, needed } of openGoals(company)) {
    const goal = GOALS[key];
    if (!goal || done < needed) continue;
    company.goals = [...(company.goals ?? []), key];
    book(company, 'goals', goal.money);
    if (goal.fame) addFame(company, goal.fame);
    relieve(company);
    tell(company, 'goal-reached', { goal: key, money: goal.money });
  }
}
