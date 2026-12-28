import { BOOSTERS, ENGINES } from '../../../data/company/rockets.ts';
import type { RocketGoalKey } from '../../../data/company/rockets.ts';
import type { FailureKind, RocketFlight } from '../../../sim/rocketAscent.ts';
import { payloadFor } from '../../../sim/rocketEquation.ts';
import { mostPayload, planLean } from '../../../sim/rocketSearch.ts';
import { GOOD_LIFT, bodyOf, engineRoom, goalOf, measureRocket } from './design.ts';
import type { RocketNumbers, RocketPlan, RocketProblem } from './design.ts';

/** What the workshop shows at once while the player builds. */
export interface RocketPreview {
  readonly numbers: RocketNumbers;
  /** The planned flight without any fault. Only its result; `flyRocket` records a path. */
  readonly flight: RocketFlight;
  /** Handed back to the next preview, it makes that one quicker. */
  readonly lean: number;
  /** kg that this rocket could carry there, from this one flight. `payloadTo` is exact. */
  readonly carries: number;
  readonly advice: RocketProblem | null;
}

/** Call it only with a plan that `checkRocket` finds nothing impossible in. */
export function previewRocket(
  plan: RocketPlan,
  payload: number,
  goal: RocketGoalKey,
  near?: number,
): RocketPreview {
  const body = bodyOf(plan, payload);
  const target = goalOf(goal);
  let { lean, flight } = planLean(body, target, near);
  // The last lean may be far away from the best one for the new rocket.
  if (near !== undefined && flight.margin < 0) ({ lean, flight } = planLean(body, target));
  const orbit = target.kind === 'orbit';
  return {
    numbers: measureRocket(plan, payload),
    flight,
    lean,
    carries: orbit && flight.margin > -9000 ? payloadFor(body, flight.margin) : 0,
    advice: adviceFor(plan, flight),
  };
}

/** The exact answer, from about ten searched flights. For moments when nothing moves. */
export const payloadTo = (plan: RocketPlan, goal: RocketGoalKey): number =>
  goalOf(goal).kind === 'height' ? 0 : mostPayload(bodyOf(plan, 0), goalOf(goal));

/**
 * What went wrong and the one change that helps most, for the workshop and for the search for the
 * cause after a flight. A failure of a part comes before everything else, because the rocket itself
 * may have been fine.
 */
export function adviceFor(
  plan: RocketPlan,
  flight: RocketFlight,
  /** How often the engines of this rocket had been on the stand. */
  fired = 0,
): RocketProblem | null {
  if (flight.delivered) return null;
  const broken = flight.failures[0];
  if (broken) {
    const { kind, stage } = broken;
    return { problem: kind, change: cureOf(plan, kind, stage, fired), stage };
  }
  const bottom = plan.stages[0];
  const more = (at: number) => {
    const one = plan.stages[at];
    return one !== undefined && one.count < engineRoom(one.engine, one.width);
  };
  const body = bodyOf(plan, 0);
  switch (flight.end) {
    case 'no-liftoff':
      return {
        problem: 'too-weak',
        change: more(0) ? 'more-engines' : plan.booster ? 'less-weight' : 'add-boosters',
        stage: 0,
      };
    case 'tipped-over':
      return {
        problem: 'tips-over',
        change: plan.fins ? 'use-steering-engine' : 'add-fins',
        stage: 0,
      };
    case 'broke-up':
      return {
        problem: 'too-fast-in-thick-air',
        change: plan.booster
          ? 'fewer-boosters'
          : bottom && bottom.count > 1
            ? 'fewer-engines'
            : 'shorter-rocket',
        stage: 0,
      };
    case 'fell-back':
    case 'wrong-orbit': {
      const speeds = measureRocket(plan, 0).stages;
      const slow = speeds.findIndex(({ lift }, at) => (at === 0 ? lift < GOOD_LIFT : lift < 0.45));
      if (slow >= 0 && more(slow))
        return { problem: 'burns-against-its-weight', change: 'more-engines', stage: slow };
      if (plan.stages.length === 1) return { problem: 'too-short', change: 'add-stage' };
      // As long as the first stage still has strength to spare, it can lift a longer tank.
      const strong = (speeds[0]?.lift ?? 0) > GOOD_LIFT + 0.15;
      const helps = strong ? 'longer-tank' : fitsBooster(plan) ? 'add-boosters' : 'less-payload';
      return { problem: 'too-short', change: helps, stage: 0 };
    }
    default:
      return body.fairing === 0 && flight.end === 'orbit'
        ? { problem: 'nose-stays-shut', change: 'use-fairing' }
        : null;
  }
}

const fitsBooster = ({ booster, stages }: RocketPlan): boolean =>
  booster === null &&
  Object.values(BOOSTERS).some(
    ({ fits, length }) =>
      stages[0] !== undefined &&
      fits.includes(stages[0].width) &&
      length <= stages[0].tank + (ENGINES[stages[0].engine]?.length ?? 0) + 1,
  );

/** What helps against a fault that has shown itself. Nobody hears of a test that was done already. */
function cureOf(plan: RocketPlan, kind: FailureKind, stage: number, fired: number): string {
  const change = FIXES[kind];
  // Only the engines of the first stage can be fired on the stand.
  if (change !== 'fire-on-the-stand' || (fired === 0 && stage === 0)) return change;
  const { engine = '', count = 1, width } = plan.stages[stage] ?? {};
  // One of several may stop. An only one may not.
  if (kind !== 'explosion' && count === 1 && width && engineRoom(engine, width) > 1)
    return 'spare-engine';
  return stage === 0 && fired === 1 ? 'fire-twice' : 'learn-by-flying';
}

/** What would have found or avoided each failure. */
const FIXES = {
  explosion: 'fire-on-the-stand',
  'engine-stop': 'fire-on-the-stand',
  'weak-engine': 'fire-on-the-stand',
  'booster-explosion': 'shake-it',
  leak: 'shake-it',
  'loose-fin': 'shake-it',
  drift: 'shake-it',
  'stuck-joint': 'test-in-vacuum',
  'stuck-fairing': 'test-in-vacuum',
} as const;
