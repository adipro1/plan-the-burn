/**
 * The way to Mars on flat round orbits: where the planets stand on a day, the path between two of
 * them that takes a given time, and the swing past the Earth. Distances in AU on the map, in km
 * beside the Earth. Day 0 is a best day to leave, whatever the calendar of the game says.
 */
export type Point = readonly [x: number, y: number];

const AU = 149_597_871;
const DAY = 86_400;
/** km³/s² of the Sun and of the Earth, and km from the middle of the Earth to its ground. */
const SUN = 1.327_124e11;
const EARTH = 398_600;
const GROUND = 6378;
const TURN = 2 * Math.PI;

/** Days round the Sun. Mars gets the year with which the best day comes back every 780 days. */
export const YEAR = 365.25;
export const RHYTHM = 780;
const MARS_YEAR = 1 / (1 / YEAR - 1 / RHYTHM);
/** AU from the Sun. */
export const MARS_AWAY = (MARS_YEAR / YEAR) ** (2 / 3);
/** How far Mars is ahead of the Earth on a best day, radians. A trip of 210 days is easiest then. */
const AHEAD = 0.765;

const on = (away: number, angle: number): Point => [away * Math.cos(angle), away * Math.sin(angle)];
export const earthOn = (day: number): Point => on(1, (TURN * day) / YEAR);
export const marsOn = (day: number): Point => on(MARS_AWAY, AHEAD + (TURN * day) / MARS_YEAR);

/** km/s of something on a round orbit so far from the Sun. */
const speedAt = (day: number): Point => {
  const [x, y] = earthOn(day);
  const speed = Math.sqrt(SUN / AU);
  return [-y * speed, x * speed];
};

/** The two series that make one formula out of ellipses and hyperbolas. */
const evens = (z: number) =>
  z > 1e-6
    ? (1 - Math.cos(Math.sqrt(z))) / z
    : z < -1e-6
      ? (Math.cosh(Math.sqrt(-z)) - 1) / -z
      : 1 / 2 - z / 24;
const odds = (z: number) =>
  z > 1e-6
    ? (Math.sqrt(z) - Math.sin(Math.sqrt(z))) / z ** 1.5
    : z < -1e-6
      ? (Math.sinh(Math.sqrt(-z)) - Math.sqrt(-z)) / (-z) ** 1.5
      : 1 / 6 - z / 120;

/** Halves a range until the middle is where `low` changes. */
function halve(from: number, to: number, low: (x: number) => boolean): number {
  let [a, b] = [from, to];
  for (let i = 0; i < 70; i++) {
    const middle = (a + b) / 2;
    if (low(middle)) a = middle;
    else b = middle;
  }
  return (a + b) / 2;
}

/** km/s with which one leaves a place to be at another one after so many days. Less than one turn. */
export function speedFor(from: Point, to: Point, days: number): Point {
  const a = from.map((one) => one * AU) as [number, number];
  const b = to.map((one) => one * AU) as [number, number];
  const [near, far] = [Math.hypot(...a), Math.hypot(...b)];
  const angle = (Math.atan2(b[1], b[0]) - Math.atan2(a[1], a[0]) + 2 * TURN) % TURN;
  const wide = Math.sin(angle) * Math.sqrt((near * far) / (1 - Math.cos(angle)));
  const size = (z: number) => near + far + (wide * (z * odds(z) - 1)) / Math.sqrt(evens(z));
  const lasts = (z: number) => {
    const y = size(z);
    if (y < 0) return -1;
    return ((y / evens(z)) ** 1.5 * odds(z) + wide * Math.sqrt(y)) / Math.sqrt(SUN);
  };
  const y = size(halve(-30, 39, (z) => lasts(z) < days * DAY));
  const [f, g] = [1 - y / near, wide * Math.sqrt(y / SUN)];
  return [(b[0] - f * a[0]) / g, (b[1] - f * a[1]) / g];
}

/** Where something is after so many days, if only the Sun pulls at it. */
export function coast(from: Point, speed: Point, days: number): Point {
  if (days <= 0) return from;
  const [x, y] = [from[0] * AU, from[1] * AU];
  const away = Math.hypot(x, y);
  const root = Math.sqrt(SUN);
  const out = (x * speed[0] + y * speed[1]) / root;
  const bend = 2 / away - (speed[0] ** 2 + speed[1] ** 2) / SUN;
  const time = (s: number) => {
    const z = bend * s * s;
    return (out * s * s * evens(z) + (1 - bend * away) * s ** 3 * odds(z) + away * s) / root;
  };
  const s = halve(0, (4 * root * days * DAY) / away, (one) => time(one) < days * DAY);
  const z = bend * s * s;
  const f = 1 - (s * s * evens(z)) / away;
  const g = days * DAY - (s ** 3 * odds(z)) / root;
  return [(f * x + g * speed[0]) / AU, (f * y + g * speed[1]) / AU];
}

/** The path to Mars for somebody who swings past the Earth on a day and gets there on another one. */
export const wayToMars = (leaves: number, arrives: number, day: number): Point =>
  coast(
    earthOn(leaves),
    speedFor(earthOn(leaves), marsOn(arrives), arrives - leaves),
    Math.min(day, arrives) - leaves,
  );

/** km/s that are left over when the pull of the Earth is behind it. */
export function speedOut(leaves: number, trip: number): number {
  const [x, y] = speedFor(earthOn(leaves), marsOn(leaves + trip), trip);
  const [u, v] = speedAt(leaves);
  return Math.hypot(x - u, y - v);
}

/**
 * A year out and back: an orbit that takes exactly as long as the one of the Earth, but is less
 * round. So the Earth is there again when it comes home. Where it is furthest out, it meets the
 * asteroid.
 */
const OVAL = 0.14;
/** Days until it meets the asteroid, and until it is home. */
export const ASTEROID_DAYS = Math.round(YEAR * (0.25 + OVAL / TURN));
export const HOME_DAYS = Math.round(YEAR);
export function wayToAsteroid(leaves: number, day: number): Point {
  // The same speed as the Earth, but turned outwards a little.
  const [x, y] = earthOn(leaves);
  const speed = Math.sqrt(SUN / AU);
  const along = Math.sqrt(1 - OVAL ** 2);
  const way: Point = [speed * (OVAL * x - along * y), speed * (OVAL * y + along * x)];
  return coast([x, y], way, Math.min(day - leaves, YEAR));
}

/** km/s of a craft that falls back towards the Earth from its wide loop, far out. */
const FALLS_BACK = 1;
export interface Swing {
  /** km over the ground, and km/s there before the engine fires. */
  readonly height: number;
  readonly fastest: number;
  /** km/s that the engine adds there, and that the Earth gives for free. */
  readonly burn: number;
  readonly gives: number;
  /** Radians by which the way is bent. */
  readonly turn: number;
}
/** Past the Earth at a height, so that so many km/s are left over behind it. */
export function swingPast(height: number, out: number, comes = FALLS_BACK): Swing {
  const low = GROUND + height;
  const pull = (2 * EARTH) / low;
  const [before, after] = [Math.sqrt(comes ** 2 + pull), Math.sqrt(out ** 2 + pull)];
  const burn = after - before;
  const bends = (speed: number) => Math.asin(1 / (1 + (low * speed ** 2) / EARTH));
  return {
    height,
    fastest: before,
    burn,
    gives: out - comes - burn,
    // It comes slowly and leaves fast, so both halves of the way are bent by their own measure.
    turn: bends(comes) + bends(out),
  };
}
/** km/s that it takes to mend a way that went past the Earth so many km too high or too low. */
export function swingError(height: number, off: number, out: number): number {
  const [right, wrong] = [swingPast(height, out), swingPast(Math.max(0, height + off), out)];
  return Math.abs(right.turn - wrong.turn) * out;
}
/** km/s that it takes to mend a miss of so many km in the days that are left. */
export const mends = (km: number, days: number): number => km / (days * DAY);
