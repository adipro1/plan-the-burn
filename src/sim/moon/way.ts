import { MOON, MOON_DISTANCE } from '../../data/bodies.ts';
import type { BurnNode, Craft } from '../burn.ts';
import { circularOrbit, circularSpeed, orbitShape } from '../elements.ts';
import { type FlightSetup, type Trajectory, simulate, stateAt } from '../flight.ts';
import { toEarthFrame } from '../frames.ts';

/**
 * The way to the Moon, with the same flight calculation as everywhere: one push out of the orbit
 * round the Earth, about four days without an engine, and one push behind the Moon that catches the
 * craft in an orbit round it. Units as in `flight.ts`: km, kg, s, and m/s for pushes.
 */
export interface MoonWay {
  /** Push out of the orbit round the Earth, m/s. */
  readonly leaving: number;
  /** Push into the orbit round the Moon, m/s. */
  readonly arriving: number;
  /** Days from the first push until the craft circles the Moon. */
  readonly days: number;
  /** The orbit round the Moon, km. */
  readonly lowest: number;
  readonly highest: number;
  /** km/s at the closest point, before the engine brakes. */
  readonly fastest: number;
  readonly path: Trajectory;
  readonly setup: FlightSetup;
}

/** Height of the orbit that it leaves and of the one that it reaches, km. */
export const LEAVES = 200;
export const ARRIVES = 100;

/** An engine without weight limits: only the paths count here. What they weigh is in `massAfter`. */
const TUG: Craft = { dryMass: 1000, propellant: 9000, thrust: 60000, isp: 340 };
const START = 1500;
const PUSH = 3150;
/** The Moon stands between these two when it starts, rad. The nearer to the second, the lower it passes. */
const AHEAD = [3.94, 4.01] as const;

/** One flight past the Moon without braking. `phase` is where the Moon stands at the start, rad. */
function pass(phase: number, push: number, nodes: readonly BurnNode[] = []): Trajectory {
  const setup = { start: circularOrbit('earth', LEAVES), craft: TUG, moonPhase0: phase };
  return simulate(setup, [{ time: START, deltaV: push, angle: 0 }, ...nodes], {
    until: START + 9 * 86400,
  });
}

/** Where it is closest to the Moon: time and state, or null if it never gets there. */
function closest(path: Trajectory): { t: number; height: number; speed: number } | null {
  const entry = path.events.find(({ kind }) => kind === 'moon-entry');
  if (!entry) return null;
  const { state } = stateAt(path, entry.t + 1);
  if (state.body !== 'moon') return null;
  const height = orbitShape(state).lowest;
  // A hit is a low point as well: its height is below the ground.
  const energy = (state.vx ** 2 + state.vy ** 2) / 2 - MOON.mu / Math.hypot(state.x, state.y);
  const speed = Math.sqrt(2 * (energy + MOON.mu / Math.max(1, MOON.radius + height)));
  const [low, high] = [entry.t, entry.t + 3 * 86400];
  // The craft comes closer until this moment, so halving finds it.
  let [from, to] = [low, high];
  const falls = (t: number) => {
    const { state: s } = stateAt(path, t);
    return s.body === 'moon' && s.x * s.vx + s.y * s.vy < 0;
  };
  for (let i = 0; i < 50; i++) {
    const middle = (from + to) / 2;
    if (falls(middle)) from = middle;
    else to = middle;
  }
  return { t: from, height, speed };
}

let known: MoonWay | null = null;

/** The best simple way. It is worked out once and is the same for everybody. */
export function moonWay(): MoonWay {
  if (known) return known;
  // The Moon has to be so far ahead that both meet. Its place also decides how close the craft
  // passes in front of it and behind it: halving finds the height.
  const heightAt = (angle: number) => closest(pass(angle, PUSH))?.height ?? Infinity;
  let [high, low]: [number, number] = [...AHEAD];
  for (let i = 0; i < 34; i++) {
    const middle = (high + low) / 2;
    if (heightAt(middle) > ARRIVES) high = middle;
    else low = middle;
  }
  const phase = high;
  const free = pass(phase, PUSH);
  const near = closest(free);
  if (!near) throw new Error('No way to the Moon.');
  // Exactly against the flight, in the middle of the closest point.
  const round = circularSpeed('moon', ARRIVES);
  const brake = (near.speed - round) * 1000;
  const setup = { start: circularOrbit('earth', LEAVES), craft: TUG, moonPhase0: phase };
  const path = simulate(
    setup,
    [
      { time: START, deltaV: PUSH, angle: 0 },
      { time: near.t, deltaV: brake, angle: 180 },
    ],
    { until: near.t + 7200 },
  );
  const { lowest, highest } = orbitShape(path.end);
  known = {
    leaving: PUSH,
    arriving: brake,
    days: (near.t - START) / 86400,
    lowest,
    highest,
    fastest: near.speed,
    path,
    setup,
  };
  return known;
}

/** Distances at a share of the way, 0 to 1, km from the centres. For the picture. */
export function wayAt(share: number): { readonly fromEarth: number; readonly fromMoon: number } {
  const { path, setup, days } = moonWay();
  const { state } = stateAt(path, START + share * days * 86400);
  const { x, y } = toEarthFrame(state, setup.moonPhase0);
  const fromEarth = Math.hypot(x, y);
  if (state.body === 'moon') return { fromEarth, fromMoon: Math.hypot(state.x, state.y) };
  // The Moon at the same moment, in the same frame.
  const angle = setup.moonPhase0 + (2 * Math.PI * state.t) / (27.321661 * 86400);
  return {
    fromEarth,
    fromMoon: Math.hypot(x - MOON_DISTANCE * Math.cos(angle), y - MOON_DISTANCE * Math.sin(angle)),
  };
}

/** What is left of a mass after a push, kg. The rocket equation, with a stage that drops off. */
export function massAfter(mass: number, push: number, isp: number, drops = 0): number {
  return mass * Math.exp(-push / (isp * 9.80665)) - drops;
}
