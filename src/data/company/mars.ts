import type { RocketJobInfo } from './rockets.ts';

/**
 * Chapter 4: everything about Mars that is a number. Days are days of the game, M is millions of
 * credits. `npm run chapter-four` shows whether the money and the time work out.
 */

/** What flies to Mars or past an asteroid. */
export type MarsKind = 'orbiter' | 'lander' | 'asteroid' | 'small-rover' | 'rover';
/** The two that go ahead. */
export const SCOUTS = ['orbiter', 'lander'] as const satisfies readonly MarsKind[];

export const MARS_WINDOWS = {
  /** From one best day to the next. It is the real rhythm of the planets. */
  every: 780,
  /** The first best day comes so long after the chapter began, so that nobody starts with two empty years. */
  first: 330,
  /** Whoever leaves early waits on a wide loop and swings past the Earth on the way out. */
  early: 130,
  /** Days after the best day on which a craft can still go. Each costs fuel. */
  late: 40,
  /** From the best day to Mars. */
  trip: 210,
} as const;

/** The jobs with which they leave the Earth. They fly on own rockets like all others. */
export const MARS_JOB_OF: Readonly<Record<MarsKind, string>> = {
  orbiter: 'mars-orbiter',
  lander: 'mars-lander',
  asteroid: 'asteroid',
  'small-rover': 'mars-small-rover',
  rover: 'mars-rover',
};
export const kindOfJob = (job: string | null): MarsKind | null =>
  (Object.entries(MARS_JOB_OF).find(([, key]) => key === job)?.[0] as MarsKind | undefined) ?? null;

type MarsJob = Pick<
  RocketJobInfo,
  'goal' | 'payload' | 'pay' | 'gear' | 'advance' | 'second' | 'needs'
>;
/** `rockets.ts` makes full jobs of them. The rest of the pay comes when they arrive. */
export const MARS_JOBS: Readonly<Record<string, MarsJob>> = {
  'mars-orbiter': {
    goal: 'low',
    // With the small stage that lifts it onto its wide loop, like the robot for the Moon.
    payload: 2900,
    pay: 32,
    advance: 0.45,
    second: 0.3,
    gear: { price: 13, days: 60 },
    needs: ['planet-flybys', 'deep-space-link'],
  },
  'mars-lander': {
    goal: 'low',
    payload: 2850,
    pay: 29,
    advance: 0.45,
    second: 0.3,
    gear: { price: 11, days: 55 },
    needs: ['planet-flybys', 'heat-shield'],
  },
  asteroid: {
    goal: 'low',
    payload: 2800,
    pay: 30,
    advance: 0.4,
    second: 0.25,
    gear: { price: 11, days: 60 },
    needs: ['planet-flybys', 'deep-space-link'],
  },
  // What the two rovers weigh and cost follows from the drawing. These are the plainest ones.
  'mars-small-rover': {
    goal: 'low',
    payload: 2900,
    pay: 46,
    advance: 0.5,
    second: 0.3,
    gear: { price: 15, days: 110 },
    needs: ['planet-flybys', 'heat-shield', 'folding-rover-bay'],
  },
  'mars-rover': {
    goal: 'low',
    payload: 13_900,
    pay: 86,
    advance: 0.6,
    second: 0.4,
    gear: { price: 30, days: 170 },
    needs: ['planet-flybys', 'heat-shield', 'folding-rover-bay', 'rover-laboratory'],
  },
};
/** kg on top of the rocket besides the rover itself: shield, crane or bags, and the stage that pushes. */
export const AROUND_ROVER = { small: 2690, large: 13_100 } as const;
/** Share of the pay that comes on the day on which it leaves the Earth. The client can see it go. */
export const PAID_AT_START = 0.2;
/** Share of the pay for something that arrived, but not in one piece. */
export const PAID_FOR_HALF = 0.75;

/**
 * M for a craft that stays awake in a storm and measures it, by what the Sun watchers say about it.
 * They only pay if somebody is left to send the numbers home.
 */
export const STORM_PAYS = { weak: 1.5, strong: 3 } as const;

/** The yard of red sand behind the hermit's house, where the twin of the rover practises. */
export const YARD = { cost: 8, days: 60, steps: 3 } as const;
/** What a week in the yard teaches, 0 to 1, and how much more somebody with good hands learns. */
export const PRACTICE = { week: 0.045, hands: 0.004, none: 0.1 } as const;
/** Days: from the first picture to the letter of a child, and from the landing to the names of people. */
export const LATER = { letter: 9, names: 12, dust: 266 } as const;
/** A rocket that would stand in the hall for longer than this before its window is not built yet, days. */
export const LONGEST_STAND = 200;
/** Days from the finished rocket to the start: the way to the pad, a firing, and some bad luck. */
export const LEAVE_TIME = 12;
/** What the pieces of a rover take beside the rocket. Many hands do it at the same time. */
export const ROVER_PACE = 0.6;
/** M that the universities add for each thing that was found on the drive. */
export const PAY_PER_FIND = 1;
/** Share of a full tank that an orbiter needs to brake well at Mars. */
export const BRAKES = 0.5;
/** Letters in the name that the player puts first. */
export const LONGEST_NAME = 24;
