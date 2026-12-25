import type { Situation } from './astronauts.ts';

/** The crew capsule: what can be built, what it weighs, and what may go wrong with people in it. */
export type Seats = 1 | 3;

export interface HullInfo {
  /** kg of the empty capsule with its service part, without everything that the player chooses. */
  readonly hull: number;
  /** kg of it that is thrown off after the last burn. */
  readonly service: number;
  /** N of the engine in that part. */
  readonly thrust: number;
  /** m across the shield. */
  readonly width: number;
  /** m² that the shield covers. It is a little more than a flat disc. */
  readonly shield: number;
  /** kg of the rocket that pulls it away. */
  readonly escape: number;
  /** m² and kg of the second parachute, and m² of the first. */
  readonly spare: { readonly cloth: number; readonly mass: number };
  readonly cloth: number;
  /** M */
  readonly price: number;
}
export const HULLS: Readonly<Record<Seats, HullInfo>> = {
  1: {
    hull: 610,
    service: 170,
    thrust: 2200,
    width: 1.9,
    shield: 3.3,
    escape: 150,
    spare: { cloth: 120, mass: 42 },
    cloth: 190,
    price: 2.4,
  },
  3: {
    hull: 1370,
    service: 360,
    thrust: 4800,
    width: 2.7,
    shield: 6.6,
    escape: 310,
    spare: { cloth: 260, mass: 88 },
    cloth: 410,
    price: 4.6,
  },
};

export const CAPSULE = {
  /** kg of one person with suit and seat. */
  person: 135,
  /** kg of air, water and food for one person and one day, with their bottles. */
  day: 8,
  /** Days that the bottles can hold. */
  air: { least: 1, most: 14 },
  /** mm of the shield, and kg of one cubic metre of it. */
  shield: { least: 10, most: 60, step: 5, dense: 1000 },
  /** kg of one window. More than one makes steering by hand more exact. */
  window: 14,
  windows: [1, 2, 3],
  /** Added to a call by hand for each window after the first. */
  view: 0.04,
} as const;

/** What Toni or somebody on board says aloud before the launch. */
export const WARNINGS = [
  'no-escape',
  'no-escape-test',
  'no-dummy',
  'thin-shield',
  'no-spare',
  'little-air',
  'tired',
  'untrained',
] as const;
export type Warning = (typeof WARNINGS)[number];

/** Hidden faults, before and after a flight or a test without people. */
export const CREW_ODDS = {
  /** The escape rocket fires late. */
  late: { untried: 0.25, tried: 0.02 },
  /** A flaw in the shield, and the share of its depth that is left there. */
  flaw: {
    untried: { chance: 0.4, least: 0.32, most: 0.6 },
    tried: { chance: 0.1, least: 0.45, most: 0.8 },
  },
  /** The first parachute stays tied up. */
  tied: { untried: 0.09, tried: 0.03 },
  /** The engine does not start, and everybody waits for a day. */
  waits: 0.2,
  /** Something burns or leaks, and costs so many days of air if it is handled well, so and badly. */
  costs: { well: 0, half: 0.4, badly: 1 },
} as const;

/** What can happen up there while somebody sits in it, and how it ends if nobody can handle it. */
export const ORBIT_TROUBLES: readonly Situation[] = ['weightless', 'smoke', 'leak', 'dark', 'spin'];
/** These take air with them. */
export const TAKES_AIR: readonly Situation[] = ['smoke', 'leak'];

/** 0 to 1: how bad each kind of accident is for people, before anything protects them. */
export const DANGER = {
  /** The rocket breaks and nothing pulls the capsule away. */
  alone: 0.95,
  /** It is pulled away a second too late, and in time. */
  late: 0.6,
  escaped: 0.15,
  /** It separates by itself, high up where the air is thin. */
  high: 0.25,
  /** The shield has a hole. */
  hole: 0.55,
  /** It meets the water too fast, for each m/s over what it takes. */
  hard: 0.08,
  /** A push that nobody trains for, for each g over the limit. */
  push: 0.06,
  /** Trouble in orbit that nobody could handle. */
  badly: 0.35,
} as const;

/** The jobs of this part. `days` is how long they stay, and `seats` what the capsule needs. */
export interface CrewJob {
  readonly days: number;
  readonly seats: Seats;
  /** People on board, if one of the seats is for something else. */
  readonly people?: 2;
  /** Nobody sits in it but the dummy. */
  readonly dummy?: true;
}
export const CREW_JOBS: Readonly<Record<string, CrewJob>> = {
  'dummy-first': { days: 1, seats: 1, dummy: true },
  'first-human': { days: 1, seats: 1 },
  'dummy-three': { days: 7, seats: 3, dummy: true },
  'week-above': { days: 7, seats: 3 },
  // There, a day and a half on the ground, and back.
  'moon-crew': { days: 9, seats: 3 },
  // They are there after a day.
  'station-crew': { days: 2, seats: 3, people: 2 },
  'station-guest': { days: 2, seats: 3, people: 2 },
};
/** M for changing the capsule on a rocket that is finished already. The crane has to come. */
export const REFIT = 0.5;
/** The same flight with the dummy, for whoever would rather not be the first. */
export const DUMMY_FOR: Readonly<Record<string, string>> = {
  'first-human': 'dummy-first',
  'week-above': 'dummy-three',
  'station-crew': 'dummy-three',
  'station-guest': 'dummy-three',
};
/** Tried from the pad in one afternoon, without a rocket. The first time with each capsule somebody pays, M. */
export const ESCAPE_TEST = { key: 'escape-test', cost: 1.2, pay: 2 } as const;
