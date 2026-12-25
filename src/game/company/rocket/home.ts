import { type Capsule, type HomeFlight, type ServicePart, comeHome } from '../../../sim/reentry.ts';
import type { Dice } from './faults.ts';

/**
 * The way home of the return capsule: what is hidden, what the player decides, and what comes of it.
 * All dice are thrown when the plan is made. After that a flight is calculated from the plan and the
 * calls, so the same calls always end the same way.
 */
export interface HomeCraft {
  readonly capsule: Capsule;
  readonly service: ServicePart;
  /** km, and degrees. */
  readonly orbit: { readonly altitude: number; readonly latitude: number };
}

/** Capsules by key. One with people on board needs lift, a thicker shield and a lower limit. */
export const HOME_CRAFTS = {
  /** 180 kg together, and a test dummy inside. */
  dummy: {
    capsule: {
      mass: 150,
      width: 1.16,
      drag: 1.3,
      lift: 0,
      round: 1.1,
      shield: { depth: 20, takes: 7e9, strongest: 5.2e5 },
      parachute: 53,
      spare: 24,
      opens: 3,
      crew: 0,
      strongestPush: 10,
    },
    service: { mass: 30, thrust: 400 },
    orbit: { altitude: 200, latitude: 37 },
  },
} as const satisfies Record<string, HomeCraft>;
export type HomeCraftKey = keyof typeof HOME_CRAFTS;

/** How deep it goes into the air, by the length of the burn, m/s. */
export const WAYS = { steep: 320, middle: 120, flat: 40 } as const;
export type HomeWay = keyof typeof WAYS;
export type HomeLine = 'cut' | 'wait';

export interface HomePlan {
  readonly craft: HomeCraftKey;
  /** What Mission Control sees before the burn, and what is really there. A sensor can be wrong. */
  readonly sign: 'green' | 'pressure' | 'tile';
  /** Share of the burn that the engine gives before its tank is empty. */
  readonly strength: number;
  /** Share of the shield that holds. */
  readonly shield: number;
  /** m/s along the path, low over the sea. */
  readonly wind: number;
  readonly sea: 'calm' | 'rough';
  /** Seconds until the parachute frees itself. Null: a line lies across it, and it never will. */
  readonly held: number | null;
  /** How that looks from below. A line that can be seen is really there, but it can be missed. */
  readonly looks: 'breathes' | 'across';
}

/** What the player has said so far. Nothing said means what happens by itself. */
export interface HomeChoice {
  readonly way?: HomeWay;
  readonly line?: HomeLine;
}

/** One question, with what each answer means if nothing hidden gets in its way. */
export type HomeQuestion =
  | {
      readonly ask: 'way';
      readonly options: readonly {
        readonly key: HomeWay;
        /** g, and W/m². */
        readonly push: number;
        readonly heat: number;
        /** km that it lands too far on if the engine gives a tenth less. */
        readonly strays: number;
      }[];
    }
  | {
      readonly ask: 'line';
      readonly sea: HomePlan['sea'];
      /** m/s that the capsule still takes. Waves come up to meet it, so on a rough sea it is less. */
      readonly cracks: number;
      readonly options: readonly {
        readonly key: HomeLine;
        /** m/s at the water. */
        readonly lands: number;
        /** m/s if it goes wrong. Null when nothing can. */
        readonly worst: number | null;
      }[];
    };

export type HomeStory =
  /** Good ends. */
  | 'soft'
  | 'splash'
  | 'late'
  /** Half good ones: a hole, a hard landing, a field, or a far sea. */
  | 'hole'
  | 'hard'
  | 'field'
  | 'far'
  /** Bad ones. */
  | 'burnt'
  | 'sunk'
  | 'adrift';

export interface HomeEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  readonly story: HomeStory;
  readonly choice: HomeChoice;
  /** g */
  readonly push: number;
  /** W/m² */
  readonly heat: number;
  /** Share of the shield that is gone. */
  readonly worn: number;
  /** m/s at the ground, 0 if it never got there. */
  readonly touchdown: number;
  /** km from the boat. */
  readonly miss: number;
  /** How often it skipped off and went around again. */
  readonly rounds: number;
  /** Where it came down: the land, or null for the sea. */
  readonly land: Land | null;
  /** Days until somebody is there. 0 is the same day. */
  readonly days: number;
}

/** A sign is right so often. */
const HONEST = 0.85;
/** A boat gets so far in a day, km, and nobody waits for one that is further away than this. */
const SAILS = 600;
const FAR = 1500;
/** Waves come up to meet it, m/s. */
const WAVES = 3;
/** Above these it cracks, and breaks, m/s. */
const CRACKS = 10;
const BREAKS = 20;
/** Seconds from the bang of the parachute to the knife. */
const THINKS = 12;
/** The boat waits here, a short way to the west of the player's island, degrees. */
export const BOAT = { latitude: 37, longitude: -28 } as const;

/** Everything that is hidden, in one go. Always the same number of dice. */
export function planHome(dice: Dice, craft: HomeCraftKey = 'dummy'): HomePlan {
  const [kind, honest, how, small, wind, sea] = [dice(), dice(), dice(), dice(), dice(), dice()];
  const [line, seen, long] = [dice(), dice(), dice()];
  const trouble = kind < 0.4 ? 'pressure' : kind < 0.8 ? 'tile' : 'green';
  // A wrong sensor hides the trouble, but it never invents one.
  const sign = honest < HONEST ? trouble : 'green';
  const tangled = line < 0.4;
  // Whoever sees a line there is right. It can only be missed.
  const across = tangled && seen < HONEST;
  return {
    craft,
    sign,
    strength: trouble === 'pressure' ? 0.6 + 0.06 * how : 0.99 + 0.02 * small,
    shield: trouble === 'tile' ? 0.36 + 0.2 * how : 0.95 + 0.05 * how,
    wind: Math.round((wind * 2 - 1) * 90) / 10,
    sea: sea < 0.65 ? 'calm' : 'rough',
    held: tangled ? null : Math.round(25 + 45 * long),
    looks: across ? 'across' : 'breathes',
  };
}

const craftOf = (plan: HomePlan): HomeCraft => HOME_CRAFTS[plan.craft];

/** The flight that everybody hopes for: every part does what it should. The boat waits at its end. */
export const wishedHome = (plan: HomePlan, way: HomeWay): HomeFlight => {
  const { capsule, orbit, service } = craftOf(plan);
  return comeHome(capsule, orbit, { burn: WAYS[way], service });
};

/** The flight as it really happens. */
export function flightHome(plan: HomePlan, choice: HomeChoice, record = false): HomeFlight {
  const { capsule, orbit, service } = craftOf(plan);
  return comeHome(capsule, orbit, {
    burn: WAYS[choice.way ?? 'middle'],
    strength: plan.strength,
    service,
    shield: plan.shield,
    wind: plan.wind,
    held: plan.held ?? Infinity,
    cut: choice.line === 'cut' ? THINKS : null,
    record,
  });
}

/** The next call the player has to make, or null when there is none any more. */
export function homeChoices(plan: HomePlan, soFar: HomeChoice = {}): HomeQuestion | null {
  const { capsule, orbit, service } = craftOf(plan);
  if (!soFar.way)
    return {
      ask: 'way',
      options: (['steep', 'middle', 'flat'] as const).map((key) => {
        const { strongestPush: push, strongestHeat: heat, downrange } = wishedHome(plan, key);
        const less = comeHome(capsule, orbit, { burn: WAYS[key], service, strength: 0.9 });
        return { key, push, heat, strays: (less.downrange - downrange) * RADIUS };
      }),
    };
  if (soFar.line || flightHome(plan, soFar).end !== 'down') return null;
  const lands = (held: number, cut: number | null) =>
    comeHome(capsule, orbit, { burn: WAYS.middle, service, held, cut }).touchdown;
  return {
    ask: 'line',
    sea: plan.sea,
    cracks: CRACKS - (plan.sea === 'rough' ? WAVES : 0),
    options: [
      { key: 'cut', lands: lands(Infinity, THINKS), worst: null },
      // With a line across it there is nothing to hope for.
      plan.looks === 'across'
        ? { key: 'wait', lands: lands(Infinity, null), worst: null }
        : { key: 'wait', lands: lands(0, null), worst: lands(Infinity, null) },
    ],
  };
}

/** What comes of it. */
export function endHome(plan: HomePlan, choice: HomeChoice): HomeEnd {
  const { capsule } = craftOf(plan);
  const flight = flightHome(plan, choice);
  const wished = wishedHome(plan, choice.way ?? 'middle');
  const past = flight.downrange - wished.downrange;
  // After more than one round it may be close again.
  const miss = Math.abs(Math.atan2(Math.sin(past), Math.cos(past))) * RADIUS;
  const { latitude, longitude } = placeAfter(past);
  const down = flight.end === 'down';
  const land = down ? landAt(latitude, longitude) : null;
  const meets = flight.touchdown + (land === null && plan.sea === 'rough' ? WAVES : 0);
  const days = !down || land !== null ? 0 : Math.floor(miss / SAILS);
  const story = storyOf();
  return {
    outcome: BAD.has(story) ? 'lost' : GOOD.has(story) ? 'success' : 'partial',
    story,
    choice,
    push: flight.strongestPush,
    heat: flight.strongestHeat,
    worn: flight.worn,
    touchdown: flight.touchdown,
    miss,
    rounds: flight.rounds,
    land,
    days,
  };

  function storyOf(): HomeStory {
    if (flight.end === 'burnt') return 'burnt';
    if (flight.end === 'adrift') return 'adrift';
    if (meets > BREAKS) return 'sunk';
    if (flight.worn >= 1) return 'hole';
    if (meets > CRACKS || flight.strongestPush > capsule.strongestPush) return 'hard';
    if (land !== null) return 'field';
    if (miss > FAR) return 'far';
    if (days > 0) return 'late';
    return flight.touchdown > 7 ? 'splash' : 'soft';
  }
}
const GOOD: ReadonlySet<HomeStory> = new Set(['soft', 'splash', 'late']);
const BAD: ReadonlySet<HomeStory> = new Set(['burnt', 'sunk', 'adrift']);

/** Mean radius of the Earth, km. */
const RADIUS = 6371;

/** The place on the map after so much more (rad) of the path that crosses the boat to the east. */
export function placeAfter(angle: number): { latitude: number; longitude: number } {
  const lat = (BOAT.latitude * Math.PI) / 180;
  const latitude = (Math.asin(Math.sin(lat) * Math.cos(angle)) * 180) / Math.PI;
  const east = Math.atan2(Math.sin(angle), Math.cos(angle) * Math.cos(lat));
  const longitude = BOAT.longitude + (east * 180) / Math.PI;
  return { latitude, longitude: ((longitude + 540) % 360) - 180 };
}

export type Land = keyof typeof LANDS;
type Area = readonly [south: number, north: number, west: number, east: number];
/** Rough boxes of dry land under that path. Coasts and small islands count as sea. */
const LANDS = {
  spain: [[36.6, 43, -8.8, -0.5]],
  morocco: [
    [31, 35.6, -7.5, -2],
    [29, 32, -9.2, -5],
  ],
  algeria: [[20, 36.4, -2, 9]],
  desert: [
    [22, 32.2, 9, 34],
    [18, 31, 35, 48],
  ],
  africa: [
    [-30, 4, 14, 39],
    [4, 20, -12, 40],
  ],
  asia: [
    [25, 38, 48, 72],
    [10, 34, 73, 86],
    [22, 38, 88, 118],
    [12, 22, 98, 107],
  ],
  australia: [[-34, -19, 116, 147]],
  america: [
    [30.5, 38, -121, -78],
    [18, 30, -105, -98],
  ],
  brazil: [[-28, -3, -66, -40]],
} as const satisfies Record<string, readonly Area[]>;

/** The land at a place, or null for the sea. */
export function landAt(latitude: number, longitude: number): Land | null {
  for (const [land, areas] of Object.entries(LANDS) as [Land, readonly Area[]][])
    if (
      areas.some(([s, n, w, e]) => latitude > s && latitude < n && longitude > w && longitude < e)
    )
      return land;
  return null;
}
