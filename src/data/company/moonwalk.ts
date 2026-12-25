import type { Call } from './astronauts.ts';
import type { RocketJobInfo } from './rockets.ts';

/**
 * People on the Moon: what the way there weighs, what it takes, and what can go wrong. Two flights of
 * the largest rocket. The first one brings the lander and a full stage into an orbit round the Earth.
 * The second one brings the ship with three people and another stage. There they become one craft.
 */
export const MOONSHIP = {
  /** kg of the tank, the engine and everything else behind the capsule, without propellant. */
  engine: 250,
  /** s */
  isp: 318,
  /** The stage that pushes: one petrel engine and its tank. Both flights carry the same one. */
  tug: { dry: 620, isp: 360 },
  /** Share more than the calculated way needs, there and back. */
  spare: { there: 1.01, back: 1.05 },
  /** kg on top of each of the two rockets. The heaviest ship that fits decides it. */
  payload: 14_000,
} as const;

/** The shield for the way home from the Moon is made of another cork: it stands much more heat. */
export const MOON_SHIELD = {
  /** W/m² from which on pieces of it tear off. */
  strongest: 4e6,
  /** km/s and degrees at the edge of the air. */
  speed: 11,
  angle: 5.9,
} as const;

/** Days of air for everybody: there, down on the Moon, and back. */
export const MOON_DAYS = { walk: 1.7, half: 0.4, badly: 1 } as const;

/** What is said aloud before the start, and by whom it can never be said that nobody knew. */
export const MOON_WARNINGS = [
  'no-robot',
  'thin-shield',
  'no-spare',
  'little-air',
  'tired',
  'untrained',
] as const;
export type MoonWarning = (typeof MOON_WARNINGS)[number];

/**
 * How much each of them wants to walk up there, 0 to 1. Below the middle somebody would be glad to be
 * the one who stays, and says so if they are asked.
 */
export const LONGS: Readonly<Record<string, number>> = {
  ines: 0.6,
  bogdan: 0.45,
  wanjiru: 1,
  emil: 0.55,
  soledad: 0.9,
  kenji: 0.1,
  priya: 1,
  callum: 0.95,
  zofia: 0.35,
  obinna: 0.8,
  maren: 0.75,
  tariq: 0.2,
  odile: 0.95,
  davi: 0.4,
};

/** From this skill on somebody is sure of what others only guess. */
export const SURE = 6;

/** What two people can do out there besides the flag, and what a client gives for it, M. */
export const WALKS = {
  /** In the crater lies ice that never saw the Sun. */
  ice: { site: 'crater', skill: 'science', gift: 5 },
  /** A cave from old lava. */
  hole: { site: 'tube', skill: 'nerve', gift: 4 },
  /** Over the plain until the lander is small. */
  far: { site: 'plain', skill: 'science', gift: 3 },
  /** The robot that came before them. Only where it stands. */
  robot: { site: null, skill: 'hands', gift: 4 },
  /** One call to somebody at home. It pays nothing. */
  call: { site: null, skill: null, gift: 0 },
} as const;
export type MoonErrand = keyof typeof WALKS;

/** What is wrong with the engine that has to bring them up again. It is always something small. */
export const SNAGS = ['switch', 'valve', 'clock'] as const;
export type Snag = (typeof SNAGS)[number];

/**
 * What an answer costs, whether it works or not: air for some hours, fuel, sleep, or somebody who has
 * to go outside. `risk` costs nothing at first, and twice as much if it goes wrong.
 */
export type MoonPrice = 'time' | 'fuel' | 'stress' | 'outside' | 'risk';
export const DOCK_PRICES: Readonly<Record<Call, MoonPrice>> = {
  book: 'time',
  hand: 'fuel',
  ear: 'stress',
  head: 'stress',
  bold: 'risk',
  help: 'time',
};
export const LIFT_PRICES: Readonly<Record<Snag, Readonly<Record<Call, MoonPrice>>>> = {
  switch: {
    book: 'time',
    hand: 'stress',
    ear: 'stress',
    head: 'fuel',
    bold: 'risk',
    help: 'time',
  },
  valve: {
    book: 'time',
    hand: 'outside',
    ear: 'outside',
    head: 'stress',
    bold: 'risk',
    help: 'time',
  },
  clock: {
    book: 'time',
    hand: 'fuel',
    ear: 'outside',
    head: 'stress',
    bold: 'risk',
    help: 'time',
  },
};
export const DOWN_PRICES: Readonly<Record<Call, MoonPrice>> = {
  book: 'time',
  hand: 'stress',
  ear: 'stress',
  head: 'stress',
  bold: 'risk',
  help: 'time',
};
export const MOON_PRICES = {
  /** Days of air for an answer that takes its time, and how much surer it is. */
  days: 0.3,
  calm: 0.04,
  /** Seconds of hovering that are gone when the two craft meet: by hand, after a scrape, after a miss. */
  fuel: { hand: 15, half: 30, badly: 60 },
  /** Seconds of hovering that the lander gives up for everything that two people need down there,
   * at least and at most. It is packed at the last moment, and nobody knows it exactly. */
  luggage: [94, 120],
  /** How much less sure everybody is after a night without sleep, and seconds less to decide. */
  tired: 0.06,
  hurry: 2,
  /** Little fuel on the way up makes it so much harder to find the ship again. */
  thin: 0.15,
} as const;
/**
 * How sure somebody with practice is of something up there. Nothing is ever certain so far from home:
 * the best of an ordinary crew reaches 8 in 10, and only great skill makes 9 of it.
 */
export const MOON_ODDS = { least: 0.08, share: 0.72, from: 6, more: 0.0225, most: 0.92 } as const;

/** How bad it is for the two of them if a landing goes wrong that somebody has warned about. */
export const MOON_DANGER = 0.9;

/** The two flights, for the list of jobs. */
/**
 * M that people from the city lend for the large pad once a robot stands on the Moon, what they get
 * back when somebody walks there, and the days until they ask again after a no.
 */
export const INVESTORS = { lend: 22, back: 26, again: 90 } as const;

export const MOONWALK_JOBS: Readonly<Record<'moon-lander-up' | 'moon-crew', RocketJobInfo>> = {
  'moon-lander-up': {
    goal: 'low',
    height: 0,
    payload: MOONSHIP.payload,
    pay: 46,
    again: 0,
    gear: { price: 12, days: 80 },
    advance: 0.75,
    // Whoever has lost one could not save for the next for years. The insurance builds a new one.
    second: 0.6,
    flown: 0,
    after: ['moon-robot'],
    either: [],
    needs: ['radiators', 'landing-engine', 'landing-radar', 'large-dish'],
    flights: 1,
    chapter: 3,
  },
  'moon-crew': {
    goal: 'low',
    height: 0,
    payload: MOONSHIP.payload,
    pay: 64,
    again: 0,
    gear: { price: 9, days: 60 },
    advance: 0.6,
    second: 0.4,
    flown: 0,
    after: ['moon-lander-up'],
    either: [],
    needs: ['radiators', 'landing-engine', 'landing-radar', 'large-dish'],
    flights: 1,
    phase: 'moonwalk',
    chapter: 3,
  },
};
