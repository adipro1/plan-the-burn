import type { RocketGoalKey } from '../../../data/company/rockets.ts';
import type { Chapter } from '../../../data/company/technologies.ts';
import type { RocketEnd, RocketFailure } from '../../../sim/rocketAscent.ts';
import type { Company, TestStrength } from '../state.ts';
import type { RocketPlan } from './design.ts';
import type { EngineLessons, RocketFault, RocketRisk } from './faults.ts';
import type { StandResult } from './stand.ts';

/** A rocket that is being built, stands ready, or is on its way to the pad. */
export interface BuiltRocket {
  readonly id: number;
  readonly name: string;
  readonly plan: RocketPlan;
  readonly goal: RocketGoalKey;
  /** kg */
  readonly payload: number;
  /** Key in the list of rocket jobs, or null for a test flight. */
  readonly job: string | null;
  stage: 'building' | 'ready' | 'firing' | 'rolling' | 'pad';
  /** Day on which the present stage ends, where that is known. */
  until: number | null;
  risks: RocketRisk[];
  /** The player does not see faults that are not found. */
  faults: RocketFault[];
  /** M so far. */
  cost: number;
  /** Its engines were fired on the stand. Older saves have none. */
  firings?: EngineFiring[];
  /** The player has not closed the card of its last firing yet. */
  unread?: true;
}

/** One firing on the stand, with what the player has to know about it. */
export interface EngineFiring {
  readonly how: TestStrength;
  readonly end: StandResult['end'];
  /** Seconds after ignition when it was over. */
  readonly at: number;
  /** Keys of the faults that were found and mended. */
  readonly found: readonly string[];
  /** Good engines that did not stand the hard firing. */
  readonly broke: boolean;
  /** M and days, with the mending after an explosion. */
  readonly price: number;
  readonly days: number;
}

/** One flight of an own rocket, with everything that is needed to fly exactly the same one again. */
export interface RocketReport {
  readonly id: number;
  readonly day: number;
  readonly name: string;
  readonly plan: RocketPlan;
  readonly goal: RocketGoalKey;
  readonly payload: number;
  readonly job: string | null;
  readonly lean: number;
  /** The faults that showed. The calculation makes everything else from them. */
  readonly failures: readonly RocketFailure[];
  readonly end: RocketEnd;
  /** km */
  readonly highest: number;
  /** It did what it was sent for. */
  readonly success: boolean;
  /** Higher than any own rocket before. */
  readonly record: boolean;
  readonly pay: number;
  readonly cost: number;
}

export interface Hangar {
  /** The rocket on the drawing board, so that nothing is lost when the workshop is closed. */
  draft: { name: string; plan: RocketPlan; job: string | null } | null;
  /** One at a time. */
  rocket: BuiltRocket | null;
  /** The last ones, oldest first. */
  reports: RocketReport[];
  /** What has been learned about each type of engine. */
  engines: Record<string, EngineLessons>;
  /** Successful flights by rocket: its plan as text. */
  flown: Record<string, number>;
  /** km */
  highest: number;
  /** Own rockets that reached an orbit. */
  orbits: number;
  /** Rocket jobs that have been done, by key. */
  jobs: Record<string, number>;
  /** The flight whose card the player has not closed yet. Older saves know none. */
  unread?: number;
}

/** How a rocket is lost. Every other end is a flight that went where its engines took it. */
export const LOST: readonly RocketEnd[] = ['tipped-over', 'exploded', 'broke-up', 'no-liftoff'];

export const chapterOf = (company: Company): Chapter => company.chapter ?? 1;

/** Whether the money is meant for the launch pad: chapter 2 has begun, and there is none yet. */
export const savesForPad = (company: Company): boolean =>
  chapterOf(company) === 2 && company.buildings.every(({ kind }) => kind !== 'pad');

export const hangarOf = (company: Company): Hangar =>
  company.hangar ?? {
    draft: null,
    rocket: null,
    reports: [],
    engines: {},
    flown: {},
    highest: 0,
    orbits: 0,
    jobs: {},
  };
