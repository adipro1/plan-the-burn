import { Matrix4 } from 'three';
import type { Shape } from './Shape.ts';

/** What a first stage needs to come back: four legs and four fins like grates. */
export const FEET = 4;

/** All of them folded along the hull, with the engines' plate at height 0. `foot`: m from the axis. */
export function addFolded(s: Shape, r: number, length: number, hangs: number, foot: number): void {
  const joint = r * 0.32;
  const long = Math.hypot(foot - r - 0.06, foot * 0.16 + hangs + joint - 0.1);
  for (let i = 0; i < FEET; i++) {
    const turn = (i / FEET) * Math.PI * 2;
    s.turned(turn + Math.PI / 4, () => {
      s.at(0, joint, r + 0.06, () => addLeg(s, long, r));
    });
    s.turned(turn, () => {
      s.at(0, length - r * 1.45, r + 0.02, () => {
        s.put(new Matrix4().makeRotationX(-1.5), () => addGridFin(s, r));
      });
    });
  }
}

/** A leg that points up along the hull, its outside at +z. It is a shell with a foot at its end. */
export function addLeg(s: Shape, long: number, r: number): void {
  const [low, high] = [r * 0.44, r * 0.2];
  s.turned(-Math.PI / 2, () => {
    s.at(0.05, 0, 0, () => {
      s.plate(
        'carbon',
        [
          [-low, 0],
          [low, 0],
          [low * 0.92, long * 0.3],
          [high, long * 0.95],
          [-high, long * 0.95],
          [-low * 0.92, long * 0.3],
        ],
        0.1,
        Array.from({ length: 6 }, () => 0.035),
      );
    });
  });
  // A ridge that keeps it stiff, a stripe in the colour of the agency, and its joint.
  s.along([0, 0.05, 0.1], [0, long * 0.94, 0.06], (l) => {
    s.box('dark', [0, l / 2, 0.03], [r * 0.13, l, 0.09], 0.02);
  });
  s.box('accent', [0, long * 0.8, 0.055], [high * 2.2, long * 0.045, 0.125], 0.01);
  s.bar('steel', [-low * 1.05, 0, 0], [low * 1.05, 0, 0], 0.06, 14);
  s.at(0, long, 0, () => {
    s.box('dull', [0, 0.02, -0.02], [r * 0.36, 0.16, r * 0.3], 0.03);
    s.box('rubber', [0, 0.11, -0.02], [r * 0.42, 0.05, r * 0.36], 0.02);
  });
}

/** One metre of the strut, along +y. */
export function addStrut(s: Shape, r: number): void {
  s.bar('bright', [0, 0, 0], [0, 1, 0], r * 0.055, 14);
  s.bar('dull', [0, 0, 0], [0, 0.5, 0], r * 0.085, 14);
}

/** A fin like a grate. It reaches out along +z and the air goes through it along y. */
export function addGridFin(s: Shape, r: number): void {
  const wide = r * 0.86;
  const long = r * 1.02;
  const chord = r * 0.17;
  const from = r * 0.22;
  const thin = Math.max(0.012, r * 0.016);
  s.bar('dull', [0, 0, -0.05], [0, 0, from], r * 0.075, 16);
  s.box('dark', [0, 0, 0.02], [r * 0.34, r * 0.3, 0.1], 0.02);
  for (const side of [-1, 1])
    s.box(
      'smooth',
      [(side * wide) / 2, 0, from + long / 2],
      [thin * 2.4, chord, long + thin * 2],
      0.006,
    );
  for (const end of [0, 1])
    s.box('smooth', [0, 0, from + end * long], [wide, chord, thin * 2.4], 0.006);
  // Slats in both diagonals, cut off at the frame.
  const gap = r * 0.2;
  for (const way of [-1, 1])
    for (let c = -wide / 2 + gap * 0.5; c < wide / 2 + long; c += gap) {
      // The line runs from the lower side upwards at 45 degrees: x = way * (c - z).
      const z0 = Math.max(0, c - wide / 2);
      const z1 = Math.min(long, c + wide / 2);
      if (z1 - z0 < 0.02) continue;
      s.along([way * (c - z0), 0, from + z0], [way * (c - z1), 0, from + z1], (l) => {
        s.box('smooth', [0, l / 2, 0], [thin, l, chord * 0.94], 0);
      });
    }
}
