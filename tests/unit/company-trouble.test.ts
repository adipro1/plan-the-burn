import { describe, expect, it } from 'vitest';
import { FAULTS } from '../../src/data/company/faults.ts';
import { CASES, TROUBLES } from '../../src/data/company/troubles.ts';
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
} from '../../src/game/company/flightPlan.ts';
import type { Company, Craft, FlightPlan, FlightReport } from '../../src/game/company/state.ts';
import { ON_THE_WAY } from '../../src/game/company/workshop.ts';
import { flightText, troubleText } from '../../src/text/flight.ts';
import { firstFlight, must, refusal, start } from './company-c-help.ts';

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

const RUNS = 6000;
const plans = (kind?: string): FlightPlan[] =>
  Array.from({ length: RUNS }, (_, i) => planFlight(agency(i * 7919), craft(kind)));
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

describe('trouble on the way', () => {
  it('never comes on the first flight, and in about two of three later ones', () => {
    for (let dice = 0; dice < 300; dice++)
      expect(planFlight(start({ dice }), craft()).trouble).toBeNull();
    const often = share(plans(), ({ trouble }) => trouble !== null);
    expect(often).toBeGreaterThan(0.6);
    expect(often).toBeLessThan(0.8);
  });

  it('is never the same twice in a row', () => {
    for (const trouble of Object.keys(TROUBLES))
      for (const kind of [undefined, 'hot-radio', 'stuck-panel'])
        for (let dice = 0; dice < 200; dice++) {
          const company = agency(dice, { reports: [{ ...firstFlight, trouble }] });
          expect(planFlight(company, craft(kind)).trouble).not.toBe(trouble);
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
    const bad = kinds.map((kind) => success(plans(kind).slice(0, 1500), crewChoice));
    const saved = bad.reduce((sum, one) => sum + one, 0) / kinds.length;
    expect(Math.abs(saved - ON_THE_WAY.saved)).toBeLessThan(0.04);
    expect(Math.abs(1 - success(plans(), crewChoice) - ON_THE_WAY.spoiled)).toBeLessThan(0.015);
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
