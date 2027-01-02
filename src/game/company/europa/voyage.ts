import { LATE_COSTS, LEAST_ROUNDS, ROUND_COSTS } from '../../../data/company/europa.ts';
import { brakeAt, passError, passOf } from '../../../sim/europa/way.ts';
import type { Dice } from '../rocket/faults.ts';
import { ARMOUR, type ShipDesign } from './ship.ts';

/**
 * From the station to Jupiter. One question at the wing that jams, and five on the way. All dice are
 * thrown when the two halves have met; the rest is calculated from them and from the answers. What
 * the player sees is one currency: dives. Fuel that is gone is a dive less at the end.
 */

export type WayAsk = 'wing' | 'mars' | 'earth' | 'cold' | 'brake' | 'stutter';
export const WAY_ASKS: readonly WayAsk[] = ['wing', 'mars', 'earth', 'cold', 'brake', 'stutter'];

export interface ShipPlan {
  readonly design: ShipDesign;
  /** The wing comes loose by itself when it is shaken. */
  readonly loose: boolean;
  readonly seems: 'loose' | 'stuck';
  /** km that the ship is off its line before the Earth, and whether that grows. */
  readonly off: number;
  readonly drift: 'steady' | 'grows';
  /** The valve has frozen in the long sleep, unless it was kept warm. */
  readonly ice: boolean;
  readonly chill: 'mild' | 'hard';
  /** The engine finds its breath again by itself. */
  readonly recovers: boolean;
  readonly sounds: 'even' | 'rough';
}
/** A sign is right so often, as everywhere. */
const HONEST = 0.85;
/** Always the same number of dice. */
export function planShip(dice: Dice, design: ShipDesign): ShipPlan {
  const [loose, a, grows, b, far, ice, c, recovers, d] = [
    dice() < 0.5,
    dice() < HONEST,
    dice() < 0.5,
    dice() < HONEST,
    dice(),
    dice() < 0.5,
    dice() < HONEST,
    dice() < 0.5,
    dice() < HONEST,
  ];
  return {
    design,
    loose,
    seems: loose === a ? 'loose' : 'stuck',
    off: Math.round((grows ? 260 : 45) * (0.7 + 0.6 * far)),
    drift: grows === b ? 'grows' : 'steady',
    ice,
    chill: ice === c ? 'hard' : 'mild',
    recovers,
    sounds: recovers === d ? 'even' : 'rough',
  };
}

/** km over Mars for the photo of the rover. */
export const NEAR_MARS = 2900;
/** km off the line that are left when the team steers early, for whatever grows. */
const MENDED = 12;
/** km/s to steer back early. */
const STEER = 0.045;
/** Radii of Jupiter where the engine brakes. */
export const BRAKE = { near: 5, far: 9 } as const;
/** Share of the health that the radiation takes while it brakes, with middle armour. */
const GLOW = { near: 0.2, far: 0.05 } as const;
/** km/s to warm the valve until Jupiter, and what a late or a broken start costs. */
const HEATER = 0.05;
const LATE_START = { thawed: 0.13, self: 0.05, gasps: 0.26, again: 0.11 } as const;
/** What shaking does to the wing if it does not come loose, as less health for everything. */
const BENT = 0.12;

const dives = (speed: number): number => speed / ROUND_COSTS;

export interface WayOption {
  readonly key: string;
  /** Dives that it costs at least, and at most if nobody can know. */
  readonly dives: number;
  readonly worst?: number;
  /** Share of the health, at least and at most. */
  readonly health?: readonly [least: number, most: number];
}
export interface WayQuestion {
  readonly ask: WayAsk;
  readonly options: readonly WayOption[];
  /** What the crew would do. */
  readonly crew: string;
  /** What can be seen. Right most of the time. Null if there is nothing to guess. */
  readonly sign: string | null;
}
export interface WayState {
  /** Rounds of Jupiter that the fuel is good for. Only whole ones count in the end. */
  readonly rounds: number;
  readonly health: number;
  /** The engine took this long to start: what the film shows. */
  readonly answers: Readonly<Partial<Record<WayAsk, WayAnswer>>>;
  readonly next: WayQuestion | null;
}
export interface WayAnswer {
  readonly key: string;
  readonly well: boolean;
  /** What it has cost. */
  readonly dives: number;
  readonly health: number;
}

/** Rounds with a full tank, if nothing goes wrong and it brakes where it is calm. */
export const roundsOf = ({ armour }: ShipDesign): number =>
  dives(ARMOUR[armour].tank - brakeAt(BRAKE.far));

function questionOf(plan: ShipPlan, ask: WayAsk, slept = false): WayQuestion {
  const { lets } = ARMOUR[plan.design.armour];
  const two = (crew: string, sign: string | null, ...options: WayOption[]): WayQuestion => ({
    ask,
    options,
    crew,
    sign,
  });
  switch (ask) {
    case 'wing':
      return two(
        plan.seems === 'loose' ? 'shake' : 'walk',
        plan.seems,
        // Somebody goes out. It takes the day and the nerves of everybody, and it works.
        { key: 'walk', dives: 0.5 },
        { key: 'shake', dives: 0, health: [0, BENT] },
      );
    case 'mars':
      return two(
        'line',
        null,
        { key: 'near', dives: dives(passError('mars', NEAR_MARS)) },
        { key: 'line', dives: 0 },
      );
    case 'earth': {
      const { height } = passOf('earth');
      return two(
        plan.drift === 'grows' ? 'steer' : 'trust',
        plan.drift,
        { key: 'steer', dives: dives(STEER) },
        {
          key: 'trust',
          dives: dives(passError('earth', height + 30)),
          worst: dives(passError('earth', height + 340)),
        },
      );
    }
    case 'cold':
      return two(
        plan.chill === 'hard' ? 'warm' : 'sleep',
        plan.chill,
        { key: 'warm', dives: dives(HEATER) },
        { key: 'sleep', dives: 0, worst: dives(LATE_START.thawed) },
      );
    case 'brake':
      return two(
        'far',
        null,
        {
          key: 'near',
          dives: dives(brakeAt(BRAKE.near) - brakeAt(BRAKE.far)),
          health: [GLOW.near * lets, GLOW.near * lets],
        },
        { key: 'far', dives: 0, health: [GLOW.far * lets, GLOW.far * lets] },
      );
    case 'stutter':
      return two(
        plan.sounds === 'even' ? 'hold' : 'again',
        plan.sounds,
        {
          key: 'again',
          dives: dives(LATE_START.again),
          // Nobody knows yet whether the valve that slept is frozen.
          ...(slept && { worst: dives(LATE_START.again + LATE_START.thawed) }),
        },
        {
          key: 'hold',
          dives: dives(LATE_START.self),
          worst: dives(LATE_START.gasps + (slept ? LATE_START.thawed : 0)),
        },
      );
  }
}

/** How the ship is after the answers so far, and what it asks next. */
export function flyWay(plan: ShipPlan, choices: readonly string[], late = 0): WayState {
  const { armour } = plan.design;
  const { lets } = ARMOUR[armour];
  let rounds = roundsOf(plan.design) - late * LATE_COSTS;
  let health = 1;
  const answers: Partial<Record<WayAsk, WayAnswer>> = {};
  const now = (next: WayQuestion | null): WayState => ({
    rounds: Math.max(LEAST_ROUNDS, rounds),
    health,
    answers,
    next,
  });
  for (const [i, ask] of WAY_ASKS.entries()) {
    const question = questionOf(plan, ask, answers.cold?.key === 'sleep');
    const given = choices[i];
    if (given === undefined) return now(question);
    const option =
      question.options.find(({ key }) => key === given) ??
      question.options.find(({ key }) => key === question.crew);
    if (!option) return now(question);
    const { key } = option;
    let [cost, hurt, well] = [option.dives, 0, true];
    if (ask === 'wing' && key === 'shake') [well, hurt] = [plan.loose, plan.loose ? 0 : BENT];
    if (ask === 'earth') {
      const { height } = passOf('earth');
      if (key === 'trust') {
        cost = dives(passError('earth', height + plan.off));
        well = plan.off < 100;
      } else cost += dives(passError('earth', height + MENDED));
    }
    if (ask === 'cold' && key === 'sleep') well = !plan.ice;
    if (ask === 'brake') hurt = GLOW[key === 'near' ? 'near' : 'far'] * lets;
    if (ask === 'stutter') {
      const warm = answers.cold?.key === 'warm';
      // A frozen valve costs time either way.
      const frozen = plan.ice && !warm ? dives(LATE_START.thawed) : 0;
      if (key === 'hold') {
        well = plan.recovers;
        cost = dives(well ? LATE_START.self : LATE_START.gasps);
      }
      cost += frozen;
    }
    rounds -= cost;
    health -= hurt;
    answers[ask] = { key, well, dives: cost, health: hurt };
  }
  return now(null);
}
