import type { Vector3 } from 'three';
import type { Partings } from './Apart.ts';

/** Small clouds around a rocket: gas from its joints, what leaks out of it, and what burns through. */

/** Takes one ball: its place on the rocket, m, its size, and how it looks. */
export type Emit = (
  x: number,
  y: number,
  z: number,
  size: number,
  number: number,
  cover: number,
  heat: number,
  soot: number,
) => void;

/** Everything that the clouds have to know about this rocket and this flight. */
export interface Vents {
  readonly apart: Partings;
  /** Seconds of the flight. */
  readonly leak: number;
  readonly leaksIn: number;
  /** When a booster or an engine is lost, and where the fire comes out before that. */
  readonly bursts: number;
  readonly hole: Vector3;
  readonly solid: boolean;
  /** Half its width, and the heights of its joints and of the foot of the nose. */
  readonly wide: number;
  readonly joints: readonly number[];
  readonly nose: number;
  readonly noseWide: number;
  readonly noseLong: number;
}

const own = (n: number) => (n * 0.618034) % 1;
const other = (n: number) => (n * 0.754878) % 1;

/** Gas that rushes out of a ring when two parts let go. */
function ring(age: number, y: number, r: number, much: number, emit: Emit): void {
  if (age <= 0 || age > 2.6) return;
  const slow = (1 - Math.exp(-1.5 * age)) / 1.5;
  for (let i = 0; i < 26; i++) {
    const turn = i * 2.4;
    const out = r + (1.4 + 2.6 * own(i)) * slow;
    emit(
      Math.sin(turn) * out,
      y + (other(i) - 0.5) * 1.6 * slow,
      Math.cos(turn) * out,
      0.16 + (0.5 + 0.5 * own(i)) * slow,
      i,
      0.5 * much * Math.min(1, age * 16) * Math.exp(-age * 1.9),
      0,
      0,
    );
  }
}

/** A stream that has begun at `from` and is still coming, one ball for each `every` seconds. */
function stream(
  t: number,
  from: number,
  every: number,
  most: number,
  one: (age: number, n: number) => void,
): void {
  const newest = Math.floor((t - from) / every);
  for (let n = newest; n >= 0 && n > newest - most; n--) one(t - from - n * every, n);
}

export function vent(key: string, t: number, v: Vents, emit: Emit): void {
  const { apart, wide } = v;
  apart.stages.forEach((at, i) => {
    ring(t - at, v.joints[i] ?? 0, wide * 0.9, 1, emit);
  });
  ring(t - apart.jam, v.joints[apart.jammed] ?? 0, wide * 0.9, 0.9, emit);
  for (const [at, much] of [
    [apart.shell, 1],
    [apart.stiff, 0.8],
  ] as const) {
    const age = t - at;
    if (age <= 0 || age > 2.2) continue;
    // The seam between the two shells looks to the front and to the back.
    for (let i = 0; i < 22; i++) {
      const side = i % 2 ? 1 : -1;
      const slow = (1 - Math.exp(-2 * age)) / 2;
      const turn = 1.75 + (Math.PI / 2) * side + (own(i) - 0.5) * 0.5;
      const out = v.noseWide * 0.92 + 2.4 * own(i * 3) * slow;
      emit(
        Math.sin(turn) * out,
        v.nose + v.noseLong * 0.85 * other(i),
        Math.cos(turn) * out,
        0.1 + 0.6 * slow,
        i,
        0.36 * much * Math.min(1, age * 16) * Math.exp(-age * 2.4),
        0,
        0,
      );
    }
  }
  const off = t - apart.boosters;
  if (off > 0 && off < 1.8) ring(off, (v.joints[0] ?? 6) * 0.55, wide * 1.3, 0.8, emit);

  if (t > v.leak && (key === 'leak' || key === 'why')) {
    // It comes out of the side of the tank, and the wind or the push takes it back.
    const y = (v.leaksIn > 0 ? (v.joints[v.leaksIn - 1] ?? 0) : 0) + wide * 2.4;
    stream(t, v.leak, 0.035, 90, (age, n) => {
      const out = wide * 0.95 + 2.6 * (1 - Math.exp(-2.2 * age));
      emit(
        out * 0.34 + (own(n) - 0.5) * 0.5 * age,
        y - 2.2 * age - 3.4 * age * age,
        out * 0.94 + (other(n) - 0.5) * 0.5 * age,
        0.09 + 0.62 * age + 0.1 * own(n),
        n,
        0.62 * Math.min(1, age * 20) * Math.exp(-age * 0.95),
        0,
        0,
      );
    });
  }
  const begins = v.bursts - 1.15;
  if (key === 'again' && t > begins && t < v.bursts + 0.1) {
    // First a thin tongue, then more and more.
    const grown = Math.min(1, (t - begins) / 1.1);
    const [hx, hz] = [Math.sin(BURST), Math.cos(BURST)];
    stream(t, begins, 0.016, 80, (age, n) => {
      const far = (v.solid ? 9 : 5) * age * (0.4 + grown);
      emit(
        v.hole.x + hx * far + (own(n) - 0.5) * age * 1.6,
        v.hole.y - far * (v.solid ? 0.55 : 1.1) - 3 * age * age,
        v.hole.z + hz * far + (other(n) - 0.5) * age * 1.6,
        (0.07 + 0.11 * grown) * (1 + 7 * age),
        n,
        0.9 * Math.min(1, age * 40) * Math.exp(-age * 2.4),
        0.95 * Math.exp(-age * 5.5) * (0.5 + 0.5 * grown),
        0.55,
      );
    });
  }
}
/** The side of the rocket that the camera of the replay sees, rad. */
export const BURST = 0.55;
