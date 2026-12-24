import {
  BOOSTERS,
  ENGINES,
  NOSES,
  ROCKET_FAULTS,
  SMALL_FAULTS,
  STAND,
} from '../../../data/company/rockets.ts';
import type { RocketGoalKey, RocketPlace } from '../../../data/company/rockets.ts';
import type { FailureKind, RocketFailure } from '../../../sim/rocketAscent.ts';
import { flyRocket } from '../../../sim/rocketAscent.ts';
import { planLean } from '../../../sim/rocketSearch.ts';
import type { Fault, Risk, TestKind, TestStrength } from '../state.ts';
import { bodyOf, goalOf } from './design.ts';
import type { RocketPlan } from './design.ts';

/**
 * Hidden faults of rockets, in the same form as those of satellites (`Risk` and `Fault`), so that
 * they can be saved, tested and explained in the same way. In addition each knows its place: the
 * stage, and which of several engines or boosters. What a fault does is not decided by dice: it
 * goes into the flight calculation as a failure, and nine engines may well survive the loss of one.
 */
interface Place {
  /** Counted from 0, from the ground up. */
  readonly stage: number;
  readonly unit: number;
}
export type RocketRisk = Risk & Place;
export type RocketFault = Fault & Place;

/** What the agency has learned about engines, by engine. Everything counts, on the ground and in the air. */
export interface EngineLessons {
  readonly fired: number;
  readonly exploded: number;
  readonly flown: number;
}
export interface RocketExperience {
  readonly engines: Readonly<Record<string, EngineLessons>>;
  /** Successful flights of exactly this rocket. */
  readonly flown: number;
}
export const NO_EXPERIENCE: RocketExperience = { engines: {}, flown: 0 };

/** Factor on the hidden faults of an engine, from 1 for a new type downwards. */
export function engineLesson(lessons: EngineLessons | undefined): number {
  if (!lessons) return 1;
  const { lesson } = STAND;
  return Math.max(
    lesson.least,
    lesson.fired ** lessons.fired *
      lesson.exploded ** lessons.exploded *
      lesson.flown ** lessons.flown,
  );
}

/** Whether the last flight has made this engine better. At its limit there is nothing more to learn. */
export const learnedInFlight = (lessons: EngineLessons | undefined): boolean =>
  lessons !== undefined &&
  lessons.flown > 0 &&
  engineLesson(lessons) < engineLesson({ ...lessons, flown: lessons.flown - 1 });

/** The same factor that a proven satellite has, for each flight, down to a limit. */
const PROVEN = { each: 0.6, least: 0.25 } as const;
const MOST_LIKELY = 0.95;

/** `care` is what the team, its tiredness and the difficulty make of it. 1 is normal. */
export function rocketRisks(
  plan: RocketPlan,
  experience: RocketExperience = NO_EXPERIENCE,
  care = 1,
): RocketRisk[] {
  const risks: RocketRisk[] = [];
  const proven = Math.max(PROVEN.least, PROVEN.each ** experience.flown);
  const add = (place: RocketPlace, part: string, faults: number, stage: number, unit = 0) => {
    if (faults <= 0) return;
    for (const [kind, info] of Object.entries(ROCKET_FAULTS))
      if (info.in === place)
        risks.push({
          kind,
          part,
          test: info.test,
          likely: Math.min(MOST_LIKELY, faults * info.share * care),
          chance: info.chance,
          stage,
          unit,
        });
  };
  for (const [stage, { engine, count }] of plan.stages.entries()) {
    const known = engineLesson(experience.engines[engine]);
    for (let unit = 0; unit < count; unit++)
      add('engine', engine, (ENGINES[engine]?.faults ?? 0) * known, stage, unit);
    add('tank', 'tank', SMALL_FAULTS.tank * proven, stage);
    if (stage < plan.stages.length - 1) add('joint', 'joint', SMALL_FAULTS.joint * proven, stage);
  }
  if (plan.booster) {
    const each = (BOOSTERS[plan.booster.kind]?.faults ?? 0) * proven;
    for (let unit = 0; unit < plan.booster.count; unit++)
      add('booster', plan.booster.kind, each, 0, unit);
  }
  if (plan.fins) add('fins', 'fins', SMALL_FAULTS.fins * proven, 0);
  if (plan.stages.some(({ engine }) => ENGINES[engine]?.steers))
    add('steering', 'steering', SMALL_FAULTS.steering * proven, 0);
  add('nose', plan.nose, (NOSES[plan.nose]?.faults ?? 0) * proven, plan.stages.length - 1);
  return risks;
}

/** Fair numbers from 0 to 1. The game passes the dice of the save, so loading changes nothing. */
export type Dice = () => number;

/** Which of the possible faults this one rocket really has. */
export const throwFaults = (risks: readonly RocketRisk[], dice: Dice): RocketFault[] =>
  risks
    .filter(({ likely }) => dice() < likely)
    .map(({ kind, part, chance, stage, unit }) => ({
      kind,
      part,
      chance,
      stage,
      unit,
      found: false,
    }));

/** The faults that show in this flight, as the flight calculation wants them. */
export function showFaults(faults: readonly RocketFault[], dice: Dice): RocketFailure[] {
  const shown: RocketFailure[] = [];
  for (const { kind, chance, stage, found } of faults) {
    // Always the same number of dice, so that a repair changes nothing about the other faults.
    const [shows, when] = [dice(), dice()];
    const info = ROCKET_FAULTS[kind];
    if (!info || found || shows >= chance) continue;
    const [from, to] = info.between;
    shown.push({ kind: info.effect, stage, after: from + when * (to - from) });
  }
  return shown;
}

/** Chance that a fault is still in there after a test that did not find it. */
export function stillThere(likely: number, finds: number): number {
  return (likely * (1 - finds)) / (1 - likely * finds);
}

/** How a test that was done finds faults: by kind of test, and for the stand by place too. */
export type FindsOf = (risk: RocketRisk) => number;

/** Tests that were done on the whole rocket, for `rocketChance`. */
export const testedWith =
  (tests: Readonly<Partial<Record<TestKind, TestStrength>>>): FindsOf =>
  ({ test }) => {
    const how = tests[test];
    return how === undefined ? 0 : STAND.finds[how];
  };

/** How far off the estimate may be, both ways, as for satellites. */
const DOUBT = 0.4;

/**
 * The chance that the payload gets where it should, as a range. Every kind of failure is flown
 * once, so the estimate knows which of them this rocket survives.
 */
export function rocketChance(
  plan: RocketPlan,
  payload: number,
  goal: RocketGoalKey,
  risks: readonly RocketRisk[],
  finds: FindsOf = () => 0,
): readonly [low: number, high: number] {
  const body = bodyOf(plan, payload);
  const target = goalOf(goal);
  const { lean, flight } = planLean(body, target);
  if (!flight.delivered) return [0, 0];
  const survives = new Map<string, boolean>();
  const holds = (kind: FailureKind, stage: number, after: number): boolean => {
    const key = `${kind} ${stage}`;
    const known = survives.get(key);
    if (known !== undefined) return known;
    const { delivered } = flyRocket(body, target, lean, { failures: [{ kind, stage, after }] });
    survives.set(key, delivered);
    return delivered;
  };
  let safe = 1;
  for (const risk of risks) {
    const info = ROCKET_FAULTS[risk.kind];
    if (!info || holds(info.effect, risk.stage, (info.between[0] + info.between[1]) / 2)) continue;
    safe *= 1 - stillThere(risk.likely, finds(risk)) * risk.chance;
  }
  return [safe ** (1 + DOUBT), safe ** (1 - DOUBT)];
}
