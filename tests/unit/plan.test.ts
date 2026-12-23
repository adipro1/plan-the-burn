import { describe, expect, it } from 'vitest';
import { MISSIONS, findMission } from '../../src/data/missions.ts';
import type { Design } from '../../src/data/parts.ts';
import { judge, missionFlight, missionSetup, powered } from '../../src/game/mission.ts';
import {
  type PlannedBurn,
  moveBurn,
  nextBurn,
  orbitAfter,
  settle,
  toNode,
} from '../../src/game/plan.ts';
import { solve } from '../../src/game/solve.ts';
import { orbitShape } from '../../src/sim/elements.ts';
import { fly, stateAt } from '../../src/sim/flight.ts';

const higher = findMission('higher-ground');
const design: Design = { ...higher.design, tank: 'm' };
const setup = missionSetup(higher, design);
const lift: PlannedBurn = { time: 900, push: 136, at: null };
const heightOf = ({ state: { x, y } }: ReturnType<typeof stateAt>) => Math.hypot(x, y) - 6378.137;

describe('a plan with several burns', () => {
  it('offers the far side of the orbit for the next burn', () => {
    expect(nextBurn(setup, []).at).toBeNull();
    const second = nextBurn(setup, [lift]);
    expect(second.at).toBe('highest');
    const place = stateAt(orbitAfter(setup, [toNode(lift)]), second.time);
    expect(heightOf(place)).toBeCloseTo(
      orbitShape(orbitAfter(setup, [toNode(lift)]).end).highest,
      0,
    );
  });

  it('keeps a burn at the highest point when an earlier burn moves that point', () => {
    const second = { ...nextBurn(setup, [lift]), push: 100 };
    const moved = settle(setup, moveBurn([lift, second], 0, 1900, null));
    expect(moved[1]?.time).toBeGreaterThan(second.time + 900);
    const before = orbitAfter(setup, moved.slice(0, 1).map(toNode));
    expect(heightOf(stateAt(before, moved[1]?.time ?? 0))).toBeCloseTo(
      orbitShape(before.end).highest,
      0,
    );
  });

  it('moves later burns with a fixed time along, and leaves earlier ones alone', () => {
    const plan: PlannedBurn[] = [lift, { time: 3000, push: 5, at: null }];
    expect(moveBurn(plan, 0, 1000, null).map(({ time }) => time)).toEqual([1000, 3100]);
    expect(moveBurn(plan, 1, 4000, null).map(({ time }) => time)).toEqual([900, 4000]);
  });

  it('never moves a burn that has already started', () => {
    const plan: PlannedBurn[] = [{ ...lift, at: 'highest' }];
    expect(settle(setup, plan, { started: 1 })).toEqual(plan);
  });

  it('turns a push backwards into a burn against the flight', () => {
    expect(toNode({ time: 5, push: -20, at: null })).toEqual({ time: 5, deltaV: 20, angle: 180 });
    const lower = orbitAfter(setup, [toNode({ time: 900, push: -30, at: null })]);
    expect(orbitShape(lower.end).lowest).toBeLessThan(250);
  });

  it('cannot fire an engine once the battery is empty', () => {
    const late = [{ time: 13 * 3600, deltaV: 10, angle: 0 }];
    expect(powered(late, design)).toEqual([]);
    expect(powered(late, { ...design, power: 'solar' })).toEqual(late);
  });
});

describe('every job', () => {
  const strong: Design = {
    frame: 'composite',
    engine: 'c',
    tank: 'xl',
    guidance: 'advanced',
    power: 'solar',
  };

  it('can be done with real burns, and the real flight ends close to the plan', () => {
    for (const mission of MISSIONS) {
      const craft =
        mission.id === 'fixed-star' ? strong : { ...mission.design, tank: 'm' as const };
      const solution = solve(mission, craft, mission.standard.goal);
      expect(solution, mission.id).not.toBeNull();
      if (!solution) continue;
      expect(solution.deltaV / mission.need, mission.id).toBeLessThan(1.1);
      const flown = fly(missionFlight(mission, craft, solution.burns.map(toNode), 7));
      const planned = judge(mission.standard.goal, solution.trajectory);
      const real = judge(mission.standard.goal, flown);
      expect(planned.verdict, mission.id).toBe('good');
      // Errors of up to a few percent of the burns that were made.
      expect(Math.abs(real.lowest - planned.lowest), mission.id).toBeLessThan(
        0.05 * Math.max(1000, planned.highest),
      );
    }
  });
});
