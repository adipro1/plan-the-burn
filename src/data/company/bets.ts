import type { Mission } from './missions.ts';

/**
 * Crazy contracts: clients with too much money. They pay about three times the usual, but nothing
 * in advance, and each has a catch that matters: weight, hunger for power, little time, or a thing
 * that breaks. A loss costs money and the good name.
 */
type Bet = Pick<Mission, 'pay' | 'days'> &
  Partial<Pick<Mission, 'cargo' | 'equipment' | 'technologies' | 'delicate' | 'altitude'>> & {
    readonly penalty: NonNullable<Mission['penalty']>;
  };

const LIST: Readonly<Record<string, Bet>> = {
  // The wedding does not wait. With normal parts it is nearly impossible.
  ring: { pay: 9, days: 60, cargo: { mass: 1, uses: 0 }, penalty: { money: 2, fame: 0.08 } },
  // An oven that never goes out needs all the power that fixed panels make.
  pizza: { pay: 9, days: 110, cargo: { mass: 9, uses: 22 }, penalty: { money: 2, fame: 0.05 } },
  // The frame carries exactly this much, if everything else is as light as it can be.
  piano: {
    pay: 11,
    days: 160,
    cargo: { mass: 115, uses: 0 },
    delicate: { fault: 'broken-cargo', likely: 0.6 },
    penalty: { money: 2.5, fame: 0.1 },
  },
  goldfish: {
    pay: 8.5,
    days: 90,
    cargo: { mass: 2, uses: 0 },
    penalty: { money: 1, fame: 0.18 },
  },
  disco: {
    pay: 10,
    days: 120,
    cargo: { mass: 60, uses: 18 },
    delicate: { fault: 'broken-cargo', likely: 0.7 },
    penalty: { money: 2, fame: 0.05 },
  },
  cheese: {
    pay: 11,
    days: 130,
    cargo: { mass: 34, uses: 8 },
    equipment: ['radio', 'cover'],
    technologies: ['insulating-foil'],
    delicate: { fault: 'spoiled-cargo', likely: 0.7 },
    penalty: { money: 2, fame: 0.05 },
  },
  gnome: {
    pay: 10.5,
    days: 130,
    cargo: { mass: 24, uses: 0 },
    equipment: ['radio', 'camera'],
    technologies: ['earth-camera'],
    delicate: { fault: 'broken-cargo', likely: 0.4 },
    penalty: { money: 2, fame: 0.1 },
  },
  statue: { pay: 11, days: 100, cargo: { mass: 108, uses: 4 }, penalty: { money: 4, fame: 0.1 } },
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
