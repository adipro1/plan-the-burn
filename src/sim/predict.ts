import { MOON } from '../data/bodies.ts';
import { BURN_STEP, type BurnNode } from './burn.ts';
import { type FlightSetup, type Trajectory, simulate, stateAt } from './flight.ts';
import { conic, timeToPeriapsis } from './kepler.ts';

export const MAX_NODES = 5;

/** Why a plan cannot be accepted. The interface turns this into a sentence. */
export interface PlanProblem {
  readonly kind: 'too-many' | 'in-the-past' | 'overlap';
  readonly node: number;
}

export interface Prediction {
  readonly trajectory: Trajectory;
  readonly problem: PlanProblem | null;
}

/** Where a plan leads if every burn is perfect. `now` is the moment the player is planning. */
export function predict(setup: FlightSetup, nodes: readonly BurnNode[], now: number): Prediction {
  const trajectory = simulate(setup, nodes);
  return { trajectory, problem: findProblem(trajectory, nodes, now) };
}

function findProblem(
  trajectory: Trajectory,
  nodes: readonly BurnNode[],
  now: number,
): PlanProblem | null {
  if (nodes.length > MAX_NODES) return { kind: 'too-many', node: MAX_NODES };
  const backwards = nodes.findIndex((node, i) => i > 0 && node.time < (nodes[i - 1]?.time ?? 0));
  if (backwards >= 0) return { kind: 'overlap', node: backwards };
  for (const [i, burn] of trajectory.burns.entries()) {
    if (burn.plannedIgnition < now) return { kind: 'in-the-past', node: burn.node };
    const previous = trajectory.burns[i - 1];
    if (previous && burn.plannedIgnition < previous.cutoff)
      return { kind: 'overlap', node: burn.node };
  }
  const past = nodes.findIndex((node) => node.time < now);
  return past >= 0 ? { kind: 'in-the-past', node: past } : null;
}

/** The lowest pass over the Moon's surface. Below zero the craft hits it. */
export interface MoonPass {
  readonly t: number;
  /** km */
  readonly altitude: number;
}

export function closestMoonPass(trajectory: Trajectory): MoonPass | null {
  let closest: MoonPass | null = null;
  const consider = (t: number, distance: number) => {
    const altitude = distance - MOON.radius;
    if (!closest || altitude < closest.altitude) closest = { t, altitude };
  };
  for (const segment of trajectory.segments) {
    const { from, end } = segment;
    if (from.body !== MOON.id) continue;
    consider(from.t, Math.hypot(from.x, from.y));
    const last = stateAt(trajectory, end).state;
    if (last.body === MOON.id) consider(end, Math.hypot(last.x, last.y));
    if (segment.kind === 'burn') {
      for (const [i, step] of segment.steps.entries()) {
        consider(from.t + i * BURN_STEP, Math.hypot(step.x, step.y));
      }
      continue;
    }
    const path = conic(MOON.mu, from);
    const t = from.t + timeToPeriapsis(path);
    // A path that ends in an impact still reports how deep its lowest point would lie.
    const hits = trajectory.over === 'impact' && segment === trajectory.segments.at(-1);
    if (t <= end || hits) consider(Math.min(t, end), path.periapsis);
  }
  return closest;
}
