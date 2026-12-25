import { describe, expect, it } from 'vitest';
import {
  BOOSTERS,
  ENGINES,
  NOSES,
  PADS,
  ROCKET_FAULTS,
  SMALL_FAULTS,
  WIDTHS,
  densityOf,
} from '../../src/data/company/rockets.ts';
import { TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import {
  bodyOf,
  checkRocket,
  engineRoom,
  goalOf,
  measureRocket,
  needsOfRocket,
  priceOfRocket,
  tankOf,
} from '../../src/game/company/rocket/design.ts';
import type { RocketMeans, RocketPlan } from '../../src/game/company/rocket/design.ts';
import { adviceFor, payloadTo, previewRocket } from '../../src/game/company/rocket/preview.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { flyRocket } from '../../src/sim/rocketAscent.ts';

const all: RocketMeans = { knows: () => true, pad: 3, hall: 30_000 };
const plan = (key: string): RocketPlan => {
  const found = SAMPLES.find((one) => one.key === key);
  if (!found) throw new Error(`No sample ${key}.`);
  return found.plan;
};
const nine = plan('nine-small');
const jump = plan('first-jump');
const withStage = (from: RocketPlan, at: number, change: object): RocketPlan => ({
  ...from,
  stages: from.stages.map((one, i) => (i === at ? { ...one, ...change } : one)),
});
const problems = (one: RocketPlan, payload = 100, goal: 'height' | 'low' = 'low', means = all) =>
  checkRocket(one, payload, goal, means).map(({ problem }) => problem);

describe('the parts', () => {
  it('have densities like the real liquids', () => {
    // Bulk densities of the usual mixtures, kg/m³.
    expect(densityOf('kerosene')).toBeCloseTo(1020, -2);
    expect(densityOf('methane')).toBeCloseTo(825, -2);
    expect(densityOf('storable')).toBeCloseTo(1155, -2);
  });

  it('have numbers that a real engine could have', () => {
    for (const [key, one] of Object.entries(ENGINES)) {
      expect(one.seaThrust, key).toBeLessThan(one.thrust);
      expect(one.isp, key).toBeGreaterThan(250);
      expect(one.isp, key).toBeLessThan(370);
      // Nothing beats about 180 times its own weight.
      expect(one.thrust / (one.mass * 9.80665), key).toBeLessThan(180);
      expect(one.leastThrottle, key).toBeLessThanOrEqual(1);
      expect(one.price, key).toBeGreaterThan(0);
    }
    expect(Object.keys(ENGINES).length).toBeGreaterThanOrEqual(6);
  });

  it('weigh about as much as the stages of Electron', () => {
    const [first, second] = bodyOf(nine, 0).stages;
    expect((first?.dryMass ?? 0) / 950).toBeGreaterThan(0.8);
    expect((first?.dryMass ?? 0) / 950).toBeLessThan(1.25);
    expect((first?.propellant ?? 0) / 9250).toBeCloseTo(1, 0);
    expect((second?.dryMass ?? 0) / 250).toBeGreaterThan(0.7);
    expect((second?.dryMass ?? 0) / 250).toBeLessThan(1.25);
  });

  it('need technologies that exist, of chapter 2 at the latest', () => {
    const needs = [
      ...Object.values(ENGINES),
      ...Object.values(WIDTHS),
      ...Object.values(NOSES),
      ...Object.values(BOOSTERS),
    ].flatMap((one) => one.needs ?? []);
    // Only the widest rocket is for the Moon.
    for (const key of needs)
      expect(TECHNOLOGIES[key]?.chapter, key).toBe(key === WIDTHS.huge.needs ? 3 : 2);
  });

  it('have faults whose shares add up to one', () => {
    const places = new Set(Object.values(ROCKET_FAULTS).map((one) => one.in));
    for (const place of places) {
      const shares = Object.values(ROCKET_FAULTS).filter((one) => one.in === place);
      expect(shares.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1, 9);
    }
    for (const place of Object.keys(SMALL_FAULTS)) expect([...places]).toContain(place);
  });
});

describe('how many engines fit', () => {
  it('nine small ones or one big one', () => {
    expect(engineRoom('swift', 'slim')).toBe(9);
    expect(engineRoom('heron', 'medium')).toBe(1);
    expect(engineRoom('heron', 'slim')).toBe(1);
    expect(engineRoom('petrel', 'slim')).toBe(0);
    expect(engineRoom('gannet', 'wide')).toBeGreaterThanOrEqual(3);
    expect(engineRoom('nothing', 'wide')).toBe(0);
  });
});

const tank = (engine: string, length: number) =>
  tankOf({ engine, count: 1, width: 'slim', tank: length });

describe('a plan', () => {
  it('works for every sample rocket, on the pad that is named with it', () => {
    for (const { key, plan: one, payload, goal, pad } of SAMPLES)
      expect(checkRocket(one, payload, goal, { ...all, pad }), key).toEqual([]);
  });

  it('says what is impossible, and what would help', () => {
    expect(problems({ ...nine, stages: [] })).toEqual(['no-stage']);
    expect(problems({ ...nine, nose: 'hat' })).toEqual(['no-nose']);
    expect(problems(withStage(nine, 0, { engine: 'dragon' }))).toEqual(['no-engine']);
    expect(problems(withStage(nine, 0, { tank: 7.77 }))).toEqual(['no-tank']);
    expect(problems(withStage(nine, 0, { count: 0 }))).toContain('no-engine');
    expect(problems(withStage(nine, 1, { count: 3 }))).toEqual(['engines-do-not-fit']);
    expect(problems(withStage(nine, 0, { engine: 'swift-long', count: 1 }))).toContain(
      'needs-ground-engine',
    );
    expect(problems(withStage(nine, 1, { width: 'medium', tank: 1 }))).toContain('wider-above');
    expect(problems(withStage(nine, 0, { count: 5 }))).toContain('burns-too-long');
    expect(problems(jump)).toEqual(expect.arrayContaining(['cannot-steer', 'nose-stays-shut']));
    expect(problems(jump, 60, 'height')).toEqual([]);
    expect(problems(nine, 700)).toEqual(['payload-does-not-fit']);
    expect(problems({ ...nine, booster: { kind: 'large-booster', count: 2 } })).toContain(
      'boosters-do-not-fit',
    );
    expect(
      problems({
        ...withStage(nine, 0, { tank: 3 }),
        booster: { kind: 'small-booster', count: 2 },
      }),
    ).toEqual([]);
    const four = { ...nine, stages: [...nine.stages, ...nine.stages] };
    expect(problems(four)).toContain('too-many-stages');
    // The stage comes along, so that the workshop can point at it.
    expect(checkRocket(withStage(nine, 1, { count: 3 }), 100, 'low', all)[0]).toEqual({
      problem: 'engines-do-not-fit',
      change: 'fewer-engines',
      stage: 1,
    });
  });

  it('says what the agency is missing', () => {
    const none: RocketMeans = { knows: () => false, pad: 0, hall: 500 };
    expect(checkRocket(nine, 100, 'low', none)).toEqual([
      { problem: 'not-researched', change: 'research-rocket-engine' },
      { problem: 'hall-too-small', change: 'upgrade-hall' },
      { problem: 'no-pad', change: 'build-pad' },
    ]);
    expect(problems(plan('large'), 100, 'low', { ...all, pad: 1 })).toEqual(['pad-too-small']);
    // The first test rocket needs nothing but a pad, and fits into the first hall.
    expect(checkRocket(jump, 60, 'height', { ...none, pad: 1 })).toEqual([]);
    expect(needsOfRocket(jump)).toEqual([]);
    expect(needsOfRocket(nine)).toEqual(['rocket-engine', 'rocket-stages']);
  });

  it('is too weak when it weighs more than it pushes', () => {
    const lazy: RocketPlan = {
      ...jump,
      stages: [{ engine: 'wren', count: 1, width: 'slim', tank: 3 }],
    };
    expect(problems(lazy, 60, 'height')).toContain('burns-too-long');
    const one = withStage(plan('one-big'), 0, { engine: 'swift', count: 9 });
    expect(problems(one)).toContain('burns-too-long');
  });

  it('costs the sum of its parts, and what the economy of chapter 2 can carry', () => {
    const { engines, stages, rest, total } = priceOfRocket(nine);
    expect(engines + stages + rest).toBeCloseTo(total, 9);
    // SPEC, section 4: a normal job of chapter 2 may cost 7.5 M, satellite and tests included.
    expect(total).toBeGreaterThan(1.5);
    expect(total).toBeLessThan(3);
    expect(priceOfRocket(jump).total).toBeLessThan(0.6);
    // And the milestone 22 M, with two launches and the station.
    expect(priceOfRocket(plan('large-boosted')).total).toBeLessThan(11);
  });

  it('becomes heavier with every litre, and heavier still without pumps', () => {
    expect(tank('swift', 5).propellant).toBeGreaterThan(tank('swift', 3).propellant);
    expect(tank('tern', 3).mass).toBeGreaterThan(tank('swift-long', 3).mass);
    const { mass, dryMass, height } = measureRocket(nine, 200);
    expect(mass).toBeLessThan(PADS[1].holds);
    expect(dryMass).toBeLessThan(mass / 8);
    expect(height).toBeGreaterThan(12);
  });
});

describe('the preview', () => {
  it('knows from one flight about how much the rocket carries', () => {
    for (const { key, plan: one, payload, goal } of SAMPLES) {
      if (goal === 'height') continue;
      const { carries, flight, advice } = previewRocket(one, payload, goal);
      expect(advice, key).toBeNull();
      expect(flight.delivered, key).toBe(true);
      expect(Math.abs(carries / payloadTo(one, goal) - 1), key).toBeLessThan(0.12);
    }
  });

  it('gives the same answer with a hint, only sooner', () => {
    const { lean, flight } = previewRocket(nine, 200, 'low');
    const again = previewRocket(nine, 205, 'low', lean);
    expect(Math.abs(again.flight.margin - flight.margin)).toBeLessThan(60);
    // Even a useless hint does no harm.
    expect(previewRocket(nine, 200, 'low', 0.03).flight.delivered).toBe(true);
  });

  it('shows how high a test rocket flies', () => {
    const first = previewRocket(jump, 60, 'height');
    const second = previewRocket(plan('edge-of-space'), 60, 'height');
    expect(first.flight.highest).toBeGreaterThan(15);
    expect(first.flight.highest).toBeLessThan(100);
    expect(second.flight.highest).toBeGreaterThan(100);
    expect(first.carries).toBe(0);
  });

  it('gives advice that helps', () => {
    const heavy = previewRocket(nine, 450, 'low');
    expect(heavy.flight.delivered).toBe(false);
    expect(heavy.advice?.problem).toBe('too-short');
    const bare = previewRocket({ ...jump, fins: false }, 60, 'height');
    expect(bare.advice).toEqual({ problem: 'tips-over', change: 'add-fins', stage: 0 });
    expect(previewRocket(jump, 60, 'height').advice).toBeNull();
  });

  it('names the broken part before anything else', () => {
    const body = bodyOf(nine, 200);
    const flight = flyRocket(body, goalOf('low'), 0.4, {
      failures: [{ kind: 'explosion', stage: 0, after: 12 }],
    });
    expect(adviceFor(nine, flight)).toEqual({
      problem: 'explosion',
      change: 'fire-on-the-stand',
      stage: 0,
    });
  });
});
