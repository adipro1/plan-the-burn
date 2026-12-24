import { describe, expect, it } from 'vitest';
import { ROCKET_FAULTS, STAND } from '../../src/data/company/rockets.ts';
import { bodyOf, goalOf } from '../../src/game/company/rocket/design.ts';
import {
  engineLesson,
  rocketChance,
  rocketRisks,
  showFaults,
  stillThere,
  testedWith,
  throwFaults,
} from '../../src/game/company/rocket/faults.ts';
import type { RocketFault } from '../../src/game/company/rocket/faults.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { fire, learnFrom, standOffer } from '../../src/game/company/rocket/stand.ts';
import { flyRocket } from '../../src/sim/rocketAscent.ts';
import { planLean } from '../../src/sim/rocketSearch.ts';
import { createRandom } from '../../src/sim/rng.ts';

const found = SAMPLES.find(({ key }) => key === 'nine-small');
if (!found) throw new Error('No sample.');
const { plan } = found;
const risks = rocketRisks(plan);
const every = testedWith({ shaking: 'normal', vacuum: 'normal', firing: 'normal' });

describe('hidden faults', () => {
  it('sit in every single engine', () => {
    const engines = risks.filter(({ part }) => part === 'swift');
    expect(new Set(engines.map(({ unit }) => unit)).size).toBe(9);
    for (const { kind, test, likely, chance } of risks) {
      expect(ROCKET_FAULTS[kind]?.test).toBe(test);
      expect(likely).toBeGreaterThan(0);
      expect(likely * chance).toBeLessThan(0.3);
    }
  });

  it('become rarer with experience and with proven rockets', () => {
    const sum = (list: typeof risks) => list.reduce((all, { likely }) => all + likely, 0);
    const wise = rocketRisks(plan, {
      engines: { swift: { fired: 5, exploded: 1, flown: 3 } },
      flown: 3,
    });
    expect(sum(wise)).toBeLessThan(sum(risks) / 2);
    expect(sum(rocketRisks(plan, undefined, 1.3))).toBeGreaterThan(sum(risks));
    expect(engineLesson({ fired: 999, exploded: 9, flown: 99 })).toBe(STAND.lesson.least);
  });

  it('come from the dice and from nothing else', () => {
    const once = throwFaults(risks, createRandom(7));
    expect(throwFaults(risks, createRandom(7))).toEqual(once);
    const shown = showFaults(once, createRandom(8));
    expect(showFaults(once, createRandom(8))).toEqual(shown);
    // A repair changes nothing about the other faults.
    const [first, ...rest] = once;
    if (!first) return;
    const repaired = showFaults([{ ...first, found: true }, ...rest], createRandom(8));
    expect(shown).toEqual(expect.arrayContaining(repaired));
  });

  it('are less likely after a test that found nothing, but still possible', () => {
    expect(stillThere(0.5, 0.65)).toBeCloseTo(0.175 / 0.675, 9);
    expect(stillThere(0.3, 0)).toBe(0.3);
  });
});

describe('the chance of a flight', () => {
  it('is a real question without tests, and a good bet with all of them', () => {
    const [low, high] = rocketChance(plan, 200, 'low', risks);
    const [better, best] = rocketChance(plan, 200, 'low', risks, every);
    expect(low).toBeGreaterThan(0.3);
    expect(high).toBeLessThan(0.8);
    expect(better).toBeGreaterThan(low);
    expect(best).toBeGreaterThan(high);
    expect(best).toBeLessThan(0.95);
    expect(best - better).toBeLessThan(high - low);
  });

  it('is nothing for a rocket that cannot do it at all', () => {
    expect(rocketChance(plan, 480, 'low', risks)).toEqual([0, 0]);
  });

  it('is better with less on board, because nine engines can lose one', () => {
    const light = rocketChance(plan, 40, 'low', risks);
    const full = rocketChance(plan, 270, 'low', risks);
    expect(light[0]).toBeGreaterThan(full[0]);
  });

  it('holds when a thousand rockets really fly', () => {
    const payload = 200;
    const body = bodyOf(plan, payload);
    const goal = goalOf('low');
    const { lean } = planLean(body, goal);
    const dice = createRandom(2026);
    let good = 0;
    const flights = 1000;
    for (let i = 0; i < flights; i++) {
      const failures = showFaults(throwFaults(risks, dice), dice);
      if (failures.length === 0 || flyRocket(body, goal, lean, { failures }).delivered) good++;
    }
    const [low, high] = rocketChance(plan, payload, 'low', risks);
    expect(good / flights).toBeGreaterThan(low);
    expect(good / flights).toBeLessThan(high);
  });
});

const always = () => 0;

const never = () => 0.999;

const crack: RocketFault = {
  kind: 'cracked-chamber',
  part: 'swift',
  chance: 0.5,
  stage: 0,
  unit: 3,
  found: false,
};

const count = (how: 'normal' | 'hard') => {
  const dice = createRandom(3);
  let caught = 0;
  let broke = 0;
  for (let i = 0; i < 1000; i++) {
    const { result } = fire(plan, [crack], { stage: 0, unit: 3, how }, dice) ?? {};
    caught += result?.found.length ?? 0;
    broke += result?.broke ? 1 : 0;
  }
  return { caught, broke };
};

describe('the test stand', () => {
  const others: RocketFault[] = [
    { ...crack, unit: 4 },
    { ...crack, kind: 'leaking-valve', part: 'tank', unit: 0 },
    { ...crack, stage: 1, unit: 0 },
  ];

  it('blows up a weak engine on the ground, and it never flies', () => {
    const fired = fire(plan, [crack, ...others], { stage: 0, unit: 3, how: 'normal' }, always);
    expect(fired?.result.end).toBe('exploded');
    expect(fired?.result.found).toEqual([{ ...crack, found: true }]);
    expect(fired?.faults.map((one) => one.found)).toEqual([true, false, false, false]);
    const offer = standOffer(plan, { stage: 0, unit: 3, how: 'normal' });
    expect(fired?.result.price).toBeCloseTo((offer?.price ?? 0) + (offer?.risk ?? 0), 9);
    expect(fired?.result.days).toBe(STAND.days + STAND.mend.days);
  });

  it('finds nothing with bad luck, and then says only that', () => {
    const fired = fire(plan, [crack], { stage: 0, unit: 3, how: 'normal' }, never);
    expect(fired?.result.end).toBe('clean');
    expect(fired?.faults).toEqual([crack]);
  });

  it('looks at all engines of a stage together, but not at another stage', () => {
    const fired = fire(plan, [crack, ...others], { stage: 0, how: 'normal' }, always);
    expect(fired?.faults.map((one) => one.found)).toEqual([true, true, false, false]);
    const one = standOffer(plan, { stage: 0, unit: 0, how: 'normal' });
    const whole = standOffer(plan, { stage: 0, how: 'normal' });
    expect(whole?.price).toBeLessThan((one?.price ?? 0) * 9);
  });

  it('finds more when it is hard, but can break what was fine', () => {
    expect(count('normal').caught).toBeCloseTo(650, -2);
    expect(count('hard').caught).toBeGreaterThan(880);
    expect(count('normal').broke).toBe(0);
    expect(count('hard').broke).toBeGreaterThan(5);
  });

  it('refuses what is not there', () => {
    expect(standOffer(plan, { stage: 5, how: 'normal' })).toBeNull();
    expect(fire(plan, [], { stage: 1, unit: 1, how: 'normal' }, always)).toBeNull();
  });

  it('teaches with every firing, and most with an explosion', () => {
    const calm = learnFrom(undefined, { end: 'clean' });
    const loud = learnFrom(undefined, { end: 'exploded' });
    expect(calm).toEqual({ fired: 1, exploded: 0, flown: 0 });
    expect(engineLesson(loud)).toBeLessThan(engineLesson(calm));
  });
});
