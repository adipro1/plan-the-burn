import type { Goal, Mission, Range, Terms } from '../data/missions.ts';
import { RESEARCH, type ResearchId } from '../data/research.ts';
import { canFly, costOf, designs, performance } from './craft.ts';
import type { Design } from '../data/parts.ts';
import type { Outcome } from './mission.ts';

/** Ambitious terms pay this much more. */
export const AMBITIOUS_BONUS = 1.5;
/** Points for the first, second and third try. */
const TRIES = [15, 10, 5] as const;
/** Without a limit on one side, this far from the best height gives no marks, km. */
const OPEN_SIDE = 120;
/** Using this share more than the typical Δv leaves no marks for propellant. */
const WASTE = 0.5;

export interface Score {
  readonly accuracy: number;
  readonly propellant: number;
  readonly budget: number;
  readonly tries: number;
  readonly total: number;
}
export const FULL_MARKS = { accuracy: 40, propellant: 25, budget: 20, tries: 15 } as const;

const share = (value: number) => Math.min(1, Math.max(0, value));

/** 0 at the best height, 1 at the edge of what is allowed. */
function deviation(value: number, { from, to, best }: Range): number {
  if (from === -Infinity && to === Infinity) return 0;
  const room = value < best ? best - from : to - best;
  return Math.abs(value - best) / (Number.isFinite(room) ? room : OPEN_SIDE);
}

export function accuracy(goal: Goal, outcome: Outcome): number {
  return share(
    1 - Math.max(deviation(outcome.lowest, goal.lowest), deviation(outcome.highest, goal.highest)),
  );
}

/** The lowest cost of a craft that can do a mission, whatever has been researched. */
export function cheapest(mission: Mission, cap: number): number {
  let best = cap;
  for (const design of designs(Object.keys(RESEARCH) as ResearchId[])) {
    const result = performance(mission, design, cap);
    if (canFly(result) && !result.problems.includes('too-weak')) best = Math.min(best, result.cost);
  }
  return best;
}

export function scoreFlight(
  mission: Mission,
  terms: Terms,
  flight: { design: Design; outcome: Outcome; deltaVUsed: number; tries: number },
): Score {
  const lowestCost = cheapest(mission, terms.cap);
  const spare = terms.cap - lowestCost;
  const parts = {
    accuracy: Math.round(FULL_MARKS.accuracy * accuracy(terms.goal, flight.outcome)),
    propellant: Math.round(
      FULL_MARKS.propellant * share(1 - (flight.deltaVUsed / mission.need - 1) / WASTE),
    ),
    budget: Math.round(
      FULL_MARKS.budget * (spare > 0 ? share((terms.cap - costOf(flight.design)) / spare) : 1),
    ),
    tries: TRIES[flight.tries - 1] ?? 0,
  };
  const total = parts.accuracy + parts.propellant + parts.budget + parts.tries;
  return { ...parts, total: Math.min(100, total) };
}

/** Research points for a flight. Even the plainest success pays more than half. */
export function pointsFor(mission: Mission, ambitious: boolean, score: number): number {
  return Math.round(
    mission.points * (0.6 + (0.4 * score) / 100) * (ambitious ? AMBITIOUS_BONUS : 1),
  );
}
