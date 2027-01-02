import { canComeBack, placesIn } from './rocket/again.ts';
import type { ChapterGoal } from '../../data/company/chapters.ts';
import { FIRST_MISSION, findMission } from '../../data/company/missions.ts';
import { LEVEL_NEEDS } from '../../data/company/buildings.ts';
import { chaptersOf, type ChapterState, type GoalState } from './chapters.ts';
import { type Area, areasOf, MILESTONE } from './guide.ts';
import { landForSale, winsOf } from './land.ts';
import { missionOfReport } from './records.ts';
import { knows } from './research.ts';
import { aimOf, flightStep, waitsFor } from './way.ts';
import type { Company, FlightReport, Notice } from './state.ts';

/** The chapter that can be played now. After the last one that is built, it stays that one. */
export function chapterNow(company: Company): ChapterState {
  const built = chaptersOf(company).filter(({ steps }) => steps.length > 0);
  const now = built.find(({ state }) => state === 'now') ?? built.at(-1);
  if (!now) throw new Error('No chapter has goals.');
  return now;
}

/** The next goal of a chapter, or null once all are reached that can be. */
export const nextGoal = ({ steps }: ChapterState): GoalState | null =>
  steps.find(({ done, later }) => !done && !later) ?? null;

/** How much of a chapter is done, from 0 to 1. Every goal counts the same. */
export const shareOf = ({ steps }: ChapterState): number =>
  steps.reduce((sum, { have, needed }) => sum + have / needed, 0) / Math.max(1, steps.length);

/** Where the next step to orbit or to the station happens: the lab, the builders, the jobs or the hall. */
function placeOnWay(company: Company): Area {
  const waits = waitsFor(company);
  if (waits === 'research') return areasOf(company).includes('research') ? 'research' : 'build';
  if (waits === 'build') return 'build';
  return flightStep(company)?.kind === 'choose' ? 'jobs' : 'rocket';
}

/** The screen on which the player gets on with a goal. */
export function placeOfGoal(company: Company, goal: ChapterGoal): Area {
  const areas = areasOf(company);
  switch (goal) {
    case 'lab':
      return 'build';
    case 'eyes':
      return areas.includes('research') ? 'research' : 'build';
    case 'whole-earth': {
      const signed = company.contracts.some(
        ({ mission, stage }) => mission === MILESTONE && stage === 'signed',
      );
      return signed ? 'craft' : 'jobs';
    }
    case 'first-signal':
      return company.achieved.includes(FIRST_MISSION) ? 'wall' : 'jobs';
    case 'launch-pad':
      return 'build';
    case 'edge-of-space':
    case 'own-orbit':
    case 'station':
      if (!areas.includes('rocket')) return 'build';
      return goal === 'edge-of-space' ? 'rocket' : placeOnWay(company);
    case 'crew':
      return areas.includes('astronauts') ? 'astronauts' : 'build';
    case 'rocket-lands':
      if (canComeBack(company) && placesIn(company).length === 0) return 'build';
      return canComeBack(company) ? 'rocket' : 'research';
    case 'first-human':
    case 'moon-robot':
    case 'moon-landing':
      return placeOnWay(company);
    case 'to-mars':
    case 'mars-scout':
    case 'rover-lands':
      return aimOf(company).length > 0 || waitsFor(company) ? placeOnWay(company) : 'mars';
    case 'red-yard':
    case 'old-river':
      return 'mars';
    case 'ship-built':
      return aimOf(company).length > 0 ? placeOnWay(company) : 'europa';
    case 'past-home':
    case 'at-jupiter':
    case 'strong-signs':
    case 'ocean':
      return 'europa';
  }
}

/** The goal that was reached with what a notice tells of, or null if it was none. */
export function goalOfNotice(company: Company, { id, kind, values }: Notice): ChapterGoal | null {
  if (kind === 'building-ready' && values['building'] === 'pad')
    return values['level'] === 1 ? 'launch-pad' : null;
  if (kind === 'building-ready')
    // Whoever had a lab before has reached the goal long ago.
    return values['building'] === 'lab' &&
      values['level'] === 1 &&
      !company.hadLab &&
      company.technologies.length === 0
      ? 'lab'
      : null;
  if (kind !== 'research-done') return null;
  const { technologies } = findMission(MILESTONE);
  const needed = (technology: unknown) => technologies.some((one) => one === technology);
  // Only the last one of them completes the goal.
  const last = company.notices.findLast(
    (one) => one.kind === 'research-done' && needed(one.values['technology']),
  );
  return last?.id === id && technologies.every((one) => knows(company, one)) ? 'eyes' : null;
}

/** The goal that was reached with a flight, or null if it was none. */
export function goalOfFlight(company: Company, { craft, outcome }: FlightReport) {
  if (outcome !== 'success') return null;
  const first = company.reports.find(
    (one) => one.outcome === 'success' && missionOfReport(company, one) === FIRST_MISSION,
  );
  return first?.craft === craft ? ('first-signal' as const) : null;
}

/** Something that has become possible without being bought. */
export type Unlock = 'larger' | 'land' | 'extras';
export interface Marks {
  readonly goals: readonly ChapterGoal[];
  /** Whether the chapter that is played has ended. Its own screen celebrates that. */
  readonly over: readonly number[];
  readonly larger: boolean;
  readonly extras: boolean;
  /** Plots that the agency had when a neighbour was ready to sell the next one, or null. */
  readonly land: number | null;
}

/** Everything worth a small celebration, as it is now. It follows from the game, so nothing is saved. */
export function marksOf(company: Company): Marks {
  const chapters = chaptersOf(company);
  return {
    goals: chapters.flatMap(({ steps }) => steps.filter(({ done }) => done).map(({ key }) => key)),
    over: chapters.filter(({ state }) => state === 'done').map(({ number }) => number),
    larger: winsOf(company) >= LEVEL_NEEDS[2].wins,
    extras: areasOf(company).includes('extras'),
    land: landForSale(company)[0]?.ready ? company.plots : null,
  };
}

export interface Fresh {
  readonly goals: readonly ChapterGoal[];
  readonly unlocks: readonly Unlock[];
}

/** What is new between two moments of the same game. The end of a chapter has its own screen. */
export function freshMarks(before: Marks, after: Marks): Fresh {
  const ended = after.over.some((number) => !before.over.includes(number));
  return {
    goals: ended ? [] : after.goals.filter((key) => !before.goals.includes(key)),
    unlocks: [
      ...(after.larger && !before.larger ? (['larger'] as const) : []),
      ...(after.land !== null && after.land !== before.land ? (['land'] as const) : []),
      ...(after.extras && !before.extras ? (['extras'] as const) : []),
    ],
  };
}
