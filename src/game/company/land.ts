import { BUILDINGS, FIRST_PLOTS, OPENS, PLOT_PRICES } from '../../data/company/buildings.ts';
import { LAST_CHAPTER } from '../../data/company/technologies.ts';
import { book, cancel, newId, schedule, tell } from './engine.ts';
import type { Change, Handlers } from './engine.ts';
import { relieve } from './money.ts';
import { runningProjects } from './research.ts';
import type { Building, BuildingKind, Company, Craft, Level } from './state.ts';

/** People who find room in a cabin on the site while there is no office. */
const CABIN_ROOM = 4;
/** Missions that can be directed from a rented desk while there is no mission control. */
const RENTED_DESK = 1;
export const MOST_PLOTS = FIRST_PLOTS + PLOT_PRICES.length;

/** The highest level of a building that can be used now. */
export function levelOf(company: Company, kind: BuildingKind): 0 | Level {
  return company.buildings.reduce<0 | Level>(
    (best, b) => (b.kind === kind && b.level > best ? b.level : best),
    0,
  );
}

/** What each usable building of a kind has room for. */
function rooms(company: Company, kind: BuildingKind): number[] {
  return company.buildings.flatMap((b) =>
    b.kind === kind && b.level !== 0 ? [BUILDINGS[kind][b.level].room] : [],
  );
}
const totalRoom = (company: Company, kind: BuildingKind) =>
  rooms(company, kind).reduce((sum, room) => sum + room, 0);

/** The heaviest spacecraft that fits, kg. A second hall does not make the first one larger. */
export const hallLimit = (company: Company): number => Math.max(0, ...rooms(company, 'hall'));
export const officeRoom = (company: Company): number =>
  Math.max(CABIN_ROOM, totalRoom(company, 'office'));
/** Room for spare parts. Parts that are kept for a spacecraft lie next to it in the hall. */
export const warehouseRoom = (company: Company): number => totalRoom(company, 'warehouse');
export const controlRoom = (company: Company): number =>
  Math.max(RENTED_DESK, totalRoom(company, 'control'));
export const labRoom = (company: Company): number => totalRoom(company, 'lab');

/** Upkeep of all buildings, M a month. During works the old level still has to be kept. */
export function upkeep(company: Company): number {
  return company.buildings.reduce(
    (sum, b) => sum + (b.level === 0 ? 0 : BUILDINGS[b.kind][b.level].upkeep),
    0,
  );
}

export function placeBuilding(kind: BuildingKind, plot: number): Change {
  return (company) => {
    if ((OPENS[kind] ?? 1) > LAST_CHAPTER) return 'chapter-not-open';
    if (!Number.isInteger(plot) || plot < 0 || plot >= company.plots) return 'plot-not-yours';
    if (company.buildings.some((b) => b.plot === plot)) return 'plot-taken';
    if (company.money < BUILDINGS[kind][1].cost) return 'not-enough-money';
    const building: Building = { id: newId(company), kind, plot, level: 0, works: null };
    company.buildings.push(building);
    startWorks(company, building, 1);
    return null;
  };
}

/** The old level stays open until the new one is finished. */
export function upgrade(id: number): Change {
  return (company) => {
    const building = company.buildings.find((b) => b.id === id);
    if (!building) return 'no-such-building';
    if (building.works) return 'builders-at-work';
    if (building.level === 3) return 'highest-level';
    const level = (building.level + 1) as Level;
    if (company.money < BUILDINGS[building.kind][level].cost) return 'not-enough-money';
    startWorks(company, building, level);
    return null;
  };
}

function startWorks(company: Company, building: Building, level: Level): void {
  const { cost, days } = BUILDINGS[building.kind][level];
  const ready = company.day + days;
  building.works = { level, ready };
  book(company, 'building', -cost);
  schedule(company, ready, 'works', building.id);
}

/** Half of everything it cost, with an extension that is not finished yet. */
export function saleValue(building: Building): number {
  const highest = building.works?.level ?? building.level;
  const levels = ([1, 2, 3] as const).filter((level) => level <= highest);
  return levels.reduce((sum, level) => sum + BUILDINGS[building.kind][level].cost, 0) / 2;
}

export function sellBuilding(id: number): Change {
  return (company) => {
    const building = company.buildings.find((b) => b.id === id);
    if (!building) return 'no-such-building';
    if (inUse(company, building)) return `${building.kind}-in-use`;
    company.buildings = company.buildings.filter((b) => b.id !== id);
    cancel(company, 'works', id);
    book(company, 'sale', saleValue(building));
    relieve(company);
    return null;
  };
}

/** Whether something would be left without a place if this building was gone. */
export function inUse(company: Company, building: Building): boolean {
  // Nobody uses a building that is not finished.
  if (building.level === 0) return false;
  const without: Company = {
    ...company,
    buildings: company.buildings.filter((b) => b.id !== building.id),
  };
  const others = without.buildings.filter((b) => b.kind === building.kind);
  const crafts = (...stages: Craft['stage'][]) =>
    company.crafts.filter((craft) => stages.includes(craft.stage)).length;
  /** Things that need a building at least as good as this one. */
  const homeless = (count: number) =>
    count > 0 && count > others.filter((b) => b.level >= building.level).length;

  switch (building.kind) {
    case 'office':
      return staff(company) > officeRoom(without);
    case 'hall':
      return homeless(crafts('parts', 'assembly', 'ready', 'testing'));
    case 'tests':
      return homeless(crafts('testing'));
    case 'lab':
      return runningProjects(company).length > labRoom(without);
    case 'warehouse':
      return company.stock.filter((item) => item.craft === null).length > warehouseRoom(without);
    case 'control':
      return crafts('flying') > controlRoom(without);
    // Launches and antenna time can always be rented.
    case 'station':
    case 'pad':
      return false;
  }
}

const staff = (company: Company) =>
  Object.values(company.teams).reduce((sum, team) => sum + team.size + (team.leader ? 1 : 0), 0);

/** Price of the next plot, M, or null when there is no more land. */
export const nextPlotPrice = (company: Company): number | null =>
  PLOT_PRICES[company.plots - FIRST_PLOTS] ?? null;

export function buyPlot(): Change {
  return (company) => {
    const price = nextPlotPrice(company);
    if (price === null) return 'no-more-land';
    if (company.money < price) return 'not-enough-money';
    company.plots += 1;
    book(company, 'land', -price);
    return null;
  };
}

export const landHandlers: Handlers = {
  works(company, id) {
    const building = company.buildings.find((b) => b.id === id);
    if (!building?.works) return;
    building.level = building.works.level;
    building.works = null;
    tell(company, 'building-ready', { building: building.kind, level: building.level }, true);
  },
};
