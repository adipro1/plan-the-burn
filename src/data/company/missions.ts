import type { Difficulty, TeamName } from '../../game/company/state.ts';
import { BETS } from './bets.ts';
import { JOBS_WITH_CHARACTER } from './jobs.ts';
import type { Twist } from './twists.ts';

/** What a part can do. A mission asks for functions, so the player chooses the parts. */
export type PartFunction =
  'radio' | 'camera' | 'receiver' | 'grapple' | 'engine' | 'cover' | 'computer';

export interface Cargo {
  readonly mass: number;
  readonly uses: number;
}

export interface Mission {
  readonly key: string;
  readonly type: 'handmade' | 'small' | 'milestone' | 'rescue' | 'bet';
  readonly client: string;
  /** M in total, before a small contract is adapted to its client. */
  readonly pay: number;
  /** Days from signing to the deadline, on normal difficulty. */
  readonly days: number;
  readonly equipment: readonly PartFunction[];
  /** What the client brings along: kg, and W that it needs. It takes no spot. */
  readonly cargo?: Cargo;
  /** km above the ground. */
  readonly altitude: number;
  /** m/s that the spacecraft's own engine has to give, or null if it needs none. */
  readonly deltaV: number | null;
  /** Suggested people in each team. */
  readonly staff: Readonly<Record<TeamName, number>>;
  readonly technologies: readonly string[];
  /** Missions that have to succeed before this one is offered. */
  readonly after: readonly string[];
  /** M a month if the player keeps the satellite, or null if it belongs to the client. */
  readonly ownIncome: number | null;
  /** How long the satellite works in orbit. */
  readonly lifeDays: number;
  /** Successful flights until the contract is fulfilled. */
  readonly flights: number;
  /** Share of the pay that comes with the signature, where it is not the usual one. */
  readonly advance?: number;
  /** What a loss costs besides the satellite: M, and a part of the good name for a year. */
  readonly penalty?: { readonly money: number; readonly fame: number };
  /** A fault that the cargo can have, and how likely it is. */
  readonly delicate?: { readonly fault: string; readonly likely: number };
  /** What makes the job different from the others. */
  readonly twist?: Twist;
  /** One place for each of several satellites, each with its own rules. */
  readonly legs?: readonly Leg[];
  /** Successful flights before the client has heard of the agency. */
  readonly wins?: number;
  /** After the deadline the pay falls every ten days instead of every month. */
  readonly strict?: true;
}

/** One satellite of a job that needs several. */
export interface Leg {
  readonly key: string;
  readonly altitude: number;
  readonly twist: Twist;
}

/** Three years. */
const LIFE = 1080;
const SMALL_STAFF = { engineering: 2, assembly: 3, research: 0, operations: 1 };
const LARGER_STAFF = { engineering: 3, assembly: 4, research: 1, operations: 2 };

export const FIRST_MISSION = 'university-radio';
export const RESCUE_MISSION = 'rescue-job';

const HANDMADE: readonly Mission[] = [
  {
    key: FIRST_MISSION,
    type: 'handmade',
    client: 'university',
    pay: 4.5,
    days: 180,
    equipment: ['radio'],
    altitude: 500,
    deltaV: null,
    staff: SMALL_STAFF,
    technologies: [],
    after: [],
    ownIncome: null,
    lifeDays: LIFE,
    flights: 1,
  },
  {
    key: 'weather-camera',
    type: 'handmade',
    client: 'weather-service',
    pay: 5,
    days: 180,
    equipment: ['radio', 'camera'],
    altitude: 600,
    deltaV: null,
    staff: LARGER_STAFF,
    technologies: ['earth-camera'],
    after: [FIRST_MISSION],
    // A cloud has to be seen before it is a storm: the big camera, or the small one held still.
    twist: { asks: { sharp: 2 } },
    ownIncome: 0.12,
    lifeDays: LIFE,
    flights: 1,
  },
  {
    key: 'ship-tracking',
    type: 'handmade',
    client: 'harbour-office',
    pay: 4.6,
    days: 180,
    equipment: ['radio', 'receiver'],
    altitude: 550,
    deltaV: null,
    staff: LARGER_STAFF,
    technologies: ['better-antenna'],
    after: [FIRST_MISSION],
    // Ships also sail through the longest night.
    twist: { dark: 1.6 },
    ownIncome: 0.1,
    lifeDays: LIFE,
    flights: 1,
  },
  {
    key: 'space-junk',
    type: 'handmade',
    client: 'orbit-watch',
    pay: 7,
    days: 240,
    equipment: ['radio', 'grapple', 'engine'],
    altitude: 700,
    // From the drop-off at 500 km up to the junk, and most of the way down again with it.
    deltaV: 200,
    staff: LARGER_STAFF,
    technologies: ['small-thrusters', 'star-tracker'],
    after: [FIRST_MISSION],
    ownIncome: null,
    lifeDays: LIFE,
    flights: 1,
  },
  {
    key: 'earth-photos',
    type: 'milestone',
    client: 'earth-atlas',
    pay: 14,
    days: 540,
    equipment: ['radio', 'camera', 'computer'],
    altitude: 600,
    deltaV: null,
    staff: LARGER_STAFF,
    // Three places on Earth, and none of them is content with the satellite for another.
    legs: [
      { key: 'day', altitude: 600, twist: { asks: { sharp: 3, signal: 3, life: 2 } } },
      { key: 'ice', altitude: 700, twist: { asks: { sharp: 3, warmth: 2, life: 2 }, most: 122 } },
      {
        key: 'night',
        altitude: 550,
        twist: { asks: { sharp: 2, signal: 2, life: 2 }, dark: 1.3, room: 20 },
      },
    ],
    // Good pictures, a strong enough radio to send them, and years of work without a repair.
    technologies: ['earth-camera', 'better-antenna', 'reliable-electronics'],
    after: [FIRST_MISSION],
    ownIncome: 0.08,
    lifeDays: LIFE,
    flights: 3,
  },
];

/** The job that comes with a rescue. Its pay depends on how much money is missing. */
const RESCUE: Mission = {
  key: RESCUE_MISSION,
  type: 'rescue',
  client: 'freight-broker',
  pay: 0,
  days: 120,
  equipment: ['radio'],
  altitude: 500,
  deltaV: null,
  staff: SMALL_STAFF,
  technologies: [],
  after: [],
  ownIncome: null,
  lifeDays: LIFE,
  flights: 1,
};

type Job = Pick<Mission, 'pay' | 'equipment' | 'technologies' | 'cargo'>;
type Orbit = Pick<Mission, 'altitude' | 'deltaV'> & {
  readonly payFactor: number;
  readonly equipment: readonly PartFunction[];
  readonly technologies: readonly string[];
};

/** The building blocks of small contracts: what to do, and where. */
const JOBS: Readonly<Record<string, Job>> = {
  message: { pay: 3.2, equipment: ['radio'], technologies: [] },
  // Needs little space but a lot of power, so the small battery is not enough.
  experiment: { pay: 3.6, equipment: ['radio'], technologies: [], cargo: { mass: 15, uses: 20 } },
  // Almost as much as the frame can carry. There is no weight left for anything better.
  load: { pay: 3.7, equipment: ['radio'], technologies: [], cargo: { mass: 112, uses: 0 } },
  photo: {
    pay: 3.9,
    equipment: ['radio', 'camera'],
    technologies: ['earth-camera'],
  },
  signal: {
    pay: 3.6,
    equipment: ['radio', 'receiver'],
    technologies: ['better-antenna'],
  },
};
const ORBITS: Readonly<Record<string, Orbit>> = {
  low: { altitude: 450, deltaV: null, payFactor: 1, equipment: [], technologies: [] },
  middle: { altitude: 600, deltaV: null, payFactor: 1.05, equipment: [], technologies: [] },
  // The rented rocket lets go at 500 km. Two burns from there to 1000 km need about 260 m/s.
  high: {
    altitude: 1000,
    deltaV: 280,
    payFactor: 1.25,
    equipment: ['engine'],
    technologies: ['small-thrusters'],
  },
};

/** Who asks for small contracts, and what they pay compared with the usual price. */
export const SMALL_CLIENTS: readonly { readonly key: string; readonly pay: number }[] = [
  { key: 'school', pay: 0.92 },
  { key: 'radio-club', pay: 0.95 },
  { key: 'farm-union', pay: 1 },
  { key: 'mountain-rescue', pay: 1 },
  { key: 'shipping-line', pay: 1.08 },
];
/** Somebody in a hurry pays more. */
export const HURRY: readonly { readonly days: number; readonly pay: number }[] = [
  { days: 1, pay: 1 },
  { days: 0.7, pay: 1.12 },
];

const SMALL: readonly Mission[] = Object.entries(JOBS).flatMap(([jobKey, job]) =>
  // With the heavy load on board, no engine and tank would fit any more.
  Object.entries(ORBITS)
    .filter(([orbitKey]) => jobKey !== 'load' || orbitKey !== 'high')
    .map(([orbitKey, orbit]): Mission => ({
      key: `small-${jobKey}-${orbitKey}`,
      type: 'small',
      client: '',
      pay: job.pay * orbit.payFactor,
      days: 150,
      equipment: [...job.equipment, ...orbit.equipment],
      ...(job.cargo && { cargo: job.cargo }),
      altitude: orbit.altitude,
      deltaV: orbit.deltaV,
      staff: SMALL_STAFF,
      technologies: [...job.technologies, ...orbit.technologies],
      after: [],
      ownIncome: null,
      lifeDays: LIFE,
      flights: 1,
    })),
);

export const MISSIONS: readonly Mission[] = [
  ...HANDMADE,
  ...JOBS_WITH_CHARACTER,
  ...SMALL,
  ...BETS,
  RESCUE,
];

export function findMission(key: string): Mission {
  const mission = MISSIONS.find((m) => m.key === key);
  if (!mission) throw new Error(`There is no mission ${key}.`);
  return mission;
}

/** M on the first day. */
export const START_MONEY: Readonly<Record<Difficulty, number>> = { easy: 12, normal: 8, hard: 7 };
/** Factor on every deadline. */
export const DEADLINES: Readonly<Record<Difficulty, number>> = { easy: 1.4, normal: 1, hard: 0.8 };
