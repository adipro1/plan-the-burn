import { describe, expect, it } from 'vitest';
import { EARTH, MOON_SPHERE } from '../../src/data/bodies.ts';
import { WARP_LEVELS, type Clock, advance } from '../../src/sim/clock.ts';
import { altitude, beforeHighestPoint, circularOrbit, orbitShape } from '../../src/sim/elements.ts';
import { distanceToMoonSphere } from '../../src/sim/events.ts';
import {
  type Flight,
  type FlightSetup,
  type Trajectory,
  burnErrors,
  fly,
  replan,
  simulate,
  stateAt,
} from '../../src/sim/flight.ts';
import { toEarthFrame } from '../../src/sim/frames.ts';
import { coast } from '../../src/sim/kepler.ts';
import { predict } from '../../src/sim/predict.ts';
import type { State } from '../../src/sim/state.ts';
import { FIRST_CRAFT, MISSION_1, MOON_CRAFT, MOON_FLIGHT, MOON_NODE } from '../reference/cases.ts';

const BASIC = { pointing: 1, cutoff: 0.01 };
const LOW_ORBIT: FlightSetup = {
  start: circularOrbit('earth', 300),
  craft: FIRST_CRAFT,
  moonPhase0: 0,
};
const moonAttempt = (seed: number): Flight => ({
  setup: MOON_FLIGHT,
  guidance: BASIC,
  seed,
  nodes: [MOON_NODE],
});

/** Plays a flight frame by frame, always speeding back up to the chosen level, with one correction. */
function play(warp: Clock['warp'], realSeconds: number): Trajectory {
  let flight = moonAttempt(7);
  let trajectory = fly(flight);
  let clock: Clock = { t: 0, warp };
  const correctionAt = 30000;
  let corrected = false;
  while (clock.t < trajectory.end.t) {
    const next = advance({ ...clock, warp }, trajectory, realSeconds);
    expect(next.t).toBeGreaterThan(clock.t);
    if (!corrected && next.t >= correctionAt) {
      corrected = true;
      flight = replan(flight, correctionAt, [{ time: 36000, deltaV: 40, angle: 90 }]);
      trajectory = fly(flight);
      clock = { t: correctionAt, warp };
      continue;
    }
    // Reading the state on the way must not influence anything.
    stateAt(trajectory, next.t);
    clock = next;
  }
  return trajectory;
}

describe('time', () => {
  it('gives the identical flight at every time-acceleration level', () => {
    const reference = play(100000, 1 / 60);
    // Slow levels get longer frames, so that a four-day flight does not take millions of them.
    for (const warp of WARP_LEVELS) {
      const result = play(warp, 1700 / warp);
      expect(result.end).toEqual(reference.end);
      expect(result.events).toEqual(reference.events);
    }
  });

  it('slows down before a burn and never runs past the start or end of one', () => {
    const trajectory = fly(moonAttempt(7));
    const { ignition = 0, cutoff = 0 } = trajectory.burns[0] ?? {};
    let clock: Clock = { t: 0, warp: 100000 };
    clock = advance(clock, trajectory, 1);
    expect(clock).toEqual({ t: ignition - 10, warp: 1 });
    clock = advance({ ...clock, warp: 100000 }, trajectory, 1);
    expect(clock).toEqual({ t: ignition, warp: 1 });
    clock = advance({ ...clock, warp: 100000 }, trajectory, 0.1);
    expect(clock).toEqual({ t: ignition + 10, warp: 100 });
    clock = advance({ ...clock, warp: 100000 }, trajectory, 1000);
    expect(clock).toEqual({ t: cutoff, warp: 1 });
  });

  it('reads the same state whether or not a moment falls on a burn step', () => {
    const trajectory = simulate(LOW_ORBIT, [{ time: 600, deltaV: 200, angle: 0 }]);
    const burn = trajectory.burns[0];
    expect(burn).toBeDefined();
    if (!burn) return;
    const justBefore = stateAt(trajectory, burn.cutoff - 1e-7);
    const at = stateAt(trajectory, burn.cutoff);
    expect(justBefore.state.x).toBeCloseTo(at.state.x, 5);
    expect(justBefore.propellant).toBeCloseTo(at.propellant, 5);
  });
});

describe('guidance errors', () => {
  it('gives the same flight for the same seed and another flight for another seed', () => {
    expect(fly(moonAttempt(42))).toEqual(fly(moonAttempt(42)));
    expect(fly(moonAttempt(43)).end).not.toEqual(fly(moonAttempt(42)).end);
  });

  it('follows the spread of the guidance unit and never exceeds 2.5 times it', () => {
    const errors = Array.from({ length: 20000 }, (_, seed) => burnErrors(seed, BASIC)(0));
    for (const key of ['pointing', 'cutoff'] as const) {
      const values = errors.map((error) => error[key] / BASIC[key]);
      const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
      const spread = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0) / values.length);
      expect(Math.abs(mean)).toBeLessThan(0.03);
      expect(spread).toBeGreaterThan(0.95);
      expect(spread).toBeLessThan(1.01);
      expect(Math.max(...values.map(Math.abs))).toBeLessThanOrEqual(2.5);
    }
  });

  it('changes nothing except the burn: a perfect guidance unit flies the prediction', () => {
    const perfect = { ...moonAttempt(1), guidance: { pointing: 0, cutoff: 0 } };
    expect(fly(perfect)).toEqual(predict(MOON_FLIGHT, [MOON_NODE], 0).trajectory);
  });
});

describe('burns', () => {
  it('centres the burn on the node and delivers the planned change in speed', () => {
    const { burns } = simulate(LOW_ORBIT, [{ time: 600, deltaV: 200, angle: 0 }]);
    const burn = burns[0];
    expect(burn && (burn.ignition + burn.cutoff) / 2).toBeCloseTo(600, 9);
    expect(burn?.deltaV).toBeCloseTo(200, 9);
  });

  it('stops when the propellant is gone', () => {
    const { burns, events, propellantLeft } = simulate(LOW_ORBIT, [
      { time: 600, deltaV: 5000, angle: 0 },
    ]);
    expect(burns[0]?.ranOut).toBe(true);
    expect(burns[0]?.propellantUsed).toBeCloseTo(200, 9);
    expect(propellantLeft).toBe(0);
    expect(events.map((event) => event.kind)).toContain('out-of-propellant');
  });

  it('points +90° away from the body, whichever way round the orbit goes', () => {
    const clockwise = { ...LOW_ORBIT.start, vy: -LOW_ORBIT.start.vy };
    for (const start of [LOW_ORBIT.start, clockwise]) {
      const path = simulate({ ...LOW_ORBIT, start }, [{ time: 60, deltaV: 100, angle: 90 }]);
      const { state } = stateAt(path, path.burns[0]?.cutoff ?? 0);
      expect(state.x * state.vx + state.y * state.vy).toBeGreaterThan(0);
    }
  });

  it('ignores a burn of zero strength', () => {
    expect(simulate(LOW_ORBIT, [{ time: 600, deltaV: 0, angle: 0 }]).burns).toEqual([]);
  });
});

describe('the ends of a flight', () => {
  it('ends at 100 km when Mission 1 does nothing', () => {
    const { over, end } = simulate(MISSION_1, []);
    expect(over).toBe('reentry');
    expect(altitude(end)).toBeCloseTo(100, 5);
  });

  it('ends at 100 km even when the engine is running', () => {
    const { over, end, burns } = simulate({ ...LOW_ORBIT, craft: MOON_CRAFT }, [
      { time: 100, deltaV: 7000, angle: 180 },
    ]);
    expect(over).toBe('reentry');
    expect(altitude(end)).toBeCloseTo(100, 5);
    expect(burns).toHaveLength(1);
  });
});

describe('the Moon', () => {
  it('hands over exactly at the edge of the sphere without a jump', () => {
    const trajectory = simulate(MOON_FLIGHT, [MOON_NODE]);
    for (const kind of ['moon-entry', 'moon-exit'] as const) {
      const t = trajectory.events.find((event) => event.kind === kind)?.t ?? NaN;
      const before = toEarthFrame(stateAt(trajectory, t - 1e-3).state, 2);
      const after = toEarthFrame(stateAt(trajectory, t + 1e-3).state, 2);
      expect(distanceToMoonSphere(after, 2)).toBeCloseTo(0, 1);
      expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(0.01);
      expect(after.vx).toBeCloseTo(before.vx, 5);
      expect(after.vy).toBeCloseTo(before.vy, 5);
    }
  });

  it('never misses an entry that a minute-by-minute search finds', () => {
    // Orbits that pass or brush the Moon's sphere at many different places.
    let entries = 0;
    for (let i = 0; i < 24; i++) {
      const start = beforeHighestPoint('earth', 330000 + i * 5000, 300, 400000);
      const moonPhase0 = 0.3 + i * 0.05;
      const { events } = simulate({ ...LOW_ORBIT, start, moonPhase0 }, [], { until: 450000 });
      const found = events.find((event) => event.kind === 'moon-entry')?.t ?? 450000;
      if (found < 450000) entries++;
      for (let t = 0; t < found; t += 60) {
        const state: State = { body: 'earth', t, ...coast(EARTH.mu, start, t) };
        if (distanceToMoonSphere(state, moonPhase0) < 0)
          expect.fail(`missed at ${t} s, orbit ${i}`);
      }
    }
    expect(entries).toBeGreaterThan(5);
    expect(entries).toBeLessThan(24);
  });

  it('can brake into an orbit around the Moon', () => {
    const plan = [MOON_NODE, { time: 423212, deltaV: 500, angle: 180 }];
    const { end, over } = simulate(MOON_FLIGHT, plan);
    expect(over).toBeNull();
    expect(end.body).toBe('moon');
    expect(orbitShape(end).highest).toBeLessThan(MOON_SPHERE);
  });
});

describe('changing the plan', () => {
  it('keeps the past and a running burn exactly as they were', () => {
    const flight = moonAttempt(5);
    const original = fly(flight);
    const during = MOON_NODE.time;
    const changed = replan(flight, during, [{ time: 40000, deltaV: 10, angle: 0 }]);
    expect(changed.nodes).toHaveLength(2);
    const result = fly(changed);
    expect(result.burns[0]).toEqual(original.burns[0]);
    expect(stateAt(result, 20000)).toEqual(stateAt(original, 20000));
    expect(result.end).not.toEqual(original.end);
  });

  it('drops burns that have not started', () => {
    const changed = replan(moonAttempt(5), 1000, []);
    expect(changed.nodes).toEqual([]);
  });

  it('refuses overlapping burns, burns in the past and more than five', () => {
    const node = { deltaV: 100, angle: 0 };
    const check = (times: number[], now = 0) =>
      predict(
        LOW_ORBIT,
        times.map((time) => ({ ...node, time })),
        now,
      ).problem;
    expect(check([1000, 3000])).toBeNull();
    expect(check([1000, 1005])).toEqual({ kind: 'overlap', node: 1 });
    expect(check([3000, 1000])).toEqual({ kind: 'overlap', node: 1 });
    expect(check([1000], 995)).toEqual({ kind: 'in-the-past', node: 0 });
    expect(check([5])).toEqual({ kind: 'in-the-past', node: 0 });
    expect(check([1000, 1500, 2000, 2500, 3000, 3500])?.kind).toBe('too-many');
  });
});

describe('speed', () => {
  it('predicts a Moon flight well within the 8 ms limit', () => {
    predict(MOON_FLIGHT, [MOON_NODE], 0);
    const times = Array.from({ length: 30 }, () => {
      const start = performance.now();
      predict(MOON_FLIGHT, [MOON_NODE], 0);
      return performance.now() - start;
    }).toSorted((a, b) => a - b);
    expect(times[15]).toBeLessThan(8);
  });
});
