import { EARTH } from '../data/bodies.ts';
import { type BurnError, type BurnNode, burnDuration } from '../sim/burn.ts';
import { type FlightSetup, type Trajectory, simulate } from '../sim/flight.ts';
import { conic, timeToApoapsis, timeToPeriapsis } from '../sim/kepler.ts';

export type Apsis = 'highest' | 'lowest';

/** A burn as the player thinks of it. */
export interface PlannedBurn {
  /** The middle of the burn, s. */
  readonly time: number;
  /** m/s. Forwards is positive, backwards negative. */
  readonly push: number;
  /** The burn stays at this point of the orbit, even when an earlier burn moves that point. */
  readonly at: Apsis | null;
}

/** An orbit with less than this between its ends has no real highest and lowest point, km. */
const ROUND = 4;
/** A burn is not moved closer than this to the one before, s. */
const GAP = 20;

export type Errors = (node: number) => BurnError;

export function toNode({ time, push }: PlannedBurn): BurnNode {
  return { time, deltaV: Math.abs(push), angle: push < 0 ? 180 : 0 };
}

/** The orbit after the first burns of a plan, and when it starts. */
export function orbitAfter(
  setup: FlightSetup,
  nodes: readonly BurnNode[],
  errors?: Errors,
): Trajectory {
  return simulate(setup, nodes, errors ? { errors } : {});
}

/** When a craft on the last orbit of a path next passes its highest or lowest point after `from`. */
export function passage(path: Trajectory, at: Apsis, from: number): number | null {
  const last = path.segments.at(-1);
  if (!last || last.kind !== 'coast' || path.over || last.from.body !== 'earth') return null;
  const orbit = conic(EARTH.mu, last.from);
  if (orbit.apoapsis - orbit.periapsis < ROUND || orbit.period === Infinity) return null;
  let time =
    last.from.t +
    (at === 'highest' ? timeToApoapsis(orbit) : timeToPeriapsis(orbit)) -
    orbit.period;
  while (time < from) time += orbit.period;
  return time;
}

/**
 * Brings the burns of a plan to the points of the orbit they belong to. Burns that have
 * already started, and those with a fixed time, stay where they are.
 */
export function settle(
  setup: FlightSetup,
  burns: readonly PlannedBurn[],
  options: { errors?: Errors; started?: number; now?: number } = {},
): readonly PlannedBurn[] {
  const { errors, started = 0, now = 0 } = options;
  const settled: PlannedBurn[] = [];
  for (const [index, burn] of burns.entries()) {
    if (!burn.at || index < started) {
      settled.push(burn);
      continue;
    }
    const path = orbitAfter(setup, settled.map(toNode), errors);
    const free = path.segments.at(-1)?.from.t ?? 0;
    const half = burnDuration(setup.craft, path.propellantLeft, Math.abs(burn.push)) / 2;
    const time = passage(path, burn.at, Math.max(free, now) + half + GAP);
    settled.push(time === null ? burn : { ...burn, time });
  }
  return settled;
}

/** Where a new burn is most useful: half an orbit after the last one, on the other side. */
export function nextBurn(
  setup: FlightSetup,
  burns: readonly PlannedBurn[],
  options: { errors?: Errors; now?: number } = {},
): PlannedBurn {
  const path = orbitAfter(setup, burns.map(toNode), options.errors);
  const last = path.segments.at(-1);
  const start = Math.max(last?.from.t ?? 0, options.now ?? 0);
  const high = passage(path, 'highest', start + GAP);
  const low = passage(path, 'lowest', start + GAP);
  if (high !== null && low !== null) {
    // After a burn the craft is at one of the two points, so the other one comes first.
    const at: Apsis = high < low ? 'highest' : 'lowest';
    return { time: Math.min(high, low), push: 0, at };
  }
  const period = last ? conic(EARTH.mu, last.from).period : 5400;
  return { time: start + Math.min(period, 86400) / 8, push: 0, at: null };
}

/** The same plan with one burn at another time. Later burns with a fixed time move along. */
export function moveBurn(
  burns: readonly PlannedBurn[],
  index: number,
  time: number,
  at: Apsis | null,
): readonly PlannedBurn[] {
  const shift = time - (burns[index]?.time ?? time);
  return burns.map((burn, i) => {
    if (i === index) return { ...burn, time, at };
    return i > index && !burn.at ? { ...burn, time: burn.time + shift } : burn;
  });
}
