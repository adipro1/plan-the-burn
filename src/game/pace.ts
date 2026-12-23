import { MAX_BURN_WARP, SLOW_DOWN_LEAD } from '../sim/clock.ts';
import type { Trajectory } from '../sim/flight.ts';

/** How long each part of a flight lasts on the screen, s. */
const FIRST_COAST_ON_SCREEN = 0.95;
const COAST_ON_SCREEN = 4.5;
const BURN_ON_SCREEN = 2.1;
/** No coasting part is drawn out longer than real time times this. */
const SLOWEST_COAST = 30;
/** The camera needs this long to come to the craft before a burn, s. */
export const COME_CLOSE = 0.95;
/**
 * After the burn time first runs slowly, while the engine falls silent. Then it speeds up to
 * the second number, so the craft seems to be flung away.
 */
const LAP_START = 40;
const LAP_FASTEST = 2800;
/** How quickly it gets there: gained speed per second of flight. */
const LAP_GAIN = 3.6;
/** The lap for which these numbers were made, s. Longer ones run faster. */
const SHORT_LAP = 5400;

/**
 * How fast time runs until the player takes over. The first flight takes about six seconds:
 * the camera comes close, the engine burns, and once round the planet. On longer flights time
 * races between the burns and slows down again when the next one is near.
 */
export function automaticWarp(trajectory: Trajectory, t: number): number {
  const start = trajectory.segments[0]?.from.t ?? 0;
  const index = trajectory.burns.findIndex((burn) => t < burn.cutoff);
  const next = trajectory.burns[index];
  const before = trajectory.burns[index < 0 ? trajectory.burns.length - 1 : index - 1];
  const since = t - (before?.cutoff ?? start);
  if (!next) {
    const long = Math.max(1, (trajectory.end.t - (before?.cutoff ?? start)) / SHORT_LAP);
    return Math.min(LAP_FASTEST * long, LAP_START + since * LAP_GAIN);
  }
  if (t >= next.ignition)
    return Math.min(MAX_BURN_WARP, Math.max(1, (next.cutoff - next.ignition) / BURN_ON_SCREEN));
  const coast = next.ignition - (before?.cutoff ?? start);
  if (!before && coast < 900) return Math.max(1, coast / FIRST_COAST_ON_SCREEN);
  const cruise = Math.max(SLOWEST_COAST, coast / COAST_ON_SCREEN);
  // Time slows down towards the burn, so that the camera can come close.
  const ahead = Math.max(0, next.ignition - SLOW_DOWN_LEAD * 0.5 - t);
  const gentle = Math.max(12, ahead * 1.6);
  return before ? Math.min(cruise, gentle, LAP_START + since * LAP_GAIN) : Math.min(cruise, gentle);
}
