import type { BuildingKind, Level } from '../../game/company/state.ts';

export interface BuildingLevel {
  /** M for this step alone. */
  readonly cost: number;
  /** M a month. */
  readonly upkeep: number;
  /** Building time. */
  readonly days: number;
  /**
   * What fits in, counted in the thing the building is for: people, kg, projects, parts or
   * missions. For tests, antennas and launch pads it is the class of what they can handle.
   */
  readonly room: number;
}

export const BUILDINGS: Readonly<Record<BuildingKind, Readonly<Record<Level, BuildingLevel>>>> = {
  office: {
    1: { cost: 0.5, upkeep: 0.01, days: 20, room: 12 },
    2: { cost: 2, upkeep: 0.035, days: 40, room: 40 },
    3: { cost: 10, upkeep: 0.15, days: 150, room: 150 },
  },
  hall: {
    1: { cost: 1.5, upkeep: 0.03, days: 15, room: 500 },
    2: { cost: 5, upkeep: 0.1, days: 45, room: 5000 },
    3: { cost: 10, upkeep: 0.3, days: 60, room: 30_000 },
  },
  lab: {
    1: { cost: 0.6, upkeep: 0.02, days: 20, room: 1 },
    2: { cost: 2, upkeep: 0.05, days: 40, room: 2 },
    3: { cost: 25, upkeep: 0.5, days: 180, room: 3 },
  },
  tests: {
    1: { cost: 0.7, upkeep: 0.02, days: 25, room: 1 },
    2: { cost: 1.8, upkeep: 0.045, days: 40, room: 2 },
    3: { cost: 8, upkeep: 0.15, days: 75, room: 3 },
  },
  warehouse: {
    1: { cost: 0.4, upkeep: 0.005, days: 10, room: 10 },
    2: { cost: 1.8, upkeep: 0.02, days: 30, room: 30 },
    3: { cost: 5, upkeep: 0.05, days: 60, room: 80 },
  },
  control: {
    1: { cost: 0.7, upkeep: 0.02, days: 20, room: 3 },
    2: { cost: 2.8, upkeep: 0.07, days: 45, room: 8 },
    3: { cost: 20, upkeep: 0.4, days: 150, room: 15 },
  },
  station: {
    1: { cost: 3, upkeep: 0.05, days: 45, room: 1 },
    2: { cost: 15, upkeep: 0.2, days: 120, room: 2 },
    3: { cost: 40, upkeep: 0.6, days: 240, room: 3 },
  },
  pad: {
    1: { cost: 3, upkeep: 0.06, days: 45, room: 1 },
    2: { cost: 10, upkeep: 0.3, days: 60, room: 2 },
    3: { cost: 24, upkeep: 0.5, days: 120, room: 3 },
  },
};

/** Chapter in which a kind of building opens. The others are there from the start. */
export const OPENS: Readonly<Partial<Record<BuildingKind, number>>> = { pad: 2 };
/** In which chapter the last level of such a building gets a use after all. */
export const LARGER_FROM: Readonly<Partial<Record<BuildingKind, number>>> = { pad: 3 };

/** The largest level that has a use so far. Nobody pays for a pad that no rocket needs yet. */
export const LARGEST: Readonly<Partial<Record<BuildingKind, Level>>> = { pad: 2 };

/** Chapter in which a level can be built, and good flights that the builders want to see first. */
export const LEVEL_NEEDS: Readonly<
  Record<Level, { readonly chapter: number; readonly wins: number }>
> = {
  1: { chapter: 1, wins: 0 },
  2: { chapter: 1, wins: 2 },
  3: { chapter: 2, wins: 0 },
};

/**
 * What a building does for the whole agency besides the room that it has. All of them are factors,
 * except `crafts` (satellites on the bench at once in one hall), `seconds` and `chance` (in flight).
 * The best building of a kind counts.
 */
export interface Perks {
  readonly hall: { readonly crafts: number; readonly pace: number };
  readonly office: { readonly strain: number; readonly pay: number };
  readonly lab: { readonly pace: number };
  readonly tests: { readonly price: number; readonly days: number };
  readonly warehouse: { readonly parts: number; readonly days: number };
  readonly control: { readonly seconds: number; readonly chance: number };
}
export const PERKS: { readonly [K in keyof Perks]: Readonly<Record<Level, Perks[K]>> } = {
  /** Assembly. */
  hall: { 1: { crafts: 1, pace: 1 }, 2: { crafts: 2, pace: 1.15 }, 3: { crafts: 3, pace: 1.4 } },
  /** How fast people get tired, and the pay of new jobs: clients like a good address. */
  office: {
    1: { strain: 1, pay: 1 },
    2: { strain: 0.7, pay: 1.08 },
    3: { strain: 0.5, pay: 1.15 },
  },
  /** Research. */
  lab: { 1: { pace: 1 }, 2: { pace: 1.4 }, 3: { pace: 1.8 } },
  /** Price of a test, and its days. */
  tests: { 1: { price: 1, days: 1 }, 2: { price: 0.5, days: 0.5 }, 3: { price: 0.3, days: 0.35 } },
  /** Price of parts bought in bulk, and days until they are here. */
  warehouse: {
    1: { parts: 0.94, days: 1 },
    2: { parts: 0.88, days: 0.7 },
    3: { parts: 0.82, days: 0.5 },
  },
  /** More time to answer in flight, and better odds. */
  control: {
    1: { seconds: 0, chance: 0 },
    2: { seconds: 3, chance: 0.06 },
    3: { seconds: 5, chance: 0.1 },
  },
};

/** What a neighbour wants to see before they sell. */
export type PlotNeed =
  | { readonly kind: 'wins' | 'technologies' | 'upgrades'; readonly count: number }
  | { readonly kind: 'chapter'; readonly count: number };
export interface Neighbour {
  /** Key of the neighbour. The texts know their names. */
  readonly key: string;
  /** M. */
  readonly price: number;
  readonly needs: PlotNeed;
}

/**
 * The headland by the sea. Only the launch pad stands there, and it comes with chapter 2, so nobody
 * has to tear something down for it. It is not one of the plots that neighbours sell.
 */
export const HEADLAND = 100;

/** So the agency starts with a hall and one more place, and has to choose. */
export const FIRST_PLOTS = 2;
/**
 * The plots in the order in which they come into the player's hands. Hall and office have paths
 * that lead to the first two. Older games began with the first four.
 */
export const PLOT_ORDER: readonly number[] = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9, 10, 11];
/** Who owns the third to the twelfth plot. Each asks for more than the one before. */
export const NEIGHBOURS: readonly Neighbour[] = [
  { key: 'shepherd', price: 1.2, needs: { kind: 'wins', count: 2 } },
  { key: 'beekeeper', price: 2.8, needs: { kind: 'wins', count: 4 } },
  { key: 'teacher', price: 4, needs: { kind: 'technologies', count: 4 } },
  { key: 'builder', price: 6.5, needs: { kind: 'upgrades', count: 4 } },
  { key: 'gardener', price: 7.5, needs: { kind: 'chapter', count: 2 } },
  { key: 'fisherman', price: 9, needs: { kind: 'chapter', count: 2 } },
  { key: 'painter', price: 11, needs: { kind: 'chapter', count: 2 } },
  { key: 'widow', price: 15, needs: { kind: 'chapter', count: 3 } },
  { key: 'mayor', price: 20, needs: { kind: 'chapter', count: 3 } },
  { key: 'hermit', price: 26, needs: { kind: 'chapter', count: 4 } },
];
