import type { Mission } from './missions.ts';

/**
 * Jobs with a character of their own: Earth orbit, a rented rocket, and a client who wants
 * something that the last satellite could not do.
 */
type Job = Pick<Mission, 'client' | 'pay'> &
  Partial<
    Pick<
      Mission,
      | 'days'
      | 'altitude'
      | 'deltaV'
      | 'cargo'
      | 'delicate'
      | 'technologies'
      | 'ownIncome'
      | 'twist'
      | 'equipment'
      | 'strict'
      | 'wins'
    >
  >;

const LIST: Readonly<Record<string, Job>> = {
  // A lamp that never rests: power is everything.
  'space-lighthouse': {
    client: 'lighthouse-keeper',
    pay: 4.9,
    cargo: { mass: 14, uses: 34 },
    altitude: 500,
  },
  // The youngest singer wants her grandmother to hear it. On a radio from 1962.
  'choir-radio': {
    client: 'school-choir',
    pay: 4.3,
    twist: { asks: { signal: 2 }, budget: 1.05 },
  },
  // Dough is alive, and it is cold up there.
  'sourdough-start': {
    client: 'village-baker',
    pay: 4.8,
    cargo: { mass: 12, uses: 4 },
    twist: { asks: { warmth: 3 } },
    delicate: { fault: 'spoiled-cargo', likely: 0.35 },
  },
  'seed-bank': {
    client: 'seed-library',
    pay: 5.2,
    cargo: { mass: 42, uses: 0 },
    twist: { asks: { warmth: 2, life: 2 }, most: 128 },
    wins: 2,
  },
  // Crystals grow only where nothing ever jolts.
  'crystal-garden': {
    client: 'crystal-grower',
    pay: 5.3,
    cargo: { mass: 18, uses: 26 },
    twist: { still: true },
    wins: 2,
  },
  // Two old captains, one box that both can hear.
  'chess-link': {
    client: 'two-captains',
    pay: 4.6,
    twist: { room: 5, asks: { signal: 2 } },
  },
  'whale-song': {
    client: 'whale-listener',
    pay: 5.1,
    equipment: ['radio', 'receiver'],
    technologies: ['better-antenna'],
    altitude: 550,
    ownIncome: 0.09,
    twist: { asks: { hearing: 2 }, most: 84 },
  },
  'city-lights': {
    client: 'night-poet',
    pay: 5.2,
    equipment: ['radio', 'camera'],
    technologies: ['earth-camera'],
    altitude: 600,
    ownIncome: 0.1,
    twist: { dark: 1.6, asks: { sharp: 2 } },
  },
  'ice-report': {
    client: 'glacier-watch',
    pay: 5.8,
    equipment: ['radio', 'camera'],
    technologies: ['earth-camera'],
    altitude: 650,
    ownIncome: 0.12,
    twist: { asks: { warmth: 2, sharp: 2 } },
    wins: 3,
  },
  // The shadow of the Moon crosses the sea once. It does not wait for the post.
  'eclipse-hunt': {
    client: 'eclipse-club',
    pay: 6.4,
    days: 85,
    equipment: ['radio', 'camera'],
    technologies: ['earth-camera'],
    altitude: 550,
    twist: { asks: { sharp: 3 } },
    strict: true,
    wins: 3,
  },
  'lost-glove': {
    client: 'space-museum',
    pay: 6.2,
    days: 210,
    equipment: ['radio', 'grapple', 'engine'],
    altitude: 620,
    deltaV: 90,
    twist: { most: 136 },
    wins: 3,
  },
  'time-capsule': {
    client: 'town-council',
    pay: 6.6,
    days: 210,
    equipment: ['radio', 'engine'],
    altitude: 1100,
    deltaV: 230,
    technologies: ['small-thrusters'],
    cargo: { mass: 30, uses: 0 },
    twist: { asks: { life: 2 }, fresh: true },
    wins: 4,
  },
};

export const JOBS_WITH_CHARACTER: readonly Mission[] = Object.entries(LIST).map(
  ([key, job]): Mission => ({
    key,
    type: 'handmade',
    days: 180,
    equipment: ['radio'],
    altitude: 500,
    deltaV: null,
    staff: { engineering: 3, assembly: 4, research: 1, operations: 2 },
    technologies: [],
    after: ['university-radio'],
    ownIncome: null,
    lifeDays: 1080,
    flights: 1,
    ...job,
  }),
);
