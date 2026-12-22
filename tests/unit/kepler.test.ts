import { describe, expect, it } from 'vitest';
import { EARTH } from '../../src/data/bodies.ts';
import {
  coast,
  conic,
  timeToApoapsis,
  timeToPeriapsis,
  timeToRadius,
} from '../../src/sim/kepler.ts';
import type { Vectors } from '../../src/sim/state.ts';

const { mu } = EARTH;
const escapeSpeed = Math.sqrt((2 * mu) / 7000);
const paths: Record<string, Vectors> = {
  circle: { x: 7000, y: 0, vx: 0, vy: Math.sqrt(mu / 7000) },
  ellipse: { x: 7000, y: 0, vx: 0.5, vy: 9 },
  'long ellipse': { x: 7000, y: 0, vx: 0, vy: escapeSpeed * 0.9995 },
  'almost a parabola, closed': { x: 7000, y: 0, vx: 0, vy: escapeSpeed * (1 - 1e-10) },
  parabola: { x: 7000, y: 0, vx: 0, vy: escapeSpeed },
  'almost a parabola, open': { x: 7000, y: 0, vx: 0, vy: escapeSpeed * (1 + 1e-10) },
  'hyperbola on the way in': { x: 60000, y: 20000, vx: -9, vy: -1 },
  'clockwise ellipse': { x: 7000, y: 0, vx: 0.5, vy: -9 },
};

/** A separate, plain numerical integration to compare the exact solver with. */
function bruteForce(s: Vectors, seconds: number, steps: number): Vectors {
  const dt = seconds / steps;
  let y = [s.x, s.y, s.vx, s.vy] as const;
  const f = ([x, y0, vx, vy]: typeof y): typeof y => {
    const k = -mu / Math.hypot(x, y0) ** 3;
    return [vx, vy, k * x, k * y0];
  };
  const add = (a: typeof y, b: typeof y, h: number): typeof y => [
    a[0] + h * b[0],
    a[1] + h * b[1],
    a[2] + h * b[2],
    a[3] + h * b[3],
  ];
  for (let i = 0; i < steps; i++) {
    const k1 = f(y);
    const k2 = f(add(y, k1, dt / 2));
    const k3 = f(add(y, k2, dt / 2));
    const k4 = f(add(y, k3, dt));
    y = add(add(add(add(y, k1, dt / 6), k2, dt / 3), k3, dt / 3), k4, dt / 6);
  }
  return { x: y[0], y: y[1], vx: y[2], vy: y[3] };
}

const apart = (a: Vectors, b: Vectors) => Math.hypot(a.x - b.x, a.y - b.y);

describe('coasting', () => {
  for (const [name, start] of Object.entries(paths)) {
    it(`matches step-by-step integration within 1 m: ${name}`, () => {
      expect(apart(coast(mu, start, 9000), bruteForce(start, 9000, 9000))).toBeLessThan(0.001);
    });

    it(`comes back to the start within 1 m: ${name}`, () => {
      for (const seconds of [1, 4000, 86400, 1e6]) {
        const back = coast(mu, coast(mu, start, seconds), -seconds);
        expect(apart(back, start)).toBeLessThan(0.001);
      }
    });

    it(`reaches a given distance at the predicted time: ${name}`, () => {
      const path = conic(mu, start);
      const r0 = Math.hypot(start.x, start.y);
      for (const [radius, direction] of [
        [r0 * 1.2, 'up'],
        [r0 * 0.9, 'down'],
      ] as const) {
        const seconds = timeToRadius(path, radius, direction);
        if (seconds === Infinity) {
          expect(radius < path.periapsis || radius > path.apoapsis || path.alpha <= 1e-9).toBe(
            true,
          );
          continue;
        }
        const there = coast(mu, start, seconds);
        expect(Math.hypot(there.x, there.y)).toBeCloseTo(radius, 5);
        expect(Math.sign(there.x * there.vx + there.y * there.vy)).toBe(
          direction === 'up' ? 1 : -1,
        );
      }
    });
  }

  it('finds the lowest and highest points', () => {
    const start = paths['ellipse'] as Vectors;
    const path = conic(mu, start);
    const low = coast(mu, start, timeToPeriapsis(path));
    const high = coast(mu, start, timeToApoapsis(path));
    expect(Math.hypot(low.x, low.y)).toBeCloseTo(path.periapsis, 6);
    expect(Math.hypot(high.x, high.y)).toBeCloseTo(path.apoapsis, 6);
  });
});
