import { describe, expect, it } from 'vitest';
import {
  COMING_BACK,
  type ComebackChoice,
  type ComebackEnd,
  type ComebackLessons,
  type ComebackPlan,
  NO_TRIES,
  comebackChoices,
  endComeback,
  gripAfter,
  learnFrom,
  overhauled,
  payloadsOf,
  planComeback,
  priceOfFirst,
  readyAgain,
  riskOfUse,
  rocketThatReturns,
  stageAfter,
  tooOld,
} from '../../src/game/company/rocket/comeback.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { PERFECT, type ReturnPlace, flyBack, orderReturn } from '../../src/sim/boosterReturn.ts';
import { createRandom } from '../../src/sim/rng.ts';

const rocket = rocketThatReturns(COMING_BACK, 2200, 'low', 'field');
if (!rocket) throw new Error('This rocket was made for coming back.');
const base = {
  stage: rocket.stage,
  start: rocket.start,
  places: ['field', 'ship'] as readonly ReturnPlace[],
  worth: priceOfFirst(COMING_BACK),
};
const GOOD: ComebackPlan = {
  ...planComeback(createRandom(1), base),
  wind: { field: 2, ship: 3 },
  sea: 'calm',
  sign: 'green',
  fault: null,
  luck: PERFECT,
  slope: 0,
};
const field: ComebackChoice = { place: 'field', end: 'land' };
const ship: ComebackChoice = { place: 'ship', end: 'land' };

const changed = (change: Partial<ComebackPlan>) => endComeback({ ...GOOD, ...change }, ship);
/** The share of the tries that end well. */
const lands = (lessons: ComebackLessons) => {
  const random = createRandom(7);
  let good = 0;
  for (let i = 0; i < 40; i++)
    if (endComeback(planComeback(random, base, lessons), ship).outcome !== 'lost') good++;
  return good / 40;
};

describe('a first stage that comes back', () => {
  it('costs payload: about a fifth for the ship and two fifths for the field, as for Falcon 9', () => {
    const { thrown, ship: sea, field: coast } = payloadsOf(COMING_BACK, 'low');
    expect(sea / thrown).toBeGreaterThan(0.7);
    expect(sea / thrown).toBeLessThan(0.87);
    expect(coast / thrown).toBeGreaterThan(0.5);
    expect(coast / thrown).toBeLessThan(0.7);
  }, 30000);

  it('has enough to land with whatever was kept for it, for every payload and both places', () => {
    const plans = [COMING_BACK, ...SAMPLES.map(({ plan }) => plan)];
    let tried = 0;
    for (const payload of [400, 1200, 2000])
      for (const place of ['ship', 'field'] as const)
        for (const plan of plans) {
          const found = rocketThatReturns(plan, payload, 'low', place);
          if (!found) continue;
          const orders = orderReturn(found.stage, found.start, place);
          if (!orders) throw new Error('No way back.');
          const flight = flyBack(found.stage, found.start, orders);
          expect(flight).toMatchObject({ end: 'down', dry: false });
          expect(flight.touchdown.sinks).toBeLessThan(5);
          tried++;
        }
    expect(tried).toBeGreaterThan(10);
  }, 60_000);

  it('is nothing for a rocket with one stage', () => {
    const jump = SAMPLES.find(({ key }) => key === 'first-jump');
    if (!jump) throw new Error('No sample.');
    expect(rocketThatReturns(jump.plan, 60, 'height', 'ship')).toBeNull();
  });

  it('throws all dice at once, always the same number of them, and is plain data', () => {
    for (const seed of [1, 2, 3, 4]) {
      let [count, other] = [0, 0];
      const random = createRandom(seed);
      const plan = planComeback(() => (count++, random()), base);
      planComeback(() => (other++, 0.999), base, { tries: 4, landed: 1, seen: ['fins'] });
      expect(count).toBe(other);
      const saved = JSON.parse(JSON.stringify(plan)) as ComebackPlan;
      expect(saved).toEqual(plan);
      expect(endComeback(saved, ship)).toEqual(endComeback(plan, ship));
    }
  });

  it('asks where to, and then whether to land or to save the place', () => {
    const first = comebackChoices(GOOD);
    if (first?.ask !== 'place') throw new Error('It has to ask for the place first.');
    const [coast, sea] = first.options;
    // The way home takes more propellant.
    expect(coast?.spare).toBeLessThan(sea?.spare ?? 0);
    const second = comebackChoices(GOOD, { place: 'ship' });
    if (second?.ask !== 'end') throw new Error('It has to ask for the end next.');
    expect(second.stands).toBeGreaterThan(second.wind);
    expect(comebackChoices(GOOD, ship)).toBeNull();
    expect(comebackChoices({ ...GOOD, places: ['ship'] })?.ask).toBe('end');
  });

  it('stands on a good day, at both places', () => {
    for (const choice of [field, ship]) expect(endComeback(GOOD, choice).story).toBe('landed');
  });

  it('fails for the reasons that are there', () => {
    const luck = { ...PERFECT, heave: 0.2 };
    expect(changed({ fault: 'leg' })).toMatchObject({ story: 'leg', cause: 'leg' });
    expect(changed({ fault: 'spark', luck: { ...luck, dark: true } })).toMatchObject({
      story: 'dark',
      cause: 'spark',
    });
    expect(changed({ fault: 'valve', luck: { ...luck, sticky: 2.4 } }).outcome).not.toBe('success');
    expect(changed({ luck: { ...luck, drift: 40 } })).toMatchObject({
      story: 'missed',
      cause: 'clumsy',
      repair: { price: 0 },
    });
    expect(changed({ luck: { ...luck, bias: 6 } }).story).toBe('fast');
    expect(changed({ slope: 0.9 }).cause).toBe('sea');
  });

  it('gives up the stage to save the ship, without any repair', () => {
    const end = endComeback(GOOD, { place: 'ship', end: 'aside' });
    expect(end).toMatchObject({ outcome: 'lost', story: 'aside', repair: { price: 0, days: 0 } });
    expect(Math.abs(end.touchdown.miss)).toBeGreaterThan(20);
  });

  it('gets better with every try, visibly', () => {
    const first = lands(NO_TRIES);
    const third = lands({ tries: 3, landed: 1, seen: ['fins', 'valve'] });
    const eighth = lands({ tries: 8, landed: 5, seen: ['fins', 'valve', 'leg', 'spark'] });
    expect(first).toBeLessThan(0.25);
    expect(third).toBeGreaterThan(first + 0.2);
    expect(eighth).toBeGreaterThan(0.8);
    expect(gripAfter({ ...NO_TRIES, tries: 5 })).toBeGreaterThan(gripAfter(NO_TRIES));
  }, 30000);

  it('learns from a loss as well as from a landing', () => {
    const plan: ComebackPlan = { ...GOOD, fault: 'leg' };
    const end = endComeback(plan, ship);
    const after = learnFrom(NO_TRIES, plan, end);
    expect(after).toEqual({ tries: 1, landed: 0, seen: ['leg'] });
    expect(learnFrom(after, plan, end).seen).toEqual(['leg']);
    expect(learnFrom(after, GOOD, endComeback(GOOD, ship)).landed).toBe(1);
  });

  it('flies again for a tenth of its price, and gets riskier until it is overhauled', () => {
    const good = { outcome: 'success' } as ComebackEnd;
    const once = stageAfter(null, good);
    if (!once) throw new Error('It stands there.');
    const worth = priceOfFirst(COMING_BACK);
    expect(readyAgain(COMING_BACK, once, false).price / worth).toBeCloseTo(0.1, 2);
    let stage = once;
    for (let i = 0; i < 4; i++) stage = stageAfter(stage, good) ?? stage;
    expect(stage.flights).toBe(5);
    expect(riskOfUse(stage)).toBeGreaterThan(riskOfUse(once));
    expect(readyAgain(COMING_BACK, stage, false).days).toBeGreaterThan(
      readyAgain(COMING_BACK, once, false).days,
    );
    expect(riskOfUse(overhauled(stage))).toBe(1);
    expect(overhauled(stage).flights).toBe(5);
    const hard = stageAfter(null, { outcome: 'partial' });
    if (!hard) throw new Error('It stands there.');
    expect(readyAgain(COMING_BACK, hard, false).price).toBeGreaterThan(
      readyAgain(COMING_BACK, once, false).price,
    );
    expect(stageAfter(once, { outcome: 'lost' })).toBeNull();
    expect(tooOld({ flights: 12, since: 0 })).toBe(true);
  });
});
