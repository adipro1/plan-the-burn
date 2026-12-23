import type { Goal, Range } from '../data/missions.ts';
import { closeness, confidence } from '../game/miss.ts';
import type { Outcome } from '../game/mission.ts';
import { altitude } from '../sim/elements.ts';
import { stateAt } from '../sim/flight.ts';
import type { FlightStore } from '../state/flightStore.ts';
import { en } from '../text/en.ts';
import { km } from './format.ts';

/** Where one end of the orbit has to be, in words. */
export function rangeWords({ from, to }: Range): string {
  if (!Number.isFinite(to)) return en.goal.any;
  return Number.isFinite(from)
    ? en.goal.between(km(from).replace(/\s*km$/, ''), km(to))
    : en.goal.atMost(km(to));
}

export function goalRows(goal: Goal): { label: string; value: string }[] {
  // A round orbit has one height, so it is not said twice.
  if (goal.lowest === goal.highest)
    return [{ label: en.headquarters.round, value: rangeWords(goal.lowest) }];
  return [
    { label: en.goal.lowest, value: rangeWords(goal.lowest) },
    ...(Number.isFinite(goal.highest.to)
      ? [{ label: en.goal.highest, value: rangeWords(goal.highest) }]
      : []),
  ];
}

/** How an orbit misses the goal, or that it is right. */
export function outcomeWords(outcome: Outcome, goal: Goal, minutes: number): string {
  const { verdicts } = en.planner;
  if (outcome.verdict === 'good')
    return goal.lowest.from === -Infinity ? verdicts.burnsUp : verdicts.good;
  if (outcome.verdict === 'falls') return verdicts.falls(minutes);
  // The end that is further off comes first, because that is the one to change.
  const miss = outcome.misses.toSorted((a, b) => Math.abs(b.by) - Math.abs(a.by))[0];
  if (!miss) return verdicts.good;
  const words = miss.by < 0 ? verdicts.low : verdicts.high;
  const { best } = goal[miss.end];
  const off = Math.abs(outcome[miss.end] - best);
  return words(en.goal[miss.end], km(outcome[miss.end]), km(best), km(Math.max(1, off)));
}

/** A plan that works on paper but that a usual error would spoil. */
export function isRisky({ mission, design, terms, plannedOutcome, started }: FlightStore): boolean {
  return (
    started === 0 &&
    plannedOutcome.verdict === 'good' &&
    confidence(mission, design, terms.goal, plannedOutcome).kind === 'risky'
  );
}

type PlanState = Pick<
  FlightStore,
  'mission' | 'design' | 'terms' | 'burns' | 'started' | 'problem' | 'planned' | 'plannedOutcome'
>;

/** One sentence on where the plan leads, or what is wrong with it. */
export function planWords(store: PlanState): string {
  const { problem, planned, plannedOutcome, terms, burns, design } = store;
  const { planner } = en;
  if (problem)
    return problem.kind === 'too-many'
      ? planner.problems['too-many']
      : planner.problems[problem.kind](problem.node + 1);
  if (planned.burns.some((burn) => burn.ranOut)) return planner.empties;
  const last = burns.findIndex(({ time }) => design.power === 'battery' && time > 12 * 3600);
  if (last >= 0) return planner.noPower(last + 1);
  const words = outcomeWords(plannedOutcome, terms.goal, Math.round(planned.end.t / 60));
  if (plannedOutcome.verdict !== 'good') return earlierBurn(store) ?? words;
  if (store.started >= burns.length) return words;
  // While a burn is still to come, there is time to aim better. The usual error is worked out for
  // the whole job, so it only counts before the first burn.
  const sure =
    store.started > 0
      ? closeness(terms.goal, plannedOutcome)
      : confidence(store.mission, design, terms.goal, plannedOutcome);
  switch (sure.kind) {
    case 'exact':
      return words;
    case 'near':
      return planner.verdicts.near(words, km(Math.max(1, sure.off)), km(sure.best));
    case 'risky':
      return planner.verdicts.risky(km(sure.miss), km(sure.best));
    case 'coarse':
      return planner.verdicts.coarse(km(sure.miss));
  }
}

/**
 * On the way to a round orbit the last burn cannot move the point where it fires. When that point
 * is at the wrong height, only the burn before it can help, so the advice names that one.
 */
function earlierBurn({ burns, started, planned, terms }: PlanState): string | null {
  const { lowest, highest } = terms.goal;
  const last = burns.length - 1;
  if (lowest !== highest || started > 0 || last < 1) return null;
  const burn = planned.burns.find(({ node }) => node === last);
  if (!burn || burns[last]?.at !== 'highest' || !burns[last - 1]?.push) return null;
  const height = altitude(stateAt(planned, (burn.ignition + burn.cutoff) / 2).state);
  if (height >= lowest.from && height <= lowest.to) return null;
  const words = height < lowest.from ? en.planner.fires.low : en.planner.fires.high;
  return words(last + 1, km(height), last, km(lowest.best));
}
