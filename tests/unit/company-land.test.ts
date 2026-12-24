import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILDINGS, LEVEL_NEEDS, NEIGHBOURS } from '../../src/data/company/buildings.ts';
import { act, advance } from '../../src/game/company/engine.ts';
import type { Change } from '../../src/game/company/engine.ts';
import {
  buyPlot,
  controlRoom,
  hallLimit,
  labRoom,
  landForSale,
  landHandlers,
  levelOf,
  MOST_PLOTS,
  officeRoom,
  ownPlots,
  placeBuilding,
  sellBuilding,
  upgrade,
  warehouseRoom,
} from '../../src/game/company/land.ts';
import type {
  BuildingKind,
  Company,
  Craft,
  FlightReport,
  Level,
} from '../../src/game/company/state.ts';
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
const reportOf = (outcome: FlightReport['outcome'], number: number): FlightReport => ({
  craft: number,
  day: 0,
  outcome,
  fault: null,
  test: null,
  pay: 0,
});
/** So many good flights, and as many that did not work. */
function flown(state: Company, wins: number): Company {
  state.reports = Array.from({ length: wins }, (_, i) => [
    reportOf('success', 2 * i),
    reportOf(i % 2 ? 'partial' : 'lost', 2 * i + 1),
  ]).flat();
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
    const started = done(flown(withBuildings(['hall', 1]), 2), upgrade(1));
    expect(started.money).toBe(100 - BUILDINGS.hall[2].cost);
    expect(hallLimit(started)).toBe(500);
    expect(refused(started, upgrade(1))).toBe('builders-at-work');
    expect(hallLimit(later(started, 400))).toBe(5000);
  });

  it('gets larger only after two good flights, and to the last level in chapter 2', () => {
    const one = withBuildings(['office', 1], ['lab', 2]);
    expect(refused(flown(one, 0), upgrade(1))).toBe('more-wins');
    // What was lost or only half worked does not impress the builders.
    expect(refused(flown(one, LEVEL_NEEDS[2].wins - 1), upgrade(1))).toBe('more-wins');
    expect(act(flown(one, LEVEL_NEEDS[2].wins), upgrade(1)).ok).toBe(true);
    expect(refused(flown(one, 20), upgrade(2))).toBe('chapter-not-open');
    one.money = BUILDINGS.office[2].cost - 0.1;
    expect(refused(one, upgrade(1))).toBe('not-enough-money');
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
    expect(sold.money).toBe(100 + (BUILDINGS.hall[1].cost + BUILDINGS.hall[2].cost) / 2);
    expect(sold.buildings).toEqual([]);
  });

  it('also stops the builders', () => {
    const started = done(company(), placeBuilding('lab', 0));
    const sold = done(started, sellBuilding(idOf(started, 'lab')));
    expect(sold.money).toBeCloseTo(12 - BUILDINGS.lab[1].cost / 2);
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

  it('is possible if the other halls have enough benches', () => {
    const two = withBuildings(['hall', 2], ['hall', 1]);
    two.crafts = [craft('assembly')];
    expect(refused(two, sellBuilding(1))).toBe('hall-in-use');
    expect(act(two, sellBuilding(2)).ok).toBe(true);
    // The larger hall has two benches. A finished satellite can stand beside them.
    two.crafts.push(craft('assembly', 901), craft('ready', 902));
    expect(act(two, sellBuilding(2)).ok).toBe(true);
    two.crafts.push(craft('assembly', 903));
    expect(refused(two, sellBuilding(2))).toBe('hall-in-use');
  });

  it('keeps the only hall that a satellite fits in', () => {
    const two = withBuildings(['hall', 2], ['hall', 1]);
    const parts = { antenna: 'rod-antenna', battery: 'small-battery', panels: 'fixed-panels' };
    two.designs = [{ id: 1, name: 'A', body: 'small-satellite', parts, flown: 0 }];
    two.crafts = [craft('assembly')];
    // It is light enough for the small hall too, so the large one can go.
    expect(act(two, sellBuilding(1)).ok).toBe(true);
    // Two of them at once are not.
    two.crafts.push(craft('assembly', 901));
    expect(refused(two, sellBuilding(1))).toBe('hall-in-use');
  });
});

const own = (plots: number, money = 100): Company => ({ ...company(money), plots });
const next = (state: Company) => landForSale(state)[0]!;

describe('land', () => {
  it('is bought from one neighbour after the other, and every plot costs more', () => {
    const prices = NEIGHBOURS.map(({ price }) => price);
    expect(prices).toEqual(prices.toSorted((a, b) => a - b));
    expect(new Set(prices).size).toBe(prices.length);
    expect(landForSale(own(2)).map(({ key }) => key)).toEqual(NEIGHBOURS.map(({ key }) => key));
    let state = flown(own(2), 2);
    const [first] = landForSale(state);
    state = done(state, buyPlot());
    expect(state.money).toBeCloseTo(100 - first!.price);
    expect(state.plots).toBe(3);
    expect(ownPlots(state)).toContain(first!.plot);
    // Only the next one talks about selling.
    expect(landForSale(state)[0]).toMatchObject({ key: NEIGHBOURS[1]!.key, have: 2 });
    expect(landForSale(flown(own(2), 50)).filter(({ ready }) => ready)).toHaveLength(1);
  });

  it('has a wish for each neighbour, and says how far it is', () => {
    // Good flights. Lost and half successful ones do not count.
    expect(next(flown(own(2), 1))).toMatchObject({ have: 1, ready: false });
    expect(next(flown(own(2), 2))).toMatchObject({ have: 2, ready: true });
    expect(next(flown(own(3), 2))).toMatchObject({ have: 2, ready: false });
    expect(next(flown(own(3), 9))).toMatchObject({ have: 4, ready: true });
    // Technologies.
    const curious = own(4);
    curious.technologies = ['earth-camera', 'light-frame', 'better-antenna'];
    expect(next(curious)).toMatchObject({ needs: { kind: 'technologies' }, have: 3, ready: false });
    curious.technologies.push('star-tracker');
    expect(next(curious)).toMatchObject({ have: 4, ready: true });
    // Larger buildings. One that is only being enlarged does not count yet.
    const grown = { ...withBuildings(['hall', 2], ['lab', 2], ['office', 2], ['tests', 1]) };
    grown.plots = 5;
    expect(next(grown)).toMatchObject({ needs: { kind: 'upgrades' }, have: 3, ready: false });
    grown.buildings[3]!.level = 2;
    expect(next(grown)).toMatchObject({ have: 4, ready: true });
  });

  it('is not sold early, not without money, and the last of it not in chapter 1', () => {
    expect(refused(own(2), buyPlot())).toBe('neighbour-waits');
    const poor = flown(own(2, 0.1), 3);
    expect(refused(poor, buyPlot())).toBe('not-enough-money');
    const rich = flown(withBuildings(['hall', 2], ['lab', 2], ['office', 2], ['tests', 2]), 30);
    rich.technologies = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    rich.plots = 6;
    expect(landForSale(rich)[0]?.needs).toEqual({ kind: 'chapter', count: 2 });
    expect(refused(rich, buyPlot())).toBe('neighbour-waits');
    expect(refused(own(MOST_PLOTS), buyPlot())).toBe('no-more-land');
    expect(landForSale(own(MOST_PLOTS))).toEqual([]);
    expect(act(own(MOST_PLOTS), placeBuilding('lab', 11)).ok).toBe(true);
  });

  it('keeps everything that belongs to an agency from before there were neighbours', () => {
    // All of them began with the plots 0 to 3, and bought 4, 5 and so on.
    for (let plots = 4; plots <= 12; plots++)
      expect([...ownPlots(own(plots))].toSorted((a, b) => a - b)).toEqual(
        Array.from({ length: plots }, (_, plot) => plot),
      );
    expect(landForSale(own(4))[0]).toMatchObject({ key: NEIGHBOURS[2]!.key, plot: 4 });
  });

  it('starts with two places', () => {
    expect(ownPlots(own(2))).toEqual([1, 2]);
    expect(refused(own(2), placeBuilding('lab', 0))).toBe('plot-not-yours');
  });
});

it('ignores works on a building that is gone', () => {
  const state = company();
  expect(() => landHandlers['works']?.(state, 55)).not.toThrow();
});
