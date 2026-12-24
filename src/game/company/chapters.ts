import { type ChapterGoal, type ChapterInfo, CHAPTERS } from '../../data/company/chapters.ts';
import { FIRST_MISSION, findMission } from '../../data/company/missions.ts';
import { progress } from './contracts.ts';
import { MILESTONE } from './guide.ts';
import { levelOf } from './land.ts';
import { knows } from './research.ts';
import type { Company } from './state.ts';

export interface GoalState {
  readonly key: ChapterGoal;
  readonly have: number;
  readonly needed: number;
  readonly done: boolean;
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
  }
}

/** All chapters, with how far the agency has come. */
export function chaptersOf(company: Company): ChapterState[] {
  let found = false;
  return CHAPTERS.map((chapter) => {
    const steps = chapter.goals.map((key) => goalState(company, key));
    const done = steps.length > 0 && steps.every((one) => one.done);
    const state = done ? 'done' : found ? 'later' : 'now';
    if (!done) found = true;
    return { ...chapter, steps, state };
  });
}
