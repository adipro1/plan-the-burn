import { EARTH } from '../data/bodies.ts';
import type { RocketFlight, RocketSample } from './rocketAscent.ts';

const DAY = 86164.1;

export interface RocketState extends RocketSample {
  /** km above the ground */
  readonly altitude: number;
  /** Speed against the ground and the air, km/s. */
  readonly speed: number;
  /** Speed as an orbit counts it, km/s. */
  readonly orbitalSpeed: number;
  /** Angle travelled round the Earth from the pad, which moves along with the ground, rad. */
  readonly downrange: number;
  /** Lean of the nose from straight up in the direction of the flight, rad. */
  readonly lean: number;
}

/**
 * The state of a recorded flight at any moment. The steps are not equally long, because every
 * event ends one, so the right one has to be looked up.
 */
export function rocketAt(
  { samples }: RocketFlight,
  t: number,
  goal: { readonly latitude: number; readonly polar?: boolean },
): RocketState {
  const first = samples[0];
  if (!first) throw new Error('This flight was not recorded.');
  let low = 0;
  let high = samples.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((samples[middle]?.t ?? Infinity) <= t) low = middle;
    else high = middle;
  }
  const a = samples[low] ?? first;
  const b = samples[high] ?? a;
  const h = b.t - a.t;
  const f = h > 0 ? Math.min(1, Math.max(0, (t - a.t) / h)) : 0;
  // A curve that also fits the speeds at both ends, so that nothing jerks in slow motion.
  const g = f * f;
  const c = g * f;
  const curve = (p: number, v: number, q: number, w: number) =>
    (2 * c - 3 * g + 1) * p + (c - 2 * g + f) * h * v + (3 * g - 2 * c) * q + (c - g) * h * w;
  const line = (p: number, q: number) => p + (q - p) * f;
  const x = curve(a.x, a.vx, b.x, b.vx);
  const y = curve(a.y, a.vy, b.y, b.vy);
  const vx = line(a.vx, b.vx);
  const vy = line(a.vy, b.vy);
  const nose = line(a.nose, b.nose);
  const rate =
    goal.polar === true ? 0 : ((2 * Math.PI) / DAY) * Math.cos((goal.latitude * Math.PI) / 180);
  const up = Math.atan2(y, x);
  const now = Math.min(Math.max(t, first.t), b.t);
  const full = 2 * Math.PI;
  return {
    ...a,
    t,
    x,
    y,
    vx,
    vy,
    nose,
    mass: line(a.mass, b.mass),
    pressure: line(a.pressure, b.pressure),
    altitude: Math.hypot(x, y) - EARTH.radius,
    speed: Math.hypot(vx + y * rate, vy - x * rate),
    orbitalSpeed: Math.hypot(vx, vy),
    downrange: ((((up - rate * now + 0.1) % full) + full) % full) - 0.1,
    // The same direction counted the short way round, whatever turns it has made.
    lean: ((((nose - up + Math.PI) % full) + full) % full) - Math.PI,
  };
}
