import { missionPlan } from '../game/mission.ts';
import type { Trajectory } from '../sim/flight.ts';
import { predict } from '../sim/predict.ts';
import { useFlight } from '../state/flightStore.ts';
import { type SampledPath, samplePath } from './samplePath.ts';

/** The spring between the player's hand and the drawn path. Slightly bouncy on purpose. */
const STIFFNESS = 420;
const DAMPING = 24;
/** How long the light takes to run once round a newly closed orbit, s. */
export const FLASH_SECONDS = 0.75;

/** People who ask their system for less motion get a still camera and no bounce. */
export const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * The plan as it is drawn right now. It follows the player's plan on a spring, and every
 * position in between is a real prediction for the strength the spring has reached.
 */
export interface PlanMotion {
  deltaV: number;
  speed: number;
  trajectory: Trajectory;
  path: SampledPath;
  /** Seconds since the orbit closed. */
  sinceClosed: number;
  /** Counts up when the drawn plan changes. */
  version: number;
}

export function createMotion(): PlanMotion {
  const { deltaV, planned } = useFlight.getState();
  return {
    deltaV,
    speed: 0,
    trajectory: planned,
    path: samplePath(planned),
    sinceClosed: Infinity,
    version: 0,
  };
}

/** Moves the drawn plan by one frame. Returns true at the moment the orbit closes. */
export function moveMotion(motion: PlanMotion, seconds: number): boolean {
  motion.sinceClosed += seconds;
  const { deltaV: target, planned, mission, setup } = useFlight.getState();
  if (motion.trajectory === planned) return false;

  if (lessMotion.matches) {
    motion.deltaV = target;
    motion.speed = 0;
  } else {
    // Small steps keep the spring stable when a frame takes long.
    const steps = Math.ceil(seconds / 0.004);
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      motion.speed += ((target - motion.deltaV) * STIFFNESS - motion.speed * DAMPING) * dt;
      motion.deltaV += motion.speed * dt;
    }
    if (Math.abs(target - motion.deltaV) < 0.1 && Math.abs(motion.speed) < 2) {
      motion.deltaV = target;
      motion.speed = 0;
    }
  }

  const wasOpen = motion.trajectory.over !== null;
  const arrived = motion.deltaV === target;
  const strength = Math.min(mission.burn.maxDeltaV, Math.max(0, motion.deltaV));
  motion.trajectory = arrived
    ? planned
    : predict(setup, missionPlan(mission, strength), 0).trajectory;
  motion.path = samplePath(motion.trajectory);
  motion.version++;
  const closed = wasOpen && motion.trajectory.over === null && motion.sinceClosed > FLASH_SECONDS;
  if (closed) motion.sinceClosed = 0;
  return closed;
}
