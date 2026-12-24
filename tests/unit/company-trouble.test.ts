import { describe, expect, it } from 'vitest';
import { FAULTS } from '../../src/data/company/faults.ts';
import { PARTS } from '../../src/data/company/parts.ts';
import { CASES, TROUBLES } from '../../src/data/company/troubles.ts';
import { advance } from '../../src/game/company/engine.ts';
import { flightHandlers } from '../../src/game/company/flight.ts';
import { taxHandlers } from '../../src/game/company/tax.ts';
import { trust } from '../../src/game/company/contracts.ts';
import {
  answerTrouble,
  crewChoice,
  endOf,
  IDLE,
  openCase,
  planFlight,
  prepareFlight,
  solveCase,
  savedMore,
  spoiledBy,
  WORTH,
} from '../../src/game/company/flightPlan.ts';
import type {
  Company,
  Craft,
  FlightPlan,
  FlightReport,
  Outcome,
  Supplier,
  TestKind,
} from '../../src/game/company/state.ts';
import { ON_THE_WAY } from '../../src/game/company/workshop.ts';
import { flightText, troubleText } from '../../src/text/flight.ts';
import { basics, firstFlight, must, refusal, start } from './company-c-help.ts';

const craft = (kind?: string): Craft => ({
  id: 7,
  design: 1,
  contract: null,
  stage: 'waiting',
  until: 10,
  risks: [],
  faults: kind ? [{ kind, part: 'rod-antenna', chance: 1, found: false }] : [],
  tests: [],
  insured: false,
  cost: 1,
});
const agency = (dice: number, more: Partial<Company> = {}) =>
  start({ dice, reports: [firstFlight], ...more });

/** A small satellite with everything from one supplier. */
const withParts = (company: Company, supplier: Supplier): Company => ({
  ...company,
  stock: ['small-satellite', ...Object.values(basics)].map((part, id) => ({
    id,
    part,
    supplier,
    paid: 0,
    arrives: 0,
    delivered: true,
    craft: 7,
  })),
});

const RUNS = 6000;
const plans = (kind?: string): FlightPlan[] =>
  Array.from({ length: RUNS }, (_, i) =>
    planFlight(withParts(agency(i * 7919), 'standard'), craft(kind)),
  );
const share = (list: readonly FlightPlan[], test: (plan: FlightPlan) => boolean) =>
  list.filter(test).length / list.length;
const success = (list: readonly FlightPlan[], answer: (plan: FlightPlan) => string) =>
  share(list, (plan) => endOf(plan, answer(plan)).outcome === 'success');

/** How far the crew's guesses are off with so many people in mission control. */
const guesses = (heads: number) => {
  const company = agency(1);
  let sum = 0;
  let off = 0;
  let count = 0;
  for (let dice = 0; dice < RUNS; dice++) {
    const now = { ...company, dice: dice * 104729 };
    now.teams = { ...now.teams, operations: { leader: null, size: heads, tired: 0 } };
    const { trouble, options } = planFlight(now, craft('hot-radio'));
    if (trouble === null) continue;
    for (const { chance, says } of options) {
      sum += says - chance;
      off += Math.abs(says - chance);
      count += 1;
    }
  }
  return { bias: sum / count, off: off / count };
};

/** Share of flights with trouble. */
const often = (supplier: Supplier, tests: readonly TestKind[] = []) =>
  share(
    Array.from({ length: 1500 }, (_, i) =>
      planFlight(withParts(agency(i * 7919), supplier), { ...craft(), tests: [...tests] }),
    ),
    ({ trouble }) => trouble !== null,
  );

/** What an answer is worth, as a share of a whole success. */
const worth = (chance: number, good: Outcome, bad: Outcome) =>
  chance * WORTH[good] + (1 - chance) * WORTH[bad];

describe('trouble on the way', () => {
  it('remembers whether the player or the crew has decided', () => {
    const [{ company, plan }] = Array.from({ length: 200 }, (_, i) => {
      const at = agency(i * 7919, { calendar: [{ id: 1, day: 10, type: 'flight', about: 7 }] });
      return { company: at, plan: planFlight(withParts(at, 'budget'), craft()) };
    }).filter((one) => one.plan.trouble !== null) as [{ company: Company; plan: FlightPlan }];
    const report = (choice: string | null) =>
      advance({ ...company, crafts: [{ ...craft(), flight: { ...plan, choice } }] }, 10, {
        ...flightHandlers,
        ...taxHandlers,
      }).reports.at(-1)!;
    expect(report(null).alone).toBe(true);
    expect(report(plan.options[0]!.key).alone).toBeUndefined();
  });

  it('never comes on the first flight, and later the more often the worse the parts are', () => {
    for (let dice = 0; dice < 300; dice++)
      expect(planFlight(start({ dice }), craft()).trouble).toBeNull();
    expect(often('premium')).toBeGreaterThan(0.35);
    expect(often('standard')).toBeGreaterThan(often('premium') + 0.04);
    expect(often('budget')).toBeGreaterThan(often('standard') + 0.04);
    expect(often('surplus')).toBeGreaterThan(often('budget') + 0.03);
    expect(often('surplus')).toBeLessThan(0.95);
    // Whoever tests sleeps better.
    expect(often('standard', ['shaking', 'vacuum'])).toBeLessThan(often('standard') - 0.2);
  });

  it('is only ever about something that is on board', () => {
    for (let dice = 0; dice < 1500; dice++) {
      const { trouble, part } = planFlight(withParts(agency(dice * 7919), 'surplus'), craft());
      const parts = trouble === null ? undefined : TROUBLES[trouble]?.parts;
      if (!parts) continue;
      expect(['small-satellite', ...Object.values(basics)]).toContain(part);
      expect(parts).toContain(PARTS[part ?? '']?.function ?? 'body');
    }
  });

  it('does not come back before everything else that fits has been', () => {
    let company = withParts(agency(5), 'surplus');
    const seen: string[] = [];
    for (let i = 0; i < 400; i++) {
      const { trouble } = planFlight(company, craft());
      company = { ...company, dice: company.dice + 7919 };
      if (trouble === null) continue;
      const from = TROUBLES[trouble]?.from;
      const pool = seen.filter((one) => TROUBLES[one]?.from === from);
      const least = pool.filter((one) => one === trouble).length;
      for (const other of new Set(pool))
        expect(pool.filter((one) => one === other).length).toBeGreaterThanOrEqual(least);
      seen.push(trouble);
      company = { ...company, reports: [...company.reports, { ...firstFlight, trouble }] };
    }
    expect(new Set(seen).size).toBeGreaterThan(15);
  });

  it('is worst for whoever says nothing: every answer beats silence', () => {
    for (const [key, { choices, signs, idle }] of Object.entries(TROUBLES)) {
      const silence = worth(idle.chance, idle.good, idle.bad);
      for (const sign of signs)
        for (const one of choices)
          expect(
            worth(one.chance === 1 ? 1 : one.chance + (sign[one.key] ?? 0), one.good, one.bad),
            `${key}: ${one.key}`,
          ).toBeGreaterThan(silence);
    }
  });

  it('is never the same twice in a row', () => {
    for (const trouble of Object.keys(TROUBLES))
      for (const kind of [undefined, 'hot-radio', 'stuck-panel'])
        for (let dice = 0; dice < 100; dice++) {
          const company = agency(dice, { reports: [{ ...firstFlight, trouble }] });
          expect(planFlight(withParts(company, 'standard'), craft(kind)).trouble).not.toBe(trouble);
        }
  });

  it('is decided by the answer: a sensible one is much better than none', () => {
    for (const list of [plans(), plans('loose-plug'), plans('foggy-lens')]) {
      const sensible = success(list, crewChoice);
      expect(sensible).toBeGreaterThan(success(list, () => IDLE) + 0.08);
    }
  });

  it('changes the chances as much as the estimate for the player says', () => {
    const kinds = Object.keys(FAULTS);
    for (const severity of ['lost', 'partial'] as const) {
      const same = kinds.filter((kind) => FAULTS[kind]?.severity === severity);
      const saved = same.map((kind) => success(plans(kind).slice(0, 1500), crewChoice));
      const mean = saved.reduce((sum, one) => sum + one, 0) / same.length;
      expect(Math.abs(mean - ON_THE_WAY[severity] - savedMore(agency(1), craft()))).toBeLessThan(
        0.03,
      );
    }
    for (const supplier of ['premium', 'standard', 'surplus'] as const) {
      const list = Array.from({ length: 4000 }, (_, i) =>
        planFlight(withParts(agency(i * 7919), supplier), craft()),
      );
      const spoiled = 1 - success(list, crewChoice);
      expect(Math.abs(spoiled - spoiledBy(withParts(agency(1), supplier), craft()))).toBeLessThan(
        0.02,
      );
    }
  });

  it('is estimated honestly by the crew, and better by people in mission control', () => {
    expect(Math.abs(guesses(0).bias)).toBeLessThan(0.02);
    expect(guesses(6).off).toBeLessThan(guesses(0).off * 0.7);
  });

  it('keeps its dice and the first answer, whatever is loaded again', () => {
    const company = agency(4711, { crafts: [craft('hot-radio')] });
    const ready = must(company, prepareFlight(7));
    expect(must(JSON.parse(JSON.stringify(ready)) as Company, prepareFlight(7))).toEqual(ready);
    const answered = must(ready, answerTrouble(7, 'shade'));
    expect(must(answered, answerTrouble(7, 'whisper')).crafts[0]?.flight?.choice).toBe('shade');
    expect(refusal(company, answerTrouble(7, 'shade'))).toBe('craft-not-ready');
  });

  it('does not trip over a save with trouble that no longer exists', () => {
    const plan: FlightPlan = { fault: null, trouble: 'dragon', options: [], dice: 0, choice: null };
    expect(endOf(plan, crewChoice(plan)).outcome).toBe('success');
  });
});

describe('the hunt for the cause', () => {
  const lost: FlightReport = {
    ...firstFlight,
    craft: 7,
    outcome: 'lost',
    cause: 'loose-plug',
  };
  it('makes clients forgive sooner, fully for the right part and half for a wrong one', () => {
    const company = agency(1, { reports: [firstFlight, lost] });
    expect(openCase(company, 7)).toBe('loose-plug');
    const right = must(company, solveCase(7, 'radio'));
    const wrong = must(company, solveCase(7, 'battery'));
    const skipped = must(company, solveCase(7, null));
    expect(right.reports[1]?.solved).toBe('right');
    expect(trust(right)).toBeGreaterThan(trust(wrong));
    expect(trust(wrong)).toBeGreaterThan(trust(skipped));
    expect(trust(skipped)).toBe(trust(company));
    expect(refusal(right, solveCase(7, 'battery'))).toBe('no-case');
    expect(refusal(company, solveCase(-1, 'radio'))).toBe('no-case');
  });

  it('has three different suspects with the guilty one among them', () => {
    for (const { suspects, guilty } of Object.values(CASES)) {
      expect(new Set(suspects).size).toBe(3);
      expect(suspects).toContain(guilty);
    }
  });

  it('is there for everything that can lose a flight', () => {
    const causes = Object.values(TROUBLES).flatMap(({ from, choices, faults, cause }) =>
      from !== 'scare' && choices.some(({ bad }) => bad === 'lost')
        ? [...(faults ?? []), ...(cause ? [cause] : [])]
        : [],
    );
    for (const [kind, { severity }] of Object.entries(FAULTS))
      if (severity === 'lost') causes.push(kind);
    for (const cause of causes) expect(Object.keys(CASES)).toContain(cause);
  });
});

it('has words for every trouble, answer, case and suspect', () => {
  for (const [key, { choices }] of Object.entries(TROUBLES)) {
    const text = troubleText(key);
    expect(text?.says).toBeTruthy();
    expect(text?.signs.every(Boolean)).toBe(true);
    expect(text?.idle.every(Boolean)).toBe(true);
    for (const { key: answer } of choices) {
      expect(text?.choices[answer]?.length).toBe(4);
      expect(text?.choices[answer]?.[0].length).toBeLessThan(28);
    }
  }
  for (const [key, { suspects }] of Object.entries(CASES)) {
    expect(flightText.hunt.cases).toHaveProperty(key);
    for (const one of suspects) expect(flightText.hunt.parts).toHaveProperty(one);
  }
});
