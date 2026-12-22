import { SLOW_DOWN_LEAD, type Warp } from '../sim/clock.ts';
import type { Trajectory } from '../sim/flight.ts';

/**
 * How fast time runs until the player takes over: quickly to the burn, slowly enough
 * to watch the engine work, then once round the planet in a few seconds.
 */
export function automaticWarp(trajectory: Trajectory, t: number): Warp {
  const next = trajectory.burns.find((burn) => t < burn.cutoff);
  if (!next) return 1000;
  return t < next.ignition - SLOW_DOWN_LEAD ? 100 : 10;
}
