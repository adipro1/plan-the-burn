import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FAULTS } from '../../src/data/company/faults.ts';
import { copyDesign, saveDesign } from '../../src/game/company/design.ts';
import { advance } from '../../src/game/company/engine.ts';
import { flightHandlers, launch, launchOffer, nextRocket } from '../../src/game/company/flight.ts';
import { shopHandlers } from '../../src/game/company/shop.ts';
import type { Company, Craft, FlightReport, TestKind } from '../../src/game/company/state.ts';
import {
  runTest,
  startCraft,
  successRange,
  workshopHandlers,
} from '../../src/game/company/workshop.ts';
import { companyTextC } from '../../src/text/company-c.ts';
import { basics, firstFlight, must, refusal, signed, start } from './company-c-help.ts';

const calls = vi.hoisted(() => ({
  settle: vi.fn((_company: unknown, _contract: number, outcome: string) =>
    outcome === 'success' ? 3.5 : outcome === 'partial' ? 1 : 0,
  ),
  learn: vi.fn(),
  useData: vi.fn(),
}));
vi.mock('../../src/game/company/people.ts', () => ({
  strength: () => 1,
  careful: () => 1,
  salaries: () => 0,
  learn: calls.learn,
}));
vi.mock('../../src/game/company/contracts.ts', () => ({
  settle: calls.settle,
  progress: () => ({ done: 0, needed: 1 }),
  legOf: () => 0,
  stakeOf: () => 0,
  clientLends: (state: Company, _: number, price: number) => (state.money >= price ? 0 : null),
  borrow: () => undefined,
  rethinkOffers: () => undefined,
}));
vi.mock('../../src/game/company/research.ts', () => ({
  useData: calls.useData,
  knows: () => true,
}));
vi.mock('../../src/data/company/missions.ts', async (original) => {
  const real = await original<typeof import('../../src/data/company/missions.ts')>();
  return {
    ...real,
    findMission: (key: string) => ({
      ...real.findMission(key),
      // A plain photo job, so that these flights are about the flight and not about the parts.
      ...(key === 'earth-photos' && { legs: undefined, equipment: ['radio', 'camera'] }),
      ownIncome: key === 'earth-photos' ? 0.1 : null,
      lifeDays: 900,
    }),
  };
});
beforeEach(() => vi.clearAllMocks());

const handlers = { ...shopHandlers, ...workshopHandlers, ...flightHandlers };
const centre = { id: 902, kind: 'tests', plot: 1, level: 3, works: null } as const;
const craftOf = (company: Company): Craft => company.crafts[0]!;

/** A finished craft, with the design under two names. */
function built(
  parts: Record<string, string>,
  mission: string,
  dice = 1,
  flown = 0,
  reports: FlightReport[] = [],
): Company {
  let company = start({ dice, reports, contracts: [signed(500, mission)] });
  company.buildings.push({ ...centre });
  company = must(company, saveDesign('Echo', 'small-satellite', parts));
  company.designs[0]!.flown = flown;
  company = must(company, copyDesign(company.designs[0]!.id, 'Echo again'));
  company = must(company, startCraft(company.designs[0]!.id, 500));
  return advance(company, 200, handlers);
}
const photo = { ...basics, 'instrument-1': 'wide-camera' };
const eye = () => built(photo, 'earth-photos');

const go = (company: Company, insured = false) =>
  must(company, launch(craftOf(company).id, { insured }));
const fly = (company: Company, insured = false) => advance(go(company, insured), 1000, handlers);

/** The craft with exactly one hidden fault, which certainly shows. */
function withFault(company: Company, kind: string, found = false): Company {
  craftOf(company).faults = [{ kind, part: 'rod-antenna', chance: 1, found }];
  return company;
}

describe('the launch', () => {
  it('costs a place on the rocket and a rented control room, and waits for the rocket', () => {
    const before = eye();
    const after = go(before);
    expect(before.money - after.money).toBeCloseTo(0.8 + 0.2);
    expect(craftOf(after)).toMatchObject({ stage: 'waiting', until: nextRocket(before) });
    expect(nextRocket(before)).toBeGreaterThan(before.day);
    expect(advance(after, nextRocket(before) - 1, handlers).reports).toEqual([]);
    expect(fly(before).day).toBe(nextRocket(before));
  });

  it('needs no rented control room with your own mission control', () => {
    const before = eye();
    before.buildings.push({ id: 903, kind: 'control', plot: 2, level: 1, works: null });
    expect(before.money - go(before).money).toBeCloseTo(0.8);
  });

  it('directs one flight at a time from a rented room and three from your own', () => {
    const company = eye();
    const { id } = craftOf(company);
    company.crafts.push({ ...craftOf(company), id: 700, stage: 'waiting' });
    expect(refusal(company, launch(id, { insured: false }))).toBe('control-is-busy');
    company.buildings.push({ id: 903, kind: 'control', plot: 2, level: 1, works: null });
    expect(refusal(company, launch(id, { insured: false }))).toBeNull();
  });

  it('refuses what cannot fly', () => {
    const company = eye();
    const { id } = craftOf(company);
    const calm = { insured: false };
    expect(refusal(company, launch(12345, calm))).toBe('unknown-craft');
    expect(refusal(go(company), launch(id, calm))).toBe('craft-not-ready');
    expect(refusal({ ...company, money: 0.9 }, launch(id, calm))).toBe('not-enough-money');
    const loose = { ...company, crafts: [{ ...craftOf(company), contract: null }] };
    expect(refusal(loose, launch(id, calm))).toBe('craft-needs-contract');
  });
});

describe('a flight without faults', () => {
  it('is paid, teaches, proves the design and leaves a satellite', () => {
    const company = eye();
    craftOf(company).faults = [];
    const after = fly(company);
    expect(after.reports).toMatchObject([
      { outcome: 'success', fault: null, test: null, pay: 3.5 },
    ]);
    expect(calls.settle).toHaveBeenCalledWith(expect.anything(), 500, 'success', undefined);
    expect(calls.learn).toHaveBeenCalledWith(expect.anything(), 'success');
    expect(calls.useData).toHaveBeenCalledWith(expect.anything(), 'earth-photos');
    // The same design under another name is proven too.
    expect(after.designs.map((design) => design.flown)).toEqual([1, 1]);
    // Every idea is known here, and long-life parts make 900 days half as long again.
    expect(after.satellites).toMatchObject([{ mission: 'earth-photos', until: after.day + 1350 }]);
    expect(after.satellites[0]!.income).toBeGreaterThan(0);
    expect(after.notices.at(-1)).toMatchObject({ kind: 'flight-success', stop: true });
    expect(craftOf(after).stage).toBe('gone');
    expect(after.stock).toEqual([]);
  });

  it('leaves no satellite if the mission has no use for one', () => {
    const company = built(basics, 'university-radio');
    craftOf(company).faults = [];
    expect(fly(company).satellites).toEqual([]);
  });
});

describe('a fault in flight', () => {
  it('that ends the mission is named with the test that would have found it', () => {
    const after = fly(withFault(eye(), 'hot-radio'));
    expect(after.reports).toMatchObject([
      { outcome: 'lost', fault: { kind: 'hot-radio' }, test: 'vacuum', pay: 0 },
    ]);
    expect(after.notices.at(-1)).toMatchObject({
      kind: 'flight-lost',
      stop: true,
      values: { fault: 'hot-radio', test: 'vacuum' },
    });
    // Some data has arrived before the end, but not all of it.
    expect(calls.useData).toHaveBeenCalledTimes(1);
    const [, mission, share] = calls.useData.mock.calls[0] as unknown[];
    expect(mission).toBe('earth-photos');
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(0.6);
    expect(calls.learn).toHaveBeenCalledWith(expect.anything(), 'lost');
    expect(after.satellites).toEqual([]);
    expect(after.designs[0]!.flown).toBe(0);
  });

  it('that only harms it makes the mission partly successful', () => {
    const whole = eye();
    craftOf(whole).faults = [];
    const after = fly(withFault(eye(), 'foggy-lens'));
    expect(after.reports[0]?.outcome).toBe('partial');
    expect(after.designs[0]!.flown).toBe(0);
    expect(calls.useData).toHaveBeenCalled();
    expect(after.satellites[0]!.income).toBeLessThan(fly(whole).satellites[0]!.income);
  });

  it('does nothing once a test has found it', () => {
    expect(fly(withFault(eye(), 'hot-radio', true)).reports[0]?.outcome).toBe('success');
  });

  it('counts as lost if both kinds show', () => {
    const company = withFault(eye(), 'foggy-lens');
    craftOf(company).faults.push({
      kind: 'loose-plug',
      part: 'rod-antenna',
      chance: 1,
      found: false,
    });
    expect(fly(company).reports[0]).toMatchObject({
      outcome: 'lost',
      fault: { kind: 'loose-plug' },
    });
  });
});

describe('insurance', () => {
  it('pays back 60 percent of the cost after a loss, for a price', () => {
    const company = withFault(eye(), 'hot-radio');
    const offer = launchOffer(company, craftOf(company));
    const waiting = go(company, true);
    expect(company.money - waiting.money).toBeCloseTo(1 + offer.insurance);
    const after = advance(waiting, 1000, handlers);
    expect(after.money - waiting.money).toBeCloseTo((craftOf(company).cost + 1) * 0.6);
    expect(offer.payout).toBeCloseTo((craftOf(company).cost + 1) * 0.6);
    expect(offer.insurance).toBeLessThan(offer.payout / 3);
  });

  it('pays nothing after a success or without insurance', () => {
    const whole = eye();
    craftOf(whole).faults = [];
    const waiting = go(whole, true);
    expect(advance(waiting, 1000, handlers).money).toBeCloseTo(waiting.money);
    const bare = go(withFault(eye(), 'hot-radio'));
    expect(advance(bare, 1000, handlers).money).toBeCloseTo(bare.money);
  });
});

describe('the chance of success', () => {
  const RUNS = 3000;
  const thruster = { engine: 'small-thruster', tank: 'large-tank' };
  const designs: [string, Record<string, string>, string, TestKind[]][] = [
    ['radio satellite', basics, 'university-radio', ['shaking', 'vacuum']],
    ['photo satellite', photo, 'earth-photos', ['shaking', 'vacuum']],
    [
      'satellite with an engine',
      { ...basics, ...thruster },
      'small-message-high',
      ['shaking', 'vacuum', 'firing'],
    ],
  ];

  /** Share of full successes, and the average of what the player was told. */
  function measure(parts: Record<string, string>, mission: string, tests: TestKind[], flown = 0) {
    let successes = 0;
    let low = 0;
    let high = 0;
    for (let i = 0; i < RUNS; i++) {
      let company = built(parts, mission, i * 104729, flown, [firstFlight]);
      for (const kind of tests)
        company = advance(must(company, runTest(craftOf(company).id, kind)), 1000, handlers);
      const range = successRange(company, craftOf(company));
      low += range[0] / RUNS;
      high += range[1] / RUNS;
      if (fly(company).reports.at(-1)?.outcome === 'success') successes += 1;
    }
    return { rate: successes / RUNS, low, high };
  }

  for (const [name, parts, mission, tests] of designs)
    it(`of a ${name} is about 75, 90 and 94 percent, and the estimate is honest`, () => {
      const untested = measure(parts, mission, []);
      const tested = measure(parts, mission, tests);
      const proven = measure(parts, mission, tests, 1);
      expect(Math.abs(untested.rate - 0.75)).toBeLessThan(0.06);
      expect(Math.abs(tested.rate - 0.9)).toBeLessThan(0.04);
      expect(Math.abs(proven.rate - 0.94)).toBeLessThan(0.025);
      for (const { rate, low, high } of [untested, tested, proven]) {
        expect(rate).toBeGreaterThan(low);
        expect(rate).toBeLessThan(high);
        // The middle of the range is what really happens, within the luck of the dice.
        expect(Math.abs((low + high) / 2 - rate)).toBeLessThan(0.03);
      }
    }, 60_000);
});

const again = () => fly(built(photo, 'earth-photos', 4711));

it('flies the same way again with the same dice, and survives saving', () => {
  expect(again()).toEqual(again());
  expect(JSON.parse(JSON.stringify(again()))).toEqual(again());
});

it('does not trip over things that are gone', () => {
  const waiting = go(eye());
  waiting.contracts = [];
  waiting.designs = [];
  expect(advance(waiting, 1000, handlers).reports).toHaveLength(1);
  expect(() => flightHandlers['flight']!(start(), 12345)).not.toThrow();
});

it('has a sentence for every fault and test', () => {
  for (const [kind, { test }] of Object.entries(FAULTS)) {
    expect(companyTextC.faults).toHaveProperty(kind);
    expect(companyTextC.wouldHaveFound).toHaveProperty(test);
  }
});
