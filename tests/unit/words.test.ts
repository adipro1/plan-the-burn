import { describe, expect, it } from 'vitest';
import { findMission } from '../../src/data/missions.ts';
import type { Design } from '../../src/data/parts.ts';
import { judge, missionSetup } from '../../src/game/mission.ts';
import { settle, toNode } from '../../src/game/plan.ts';
import { solve } from '../../src/game/solve.ts';
import { simulate } from '../../src/sim/flight.ts';
import { planWords } from '../../src/ui/words.ts';

const mission = findMission('fixed-star');
const terms = mission.standard;
const design: Design = {
  frame: 'composite',
  engine: 'b',
  tank: 'xl',
  guidance: 'advanced',
  power: 'solar',
};

/** What the planner says when the first burn has this share of its right strength. */
function wordsWith(share: number): string {
  const [first, second] = solve(mission, design, terms.goal)?.burns ?? [];
  if (!first || !second) throw new Error('There is no solution.');
  const setup = missionSetup(mission, design);
  const burns = settle(setup, [
    { ...first, push: first.push * share },
    { ...second, at: 'highest' },
  ]);
  const planned = simulate(setup, burns.map(toNode));
  const plannedOutcome = judge(terms.goal, planned);
  return planWords({
    mission,
    design,
    terms,
    burns,
    planned,
    plannedOutcome,
    started: 0,
    problem: null,
  });
}

describe('advice for a round orbit with two burns', () => {
  it('names the first burn when the second fires at the wrong height', () => {
    expect(wordsWith(0.98)).toMatch(/^Burn 2 fires at .* First pull burn 1 harder/);
    expect(wordsWith(1.02)).toMatch(/^Burn 2 fires at .* First make burn 1 weaker/);
  });

  it('says nothing about it when the height is right', () => {
    expect(wordsWith(1)).not.toContain('fires at');
  });
});
