import { describe, expect, it } from 'vitest';
import { REFERENCES } from '../../scripts/rockets.ts';
import { EARTH, STANDARD_GRAVITY } from '../../src/data/bodies.ts';
import { LOOK_TEST_FLIGHT, RENTED_ROCKET } from '../../src/data/rocket.ts';
import { bodyOf, goalOf } from '../../src/game/company/rocket/design.ts';
import type { RocketPlan } from '../../src/game/company/rocket/design.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { ascentAt, planAscent } from '../../src/sim/ascent.ts';
import { dragAt, flyRocket } from '../../src/sim/rocketAscent.ts';
import type { FailureKind, RocketBody, RocketGoal } from '../../src/sim/rocketAscent.ts';
import { massOfRocket, payloadFor, stageSpeeds, totalSpeed } from '../../src/sim/rocketEquation.ts';
import { rocketAt } from '../../src/sim/rocketPath.ts';
import { mostPayload, planLean } from '../../src/sim/rocketSearch.ts';

const sample = (key: string) => {
  const found = SAMPLES.find((one) => one.key === key);
  if (!found) throw new Error(`No sample ${key}.`);
  return found;
};
const low = goalOf('low');
const nine = sample('nine-small');
const small = bodyOf(nine.plan, nine.payload);
const best = planLean(small, low);
const fly = (body: RocketBody, goal: RocketGoal, lean: number) =>
  flyRocket(body, goal, lean, { record: true });
const flight = fly(small, low, best.lean);

describe('the rocket equation', () => {
  it('gives the speed of a single stage', () => {
    const body: RocketBody = { ...small, stages: small.stages.slice(1), fairing: 0, payload: 100 };
    const [only] = body.stages;
    const full = massOfRocket(body);
    const expected =
      (only?.isp ?? 0) * STANDARD_GRAVITY * Math.log(full / (full - (only?.propellant ?? 0)));
    expect(stageSpeeds(body)[0]?.deltaV).toBeCloseTo(expected, 6);
  });

  it('counts boosters like one more engine as long as they burn', () => {
    // The same exhaust speed on both sides: then it only matters what falls away and when.
    const [core, upper] = small.stages;
    if (!core || !upper) throw new Error('Two stages.');
    const booster = {
      count: 2,
      dryMass: 0,
      propellant: 500,
      thrust: 50_000,
      seaThrust: 45_000,
      isp: core.isp,
    };
    const with2 = stageSpeeds({ ...small, boosters: booster })[0]?.deltaV;
    const heavier = { ...core, propellant: core.propellant + 1000 };
    expect(with2).toBeCloseTo(
      stageSpeeds({ ...small, stages: [heavier, upper] })[0]?.deltaV ?? 0,
      6,
    );
  });

  it('finds the payload that uses up a margin', () => {
    const heavier = payloadFor(small, 300);
    expect(totalSpeed({ ...small, payload: heavier })).toBeCloseTo(totalSpeed(small) - 300, 1);
    expect(payloadFor(small, 1e6)).toBeGreaterThan(1e6);
    expect(payloadFor(small, -1e6)).toBe(0);
  });
});

describe('real rockets', () => {
  for (const { name, body, goal, promised, tolerance } of REFERENCES)
    it(`${name}: about ${promised} kg`, () => {
      expect(Math.abs(mostPayload(body, goal) / promised - 1)).toBeLessThan(tolerance);
    });

  it('the rented rocket arrives like in the calculation of chapter 1', () => {
    const { booster, upper, fairing, area, strongestPush } = RENTED_ROCKET;
    const as = (one: typeof booster, sea: number) => ({
      ...one,
      engines: 1,
      seaThrust: one.thrust * sea,
      leastThrottle: 0.4,
      restarts: 0,
      steers: true,
      length: 10,
      middle: 5,
    });
    const body: RocketBody = {
      stages: [as(booster, 1), as(upper, 1)],
      boosters: null,
      payload: LOOK_TEST_FLIGHT.payload,
      fairing,
      length: 25,
      width: Math.sqrt((area * 4) / Math.PI),
      finArea: 0,
      strongestAir: 70,
      strongestPush,
    };
    const goal: RocketGoal = {
      kind: 'orbit',
      perigee: 460,
      apogee: 460,
      latitude: LOOK_TEST_FLIGHT.latitude,
    };
    const old = planAscent(RENTED_ROCKET, LOOK_TEST_FLIGHT);
    const spare =
      upper.isp *
      STANDARD_GRAVITY *
      Math.log(
        (upper.dryMass + LOOK_TEST_FLIGHT.payload + old.propellantLeft) /
          (upper.dryMass + LOOK_TEST_FLIGHT.payload),
      );
    const { flight: now, lean } = planLean(body, goal);
    expect(now.end).toBe('orbit');
    // The simple steering of the new autopilot costs up to 3% of the 9.4 km/s of the whole climb,
    // straight up to 460 km. Its own rockets climb higher than 200 km with a second burn.
    expect(Math.abs(now.margin - spare)).toBeLessThan(290);
    const path = fly(body, goal, lean);
    const [a, b] = [ascentAt(old, 60, 37), rocketAt(path, 60, goal)];
    expect(Math.abs(a.altitude - b.altitude)).toBeLessThan(2);
    expect(Math.abs(a.speed - b.speed)).toBeLessThan(0.05);
  });
});

const energy = ({ x, y, vx, vy }: { x: number; y: number; vx: number; vy: number }) =>
  (vx ** 2 + vy ** 2) / 2 - EARTH.mu / Math.hypot(x, y);
const quiet = flight.samples.filter(({ phase }) => phase === 'orbit');

describe('a climb into orbit', () => {
  it('ends in the wanted orbit, with every sample rocket and the payload it is made for', () => {
    for (const { key, plan, payload, goal } of SAMPLES) {
      const body = bodyOf(plan, payload);
      const target = goalOf(goal);
      const path = fly(body, target, planLean(body, target).lean);
      expect(path.end, key).toBe(goal === 'height' ? 'height' : 'orbit');
      expect(path.delivered, key).toBe(true);
      if (goal === 'transfer') expect(path.orbit?.apogee ?? 0).toBeCloseTo(35_786, -2);
      if (goal === 'low') expect(Math.abs((path.orbit?.perigee ?? 0) - 200)).toBeLessThan(10);
    }
  });

  it('raises a high orbit with a second burn at its highest point', () => {
    const goal = goalOf('high');
    const path = fly(small, goal, planLean(small, goal).lean);
    expect(path.end).toBe('orbit');
    expect(path.events.filter(({ kind }) => kind === 'cutoff')).toHaveLength(2);
    expect(Math.abs((path.orbit?.perigee ?? 0) - 600)).toBeLessThan(15);
    expect(Math.abs((path.orbit?.apogee ?? 0) - 600)).toBeLessThan(15);
  });

  it('never gains energy without an engine', () => {
    const [first, last] = [quiet[0], quiet.at(-1)];
    if (!first || !last) throw new Error('It is in orbit.');
    expect(energy(last) / energy(first)).toBeCloseTo(1, 8);
  });

  it('loses exactly the mass that the engines use and that falls away', () => {
    const last = flight.samples.at(-1);
    const [, upper] = small.stages;
    if (!last || !upper) throw new Error('It has an upper stage.');
    const left = last.mass - upper.dryMass - small.payload;
    expect(left).toBeGreaterThan(0);
    // What is left is what the margin says.
    const speed = upper.isp * STANDARD_GRAVITY * Math.log(last.mass / (last.mass - left));
    expect(Math.abs(speed - flight.margin)).toBeLessThan(5);
  });

  it('has its events in order', () => {
    const kinds = flight.events.map(({ kind }) => kind);
    expect(kinds).toEqual([
      'lift-off',
      'strongest-air',
      'burnout',
      'separation',
      'ignition',
      'fairing-away',
      'cutoff',
      'end',
    ]);
    const times = flight.events.map(({ t }) => t);
    expect(times).toEqual(times.toSorted((a, b) => a - b));
  });

  it('is the same for the same input, recorded or not', () => {
    expect(fly(small, low, best.lean)).toEqual(flight);
    expect(planLean(small, low)).toEqual(best);
    expect(best.flight.margin).toBeCloseTo(flight.margin, 6);
  });

  it('carries less, the higher it goes', () => {
    const [a, b, c] = (['low', 'high', 'polar'] as const).map((key) =>
      mostPayload(small, goalOf(key)),
    );
    expect(a).toBeGreaterThan(b ?? Infinity);
    expect(b).toBeGreaterThan(c ?? Infinity);
    expect(c).toBeGreaterThan(50);
  });

  it('is quick enough to follow the mouse', () => {
    for (let i = 0; i < 30; i++) planLean({ ...small, payload: 150 + i }, low, best.lean);
    const start = performance.now();
    for (let i = 0; i < 40; i++) planLean({ ...small, payload: 150 + i }, low, best.lean);
    // About 2 ms on an idle machine. The rest is for one that runs other tests at the same time.
    expect((performance.now() - start) / 40).toBeLessThan(16);
  });
});

describe('the state between two steps', () => {
  it('has no jumps', () => {
    const end = flight.time;
    let before = rocketAt(flight, 0, low);
    expect(before.altitude).toBeCloseTo(0, 6);
    expect(before.speed).toBeCloseTo(0, 6);
    for (let t = 0.05; t < end; t += 0.05) {
      const now = rocketAt(flight, t, low);
      expect(Math.abs(now.altitude - before.altitude)).toBeLessThan(0.45);
      expect(Math.abs(now.speed - before.speed)).toBeLessThan(0.006);
      expect(Math.abs(now.lean - before.lean)).toBeLessThan(0.03);
      expect(now.downrange).toBeGreaterThanOrEqual(before.downrange - 1e-6);
      before = now;
    }
  });
});

const broken = (kind: FailureKind, stage: number, after: number, body = small) =>
  flyRocket(body, low, best.lean, { record: true, failures: [{ kind, stage, after }] });

describe('how a rocket fails', () => {
  const jump = sample('first-jump');
  const height = goalOf('height');

  it('stays on the pad when it is too weak', () => {
    const weak: RocketBody = { ...small, payload: 12_000 };
    const path = fly(weak, low, 0.1);
    expect(path.end).toBe('no-liftoff');
    expect(path.highest).toBe(0);
  });

  it('tips over without fins and without steering, and flies straight with fins', () => {
    const plan: RocketPlan = { ...jump.plan, fins: false };
    expect(fly(bodyOf(plan, jump.payload), height, 0.03).end).toBe('tipped-over');
    expect(fly(bodyOf(jump.plan, jump.payload), height, 0.03).end).toBe('height');
  });

  it('needs no fins when its engines steer', () => {
    expect(small.finArea).toBe(0);
    expect(flight.end).toBe('orbit');
    const rigid = small.stages.map((one) => ({ ...one, steers: false }));
    expect(fly({ ...small, stages: rigid }, low, best.lean).end).toBe('tipped-over');
  });

  it('breaks in thick air when it is too thin for its speed', () => {
    const path = fly({ ...small, strongestAir: 25 }, low, best.lean);
    expect(path.end).toBe('broke-up');
    const last = path.samples.at(-1);
    expect(last?.pressure).toBeGreaterThan(24);
    expect(last?.t).toBeLessThan(120);
  });

  it('falls back when the propellant ends too early, all the way down', () => {
    const heavy = { ...small, payload: 480 };
    const path = fly(heavy, low, planLean(heavy, low).lean);
    expect(path.end).toBe('fell-back');
    expect(path.margin).toBeLessThan(-100);
    expect(path.orbit).toBeNull();
    expect(['impact', 'burns-up']).toContain(path.events.at(-2)?.kind);
  });

  it('explodes when a combustion chamber bursts', () => {
    const path = broken('explosion', 0, 30);
    expect(path.end).toBe('exploded');
    expect(path.time).toBeCloseTo(30, 6);
    expect(path.failures).toHaveLength(1);
  });

  it('survives the loss of one of nine engines when it carries little, and of the only one never', () => {
    const light = { ...small, payload: 60 };
    const { lean, flight: whole } = planLean(light, low);
    const failures = [{ kind: 'engine-stop', stage: 0, after: 60 }] as const;
    const hurt = flyRocket(light, low, lean, { failures });
    expect(hurt.end).toBe('orbit');
    expect(hurt.margin).toBeLessThan(whole.margin);
    expect(broken('engine-stop', 1, 20, light).end).toBe('fell-back');
  });

  it('comes down when the stages do not come apart', () => {
    expect(broken('stuck-joint', 0, 0).end).toBe('fell-back');
  });

  it('is in orbit for nothing when the fairing does not open', () => {
    const path = broken('stuck-fairing', 0, 0, { ...small, payload: 60 });
    expect(path.end).toBe('orbit');
    expect(path.delivered).toBe(false);
  });

  it('misses the orbit with a confused autopilot', () => {
    const path = broken('drift', 0, 60, { ...small, payload: 60 });
    expect(path.delivered).toBe(false);
  });

  it('loses propellant through a leak', () => {
    expect(broken('leak', 0, 20).margin).toBeLessThan(flight.margin - 100);
  });

  it('never ends in nonsense, whatever is built', () => {
    for (const { plan } of SAMPLES)
      for (const payload of [0, 1000, 20_000])
        for (const goal of ['height', 'low', 'transfer'] as const) {
          const { flight: any, lean } = planLean(bodyOf(plan, payload), goalOf(goal));
          for (const value of [any.margin, any.highest, any.time, lean])
            expect(Number.isFinite(value)).toBe(true);
          if (any.margin >= 0 && goal !== 'height') expect(any.end).toBe('orbit');
        }
  });
});

it('drag is worst at the speed of sound', () => {
  expect(dragAt(1.1)).toBeGreaterThan(dragAt(0.5));
  expect(dragAt(1.1)).toBeGreaterThan(dragAt(3));
  for (let mach = 0; mach < 8; mach += 0.01)
    expect(Math.abs(dragAt(mach + 0.01) - dragAt(mach))).toBeLessThan(0.02);
});
