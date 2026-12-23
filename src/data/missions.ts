import type { Design } from './parts.ts';

export type MissionId =
  'first-orbit' | 'higher-ground' | 'clean-sweep' | 'long-look' | 'weather-eye' | 'fixed-star';

/** Where one point of the finished orbit has to be. Heights above the surface of Earth, km. */
export interface Range {
  readonly from: number;
  readonly to: number;
  /** Full marks for accuracy. */
  readonly best: number;
}

export interface Goal {
  readonly lowest: Range;
  readonly highest: Range;
}

export interface Terms {
  /** What the craft may cost, credits. */
  readonly cap: number;
  readonly goal: Goal;
}

export interface Mission {
  readonly id: MissionId;
  /** The story missions follow each other. Contracts are chosen freely. */
  readonly kind: 'story' | 'contract';
  /** Opens when this mission has been completed. */
  readonly after?: MissionId;
  readonly start:
    /** An arc that has just been left by the booster. */
    | { readonly highest: number; readonly lowest: number; readonly secondsBeforeTop: number }
    /** A round orbit. */
    | { readonly height: number };
  /** kg */
  readonly payload: number;
  /** Typical change in speed that it takes, burn losses included, m/s. */
  readonly need: number;
  readonly standard: Terms;
  /** Half the tolerance and a lower budget, for one and a half times the points. */
  readonly ambitious?: Terms;
  /** Research points for a perfect flight. */
  readonly points: number;
  /** The strongest burn that the handle can pull, m/s. */
  readonly strongest: number;
  /** The craft that is already built, or the one to start from. */
  readonly design: Design;
  /** The first flight has one burn, already placed. */
  readonly placedBurn?: number;
}

const FIRST_CRAFT: Design = {
  frame: 'light',
  engine: 'a',
  tank: 's',
  guidance: 'basic',
  power: 'battery',
};

/** A height for both ends of a round orbit, with the same room above and below. */
function round(height: number, room: number): Goal {
  const range = { from: height - room, to: height + room, best: height };
  return { lowest: range, highest: range };
}

const ANYWHERE: Range = { from: -Infinity, to: Infinity, best: 0 };

export const FIRST_ORBIT: Mission = {
  id: 'first-orbit',
  kind: 'story',
  start: { highest: 250, lowest: -400, secondsBeforeTop: 300 },
  payload: 500,
  need: 203,
  standard: {
    cap: 15,
    goal: {
      lowest: { from: 180, to: 400, best: 250 },
      highest: { from: 180, to: 400, best: 250 },
    },
  },
  points: 60,
  strongest: 400,
  design: FIRST_CRAFT,
  placedBurn: 300,
};

export const MISSIONS: readonly Mission[] = [
  FIRST_ORBIT,
  {
    id: 'higher-ground',
    kind: 'story',
    after: 'first-orbit',
    start: { height: 300 },
    payload: 1900,
    need: 274,
    standard: { cap: 24, goal: round(800, 25) },
    points: 90,
    strongest: 300,
    design: FIRST_CRAFT,
  },
  {
    id: 'clean-sweep',
    kind: 'contract',
    after: 'first-orbit',
    start: { height: 600 },
    payload: 2000,
    need: 157,
    standard: {
      cap: 22,
      goal: { lowest: { from: -Infinity, to: 60, best: 30 }, highest: ANYWHERE },
    },
    ambitious: {
      cap: 16,
      goal: { lowest: { from: -Infinity, to: 60, best: 30 }, highest: ANYWHERE },
    },
    points: 50,
    strongest: 300,
    design: FIRST_CRAFT,
  },
  {
    id: 'long-look',
    kind: 'contract',
    after: 'first-orbit',
    start: { height: 300 },
    payload: 500,
    need: 625,
    standard: { cap: 22, goal: longLook(100) },
    ambitious: { cap: 16, goal: longLook(50) },
    points: 60,
    strongest: 900,
    design: FIRST_CRAFT,
  },
  {
    id: 'weather-eye',
    kind: 'contract',
    after: 'first-orbit',
    start: { height: 300 },
    payload: 1500,
    need: 473,
    standard: { cap: 24, goal: round(1200, 40) },
    ambitious: { cap: 16, goal: round(1200, 20) },
    points: 70,
    strongest: 450,
    design: FIRST_CRAFT,
  },
  {
    id: 'fixed-star',
    kind: 'contract',
    after: 'higher-ground',
    start: { height: 300 },
    payload: 400,
    need: 3893,
    standard: { cap: 45, goal: round(35786, 500) },
    ambitious: { cap: 35, goal: round(35786, 250) },
    points: 120,
    strongest: 3000,
    design: FIRST_CRAFT,
  },
];

function longLook(room: number): Goal {
  return {
    lowest: { from: 300 - room, to: 300 + room, best: 300 },
    highest: { from: 3000 - room, to: 3000 + room, best: 3000 },
  };
}

export function findMission(id: MissionId): Mission {
  return MISSIONS.find((mission) => mission.id === id) ?? FIRST_ORBIT;
}
