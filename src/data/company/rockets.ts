import type { TestKind } from '../../game/company/state.ts';
import { EUROPA_JOBS } from './europa.ts';
import { MARS_JOBS } from './mars.ts';
import { MOONWALK_JOBS } from './moonwalk.ts';
import { STATION_JOBS } from './orbital.ts';
import type { Chapter } from './technologies.ts';

/**
 * Everything a rocket of chapter 2 is made of. The engines are invented and carry the names of
 * birds; their numbers stay close to real engines of small private companies, which are named
 * beside them. Masses in kg, lengths in m, thrust in N, specific impulse in s, prices in M.
 */
export type Fuel = 'kerosene' | 'methane' | 'storable';

/** kg/m³ of both liquids, and how many kg of oxidizer burn with one kg of fuel. */
export const FUELS: Readonly<
  Record<Fuel, { readonly fuel: number; readonly oxidizer: number; readonly ratio: number }>
> = {
  // With liquid oxygen.
  kerosene: { fuel: 810, oxidizer: 1141, ratio: 2.45 },
  methane: { fuel: 423, oxidizer: 1141, ratio: 3.4 },
  // Two liquids that catch fire as soon as they meet, so the engine can start again and again.
  storable: { fuel: 875, oxidizer: 1440, ratio: 1.65 },
};
/** kg of propellant in one m³ of tank. */
export const densityOf = (kind: Fuel): number => {
  const { fuel, oxidizer, ratio } = FUELS[kind];
  return (1 + ratio) / (1 / fuel + ratio / oxidizer);
};

/** The 3D models of engines. Each one is drawn as wide as the nozzle of the engine it stands for. */
export type EngineModel = 'small' | 'kerosene' | 'methane' | 'main' | 'vacuum';

export interface EngineInfo {
  readonly model: EngineModel;
  readonly fuel: Fuel;
  /** `ground` engines work from the pad on, `space` engines only where there is hardly any air. */
  readonly made: 'ground' | 'space';
  /** N in empty space, and at the ground, where the air presses against the nozzle. */
  readonly thrust: number;
  readonly seaThrust: number;
  /** s in empty space. */
  readonly isp: number;
  readonly mass: number;
  /** m across the end of the nozzle. It decides how many fit under a stage. */
  readonly nozzle: number;
  /** m that it adds below its tank. */
  readonly length: number;
  readonly price: number;
  /** Smallest share of its thrust. 1 means that it is either on or off. */
  readonly leastThrottle: number;
  /** Starts after the first one. */
  readonly restarts: number;
  /** It swings and steers the rocket. */
  readonly steers: boolean;
  /** The tank presses the propellant into it, so the tank has thicker walls. */
  readonly pressureFed: boolean;
  /** Seconds that the nozzle stands in one flight. */
  readonly longestBurn: number;
  /** Average number of hidden faults in one new engine. */
  readonly faults: number;
  readonly needs: string | null;
}

export const ENGINES: Readonly<Record<string, EngineInfo>> = {
  // For the first test rocket. A tank, a valve and courage. Near: Kestrel with a short nozzle.
  wren: {
    model: 'kerosene',
    fuel: 'kerosene',
    made: 'ground',
    thrust: 32_000,
    seaThrust: 27_500,
    isp: 262,
    mass: 48,
    nozzle: 0.38,
    length: 0.8,
    price: 0.12,
    leastThrottle: 1,
    restarts: 0,
    steers: false,
    pressureFed: true,
    longestBurn: 90,
    faults: 0.5,
    needs: null,
  },
  // Small, with electric pumps. Nine of them lift a small rocket. Near: Rutherford.
  swift: {
    model: 'small',
    fuel: 'kerosene',
    made: 'ground',
    thrust: 26_000,
    seaThrust: 24_000,
    isp: 309,
    mass: 36,
    nozzle: 0.3,
    length: 0.8,
    price: 0.11,
    leastThrottle: 0.6,
    restarts: 0,
    steers: true,
    pressureFed: false,
    longestBurn: 180,
    faults: 0.14,
    needs: 'rocket-engine',
  },
  // The same pump with a long nozzle. Near: Rutherford Vacuum.
  'swift-long': {
    model: 'vacuum',
    fuel: 'kerosene',
    made: 'space',
    thrust: 26_000,
    seaThrust: 6000,
    isp: 341,
    mass: 45,
    nozzle: 0.95,
    length: 1.4,
    price: 0.24,
    leastThrottle: 0.6,
    restarts: 1,
    steers: true,
    pressureFed: false,
    longestBurn: 380,
    faults: 0.32,
    needs: 'rocket-stages',
  },
  // One big engine instead of nine small ones. Near: Merlin 1C.
  heron: {
    model: 'main',
    fuel: 'kerosene',
    made: 'ground',
    thrust: 400_000,
    seaThrust: 355_000,
    isp: 301,
    mass: 640,
    nozzle: 1.05,
    length: 2.4,
    price: 0.75,
    leastThrottle: 0.8,
    restarts: 0,
    steers: true,
    pressureFed: false,
    longestBurn: 185,
    faults: 0.55,
    needs: 'rocket-engine',
  },
  // Slow and patient. Near: Kestrel.
  tern: {
    model: 'vacuum',
    fuel: 'kerosene',
    made: 'space',
    thrust: 34_000,
    seaThrust: 9000,
    isp: 319,
    mass: 56,
    nozzle: 1.15,
    length: 1.6,
    price: 0.17,
    leastThrottle: 1,
    restarts: 1,
    steers: true,
    pressureFed: true,
    longestBurn: 480,
    faults: 0.24,
    needs: 'rocket-stages',
  },
  // For the large rocket. Near: a smaller sister of Prometheus.
  gannet: {
    model: 'main',
    fuel: 'methane',
    made: 'ground',
    thrust: 830_000,
    seaThrust: 750_000,
    isp: 326,
    mass: 960,
    nozzle: 1.15,
    length: 2.7,
    price: 1.3,
    leastThrottle: 0.5,
    restarts: 0,
    steers: true,
    pressureFed: false,
    // Long enough for one of them on top of the rocket for the Moon.
    longestBurn: 330,
    faults: 0.32,
    needs: 'radiators',
  },
  // Near: Vega's coming upper stage engine M10.
  petrel: {
    model: 'vacuum',
    fuel: 'methane',
    made: 'space',
    thrust: 98_000,
    seaThrust: 25_000,
    isp: 360,
    mass: 210,
    nozzle: 1.7,
    length: 2.6,
    price: 0.95,
    leastThrottle: 0.6,
    restarts: 2,
    steers: true,
    pressureFed: false,
    longestBurn: 650,
    faults: 0.22,
    needs: 'radiators',
  },
  // For the last push, and for finding the way to another craft. Near: the engine of Vega's AVUM.
  plover: {
    model: 'small',
    fuel: 'storable',
    made: 'space',
    thrust: 4000,
    seaThrust: 900,
    isp: 316,
    mass: 18,
    nozzle: 0.4,
    length: 0.6,
    price: 0.2,
    leastThrottle: 1,
    restarts: 5,
    steers: true,
    pressureFed: true,
    longestBurn: 800,
    faults: 0.15,
    needs: 'precise-burns',
  },
};

export type Width = 'slim' | 'medium' | 'wide' | 'huge';
export interface WidthInfo {
  /** m */
  readonly across: number;
  /** kg for each m² of tank wall and floor. */
  readonly wall: number;
  /** kg and M of what every stage of this width has: frame, valves, wiring, computers. */
  readonly base: number;
  readonly basePrice: number;
  /** M for each m³ of tank. */
  readonly tankPrice: number;
  /** What holds two stages together until it lets go. */
  readonly joint: { readonly mass: number; readonly price: number; readonly length: number };
  /** Lengths of tank that can be ordered, m. */
  readonly lengths: readonly number[];
  readonly needs: string | null;
}

export const WIDTHS: Readonly<Record<Width, WidthInfo>> = {
  slim: {
    across: 1.2,
    wall: 12,
    base: 105,
    basePrice: 0.12,
    tankPrice: 0.05,
    joint: { mass: 35, price: 0.05, length: 0.4 },
    lengths: [0.8, 1.8, 3, 5, 8],
    needs: null,
  },
  medium: {
    across: 1.8,
    wall: 14,
    base: 210,
    basePrice: 0.18,
    tankPrice: 0.035,
    joint: { mass: 95, price: 0.09, length: 0.6 },
    lengths: [1, 1.5, 2.5, 4, 6.5, 9.5],
    needs: 'rocket-engine',
  },
  wide: {
    across: 3,
    wall: 21,
    base: 620,
    basePrice: 0.45,
    tankPrice: 0.018,
    joint: { mass: 380, price: 0.22, length: 1 },
    lengths: [1.5, 3, 6, 10, 15],
    needs: 'radiators',
  },
  // Only for the way to the Moon. Nine large engines fit side by side under it.
  huge: {
    across: 4.4,
    wall: 26,
    base: 1300,
    basePrice: 0.9,
    tankPrice: 0.016,
    joint: { mass: 850, price: 0.4, length: 1.4 },
    lengths: [6, 10, 15, 20, 24],
    needs: 'landing-engine',
  },
};
/** Share of a tank that is filled, and the share of that which never reaches the engine. */
export const FILL = { filled: 0.96, unusable: 0.008 } as const;
/** Thicker walls for engines without pumps. */
export const PRESSED_TANK = 1.45;

export interface BoosterInfo {
  /** All numbers are for one booster. They burn solid fuel, and nothing can switch them off. */
  readonly propellant: number;
  readonly mass: number;
  readonly thrust: number;
  readonly seaThrust: number;
  readonly isp: number;
  readonly length: number;
  readonly across: number;
  readonly price: number;
  readonly fits: readonly Width[];
  readonly faults: number;
  readonly needs: string;
}
export const BOOSTERS: Readonly<Record<string, BoosterInfo>> = {
  // Near: the small strap-on motors of the first Delta rockets.
  'small-booster': {
    propellant: 1300,
    mass: 190,
    thrust: 62_000,
    seaThrust: 54_000,
    isp: 266,
    length: 4.6,
    across: 0.5,
    price: 0.16,
    fits: ['slim', 'medium'],
    faults: 0.12,
    needs: 'rocket-stages',
  },
  // Near: GEM 40, a little shorter.
  'large-booster': {
    propellant: 9000,
    mass: 1080,
    thrust: 395_000,
    seaThrust: 345_000,
    isp: 274,
    length: 9.2,
    across: 1,
    price: 0.55,
    fits: ['medium', 'wide', 'huge'],
    faults: 0.12,
    needs: 'radiators',
  },
};
export const BOOSTER_COUNTS = [0, 2, 4] as const;

export interface FinInfo {
  /** m² of all of them together. */
  readonly area: number;
  readonly mass: number;
  readonly price: number;
}
/** Every width has fins of its own size. */
export const FINS: Readonly<Record<Width, FinInfo>> = {
  slim: { area: 3.2, mass: 36, price: 0.03 },
  medium: { area: 7, mass: 90, price: 0.06 },
  wide: { area: 19, mass: 340, price: 0.15 },
  huge: { area: 41, mass: 780, price: 0.3 },
};

export interface NoseInfo {
  readonly mass: number;
  /** m */
  readonly length: number;
  readonly across: number;
  /** kg that it can carry. */
  readonly holds: number;
  readonly price: number;
  /** Widths of the stage below it. */
  readonly fits: readonly Width[];
  /** It opens in space and falls away. The other ones keep everything inside. */
  readonly opens: boolean;
  readonly faults: number;
  readonly needs: string | null;
}
export const NOSES: Readonly<Record<string, NoseInfo>> = {
  // With measuring instruments and a parachute. It never opens in space.
  'test-nose': {
    mass: 40,
    length: 2.2,
    across: 1.2,
    holds: 150,
    price: 0.05,
    fits: ['slim'],
    opens: false,
    faults: 0,
    needs: null,
  },
  'small-fairing': {
    mass: 48,
    length: 2.5,
    across: 1.2,
    holds: 500,
    price: 0.1,
    fits: ['slim'],
    opens: true,
    faults: 0.12,
    needs: 'rocket-stages',
  },
  'medium-fairing': {
    mass: 150,
    length: 4.2,
    across: 1.8,
    holds: 1600,
    price: 0.18,
    fits: ['slim', 'medium'],
    opens: true,
    faults: 0.12,
    needs: 'rocket-stages',
  },
  'large-fairing': {
    mass: 540,
    length: 7.8,
    across: 3,
    holds: 16_000,
    price: 0.4,
    fits: ['medium', 'wide'],
    opens: true,
    faults: 0.14,
    needs: 'radiators',
  },
};

/** How much a launch pad of each level can carry with full tanks, kg, and M for one launch. */
export const PADS: Readonly<Record<1 | 2 | 3, { readonly holds: number; readonly crew: number }>> =
  {
    1: { holds: 40_000, crew: 0.25 },
    2: { holds: 170_000, crew: 0.6 },
    3: { holds: 420_000, crew: 1.2 },
  };

/** Kilopascal of oncoming air that a short, stout rocket stands, and how fast that falls with its length. */
export const STRENGTH = { best: 72, stout: 12, each: 2.2, least: 34 } as const;
/** g at which the engines throttle down. */
export const STRONGEST_PUSH = 6.5;
/** The game's island, degrees. */
export const HOME_LATITUDE = 37;

export type RocketGoalKey = 'height' | 'low' | 'station' | 'high' | 'polar' | 'transfer';
export interface RocketGoalInfo {
  readonly kind: 'height' | 'orbit';
  /** km */
  readonly perigee: number;
  readonly apogee: number;
  readonly polar?: true;
}
export const ROCKET_GOALS: Readonly<Record<RocketGoalKey, RocketGoalInfo>> = {
  height: { kind: 'height', perigee: 0, apogee: 0 },
  low: { kind: 'orbit', perigee: 200, apogee: 200 },
  // Where the player's own station flies.
  station: { kind: 'orbit', perigee: 400, apogee: 400 },
  high: { kind: 'orbit', perigee: 600, apogee: 600 },
  polar: { kind: 'orbit', perigee: 600, apogee: 600, polar: true },
  // From here a satellite climbs with its own engine to the orbit above one place on Earth.
  transfer: { kind: 'orbit', perigee: 200, apogee: 35_786 },
};

/** What a fault does when it shows. The flight calculates what that means for the rocket. */
export type RocketFaultEffect =
  | 'explosion'
  | 'booster-explosion'
  | 'engine-stop'
  | 'weak-engine'
  | 'leak'
  | 'stuck-joint'
  | 'stuck-fairing'
  | 'loose-fin'
  | 'drift';

export type RocketPlace = 'engine' | 'tank' | 'joint' | 'booster' | 'fins' | 'nose' | 'steering';
/** The same shape as the faults of satellites, so that both are found with the same tests. */
export interface RocketFaultInfo {
  readonly in: RocketPlace;
  readonly test: TestKind;
  /** Share of the faults of such a part. The shares of one place add up to 1. */
  readonly share: number;
  /** Chance that it shows in flight if nobody finds it. */
  readonly chance: number;
  readonly effect: RocketFaultEffect;
  /** Seconds after the stage starts between which it shows. */
  readonly between: readonly [number, number];
}

export const ROCKET_FAULTS: Readonly<Record<string, RocketFaultInfo>> = {
  'cracked-chamber': {
    in: 'engine',
    test: 'firing',
    share: 0.25,
    chance: 0.5,
    effect: 'explosion',
    between: [1, 40],
  },
  'worn-pump': {
    in: 'engine',
    test: 'firing',
    share: 0.4,
    chance: 0.5,
    effect: 'engine-stop',
    between: [15, 110],
  },
  'dirty-injector': {
    in: 'engine',
    test: 'firing',
    share: 0.35,
    chance: 0.6,
    effect: 'weak-engine',
    between: [2, 30],
  },
  'thin-seam': {
    in: 'tank',
    test: 'firing',
    share: 0.4,
    chance: 0.4,
    effect: 'explosion',
    between: [30, 90],
  },
  'leaking-valve': {
    in: 'tank',
    test: 'shaking',
    share: 0.6,
    chance: 0.45,
    effect: 'leak',
    between: [10, 60],
  },
  'stiff-bolt': {
    in: 'joint',
    test: 'vacuum',
    share: 1,
    chance: 0.4,
    effect: 'stuck-joint',
    between: [0, 0],
  },
  'cracked-fuel': {
    in: 'booster',
    test: 'shaking',
    share: 1,
    chance: 0.4,
    effect: 'booster-explosion',
    between: [5, 50],
  },
  'loose-fin': {
    in: 'fins',
    test: 'shaking',
    share: 1,
    chance: 0.5,
    effect: 'loose-fin',
    between: [10, 35],
  },
  'stuck-halves': {
    in: 'nose',
    test: 'vacuum',
    share: 1,
    chance: 0.4,
    effect: 'stuck-fairing',
    between: [0, 0],
  },
  'dizzy-compass': {
    in: 'steering',
    test: 'shaking',
    share: 1,
    chance: 0.4,
    effect: 'drift',
    between: [40, 100],
  },
};
/** Average number of hidden faults in what is not an engine, a booster or a nose. */
export const SMALL_FAULTS: Readonly<Record<'tank' | 'joint' | 'fins' | 'steering', number>> = {
  tank: 0.16,
  joint: 0.14,
  fins: 0.1,
  steering: 0.14,
};

/** The stand beside the launch pad, where an engine is bolted down and fired. */
export const STAND = {
  /** M for one firing, besides a share of the price of the engine for new seals. */
  price: 0.06,
  share: 0.06,
  days: 3,
  /** After an explosion the stand is swept and mended. */
  mend: { price: 0.1, days: 10 },
  /**
   * What an engine shows on the stand. `hard` runs it at 110% and longer than it will fly: it finds
   * nearly everything, but it can also break an engine that was fine.
   */
  finds: { normal: 0.65, hard: 0.92 },
  breaks: 0.06,
  /** Every firing and every flight of a type teaches how to build it better, down to `least`. */
  lesson: { fired: 0.88, exploded: 0.72, flown: 0.8, least: 0.18 },
  /** With less than half of the first faults left, an engine counts as trusted. */
  trusted: 0.5,
  /** Below this chance a firing is advised, for own flights and for clients, if it gains so much. */
  advise: { own: 0.8, client: 0.9, gain: 0.04 },
} as const;

/** What meeting another craft in orbit is about. */
export type MeetKind = 'rescue' | 'junk' | 'telescope' | 'station' | 'dock';

/** What a client pays for a flight of the player's own rocket. */
export interface RocketJobInfo {
  readonly goal: RocketGoalKey;
  /** km that it has to reach. Only for jobs that go straight up. */
  readonly height: number;
  /** kg */
  readonly payload: number;
  /** M for each flight, the first time, and every time after that. 0: nobody asks again. */
  readonly pay: number;
  readonly again: number;
  /** It keeps paying that, however often somebody flies it. */
  readonly steady?: true;
  /** What the crew builds besides the rocket, such as a capsule: M, and days beside the rocket. */
  readonly gear: { readonly price: number; readonly days: number } | null;
  /** Share of the pay that comes when the building begins. Missing means `ROCKET_ADVANCE` with gear, and nothing without. */
  readonly advance?: number;
  /** The same for the next try after a loss or a flight that turned back. Most clients pay only once. */
  readonly second?: number;
  /** Flights of own rockets, good or bad, before anybody asks. */
  readonly flown: number;
  /** Jobs that have to be done before. */
  readonly after: readonly string[];
  /** One of these has to be done before, and the player chooses which. */
  readonly either: readonly string[];
  /** Technologies without which it cannot be done. */
  readonly needs: readonly string[];
  /** Good flights until it is done. */
  readonly flights: number;
  /** What the player does after the climb: bring a capsule home, or meet another craft. */
  readonly phase?: 'home' | 'meet' | 'moon' | 'crew' | 'moonwalk';
  readonly meeting?: MeetKind;
  /** Nobody asks before this chapter. Missing means the second one. */
  readonly chapter?: Chapter;
  /** M more for each step of what can be found where it lands. */
  readonly bonus?: number;
}

/** The first flight into orbit. After it, own satellites and strangers can ride along. */
export const FIRST_ORBIT = 'first-orbit';
/** With it the chapter is over. */
export const LAST_JOB = 'docking';
/** A flight that is only for strangers. Its own payload is the frame that holds them. */
export const SHARED_RIDE = 'shared-ride';

/** What has to be known before anybody can sit on a rocket. */
const FOR_PEOPLE = ['rocket-engine', 'rocket-stages', 'precise-burns', 'radiators'];
/** The bridge to the hatch and the lift to it belong to the second level of the pad. */
export const PAD_FOR_PEOPLE = 2;

/** In the order in which they lead through the chapter. */
export const ROCKET_JOBS: Readonly<Record<string, RocketJobInfo>> = {
  'weather-balloon': job({
    goal: 'height',
    height: 100,
    payload: 60,
    pay: 4,
    again: 1.2,
    flown: 1,
  }),
  // A little beacon that sings from up there. Whoever flies a satellite of their own first needs no beacon.
  [FIRST_ORBIT]: job({
    goal: 'low',
    payload: 60,
    pay: 7,
    // The beacon. The radio pays for it, so there is money while the first large rocket is built.
    gear: { price: 0.2, days: 10 },
    after: ['weather-balloon'],
    needs: ['rocket-engine', 'rocket-stages'],
  }),
  [SHARED_RIDE]: job({
    goal: 'low',
    payload: 15,
    after: [FIRST_ORBIT],
    needs: ['rocket-engine', 'rocket-stages'],
  }),
  'there-and-back': job({
    goal: 'low',
    payload: 180,
    pay: 14,
    again: 7,
    gear: { price: 3.4, days: 30 },
    phase: 'home',
    after: [FIRST_ORBIT],
    needs: ['rocket-engine', 'rocket-stages'],
  }),
  'polar-weather': job({
    goal: 'polar',
    payload: 160,
    pay: 13,
    again: 7,
    gear: { price: 3, days: 30 },
    after: [FIRST_ORBIT],
    needs: ['rocket-engine', 'rocket-stages', 'weather-radar'],
  }),
  'lost-satellite': job({
    goal: 'high',
    payload: 400,
    pay: 16,
    again: 8,
    gear: { price: 4.2, days: 32 },
    phase: 'meet',
    meeting: 'rescue',
    after: ['there-and-back'],
    needs: ['rocket-engine', 'rocket-stages', 'precise-burns'],
  }),
  sweeping: job({
    goal: 'high',
    payload: 350,
    pay: 15,
    again: 7.5,
    gear: { price: 3.8, days: 30 },
    phase: 'meet',
    meeting: 'junk',
    after: ['there-and-back'],
    needs: ['rocket-engine', 'rocket-stages', 'precise-burns'],
  }),
  // Three pieces, one after the other.
  'the-eye': job({
    goal: 'high',
    payload: 450,
    pay: 12.5,
    flights: 3,
    gear: { price: 3.6, days: 25 },
    phase: 'meet',
    meeting: 'telescope',
    either: ['lost-satellite', 'sweeping'],
    needs: ['rocket-engine', 'rocket-stages', 'precise-burns'],
  }),
  'far-watcher': job({
    goal: 'transfer',
    payload: 140,
    pay: 18,
    again: 9,
    gear: { price: 4.4, days: 35 },
    after: ['there-and-back'],
    needs: ['rocket-engine', 'rocket-stages', 'relay-satellites'],
  }),
  // The finale: the largest rocket carries the station, and a small craft goes after it.
  station: job({
    goal: 'station',
    payload: 3000,
    pay: 14,
    gear: { price: 6, days: 50 },
    phase: 'meet',
    meeting: 'station',
    // Whoever has met another craft once can do it with a station, too.
    either: ['lost-satellite', 'sweeping'],
    needs: ['rocket-engine', 'rocket-stages', 'precise-burns', 'radiators'],
  }),
  docking: job({
    goal: 'station',
    payload: 400,
    pay: 12,
    gear: { price: 3.8, days: 30 },
    phase: 'meet',
    meeting: 'dock',
    after: ['station'],
    needs: ['rocket-engine', 'rocket-stages', 'precise-burns'],
  }),
  // Somebody up there is always hungry. Heavy enough for a rocket whose first stage comes home.
  groceries: job({
    goal: 'low',
    payload: 1200,
    pay: 9,
    // A station is always hungry. With a stage from the hall every flight earns well.
    again: 8.4,
    steady: true,
    advance: 0.4,
    chapter: 3,
    after: ['docking'],
    needs: ['rocket-engine', 'rocket-stages'],
  }),
  // The dummy tries the capsule that people will sit in. What it weighs is up to the player.
  'dummy-first': job({
    goal: 'low',
    payload: 1200,
    pay: 9,
    // A client who pays most of it first, so that even a poor agency gets this far.
    advance: 0.7,
    gear: { price: 2.4, days: 24 },
    phase: 'crew',
    chapter: 3,
    after: ['docking'],
    needs: FOR_PEOPLE,
  }),
  'first-human': job({
    goal: 'low',
    payload: 1200,
    pay: 22,
    again: 13,
    advance: 0.5,
    gear: { price: 2.4, days: 20 },
    phase: 'crew',
    chapter: 3,
    after: ['dummy-first'],
    needs: FOR_PEOPLE,
  }),
  // The same for the large capsule. Nobody has to do it, and Toni says so aloud before the launch.
  'dummy-three': job({
    goal: 'low',
    payload: 2600,
    pay: 14,
    gear: { price: 4.6, days: 30 },
    phase: 'crew',
    chapter: 3,
    after: ['first-human'],
    needs: FOR_PEOPLE,
  }),
  'week-above': job({
    goal: 'low',
    payload: 2600,
    pay: 28,
    again: 18,
    gear: { price: 4.6, days: 30 },
    phase: 'crew',
    chapter: 3,
    after: ['first-human'],
    needs: FOR_PEOPLE,
  }),
  // The lander with its rover, and the small stage that pushes it out of the orbit round the Earth.
  'moon-robot': job({
    goal: 'low',
    payload: 2910,
    pay: 26,
    again: 13,
    bonus: 3,
    // A whole country pays for it, so nobody has to save for a year.
    advance: 0.5,
    gear: { price: 14, days: 70 },
    phase: 'moon',
    chapter: 3,
    after: ['docking'],
    needs: ['radiators', 'landing-engine', 'landing-radar', 'large-dish'],
  }),
  // The two flights with which people land there.
  ...MOONWALK_JOBS,
  // What the own station asks for.
  ...STATION_JOBS,
  // What leaves the Earth for good. The rules of chapter 4 say when, and what comes of it.
  ...Object.fromEntries(
    Object.entries(MARS_JOBS).map(([key, info]) => [key, job({ ...info, chapter: 4 })]),
  ),
  // The two halves of the ship to Europa. They meet at the own station.
  ...Object.fromEntries(
    Object.entries(EUROPA_JOBS).map(([key, info]) => [key, job({ ...info, chapter: 5 })]),
  ),
};
function job(
  info: Pick<RocketJobInfo, 'goal' | 'payload'> & Partial<RocketJobInfo>,
): RocketJobInfo {
  return {
    height: 0,
    pay: 0,
    again: 0,
    gear: null,
    flown: 0,
    after: [],
    either: [],
    needs: [],
    flights: 1,
    ...info,
  };
}
/** Share of its first pay that a client brings when the building begins, if there is gear to build. */
export const ROCKET_ADVANCE = 0.3;
/** What a job that somebody else asks for again is still worth, and the least of that. */
export const ROCKET_AGAIN = { each: 0.85, least: 0.7 } as const;
/** Share of the pay for a flight that did its job only in part. */
export const ROCKET_PARTIAL = 0.5;
/** kg of instruments in a test flight without a client. */
export const TEST_PAYLOAD = 60;
/** Where space begins, km. */
export const SPACE = 100;
/** Higher than space stations fly, km. A bonus for whoever has done the first job. */
export const ABOVE_STATIONS = 400;

/** How long a rocket takes. */
export const ROCKET_WORK = {
  /** Days for a team of normal strength: for every rocket, for each stage and for each engine. */
  base: 6,
  stage: 5,
  engine: 1.5,
  least: 5,
  /** Days from the hall to the pad. */
  roll: 2,
} as const;

/**
 * Share of the faults that shaking or vacuum would show, and that the test centre finds while the
 * rocket is built, by its level. The second one takes a rocket apart for it, the third one shakes
 * the whole thing.
 */
export const ROCKET_CHECK: Readonly<Record<0 | 1 | 2 | 3, number>> = { 0: 0, 1: 0, 2: 0.4, 3: 0.8 };
/**
 * After a loss everybody looks twice. This share of all hidden faults stays in the next rocket for
 * the same job, and less after two or three losses in a row. So nobody is stuck at a hard job.
 */
export const AFTER_LOSS = { stays: 0.6, most: 3 } as const;
/** Share of price and days of a capsule or a tug that is built once more, after a loss or for the next client. */
export const GEAR_AGAIN = 0.4;
/** km. A satellite that wants to fly higher needs the rented rocket. */
export const HIGHEST_OWN_SATELLITE = 700;
