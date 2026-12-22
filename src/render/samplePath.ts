import { type Trajectory, stateAt } from '../sim/flight.ts';
import { KM } from './scale.ts';

const POINTS_PER_COAST = 256;
const POINTS_PER_BURN = 24;

export interface SampledPath {
  /** x, y, z of each point, in scene units. */
  readonly positions: Float32Array;
  readonly times: Float64Array;
}

/** Turns a trajectory into points for drawing. */
export function samplePath(trajectory: Trajectory): SampledPath {
  const positions: number[] = [];
  const times: number[] = [];
  const add = (t: number) => {
    const { state } = stateAt(trajectory, t);
    positions.push(state.x * KM, state.y * KM, 0);
    times.push(t);
  };
  for (const { kind, from, end } of trajectory.segments) {
    const count = kind === 'coast' ? POINTS_PER_COAST : POINTS_PER_BURN;
    for (let i = 0; i < count; i++) add(from.t + ((end - from.t) * i) / count);
  }
  add(trajectory.end.t);
  return { positions: new Float32Array(positions), times: new Float64Array(times) };
}
