import type { Goal, Mission, Range } from '../data/missions.ts';
import { type Design, GUIDANCE, POWER } from '../data/parts.ts';
import type { BurnNode } from '../sim/burn.ts';
import { beforeHighestPoint, circularOrbit, orbitShape } from '../sim/elements.ts';
import type { Flight, FlightSetup, Trajectory } from '../sim/flight.ts';
import { assemble } from './craft.ts';

/** Where round orbits begin: on the upper left of the picture, a little before the top. */
const START_ANGLE = 0.3 * Math.PI;

export function missionSetup(mission: Mission, design: Design = mission.design): FlightSetup {
  const { start } = mission;
  return {
    start:
      'height' in start
        ? circularOrbit('earth', start.height, START_ANGLE)
        : beforeHighestPoint('earth', start.highest, start.lowest, start.secondsBeforeTop),
    craft: assemble(design, mission.payload),
    moonPhase0: 0,
  };
}

/** The burns that can happen. Without power nobody can start an engine. */
export function powered(nodes: readonly BurnNode[], design: Design): readonly BurnNode[] {
  const { endurance } = POWER[design.power];
  return endurance === Infinity ? nodes : nodes.filter((node) => node.time <= endurance);
}

export function missionFlight(
  mission: Mission,
  design: Design,
  nodes: readonly BurnNode[],
  seed: number,
): Flight {
  return {
    setup: missionSetup(mission, design),
    guidance: GUIDANCE[design.guidance],
    seed,
    nodes: powered(nodes, design),
  };
}

/** How a path compares with the goal: it falls back, misses downwards or upwards, or is right. */
export type Verdict = 'falls' | 'too-low' | 'too-high' | 'good';

export interface Miss {
  readonly end: 'lowest' | 'highest';
  /** How far outside the allowed range, km. Negative is too low. */
  readonly by: number;
}

export interface Outcome {
  readonly verdict: Verdict;
  /** km */
  readonly lowest: number;
  readonly highest: number;
  readonly misses: readonly Miss[];
}

function outside(value: number, { from, to }: Range): number {
  return value < from ? value - from : value > to ? value - to : 0;
}

export function judge(goal: Goal, trajectory: Trajectory): Outcome {
  const { lowest, highest } = orbitShape(trajectory.end);
  const misses: Miss[] = [];
  const low = outside(lowest, goal.lowest);
  const high = outside(highest, goal.highest);
  if (low !== 0) misses.push({ end: 'lowest', by: low });
  if (high !== 0) misses.push({ end: 'highest', by: high });
  // Sometimes falling into the air is what the job asks for.
  const mayFall = goal.lowest.from === -Infinity;
  let verdict: Verdict = 'good';
  const first = misses[0];
  if (trajectory.over && !mayFall) verdict = 'falls';
  else if (first) verdict = first.by < 0 ? 'too-low' : 'too-high';
  return { verdict, lowest, highest, misses };
}
