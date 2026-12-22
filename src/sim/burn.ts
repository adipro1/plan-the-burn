import { STANDARD_GRAVITY } from '../data/bodies.ts';
import type { Vectors } from './state.ts';

/** What the physics needs to know about a craft. */
export interface Craft {
  /** Mass without propellant, payload included, kg. */
  readonly dryMass: number;
  /** Propellant on board at the start, kg. */
  readonly propellant: number;
  /** N */
  readonly thrust: number;
  /** Specific impulse, s: how much push the engine gets out of each kilogram. */
  readonly isp: number;
}

/** One planned burn. */
export interface BurnNode {
  /** The middle of the burn, s. */
  readonly time: number;
  /** m/s */
  readonly deltaV: number;
  /**
   * Degrees from the direction of travel: 0 forwards, 180 backwards,
   * +90 away from the body, -90 towards it.
   */
  readonly angle: number;
}

/** How one real burn differs from the plan. */
export interface BurnError {
  /** Degrees. */
  readonly pointing: number;
  /** Share of the planned change in speed: 0.01 is 1 % too much. */
  readonly cutoff: number;
}

/** The fixed step of the burn calculation, s. */
export const BURN_STEP = 0.25;

/** m/s */
export function exhaustSpeed(isp: number): number {
  return isp * STANDARD_GRAVITY;
}

/** kg/s */
export function propellantFlow(craft: Craft): number {
  return craft.thrust / exhaustSpeed(craft.isp);
}

/** Rocket equation: change in speed (m/s) from burning down from one mass to another. */
export function rocketDeltaV(isp: number, massBefore: number, massAfter: number): number {
  return exhaustSpeed(isp) * Math.log(massBefore / massAfter);
}

/** Seconds of burning for a change in speed, or until the propellant is gone. */
export function burnDuration(craft: Craft, propellant: number, deltaV: number): number {
  const mass = craft.dryMass + propellant;
  const needed = -mass * Math.expm1(-deltaV / exhaustSpeed(craft.isp));
  return Math.min(needed, propellant) / propellantFlow(craft);
}

/** A running engine: everything that stays the same during one burn. */
export interface Firing {
  readonly mu: number;
  /** kN, which gives km/s² when divided by kg. */
  readonly thrustKn: number;
  /** kg/s */
  readonly flow: number;
  /** Direction of thrust relative to travel, as cosine and sine of a counter-clockwise turn. */
  readonly turnCos: number;
  readonly turnSin: number;
}

export function startFiring(mu: number, craft: Craft, angle: number, s: Vectors): Firing {
  // "Away from the body" is on the right of a counter-clockwise path and on the left of a clockwise one.
  const outwards = s.x * s.vy - s.y * s.vx >= 0 ? -1 : 1;
  const turn = (outwards * angle * Math.PI) / 180;
  return {
    mu,
    thrustKn: craft.thrust / 1000,
    flow: propellantFlow(craft),
    turnCos: Math.cos(turn),
    turnSin: Math.sin(turn),
  };
}

/** One RK4 step under gravity and thrust. `mass` is the mass at the start of the step. */
export function burnStep(firing: Firing, s: Vectors, mass: number, dt: number): Vectors {
  const { mu, thrustKn, flow, turnCos, turnSin } = firing;
  const pull = (x: number, y: number, vx: number, vy: number, m: number) => {
    const r2 = x * x + y * y;
    const gravity = -mu / (r2 * Math.sqrt(r2));
    const push = thrustKn / m / (Math.hypot(vx, vy) || 1);
    return {
      ax: gravity * x + push * (vx * turnCos - vy * turnSin),
      ay: gravity * y + push * (vx * turnSin + vy * turnCos),
    };
  };
  const h = dt / 2;
  const { x, y, vx, vy } = s;
  const middleMass = mass - flow * h;

  const a1 = pull(x, y, vx, vy, mass);
  const vx2 = vx + h * a1.ax;
  const vy2 = vy + h * a1.ay;
  const a2 = pull(x + h * vx, y + h * vy, vx2, vy2, middleMass);
  const vx3 = vx + h * a2.ax;
  const vy3 = vy + h * a2.ay;
  const a3 = pull(x + h * vx2, y + h * vy2, vx3, vy3, middleMass);
  const vx4 = vx + dt * a3.ax;
  const vy4 = vy + dt * a3.ay;
  const a4 = pull(x + dt * vx3, y + dt * vy3, vx4, vy4, mass - flow * dt);
  return {
    x: x + (dt / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4),
    y: y + (dt / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4),
    vx: vx + (dt / 6) * (a1.ax + 2 * a2.ax + 2 * a3.ax + a4.ax),
    vy: vy + (dt / 6) * (a1.ay + 2 * a2.ay + 2 * a3.ay + a4.ay),
  };
}
