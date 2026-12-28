import { CREW } from '../../data/company/astronauts.ts';
import { centreOf } from './astronauts/crew.ts';
import {
  BUILDINGS,
  FIRST_PLOTS,
  HEADLAND,
  LARGER_FROM,
  LARGEST,
  LEVEL_NEEDS,
  type Neighbour,
  NEIGHBOURS,
  OPENS,
  PERKS,
  type Perks,
  PLOT_ORDER,
} from '../../data/company/buildings.ts';
import { chapterOf, hangarOf } from './rocket/hangar.ts';
import { book, cancel, newId, schedule, tell } from './engine.ts';
import type { Change, Handlers } from './engine.ts';
import { findDesign, massOf, needsFor } from './design.ts';
import { relieve } from './money.ts';
import { runningProjects } from './research.ts';
import type { Building, BuildingKind, Company, Craft, Level } from './state.ts';

/** People who find room in a cabin on the site while there is no office. */
const CABIN_ROOM = 4;
/** Missions that can be directed from a rented desk while there is no mission control. */
const RENTED_DESK = 1;
export const MOST_PLOTS = FIRST_PLOTS + NEIGHBOURS.length;

/** Good flights so far. Builders and neighbours ask for them. */
export const winsOf = (company: Company): number =>
  company.reports.filter(({ outcome }) => outcome === 'success').length;

/** The numbers of the plots that belong to the player, in the order in which they came. */
export const ownPlots = (company: Company): readonly number[] => PLOT_ORDER.slice(0, company.plots);

/** Plots with nothing on them. The launch pad has its own place and never takes one. */
export const freePlots = (company: Company): number =>
  company.plots - company.buildings.filter(({ plot }) => plot !== HEADLAND).length;

/** The highest level of a building that can be used now. */
export function levelOf(company: Company, kind: BuildingKind): 0 | Level {
  return company.buildings.reduce<0 | Level>(
    (best, b) => (b.kind === kind && b.level > best ? b.level : best),
    0,
  );
}

/** What the best building of a kind does for the agency, or null without one. */
export function perk<K extends keyof Perks>(company: Company, kind: K): Perks[K] | null {
  const level = levelOf(company, kind);
  return level === 0 ? null : PERKS[kind][level];
}

/** Satellites that can be put together at the same time in all halls. */
export const benches = (company: Company): number =>
  company.buildings.reduce(
    (sum, b) => sum + (b.kind === 'hall' && b.level !== 0 ? PERKS.hall[b.level].crafts : 0),
    0,
  );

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
  const centre = centreOf(company)?.step === 0 ? CREW.centre.upkeep : 0;
  return company.buildings.reduce(
    (sum, b) => sum + (b.level === 0 ? 0 : BUILDINGS[b.kind][b.level].upkeep),
    centre,
  );
}

export function placeBuilding(kind: BuildingKind, plot: number): Change {
  return (company) => {
    if ((OPENS[kind] ?? 1) > chapterOf(company)) return 'chapter-not-open';
    // The launch pad has its own place by the sea, and nothing else fits there.
    if (kind === 'pad' ? plot !== HEADLAND : !ownPlots(company).includes(plot))
      return 'plot-not-yours';
    if (company.buildings.some((b) => b.plot === plot)) return 'plot-taken';
    if (company.money < BUILDINGS[kind][1].cost) return 'not-enough-money';
    const building: Building = { id: newId(company), kind, plot, level: 0, works: null };
    company.buildings.push(building);
    startWorks(company, building, 1);
    return null;
  };
}

/** The largest level of a building that has a use in this chapter. */
export const largestOf = (company: Company, kind: BuildingKind): Level =>
  chapterOf(company) >= (LARGER_FROM[kind] ?? 1) ? 3 : (LARGEST[kind] ?? 3);

/** Why the builders do not make a building larger yet, apart from the money. */
export function levelLocked(
  company: Company,
  level: Level,
): 'chapter-not-open' | 'more-wins' | null {
  const { chapter, wins } = LEVEL_NEEDS[level];
  if (chapter > chapterOf(company)) return 'chapter-not-open';
  return winsOf(company) < wins ? 'more-wins' : null;
}

/** The old level stays open until the new one is finished. */
export function upgrade(id: number): Change {
  return (company) => {
    const building = company.buildings.find((b) => b.id === id);
    if (!building) return 'no-such-building';
    if (building.works) return 'builders-at-work';
    if (building.level >= largestOf(company, building.kind)) return 'highest-level';
    const level = (building.level + 1) as Level;
    const locked = levelLocked(company, level);
    if (locked) return locked;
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
    if (building.kind === 'lab' && building.level > 0) company.hadLab = true;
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
    case 'hall': {
      const inside = company.crafts.filter(({ stage }) =>
        ['parts', 'assembly', 'ready', 'testing'].includes(stage),
      );
      // Whatever waits for its parts or its test can stand aside, but it still has to fit.
      return (
        crafts('assembly') > benches(without) ||
        inside.some(
          (craft) =>
            (massOfCraft(company, craft) ?? BUILDINGS.hall[building.level as Level].room) >
            hallLimit(without),
        )
      );
    }
    case 'tests':
      return homeless(crafts('testing'));
    case 'lab':
      return runningProjects(company).length > labRoom(without);
    case 'warehouse':
      return company.stock.filter((item) => item.craft === null).length > warehouseRoom(without);
    case 'control':
      return crafts('flying') > controlRoom(without);
    // A rocket needs the pad, from the first bolt to the launch.
    case 'pad':
      return hangarOf(company).rocket !== null;
    // Antenna time can always be rented.
    case 'station':
      return false;
  }
}

/** kg, with whatever the client puts on board. Null if nobody knows the design any more. */
function massOfCraft(company: Company, { design, contract, leg }: Craft): number | null {
  const plan = findDesign(company, design);
  if (!plan) return null;
  const job = company.contracts.find(({ id }) => id === contract);
  return massOf(plan, job && needsFor(job, leg).cargo);
}

const staff = (company: Company) =>
  Object.values(company.teams).reduce((sum, team) => sum + team.size + (team.leader ? 1 : 0), 0);

export interface PlotOffer extends Neighbour {
  readonly plot: number;
  /** How far the wish of the neighbour is, up to `needs.count`. */
  readonly have: number;
  readonly ready: boolean;
}

/** The neighbours that still own their land, the next one first. Only that one talks about selling. */
export const landForSale = (company: Company): PlotOffer[] =>
  NEIGHBOURS.slice(Math.max(0, company.plots - FIRST_PLOTS)).map((neighbour, k) => {
    const have = Math.min(neighbour.needs.count, counted(company, neighbour.needs.kind));
    return {
      ...neighbour,
      plot: PLOT_ORDER[company.plots + k] ?? -1,
      have,
      ready: k === 0 && have >= neighbour.needs.count,
    };
  });

function counted(company: Company, what: Neighbour['needs']['kind']): number {
  switch (what) {
    case 'wins':
      return winsOf(company);
    case 'technologies':
      return company.technologies.length;
    case 'upgrades':
      return company.buildings.filter(({ level }) => level > 1).length;
    case 'chapter':
      return chapterOf(company);
  }
}

export function buyPlot(): Change {
  return (company) => {
    const [offer] = landForSale(company);
    if (!offer) return 'no-more-land';
    if (!offer.ready) return 'neighbour-waits';
    if (company.money < offer.price) return 'not-enough-money';
    company.plots += 1;
    book(company, 'land', -offer.price);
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
