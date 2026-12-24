import { describe, expect, it } from 'vitest';
import { BETS } from '../../src/data/company/bets.ts';
import { FIRST_MISSION, MISSIONS, findMission } from '../../src/data/company/missions.ts';
import { TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import { extraTwist, madeEasy, startingPoint } from '../../src/game/company/answers.ts';
import {
  contractHandlers,
  offer,
  payOf,
  restOf,
  settle,
  sign,
} from '../../src/game/company/contracts.ts';
import { needsOf, works } from '../../src/game/company/design.ts';
import { advance, tenth } from '../../src/game/company/engine.ts';
import { flightDay, flightHandlers, launch } from '../../src/game/company/flight.ts';
import { planFlight, troubleChance } from '../../src/game/company/flightPlan.ts';
import { shopHandlers } from '../../src/game/company/shop.ts';
import type { Company, Craft, Supplier } from '../../src/game/company/state.ts';
import { adviceOf, TAX, taxDay, taxDue, taxHandlers } from '../../src/game/company/tax.ts';
import {
  HARD,
  runTest,
  startCraft,
  testRisk,
  workshopHandlers,
} from '../../src/game/company/workshop.ts';
import { saveDesign } from '../../src/game/company/design.ts';
import { noticeText } from '../../src/text/agency.ts';
import { million } from '../../src/ui/format.ts';
import { basics, firstFlight, must, signed, start } from './company-c-help.ts';

const handlers = {
  ...contractHandlers,
  ...shopHandlers,
  ...workshopHandlers,
  ...flightHandlers,
  ...taxHandlers,
};
const KNOWN = Object.keys(TECHNOLOGIES);
const photo = { ...basics, 'instrument-1': 'wide-camera' };

/** What players had usually built before: each of these has flown. */
const USUAL: readonly Record<string, string>[] = [
  basics,
  { ...basics, battery: 'large-battery' },
  { ...basics, antenna: 'spring-antenna', battery: 'pouch-battery' },
  { ...basics, antenna: 'spring-antenna', battery: 'large-battery', computer: 'twin-computer' },
  { ...basics, battery: 'large-battery', panels: 'long-panels', cover: 'electric-heater' },
  { ...photo, battery: 'large-battery' },
  { ...photo, 'instrument-1': 'earth-camera', battery: 'large-battery', panels: 'folding-panel' },
  { ...basics, 'instrument-1': 'ship-receiver', battery: 'large-battery' },
  {
    ...basics,
    antenna: 'strong-antenna',
    battery: 'large-battery',
    panels: 'folding-panel',
    computer: 'reliable-computer',
    cover: 'insulating-foil',
    guidance: 'star-tracker',
  },
];

const flownWith = (parts: Record<string, string>, technologies: string[]): Company => {
  const company = must(
    start({ technologies, reports: [firstFlight] }),
    saveDesign('Before', 'small-satellite', parts),
  );
  const design = company.designs[0]!;
  const craft: Craft = {
    id: 1,
    design: design.id,
    contract: null,
    stage: 'gone',
    until: null,
    risks: [],
    faults: [],
    tests: [],
    insured: false,
    cost: 1,
  };
  return { ...company, crafts: [craft], designs: [{ ...design, flown: 1 }] };
};

describe('a new job', () => {
  it('is never done by the last satellite as it is', { timeout: 60_000 }, () => {
    let easy = 0;
    let all = 0;
    for (const parts of USUAL)
      for (const technologies of [[], KNOWN])
        for (const { key, type, technologies: needs } of [...MISSIONS, ...BETS]) {
          if (key === FIRST_MISSION || type === 'rescue') continue;
          if (needs.some((one) => !technologies.includes(one))) continue;
          for (let dice = 0; dice < 4; dice++) {
            const company = { ...flownWith(parts, technologies), dice: dice * 7919 };
            offer(company, findMission(key), 'school', 4, 150, 100);
            const { twists } = company.contracts[0]!;
            const leg = findMission(key).legs ? 0 : undefined;
            const wanted = needsOf(key, twists, leg);
            const standing = startingPoint(company, key, wanted)!;
            all += 1;
            const last = company.designs[0]!;
            if (works(standing, wanted, company) || works(last, wanted, company)) easy += 1;
          }
        }
    expect(all).toBeGreaterThan(500);
    expect(easy).toBe(0);
  });

  it('changes while it is only an offer, if a new satellite would do it', () => {
    const company = flownWith(basics, []);
    offer(company, findMission('small-message-low'), 'school', 3, 150, 100);
    const contract = company.contracts[0]!;
    expect(madeEasy(company, contract.mission, contract.twists)).toBe(false);
    // Somebody builds exactly what this client wants, for another job.
    expect(extraTwist(company, contract.mission, contract.twists)).toEqual(contract.twists);
  });
});

describe('the pay', () => {
  it('is the same number wherever it is shown, and its parts add up', () => {
    for (const { key, type, technologies } of MISSIONS) {
      if (type === 'rescue') continue;
      const { pay: usual, flights: often } = findMission(key);
      for (const wanted of often > 1 ? [usual] : [3.05, 3.149, 3.5, 4.45, 4.5, usual * 0.93]) {
        const company = start({ technologies: [...technologies], reports: [firstFlight] });
        offer(company, findMission(key), 'school', wanted, 150, 100);
        const contract = company.contracts[0]!;
        const { now, later } = payOf(contract);
        const { flights } = findMission(key);
        // The list of jobs.
        if (flights === 1) expect(tenth(now + later)).toBe(contract.pay);
        // The bank, after the signature.
        const after = must(company, sign(contract.id));
        const taken = after.contracts[0]!;
        expect(taken.paid).toBe(now);
        expect(million(after.money - company.money)).toBe(million(now));
        // The workshop, and the card with what a satellite brings.
        expect(million(restOf(after, taken))).toBe(million(later));
        // The result of the flight, and the books.
        const before = after.money;
        const paid = settle(after, taken.id, 'success', 0);
        expect(million(paid)).toBe(million(later));
        expect(million(after.money - before)).toBe(million(paid));
      }
    }
  });
});

const centre = { id: 902, kind: 'tests', plot: 1, level: 3, works: null } as const;
const make = (dice: number, supplier: Supplier): Company => {
  const company = must(
    start({
      dice,
      buildings: [...start().buildings, centre],
      reports: [firstFlight],
      contracts: [signed(500, 'small-message-low')],
    }),
    saveDesign('One', 'small-satellite', basics),
  );
  const ordered = must(company, startCraft(company.designs[0]!.id, 500, supplier));
  return advance(ordered, 1000, handlers);
};

describe('the bill of a test', () => {
  it('is never more than what was said before, and never more than its limit', () => {
    let most = 0;
    let some = 0;
    for (const supplier of ['surplus', 'standard'] as const)
      for (const how of ['normal', 'hard'] as const)
        for (let i = 0; i < 400; i++) {
          const company = make(i * 104729, supplier);
          const craft = company.crafts[0]!;
          const said = testRisk(company, craft, 'shaking', how);
          const after = must(company, runTest(craft.id, 'shaking', how)).crafts[0]!;
          const { bill = 0, broke, replaced } = after.lastTest!;
          expect(bill).toBeLessThanOrEqual(said + 1e-9);
          expect(said).toBeLessThanOrEqual(HARD.most);
          expect(replaced!.length > 0).toBe(bill > 0);
          if (supplier === 'standard' && how === 'normal') expect(said).toBe(0);
          if (broke !== null) some += 1;
          most = Math.max(most, bill);
        }
    expect(some).toBeGreaterThan(0);
    expect(most).toBeGreaterThan(0.3);
  });
});

describe('the day of the flight', () => {
  it('comes as it was said, if nothing is delayed', () => {
    let right = 0;
    for (let i = 0; i < 40; i++) {
      const company = must(
        start({
          dice: i * 104729,
          reports: [firstFlight],
          contracts: [signed(500, 'small-message-low'), signed(501, 'small-message-middle')],
        }),
        saveDesign('One', 'small-satellite', basics),
      );
      const [design] = company.designs;
      const busy = must(company, startCraft(design!.id, 500));
      const said = flightDay(busy, design!, 14, 180);
      let now = must(busy, startCraft(design!.id, 501));
      const own = now.crafts[1]!.id;
      for (let n = 0; n < 30 && now.crafts[1]!.stage !== 'ready'; n++)
        now = advance(now, 400, handlers);
      now = must(now, launch(own, { insured: false }));
      if (now.crafts[1]!.until === said) right += 1;
    }
    expect(right).toBeGreaterThan(20);
  });

  it('starts with the nearest deadline when several wait for the hall', () => {
    const late = { ...signed(500, 'small-message-low'), deadline: 300 };
    const soon = { ...signed(501, 'small-message-middle'), deadline: 90 };
    let company = must(
      start({ dice: 5, reports: [firstFlight], contracts: [late, soon] }),
      saveDesign('One', 'small-satellite', basics),
    );
    const design = company.designs[0]!.id;
    const two = [
      { ...late, id: 502, mission: 'small-message-low' },
      { ...late, id: 503, mission: 'small-message-low' },
    ];
    company = { ...company, contracts: [...company.contracts, ...two] };
    company = must(company, startCraft(design, 502));
    company = must(company, startCraft(design, 500));
    company = must(company, startCraft(design, 501));
    for (let n = 0; n < 30 && company.crafts[0]!.stage !== 'ready'; n++)
      company = advance(company, 400, handlers);
    expect(company.crafts.find(({ contract }) => contract === 501)?.stage).toBe('assembly');
    expect(company.crafts.find(({ contract }) => contract === 500)?.stage).toBe('parts');
  });
});

describe('the mayor', () => {
  it('says when he comes, takes from the rich, helps the poor, and comes again', () => {
    for (const [money, due] of [
      [9, tenth(6 * TAX.share)],
      [2.5, 0],
      [0.4, -TAX.help.money],
    ] as const) {
      expect(taxDue({ money })).toBe(due);
      const company = start({ money: 9, reports: [firstFlight] });
      taxHandlers['tax-letter']!(company, 0);
      expect(taxDay(company)).toBe(TAX.notice);
      expect(company.notices.at(-1)).toMatchObject({ kind: 'tax-letter', stop: true });
      const after = advance({ ...company, money }, TAX.notice, handlers);
      expect(after.money).toBeCloseTo(money - due);
      expect(after.calendar.some(({ type }) => type === 'tax-letter')).toBe(true);
    }
  });

  it('does not write while there is nothing to take, and Toni names only what can be bought', () => {
    const poor = start({ money: TAX.free, reports: [firstFlight] });
    taxHandlers['tax-letter']!(poor, 0);
    expect(taxDay(poor)).toBeNull();
    expect(poor.notices).toEqual([]);
    expect(poor.calendar.some(({ type }) => type === 'tax-letter')).toBe(true);

    const hall = { id: 901, kind: 'hall', plot: 1, level: 1, works: null } as const;
    const lab = { ...hall, id: 902, kind: 'lab', plot: 2 } as const;
    const one = start({ money: 9, plots: 2, reports: [firstFlight], buildings: [hall] });
    expect(adviceOf(one)).toEqual({ advice: 'build', what: 'lab' });
    // Two plots, both full, and no neighbour or builder is ready after one flight.
    const full = { ...one, buildings: [hall, lab] };
    expect(adviceOf(full)).toEqual({ advice: 'extra', what: 'coffee' });
    expect(adviceOf({ ...full, extras: ['coffee'] })).toEqual({});
    const two = { ...full, reports: [firstFlight, firstFlight] };
    expect(adviceOf(two)).toEqual({ advice: 'enlarge', what: 'lab' });
    expect(adviceOf({ ...two, money: 1.9 })).toEqual({ advice: 'land' });
    for (const company of [one, full, two, { ...two, money: 1.9 }]) {
      taxHandlers['tax-letter']!(company, 0);
      const values = { on: 40, ...adviceOf(company) };
      const { text } = noticeText({ id: 1, day: 1, kind: 'tax-letter', values, stop: true });
      expect(text).toMatch(/became (a|the) .+ cannot/);
    }
  });
});

/** How often trouble comes, and it has to be as often as the game says. */
const often = (tests: Craft['tests']) => {
  const all = Array.from({ length: 3000 }, (_, i) => {
    const company = make(4711, 'standard');
    return { company: { ...company, dice: i * 7919 }, craft: company.crafts[0]! };
  }).map(({ company, craft }) => ({
    said: troubleChance(company, { ...craft, faults: [], tests }),
    came: planFlight(company, { ...craft, faults: [], tests }).trouble !== null ? 1 : 0,
  }));
  const mean = (key: 'said' | 'came') => all.reduce((sum, one) => sum + one[key], 0) / 3000;
  expect(Math.abs(mean('said') - mean('came'))).toBeLessThan(0.025);
  return mean('came');
};

describe('danger', () => {
  it('is as likely as it is said, and nearly certain for whoever never tests', () => {
    expect(often([])).toBeGreaterThan(0.7);
    expect(often(['shaking', 'vacuum'])).toBeLessThan(0.5);
  }, 60_000);
});
