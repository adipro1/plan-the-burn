import {
  type ChapterGoal,
  type ChapterInfo,
  CHAPTERS,
  STILL_TO_COME,
} from '../../data/company/chapters.ts';
import { FIRST_MISSION, findMission } from '../../data/company/missions.ts';
import { progress } from './contracts.ts';
import { MILESTONE } from './guide.ts';
import { levelOf } from './land.ts';
import { knows } from './research.ts';
import { SPACE } from '../../data/company/rockets.ts';
import { chapterOf, hangarOf } from './rocket/hangar.ts';
import type { Company } from './state.ts';

export interface GoalState {
  readonly key: ChapterGoal;
  readonly have: number;
  readonly needed: number;
  readonly done: boolean;
  /** The game does not lead there yet. */
  readonly later: boolean;
}

export interface ChapterState extends ChapterInfo {
  /** `done`, the one that is played now, or one that is still to come. */
  readonly state: 'done' | 'now' | 'later';
  readonly steps: readonly GoalState[];
}

const step = (key: ChapterGoal, have: number, needed: number): GoalState => ({
  key,
  have: Math.min(have, needed),
  needed,
  done: have >= needed,
  later: STILL_TO_COME.includes(key) && have < needed,
});

function goalState(company: Company, key: ChapterGoal): GoalState {
  switch (key) {
    case 'first-signal':
      return step(key, company.achieved.includes(FIRST_MISSION) ? 1 : 0, 1);
    case 'lab':
      return step(
        key,
        levelOf(company, 'lab') > 0 || company.hadLab || company.technologies.length > 0 ? 1 : 0,
        1,
      );
    case 'eyes': {
      const { technologies } = findMission(MILESTONE);
      return step(
        key,
        technologies.filter((one) => knows(company, one)).length,
        technologies.length,
      );
    }
    case 'whole-earth': {
      if (company.achieved.includes(MILESTONE)) return step(key, 3, 3);
      const { done, needed } = progress(company, findMission(MILESTONE));
      return step(key, done, needed);
    }
    case 'launch-pad':
      return step(key, levelOf(company, 'pad') > 0 ? 1 : 0, 1);
    case 'edge-of-space':
      return step(key, Math.floor(hangarOf(company).highest), SPACE);
    case 'own-orbit':
      return step(key, hangarOf(company).orbits, 1);
    // The station itself, and the craft that docks with it.
    case 'station': {
      const { jobs } = hangarOf(company);
      return step(key, Math.min(1, jobs['station'] ?? 0) + Math.min(1, jobs['docking'] ?? 0), 2);
    }
  }
}

/** All chapters, with how far the agency has come. */
export function chaptersOf(company: Company): ChapterState[] {
  let found = false;
  return CHAPTERS.map((chapter) => {
    const goals = chapter.number <= chapterOf(company) ? chapter.goals : [];
    const steps = goals.map((key) => goalState(company, key));
    const done = steps.length > 0 && steps.every((one) => one.done);
    const state = done ? 'done' : found ? 'later' : 'now';
    if (!done) found = true;
    return { ...chapter, goals, steps, state };
  });
}
