/** The parts of a craft. Masses in kg. Costs are in credits. */

export interface Frame {
  readonly mass: number;
  readonly maxLoadedMass: number;
  readonly cost: number;
}
export interface Engine {
  readonly mass: number;
  /** N */
  readonly thrust: number;
  /** Specific impulse, s. */
  readonly isp: number;
  readonly cost: number;
}
export interface Tank {
  readonly mass: number;
  readonly propellant: number;
  readonly cost: number;
}
export interface Guidance {
  readonly mass: number;
  /** Spread of the pointing error, degrees. */
  readonly pointing: number;
  /** Spread of the cutoff error, as a share of the burn. */
  readonly cutoff: number;
  readonly cost: number;
}
export interface Power {
  readonly mass: number;
  /** s */
  readonly endurance: number;
  readonly cost: number;
}

// The parts Mission 1 uses. The rest of the catalogue arrives with the vehicle lab.
export const FRAMES = { light: { mass: 100, maxLoadedMass: 3000, cost: 2 } } satisfies Record<
  string,
  Frame
>;
export const ENGINES = { a: { mass: 40, thrust: 5000, isp: 300, cost: 4 } } satisfies Record<
  string,
  Engine
>;
export const TANKS = { s: { mass: 30, propellant: 200, cost: 2 } } satisfies Record<string, Tank>;
export const GUIDANCE = {
  basic: { mass: 15, pointing: 1, cutoff: 0.01, cost: 3 },
} satisfies Record<string, Guidance>;
export const POWER = { battery: { mass: 20, endurance: 12 * 3600, cost: 2 } } satisfies Record<
  string,
  Power
>;

export interface Design {
  readonly frame: keyof typeof FRAMES;
  readonly engine: keyof typeof ENGINES;
  readonly tank: keyof typeof TANKS;
  readonly guidance: keyof typeof GUIDANCE;
  readonly power: keyof typeof POWER;
}
