import type { BodyId } from '../data/bodies.ts';

/** Position (km) and velocity (km/s) in the flight plane, measured from the centre of a body. */
export interface Vectors {
  readonly x: number;
  readonly y: number;
  readonly vx: number;
  readonly vy: number;
}

/** Where the craft is at one moment, relative to the body that is pulling on it. */
export interface State extends Vectors {
  readonly body: BodyId;
  /** Simulation time, s. */
  readonly t: number;
}
