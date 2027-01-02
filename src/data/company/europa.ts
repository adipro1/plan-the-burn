import type { RocketJobInfo } from './rockets.ts';

/**
 * Chapter 5: everything about Europa that is a number. Days are days of the game, M is millions of
 * credits. `npm run chapter-five` shows whether the money, the time and the dives work out.
 */

/** The two halves of the ship: the one with the tools, and the large tank that pushes it. */
export type Half = 'ship' | 'tank';
export const HALVES = ['ship', 'tank'] as const satisfies readonly Half[];
export const EUROPA_JOB_OF: Readonly<Record<Half, string>> = {
  ship: 'europa-ship',
  tank: 'europa-tank',
};
export const halfOfJob = (job: string | null): Half | null =>
  HALVES.find((half) => EUROPA_JOB_OF[half] === job) ?? null;

type EuropaJob = Pick<
  RocketJobInfo,
  'goal' | 'payload' | 'pay' | 'gear' | 'advance' | 'second' | 'needs'
>;
export const EUROPA_JOBS: Readonly<Record<string, EuropaJob>> = {
  'europa-tank': {
    goal: 'low',
    payload: 13_900,
    pay: 64,
    advance: 0.65,
    second: 0.5,
    gear: { price: 16, days: 110 },
    needs: [],
  },
  // What it costs follows from the drawing. This is the plainest one.
  'europa-ship': {
    goal: 'low',
    payload: 13_800,
    pay: 92,
    advance: 0.65,
    second: 0.5,
    gear: { price: 30, days: 100 },
    needs: ['radiation-vault', 'ice-radar'],
  },
};

/** Days after a best day for Mars on which the way to Jupiter begins. */
export const AFTER_MARS = 7;
/** The best day to leave: never sooner than so many days after the chapter began. */
export const SOONEST = 330;
/** Days after the best day on which a ship that is late can still leave. Each costs fuel. */
export const LATEST = 60;
/** Dives that one day of waiting costs. */
export const LATE_COSTS = 0.035;
/** From one good day to the next, the rhythm of Mars. */
export const EVERY = 780;

/** km/s that a full tank can give after the start, by the armour, and that one more round costs. */
export const ROUND_COSTS = 0.09;
/** Nobody gets to Jupiter with less than that. The team flies the last bit by hand. */
export const LEAST_ROUNDS = 6;
/** Days of a round of Jupiter, with its quiet week. */
export const ROUND_DAYS = 16;

/** What the ship has found: so much proof makes it certain, or strong. */
export const PROOF = { certain: 100, strong: 62 } as const;
/** From so much proof at home on the scientists say that the last dive may come. */
export const ENOUGH = 58;
/** Share of the health below which only the last dive is left. */
export const TIRED = 0.1;

/** M for every point of proof that comes home. */
export const PAY_PER_PROOF = 0.35;
/** M: a photo of the old rover from above, the one that it takes of the ship, the town in its own light, and the last picture. */
export const PAYS = {
  rover: 4,
  star: 2,
  town: 2,
  last: { trace: 20, strong: 35, certain: 60 },
} as const;
/** M for the day on which it stays at Jupiter. */
export const PAID_AT_JUPITER = 30;
/**
 * M a month for the people who listen to the ship, from its start to its end. Whoever only sits beside
 * it all the way to Jupiter must not find an empty bank there.
 */
export const LISTENERS = 2.3;

/** Days after the start of the way on which something happens. The planets say when. */
export const CALLS = { mars: 118, lights: 735, earth: 770, cold: 1210, help: 1480, jupiter: 1715 };
/** Days from the second half in orbit until both hang together. */
export const JOINS = 3;
