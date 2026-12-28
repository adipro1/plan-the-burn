import { describe, expect, it } from 'vitest';
import {
  type Capsule,
  airAt,
  comeHome,
  enterAir,
  homeAt,
  homeTime,
} from '../../src/sim/reentry.ts';

/** A ball of 2.3 m and 2460 kg came home from the first flight with a person: no lift, 8 to 9 g. */
const VOSTOK: Capsule = {
  mass: 2460,
  width: 2.3,
  drag: 0.95,
  lift: 0,
  round: 1.15,
  shield: { depth: 60, takes: 2.6e10, strongest: 3e6 },
  parachute: 574,
  spare: 200,
  opens: 4,
  crew: 1,
  strongestPush: 12,
};
const enter = (angle: number, change: Partial<Capsule> = {}, speed = 7.6) =>
  enterAir({ ...VOSTOK, ...change }, { speed, angle, latitude: 0 }, {});
const from = (burn: number) =>
  comeHome(
    VOSTOK,
    { altitude: 200, latitude: 37 },
    { burn, service: { mass: 2270, thrust: 15800 } },
  );

describe('the way home through the air', () => {
  it('knows how thin the air is up there', () => {
    // Standard atmosphere, kg/m³.
    expect(airAt(0)).toBeCloseTo(1.225, 2);
    expect(airAt(50) / 1.027e-3).toBeGreaterThan(0.85);
    expect(airAt(50) / 1.027e-3).toBeLessThan(1.15);
    expect(airAt(80) / 1.85e-5).toBeGreaterThan(0.8);
    expect(airAt(80) / 1.85e-5).toBeLessThan(1.25);
  });

  it('pushes a ball without lift with 8 to 9 g, as in 1961', () => {
    const { strongestPush, end } = enter(1.5);
    expect(end).toBe('down');
    expect(strongestPush).toBeGreaterThan(8);
    expect(strongestPush).toBeLessThan(9.5);
  });

  it('pushes harder when it comes in steeply', () => {
    const pushes = [1, 2, 3, 5].map((angle) => enter(angle).strongestPush);
    expect(pushes).toEqual(pushes.toSorted((a, b) => a - b));
    expect(pushes.at(-1)).toBeGreaterThan(14);
  });

  it('is gentler with a little lift, as every capsule for people has it', () => {
    const [none = 0, some = 0, more = 0] = [0, 0.15, 0.27].map(
      (lift) => enter(1.35, { lift }).strongestPush,
    );
    expect(some).toBeLessThan(none * 0.6);
    expect(more).toBeLessThan(some);
    expect(more).toBeGreaterThan(2);
  });

  it('skips off when it comes from the Moon too flat, and is crushed when too steep', () => {
    expect(enter(4, {}, 11).rounds).toBeGreaterThan(0);
    const right = enter(6.5, { lift: 0.3 }, 11);
    expect(right.end).toBe('down');
    expect(right.strongestPush).toBeLessThan(9);
    expect(enter(10, {}, 11).strongestPush).toBeGreaterThan(20);
  });

  it('burns through a shield that is too thin', () => {
    const thin = enter(1.5, { shield: { ...VOSTOK.shield, depth: 0.5 } });
    expect(thin.end).toBe('burnt');
    expect(thin.worn).toBeGreaterThan(1);
  });

  it('falls faster at the ground under a smaller parachute', () => {
    const [large, small] = [enter(1.5), enter(1.5, { parachute: 140 })];
    // Steady fall: weight against the drag of the cloth.
    expect(small.touchdown / large.touchdown).toBeGreaterThan(1.7);
    expect(small.touchdown / large.touchdown).toBeLessThan(2.1);
  });

  it('leaves an orbit only with a burn that is long enough', () => {
    const [low, high] = [from(60), from(160)];
    expect(low.end).toBe('down');
    expect(high.angle).toBeGreaterThan(low.angle);
    expect(high.downrange).toBeLessThan(low.downrange);
    expect(from(3).end).toBe('adrift');
  });

  it('can be looked at in every moment, and says when what happened', () => {
    const flight = comeHome(
      VOSTOK,
      { altitude: 200, latitude: 37 },
      { burn: 120, service: { mass: 2270, thrust: 15800 }, record: true },
    );
    const order = (
      ['burn', 'cutoff', 'air', 'hottest', 'hardest', 'parachute', 'down'] as const
    ).map((kind) => homeTime(flight, kind));
    expect(order).toEqual(order.toSorted((a, b) => a - b));
    // Once the engine is off, nothing pushes until the air does.
    expect(homeAt(flight, homeTime(flight, 'cutoff') + 5).push).toBeLessThan(1e-4);
    expect(homeAt(flight, homeTime(flight, 'hardest')).push).toBeCloseTo(flight.strongestPush, 1);
    expect(homeAt(flight, 1e9).altitude).toBe(0);
  });
});
