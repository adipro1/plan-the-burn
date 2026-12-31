import type { DriveLeg, DriveState } from '../../../game/company/mars/drive.ts';

/**
 * The line that the rover drives, on the ground of the valley. The rules give it in the coordinates of
 * `heights.ts`. No browser and no graphics here.
 */
export interface Stand {
  readonly x: number;
  readonly z: number;
  /** Which way it looks, rad around the upright axis. 0 is +x. */
  readonly turn: number;
}
/** m between two known points of the way. */
const STEP = 0.5;
/**
 * Whoever came down on the plain or in the dunes was on the road for days before the first stop. The
 * rules count that way too, and this is its last piece, between the crater and the cliff.
 */
const LEAD: readonly (readonly [x: number, z: number])[] = [
  [-430, -78],
  [-290, -62],
  [-140, -48],
  [-55, -20],
];

export class Way {
  /** x, z and turn of every point. */
  readonly #points: Float32Array;
  readonly #count: number;
  /** m at which every leg begins, and at which the last one ends. */
  readonly starts: readonly number[];
  readonly long: number;

  constructor({ plan, legs }: Pick<DriveState, 'plan' | 'legs'>) {
    const corners: [number, number][] = [];
    const ends: number[] = [];
    const add = (x: number, z: number) => {
      const last = corners.at(-1);
      if (!last || Math.hypot(last[0] - x, last[1] - z) > 1) corners.push([x, z]);
    };
    if (plan.site !== 'river') for (const [x, z] of LEAD) add(x, z);
    // Where the first order finds it. Without one it still has to look somewhere.
    const [first = [0, 8]] = legs[0]?.line ?? [];
    if (legs.length === 0) add(...(first as [number, number]));
    for (const { line } of legs) {
      for (const [x, z] of line) add(x, z);
      ends.push(corners.length - 1);
    }
    const last = corners.at(-1) ?? [0, 0];
    const before = corners.at(-2) ?? [last[0] - 0.8, last[1] - 0.45];
    const gap = Math.hypot(last[0] - before[0], last[1] - before[1]) || 1;
    // Some metres more, so that a view may look past the end.
    corners.push([
      last[0] + (30 * (last[0] - before[0])) / gap,
      last[1] + (30 * (last[1] - before[1])) / gap,
    ]);
    const list: number[] = [];
    const starts: number[] = [];
    let passed = 0;
    // The first order begins with the way to the river, if there was one.
    if (legs.length > 0) starts.push(0);
    else ends.push(corners.length - 2);
    corners.forEach((corner, i) => {
      for (const end of ends) if (end === i) starts.push(passed);
      const next = corners[i + 1];
      if (!next) return;
      const [a, d] = [corners[i - 1] ?? corner, corners[i + 2] ?? next];
      const steps = Math.max(
        1,
        Math.round(Math.hypot(next[0] - corner[0], next[1] - corner[1]) / STEP),
      );
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        list.push(bend(a[0], corner[0], next[0], d[0], t), bend(a[1], corner[1], next[1], d[1], t));
      }
      passed += steps * STEP;
    });
    this.#count = list.length / 2;
    this.#points = new Float32Array(this.#count * 3);
    for (let i = 0; i < this.#count; i++) {
      this.#points[i * 3] = list[i * 2] ?? 0;
      this.#points[i * 3 + 1] = list[i * 2 + 1] ?? 0;
    }
    // Six wheels turn in wide bends. Corners of the orders are drawn round over some metres.
    for (const wide of [22, 14]) {
      const from = this.#points.slice();
      for (let i = 0; i < this.#count; i++) {
        const reach = Math.min(wide, i, this.#count - 1 - i);
        for (const k of [0, 1]) {
          let sum = 0;
          for (let j = i - reach; j <= i + reach; j++) sum += from[j * 3 + k] ?? 0;
          this.#points[i * 3 + k] = sum / (2 * reach + 1);
        }
      }
    }
    for (let i = 0; i < this.#count; i++) {
      const [a, b] = [Math.max(0, i - 2) * 3, Math.min(this.#count - 1, i + 2) * 3];
      this.#points[i * 3 + 2] = Math.atan2(
        (this.#points[a + 1] ?? 0) - (this.#points[b + 1] ?? 0),
        (this.#points[b] ?? 0) - (this.#points[a] ?? 0),
      );
    }
    this.starts = starts;
    this.long = starts.at(-1) ?? 0;
  }

  /** Where it is after so many m. */
  at(m: number): Stand {
    const p = Math.min(this.#count - 1.001, Math.max(0, m / STEP));
    const i = Math.floor(p);
    const f = p - i;
    const get = (k: number) => this.#points[i * 3 + k] ?? 0;
    const next = (k: number) => this.#points[(i + 1) * 3 + k] ?? 0;
    let more = next(2) - get(2);
    if (more > Math.PI) more -= 2 * Math.PI;
    if (more < -Math.PI) more += 2 * Math.PI;
    return {
      x: get(0) + (next(0) - get(0)) * f,
      z: get(1) + (next(1) - get(1)) * f,
      turn: get(2) + more * f,
    };
  }

  /** How far a place is from the way between two moments of it, m. */
  gap(x: number, z: number, from: number, to: number): number {
    let least = Infinity;
    const [a, b] = [Math.max(0, Math.floor(from / STEP)), Math.min(this.#count - 1, to / STEP)];
    for (let i = a; i <= b; i++) {
      const [dx, dz] = [(this.#points[i * 3] ?? 0) - x, (this.#points[i * 3 + 1] ?? 0) - z];
      least = Math.min(least, dx * dx + dz * dz);
    }
    return Math.sqrt(least);
  }
}

/** A soft line through four points, between the second and the third. */
const bend = (a: number, b: number, c: number, d: number, t: number): number => {
  const [u, v] = [(c - a) / 6, (d - b) / 6];
  const s = 1 - t;
  return s * s * s * b + 3 * s * s * t * (b + u) + 3 * s * t * t * (c - v) + t * t * t * c;
};

/** Where the wheel on the right in front does not turn, m along the way. */
export function dragging(
  legs: readonly DriveLeg[],
  { starts }: Way,
): readonly [from: number, to: number] {
  let range: readonly [number, number] = [Infinity, Infinity];
  for (const [i, { trouble }] of legs.entries()) {
    if (trouble !== 'wheel') continue;
    const at = starts[i + 1] ?? 0;
    const then = legs[i + 1];
    range = [at - 1.5, Infinity];
    // A wheel that nobody could free drags for good.
    if (!then || then.key !== 'shake' || !then.well) break;
    range = [at - 1.5, at + 0.25];
  }
  return range;
}
