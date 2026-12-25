import { Vector3 } from 'three';
import type { Damage } from '../../../../data/company/orbital.ts';
import type { SectionKey } from '../../../../game/company/orbital/spacewalk.ts';

/** The ways outside, and how the camera looks at them. All in m, as in layout.ts. */
type Point = readonly [number, number, number];
export interface Way {
  /** Where the middle of the body goes, from the hatch to the place. */
  readonly points: readonly Point[];
  /** Which way is out of the hull at each of them, and where the head points. */
  readonly outs: readonly Point[];
  readonly heads: readonly Point[];
  /** What the hands work on. */
  readonly aim: Point;
  /** From the body to the camera while somebody works. */
  readonly eye: Point;
  /** How far the camera goes round to see the face, rad. */
  readonly round: number;
}
export const HATCH: Point = [2.45, 0.05, 0.88];
export const WAYS: Readonly<Record<Damage, Way>> = {
  leak: {
    points: [
      [2.45, 0.05, 1.42],
      [3.35, 0.6, 1.62],
      [4.4, 1.02, 1.5],
      [5.42, 1.12, 1.42],
    ],
    outs: [
      [0, 0.05, 1],
      [0, 0.4, 0.9],
      [0, 0.6, 0.8],
      [0, 0.62, 0.78],
    ],
    heads: [
      [0, 1, 0],
      [0.7, 0.6, -0.3],
      [0.9, 0.3, -0.25],
      [0.25, 0.76, -0.6],
    ],
    aim: [5.45, 0.8, 1.02],
    eye: [-2.45, 1.0, 1.45],
    round: -0.38,
  },
  antenna: {
    points: [
      [2.45, 0.05, 1.42],
      [3.4, 1.0, 1.45],
      [4.5, 1.72, 0.85],
      [5.72, 2.15, 0.35],
    ],
    outs: [
      [0, 0.05, 1],
      [0, 0.55, 0.8],
      [0, 0.9, 0.42],
      [-0.85, 0.3, 0.42],
    ],
    heads: [
      [0, 1, 0],
      [0.7, 0.6, -0.3],
      [0.95, 0.2, -0.1],
      [0.18, 0.96, -0.1],
    ],
    aim: [6.4, 2.25, -0.1],
    eye: [-1.0, 0.85, 2.85],
    round: 0.5,
  },
  wing: {
    points: [
      [2.45, 0.05, 1.42],
      [1.45, 0.62, 1.65],
      [0.3, 0.72, 2.3],
      [0.1, 0.66, 3.75],
    ],
    outs: [
      [0, 0.05, 1],
      [-0.2, 0.8, 0.6],
      [0, 1, 0.1],
      [0, 1, -0.12],
    ],
    heads: [
      [0, 1, 0],
      [-0.8, 0.3, 0.4],
      [-0.1, 0, 1],
      [0, 0.2, 1],
    ],
    aim: [0.1, 0.05, 4.4],
    eye: [2.7, 1.7, -1.6],
    round: -0.75,
  },
  telescope: {
    points: [
      [2.45, 0.05, 1.42],
      [3.4, 1.15, 1.6],
      [4.3, 2.35, 1.6],
      [4.95, 3.15, 1.62],
    ],
    outs: [
      [0, 0.05, 1],
      [0, 0.5, 0.85],
      [0, 0.2, 1],
      [0, 0.05, 1],
    ],
    heads: [
      [0, 1, 0],
      [0.6, 0.75, 0],
      [0.35, 0.95, 0],
      [0.12, 1, 0],
    ],
    aim: [5.0, 3.1, 1.0],
    eye: [-2.3, 0.45, 2.2],
    round: -0.3,
  },
};

const mix = (list: readonly Point[], at: number, into: Vector3): Vector3 => {
  const last = list.length - 1;
  const i = Math.min(last - 1, Math.max(0, Math.floor(at)));
  const [a, b] = [list[i] ?? HATCH, list[i + 1] ?? HATCH];
  const t = Math.min(1, Math.max(0, at - i));
  const s = t * t * (3 - 2 * t);
  return into.set(a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s);
};
/** Body, outwards and head for a share of the way. More than 1 is further out than planned. */
export function along(way: Way, place: number, body: Vector3, out: Vector3, head: Vector3): void {
  const at = Math.min(1, place) * (way.points.length - 1);
  mix(way.points, at, body);
  mix(way.outs, at, out).normalize();
  mix(way.heads, at, head).normalize();
  if (place > 1) {
    const [x, y, z] = way.aim;
    body.lerp(SPOT.set(x, y, z).addScaledVector(out, 0.5), Math.min(0.55, (place - 1) * 1.6));
  }
}
const SPOT = new Vector3();

/** How long each part of the film is, s. Work of half an hour is shown as fast as it can be seen. */
export function secondsOf(key: SectionKey, minutes: number): number {
  switch (key) {
    case 'hatch':
      return 4.8;
    case 'out':
      return minutes < 2 ? 2.6 : 6.2;
    case 'slip':
      return 2.6;
    case 'reeled':
    case 'thrown':
    case 'caught':
    case 'further':
      return 4.5;
    case 'jerk':
      return 2.8;
    case 'missed':
      return 3.6;
    case 'fetched':
      return 7.5;
    case 'work':
      return Math.min(5.6, 2.2 + minutes * 0.18);
    case 'bolt':
    case 'cut':
      return 3.2;
    case 'loose':
      return 3.6;
    case 'stuck':
    case 'tape':
      return 5;
    case 'night':
      return 5.2;
    case 'done':
      return 4;
    case 'back':
      return minutes < 6 ? 3.8 : 5.4;
    case 'snag':
      return 4;
    default:
      return 4.5;
  }
}
