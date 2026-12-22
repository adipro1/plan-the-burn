import type { Trajectory } from './flight.ts';

export const WARP_LEVELS = [1, 10, 100, 1000, 10000, 100000] as const;
export type Warp = (typeof WARP_LEVELS)[number];

/** The fastest time may run while an engine is on. */
export const MAX_BURN_WARP: Warp = 100;
/** Time slows down this long before something happens, s. */
export const SLOW_DOWN_LEAD = 10;

export interface Clock {
  readonly t: number;
  /** Usually one of the levels, but the automatic pace may choose anything in between. */
  readonly warp: number;
}

/**
 * Moves simulation time forward for one drawn frame. Real time only decides how far;
 * the flight itself is read from the trajectory and never depends on this.
 */
export function advance(clock: Clock, trajectory: Trajectory, realSeconds: number): Clock {
  const { t } = clock;
  const burning = trajectory.burns.some((burn) => burn.ignition <= t && t < burn.cutoff);
  const warp = burning ? Math.min(clock.warp, MAX_BURN_WARP) : clock.warp;
  const wanted = Math.min(t + realSeconds * warp, trajectory.end.t);

  const event = trajectory.events.find((candidate) => candidate.t > t);
  if (!event || warp === 1) return { t: wanted, warp };
  // The end of a burn needs no warning, but time must not run past it.
  const lead = burning ? 0 : SLOW_DOWN_LEAD;
  const slowDown = event.t - lead;
  if (t < slowDown) return wanted >= slowDown ? { t: slowDown, warp: 1 } : { t: wanted, warp };
  return wanted >= event.t ? { t: event.t, warp: 1 } : { t: wanted, warp };
}
