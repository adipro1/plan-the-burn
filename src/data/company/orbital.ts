import type { Strength } from './astronauts.ts';
import type { RocketJobInfo } from './rockets.ts';

/** The own station: what can be docked to it, what living there takes, and who pays for a visit. */

export const MODULES = ['living', 'power', 'greenhouse', 'cupola', 'dock'] as const;
export type ModuleKey = (typeof MODULES)[number];

export interface ModuleInfo {
  /** kg on the rocket. */
  readonly mass: number;
  /** M and days. */
  readonly price: number;
  readonly days: number;
  /** kW. Minus means that it makes power. */
  readonly power: number;
  /** People who can sleep in it. */
  readonly beds?: number;
  /** kg of food and of air that fit in. */
  readonly holds?: number;
  /** Factor on what people eat, or on the air and water that they use up. */
  readonly food?: number;
  readonly air?: number;
  /** Added to where the mood settles. */
  readonly mood?: number;
  /** Everything else docks to the knot at the end of the living module. */
  readonly after?: ModuleKey;
}
export const MODULE_INFOS: Readonly<Record<ModuleKey, ModuleInfo>> = {
  living: { mass: 2800, price: 9, days: 45, power: 3, beds: 3, holds: 500, air: 0.6 },
  power: { mass: 1700, price: 6, days: 35, power: -9 },
  greenhouse: { mass: 1500, price: 5, days: 35, power: 3, food: 0.6, mood: 0.08, after: 'living' },
  cupola: { mass: 900, price: 5, days: 40, power: 0.5, mood: 0.14, after: 'living' },
  dock: { mass: 1100, price: 4, days: 30, power: 0.5, beds: 2, holds: 400, after: 'living' },
};

export const STATION = {
  /** The robot station of chapter 2, kW that its wings make and that it needs itself. */
  makes: 6,
  needs: 2,
  /** kg of food and of air that fit into it, each. */
  holds: 600,
  /** kg for one person and day: food with its boxes, and air with the water that is not cleaned. */
  food: 1.9,
  air: 3.1,
  /** Days before the end at which Toni says something. A rocket takes about a month. */
  reminds: 45,
  /** From this many days on somebody has been up there long enough. */
  long: 150,
  /** M in four weeks for research by one person with science 5 and full power. */
  research: 0.42,
  /** M in four weeks that mission control costs. */
  upkeep: 0.12,
  /** Days between two events. */
  between: [22, 38],
  /** kg on a supply flight, half of it food. */
  supply: 1200,
} as const;

/** Flights that bring a module, for the board of rocket jobs. Nobody pays for them but the player. */
export const moduleJob = (key: ModuleKey): string => `module-${key}`;
export const MODULE_JOBS: Readonly<Record<string, RocketJobInfo>> = Object.fromEntries(
  MODULES.map((key) => {
    const { mass, price, days } = MODULE_INFOS[key];
    return [
      moduleJob(key),
      {
        goal: 'low',
        height: 0,
        payload: mass,
        pay: 0,
        again: 0,
        gear: { price, days },
        flown: 0,
        after: ['docking'],
        either: [],
        needs: ['rocket-engine', 'rocket-stages'],
        flights: 1,
        chapter: 3,
      },
    ];
  }),
);

/** Food and air for the people above. A job like every other, again and again. */
export const SUPPLY_JOB = 'station-supplies';
export const SUPPLY_JOBS: Readonly<Record<string, RocketJobInfo>> = {
  [SUPPLY_JOB]: {
    goal: 'low',
    height: 0,
    payload: STATION.supply + 300,
    pay: 0,
    again: 0,
    gear: { price: 0.8, days: 12 },
    flown: 0,
    after: [moduleJob('living')],
    either: [],
    needs: ['rocket-engine', 'rocket-stages'],
    flights: 1,
    chapter: 3,
  },
};

/** Two who stay, and two who show somebody the way. Their ships find the station by themselves. */
export const LIVE_JOB = 'station-crew';
export const GUEST_JOB = 'station-guest';
const ship = (after: string): RocketJobInfo => ({
  goal: 'low',
  height: 0,
  payload: 2600,
  pay: 0,
  again: 0,
  gear: { price: 4.6, days: 30 },
  flown: 0,
  after: [after],
  either: [],
  needs: ['rocket-engine', 'rocket-stages', 'precise-burns', 'radiators'],
  flights: 1,
  phase: 'crew',
  chapter: 3,
});
export const STATION_JOBS: Readonly<Record<string, RocketJobInfo>> = {
  ...MODULE_JOBS,
  ...SUPPLY_JOBS,
  [LIVE_JOB]: ship(moduleJob('living')),
  [GUEST_JOB]: ship(moduleJob('living')),
};
/** People on each of these flights. The third seat is for food, or for the guest. */
export const STATION_CREW = 2;

/** What can happen up there every few weeks. */
export type EventKey =
  | 'hiss'
  | 'birthday'
  | 'screwdriver'
  | 'fire'
  | 'homesick'
  | 'quarrel'
  | 'wing'
  | 'antenna'
  | 'tomatoes'
  | 'toilet'
  | 'guitar'
  | 'smudge';

export interface EventEffect {
  /** Mood of the one it is about, and of everybody. */
  readonly mood?: number;
  readonly all?: number;
  /** Friendship of the two it is about. */
  readonly bond?: number;
  /** kg */
  readonly food?: number;
  readonly air?: number;
  /** M */
  readonly money?: number;
  readonly fame?: number;
  /** Something outside stays broken until somebody has repaired it. */
  readonly breaks?: Damage;
  /** Somebody goes outside now. */
  readonly walk?: Damage;
}
/** What can be broken outside. */
export const SITES_OUTSIDE = ['wing', 'antenna', 'leak', 'telescope'] as const;
export type Damage = (typeof SITES_OUTSIDE)[number];

export interface EventChoice {
  /** The chance that it goes well: `base` and so much for each point of the skill. */
  readonly skill?: 'hands' | 'science' | 'nerve' | 'pilot';
  readonly base?: number;
  readonly each?: number;
  readonly well: EventEffect;
  readonly badly?: EventEffect;
}
export interface EventInfo {
  /** Which module or how many people it takes. */
  readonly module?: ModuleKey;
  readonly people?: number;
  readonly choices: readonly [EventChoice, EventChoice];
}
export const EVENTS: Readonly<Record<EventKey, EventInfo>> = {
  /** Air goes out somewhere. Search inside with a feather, or look from outside. */
  hiss: {
    choices: [
      {
        skill: 'hands',
        base: 0.35,
        each: 0.06,
        well: { air: -40, mood: 0.08 },
        badly: { air: -140, all: -0.06, breaks: 'leak' },
      },
      { well: { walk: 'leak' } },
    ],
  },
  birthday: {
    choices: [
      { well: { mood: 0.2, all: 0.05, money: -0.1 } },
      { well: { mood: 0.1, all: 0.1, food: -20 } },
    ],
  },
  screwdriver: {
    choices: [
      { well: { all: 0.05, bond: 0.08 } },
      {
        skill: 'science',
        base: 0.5,
        each: 0.05,
        well: { mood: 0.1 },
        badly: { mood: -0.05, money: -0.05 },
      },
    ],
  },
  fire: {
    choices: [
      { well: { all: -0.02, air: -25 } },
      {
        skill: 'nerve',
        base: 0.4,
        each: 0.06,
        well: { mood: 0.1, all: 0.04 },
        badly: { all: -0.1, air: -70 },
      },
    ],
  },
  homesick: {
    choices: [{ well: { mood: 0.18, money: -0.05 } }, { well: { mood: 0.08, bond: 0.1 } }],
  },
  quarrel: {
    people: 2,
    choices: [
      { well: { all: 0.02, bond: 0.04 } },
      {
        skill: 'nerve',
        base: 0.45,
        each: 0.04,
        well: { all: 0.08, bond: 0.3 },
        badly: { all: -0.08, bond: -0.15 },
      },
    ],
  },
  wing: {
    choices: [{ well: { walk: 'wing' } }, { well: { breaks: 'wing' } }],
  },
  antenna: {
    choices: [{ well: { walk: 'antenna' } }, { well: { breaks: 'antenna' } }],
  },
  tomatoes: {
    module: 'greenhouse',
    choices: [{ well: { all: 0.14, food: 15 } }, { well: { money: 0.25, mood: -0.04 } }],
  },
  toilet: {
    choices: [
      {
        skill: 'hands',
        base: 0.4,
        each: 0.06,
        well: { all: 0.1 },
        badly: { all: -0.1, air: -40 },
      },
      { well: { all: -0.04, money: -0.15 } },
    ],
  },
  guitar: {
    people: 2,
    choices: [
      { well: { mood: 0.12, all: 0.03, bond: -0.05 } },
      { well: { mood: -0.05, bond: 0.08 } },
    ],
  },
  smudge: {
    module: 'cupola',
    choices: [{ well: { mood: 0.12 } }, { well: { fame: 0.03, mood: -0.02 } }],
  },
};

/** What a damage takes from the station until it is repaired. */
export const DAMAGE = {
  /** kW */
  wing: { power: 3 },
  /** Factor on what research brings. */
  antenna: { research: 0.5 },
  /** kg of air a day. */
  leak: { air: 1.4 },
  /** The telescope of chapter 2 is blind on one side. M for its repair. */
  telescope: { pays: 7 },
} as const;

/** Rich people who would like to see it for themselves. */
export const GUESTS = [
  'opera',
  'buttons',
  'critic',
  'lifts',
  'gnomes',
  'perfume',
  'gambler',
  'raincoats',
] as const;
export type GuestKey = (typeof GUESTS)[number];

export interface GuestInfo {
  /** M for a week. */
  readonly pay: number;
  /** 0 to 10. */
  readonly nerve: number;
  /** What the wish before the flight costs, M. */
  readonly wish: number;
  /** Two kinds of people this one is easier with. */
  readonly easy: readonly [Strength, Strength];
  /** Somebody with one of these is hard to bear for a week. */
  readonly hard: readonly string[];
  /** The part of the station that this one has read about. */
  readonly wants: ModuleKey;
  /** Which answer to the trouble above suits this one, and how much skill the other one needs. */
  readonly likes: 0 | 1;
}
export const GUEST_INFOS: Readonly<Record<GuestKey, GuestInfo>> = {
  opera: {
    pay: 9,
    nerve: 6,
    wish: 0.2,
    easy: ['listener', 'peacemaker'],
    hard: ['noise', 'temper'],
    wants: 'cupola',
    likes: 0,
  },
  buttons: {
    pay: 10,
    nerve: 1,
    wish: 0.1,
    easy: ['steady', 'voice'],
    hard: ['show-off', 'hesitates'],
    wants: 'living',
    likes: 1,
  },
  critic: {
    pay: 8,
    nerve: 4,
    wish: 0.3,
    easy: ['careful', 'cabin'],
    hard: ['white-lies', 'own-way'],
    wants: 'greenhouse',
    likes: 0,
  },
  lifts: {
    pay: 12,
    nerve: 9,
    wish: 0.4,
    easy: ['brave', 'swimmer'],
    hard: ['bossy', 'slow'],
    wants: 'dock',
    likes: 1,
  },
  gnomes: {
    pay: 7,
    nerve: 5,
    wish: 0.05,
    easy: ['cabin', 'listener'],
    hard: ['temper', 'bossy'],
    wants: 'greenhouse',
    likes: 0,
  },
  perfume: {
    pay: 9.5,
    nerve: 3,
    wish: 0.15,
    easy: ['learner', 'head'],
    hard: ['noise', 'tires'],
    wants: 'greenhouse',
    likes: 1,
  },
  gambler: {
    pay: 11,
    nerve: 7,
    wish: 0.1,
    easy: ['quick', 'head'],
    hard: ['self-blame', 'alone'],
    wants: 'dock',
    likes: 0,
  },
  raincoats: {
    pay: 8.5,
    nerve: 8,
    wish: 0.2,
    easy: ['lander', 'tireless'],
    hard: ['talks', 'show-off'],
    wants: 'cupola',
    likes: 1,
  },
};

export const VISIT = {
  /** Letters on the table at once, and days before new ones come. */
  letters: 3,
  fresh: 45,
  /** kg of food and air that a guest brings along covers the week. */
  days: 8,
  /** Share of the pay on signing. */
  advance: 0.3,
  /** Part of the pay on top for each star over three, and off for each below. */
  star: 0.12,
  fame: 0.02,
  /** M in four weeks from somebody who has become a friend. */
  friend: 0.12,
} as const;
