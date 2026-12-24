import type { Mission } from './missions.ts';

/**
 * Crazy contracts: clients with too much money. They pay about twice the usual, but nothing
 * in advance, and each has a catch that matters: weight, hunger for power, little time, or a thing
 * that breaks. A loss costs money and the good name.
 */
type Bet = Pick<Mission, 'pay' | 'days'> &
  Partial<
    Pick<Mission, 'cargo' | 'equipment' | 'technologies' | 'delicate' | 'altitude' | 'twist'>
  > & {
    readonly penalty: NonNullable<Mission['penalty']>;
  };

const LIST: Readonly<Record<string, Bet>> = {
  // The wedding does not wait. With normal parts it is nearly impossible.
  ring: { pay: 6.5, days: 60, cargo: { mass: 1, uses: 0 }, penalty: { money: 2, fame: 0.08 } },
  // An oven that never goes out needs all the power that fixed panels make.
  pizza: { pay: 6.5, days: 110, cargo: { mass: 9, uses: 22 }, penalty: { money: 2, fame: 0.05 } },
  // The frame carries exactly this much, if everything else is as light as it can be.
  piano: {
    pay: 8,
    days: 160,
    cargo: { mass: 115, uses: 0 },
    delicate: { fault: 'broken-cargo', likely: 0.6 },
    penalty: { money: 2.5, fame: 0.1 },
  },
  goldfish: {
    pay: 6.5,
    days: 90,
    cargo: { mass: 2, uses: 0 },
    penalty: { money: 1, fame: 0.18 },
  },
  disco: {
    pay: 7.5,
    days: 120,
    cargo: { mass: 60, uses: 18 },
    delicate: { fault: 'broken-cargo', likely: 0.7 },
    penalty: { money: 2, fame: 0.05 },
  },
  cheese: {
    pay: 8,
    days: 130,
    cargo: { mass: 34, uses: 8 },
    equipment: ['radio', 'cover'],
    technologies: ['insulating-foil'],
    delicate: { fault: 'spoiled-cargo', likely: 0.7 },
    penalty: { money: 2, fame: 0.05 },
  },
  gnome: {
    pay: 8,
    days: 130,
    cargo: { mass: 24, uses: 0 },
    equipment: ['radio', 'camera'],
    technologies: ['earth-camera'],
    delicate: { fault: 'broken-cargo', likely: 0.4 },
    penalty: { money: 2, fame: 0.1 },
  },
  // Everybody on Earth should hear it, every 94 minutes. Nobody asked everybody.
  cuckoo: {
    pay: 6,
    days: 120,
    cargo: { mass: 11, uses: 9 },
    technologies: ['better-antenna'],
    twist: { asks: { signal: 3 } },
    delicate: { fault: 'broken-cargo', likely: 0.4 },
    penalty: { money: 1.5, fame: 0.05 },
  },
  // Whatever uses power makes heat, and heat is not what a snowman wants.
  snowman: {
    pay: 6.5,
    days: 110,
    cargo: { mass: 46, uses: 0 },
    technologies: ['insulating-foil'],
    twist: { watts: 15, asks: { warmth: 2 } },
    delicate: { fault: 'spoiled-cargo', likely: 0.6 },
    penalty: { money: 1.8, fame: 0.08 },
  },
  // It went into the washing machine and never came out. He has a theory.
  sock: {
    pay: 6.5,
    days: 90,
    cargo: { mass: 0.1, uses: 0 },
    equipment: ['radio', 'camera'],
    technologies: ['earth-camera'],
    twist: { asks: { sharp: 3 }, dark: 1.1 },
    penalty: { money: 1.5, fame: 0.04 },
  },
  egg: {
    pay: 5.5,
    days: 100,
    cargo: { mass: 0.1, uses: 0 },
    twist: { most: 70 },
    delicate: { fault: 'broken-cargo', likely: 0.9 },
    penalty: { money: 1.2, fame: 0.06 },
  },
  // Cast iron, lion feet, and the water has to stay warm.
  bathtub: {
    pay: 7.5,
    days: 140,
    cargo: { mass: 90, uses: 14 },
    twist: { asks: { warmth: 2 } },
    penalty: { money: 2.5, fame: 0.06 },
  },
  statue: { pay: 8, days: 100, cargo: { mass: 108, uses: 4 }, penalty: { money: 4, fame: 0.1 } },
};

export const BETS: readonly Mission[] = Object.entries(LIST).map(([key, bet]): Mission => ({
  key: `bet-${key}`,
  type: 'bet',
  client: `bet-${key}`,
  equipment: ['radio'],
  altitude: 500,
  deltaV: null,
  staff: { engineering: 2, assembly: 3, research: 0, operations: 1 },
  technologies: [],
  after: [],
  ownIncome: null,
  lifeDays: 1080,
  flights: 1,
  advance: 0,
  strict: true,
  ...bet,
}));
