import { EARTH } from '../../../data/bodies.ts';
import { MARS_WINDOWS } from '../../../data/company/mars.ts';
import { type VoyagePlan, passedAt, swingOf } from '../../../game/company/mars/voyage.ts';
import { coast } from '../../../sim/kepler.ts';
import { MARS_GRAVITY, MARS_RADIUS } from '../../../sim/mars/entry.ts';
import { marsOn, wayToMars } from '../../../sim/mars/voyage.ts';
import type { Vectors } from '../../../sim/state.ts';

/**
 * Past a planet or into an orbit around it: the exact way of a craft that comes from far away.
 * Lengths in km, times in s from the lowest point, which lies straight up. It flies towards +x
 * there, and that is where its engine burns.
 */
export interface Pass {
  readonly mu: number;
  /** Radius of the planet, and the lowest point over its middle. */
  readonly radius: number;
  readonly low: number;
  /** km/s at the lowest point, before and after the engine. */
  readonly before: number;
  readonly after: number;
  /** s that the engine burns. */
  readonly burns: number;
}

/** While it burns, the speed changes bit by bit. The place hardly differs from the free way. */
export function passAt({ mu, low, before, after, burns }: Pass, t: number): Vectors {
  const done = Math.min(1, Math.max(0, t / burns + 0.5));
  return coast(mu, { x: 0, y: low, vx: before + (after - before) * done, vy: 0 }, t);
}
export const burnsAt = ({ burns }: Pass, t: number): boolean => Math.abs(t) < burns / 2;
/** Radians by which the way out leans away from +x, when the planet is far behind. */
export function leavesTo({ mu, low, after }: Pass): number {
  return -Math.asin(1 / ((low * after ** 2) / mu - 1));
}

export interface SwingPass extends Pass {
  /** km over the ground, and km/s that the engine and the Earth gave. */
  readonly height: number;
  readonly burn: number;
  readonly gives: number;
  /** km/s with which it comes and with which it leaves, far from the Earth. */
  readonly comes: number;
  readonly leaves: number;
}
/** The swing past the Earth as this craft has flown it, with its error. */
export function swingPass(plan: VoyagePlan, choice: string): SwingPass {
  const height = passedAt(plan, choice);
  const { fastest, burn, gives } = swingOf(plan.late, height);
  const { mu, radius } = EARTH;
  const low = radius + height;
  const comes = Math.sqrt(Math.max(0, fastest ** 2 - (2 * mu) / low));
  const leaves = comes + burn + gives;
  const at = { mu, radius, low, before: fastest, after: fastest + burn, burns: 260 };
  return { ...at, height, burn, gives, comes, leaves };
}

const AU = 149_597_871;
const DAY = 86_400;
const MU = (MARS_GRAVITY * MARS_RADIUS ** 2) / 1e9;
/** km over Mars where the orbiter brakes, and the highest point of the orbit that is left. */
const [BRAKES, HIGHEST] = [380, 34_000];

/** km/s with which it comes to Mars, from the way that it has flown. */
function arrivesWith({ late }: VoyagePlan): number {
  const [there, step] = [late + MARS_WINDOWS.trip, 0.5];
  const [a, b] = [wayToMars(late, there, there - step), wayToMars(late, there, there)];
  const [c, d] = [marsOn(there - step), marsOn(there)];
  const [x, y] = [b[0] - a[0] - d[0] + c[0], b[1] - a[1] - d[1] + c[1]];
  return (Math.hypot(x, y) * AU) / (step * DAY);
}
/** Into the first orbit around Mars. */
export function capturePass(plan: VoyagePlan): Pass {
  const radius = MARS_RADIUS / 1000;
  const low = radius + BRAKES;
  const high = radius + HIGHEST;
  return {
    mu: MU,
    radius,
    low,
    before: Math.sqrt(arrivesWith(plan) ** 2 + (2 * MU) / low),
    after: Math.sqrt((2 * MU * high) / (low * (low + high))),
    burns: 1800,
  };
}
