import { beforeEach, describe, expect, it, vi } from 'vitest';
import { findMission } from '../../src/data/company/missions.ts';
import { answers } from '../../src/game/company/answers.ts';
import { legOf } from '../../src/game/company/contracts.ts';
import { needsFor, works } from '../../src/game/company/design.ts';
import type { Plan } from '../../src/game/company/design.ts';
import { saveDesign } from '../../src/game/company/design.ts';
import { advance } from '../../src/game/company/engine.ts';
import { order, shopHandlers } from '../../src/game/company/shop.ts';
import type { Company, Craft, Supplier, TestKind } from '../../src/game/company/state.ts';
import {
  assignCraft,
  runTest,
  startCraft,
  successRange,
  testOffer,
  workload,
  workshopHandlers,
} from '../../src/game/company/workshop.ts';
import { basics, firstFlight, must, refusal, signed, start } from './company-c-help.ts';

const people = vi.hoisted(() => ({ strength: 1, careful: 1 }));
vi.mock('../../src/game/company/people.ts', () => ({
  strength: () => people.strength,
  careful: () => people.careful,
  salaries: () => 0,
}));
beforeEach(() => {
  people.strength = 1;
  people.careful = 1;
});

const handlers = { ...shopHandlers, ...workshopHandlers };

/** With a saved design for the first job, and that job signed as number 500. */
function ready(more: Partial<Company> = {}): Company {
  const company = start({
    contracts: [signed(500, 'university-radio')],
    reports: [firstFlight],
    ...more,
  });
  return must(company, saveDesign('Echo', 'small-satellite', basics));
}
const designId = (company: Company) => company.designs[0]!.id;
const craftOf = (company: Company): Craft => company.crafts[0]!;
/** Until the craft is finished. */
const build = (company: Company, supplier: Supplier = 'standard') =>
  advance(must(company, startCraft(designId(company), 500, supplier)), 200, handlers);
const test = (company: Company, kind: TestKind) =>
  advance(must(company, runTest(craftOf(company).id, kind)), 400, handlers);
const middle = (company: Company) => {
  const [low, high] = successRange(company, craftOf(company));
  return (low + high) / 2;
};
const width = (company: Company) => {
  const [low, high] = successRange(company, craftOf(company));
  return high - low;
};
const centre = { id: 902, kind: 'tests', plot: 1, level: 3, works: null } as const;
const small = { ...centre, level: 1 } as const;

const stages = (company: Company) => company.crafts.map((craft) => craft.stage).toSorted();

describe('starting a spacecraft', () => {
  it('uses parts from the store and orders only what is missing', () => {
    const stocked = advance(must(ready(), order('small-battery', 'budget')), 45, handlers);
    const begun = must(stocked, startCraft(designId(stocked), 500));
    expect(begun.stock).toHaveLength(4);
    expect(begun.stock.every((item) => item.craft === craftOf(begun).id)).toBe(true);
    // Body, antenna and panels are new; the battery is paid for already.
    expect(stocked.money - begun.money).toBeCloseTo(0.5 + 0.28 + 0.25);
    expect(craftOf(begun).cost).toBeCloseTo(0.5 + 0.28 + 0.25 + 0.12 * 0.68);
  });

  it('waits for the last part, builds, and stops the clock when it is finished', () => {
    const begun = must(ready(), startCraft(designId(ready()), 500));
    expect(craftOf(begun)).toMatchObject({ stage: 'parts', until: 14 });
    const building = advance(begun, 26, handlers);
    expect(craftOf(building).stage).toBe('assembly');
    const done = advance(building, 200, handlers);
    expect(craftOf(done).stage).toBe('ready');
    expect(done.day).toBe(craftOf(building).until);
    expect(done.notices.at(-1)).toMatchObject({ kind: 'craft-ready', stop: true });
  });

  it('is faster with a stronger team and with a design that has flown', () => {
    const usual = build(ready()).day;
    people.strength = 2;
    expect(build(ready()).day).toBeLessThan(usual);
    people.strength = 1;
    const proven = ready();
    proven.designs[0]!.flown = 1;
    expect(build(proven).day).toBeLessThan(usual);
    // Nobody is stuck for ever without a team.
    people.strength = 0;
    expect(craftOf(build(ready())).stage).toBe('ready');
  });

  it('builds one craft at a time in one hall, and two in two halls', () => {
    const both = (company: Company) => {
      const one = must(company, startCraft(designId(company), 500));
      return advance(must(one, startCraft(designId(company), null)), 28, handlers);
    };
    expect(stages(both(ready()))).toEqual(['assembly', 'parts']);
    const larger = ready();
    larger.buildings.push({ id: 903, kind: 'hall', plot: 2, level: 1, works: null });
    expect(stages(both(larger))).toEqual(['assembly', 'assembly']);
    let later = both(ready());
    while (stages(later).includes('parts') || stages(later).includes('assembly'))
      later = advance(later, 200, handlers);
    expect(stages(later)).toEqual(['ready', 'ready']);
  });

  it('refuses what cannot work', () => {
    const company = ready();
    const id = designId(company);
    expect(refusal(company, startCraft(12345, 500))).toBe('unknown-design');
    expect(refusal({ ...company, buildings: [] }, startCraft(id, 500))).toBe('no-hall');
    expect(refusal(company, startCraft(id, 501))).toBe('contract-not-signed');
    // A client who still owes enough lends what is missing, but nobody lends twice.
    const poor = { ...company, money: 0.5 };
    const broke = { ...poor, contracts: poor.contracts.map((c) => ({ ...c, paid: c.pay })) };
    expect(refusal(broke, startCraft(id, 500))).toBe('not-enough-money');
    expect(refusal(poor, startCraft(id, 500))).toBeNull();
    expect(refusal(must(company, startCraft(id, 500)), startCraft(id, 500))).toBe(
      'contract-has-craft',
    );
    // A photo contract cannot be done without a camera.
    const photos = { ...company, contracts: [signed(500, 'earth-photos')] };
    expect(refusal(photos, startCraft(id, 500))).toBe('design-has-problems');
  });

  it('lets the milestone have a craft for each of its three satellites', () => {
    let company = ready({
      contracts: [signed(500, 'earth-photos')],
      technologies: findMission('earth-photos').technologies.slice(),
    });
    const job = company.contracts[0]!;
    const used: Plan[] = [];
    for (let leg = 0; leg < 3; leg++) {
      expect(legOf(company, job)).toBe(leg);
      const needs = needsFor(job, leg);
      // The satellite for one place is not good enough for the next one.
      const last = used.at(-1);
      if (last) expect(works(last, needs, company)).toBe(false);
      const [plan] = answers(company, needs);
      used.push(plan!);
      company = must(company, saveDesign(`Eye ${leg}`, plan!.body, plan!.parts));
      company = must(company, startCraft(company.designs.at(-1)!.id, 500));
    }
    expect(company.crafts.map(({ leg }) => leg)).toEqual([0, 1, 2]);
    expect(refusal(company, startCraft(company.designs.at(-1)!.id, 500))).toBe(
      'contract-has-craft',
    );
  });

  it('gives a craft without a contract a job later', () => {
    const company = ready();
    const spare = must(company, startCraft(designId(company), null));
    const given = must(spare, assignCraft(craftOf(spare).id, 500));
    expect(craftOf(given).contract).toBe(500);
    expect(refusal(given, assignCraft(craftOf(given).id, 500))).toBe('craft-has-contract');
  });
});

describe('tests', () => {
  it('can be rented for two weeks before there is a test centre, at a higher price', () => {
    const built = build(ready());
    const rented = testOffer(built, craftOf(built), 'shaking');
    const own = testOffer({ ...built, buildings: [small] }, craftOf(built), 'shaking');
    expect(rented).toMatchObject({ days: 14, rented: true });
    expect(own).toMatchObject({ days: 7, rented: false });
    // About 5 percent of the craft in your own test centre.
    const { price } = own as { price: number };
    expect(price).toBeCloseTo(craftOf(built).cost * 0.05);
    expect((rented as { price: number }).price).toBeGreaterThan(price);
    const tested = test(built, 'shaking');
    expect(tested.day - built.day).toBe(14);
    expect(craftOf(tested)).toMatchObject({ stage: 'ready', tests: ['shaking'] });
  });

  it('need the right level, an engine to fire, and happen once', () => {
    const built = build(ready());
    const { id } = craftOf(built);
    expect(refusal(built, runTest(id, 'vacuum'))).toBe('test-centre-too-small');
    expect(refusal(built, runTest(id, 'firing'))).toBe('nothing-to-fire');
    expect(refusal(test(built, 'shaking'), runTest(id, 'shaking'))).toBe('already-tested');
    expect(refusal({ ...built, money: 0 }, runTest(id, 'shaking'))).toBe('not-enough-money');
  });

  it('find most of the faults of their kind and no others', () => {
    let of = 0;
    let found = 0;
    for (let dice = 0; dice < 1500; dice++) {
      const tested = test(build(ready({ dice: dice * 104729 })), 'shaking');
      for (const fault of craftOf(tested).faults) {
        const shaking = [
          'loose-screws',
          'loose-cable',
          'stuck-panel',
          'loose-plug',
          'lost-direction',
        ];
        if (!shaking.includes(fault.kind)) expect(fault.found).toBe(false);
        else {
          of += 1;
          found += Number(fault.found);
        }
      }
    }
    expect(found / of).toBeGreaterThan(0.55);
    expect(found / of).toBeLessThan(0.8);
  });
});

const nothing = () => {};

/** Average number of faults over many agencies. */
function faults(change: (company: Company) => void, supplier: Supplier = 'standard'): number {
  let sum = 0;
  for (let i = 0; i < 1000; i++) {
    const company = ready({ dice: i * 104729 });
    change(company);
    sum += craftOf(build(company, supplier)).faults.length;
  }
  return sum / 1000;
}

/** How often the same plug comes loose after it has already ruined some flights. */
function plugFaults(failures: number): number {
  const fault = { kind: 'loose-plug', part: 'rod-antenna', chance: 0.12, found: false };
  const report = { craft: 1, day: 0, outcome: 'lost', fault, test: 'shaking', pay: 0 } as const;
  let sum = 0;
  for (let i = 0; i < 1500; i++) {
    const reports = [firstFlight, ...Array.from({ length: failures }, () => report)];
    const { faults: hidden } = craftOf(build(ready({ dice: i * 104729, reports })));
    sum += hidden.filter((one) => one.kind === 'loose-plug').length;
  }
  return sum;
}

describe('hidden faults', () => {
  it('are a few in a new design', () => {
    const usual = faults(nothing);
    expect(usual).toBeGreaterThan(1.5);
    expect(usual).toBeLessThan(4);
  });

  it('depend on supplier, team, tiredness, history, difficulty and earlier failures', () => {
    const usual = faults(nothing);
    expect(faults(nothing, 'premium')).toBeLessThan(usual * 0.8);
    expect(faults(nothing, 'budget')).toBeGreaterThan(usual * 1.2);
    expect(faults((c) => (c.designs[0]!.flown = 1))).toBeLessThan(usual * 0.7);
    expect(faults((c) => (c.teams.assembly.tired = 1))).toBeGreaterThan(usual * 1.15);
    expect(faults((c) => Object.assign(c, { difficulty: 'easy' }))).toBeLessThan(usual * 0.85);
    people.careful = 0.6;
    expect(faults(nothing)).toBeLessThan(usual * 0.8);
  });

  it('become rarer after they have caused a failure', () => {
    expect(plugFaults(1)).toBeLessThan(plugFaults(0) * 0.8);
  });
});

describe('the estimate for the player', () => {
  it('does not give hidden faults away', () => {
    const built = build(ready());
    const other = structuredClone(built);
    craftOf(other).faults = [];
    expect(successRange(other, craftOf(other))).toEqual(successRange(built, craftOf(built)));
  });

  it('gets narrower and better with every test', () => {
    for (let dice = 0; dice < 50; dice++) {
      const built = build(ready({ dice, buildings: [...ready().buildings, centre] }));
      const shaken = test(built, 'shaking');
      const both = test(shaken, 'vacuum');
      expect(width(shaken)).toBeLessThan(width(built));
      expect(width(both)).toBeLessThan(width(shaken));
      expect(middle(shaken)).toBeGreaterThan(middle(built));
      expect(middle(both)).toBeGreaterThan(middle(shaken));
    }
  });
});

it('counts the work of each team', () => {
  const begun = must(ready(), startCraft(designId(ready()), 500));
  expect(workload(begun, 'assembly')).toBe(0);
  const building = advance(begun, 26, handlers);
  expect(workload(building, 'assembly')).toBe(4);
  expect(workload(building, 'engineering')).toBeGreaterThan(0);
  expect(workload(building, 'operations')).toBe(0);
});

it('gives the same result for the same dice, and survives saving', () => {
  const once = test(build(ready({ dice: 77 })), 'shaking');
  expect(test(build(ready({ dice: 77 })), 'shaking')).toEqual(once);
  expect(JSON.parse(JSON.stringify(once))).toEqual(once);
});

it('ignores entries about things that are gone', () => {
  const begun = must(ready(), startCraft(designId(ready()), 500));
  begun.crafts = [];
  expect(() => advance(begun, 100, handlers)).not.toThrow();
  for (const [type, handler] of Object.entries(handlers))
    expect(() => handler(start(), 12345), type).not.toThrow();
});

const likely = (one: Company, part: string) =>
  craftOf(one)
    .risks.filter((risk) => risk.part === part)
    .reduce((sum, risk) => sum + risk.likely, 0);

describe('a supplier for each part', () => {
  it('orders every part where the player wants it, and the rest as usual', () => {
    const company = ready();
    const begun = must(
      company,
      startCraft(designId(company), 500, { body: 'premium', battery: 'budget' }),
    );
    const from = Object.fromEntries(begun.stock.map((item) => [item.part, item.supplier]));
    expect(from).toEqual({
      'small-satellite': 'premium',
      'rod-antenna': 'standard',
      'small-battery': 'budget',
      'fixed-panels': 'standard',
    });
    expect(company.money - begun.money).toBeCloseTo(0.5 * 1.5 + 0.28 + 0.12 * 0.68 + 0.25);
    // The slowest part decides when the crew can begin.
    expect(craftOf(begun).until).toBe(24);
  });

  it('puts the risk where the cheap part is', () => {
    const company = ready();
    const built = advance(
      must(company, startCraft(designId(company), 500, { antenna: 'budget' })),
      200,
      handlers,
    );
    const usual = build(ready());
    expect(likely(built, 'rod-antenna')).toBeCloseTo(likely(usual, 'rod-antenna') * 1.35);
    expect(likely(built, 'small-battery')).toBeCloseTo(likely(usual, 'small-battery'));
  });
});

describe('the test bench', () => {
  it('shows at once what a test finds, and the repairs take the days', () => {
    const built = build(ready());
    const shaken = must(built, runTest(craftOf(built).id, 'shaking'));
    expect(craftOf(shaken)).toMatchObject({ stage: 'testing', until: built.day + 14 });
    const { found } = craftOf(shaken).lastTest!;
    expect(found).toHaveLength(craftOf(shaken).faults.filter((fault) => fault.found).length);
    const done = advance(shaken, 400, handlers);
    expect(craftOf(done)).toMatchObject({ stage: 'ready', until: null });
    expect(craftOf(done).faults).toEqual(craftOf(shaken).faults);
  });

  it('lets a second test follow while the craft is on the bench', () => {
    const built = build(ready({ buildings: [...ready().buildings, centre] }));
    const { id } = craftOf(built);
    const both = must(must(built, runTest(id, 'shaking')), runTest(id, 'vacuum'));
    // The largest centre needs about a third of the usual 7 and 14 days.
    expect(craftOf(both).until).toBe(built.day + 3 + 5);
    const half = advance(both, built.day + 4, handlers);
    expect(craftOf(half).stage).toBe('testing');
    const done = advance(both, 400, handlers);
    expect(done.day).toBe(built.day + 8);
    expect(craftOf(done)).toMatchObject({ stage: 'ready', tests: ['shaking', 'vacuum'] });
  });

  it('finds more when it is hard, but sometimes breaks a good part', () => {
    let [normal, hard, broke, days] = [0, 0, 0, 0];
    for (let i = 0; i < 1500; i++) {
      const built = build(ready({ dice: i * 104729 }));
      const { id } = craftOf(built);
      normal += craftOf(must(built, runTest(id, 'shaking'))).lastTest!.found.length;
      const after = craftOf(must(built, runTest(id, 'shaking', 'hard')));
      hard += after.lastTest!.found.length;
      expect(after.lastTest!.found.map(({ part }) => part)).not.toContain(after.lastTest!.broke);
      if (after.lastTest!.broke === null) continue;
      broke += 1;
      days = after.until! - built.day;
      expect(after.cost).toBeGreaterThan(craftOf(built).cost * 1.1);
    }
    expect(hard).toBeGreaterThan(normal * 1.2);
    expect(broke / 1500).toBeGreaterThan(0.15);
    expect(broke / 1500).toBeLessThan(0.25);
    expect(days).toBe(14 + 5);
  });

  it('makes the player surer when it was hard', () => {
    const built = build(ready());
    const { id } = craftOf(built);
    const after = (strength: 'normal' | 'hard') =>
      middle(must(built, runTest(id, 'shaking', strength)));
    // With the same faults found, a hard test leaves less room for hidden ones.
    const [a, b] = [
      must(built, runTest(id, 'shaking')),
      must(built, runTest(id, 'shaking', 'hard')),
    ];
    if (craftOf(a).lastTest!.found.length === craftOf(b).lastTest!.found.length)
      expect(after('hard')).toBeGreaterThan(after('normal'));
    expect(after('normal')).toBeGreaterThan(middle(built));
  });

  it('finishes a test that an older save had begun', () => {
    const built = build(ready());
    const old = structuredClone(built);
    Object.assign(craftOf(old), { stage: 'testing', until: old.day + 3 });
    old.calendar.push({
      id: 99999,
      day: old.day + 3,
      type: 'test-shaking',
      about: craftOf(old).id,
    });
    const done = advance(old, 400, handlers);
    expect(craftOf(done)).toMatchObject({ stage: 'ready', tests: ['shaking'] });
  });
});
