import type { Dice } from '../rocket/faults.ts';
import { MARS_WINDOWS, type MarsKind, STORM_PAYS } from '../../../data/company/mars.ts';
import {
  ASTEROID_DAYS,
  type Point,
  type Swing,
  earthOn,
  HOME_DAYS,
  marsOn,
  mends,
  speedOut,
  swingError,
  swingPast,
  wayToAsteroid,
  wayToMars,
} from '../../../sim/mars/voyage.ts';
import type { Mars, Voyage } from './state.ts';

/**
 * The voyage of a craft: two calls at most, and what every answer costs. All dice are thrown when it
 * leaves; everything else is calculated from the plan and the answers.
 */

/** What a craft asks on its way. Each one calls twice at most. */
export type VoyageAsk = 'swing' | 'storm' | 'course';
export interface VoyageCall {
  readonly ask: VoyageAsk;
  readonly day: number;
}
/** Everything that is hidden, thrown at the start. */
export interface VoyagePlan {
  readonly kind: MarsKind;
  /** Days after the best day (negative: before it) on which it swings past the Earth. */
  readonly late: number;
  /** Which of the two waits on the way. The first craft of all meets the storm. */
  readonly trouble: 'storm' | 'course';
  /** km that it is off its line at the swing, hidden. */
  readonly off: number;
  /** How strong the storm is, 0 to 1, and what the Sun watchers say about it. */
  readonly storm: { readonly strength: number; readonly looks: 'weak' | 'strong' };
  /** km that it would miss its target by, and how sure the first measurement is, 0 to 1. */
  readonly miss: { readonly km: number; readonly seen: number; readonly drifts: boolean };
}

export interface VoyageOption {
  readonly key: string;
  /** Share of the tank that it costs, 0 to 1. Where nobody knows it exactly, the worst case. */
  readonly fuel: number;
  /** The least and the most of it. Missing if there is only one number. */
  readonly fuelLow?: number;
  readonly fuelHigh?: number;
  /** M that the clients pay if the craft comes through it. */
  readonly pays?: number;
  /** Radiation that the electronics would take, 0 to 1, for the storm. */
  readonly dose?: readonly [low: number, high: number];
  /** km above the Earth, and km/s that the swing gives for free. */
  readonly height?: number;
  readonly gives?: number;
}
export interface VoyageQuestion {
  readonly ask: VoyageAsk;
  /**
   * swing: `low`, `middle`, `high`. storm: `sleep` (drifts off its way), `awake` (takes the dose).
   * course: `now` (measured badly), `wait` (measured well, and dearer).
   */
  readonly options: readonly VoyageOption[];
  readonly crew: string;
  /**
   * The one thing that can be known about it. The text knows the words. swing: `sure`, `unsure` how
   * exactly it steers. storm: `weak`, `strong`. course: `steady`, `drifts` (something leaks).
   */
  readonly sign: string;
}
/** How the craft is after the answers so far. */
export interface VoyageState {
  readonly fuel: number;
  readonly health: number;
  /** Radiation so far, 0 to 1. */
  readonly dose: number;
  readonly lost: boolean;
  /** M for what it has measured on the way so far. */
  readonly earns: number;
  readonly next: VoyageQuestion | null;
}

/** km/s that a full tank can still give, beyond the start of the best day. */
const TANK = 1.2;
/** km over the ground. */
export const HEIGHTS = { low: 250, middle: 2500, high: 9000 } as const;
export type SwingHeight = keyof typeof HEIGHTS;
/** A sign is right so often. */
const HONEST = 0.85;
/** Days after the swing or the start on which the second call comes, and days before the end for a late repair. */
const CALLS = { mars: 95, asteroid: 45 } as const;
const LATE_FIX = { mars: 40, asteroid: 18 } as const;
/** km from which on nobody can hope that the air did nothing, and what it takes from the craft. */
const AIR = [
  { below: 120, takes: 0.55 },
  { below: 170, takes: 0.3 },
  { below: 200, takes: 0.12 },
] as const;
/** Health that the worst storm takes from a craft that is awake, and from one that sleeps. */
const DOSE = { awake: 0.6, sleep: 0.08 } as const;
const LOOKS = { weak: [0.1, 0.45], strong: [0.5, 0.95] } as const;
/** km/s that it costs to find the way again after a sleep, without and with the strongest storm. */
const ASLEEP = [0.13, 0.16] as const;
/** Share of the tank to get back onto the line after a sleep in a storm of that strength. */
const asleepCosts = (strength: number): number => (ASLEEP[0] + ASLEEP[1] * strength) / TANK;
/** Below this nobody hears from it again. */
const GONE = 0.05;

const isShort = (kind: MarsKind) => (kind === 'asteroid' ? 'asteroid' : 'mars');
/** Days on the way, without the wide loop before the swing. */
export const tripOf = (kind: MarsKind): number =>
  kind === 'asteroid' ? ASTEROID_DAYS : MARS_WINDOWS.trip;
/** Days after the swing or the start on which the second call comes. */
export const callAfter = (kind: MarsKind): number => CALLS[isShort(kind)];
export const homeAfter = HOME_DAYS;

/** `taught`: the team has steered to an asteroid, and aims better. Always the same number of dice. */
export function planVoyage(
  dice: Dice,
  kind: MarsKind,
  late: number,
  trouble: 'storm' | 'course',
  taught = false,
): VoyagePlan {
  const [bad, side, far] = [dice(), dice(), dice()];
  const [strong, honest, within] = [dice() < 0.5, dice() < HONEST, dice()];
  const [km, seen, drifts] = [dice(), dice(), dice()];
  // Whoever has flown to an asteroid is seldom unsure.
  const size = bad < (taught ? 0.25 : 0.5) ? 60 + 140 * far : 45 * far;
  const [low, high] = LOOKS[strong === honest ? 'strong' : 'weak'];
  return {
    kind,
    late,
    trouble,
    off: Math.round(side < 0.5 ? -size : size),
    storm: { strength: low + (high - low) * within, looks: strong ? 'strong' : 'weak' },
    miss: {
      km: Math.round((600_000 + 600_000 * km) * (kind === 'asteroid' ? 0.45 : 1)),
      seen: 0.7 + 0.25 * seen,
      drifts: drifts < 0.45,
    },
  };
}

const known = new Map<number, number>();
/** km/s that are needed behind the Earth, so many days after the best one. Kept, for it is a search. */
function needed(late: number): number {
  let found = known.get(late);
  if (found === undefined) known.set(late, (found = speedOut(late, MARS_WINDOWS.trip)));
  return found;
}
/** The swing past the Earth, for the question and for the film. */
export const swingOf = (late: number, height: number): Swing => swingPast(height, needed(late));
const burnOver = (late: number, height: number): number =>
  Math.max(0, swingOf(late, height).burn - swingOf(0, HEIGHTS.low).burn) / TANK;
/** Share of the tank that it costs to leave so many days after the best one. */
export const lateCosts = (late: number): number => burnOver(Math.max(0, late), HEIGHTS.low);
/** km over the ground at which it really went past. */
export const passedAt = ({ off }: VoyagePlan, choice: string): number =>
  Math.max(40, HEIGHTS[(choice in HEIGHTS ? choice : 'middle') as SwingHeight] + off);

/** The sign about a leak is wrong now and then. It follows from the plan, so that it stays the same. */
const leakSeen = ({ miss }: VoyagePlan): boolean =>
  Math.round(miss.km) % 100 < HONEST * 100 ? miss.drifts : !miss.drifts;

function questionOf(plan: VoyagePlan, ask: VoyageAsk): VoyageQuestion {
  const where = isShort(plan.kind);
  switch (ask) {
    case 'swing': {
      const sign = Math.abs(plan.off) > 50 ? 'unsure' : 'sure';
      const options = Object.entries(HEIGHTS).map(([key, height]) => ({
        key,
        height,
        fuel: burnOver(plan.late, height),
        gives: swingOf(plan.late, height).gives,
      }));
      return { ask, options, crew: sign === 'sure' ? 'low' : 'middle', sign };
    }
    case 'storm': {
      const { looks } = plan.storm;
      const [low, high] = LOOKS[looks];
      const part = DOSE.sleep / DOSE.awake;
      return {
        ask,
        options: [
          {
            key: 'sleep',
            fuel: asleepCosts(LOOKS.strong[1]),
            // The sign may be wrong, so it says nothing about the way back to the line.
            fuelLow: asleepCosts(LOOKS.weak[0]),
            fuelHigh: asleepCosts(LOOKS.strong[1]),
            dose: [low * part, high * part],
          },
          { key: 'awake', fuel: 0, dose: [low, high], pays: STORM_PAYS[looks] },
        ],
        crew: looks === 'strong' ? 'sleep' : 'awake',
        sign: looks,
      };
    }
    case 'course': {
      const sign = leakSeen(plan) ? 'drifts' : 'steady';
      const { km } = plan.miss;
      return {
        ask,
        options: [
          { key: 'now', fuel: mends(km, tripOf(plan.kind) - callAfter(plan.kind)) / TANK },
          { key: 'wait', fuel: mends(km, LATE_FIX[where]) / TANK },
        ],
        crew: sign === 'drifts' ? 'wait' : 'now',
        sign,
      };
    }
  }
}

/** How the craft is after the answers so far, and what it asks next. */
export function flyVoyage(plan: VoyagePlan, choices: readonly string[]): VoyageState {
  let [fuel, health, dose, earns] = [1, 1, 0, 0];
  const asks: VoyageAsk[] = plan.kind === 'asteroid' ? [plan.trouble] : ['swing', plan.trouble];
  // The last drop still counts: whoever can pay what was said gets there.
  const lost = () => fuel < -1e-9 || health < GONE;
  for (const [i, ask] of asks.entries()) {
    const question = questionOf(plan, ask);
    const given = choices[i];
    if (given === undefined) return { fuel, health, dose, earns, lost: false, next: question };
    // A word that nobody has offered counts as what the crew would do.
    const said = question.options.find(({ key }) => key === given)?.key ?? question.crew;
    const option = question.options.find(({ key }) => key === said);
    // Only a sleep costs less than was said. What it is follows from the storm.
    if (ask !== 'storm') fuel -= option?.fuel ?? 0;
    if (ask === 'swing') {
      const height = passedAt(plan, said);
      fuel -=
        swingError(HEIGHTS[said as SwingHeight], plan.off, needed(Math.max(0, plan.late))) / TANK;
      health -= AIR.find(({ below }) => height < below)?.takes ?? 0;
    } else if (ask === 'storm') {
      const { strength } = plan.storm;
      health -= strength * DOSE[said as 'awake' | 'sleep'];
      dose = strength * (said === 'awake' ? 1 : DOSE.sleep / DOSE.awake);
      if (said === 'sleep') fuel -= asleepCosts(strength);
    } else if (said === 'now') {
      // What was measured badly, and what has leaked since, has to be mended at the end.
      const { km, seen, drifts } = plan.miss;
      const left = 1 - seen + (drifts ? 0.7 : 0);
      fuel -= mends(km * left, LATE_FIX[isShort(plan.kind)]) / TANK;
    }
    if (lost())
      return { fuel: 0, health: Math.max(0, health), dose, earns, lost: true, next: null };
    earns += option?.pays ?? 0;
  }
  return { fuel: Math.max(0, fuel), health, dose, earns, lost: false, next: null };
}

/** Days since the first best day: the map counts from there. */
const since = ({ first }: Pick<Mars, 'first'>, day: number) => day - first;
/** Where the Earth and Mars stand on a day of the game, in AU from the Sun. */
export const positionsOn = (
  mars: Pick<Mars, 'first'>,
  day: number,
): { readonly earth: Point; readonly mars: Point } => ({
  earth: earthOn(since(mars, day)),
  mars: marsOn(since(mars, day)),
});
/** AU from the Earth to the furthest point of the wide loop, on which somebody waits for the best day. */
const LOOP = 0.013;
/** Days for once round it. */
const ROUND = 60;
/** Where a craft is on a day of the game, in AU from the Sun. */
export function craftOn(mars: Pick<Mars, 'first'>, voyage: Voyage, day: number): Point {
  const { kind, left, swings, arrives } = voyage;
  if (kind === 'asteroid')
    return day <= left
      ? earthOn(since(mars, day))
      : wayToAsteroid(since(mars, left), since(mars, day));
  if (day >= swings) return wayToMars(since(mars, swings), since(mars, arrives), since(mars, day));
  // It ends its loop beside the Earth on the day of the swing.
  const [x, y] = earthOn(since(mars, day));
  const angle = ((swings - day) / ROUND) * 2 * Math.PI;
  const out = LOOP * Math.min(1, (day - left) / 6) * Math.abs(Math.sin(angle / 2));
  return [
    x + out * (x * Math.cos(angle) - y * Math.sin(angle)),
    y + out * (y * Math.cos(angle) + x * Math.sin(angle)),
  ];
}
/** The whole way of a craft as points in AU, for the map: from the Earth to Mars, or out and home again. */
export function voyagePath(mars: Pick<Mars, 'first'>, voyage: Voyage, points = 72): Point[] {
  const { kind, left, swings, arrives } = voyage;
  const [from, to] = kind === 'asteroid' ? [left, left + HOME_DAYS] : [swings, arrives];
  return Array.from({ length: points + 1 }, (_, i) =>
    craftOn(mars, voyage, from + ((to - from) * i) / points),
  );
}
/** Where the asteroid waits: the point where the two ways meet. */
export const asteroidAt = (mars: Pick<Mars, 'first'>, voyage: Voyage): Point =>
  craftOn(mars, voyage, voyage.arrives);
