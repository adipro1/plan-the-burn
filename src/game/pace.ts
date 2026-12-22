import { MAX_BURN_WARP } from '../sim/clock.ts';
import type { Trajectory } from '../sim/flight.ts';

/** How long each part of a flight lasts on the screen, s. */
const COAST_ON_SCREEN = 0.95;
const BURN_ON_SCREEN = 2.1;
/**
 * After the burn time first runs slowly, while the engine falls silent. Then it speeds up to
 * the second number, so the craft seems to be flung away.
 */
const LAP_START = 40;
const LAP_FASTEST = 2800;
/** How quickly it gets there: gained speed per second of flight. */
const LAP_GAIN = 3.6;

/**
 * How fast time runs until the player takes over. The whole flight takes about
 * six seconds: the camera comes close, the engine burns, and once round the planet.
 */
export function automaticWarp(trajectory: Trajectory, t: number): number {
  const start = trajectory.segments[0]?.from.t ?? 0;
  const next = trajectory.burns.find((burn) => t < burn.cutoff);
  if (!next) {
    const since = t - (trajectory.burns.at(-1)?.cutoff ?? start);
    return Math.min(LAP_FASTEST, LAP_START + since * LAP_GAIN);
  }
  if (t < next.ignition) return Math.max(1, (next.ignition - start) / COAST_ON_SCREEN);
  return Math.min(MAX_BURN_WARP, Math.max(1, (next.cutoff - next.ignition) / BURN_ON_SCREEN));
}
