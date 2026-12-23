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
    1: { cost: 0.5, upkeep: 0.01, days: 20, room: 10 },
    2: { cost: 3, upkeep: 0.04, days: 60, room: 40 },
    3: { cost: 10, upkeep: 0.15, days: 150, room: 150 },
  },
  hall: {
    1: { cost: 1.5, upkeep: 0.03, days: 15, room: 500 },
    2: { cost: 6, upkeep: 0.1, days: 75, room: 5000 },
    3: { cost: 35, upkeep: 0.5, days: 180, room: 30_000 },
  },
  lab: {
    1: { cost: 0.8, upkeep: 0.025, days: 30, room: 1 },
    2: { cost: 2, upkeep: 0.06, days: 45, room: 2 },
    3: { cost: 25, upkeep: 0.5, days: 180, room: 3 },
  },
  tests: {
    1: { cost: 0.9, upkeep: 0.025, days: 25, room: 1 },
    2: { cost: 2.5, upkeep: 0.06, days: 45, room: 2 },
    3: { cost: 15, upkeep: 0.3, days: 150, room: 3 },
  },
  warehouse: {
    1: { cost: 0.5, upkeep: 0.005, days: 10, room: 10 },
    2: { cost: 3, upkeep: 0.02, days: 40, room: 30 },
    3: { cost: 5, upkeep: 0.05, days: 60, room: 80 },
  },
  control: {
    1: { cost: 0.8, upkeep: 0.025, days: 20, room: 3 },
    2: { cost: 8, upkeep: 0.12, days: 75, room: 8 },
    3: { cost: 20, upkeep: 0.4, days: 150, room: 15 },
  },
  station: {
    1: { cost: 3, upkeep: 0.05, days: 45, room: 1 },
    2: { cost: 15, upkeep: 0.2, days: 120, room: 2 },
    3: { cost: 40, upkeep: 0.6, days: 240, room: 3 },
  },
  pad: {
    1: { cost: 10, upkeep: 0.1, days: 90, room: 1 },
    2: { cost: 40, upkeep: 0.35, days: 180, room: 2 },
    3: { cost: 60, upkeep: 0.8, days: 270, room: 3 },
  },
};

/** Chapter in which a kind of building opens. The others are there from the start. */
export const OPENS: Readonly<Partial<Record<BuildingKind, number>>> = { pad: 2 };

export const FIRST_PLOTS = 4;
/** M for the fifth to the twelfth plot. Every neighbour asks for more than the one before. */
export const PLOT_PRICES: readonly number[] = [0.6, 0.9, 1.3, 1.8, 2.5, 3.5, 5, 7];
