import { dice, hills, smooth, throwDice } from '../../moon/heights.ts';

/**
 * A heap of loose stones, half a kilometre wide, that turns once in four hours. It has thrown its
 * own stones towards its waist, so it looks like a spinning top. The craft comes down at (0, 0, 0),
 * and up is +y there. Lengths in m. No graphics here.
 */
export type Place = 'pond' | 'ridge';
/** From the middle to the place of the touch. */
export const DEEP = 246;
/** The axis that it turns around, as it lies at that place. */
const AXIS = [0.52, 0.79, 0.325] as const;

type Way = readonly [x: number, y: number, z: number];

/** The large shape without its small bumps, m from the middle. */
function topAt([x, y, z]: Way): number {
  const high = Math.abs(x * AXIS[0] + y * AXIS[1] + z * AXIS[2]);
  // A sharp waist, and slopes that run straight up to the poles.
  const waist = 276 - 44 * high ** 0.75 + 7 * Math.exp(-((high / 0.13) ** 2));
  const lumps =
    6 * Math.sin(3.1 * x + 1.7 * z + 0.4) * Math.cos(2.3 * y + 0.8) +
    3.6 * Math.sin(6.3 * y - 4.1 * x + 2) * Math.sin(5.2 * z + 1.1) +
    1.5 * Math.sin(12 * x + 9 * z) * Math.cos(11 * y - 3);
  return waist + lumps;
}
/** So that the place of the touch lies at height 0. */
const LEVEL = DEEP - topAt([0, 1, 0]);

/** Bumps on top of it. Near the place of the touch they are as fine as gravel. */
function bumps(x: number, y: number, z: number, place: Place, near: number): number {
  const [u, v] = [x + y * 0.71, z - y * 0.43];
  const far = smooth(3, 30, near);
  let sum = (2.6 * hills(u / 34, v / 34, 5) + 1.1 * hills(u / 11, v / 11, 6)) * far;
  if (near < 90) sum += 0.26 * hills(x / 2.7, z / 2.7, 7) * smooth(1.5, 12, near);
  if (near < 24) sum += 0.05 * hills(x / 0.5, z / 0.5, 8) * smooth(0.5, 3, near);
  if (place === 'pond')
    // A shallow bowl that fine dust has filled.
    return sum * smooth(5, 15, near) + 0.7 * smooth(6, 17, near);
  // Higher ground that falls away to both sides.
  const across = Math.abs(x * 0.42 + z * 0.91);
  return sum - 1.9 * smooth(2, 15, across) * (1 - smooth(30, 70, near));
}

/** A point of the surface: `turn` around the place of the touch, and how far from it, rad. */
export function surfaceAt(turn: number, off: number, place: Place): [number, number, number] {
  const s = Math.sin(off);
  const way: Way = [s * Math.cos(turn), Math.cos(off), s * Math.sin(turn)];
  const near = off * DEEP;
  const smoothed = smooth(0, 60, near);
  const base = topAt(way) + LEVEL;
  // The large shape begins level, so that the arm comes down straight on it.
  const r = DEEP / Math.max(0.5, way[1]) + (base - DEEP / Math.max(0.5, way[1])) * smoothed;
  const [x, y, z] = [way[0] * r, way[1] * r, way[2] * r];
  const up = bumps(x, y - DEEP, z, place, near);
  return [x + way[0] * up, y + way[1] * up - DEEP, z + way[2] * up];
}

export interface Stone {
  readonly at: readonly [number, number, number];
  /** Half its size, and three numbers of its own from 0 to 1. */
  readonly r: number;
  readonly own: readonly [number, number, number];
}

/**
 * Stones between two distances from the touch, rad: many small and few large ones. A free ring
 * around the touch stays without anything that could hold the arm up.
 */
export function stones(
  count: number,
  [from, to]: readonly [number, number],
  [small, large]: readonly [number, number],
  place: Place,
  seed: number,
  /** 1 spreads them evenly over a ball, more puts more of them near the touch. */
  crowds = 1,
): Stone[] {
  const list: Stone[] = [];
  const [a, b] = [1 - Math.cos(from), 1 - Math.cos(to)];
  for (let i = 0; list.length < count && i < count * 3; i++) {
    throwDice(i, seed, 71);
    const [turns = 0, out = 0, size = 0, own = 0] = dice;
    const off = Math.acos(1 - (a + (b - a) * out ** crowds));
    // A power law, as on every heap of broken rock.
    const r = Math.min(large, small / (1 - size * (1 - (small / large) ** 2.1)) ** (1 / 2.1));
    if (off * DEEP < r * 1.3 + 0.75) continue;
    // In the pond only a few lie on the dust.
    if (place === 'pond' && off * DEEP < 8 && (r > 0.16 || own > 0.45)) continue;
    const [x, y, z] = surfaceAt(turns * Math.PI * 2, off, place);
    throwDice(i, seed, 72);
    list.push({ at: [x, y, z], r, own: [dice[0] ?? 0, dice[1] ?? 0, dice[2] ?? 0] });
  }
  return list;
}

/** The height of the ground under a point near the touch, m. */
export function floorAt(x: number, z: number, place: Place): number {
  return surfaceAt(Math.atan2(z, x), Math.atan2(Math.hypot(x, z), DEEP), place)[1];
}
