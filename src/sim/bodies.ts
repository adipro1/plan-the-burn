import { MOON_DISTANCE, MOON_PERIOD } from '../data/bodies.ts';
import type { Vectors } from './state.ts';

const MOON_RATE = (2 * Math.PI) / MOON_PERIOD;
/** Speed of the Moon around Earth, km/s. */
export const MOON_SPEED = MOON_RATE * MOON_DISTANCE;

/** The Moon's angle seen from Earth, rad. `phase0` is its angle at time 0. */
export function moonAngle(phase0: number, t: number): number {
  return phase0 + MOON_RATE * t;
}

/** Position and velocity of the Moon relative to Earth. */
export function moonVectors(phase0: number, t: number): Vectors {
  const angle = moonAngle(phase0, t);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: MOON_DISTANCE * cos,
    y: MOON_DISTANCE * sin,
    vx: -MOON_SPEED * sin,
    vy: MOON_SPEED * cos,
  };
}
