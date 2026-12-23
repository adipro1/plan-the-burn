import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILDINGS } from '../../src/data/company/buildings.ts';
import { act, advance } from '../../src/game/company/engine.ts';
import type { Change } from '../../src/game/company/engine.ts';
import {
  buyPlot,
  controlRoom,
  hallLimit,
  labRoom,
  landHandlers,
  levelOf,
  officeRoom,
  placeBuilding,
  sellBuilding,
  upgrade,
  warehouseRoom,
} from '../../src/game/company/land.ts';
import type { BuildingKind, Company, Craft, Level } from '../../src/game/company/state.ts';
import { companyTextA } from '../../src/text/company-a.ts';

vi.mock('../../src/game/company/people.ts', () => ({ salaries: () => 0 }));
vi.mock('../../src/game/company/research.ts', () => ({
  runningProjects: (state: Company) => state.research,
  researchCosts: () => 0,
  knows: () => false,
}));

const team = () => ({ leader: null, size: 0, tired: 0 });
function company(money = 12): Company {
  return {
    version: 1,
    name: 'Test',
    difficulty: 'normal',
    day: 0,
    dice: 7,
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
}

function done(state: Company, change: Change): Company {
  const result = act(state, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
}
function refused(state: Company, change: Change): string {
  const before = JSON.stringify(state);
  const result = act(state, change);
  expect(JSON.stringify(state)).toBe(before);
  // A refusal must not have touched the state it was given either.
  const same = JSON.parse(before) as Company;
  change(same);
  expect(JSON.stringify(same)).toBe(before);
  if (result.ok) throw new Error('It was allowed.');
  expect(companyTextA.refusals).toHaveProperty(result.why);
  return result.why;
}
const later = (state: Company, days: number) => advance(state, state.day + days, landHandlers);
const idOf = (state: Company, kind: BuildingKind) =>
  state.buildings.find((b) => b.kind === kind)?.id ?? -1;

/** Finished buildings, one on each plot. */
function withBuildings(...built: [BuildingKind, 0 | Level][]): Company {
  const state = company(100);
  state.plots = 12;
  built.forEach(([kind, level], plot) =>
    state.buildings.push({ id: state.nextId++, kind, plot, level, works: null }),
  );
  return state;
}
function craft(stage: Craft['stage'], id = 900): Craft {
  return {
    id,
    design: 1,
    contract: null,
    stage,
    until: null,
    risks: [],
    faults: [],
    tests: [],
    insured: false,
    cost: 0,
  };
}

describe('building', () => {
  let state: Company;
  beforeEach(() => {
    state = company();
  });

  it('costs what the spec says and opens after the building time', () => {
    const started = done(state, placeBuilding('hall', 0));
    expect(started.money).toBe(10.5);
    expect(levelOf(started, 'hall')).toBe(0);
    expect(hallLimit(started)).toBe(0);
    const { days } = BUILDINGS.hall[1];
    expect(levelOf(later(started, days - 1), 'hall')).toBe(0);
    const ready = later(started, days + 10);
    expect(levelOf(ready, 'hall')).toBe(1);
    expect(hallLimit(ready)).toBe(500);
    // Time stops, because the player was waiting for it.
    expect(ready.day).toBe(days);
  });

  it('needs a free plot of your own and enough money', () => {
    expect(refused(state, placeBuilding('office', 4))).toBe('plot-not-yours');
    expect(refused(state, placeBuilding('office', 0.5))).toBe('plot-not-yours');
    const one = done(state, placeBuilding('office', 2));
    expect(refused(one, placeBuilding('lab', 2))).toBe('plot-taken');
    expect(refused(company(1.4), placeBuilding('hall', 0))).toBe('not-enough-money');
  });

  it('has no launch pad before chapter 2', () => {
    expect(refused(company(100), placeBuilding('pad', 0))).toBe('chapter-not-open');
  });

  it('keeps the old level open during an extension', () => {
    const started = done(withBuildings(['hall', 1]), upgrade(1));
    expect(started.money).toBe(94);
    expect(hallLimit(started)).toBe(500);
    expect(refused(started, upgrade(1))).toBe('builders-at-work');
    expect(hallLimit(later(started, 400))).toBe(5000);
  });

  it('ends at level 3', () => {
    expect(refused(withBuildings(['lab', 3]), upgrade(1))).toBe('highest-level');
    expect(refused(state, upgrade(77))).toBe('no-such-building');
  });

  it('has room for more with a second building, but not for heavier spacecraft', () => {
    const two = withBuildings(['hall', 1], ['hall', 2], ['control', 1], ['control', 1], ['lab', 2]);
    expect(hallLimit(two)).toBe(5000);
    expect(controlRoom(two)).toBe(6);
    expect(labRoom(two)).toBe(2);
    expect(warehouseRoom(two)).toBe(0);
  });

  it('lets a first small team and one mission manage without their buildings', () => {
    expect(officeRoom(state)).toBeGreaterThan(0);
    expect(officeRoom(state)).toBeLessThan(10);
    expect(controlRoom(state)).toBe(1);
  });
});

describe('selling a building', () => {
  it('pays half of everything it cost', () => {
    const sold = done(withBuildings(['hall', 2]), sellBuilding(1));
    expect(sold.money).toBe(103.75);
    expect(sold.buildings).toEqual([]);
  });

  it('also stops the builders', () => {
    const started = done(company(), placeBuilding('lab', 0));
    const sold = done(started, sellBuilding(idOf(started, 'lab')));
    expect(sold.money).toBeCloseTo(11.6);
    expect(sold.calendar).toEqual([]);
    expect(later(sold, 100).notices).toEqual([]);
  });

  it('is refused while the building is needed', () => {
    const full = withBuildings(
      ['office', 1],
      ['hall', 1],
      ['lab', 1],
      ['tests', 1],
      ['warehouse', 1],
      ['control', 1],
    );
    full.teams.assembly.size = 5;
    full.crafts = [craft('testing'), craft('flying', 901), craft('flying', 902)];
    full.research = [{ technology: 'earth-camera', done: 0, needed: 10 }];
    full.stock = [
      {
        id: 800,
        part: 'x',
        supplier: 'standard',
        paid: 1,
        arrives: 0,
        delivered: true,
        craft: null,
      },
    ];
    for (const kind of ['office', 'hall', 'lab', 'tests', 'warehouse', 'control'] as const)
      expect(refused(full, sellBuilding(idOf(full, kind)))).toBe(`${kind}-in-use`);

    full.teams.assembly.size = 4;
    full.crafts = [craft('gone')];
    full.research = [];
    full.stock = [];
    for (const kind of ['office', 'hall', 'lab', 'tests', 'warehouse', 'control'] as const)
      expect(act(full, sellBuilding(idOf(full, kind))).ok).toBe(true);
  });

  it('is possible if another hall of the same size is free', () => {
    const two = withBuildings(['hall', 2], ['hall', 1]);
    two.crafts = [craft('assembly')];
    expect(refused(two, sellBuilding(1))).toBe('hall-in-use');
    expect(act(two, sellBuilding(2)).ok).toBe(true);
    two.crafts.push(craft('ready', 901));
    expect(refused(two, sellBuilding(2))).toBe('hall-in-use');
  });
});

describe('land', () => {
  it('grows from four plots to twelve, and every plot costs more', () => {
    let state = company(1000);
    let last = 0;
    while (state.plots < 12) {
      const next = done(state, buyPlot());
      const price = state.money - next.money;
      expect(price).toBeGreaterThan(last);
      last = price;
      state = next;
    }
    expect(refused(state, buyPlot())).toBe('no-more-land');
    expect(act(state, placeBuilding('lab', 11)).ok).toBe(true);
    expect(refused(company(0.1), buyPlot())).toBe('not-enough-money');
  });
});

it('ignores works on a building that is gone', () => {
  const state = company();
  expect(() => landHandlers['works']?.(state, 55)).not.toThrow();
});
