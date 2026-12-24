import { describe, expect, it, vi } from 'vitest';
import { MISSIONS, findMission } from '../../src/data/company/missions.ts';
import {
  contractHandlers,
  openOffers,
  progress,
  settle,
  sign,
  trust,
  startContracts,
} from '../../src/game/company/contracts.ts';
import { act, advance } from '../../src/game/company/engine.ts';
import type { Company, Contract, Difficulty } from '../../src/game/company/state.ts';
import { companyTextA } from '../../src/text/company-a.ts';

vi.mock('../../src/game/company/people.ts', () => ({ salaries: () => 0 }));
vi.mock('../../src/game/company/research.ts', () => ({
  researchCosts: () => 0,
  knows: (state: Company, key: string) => state.technologies.includes(key),
}));

const ALL = [
  'earth-camera',
  'better-antenna',
  'reliable-electronics',
  'small-thrusters',
  'star-tracker',
];

const team = () => ({ leader: null, size: 0, tired: 0 });
function company(dice = 7, difficulty: Difficulty = 'normal'): Company {
  const state: Company = {
    version: 1,
    name: 'Test',
    difficulty,
    day: 0,
    dice,
    nextId: 1,
    money: 12,
    bookings: [],
    plots: 4,
    buildings: [],
    teams: { engineering: team(), assembly: team(), research: team(), operations: team() },
    applicants: [],
    stock: [],
    designs: [],
    crafts: [],
    contracts: [],
    technologies: [],
    research: [],
    satellites: [],
    reports: [],
    achieved: [],
    rescue: false,
    calendar: [],
    notices: [],
  };
  startContracts(state);
  return state;
}
function signed(state: Company, mission: string): Contract {
  const contract = openOffers(state).find((c) => c.mission === mission);
  if (!contract) throw new Error(`No offer for ${mission}.`);
  const why = sign(contract.id)(state);
  if (why) throw new Error(why);
  return contract;
}
/** The first job is done, so the other clients come. */
function known(dice = 7, technologies: string[] = []): Company {
  const state = company(dice);
  state.technologies = technologies;
  settle(state, signed(state, 'university-radio').id, 'success');
  return state;
}
function pass(state: Company, until: number, step = Infinity): Company {
  let now = state;
  while (now.day < until) now = advance(now, Math.min(until, now.day + step), contractHandlers);
  return now;
}
const ordinary = (state: Company) =>
  openOffers(state).filter((c) => findMission(c.mission).type !== 'milestone');

const days = (difficulty: Difficulty) => company(7, difficulty).contracts[0]?.days ?? 0;

describe('offers', () => {
  it('begin with the university radio alone, for as long as it takes', () => {
    for (const day of [0, 400]) {
      const offers = openOffers(pass(company(), day));
      expect(offers.map((c) => c.mission)).toEqual(['university-radio']);
      expect(findMission('university-radio').technologies).toEqual([]);
    }
  });

  it('come and go afterwards, with two to four at a time and always two that can be done', () => {
    for (const technologies of [[], ['earth-camera'], ALL])
      for (let dice = 1; dice < 12; dice++) {
        let state = known(dice * 1000, technologies);
        const seen = new Set<number>();
        for (let day = 0; day < 700; day += 5) {
          state = pass(state, day);
          const offers = ordinary(state);
          expect(offers.length).toBeGreaterThanOrEqual(2);
          expect(offers.length).toBeLessThanOrEqual(4);
          const possible = offers.filter((c) =>
            findMission(c.mission).technologies.every((t) => technologies.includes(t)),
          );
          expect(possible.length).toBeGreaterThanOrEqual(2);
          for (const offer of offers) {
            expect(offer.offeredUntil).toBeGreaterThanOrEqual(state.day);
            seen.add(offer.id);
          }
        }
        expect(seen.size).toBeGreaterThan(8);
      }
  });

  it('bring every handmade mission to a player who waits', () => {
    const wise = known(5, ALL);
    // Some clients have to hear of a few successes first.
    wise.reports = Array.from({ length: 5 }, (_, i) => ({
      craft: -1 - i,
      day: 0,
      outcome: 'success',
      fault: null,
      test: null,
      pay: 1,
    }));
    const state = pass(wise, 4000);
    const seen = new Set(state.notices.map((n) => n.values['mission']));
    for (const mission of MISSIONS.filter((m) => m.type === 'handmade' || m.type === 'milestone'))
      expect(seen).toContain(mission.key);
  });

  it('bring the first job back until it has worked, without a fifth offer', () => {
    let state = company(3);
    for (let attempt = 0; attempt < 6; attempt++) {
      const contract = signed(state, 'university-radio');
      state = pass(state, state.day + 100);
      settle(state, contract.id, attempt % 2 ? 'partial' : 'lost');
      expect(ordinary(state).map((c) => c.mission)).toContain('university-radio');
      expect(ordinary(state).length).toBeLessThanOrEqual(4);
    }
    settle(state, signed(state, 'university-radio').id, 'success');
    expect(openOffers(state).map((c) => c.mission)).not.toContain('university-radio');
  });

  it('pay about what the spec expects in chapter 1', () => {
    const state = pass(known(9, ALL), 700);
    const small = state.contracts.filter((c) => c.mission.startsWith('small-'));
    const average = small.reduce((sum, c) => sum + c.pay, 0) / small.length;
    expect(average).toBeGreaterThan(4);
    expect(average).toBeLessThan(6);
  });

  it('have shorter deadlines on hard and longer ones on easy', () => {
    expect(days('easy')).toBeGreaterThan(days('normal'));
    expect(days('hard')).toBeLessThan(days('normal'));
  });
});

describe('signing', () => {
  it('pays 30% at once', () => {
    const state = company();
    const contract = signed(state, 'university-radio');
    // Everything that a client pays is a whole number of tenths.
    expect(contract.paid).toBe(Math.round(3 * contract.pay) / 10);
    expect(state.money).toBeCloseTo(12 + contract.paid);
    expect(contract.deadline).toBe(contract.days);
    expect(sign(contract.id)(state)).toBe('offer-gone');
  });

  it('is refused without the technology, for old offers and for too many jobs', () => {
    const state = known();
    const milestone = openOffers(state).find((c) => c.mission === 'earth-photos');
    if (!milestone) throw new Error('The milestone is missing.');
    const before = JSON.stringify(state);
    expect(act(state, sign(milestone.id))).toEqual({ ok: false, why: 'technology-missing' });
    expect(sign(milestone.id)(state)).toBe('technology-missing');
    expect(sign(999_999)(state)).toBe('offer-gone');
    expect(JSON.stringify(state)).toBe(before);

    state.technologies = ALL;
    for (let i = 0; i < 3; i++) expect(sign(ordinary(state)[0]?.id ?? -1)(state)).toBeNull();
    expect(sign(ordinary(state)[0]?.id ?? -1)(state)).toBe('too-many-contracts');
    // The milestone is always possible next to other work.
    expect(sign(milestone.id)(state)).toBeNull();
    for (const key of ['technology-missing', 'offer-gone', 'too-many-contracts'])
      expect(companyTextA.refusals).toHaveProperty(key);
  });
});

function flown(outcome: 'success' | 'partial' | 'lost', day = 10, dice = 7) {
  const start = company(dice);
  const { id, pay } = signed(start, 'university-radio');
  const state = pass(start, day);
  const paid = settle(state, id, outcome);
  const contract = state.contracts.find((c) => c.id === id);
  return { state, contract, share: (contract?.paid ?? 0) / pay, paid, id };
}

it('pays less to an agency that has lost satellites, but only for a year', () => {
  const agency = known(4, []);
  const lost = { craft: 1, day: 0, outcome: 'lost', fault: null, test: null, pay: 0 } as const;
  expect(trust(agency)).toBe(1);
  agency.reports = [lost];
  expect(trust(agency)).toBeCloseTo(0.88);
  agency.reports = Array.from({ length: 20 }, () => lost);
  expect(trust(agency)).toBe(0.6);
  agency.day = 400;
  expect(trust(agency)).toBe(1);
});

describe('the pay after a flight', () => {
  it('is the whole rest after a success', () => {
    const { state, contract, share, paid, id } = flown('success');
    expect(share).toBeCloseTo(1);
    expect(state.money).toBeCloseTo(12 + (contract?.pay ?? 0));
    expect(Math.abs(paid - 0.7 * (contract?.pay ?? 0))).toBeLessThan(0.0501);
    expect(contract?.stage).toBe('done');
    expect(state.achieved).toEqual(['university-radio']);
    expect(settle(state, id, 'success')).toBe(0);
  });

  it('is a third to two thirds of the rest after a partial success', () => {
    const shares = Array.from({ length: 40 }, (_, i) => flown('partial', 10, i * 977).share);
    // The advance of 30% stays, and the client pays a part of the other 70%.
    expect(Math.min(...shares)).toBeGreaterThanOrEqual(0.3 + 0.7 * 0.35 - 0.012);
    expect(Math.max(...shares)).toBeLessThanOrEqual(0.3 + 0.7 * 0.65 + 0.012);
    expect(new Set(shares).size).toBeGreaterThan(8);
    expect(flown('partial').state.achieved).toEqual([]);
  });

  it('is nothing more after a loss, and the advance stays', () => {
    const { state, contract, paid } = flown('lost');
    expect(paid).toBe(0);
    expect(contract?.stage).toBe('failed');
    expect(Math.abs(state.money - 12 - 0.3 * (contract?.pay ?? 0))).toBeLessThan(0.0501);
  });

  it('falls in steps after the deadline, but the job can still be done', () => {
    const limit = findMission('university-radio').days;
    const share = (late: number) => flown('success', limit + late).share;
    expect(share(0)).toBeCloseTo(1);
    expect(share(1)).toBeLessThan(1);
    expect(share(20)).toBe(share(1));
    expect(share(40)).toBeLessThan(share(20));
    expect(share(3000)).toBeGreaterThanOrEqual(0.5);
    const { notices } = flown('success', limit + 1).state;
    expect(notices.some((n) => n.kind === 'deadline-missed' && n.stop)).toBe(true);
    expect(pass(flown('success').state, 400).notices.map((n) => n.kind)).not.toContain(
      'deadline-missed',
    );
  });
});

describe('the milestone', () => {
  const mission = findMission('earth-photos');

  it('pays 15 M in stages for three working satellites', () => {
    const state = known(7, ALL);
    const before = state.money;
    const contract = signed(state, 'earth-photos');
    const payments = [contract.paid];
    for (let flight = 1; flight <= 3; flight++) {
      payments.push(settle(state, contract.id, 'success'));
      expect(progress(state, mission)).toEqual({ done: flight, needed: 3 });
      expect(contract.stage).toBe(flight < 3 ? 'signed' : 'done');
    }
    for (const payment of payments) expect(payment).toBeGreaterThan(2);
    expect(state.money - before).toBeCloseTo(15);
    expect(state.achieved).toContain('earth-photos');
    expect(state.notices.some((n) => n.kind === 'milestone-reached' && n.stop)).toBe(true);
    expect(openOffers(state).map((c) => c.mission)).not.toContain('earth-photos');
  });

  it('goes on after losses and half successes, without paying more than 15 M', () => {
    const state = known(7, ALL);
    const contract = signed(state, 'earth-photos');
    expect(settle(state, contract.id, 'lost')).toBe(0);
    expect(settle(state, contract.id, 'partial')).toBeGreaterThan(0);
    expect(progress(state, mission).done).toBe(0);
    for (let flight = 0; flight < 3; flight++)
      expect(settle(state, contract.id, 'success')).toBeGreaterThan(1);
    expect(contract.stage).toBe('done');
    expect(contract.paid).toBeCloseTo(15);
  });
});

it('has the same offers in one jump and in many small steps', () => {
  const start = known(11, ALL);
  const jump = pass(start, 600);
  expect(pass(start, 600, 1)).toEqual(jump);
  expect(pass(start, 600, 0.7)).toEqual(jump);
});

it('ignores calendar entries about contracts that are gone', () => {
  const state = company();
  for (const type of ['offer-ends', 'deadline'])
    expect(() => contractHandlers[type]?.(state, 555)).not.toThrow();
  expect(settle(state, 555, 'success')).toBe(0);
});

it('has a name for every mission, client and notice', () => {
  const { missions, smallJobs, smallOrbits, clients, notices } = companyTextA;
  for (const { key, client } of MISSIONS) {
    const [, job, orbit] = key.split('-');
    if (key.startsWith('small-')) {
      expect(smallJobs).toHaveProperty(job ?? '');
      expect(smallOrbits).toHaveProperty(orbit ?? '');
    } else {
      expect(missions).toHaveProperty(key);
      expect(clients).toHaveProperty(client);
    }
  }
  for (const notice of pass(known(4, ALL), 500).notices) {
    expect(notices).toHaveProperty(notice.kind);
    expect(clients).toHaveProperty(String(notice.values['client']));
  }
});
