import { EARTH } from '../data/bodies.ts';
import type { Goal, Mission, Range } from '../data/missions.ts';
import type { Outcome } from './mission.ts';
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

/** A plan this close to the best height, as a share of the room around it, needs no advice. */
const CLOSE_ENOUGH = 0.12;

/** How good a plan is that reaches the goal, before any engine has fired. */
export type Confidence =
  | { readonly kind: 'exact' }
  /** It will probably work, but another height would be better, km. */
  | { readonly kind: 'near'; readonly off: number; readonly best: number }
  /** So close to the limit that the usual error can spoil it. Aiming better helps. */
  | { readonly kind: 'risky'; readonly miss: number; readonly best: number }
  /** The guidance is too coarse for this job. It takes a correction, however well it is aimed. */
  | { readonly kind: 'coarse'; readonly miss: number };

export function confidence(
  mission: Mission,
  design: Design,
  goal: Goal,
  outcome: Outcome,
): Confidence {
  const usual = typicalMiss(mission, design, goal);
  if (usual && usual.miss > usual.allowed) return { kind: 'coarse', miss: usual.miss };
  const worst = furthestOff(goal, outcome);
  if (usual && usual.miss > worst.room)
    return { kind: 'risky', miss: usual.miss, best: worst.best };
  return closeness(goal, outcome);
}

/** How near a plan that reaches the goal is to the best height. */
export function closeness(goal: Goal, outcome: Outcome): Extract<Confidence, { kind: Aim }> {
  const { share, off, best: wanted } = furthestOff(goal, outcome);
  return share > CLOSE_ENOUGH ? { kind: 'near', off, best: wanted } : { kind: 'exact' };
}

type Aim = 'exact' | 'near';

/** The end of the orbit that uses up most of the room around its best height. */
function furthestOff(goal: Goal, outcome: Outcome) {
  let worst = { off: 0, share: 0, best: 0, room: Infinity };
  for (const end of ['highest', 'lowest'] as const) {
    const { from, to, best: wanted } = goal[end];
    if (!Number.isFinite(to)) continue;
    const off = Math.abs(outcome[end] - wanted);
    const share = off / (to - wanted);
    const room = Math.min(to - outcome[end], outcome[end] - from);
    if (share >= worst.share) worst = { off, share, best: wanted, room };
  }
  return worst;
}
