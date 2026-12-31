import { describe, expect, it } from 'vitest';
import { endTouch, flyTouch, planTouch } from '../../src/game/company/mars/asteroid.ts';
import { bounceAt, endBounce, flyBounce, planBounce } from '../../src/game/company/mars/bounce.ts';
import {
  type DriveEnd,
  type DrivePlan,
  STOPS,
  driveOn,
  planDrive,
} from '../../src/game/company/mars/drive.ts';
import {
  type RoverDesign,
  ROVER,
  ROVER_TOOLS,
  checkRover,
  weighRover,
} from '../../src/game/company/mars/rover.ts';
import { endMars, flyMars, planMars } from '../../src/game/company/rocket/mars.ts';
import { MarsLand } from '../../src/render/mars/heights.ts';
import { createRandom } from '../../src/sim/rng.ts';

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const NONE = { orbiter: false, air: false };
const BOTH = { orbiter: true, air: true };

interface Step {
  readonly next: { readonly crew: string } | null;
  readonly end: { readonly outcome?: string } | null;
}
/** Every way through the questions, or as many of them as `most` allows. */
function paths(
  fly: (said: string[]) => Step & { readonly keys: readonly string[] },
  most = 1000,
): string[][] {
  const open: string[][] = [[]];
  const over: string[][] = [];
  while (open.length > 0 && over.length < most) {
    const said = open.pop() ?? [];
    const { next, end, keys } = fly(said);
    // Always exactly one of the two.
    expect(Boolean(next)).not.toBe(Boolean(end));
    if (end) over.push(said);
    else for (const key of keys) open.push([...said, key]);
    if (next) expect(keys).toContain(next.crew);
  }
  return over;
}

describe('a landing on Mars with scouts', () => {
  it('hides the same with and without them, and shows it better with them', () => {
    const wrong = { none: 0, both: 0, windNone: 0, windBoth: 0 };
    for (const seed of SEEDS) {
      let thrown = 0;
      const plan = (known?: typeof NONE) => {
        const random = createRandom(seed);
        thrown = 0;
        return planMars(() => {
          thrown += 1;
          return random();
        }, known);
      };
      const [trial, times] = [plan(), thrown];
      const none = plan(NONE);
      expect(thrown).toBe(times);
      const both = plan(BOTH);
      expect(trial.forecast).toBeUndefined();
      for (const one of [none, both]) {
        expect(copy(one)).toEqual(one);
        expect(one.wind).toEqual(trial.wind);
        expect(one.air).toBe(trial.air);
        expect(one.swing.speed).toBe(trial.swing.speed);
      }
      const says = ({ air, feels }: typeof none) =>
        feels === (air < 0.91 ? 'thin' : air > 1.05 ? 'thick' : 'right');
      wrong.none += says(none) ? 0 : 1;
      wrong.both += says(both) ? 0 : 1;
      wrong.windNone += Math.abs((none.forecast?.river ?? 0) - none.wind.river);
      wrong.windBoth += Math.abs((both.forecast?.river ?? 0) - both.wind.river);
    }
    expect(wrong.both).toBeLessThan(wrong.none);
    expect(wrong.both).toBeLessThan(SEEDS.length * 0.12);
    expect(wrong.windBoth).toBeLessThan(wrong.windNone / 3);
  });

  it('does not tell by its numbers what will go wrong', () => {
    const plan = planMars(createRandom(5), BOTH);
    const options = (['lines', 'shield', 'radar', 'swing'] as const).map(
      (surprise) => flyMars({ ...plan, surprise }, ['plain']).next?.options,
    );
    for (const one of options) expect(one).toEqual(options[0]);
  });

  it('goes on by itself when nobody answers', () => {
    for (const seed of SEEDS.slice(0, 8))
      expect(endMars(planMars(createRandom(seed), NONE), ['river']).site).toBe('river');
  });
});

const bounce = (plan: ReturnType<typeof planBounce>) => (said: string[]) => {
  const flight = flyBounce(plan, said);
  return { ...flight, keys: flight.next?.options.map(({ key }) => key) ?? [] };
};
describe('a small craft on airbags', () => {
  it('always comes to an end, the same one after a reload', () => {
    for (const seed of SEEDS.slice(0, 6)) {
      const plan = planBounce(createRandom(seed), seed % 2 === 0, NONE);
      for (const said of paths(bounce(plan))) {
        const { end, hops, path } = flyBounce(plan, said);
        expect(endBounce(copy(plan), said)).toEqual(end);
        expect(end?.fall).toBeGreaterThan(15);
        expect(end?.fall).toBeLessThan(34);
        expect(hops.length).toBe(end?.bounces);
        expect(path.at(-1)?.h).toBeCloseTo(0, 6);
        // Each hop is lower than the one before, and the craft never jumps from one to the next.
        hops.forEach((hop, i) => expect(hop.high).toBeLessThan(hops[i - 1]?.high ?? 40));
        const flight = flyBounce(plan, said);
        let widest = 0;
        let before = bounceAt(flight, 0);
        for (let s = 0; s < 60; s += 0.05) {
          const now = bounceAt(flight, s);
          widest = Math.max(widest, Math.hypot(now.x - before.x, now.h - before.h));
          before = now;
        }
        expect(widest).toBeLessThan(1.2);
      }
    }
  });

  it('does not change what was seen when another answer comes', () => {
    for (const seed of SEEDS.slice(0, 6)) {
      const plan = planBounce(createRandom(seed), false, NONE);
      const before = flyBounce(plan, ['river']).path;
      const after = flyBounce(plan, ['river', 'high']).path;
      expect(after.slice(0, before.length)).toEqual(before);
    }
  });

  it('is worth reading the signs, and easier with scouts', () => {
    const good = (known: typeof NONE, reads: boolean) => {
      let all = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const plan = planBounce(createRandom(seed * 7919), false, known);
        const [bags, roll] = [flyBounce(plan, ['plain']).next?.sign, 'stop'];
        const said = ['plain', reads ? (bags === 'gusts' ? 'high' : 'low') : 'low'];
        const sign = flyBounce(plan, said).next?.sign;
        said.push(reads && sign === 'hollow-here' ? 'roll' : roll);
        if (endBounce(plan, said).outcome === 'success') all += 1 / 60;
      }
      return all;
    };
    expect(good(NONE, true)).toBeGreaterThan(0.72);
    expect(good(NONE, true)).toBeLessThan(0.95);
    expect(good(BOTH, true)).toBeGreaterThan(good(NONE, true));
    expect(good(NONE, true)).toBeGreaterThan(good(NONE, false) + 0.1);
  });
});

describe('the visit to an asteroid', () => {
  it('ends on every way, and is only lost after a warning', () => {
    let lost = 0;
    for (const seed of SEEDS) {
      const plan = planTouch(createRandom(seed), 0.5);
      const over = paths((said) => {
        const flight = flyTouch(plan, said);
        return { ...flight, keys: flight.next?.options.map(({ key }) => key) ?? [] };
      });
      expect(over).toHaveLength(8);
      for (const said of over) {
        const { end, path } = flyTouch(plan, said);
        expect(endTouch(copy(plan), said)).toEqual(end);
        path.forEach(({ t, h }, i) => {
          expect(t).toBeGreaterThanOrEqual(path[i - 1]?.t ?? 0);
          expect(h).toBeLessThanOrEqual(120);
        });
        if (end?.outcome !== 'lost') continue;
        lost += 1;
        expect(said[2]).toBe('long');
        expect(flyTouch(plan, said.slice(0, 2)).next?.sign).toBe('sinking');
      }
    }
    expect(lost).toBeGreaterThan(0);
  });

  it('gives more to a team that reads the signs', () => {
    let [reads, silent] = [0, 0];
    for (let seed = 1; seed <= 400; seed++) {
      const plan = planTouch(createRandom(seed * 7919), 0.5);
      const where = flyTouch(plan, []).next?.sign === 'pond-loose' ? 'ridge' : 'pond';
      const speed = flyTouch(plan, [where]).next?.sign === 'crust' ? 'firm' : 'slow';
      if (endTouch(plan, [where, speed, 'short']).outcome === 'success') reads += 1 / 400;
      if (endTouch(plan, []).outcome === 'success') silent += 1 / 400;
    }
    expect(reads).toBeGreaterThan(0.78);
    expect(reads).toBeGreaterThan(silent + 0.08);
  });
});

const rover = (more: Partial<RoverDesign> = {}): RoverDesign => ({
  name: 'Test',
  size: 'large',
  wheels: 'soft',
  power: 'sun',
  tools: ['drill', 'camera'],
  ...more,
});

describe('the rover on the drawing board', () => {
  it('says what is wrong with it', () => {
    expect(checkRover(rover())).toEqual([]);
    expect(checkRover(rover({ name: ' ', tools: [] }))).toEqual(['name', 'no-tool']);
    expect(checkRover(rover({ size: 'small' }))).toEqual(['too-many']);
    expect(checkRover(rover({ tools: ['lamp', 'lamp'] }))).toEqual(['twice']);
  });
  it('has a price for every choice, and no choice that is better in everything', () => {
    const { wheels, power, size } = ROVER;
    expect(weighRover(rover()).mass).toBeGreaterThan(weighRover(rover({ size: 'small' })).mass);
    expect(size.large.pace).toBeLessThan(size.small.pace);
    expect(size.large.cost).toBeGreaterThan(size.small.cost);
    expect(wheels.soft.wear).toBeGreaterThan(wheels.hard.wear);
    expect(wheels.soft.sinks).toBeLessThan(wheels.hard.sinks);
    expect(power.nuclear.gives).toBeLessThan(power.sun.gives);
    expect(power.nuclear.dusty).toBeGreaterThan(power.sun.dusty);
    expect(new Set(ROVER_TOOLS.map((tool) => ROVER.tools[tool].finds)).size).toBe(5);
  });
});

const planOf = (seed: number, more: Partial<Parameters<typeof planDrive>[1]> = {}) =>
  planDrive(createRandom(seed * 7919), {
    site: 'river',
    design: rover(),
    skill: 0.6,
    health: 0.9,
    orbiter: true,
    ...more,
  });
/** Drives by chance to the end. */
const drive = (plan: DrivePlan, seed: number) => {
  const random = createRandom(seed + 900);
  const said: string[] = [];
  for (;;) {
    const state = driveOn(plan, said);
    if (state.end) return { said, state, end: state.end };
    if (!state.next) throw new Error('Neither a question nor an end.');
    const { ways, crew } = state.next;
    const right = ways.every(
      ({ chance, days: lasts }) =>
        chance >= 0 && chance <= 1 && lasts >= 1 && Number.isInteger(lasts),
    );
    if (!right || ways.length < 2 || ways.length > 3 || !ways.some(({ key }) => key === crew))
      throw new Error(`Bad ways: ${JSON.stringify(ways)}`);
    said.push(ways[Math.floor(random() * ways.length)]?.key ?? '');
  }
};
const days = ({ days: all }: DriveEnd) => all;
const learned = (end: DriveEnd) => end.learned;
const mean = (more: Parameters<typeof planOf>[1], value: (end: DriveEnd) => number) => {
  let all = 0;
  for (let seed = 1; seed <= 300; seed++) all += value(drive(planOf(seed, more), seed).end);
  return all / 300;
};

describe('the drive along the old river', () => {
  const drives = Array.from({ length: 300 }, (_, i) => {
    const site = (['river', 'plain', 'dunes'] as const)[i % 3] ?? 'river';
    const plan = planOf(i + 1, { site, orbiter: i % 2 === 0, health: (i % 5) / 4 });
    return { plan, ...drive(plan, i) };
  });

  it('always arrives at the stone, after five to nine orders', () => {
    for (const { plan, said, state, end } of drives) {
      expect(said.length).toBeGreaterThanOrEqual(5);
      expect(said.length).toBeLessThanOrEqual(9);
      expect(end.finds.at(-1)).toBe('water-stone');
      expect(new Set(end.finds).size).toBe(end.finds.length);
      expect(driveOn(copy(plan), said)).toEqual(copy(state));
      expect(end.days).toBe(state.legs.reduce((all, leg) => all + leg.days, 0));
      for (const { battery, wheels } of state.legs) {
        expect(battery).toBeGreaterThan(0);
        expect(battery).toBeLessThanOrEqual(1);
        expect(wheels).toBeGreaterThan(0);
        expect(wheels).toBeLessThanOrEqual(1);
      }
    }
  });

  it('never changes what has already been driven', () => {
    for (const { plan, said, state } of drives.slice(0, 40))
      said.forEach((_, i) => {
        const { legs, next } = driveOn(plan, said.slice(0, i));
        expect(legs).toEqual(state.legs.slice(0, i));
        expect(next?.stop).toBe(state.legs[i]?.stop);
      });
  });

  it('drives one line without gaps, over ground that a rover can climb', () => {
    const land = new MarsLand('river', []);
    for (const { state } of drives.slice(0, 60)) {
      let at = STOPS[0];
      for (const { line, ask } of state.legs) {
        expect(line[0]).toEqual(at);
        at = line.at(-1);
        let long = 0;
        line.forEach(([x, z], i) => {
          const before = line[i - 1];
          if (before) long += Math.hypot(x - before[0], z - before[1]);
          const [, up] = land.normalAt(x, z, 2);
          expect((Math.acos(up) * 180) / Math.PI).toBeLessThan(20);
        });
        if (ask === 'drill') continue;
        expect(long).toBeGreaterThan(40);
        expect(long).toBeLessThan(160);
      }
      expect(at?.[0]).toBeCloseTo((STOPS.at(-1)?.[0] ?? 0) + 3, 6);
    }
  });

  it('says honestly how likely a way goes well', () => {
    // All ways together: as many go well as the numbers on the screen have said.
    const sums = new Map<string, [said: number, went: number, times: number]>();
    for (let seed = 1; seed <= 1500; seed++) {
      const { state, said } = drive(planOf(seed), seed);
      said.forEach((key, i) => {
        const { next } = driveOn(state.plan, said.slice(0, i));
        const leg = state.legs[i];
        if (!next) return;
        const sum = sums.get(`${next.ask} ${key}`) ?? [0, 0, 0];
        sum[0] += next.ways.find((way) => way.key === key)?.chance ?? 0;
        sum[1] += leg?.well ? 1 : 0;
        sum[2] += 1;
        sums.set(`${next.ask} ${key}`, sum);
      });
    }
    for (const [key, [says, went, times]] of sums)
      if (times > 150) expect(Math.abs(says - went) / times, key).toBeLessThan(0.09);
  });

  it('says on every single stop how likely it is, storm and all, with a mast and without one', () => {
    for (const tools of [
      ['drill', 'camera'],
      ['drill', 'air'],
    ] as const) {
      const sums = new Map<string, [said: number, went: number, times: number]>();
      for (let seed = 1; seed <= 6000; seed++) {
        const plan = planOf(seed, { design: rover({ tools: [...tools] }) });
        const { state, said } = drive(plan, seed);
        said.forEach((key, i) => {
          const { next } = driveOn(plan, said.slice(0, i));
          if (next?.ask !== 'way') return;
          const known = next.dust === null ? 'no mast' : next.dust ? 'dust' : 'no dust';
          const name = `${key} at ${String(next.stop)}, ${known}`;
          const sum = sums.get(name) ?? [0, 0, 0];
          sum[0] += next.ways.find((way) => way.key === key)?.chance ?? 0;
          sum[1] += state.legs[i]?.well ? 1 : 0;
          sum[2] += 1;
          sums.set(name, sum);
        });
      }
      for (const [key, [says, went, times]] of sums)
        if (times > 300) expect(Math.abs(says - went) / times, key).toBeLessThan(0.05);
    }
  });

  it('has a good answer when the mast smells dust', () => {
    let met = 0;
    let saved = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const plan = planOf(seed, { design: rover({ tools: ['drill', 'air'] }) });
      const said: string[] = [];
      let { next } = driveOn(plan, said);
      while (next && next.dust !== true) {
        said.push(next.crew);
        ({ next } = driveOn(plan, said));
      }
      if (!next) continue;
      met += 1;
      const sleep = next.ways.find(({ key }) => key === 'sleep');
      expect(sleep).toMatchObject({ chance: 1 });
      expect(next.crew).toBe('sleep');
      for (const way of next.ways) if (way !== sleep) expect(way.chance).toBe(0);
      const waited = driveOn(plan, [...said, 'sleep']);
      const leg = waited.legs.at(-1);
      expect(leg).toMatchObject({ well: true, trouble: null, ask: 'storm', key: 'sleep' });
      // Seldom the mast says thick and it is thin, and then it is over sooner.
      expect(leg?.days).toBeLessThanOrEqual(sleep?.worst ?? sleep?.days ?? 0);
      // Against somebody who drives into it and sleeps half way.
      const into = driveOn(plan, [...said, 'short', 'sleep']);
      saved += into.days - waited.days;
    }
    expect(met).toBeGreaterThan(200);
    expect(saved / met).toBeGreaterThanOrEqual(0);
  });

  it('rewards a whole craft, an orbiter, a practised driver and the right tool', () => {
    expect(mean({ orbiter: true }, days)).toBeLessThan(mean({ orbiter: false }, days) - 2);
    expect(mean({ skill: 1 }, days)).toBeLessThan(mean({ skill: 0 }, days));
    expect(mean({ health: 1 }, days)).toBeLessThan(mean({ health: 0 }, days));
    expect(mean({ site: 'river' }, days)).toBeLessThan(mean({ site: 'plain' }, days));
    expect(mean({}, learned)).toBeGreaterThan(
      mean({ design: rover({ tools: ['camera', 'air'] }) }, learned),
    );
  });
  it('tells different stories', () => {
    const stories = drives.map(({ end }) => end.finds.toSorted().join());
    expect(new Set(stories).size).toBeGreaterThan(20);
    const all = new Set(drives.flatMap(({ end }) => end.finds));
    expect(all.size).toBe(8);
  });
});
