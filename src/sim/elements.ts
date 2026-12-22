import { BODIES, type BodyId } from '../data/bodies.ts';
import { coast, conic } from './kepler.ts';
import type { State } from './state.ts';

/** The orbit as a player sees it. Heights are above the surface, km. */
export interface OrbitShape {
  readonly lowest: number;
  /** Infinite when the craft escapes. */
  readonly highest: number;
  /** s. Infinite when the craft escapes. */
  readonly period: number;
}

export function orbitShape(state: State): OrbitShape {
  const { mu, radius } = BODIES[state.body];
  const path = conic(mu, state);
  return {
    lowest: path.periapsis - radius,
    highest: path.apoapsis - radius,
    period: path.period,
  };
}

/** Height above the surface, km. */
export function altitude(state: State): number {
  return Math.hypot(state.x, state.y) - BODIES[state.body].radius;
}

export function circularSpeed(body: BodyId, height: number): number {
  const { mu, radius } = BODIES[body];
  return Math.sqrt(mu / (radius + height));
}

/** A counter-clockwise circular orbit, starting at the given angle (rad). */
export function circularOrbit(body: BodyId, height: number, angle = 0, t = 0): State {
  const r = BODIES[body].radius + height;
  const v = circularSpeed(body, height);
  return stateAt(body, r, v, angle, t);
}

/** A counter-clockwise orbit given by its two heights, starting some time before the highest point. */
export function beforeHighestPoint(
  body: BodyId,
  highest: number,
  lowest: number,
  secondsBefore: number,
  t = 0,
): State {
  const { mu, radius } = BODIES[body];
  const top = radius + highest;
  const speed = Math.sqrt(mu * (2 / top - 2 / (top + radius + lowest)));
  const atTop = stateAt(body, top, speed, Math.PI / 2, t);
  return { body, t, ...coast(mu, atTop, -secondsBefore) };
}

function stateAt(body: BodyId, r: number, v: number, angle: number, t: number): State {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { body, t, x: r * cos, y: r * sin, vx: -v * sin, vy: v * cos };
}
