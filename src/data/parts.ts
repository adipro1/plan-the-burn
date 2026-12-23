import type { ResearchId } from './research.ts';

/** The parts of a craft. Masses in kg. Costs are in credits. */
interface Part {
  readonly mass: number;
  readonly cost: number;
  /** The research that opens it. Parts without one are there from the start. */
  readonly needs?: ResearchId;
}
export interface Frame extends Part {
  readonly maxLoadedMass: number;
}
export interface Engine extends Part {
  /** N */
  readonly thrust: number;
  /** Specific impulse, s. */
  readonly isp: number;
}
export interface Tank extends Part {
  readonly propellant: number;
}
export interface Guidance extends Part {
  /** Spread of the pointing error, degrees. */
  readonly pointing: number;
  /** Spread of the cutoff error, as a share of the burn. */
  readonly cutoff: number;
}
export interface Power extends Part {
  /** s. Infinite for solar power. */
  readonly endurance: number;
}

export type FrameId = 'light' | 'standard' | 'composite';
export type EngineId = 'a' | 'b' | 'c';
export type TankId = 's' | 'm' | 'l' | 'xl';
export type GuidanceId = 'basic' | 'mid' | 'advanced';
export type PowerId = 'battery' | 'solar';

export const FRAMES: Readonly<Record<FrameId, Frame>> = {
  light: { mass: 100, maxLoadedMass: 3000, cost: 2 },
  standard: { mass: 220, maxLoadedMass: 8000, cost: 5, needs: 's1' },
  composite: { mass: 130, maxLoadedMass: 8000, cost: 12, needs: 's2' },
};
export const ENGINES: Readonly<Record<EngineId, Engine>> = {
  a: { mass: 40, thrust: 5000, isp: 300, cost: 4 },
  b: { mass: 90, thrust: 30000, isp: 320, cost: 10, needs: 'p1' },
  c: { mass: 70, thrust: 10000, isp: 345, cost: 16, needs: 'p2' },
};
export const TANKS: Readonly<Record<TankId, Tank>> = {
  s: { mass: 30, propellant: 200, cost: 2 },
  m: { mass: 60, propellant: 600, cost: 4 },
  l: { mass: 130, propellant: 1500, cost: 7, needs: 's1' },
  xl: { mass: 320, propellant: 4000, cost: 12, needs: 's2' },
};
export const GUIDANCE: Readonly<Record<GuidanceId, Guidance>> = {
  basic: { mass: 15, pointing: 1, cutoff: 0.01, cost: 3 },
  mid: { mass: 25, pointing: 0.4, cutoff: 0.004, cost: 8, needs: 'n1' },
  advanced: { mass: 45, pointing: 0.1, cutoff: 0.001, cost: 16, needs: 'n2' },
};
export const POWER: Readonly<Record<PowerId, Power>> = {
  battery: { mass: 20, endurance: 12 * 3600, cost: 2 },
  solar: { mass: 45, endurance: Infinity, cost: 7, needs: 'w1' },
};

/** One part for each place in the craft. */
export interface Design {
  readonly frame: FrameId;
  readonly engine: EngineId;
  readonly tank: TankId;
  readonly guidance: GuidanceId;
  readonly power: PowerId;
}

export type Slot = keyof Design;

export const CATALOGUE = {
  frame: FRAMES,
  engine: ENGINES,
  tank: TANKS,
  guidance: GUIDANCE,
  power: POWER,
} as const satisfies { readonly [S in Slot]: Readonly<Record<Design[S], Part>> };

export const SLOTS = ['engine', 'tank', 'frame', 'guidance', 'power'] as const satisfies Slot[];
