import type { Goal, Mission } from '../data/missions.ts';
import type { Design } from '../data/parts.ts';
import type { Trajectory } from '../sim/flight.ts';
import { orbitShape } from '../sim/elements.ts';
import { judge, missionSetup, powered } from './mission.ts';
import { type PlannedBurn, nextBurn, orbitAfter, settle, toNode } from './plan.ts';

export interface Solution {
  readonly burns: readonly PlannedBurn[];
  readonly trajectory: Trajectory;
  /** m/s */
  readonly deltaV: number;
}

/**
 * A good plan for a craft, found by trying: the first burn brings one end of the orbit to the
 * goal, the second one the other end. Null when this craft cannot do it.
 */
export function solve(mission: Mission, design: Design, goal: Goal): Solution | null {
  const setup = missionSetup(mission, design);
  const run = (burns: readonly PlannedBurn[]) =>
    orbitAfter(setup, powered(settle(setup, burns).map(toNode), design));

  /** The push for the last burn at which one end of the orbit reaches a height. */
  const find = (
    before: readonly PlannedBurn[],
    burn: PlannedBurn,
    end: 'lowest' | 'highest',
    height: number,
    limits: [number, number],
  ) => {
    let [low, high] = limits;
    for (let i = 0; i < 40; i++) {
      const push = (low + high) / 2;
      const shape = orbitShape(run([...before, { ...burn, push }]).end);
      if (shape[end] < height) low = push;
      else high = push;
    }
    return { ...burn, push: (low + high) / 2 };
  };

  const strong = mission.strongest * 1.6;
  const falling = goal.lowest.from === -Infinity;
  let burns: PlannedBurn[];
  if (mission.placedBurn !== undefined) {
    burns = [
      find([], { time: mission.placedBurn, push: 0, at: null }, 'lowest', goal.lowest.best, [
        0,
        mission.strongest,
      ]),
    ];
  } else {
    const first = { ...nextBurn(setup, []), time: 2000 };
    burns = falling
      ? [find([], first, 'lowest', goal.lowest.best, [-strong, 0])]
      : [find([], first, 'highest', goal.highest.best, [0, strong])];
    if (!falling && judge(goal, run(burns)).verdict !== 'good')
      // A little below the best height, because the lowest point cannot rise over the highest.
      burns.push(
        // A little below the best height, because the lowest point cannot rise over the highest.
        find(
          burns,
          { time: 0, push: 0, at: 'highest' },
          'lowest',
          goal.lowest.best - (goal.lowest.best - goal.lowest.from) * 0.1,
          [0, strong],
        ),
      );
  }
  const settled = settle(setup, burns);
  const trajectory = run(burns);
  if (judge(goal, trajectory).verdict !== 'good') return null;
  return {
    burns: settled,
    trajectory,
    deltaV: trajectory.burns.reduce((sum, burn) => sum + burn.deltaV, 0),
  };
}
