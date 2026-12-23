import { describe, expect, test } from 'vitest';
import { EARTH, STANDARD_GRAVITY } from '../../src/data/bodies.ts';
import { LOOK_TEST_FLIGHT, RENTED_ROCKET } from '../../src/data/rocket.ts';
import { ascentAt, planAscent } from '../../src/sim/ascent.ts';

const { latitude, altitude: wanted } = LOOK_TEST_FLIGHT;
const ascent = planAscent(RENTED_ROCKET, LOOK_TEST_FLIGHT);
const { events, samples } = ascent;
const at = (t: number) => ascentAt(ascent, t, latitude);
/** Energy of the flight for each kilogram, km²/s². */
const energy = (t: number) => {
  const { x, y, orbitalSpeed } = at(t);
  return orbitalSpeed ** 2 / 2 - EARTH.mu / Math.hypot(x, y);
};
const last = samples.at(-1)?.t ?? 0;
const times = samples.map(({ t }) => t);

describe('the climb to orbit', () => {
  test('ends in a circular orbit at the wanted height', () => {
    for (const t of [events.upperCutoff, events.release, last]) {
      const { x, y, vx, vy, altitude } = at(t);
      expect(Math.abs(altitude - wanted)).toBeLessThan(2);
      expect(Math.abs((x * vx + y * vy) / Math.hypot(x, y))).toBeLessThan(0.005);
    }
  });

  test('ends at the speed of a circular orbit', () => {
    const { x, y, orbitalSpeed } = at(last);
    const circular = Math.sqrt(EARTH.mu / Math.hypot(x, y));
    expect(Math.abs(orbitalSpeed / circular - 1)).toBeLessThan(0.002);
  });

  test('neither gains nor loses energy once the engine is off', () => {
    expect(energy(last) / energy(events.upperCutoff + 0.1)).toBeCloseTo(1, 5);
  });

  test('leaves propellant in the upper stage', () => {
    expect(ascent.propellantLeft).toBeGreaterThan(0);
    expect(ascent.propellantLeft).toBeLessThan(RENTED_ROCKET.upper.propellant);
  });

  test('has its events in order', () => {
    const { boosterCutoff, separation, upperIgnition, fairing, upperCutoff, release } = events;
    const order = [
      0,
      boosterCutoff,
      separation,
      upperIgnition,
      fairing,
      upperCutoff,
      release,
      last,
    ];
    expect(order.every(Number.isFinite)).toBe(true);
    for (const [i, t] of order.slice(1).entries()) expect(t).toBeGreaterThan(order[i] ?? Infinity);
  });

  test('drops the fairing above 125 km', () => {
    expect(at(events.fairing).altitude).toBeGreaterThan(125);
  });

  test('meets the strongest air between 45 and 80 s', () => {
    const strongest = times.map(at).reduce((a, b) => (b.pressure > a.pressure ? b : a));
    expect(strongest.pressure).toBeGreaterThan(20);
    expect(strongest.pressure).toBeLessThan(40);
    expect(strongest.t).toBeGreaterThan(45);
    expect(strongest.t).toBeLessThan(80);
  });

  test('never pushes harder than 4.6 g', () => {
    // Measured from the motion itself: the change of velocity without the part of gravity.
    let most = 0;
    for (const [i, b] of samples.slice(1).entries()) {
      const a = samples[i];
      if (!a) continue;
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      const gravity = EARTH.mu / Math.hypot(x, y) ** 3;
      const ax = (b.vx - a.vx) / ascent.step + gravity * x;
      const ay = (b.vy - a.vy) / ascent.step + gravity * y;
      most = Math.max(most, (Math.hypot(ax, ay) * 1000) / STANDARD_GRAVITY);
    }
    expect(most).toBeGreaterThan(3);
    expect(most).toBeLessThan(4.6);
  });

  test('gives the same flight for the same input', () => {
    expect(planAscent(RENTED_ROCKET, LOOK_TEST_FLIGHT)).toEqual(ascent);
  });
});

describe('the state between two steps', () => {
  test('stays above the ground, before lift-off too', () => {
    for (let t = -5; t <= last; t += 0.03) expect(at(t).altitude).toBeGreaterThan(-1e-6);
  });

  test('starts at rest on the pad', () => {
    const { altitude, speed, downrange, lean } = at(0);
    for (const value of [altitude, speed, downrange, lean]) expect(value).toBeCloseTo(0, 9);
  });

  test('has no jumps in height, speed, place or direction', () => {
    const h = 0.02;
    let before = at(0);
    for (let i = 1; i * h <= last; i++) {
      const now = at(i * h);
      // 8 km/s, 5 g and a few degrees a second are the most that this flight can change.
      expect(Math.abs(now.altitude - before.altitude)).toBeLessThan(8 * h);
      expect(Math.abs(now.speed - before.speed)).toBeLessThan(0.05 * h);
      expect(Math.abs(now.downrange - before.downrange) * EARTH.radius).toBeLessThan(8 * h);
      expect(Math.abs(now.lean - before.lean)).toBeLessThan(0.2 * h);
      before = now;
    }
  });

  test('meets the calculated steps from both sides', () => {
    for (const { t, x, y, vx, vy } of samples.slice(1, -1))
      for (const side of [-1e-7, 1e-7]) {
        const near = at(t + side);
        expect(Math.hypot(near.x - x, near.y - y)).toBeLessThan(1e-5);
        expect(Math.hypot(near.vx - vx, near.vy - vy)).toBeLessThan(1e-6);
      }
  });
});
