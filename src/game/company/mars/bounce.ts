import { Entry, MARS_GRAVITY, type MarsCraft, type MarsMoment } from '../../../sim/mars/entry.ts';
import type { Dice } from '../rocket/faults.ts';
import { MARS_SITES, type MarsKnown, type MarsSite } from '../rocket/mars.ts';

/**
 * A small craft that comes down on airbags: the scout with its weather mast, or a small rover. It
 * falls through the air behind a shield, hangs on a parachute, drops the last metres and bounces
 * over the ground like a ball, until somebody lets the air out.
 */
export interface BouncePlan {
  readonly dice: readonly number[];
  readonly rover: boolean;
  readonly known: MarsKnown;
}
export type BounceAsk = 'site' | 'bags' | 'roll';
/** At `bags`: the wind at the ground. At `roll`: where the camera sees trouble. */
export type BounceSign = '' | 'gusts' | 'calm' | 'stones-ahead' | 'hollow-here';
export interface BounceHop {
  /** s after the first contact, how long it is in the air, how high it gets and how far it goes, m. */
  readonly t: number;
  readonly lasts: number;
  readonly high: number;
  readonly far: number;
}
export interface BounceQuestion {
  readonly ask: BounceAsk;
  /**
   * `note`: at `site` the wind that is expected, m/s. At `bags` the speed at the first contact, m/s,
   * as far as anybody can know. At `roll` how far it still rolls, m.
   */
  readonly options: readonly { readonly key: string; readonly note?: number }[];
  readonly crew: string;
  readonly sign: BounceSign;
  /** What the first minutes told about the air. Empty before anybody has felt it. */
  readonly feels: 'thin' | 'right' | 'thick' | '';
}
export interface BounceEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  /** `torn`: a bag burst. `hard`: all of them did. `stuck`: between stones. */
  readonly story: 'soft' | 'tilted' | 'torn' | 'hard' | 'stuck';
  readonly site: MarsSite;
  readonly choices: readonly string[];
  /** m/s at the first contact, and how often it bounced. */
  readonly fall: number;
  readonly bounces: number;
  /** Degrees. */
  readonly tilt: number;
}
export interface BounceFlight {
  readonly plan: BouncePlan;
  readonly site: MarsSite;
  /** The fall, down to the first contact. */
  readonly path: readonly MarsMoment[];
  readonly hops: readonly BounceHop[];
  /** What follows the last hop: how long and how far it rolls. */
  readonly roll: { readonly lasts: number; readonly far: number } | null;
  /** s at which the parachute opens and lets go, and of the first contact, or Infinity. */
  readonly times: { readonly open: number; readonly cut: number; readonly touch: number };
  readonly next: BounceQuestion | null;
  readonly end: BounceEnd | null;
}

const DICE = 14;
const craftOf = (rover: boolean): MarsCraft => ({
  shield: rover ? 80 : 45,
  shell: rover ? 90 : 40,
  // Here it is the frame with the bags.
  crane: rover ? 170 : 70,
  rover: rover ? 185 : 50,
  propellant: 0,
  area: rover ? 5.5 : 3.1,
  drag: 1.65,
  lift: 0,
  round: 0.6,
  // Much thin cloth for little weight. It opens late, where the pull is small.
  cloth: rover ? 375 : 135,
  thrust: 0,
  isp: 225,
  rope: 0,
});
/** m/s at which the parachute opens, and m over the ground at which it lets go. */
const OPENS = 330;
export const CUTS = { high: 40, low: 10 } as const;
/** What a hop leaves of the speed: the first one takes the most. */
const FIRST = 0.5;
const LATER = 0.72;
/** How often there are gusts at the ground, and how often the trouble while rolling is a real one. */
const GUSTS: Readonly<Record<MarsSite, number>> = { plain: 0.35, dunes: 0.5, river: 0.5 };
const TRAPS: Readonly<Record<MarsSite, number>> = { plain: 0.55, dunes: 0.65, river: 0.9 };
/** How often a sign is right, without the scout that knows about it and with it. */
const honest = (known: boolean) => (known ? 0.96 : 0.86);

/** Everything that is hidden, in one go. Always the same number of dice. */
export const planBounce = (
  dice: Dice,
  rover: boolean,
  known: MarsKnown = { orbiter: false, air: false },
): BouncePlan => ({
  dice: Array.from({ length: DICE }, () => Math.round(dice() * 1e4) / 1e4),
  rover,
  known: { orbiter: known.orbiter, air: known.air },
});

/** The fall as far as the parachute lets go, or down to the ground. */
function fallOf(rover: boolean, air: number, wind: number, cut: keyof typeof CUTS | null) {
  const flight = new Entry(craftOf(rover));
  flight.air = air;
  flight.enter(({ speed }) => speed < OPENS);
  flight.wind = wind;
  const open = flight.t;
  flight.open(1e9).hang(8);
  flight.shielded = false;
  // It asks a little before the higher of the two moments.
  flight.hang(900, ({ h }) => h < CUTS.high + 35);
  if (cut) flight.hang(60, ({ h }) => h <= CUTS[cut]);
  const cuts = flight.t;
  if (cut) flight.release().fall();
  return { flight, open, cut: cut ? cuts : Infinity };
}

const cache = new WeakMap<BouncePlan, { readonly said: string; readonly flight: BounceFlight }>();
/** The landing as far as the player has decided. */
export function flyBounce(plan: BouncePlan, choices: readonly string[]): BounceFlight {
  const said = choices.join();
  const before = cache.get(plan);
  if (before?.said === said) return before.flight;
  const flight = fly(plan, choices);
  cache.set(plan, { said, flight });
  return flight;
}

function fly(plan: BouncePlan, choices: readonly string[]): BounceFlight {
  const [thick = 0, feel = 0, blows = 0, gust = 0, sees = 0, holds = 0, drags = 0] = plan.dice;
  const [trap = 0, looks = 0, real = 0, tilts = 0, rolls = 0] = plan.dice.slice(7);
  const { rover, known } = plan;
  const SITES = ['plain', 'dunes', 'river'] as const;
  const [first, second, third] = choices;
  const windOf = (site: MarsSite) => {
    const [low, high] = MARS_SITES[site].wind;
    return low + (high - low) * blows;
  };
  const nothing = {
    plan,
    path: [],
    hops: [],
    roll: null,
    times: { open: Infinity, cut: Infinity, touch: Infinity },
  };
  if (first === undefined)
    return {
      ...nothing,
      site: 'plain',
      next: {
        ask: 'site',
        options: SITES.map((key) => {
          const [low, high] = MARS_SITES[key].wind;
          return { key, note: known.air ? windOf(key) : (low + high) / 2 };
        }),
        crew: 'plain',
        sign: '',
        feels: '',
      },
      end: null,
    };
  const site = SITES.find((key) => key === first) ?? 'plain';
  const air = 0.8 + 0.36 * thick;
  const felt = feel < honest(known.air) ? air : 1.96 - air;
  const feels = felt < 0.91 ? 'thin' : felt > 1.05 ? 'thick' : 'right';
  const wind = windOf(site);
  const gusts = gust < GUSTS[site];

  const cut = second === undefined ? null : second === 'high' ? 'high' : 'low';
  const { flight, open, cut: cuts } = fallOf(rover, air, wind, cut);
  if (!cut) {
    const hoped = { thin: 0.85, right: 0.98, thick: 1.1 }[feels];
    const speed = (key: keyof typeof CUTS) =>
      Math.abs(fallOf(rover, hoped, wind, key).flight.path.at(-1)?.vh ?? 0);
    return {
      ...nothing,
      site,
      path: flight.path,
      times: { open, cut: Infinity, touch: Infinity },
      next: {
        ask: 'bags',
        options: [
          { key: 'high', note: speed('high') },
          { key: 'low', note: speed('low') },
        ],
        crew: 'low',
        sign: gusts === sees < honest(known.air) ? 'gusts' : 'calm',
        feels,
      },
      end: null,
    };
  }

  const last = flight.path.at(-1);
  const fall = Math.abs(last?.vh ?? 0);
  const strong = 27.4 + 3.6 * holds;
  // Close to the ground the cloth is still full: a gust pulls the craft over the stones with it.
  const pulled = cut === 'low' && gusts;
  const hard = fall > strong + 2.2 || (pulled && drags < 0.3);
  const torn = hard || pulled || fall > strong;
  const hops: BounceHop[] = [];
  let [up, along, t] = [fall * FIRST, Math.abs(last?.vx ?? 0) + 2, 0];
  while (up > 1.1 && hops.length < (hard ? 1 : torn ? 3 : 20)) {
    const lasts = (2 * up) / MARS_GRAVITY;
    hops.push({ t, lasts, high: up ** 2 / (2 * MARS_GRAVITY), far: along * lasts });
    t += lasts;
    // A torn bag swallows more.
    up *= torn ? 0.45 : LATER;
    along *= 0.88;
  }
  const common = {
    plan,
    site,
    path: flight.path,
    hops,
    times: { open, cut: cuts, touch: flight.t },
  };
  const rest = (story: BounceEnd['story'], tilt: number, said: string[]): BounceEnd => ({
    outcome: story === 'soft' ? 'success' : story === 'hard' ? 'lost' : 'partial',
    story,
    site,
    choices: said,
    fall,
    bounces: hops.length,
    tilt,
  });
  if (torn) {
    const end = rest(hard ? 'hard' : 'torn', 8 + 20 * tilts, [site, cut]);
    return { ...common, roll: { lasts: 2, far: 1.5 }, next: null, end };
  }

  // One of the two places is a bad one, and the camera on its side sees which.
  const here = trap < 0.5;
  const further = 14 + 22 * rolls;
  if (third === undefined)
    return {
      ...common,
      roll: null,
      next: {
        ask: 'roll',
        options: [
          { key: 'stop', note: 2 },
          { key: 'roll', note: further },
        ],
        crew: 'stop',
        sign: here === looks < honest(known.orbiter) ? 'hollow-here' : 'stones-ahead',
        feels,
      },
      end: null,
    };
  const on = third === 'roll';
  const caught = on !== here && real < TRAPS[site];
  const story = !caught ? 'soft' : on && site !== 'dunes' ? 'stuck' : 'tilted';
  const far = on ? further : 2;
  return {
    ...common,
    // Slower and slower, from the speed that the last hop left.
    roll: { lasts: (2 * far) / Math.max(0.8, along), far },
    next: null,
    end: rest(story, caught ? 22 + 16 * tilts : 1 + 7 * tilts, [site, cut, on ? 'roll' : 'stop']),
  };
}

/** m from the first contact and over the ground, some seconds after it. */
export function bounceAt(
  { hops, roll }: BounceFlight,
  seconds: number,
): { readonly x: number; readonly h: number } {
  let x = 0;
  for (const hop of hops) {
    const s = (seconds - hop.t) / hop.lasts;
    if (s < 1) {
      const share = Math.max(0, s);
      return { x: x + hop.far * share, h: 4 * hop.high * share * (1 - share) };
    }
    x += hop.far;
  }
  const last = hops.at(-1);
  if (!roll) return { x, h: 0 };
  const s = Math.min(1, (seconds - (last ? last.t + last.lasts : 0)) / roll.lasts);
  return { x: x + roll.far * (1 - (1 - s) ** 2), h: 0 };
}

/** What comes of it. A question without an answer goes the way that the craft would take. */
export function endBounce(plan: BouncePlan, choices: readonly string[]): BounceEnd {
  const said = [...choices];
  for (;;) {
    const { next, end } = flyBounce(plan, said);
    if (end) return end;
    said.push(next?.crew ?? '');
  }
}
