import { coast, earthOn, MARS_AWAY, marsOn, type Point, speedFor, YEAR } from '../mars/voyage.ts';

/**
 * The way to Jupiter on the same flat round orbits as the way to Mars: past Mars, past the Earth,
 * and out. Found by a search over all days, so that both planets bend the way for free: the craft
 * comes to each of them as fast as it leaves. Day 0 is a best day to leave for Mars.
 */

const TURN = 2 * Math.PI;
const AU = 149_597_871;
/** km³/s² of the Sun, Mars, the Earth and Jupiter, and km from their middle to the ground or the clouds. */
const SUN = 1.327_124e11;
export const PULL = { mars: 42_828, earth: 398_600, jupiter: 126_686_500 } as const;
export const RADIUS = { mars: 3390, earth: 6378, jupiter: 71_492 } as const;

const JUPITER_YEAR = 4332.6;
/** AU from the Sun. */
export const JUPITER_AWAY = (JUPITER_YEAR / YEAR) ** (2 / 3);
/** How far Jupiter is ahead of the Earth on day 0, radians. */
const AHEAD = (70 * Math.PI) / 180;
export const jupiterOn = (day: number): Point => {
  const angle = AHEAD + (TURN * day) / JUPITER_YEAR;
  return [JUPITER_AWAY * Math.cos(angle), JUPITER_AWAY * Math.sin(angle)];
};

/** Days after the best day for Mars on which the ship is at each place. */
export const WAY = { leaves: 7, mars: 125, earth: 777, jupiter: 1722 } as const;

type Leg = readonly [from: number, to: number, start: Point, end: Point];
const LEGS: readonly Leg[] = [
  [WAY.leaves, WAY.mars, earthOn(WAY.leaves), marsOn(WAY.mars)],
  [WAY.mars, WAY.earth, marsOn(WAY.mars), earthOn(WAY.earth)],
  [WAY.earth, WAY.jupiter, earthOn(WAY.earth), jupiterOn(WAY.jupiter)],
];
const speeds = new Map<Leg, Point>();
const speedOf = (leg: Leg): Point => {
  const [from, to, start, end] = leg;
  let speed = speeds.get(leg);
  if (!speed) speeds.set(leg, (speed = speedFor(start, end, to - from)));
  return speed;
};
/** Where the ship is, in AU from the Sun. Beside the Earth before it leaves, beside Jupiter afterwards. */
export function shipOn(day: number): Point {
  if (day <= WAY.leaves) return earthOn(day);
  if (day >= WAY.jupiter) return jupiterOn(day);
  const leg = LEGS.find(([, to]) => day <= to);
  if (!leg) return jupiterOn(day);
  return coast(leg[2], speedOf(leg), day - leg[0]);
}

/** km/s of a planet so many AU from the Sun. */
const roundSpeed = ([x, y]: Point): Point => {
  const away = Math.hypot(x, y);
  const speed = Math.sqrt(SUN / (away * AU));
  return [(-y / away) * speed, (x / away) * speed];
};
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
/** km/s at the end of a leg: the same way seen in a mirror, flown backwards. */
const endSpeed = ([from, to, start, end]: Leg): Point => {
  const [x, y] = speedFor([end[0], -end[1]], [start[0], -start[1]], to - from);
  return [-x, y];
};
export interface Pass {
  /** km/s against the planet, far away from it, before and after. */
  readonly comes: number;
  readonly leaves: number;
  /** Radians by which the way is bent, and km over the ground at which the planet does that. */
  readonly turn: number;
  readonly height: number;
}
const passes = new Map<string, Pass>();
/** How the ship goes past Mars or the Earth, if it stays on its line. */
export function passOf(place: 'mars' | 'earth'): Pass {
  const known = passes.get(place);
  if (known) return known;
  const [before, after] = place === 'mars' ? [LEGS[0], LEGS[1]] : [LEGS[1], LEGS[2]];
  if (!before || !after) throw new Error('A way without legs.');
  const planet = roundSpeed(after[2]);
  const [a, b] = [minus(endSpeed(before), planet), minus(speedOf(after), planet)];
  const turn = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]));
  const [comes, leaves] = [Math.hypot(...a), Math.hypot(...b)];
  const height = heightFor(place, turn, (comes + leaves) / 2);
  const pass = { comes, leaves, turn, height };
  passes.set(place, pass);
  return pass;
}
const heightFor = (place: 'mars' | 'earth', turn: number, fast: number): number =>
  (PULL[place] / fast ** 2) * (1 / Math.sin(turn / 2) - 1) - RADIUS[place];
const turnAt = (place: 'mars' | 'earth', height: number, fast: number): number =>
  2 * Math.asin(1 / (1 + ((RADIUS[place] + height) * fast ** 2) / PULL[place]));
/** km/s that it takes to get back on the line after a pass at another height. */
export function passError(place: 'mars' | 'earth', height: number): number {
  const { comes, leaves, height: right } = passOf(place);
  const fast = (comes + leaves) / 2;
  return Math.abs(turnAt(place, height, fast) - turnAt(place, right, fast)) * fast;
}
/** km/s² of the start: what the rocket has to give beyond leaving the Earth, as km²/s². */
export function startEnergy(): number {
  const [leg] = LEGS;
  if (!leg) return 0;
  return Math.hypot(...minus(speedOf(leg), roundSpeed(leg[2]))) ** 2;
}
/** km/s with which the ship falls towards Jupiter, far away from it. */
export function arrivalSpeed(): number {
  const leg = LEGS[2];
  return leg ? Math.hypot(...minus(endSpeed(leg), roundSpeed(leg[3]))) : 0;
}
/** Radii of Jupiter to the far end of the first wide loop round it. */
const LOOP = 200;
/** km/s that the engine has to take away so many radii from Jupiter, so that it stays there. */
export function brakeAt(radii: number): number {
  const near = radii * RADIUS.jupiter;
  const falls = Math.sqrt(arrivalSpeed() ** 2 + (2 * PULL.jupiter) / near);
  const long = ((radii + LOOP) / 2) * RADIUS.jupiter;
  return falls - Math.sqrt(PULL.jupiter * (2 / near - 1 / long));
}
/** Minutes that a radio call needs to Jupiter on a day. */
export function radioMinutes(day: number): number {
  const [x, y] = minus(shipOn(day), earthOn(day));
  return (Math.hypot(x, y) * AU) / 299_792.458 / 60;
}
export { earthOn, MARS_AWAY, marsOn, type Point };
