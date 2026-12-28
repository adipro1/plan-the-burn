import { describe, expect, it } from 'vitest';
import { bodyOf, goalOf } from '../../src/game/company/rocket/design.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { AHEAD, filmOf, wayAhead } from '../../src/render/land/own/orbitPlan.ts';
import { momentAt, skipTo, stateOf } from '../../src/render/land/own/schedule.ts';
import { type RocketFailure, flyRocket } from '../../src/sim/rocketAscent.ts';
import { planLean } from '../../src/sim/rocketSearch.ts';
import { ownFlightText } from '../../src/text/own-flight.ts';

function fly(key: string, failures: RocketFailure[] = []) {
  const sample = SAMPLES.find((one) => one.key === key);
  if (!sample) throw new Error(key);
  const goal = goalOf(sample.goal);
  const body = bodyOf(sample.plan, sample.payload);
  const { lean } = planLean(body, goal);
  const flight = flyRocket(body, goal, lean, { failures, record: true });
  return { flight, goal, film: filmOf(flight, goal) };
}
const keysOf = (key: string, failures?: RocketFailure[]) =>
  fly(key, failures).film.beats.map((beat) => beat.key);

describe('the film of a flight into orbit', () => {
  it('has every large moment in about a minute, and only of what the rocket has', () => {
    for (const { key, goal, plan } of SAMPLES) {
      if (goalOf(goal).kind !== 'orbit') continue;
      const { film, flight } = fly(key);
      expect(flight.delivered, key).toBe(true);
      expect(film.lasts, key).toBeGreaterThan(55);
      expect(film.lasts, key).toBeLessThan(80);
      const keys = film.beats.map((beat) => beat.key);
      for (const wanted of ['ignite', 'split', 'shell', 'orbit', 'release', 'sunrise'] as const)
        if (key !== 'three-steps' || wanted !== 'sunrise') expect(keys, key).toContain(wanted);
      expect(keys.includes('strap'), key).toBe((bodyOf(plan, 0).boosters ?? null) !== null);
    }
  });

  it('runs without a gap, never backwards, and never slower than it happens', () => {
    const { film, flight, goal } = fly('large-boosted');
    let before = -Infinity;
    let end = 0;
    for (const beat of film.beats) {
      expect(beat.start).toBeCloseTo(end, 6);
      end = beat.start + beat.lasts;
      expect(beat.from).toBeGreaterThanOrEqual(before - 1e-6);
      expect(beat.to).toBeGreaterThanOrEqual(beat.from);
      before = beat.to;
    }
    expect(end).toBeCloseTo(film.lasts, 6);
    for (let s = 0; s <= film.lasts; s += 0.5) {
      const { altitude, speed } = momentAt(film, flight, goal, s);
      expect(Number.isFinite(altitude) && Number.isFinite(speed)).toBe(true);
    }
  });

  it('can be skipped at any moment, always forwards', () => {
    const { film } = fly('nine-small');
    for (let s = 0; s < film.lasts; s += 1) expect(skipTo(film, s)).toBeGreaterThan(s);
  });

  it('shows why a rocket was lost, with words for it', () => {
    const cases: readonly (readonly [string, RocketFailure, string])[] = [
      ['one-big-boosted', { kind: 'booster-explosion', stage: 0, after: 20 }, 'again'],
      ['one-big', { kind: 'stuck-joint', stage: 0, after: 0 }, 'jam'],
      ['one-big', { kind: 'stuck-fairing', stage: 1, after: 0 }, 'stiff'],
      ['one-big', { kind: 'leak', stage: 0, after: 30 }, 'leak'],
      ['one-big', { kind: 'drift', stage: 0, after: 30 }, 'dry'],
      ['one-big', { kind: 'explosion', stage: 0, after: 20 }, 'again'],
    ];
    for (const [key, failure, beat] of cases) {
      const { film } = fly(key, [failure]);
      expect(film.why, failure.kind).toBe(failure.kind);
      expect(
        film.beats.map((one) => one.key),
        failure.kind,
      ).toContain(beat);
      expect(ownFlightText.why[failure.kind], failure.kind).toBeTruthy();
    }
  });

  it('is proud of a rocket that loses one engine of nine and flies on', () => {
    const lost: RocketFailure[] = [{ kind: 'engine-stop', stage: 0, after: 40 }];
    expect(keysOf('nine-small', lost)).toEqual(expect.arrayContaining(['proud', 'orbit']));
    expect(keysOf('one-big', lost)).not.toContain('proud');
  });

  it('closes the ring around the Earth in orbit and not before', () => {
    const { film, flight, goal } = fly('one-big');
    const points = new Float32Array((AHEAD + 1) * 2);
    const at = (key: string) => {
      const beat = film.beats.find((one) => one.key === key);
      if (!beat) throw new Error(key);
      return wayAhead(stateOf(flight, goal, beat.from), points);
    };
    expect(at('shell')).toBeLessThanOrEqual(AHEAD);
    expect(at('release')).toBeGreaterThan(AHEAD);
  });
});
