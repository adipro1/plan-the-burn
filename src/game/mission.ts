import type { Mission } from '../data/missions.ts';
import { GUIDANCE } from '../data/parts.ts';
import type { BurnNode } from '../sim/burn.ts';
import { beforeHighestPoint, orbitShape } from '../sim/elements.ts';
import type { Flight, FlightSetup, Trajectory } from '../sim/flight.ts';
import { assemble } from './craft.ts';

export function missionSetup(mission: Mission): FlightSetup {
  const { highest, lowest, secondsBeforeTop } = mission.start;
  return {
    start: beforeHighestPoint('earth', highest, lowest, secondsBeforeTop),
    craft: assemble(mission.design, mission.payload),
    moonPhase0: 0,
  };
}

export function missionPlan(mission: Mission, deltaV: number): readonly BurnNode[] {
  return [{ time: mission.burn.time, deltaV, angle: 0 }];
}

export function missionFlight(mission: Mission, deltaV: number, seed: number): Flight {
  return {
    setup: missionSetup(mission),
    guidance: GUIDANCE[mission.design.guidance],
    seed,
    nodes: missionPlan(mission, deltaV),
  };
}

/**
 * How a path compares with the goal, worst first: it falls back, it stays up but
 * dips too low, it climbs too high, or it is right.
 */
export type Verdict = 'falls' | 'too-low' | 'too-high' | 'good';

export interface Outcome {
  readonly verdict: Verdict;
  /** km */
  readonly lowest: number;
  readonly highest: number;
}

export function judge(mission: Mission, trajectory: Trajectory): Outcome {
  const { lowest, highest } = orbitShape(trajectory.end);
  let verdict: Verdict = 'good';
  if (trajectory.over) verdict = 'falls';
  else if (lowest < mission.goal.lowestAtLeast) verdict = 'too-low';
  else if (highest > mission.goal.highestAtMost) verdict = 'too-high';
  return { verdict, lowest, highest };
}
