import type { ChapterGoal } from '../../data/company/chapters.ts';
import { FIRST_MISSION } from '../../data/company/missions.ts';
import { LEVEL_NEEDS } from '../../data/company/buildings.ts';
import { chaptersOf, type ChapterState, type GoalState } from './chapters.ts';
import { type Area, areasOf, MILESTONE } from './guide.ts';
import { landForSale, winsOf } from './land.ts';
import type { Company } from './state.ts';

/** The chapter that can be played now. After the last one that is built, it stays that one. */
export function chapterNow(company: Company): ChapterState {
  const built = chaptersOf(company).filter(({ steps }) => steps.length > 0);
  const now = built.find(({ state }) => state === 'now') ?? built.at(-1);
  if (!now) throw new Error('No chapter has goals.');
  return now;
}

/** The next goal of a chapter, or null once all are reached. */
export const nextGoal = ({ steps }: ChapterState): GoalState | null =>
  steps.find(({ done }) => !done) ?? null;

/** How much of a chapter is done, from 0 to 1. Every goal counts the same. */
export const shareOf = ({ steps }: ChapterState): number =>
  steps.reduce((sum, { have, needed }) => sum + have / needed, 0) / Math.max(1, steps.length);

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
  }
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
