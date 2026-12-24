import { describe, expect, it } from 'vitest';
import { ways } from '../../src/game/company/answers.ts';
import { BETS } from '../../src/data/company/bets.ts';
import { BODIES } from '../../src/data/company/bodies.ts';
import { LEADERS } from '../../src/data/company/leaders.ts';
import { MOMENTS } from '../../src/data/company/moments.ts';
import { PARTS } from '../../src/data/company/parts.ts';
import { TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import { play } from '../../src/game/company/company.ts';
import {
  cannotHandBack,
  extend,
  handBack,
  LATER,
  openOffers,
  ordinaryContracts,
  settle,
  sign,
  trust,
} from '../../src/game/company/contracts.ts';
import { chanceOf, choose, closeMoment, natureOf } from '../../src/game/company/crew.ts';
import { needsOf } from '../../src/game/company/design.ts';
import { rankedRescues } from '../../src/game/company/rescue.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company, Contract } from '../../src/game/company/state.ts';
import { startCraft, successRange } from '../../src/game/company/workshop.ts';
import { IDLE_LINES, lines, moments, originText, quotes } from '../../src/text/crew.ts';
import { speechFor } from '../../src/ui/crew/speech.ts';
import { basics, firstFlight, must, refusal, signed, start } from './company-c-help.ts';

/** An agency with a crew, some days after its first flight. */
function agency(more: Partial<Company> = {}): Company {
  const company = start({ reports: [firstFlight], ...more });
  company.teams.engineering = {
    leader: { person: 'mira-okonjo', experience: 0.3 },
    size: 2,
    tired: 0.2,
  };
  company.teams.assembly = {
    leader: { person: 'lupe-carranza', experience: 0.3 },
    size: 2,
    tired: 0.2,
  };
  company.calendar = [{ id: 1, day: 7, type: 'week', about: 0 }];
  company.nextId = 1000;
  return company;
}
const withMoment = (key: string, more: Partial<Company> = {}): Company => {
  const company = agency(more);
  const moment = { id: 5, key, day: 0, people: ['toni', 'mira-okonjo'] as const };
  company.crew = { next: 0, moment, told: null, open: [], met: {}, fame: [], lastBet: 0 };
  return company;
};
const words = (line: string) => line.split(/\s+/).length;

describe('a moment with a choice', () => {
  it('comes some days after the first flight, one at a time, with two different people', () => {
    let company = agency();
    const days: number[] = [];
    while (company.day < 900) {
      company = play(company, company.day + 5);
      const { moment, told } = company.crew ?? {};
      if (told) company = must(company, closeMoment);
      if (!moment) continue;
      expect(moment.people[0]).not.toBe(moment.people[1]);
      days.push(moment.day);
      company = must(company, choose(moment.id % 2 === 0 ? 0 : 1));
      expect(company.crew?.moment).toBeNull();
    }
    expect(days[0]).toBeGreaterThanOrEqual(12);
    // Nothing is built here, so only half of all moments fit.
    expect(days.length).toBeGreaterThan(6);
    for (let i = 1; i < days.length; i++) {
      expect((days[i] ?? 0) - (days[i - 1] ?? 0)).toBeGreaterThanOrEqual(30);
    }
  });

  it('never comes before the first flight', () => {
    const company = play({ ...agency(), reports: [] }, 200);
    expect(company.crew).toBeUndefined();
  });

  it('has an end that lies in the dice of the save', () => {
    const company = withMoment('shed');
    expect(must(company, choose(0))).toEqual(must(company, choose(0)));
    const ends = Array.from(
      { length: 400 },
      (_, i) => must({ ...company, dice: i * 7919 }, choose(0)).crew?.told?.end,
    );
    const burnt = ends.filter((end) => end === 1).length / ends.length;
    expect(burnt).toBeCloseTo(chanceOf(MOMENTS['shed']!.choices[0].ends, 1), 1);
  });

  it('pays, tires and changes the hidden faults as it said', () => {
    const company = withMoment('pink');
    company.crafts = [
      {
        id: 40,
        design: 1,
        contract: null,
        stage: 'assembly',
        until: 20,
        risks: [],
        faults: [],
        tests: [],
        insured: false,
        cost: 1,
      },
    ];
    company.designs = [
      { id: 1, name: 'x', body: 'small-satellite', parts: { ...basics }, flown: 0 },
    ];
    company.stock = ['small-satellite', ...Object.values(basics)].map((part, id) => ({
      id,
      part,
      supplier: 'standard',
      paid: 0.2,
      arrives: 0,
      delivered: true,
      craft: 40,
    }));
    const pink = must(company, choose(0));
    expect(pink.money).toBeCloseTo(company.money + 0.4);
    expect(pink.crafts[0]?.pink).toBe(true);
    expect(successRange(pink, pink.crafts[0]!)[0]).toBeLessThan(
      successRange(company, company.crafts[0]!)[0],
    );
    const plain = must(company, choose(1));
    expect(plain.crafts[0]?.pink).toBeUndefined();
    const { crew } = plain;
    expect(trust({ ...company, crew: crew! })).toBeGreaterThan(1);
  });

  it('tells a late end when its day has come', () => {
    let company = must(withMoment('shirts'), choose(0));
    expect(company.money).toBeCloseTo(12 - 0.15);
    expect(company.crew?.open).toHaveLength(1);
    while (company.day < 25) company = play(company, 25);
    expect(company.crew?.told?.key).toBe('shirts');
    expect(company.crew?.open).toHaveLength(0);
  });

  it('is refused without the money or without a question', () => {
    expect(refusal(withMoment('auction', { money: 0.1 }), choose(0))).toBe('not-enough-money');
    expect(refusal(agency(), choose(0))).toBe('nothing-to-choose');
  });

  it('survives saving, and older or broken saves go on without it', () => {
    const company = withMoment('goat');
    expect(readSave(writeSave({ company, seen: 0 }))?.company).toEqual(company);
    const old = agency();
    expect(readSave(writeSave({ company: old, seen: 0 }))?.company).toEqual(old);
    const broken = { ...company, crew: { moment: { key: 'nonsense' } } } as unknown as Company;
    expect(readSave(writeSave({ company: broken, seen: 0 }))?.company.crew).toBeUndefined();
  });
});

describe('crazy contracts', () => {
  it('can all be built in more than one way, and pay about twice the usual with nothing in advance', () => {
    const company = start({ technologies: Object.keys(TECHNOLOGIES) });
    for (const bet of BETS) {
      const known = { ...company, technologies: [...bet.technologies] };
      expect(ways(known, needsOf(bet.key), 2), bet.key).toBe(2);
      expect(bet.pay).toBeGreaterThan(5);
      expect(bet.advance).toBe(0);
    }
  });

  it('cost money and the good name if the satellite is lost', () => {
    const company = agency();
    const bet = signed(50, 'bet-piano');
    company.contracts = [{ ...bet, stage: 'offered', paid: 0, pay: 10 }];
    expect(sign(50)(company)).toBeNull();
    expect(company.money).toBe(12);
    settle(company, 50, 'lost');
    expect(company.money).toBeLessThan(10);
    expect(trust(company)).toBeLessThan(1);
  });

  it('come now and then to an agency that has flown, next to the ordinary offers', () => {
    let company = agency({ reports: [firstFlight, firstFlight] });
    company.contracts = [{ ...signed(3, 'university-radio'), stage: 'done' }];
    company.achieved = ['university-radio'];
    company.calendar.push({ id: 2, day: 15, type: 'offers', about: 0 });
    const seen = new Set<string>();
    while (company.day < 1200) {
      company = play(company, company.day + 5);
      if (company.crew?.moment) company = must(company, choose(1));
      const offers = openOffers(company);
      const bets = offers.filter(({ mission }) => mission.startsWith('bet-'));
      expect(bets.length).toBeLessThanOrEqual(1);
      if (bets[0]) {
        seen.add(bets[0].mission);
        expect(offers.length).toBeGreaterThan(2);
      }
    }
    expect(seen.size).toBeGreaterThan(3);
  });
});

const late = (): Company => ({ ...agency(), day: 190, contracts: [signed(50, 'ship-tracking')] });
const job = (company: Company): Contract => company.contracts[0]!;

describe('a job that is late', () => {
  it('gets a later date once, for less money', () => {
    const company = must(late(), extend(50));
    expect(job(company).deadline).toBe(190 + LATER.days);
    expect(job(company).pay).toBeLessThan(5);
    expect(refusal({ ...company, day: 400 }, extend(50))).toBe('no-later-date');
    expect(refusal({ ...late(), day: 100 }, extend(50))).toBe('no-later-date');
  });

  it('can be handed back for the advance, and the satellite stays', () => {
    const company = late();
    company.crafts = [
      {
        id: 7,
        design: 1,
        contract: 50,
        stage: 'ready',
        until: null,
        risks: [],
        faults: [],
        tests: [],
        insured: false,
        cost: 1,
      },
    ];
    const without = must(company, handBack(50));
    expect(without.money).toBeCloseTo(12 - 1.5);
    expect(without.crafts[0]?.contract).toBeNull();
    expect(ordinaryContracts(without)).toBe(0);
    expect(trust(without)).toBeLessThan(1);
    company.crafts[0]!.stage = 'waiting';
    expect(cannotHandBack(company, job(company))).toBe('already-on-rocket');
    expect(cannotHandBack(company, signed(51, 'earth-photos'))).toBe('cannot-hand-back');
  });
});

it('counts neither the milestone nor a rush job among the three jobs', () => {
  const contracts = ['earth-photos', 'rescue-job', 'ship-tracking', 'bet-ring'].map((key, i) =>
    signed(i, key),
  );
  expect(ordinaryContracts(start({ contracts }))).toBe(2);
});

it('recommends at most three ways out, and never the sale of the only hall', () => {
  const hall = { id: 1, kind: 'hall', plot: 0, level: 1, works: null } as const;
  const more = (['tests', 'lab', 'control', 'warehouse'] as const).map((kind, i) => ({
    ...hall,
    id: i + 2,
    kind,
    plot: i + 1,
  }));
  for (const buildings of [[hall], [hall, ...more]])
    for (const contracts of [[], [signed(9, 'rescue-job')]]) {
      const company = start({ money: -1, rescue: true, buildings: [...buildings], contracts });
      const { best, others } = rankedRescues(company);
      expect(best.length).toBeGreaterThan(0);
      expect(best.length).toBeLessThanOrEqual(3);
      expect(best).not.toContainEqual(expect.objectContaining({ kind: 'sell', building: 1 }));
      expect(others).toContainEqual(expect.objectContaining({ kind: 'sell', building: 1 }));
    }
});

it('makes second-hand parts cheap, quick and risky', () => {
  const company = start({ reports: [firstFlight], contracts: [signed(5, 'small-message-low')] });
  company.designs = [{ id: 1, name: 'x', body: 'small-satellite', parts: { ...basics }, flown: 0 }];
  const chance = (supplier: 'surplus' | 'standard') => {
    const now = must(company, startCraft(1, 5, supplier));
    return successRange(now, now.crafts[0]!)[1];
  };
  expect(chance('surplus')).toBeLessThan(chance('standard') - 0.15);
  for (const part of [...Object.keys(PARTS), ...Object.keys(BODIES)])
    expect(originText(part)).not.toBe('');
});

describe('what the crew says', () => {
  it('has words for every moment and every end, and not too many', () => {
    expect(Object.keys(moments).toSorted()).toEqual(Object.keys(MOMENTS).toSorted());
    expect(Object.keys(moments).length).toBeGreaterThanOrEqual(20);
    for (const [key, { sides }] of Object.entries(moments))
      sides.forEach(([, argument, ends], side) => {
        expect(ends).toHaveLength(MOMENTS[key]!.choices[side as 0 | 1].ends.length);
        expect(words(argument)).toBeLessThanOrEqual(12);
      });
  });

  it('has at least eight short lines for every character', () => {
    for (const person of Object.keys(LEADERS)) {
      expect(quotes[person]).toBeTruthy();
      const all = Object.values(lines[natureOf(person)]).flat();
      expect(all.length).toBeGreaterThanOrEqual(8);
      expect(new Set(all).size).toBe(all.length);
      for (const line of all) expect([line, words(line) <= 12]).toEqual([line, true]);
    }
  });
});

describe('what people say', () => {
  it('fits what they are doing: nobody is bored while building', () => {
    const lupe = { person: 'lupe-carranza', experience: 0 };
    const idle = start({ reports: [firstFlight] });
    idle.teams.assembly = { leader: lupe, size: 2, tired: 0 };
    const craft = {
      id: 7,
      design: 1,
      contract: null,
      stage: 'assembly' as const,
      until: 10,
      risks: [],
      faults: [],
      tests: [],
      insured: false,
      cost: 1,
    };
    const heard = (company: Company) =>
      Array.from({ length: 12 }, () => speechFor(company, 'quiet')?.words ?? '');
    expect(heard({ ...idle, crafts: [craft] }).some((one) => IDLE_LINES.includes(one))).toBe(false);
    expect(heard(idle).some((one) => IDLE_LINES.includes(one))).toBe(true);
    // Every one of these is still a line that somebody says.
    const all = Object.values(lines).flatMap(({ quiet }) => quiet);
    expect(IDLE_LINES.every((one) => all.includes(one))).toBe(true);
  });
});
