import { EARTH } from '../data/bodies.ts';
import type { Goal, Mission, Range } from '../data/missions.ts';
import { type Design, GUIDANCE } from '../data/parts.ts';

export interface TypicalMiss {
  /** How far one end of the orbit usually lands from the best height without a correction, km. */
  readonly miss: number;
  /** The room that the job leaves there, km. */
  readonly allowed: number;
}

/** The best height as a distance from the middle of Earth, km. */
const best = ({ best: height }: Range) => EARTH.radius + height;

/**
 * How exactly a craft with this guidance reaches the goal. A burn at one end of the orbit moves
 * the other end, so an error in its strength shows there: it is multiplied by 4a²v/μ, which
 * follows from the energy of the orbit. A wrong direction matters far less.
 */
export function typicalMiss(mission: Mission, design: Design, goal: Goal): TypicalMiss | null {
  const { start } = mission;
  if (!('height' in start)) return null;
  const { cutoff } = GUIDANCE[design.guidance];
  const from = EARTH.radius + start.height;
  const falling = goal.lowest.from === -Infinity;
  const first = falling ? goal.lowest : goal.highest;
  const steps = [{ range: first, miss: slip(from, from, best(first), cutoff) }];
  if (!falling && goal.lowest.best !== start.height)
    steps.push({
      range: goal.lowest,
      miss: slip(best(goal.highest), from, best(goal.lowest), cutoff),
    });
  const all = steps.map(({ range, miss }) => ({ miss, allowed: range.to - range.best }));
  return all.reduce((worst, one) =>
    one.miss / one.allowed > worst.miss / worst.allowed ? one : worst,
  );
}

/** The error at the far end when a burn at `at` moves that end from `before` to `after`, km. */
function slip(at: number, before: number, after: number, share: number): number {
  const speed = (other: number) => Math.sqrt(EARTH.mu * (2 / at - 2 / (at + other)));
  const a = (at + after) / 2;
  const deltaV = Math.abs(speed(after) - speed(before));
  return ((4 * a * a * speed(after)) / EARTH.mu) * deltaV * share;
}
