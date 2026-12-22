import { Vector3 } from 'three';
import { EARTH } from '../data/bodies.ts';
import type { State } from '../sim/state.ts';

/** The scene is drawn in thousands of kilometres. Only drawing code may use this. */
export const KM = 1 / 1000;
export const EARTH_RADIUS = EARTH.radius * KM;

export function toScene(state: Pick<State, 'x' | 'y'>, target = new Vector3()): Vector3 {
  return target.set(state.x * KM, state.y * KM, 0);
}
