import { EARTH } from '../data/bodies.ts';
import { powered } from '../game/mission.ts';
import { toNode } from '../game/plan.ts';
import { rocketDeltaV } from '../sim/burn.ts';
import { type Trajectory, simulate } from '../sim/flight.ts';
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
 * position in between is a real prediction for the strengths the springs have reached.
 */
export interface PlanMotion {
  /** The strength of each burn, m/s, and how fast it is changing. */
  pushes: number[];
  speeds: number[];
  /** Whether a spring is still moving. */
  moving: boolean;
  trajectory: Trajectory;
  path: SampledPath;
  /** Seconds since the plan became right. */
  sinceClosed: number;
  /** The drawn plan reached the goal in the last frame. */
  wasGood: boolean;
  /** Counts up when the drawn plan changes. */
  version: number;
}

export function createMotion(): PlanMotion {
  const { burns, planned } = useFlight.getState();
  return {
    pushes: burns.map(({ push }) => push),
    speeds: burns.map(() => 0),
    moving: false,
    trajectory: planned,
    path: samplePath(planned),
    sinceClosed: Infinity,
    wasGood: false,
    version: 0,
  };
}

/** Moves the drawn plan by one frame. Returns true at the moment the plan becomes right. */
export function moveMotion(motion: PlanMotion, seconds: number): boolean {
  motion.sinceClosed += seconds;
  const { burns, planned, plannedOutcome, setup, design, phase, started, mission } =
    useFlight.getState();
  motion.moving = false;
  if (motion.trajectory === planned) return false;

  const same = burns.length === motion.pushes.length && phase === 'planning' && started === 0;
  if (!same || lessMotion.matches) {
    motion.pushes = burns.map(({ push }) => push);
    motion.speeds = burns.map(() => 0);
  } else {
    // Small steps keep the spring stable when a frame takes long.
    const steps = Math.ceil(seconds / 0.004);
    const dt = seconds / steps;
    for (const [n, { push: target }] of burns.entries()) {
      let push = motion.pushes[n] ?? target;
      let speed = motion.speeds[n] ?? 0;
      for (let i = 0; i < steps; i++) {
        speed += ((target - push) * STIFFNESS - speed * DAMPING) * dt;
        push += speed * dt;
      }
      if (Math.abs(target - push) < 0.1 && Math.abs(speed) < 2) [push, speed] = [target, 0];
      else motion.moving = true;
      motion.pushes[n] = push;
      motion.speeds[n] = speed;
    }
  }

  const before = motion.trajectory;
  if (motion.moving) {
    const limit = rocketDeltaV(
      setup.craft.isp,
      setup.craft.dryMass + setup.craft.propellant,
      setup.craft.dryMass,
    );
    const drawn = burns.map((burn, n) => {
      const push = motion.pushes[n] ?? burn.push;
      // The bounce must not turn a burn round, or ask for more than the player can.
      const swing = Math.min(Math.abs(push), mission.strongest, limit);
      return toNode({ ...burn, push: burn.push < 0 ? -swing : push < 0 ? 0 : swing });
    });
    motion.trajectory = simulate(setup, powered(drawn, design));
  } else {
    motion.trajectory = planned;
  }
  motion.path = samplePath(motion.trajectory);
  motion.version++;
  // On the first flight any orbit that holds is worth a light. Later it has to be the right one.
  const right =
    mission.placedBurn !== undefined
      ? before.over !== null && motion.trajectory.over === null
      : !motion.moving && plannedOutcome.verdict === 'good' && !motion.wasGood;
  motion.wasGood = plannedOutcome.verdict === 'good' && !motion.moving;
  const closed = phase === 'planning' && right && motion.sinceClosed > FLASH_SECONDS;
  if (closed) motion.sinceClosed = 0;
  return closed;
}

/** The farthest point of a path from the middle of Earth, scene units. */
export function farthest(path: SampledPath): number {
  let most = EARTH.radius / 1000;
  for (let i = 0; i < path.times.length; i++)
    most = Math.max(most, Math.hypot(path.positions[i * 3] ?? 0, path.positions[i * 3 + 1] ?? 0));
  return most;
}
