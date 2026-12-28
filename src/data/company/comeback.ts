import type { Width } from './rockets.ts';

/** The idea of the lab without which nobody builds legs for a rocket. */
export const COMEBACK_NEEDS = 'landing-legs';

/**
 * What a first stage needs to come back. kg and M; `foot` is m from its axis to a foot. Legs of a
 * Falcon 9 weigh about a tenth of its empty first stage and stand 9 m from its axis, with its weight
 * at about 14 m. These stages are shorter, so shorter legs give nearly the same angle.
 */
export interface ComebackKit {
  readonly legs: { readonly mass: number; readonly price: number };
  /** Four grid fins, small jets of cold gas to turn it, and sparks to light its engines again. */
  readonly steering: { readonly mass: number; readonly price: number };
  readonly foot: number;
}
export const COMEBACK_KITS: Readonly<Record<Width, ComebackKit>> = {
  slim: { legs: { mass: 85, price: 0.05 }, steering: { mass: 45, price: 0.05 }, foot: 2.1 },
  medium: { legs: { mass: 210, price: 0.11 }, steering: { mass: 100, price: 0.09 }, foot: 3.1 },
  wide: { legs: { mass: 700, price: 0.28 }, steering: { mass: 300, price: 0.2 }, foot: 5.1 },
  huge: { legs: { mass: 1900, price: 0.6 }, steering: { mass: 700, price: 0.4 }, foot: 7.4 },
};

/** The place beside the pad and the ship with its flat deck. M and days to get them, M for one use. */
export const LANDING_PLACES = {
  field: { price: 1.5, days: 25, use: 0.02, /** m */ reach: 17 },
  ship: { price: 4, days: 45, use: 0.12, reach: 15 },
} as const;
/** M and days to mend them after a stage has come down too hard on them. */
export const REPAIRS = {
  field: { price: 0.15, days: 6 },
  ship: { price: 0.6, days: 18 },
} as const;

/** m/s: up to here nothing happens, up to there the legs are crushed, and then they break. */
export const LEGS = { holds: 4, breaks: 7 } as const;

/** Using a stage again, as shares of what a new one costs, and days. */
export const REUSE = {
  check: { price: 0.1, more: 0.015, days: 10, longer: 3 },
  overhaul: { price: 0.35, days: 40 },
  /** How much each flight since the last overhaul adds to its hidden faults. */
  risk: 0.16,
  /** Nobody trusts it any longer after this many. */
  most: 12,
} as const;

/** The things that went wrong for others too, and how often one of them is there on the first try. */
export const COMEBACK_FAULTS = {
  /** Falcon 9, January 2015: the fins ran out of hydraulic fluid. */
  fins: 0.3,
  /** April 2015: a valve that stuck made the engine answer late. */
  valve: 0.27,
  /** January 2016: one leg did not lock. */
  leg: 0.23,
  /** February 2018: too little fluid to light the engines again. */
  spark: 0.2,
} as const;
export type ComebackFault = keyof typeof COMEBACK_FAULTS;
