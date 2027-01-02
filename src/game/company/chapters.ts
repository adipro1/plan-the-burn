import {
  type ChapterGoal,
  type ChapterInfo,
  CHAPTERS,
  STILL_TO_COME,
} from '../../data/company/chapters.ts';
import { CREW } from '../../data/company/astronauts.ts';
import { FIRST_MISSION, findMission } from '../../data/company/missions.ts';
import { progress } from './contracts.ts';
import { MILESTONE } from './guide.ts';
import { levelOf } from './land.ts';
import { ENOUGH, HALVES } from '../../data/company/europa.ts';
import { tourOf } from './europa/agency.ts';
import { WAY_ASKS } from './europa/voyage.ts';
import { roverOf } from './mars/agency.ts';
import { knows } from './research.ts';
import { ROCKET_JOBS, SPACE } from '../../data/company/rockets.ts';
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
    // Three people have said yes.
    case 'crew': {
      const { crew = [], weeks = 0 } = company.astronauts ?? {};
      return step(key, weeks > 0 ? CREW.taken : crew.length, CREW.taken);
    }
    case 'rocket-lands':
      return step(key, hangarOf(company).lessons?.landed ?? 0, 1);
    case 'first-human':
    case 'moon-robot':
      return flown(company, key, key);
    case 'moon-landing':
      return flown(company, key, 'moon-crew');
    case 'to-mars':
      return step(key, company.mars?.swung === undefined ? 0 : 1, 1);
    // Whoever dares the landing without any scout has something that works there, too.
    case 'mars-scout':
      return step(key, company.mars?.onMars.length ?? 0, 1);
    case 'red-yard':
      return step(key, company.mars?.drove !== undefined || company.mars?.drive?.end ? 1 : 0, 1);
    case 'rover-lands':
      return step(key, roverOf(company) ? 1 : 0, 1);
    case 'old-river':
      return step(key, company.mars?.drive?.end ? 1 : 0, 1);
    case 'ship-built': {
      const up = company.europa?.up ?? {};
      return step(key, HALVES.filter((half) => up[half] !== undefined).length, HALVES.length);
    }
    case 'past-home':
      return step(
        key,
        (company.europa?.choices.length ?? 0) > WAY_ASKS.indexOf('earth') ? 1 : 0,
        1,
      );
    case 'at-jupiter':
      return step(key, company.europa?.tour ? 1 : 0, 1);
    // Whoever flies the last dive with less has found what there is to find.
    case 'strong-signs':
      return step(
        key,
        company.europa?.end ? ENOUGH : Math.floor(tourOf(company)?.home ?? 0),
        ENOUGH,
      );
    case 'ocean':
      return step(key, company.europa?.end ? 1 : 0, 1);
  }
}
/** A goal that is one job. As long as that is not in the game, everybody only sees it. */
function flown(company: Company, key: ChapterGoal, job: string): GoalState {
  const state = step(key, hangarOf(company).jobs[job] ?? 0, 1);
  return { ...state, later: !state.done && !Object.hasOwn(ROCKET_JOBS, job) };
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
