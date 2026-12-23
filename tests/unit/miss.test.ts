import { describe, expect, it } from 'vitest';
import { findMission } from '../../src/data/missions.ts';
import { type Design, GUIDANCE } from '../../src/data/parts.ts';
import { typicalMiss } from '../../src/game/miss.ts';
import { missionSetup } from '../../src/game/mission.ts';
import { toNode } from '../../src/game/plan.ts';
import { solve } from '../../src/game/solve.ts';
import { orbitShape } from '../../src/sim/elements.ts';
import { simulate } from '../../src/sim/flight.ts';

const strong: Design = {
  frame: 'composite',
  engine: 'b',
  tank: 'xl',
  guidance: 'basic',
  power: 'solar',
};

describe('the typical miss', () => {
  it('is what the simulation gives when a burn is off by its usual error', () => {
    for (const id of ['higher-ground', 'long-look', 'weather-eye', 'fixed-star'] as const) {
      const mission = findMission(id);
      const { goal } = mission.standard;
      const solution = solve(mission, strong, goal);
      if (!solution) throw new Error(`${id} has no solution.`);
      const first = solution.burns.slice(0, 1).map(toNode);
      const highest = (cutoff: number) =>
        orbitShape(
          simulate(missionSetup(mission, strong), first, {
            errors: () => ({ pointing: 0, cutoff }),
          }).end,
        ).highest;
      const really = highest(GUIDANCE.basic.cutoff) - highest(0);
      const said = typicalMiss(mission, strong, goal);
      expect(said, id).not.toBeNull();
      expect((said?.miss ?? 0) / really, id).toBeGreaterThan(0.85);
      expect((said?.miss ?? 0) / really, id).toBeLessThan(1.15);
    }
  });

  it('warns about the far orbit with the first guidance, and not with the best', () => {
    const mission = findMission('fixed-star');
    const of = (guidance: Design['guidance']) =>
      typicalMiss(mission, { ...strong, guidance }, mission.standard.goal);
    expect(of('basic')?.miss).toBeGreaterThan(1000);
    expect(of('advanced')?.miss).toBeLessThan(250);
    expect(of('basic')?.allowed).toBe(500);
  });
});
