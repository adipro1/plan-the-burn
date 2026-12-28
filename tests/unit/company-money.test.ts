import { describe, expect, it, vi } from 'vitest';
import { act, advance, book, clone, roll } from '../../src/game/company/engine.ts';
import type { Handlers } from '../../src/game/company/engine.ts';
import { BUILDINGS } from '../../src/data/company/buildings.ts';
import { findMission } from '../../src/data/company/missions.ts';
import {
  contractHandlers,
  settle,
  sign,
  startContracts,
} from '../../src/game/company/contracts.ts';
import {
  buyPlot,
  inUse,
  landHandlers,
  placeBuilding,
  sellBuilding,
  upgrade,
} from '../../src/game/company/land.ts';
import {
  checkMoney,
  fixedCosts,
  forecast,
  moneyHandlers,
  monthlyIncome,
  rescueOptions,
  startMoney,
  startMonths,
  takeRescue,
} from '../../src/game/company/money.ts';
import type { BuildingKind, Company, TeamName } from '../../src/game/company/state.ts';
import { companyTextA } from '../../src/text/company-a.ts';

// The salaries of the spec: an average leader costs 0.025 M a month, everybody else 0.008 M.
vi.mock('../../src/game/company/people.ts', () => ({
  salaries: (state: Company) =>
    Object.values(state.teams).reduce(
      (sum, team) => sum + (team.leader ? 0.025 : 0) + team.size * 0.008,
      0,
    ),
}));
vi.mock('../../src/game/company/research.ts', () => ({
  runningProjects: (state: Company) => state.research,
  researchCosts: (state: Company) => state.research.length * 0.05,
  knows: (state: Company, key: string) => state.technologies.includes(key),
}));

const handlers: Handlers = { ...landHandlers, ...moneyHandlers, ...contractHandlers };
const TEAMS: TeamName[] = ['engineering', 'assembly', 'research', 'operations'];

const team = () => ({ leader: null, size: 0, tired: 0 });
function company(money = 12, dice = 7): Company {
  const state: Company = {
    version: 1,
    name: 'Test',
    difficulty: 'normal',
    day: 0,
    dice,
    nextId: 1,
    money,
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
  startMonths(state);
  startContracts(state);
  return state;
}
function addBuildings(state: Company, ...kinds: BuildingKind[]): void {
  for (const kind of kinds)
    state.buildings.push({
      id: state.nextId++,
      kind,
      plot: state.buildings.length,
      level: 1,
      works: null,
    });
}
function staffed(state: Company, size: number): Company {
  for (const name of TEAMS)
    state.teams[name] = { leader: { person: name, experience: 0 }, size, tired: 0 };
  return state;
}
/** Lets time pass and goes on after every stop, unless the money is gone. */
function pass(state: Company, until: number, step = Infinity): Company {
  let now = state;
  while (now.day < until && !now.rescue)
    now = advance(now, Math.min(until, now.day + step), handlers);
  return now;
}
const sum = (state: Company, kind: string) =>
  state.bookings.filter((b) => b.kind === kind).reduce((total, b) => total + b.amount, 0);

describe('a month', () => {
  it('costs about 0.3 M in chapter 1 with a usual team', () => {
    const state = staffed(company(), 2);
    addBuildings(state, 'office', 'hall', 'lab', 'tests', 'warehouse', 'control');
    expect(fixedCosts(state)).toBeGreaterThan(0.25);
    expect(fixedCosts(state)).toBeLessThan(0.35);
  });

  it('books salaries, upkeep and research again and again', () => {
    const state = staffed(company(), 0);
    addBuildings(state, 'hall');
    state.research.push({ technology: 'earth-camera', done: 0, needed: 1 });
    const later = pass(state, 95);
    expect(sum(later, 'salaries')).toBeCloseTo(-0.3);
    expect(sum(later, 'upkeep')).toBeCloseTo(-3 * BUILDINGS.hall[1].upkeep);
    expect(sum(later, 'research')).toBeCloseTo(-0.15);
    expect(later.money).toBeCloseTo(12 - 3 * fixedCosts(state));
  });

  it('brings the income of satellites until they stop working', () => {
    const state = company();
    state.satellites.push({ id: 90, mission: 'weather-camera', design: 1, income: 0.1, until: 75 });
    expect(monthlyIncome(state)).toBe(0.1);
    const later = pass(state, 200);
    expect(sum(later, 'satellite')).toBeCloseTo(0.25);
    expect(later.satellites).toEqual([]);
    expect(later.notices.filter((n) => n.kind === 'satellite-retired')).toHaveLength(1);
  });

  it('comes out as forecast', () => {
    const state = staffed(company(), 1);
    state.satellites.push({ id: 90, mission: 'weather-camera', design: 1, income: 0.1, until: 75 });
    const coming = forecast(state, 5);
    expect(coming.map((month) => month.day)).toEqual([30, 60, 90, 120, 150]);
    for (const { day, money } of coming) expect(pass(state, day).money).toBeCloseTo(money, 5);
  });

  it('keeps the bookings of 24 months', () => {
    const later = pass(staffed(company(50), 0), 1200);
    expect(later.bookings.length).toBeGreaterThan(20);
    expect(later.bookings[0]?.day).toBeGreaterThanOrEqual(1200 - 24 * 30);
  });

  it('starts with the money of the difficulty', () => {
    expect(startMoney).toEqual({ easy: 12, normal: 8, hard: 7 });
  });
});

describe('time', () => {
  it('has the same result in one jump and in many small steps', () => {
    const state = staffed(company(20), 2);
    addBuildings(state, 'hall');
    const started = act(state, placeBuilding('lab', 2));
    if (!started.ok) throw new Error(started.why);
    settleFirst(started.company);
    const jump = pass(started.company, 700);
    expect(jump.day).toBe(700);
    expect(jump.contracts.length).toBeGreaterThan(3);
    expect(pass(started.company, 700, 1)).toEqual(jump);
    expect(pass(started.company, 700, 0.37)).toEqual(jump);
    // A game that was saved and loaded in between goes on in the same way.
    const saved = JSON.parse(JSON.stringify(pass(started.company, 333))) as Company;
    expect(pass(saved, 700)).toEqual(jump);
  });
});

function settleFirst(state: Company): void {
  const first = state.contracts[0];
  if (!first || sign(first.id)(state) !== null) throw new Error('The first job is missing.');
  settle(state, first.id, 'success');
}

/** Money is gone at the first month's end. */
function broke(): Company {
  const state = staffed(company(0.1), 3);
  addBuildings(state, 'office', 'hall', 'lab');
  return pass(state, 100);
}
const optionFor = (state: Company, kind: string) => {
  const found = rescueOptions(state).find((o) => o.kind === kind);
  if (!found) throw new Error(`No option ${kind}.`);
  return found;
};
const take = (state: Company, kind: string) => {
  const result = act(state, takeRescue(optionFor(state, kind)));
  if (!result.ok) throw new Error(result.why);
  return result.company;
};

describe('when the money runs out', () => {
  it('stops time and offers several ways out', () => {
    const state = broke();
    expect(state.day).toBe(30);
    expect(state.rescue).toBe(true);
    expect(state.notices.some((n) => n.kind === 'money-gone' && n.stop)).toBe(true);
    expect(advance(state, 500, handlers).day).toBe(30);
    expect(new Set(rescueOptions(state).map((o) => o.kind))).toEqual(
      new Set(['sell', 'let-go', 'contract', 'aunt']),
    );
    // The office is full of people.
    const office = state.buildings.find((b) => b.kind === 'office')?.id;
    expect(rescueOptions(state).some((o) => o.kind === 'sell' && o.building === office)).toBe(
      false,
    );
  });

  it('goes on after a building was sold', () => {
    const state = broke();
    const after = take(state, 'sell');
    expect(after.money).toBeGreaterThan(0);
    expect(after.rescue).toBe(false);
    expect(after.buildings).toHaveLength(2);
  });

  it('goes on with lower costs after people have left', () => {
    const state = broke();
    const after = take(state, 'let-go');
    expect(fixedCosts(after)).toBeLessThan(fixedCosts(state));
    expect(after.rescue).toBe(false);
    // The debt is still there, so the question comes back at the next month's end.
    expect(pass(after, 200).day).toBe(60);
  });

  it('goes on with a badly paid contract that brings most of its money at once', () => {
    const state = broke();
    const after = take(state, 'contract');
    const contract = after.contracts.at(-1);
    expect(after.rescue).toBe(false);
    expect(after.money).toBeGreaterThan(2.5);
    expect(contract?.stage).toBe('signed');
    expect(contract?.days).toBeLessThan(findMission('university-radio').days);
    expect((contract?.pay ?? 0) - (contract?.paid ?? 0)).toBeLessThan(1.2);
    expect(rescueOptions({ ...after, money: 0.5 }).some((o) => o.kind === 'contract')).toBe(false);
  });

  it('refuses a rescue that is not on offer', () => {
    const rich = company();
    expect(rescueOptions(rich)).toEqual([]);
    const refusal = act(rich, takeRescue({ kind: 'contract', gain: 1000 }));
    expect(refusal).toEqual({ ok: false, why: 'rescue-not-possible' });
    expect(companyTextA.refusals).toHaveProperty('rescue-not-possible');
    const state = broke();
    const greedy = act(state, takeRescue({ kind: 'contract', gain: 1000 }));
    expect(greedy.ok && greedy.company.money).toBeLessThan(10);
  });

  it('also stops after a cost that nobody could refuse', () => {
    const state = company(0.1);
    book(state, 'operations', -0.2);
    checkMoney(state);
    expect(state.rescue).toBe(true);
  });
});

/** Everything a careless player can do with the land and the money, chosen by dice. */
function blunder(state: Company): Company {
  const any = <T>(list: readonly T[]): T | undefined => list[Math.floor(roll(state) * list.length)];
  const attempt = (change: Parameters<typeof act>[1]) => {
    const result = act(state, change);
    return result.ok ? result.company : state;
  };
  const building = any(state.buildings)?.id ?? -1;
  const signed = any(state.contracts.filter((c) => c.stage === 'signed'));
  const choice = Math.floor(roll(state) * 9);
  if (choice === 0)
    return attempt(
      placeBuilding(
        any(Object.keys(BUILDINGS) as BuildingKind[]) ?? 'lab',
        Math.floor(roll(state) * state.plots),
      ),
    );
  if (choice === 1) return attempt(upgrade(building));
  if (choice === 2) return attempt(sellBuilding(building));
  if (choice === 3) return attempt(buyPlot());
  if (choice === 4) return attempt(sign(any(state.contracts)?.id ?? -1));
  if (choice === 5) {
    const chosen = state.teams[any(TEAMS) ?? 'assembly'];
    chosen.leader = { person: 'somebody', experience: 0 };
    chosen.size += Math.floor(roll(state) * 4);
  }
  // Parts for a spacecraft that is then lost.
  if (choice === 6 && state.money >= 2) {
    book(state, 'parts', -2);
    if (signed) settle(state, signed.id, 'lost');
  }
  if (choice === 7) book(state, 'parts', -Math.max(0, state.money));
  if (choice === 8 && state.research.length < 3)
    state.research.push({ technology: 'x', done: 0, needed: 1 });
  return state;
}

/** Someone with a hall or a place for one, a job that needs no research, and the money for a small satellite. */
function canWork(state: Company): boolean {
  const hall = state.buildings.some((b) => b.kind === 'hall');
  const job = state.contracts.some(
    (c) =>
      (c.stage === 'signed' || c.stage === 'offered') &&
      findMission(c.mission).technologies.every((t) => state.technologies.includes(t)),
  );
  const place =
    hall ||
    state.buildings.length < state.plots ||
    state.buildings.some((building) => !inUse(state, building));
  return job && place && state.money >= 2.5 + (hall ? 0 : BUILDINGS.hall[1].cost);
}

function resultOf(state: Company, option: Parameters<typeof takeRescue>[0]): Company {
  const result = act(state, takeRescue(option));
  if (!result.ok) throw new Error(result.why);
  return result.company;
}

/** Takes a rush job if there is one, and otherwise sells and saves until there is. */
function recover(start: Company): Company {
  let state = clone(start);
  for (let steps = 0; steps < 100 && !canWork(state); steps++) {
    // Whoever has a little, but not enough, can always spend it on parts first.
    if (!state.rescue && state.money >= 1) book(state, 'parts', 0.5 - state.money);
    const options = rescueOptions(state);
    const best = options.find((o) => o.kind === 'contract') ?? options[0];
    if (!best) throw new Error('There is no way out.');
    state = resultOf(state, best);
  }
  return state;
}

describe('the game never ends because of money', () => {
  it('leads back to work from every mess that a careless player can make', () => {
    let rescues = 0;
    for (let game = 1; game <= 20; game++) {
      let state = company(3, game * 7919);
      for (let turn = 0; turn < 120; turn++) {
        state = blunder(clone(state));
        state = advance(state, state.day + roll(state) * 25, handlers);
        if (state.rescue) {
          rescues++;
          const options = rescueOptions(state);
          expect(options.length).toBeGreaterThan(0);
          // Everything on offer really works.
          for (const option of options) expect(act(state, takeRescue(option)).ok).toBe(true);
          const chosen = options[Math.floor(roll(state) * options.length)];
          if (chosen) state = resultOf(state, chosen);
        }
        expect(canWork(recover(state))).toBe(true);
      }
    }
    expect(rescues).toBeGreaterThan(50);
  }, 30_000);
});
