import { BOOSTERS, ENGINES, NOSES, ROCKET_GOALS, WIDTHS } from '../../../data/company/rockets.ts';
import type { RocketGoalKey, Width } from '../../../data/company/rockets.ts';
import { stageSpeeds } from '../../../sim/rocketEquation.ts';
import { GOOD_LIFT, MOST_STAGES, bodyOf, engineRoom } from './design.ts';
import type { RocketPlan, StagePlan } from './design.ts';

/**
 * Every hand on a rocket in the workshop: another engine, a longer tank, one more stage, boosters.
 * Each one gives back a whole rocket, and what must follow from the change follows by itself: a
 * wider stage gets a nose of its size, and a new engine comes as often as the old one had strength.
 */
type Knows = (technology: string) => boolean;

const open = (knows: Knows, info: { readonly needs: string | null } | undefined): boolean =>
  info !== undefined && (info.needs === null || knows(info.needs));

export const withStage = (
  plan: RocketPlan,
  at: number,
  change: Partial<StagePlan>,
): RocketPlan => ({
  ...plan,
  stages: plan.stages.map((one, i) => (i === at ? { ...one, ...change } : one)),
});

export const withCount = (plan: RocketPlan, count: number, at = 0): RocketPlan =>
  withStage(plan, at, { count });
export const withTank = (plan: RocketPlan, tank: number, at = 0): RocketPlan =>
  withStage(plan, at, { tank });

const thrustOf = (engine: string, ground: boolean): number =>
  (ground ? ENGINES[engine]?.seaThrust : ENGINES[engine]?.thrust) ?? 1;

/** Another engine, as often as it takes for about the same strength, or as often as it fits. */
export function withEngine(plan: RocketPlan, engine: string, at = 0): RocketPlan {
  const one = plan.stages[at];
  if (!one) return plan;
  const ground = at === 0;
  const same = (one.count * thrustOf(one.engine, ground)) / thrustOf(engine, ground);
  const room = Math.max(1, engineRoom(engine, one.width));
  return withStage(plan, at, { engine, count: Math.min(room, Math.max(1, Math.round(same))) });
}

/** Another width with a tank for about the same amount, and with engines that still fit. */
export function withWidth(plan: RocketPlan, width: Width, at: number): RocketPlan {
  const one = plan.stages[at];
  if (!one || one.width === width) return plan;
  const { across, lengths } = WIDTHS[width];
  const wish = (one.tank * WIDTHS[one.width].across ** 2) / across ** 2;
  // One step of length counts the same everywhere, so half as long is as far off as twice as long.
  const far = (tank: number) => Math.abs(Math.log(tank / wish));
  const tank = lengths.reduce((best, now) => (far(now) < far(best) ? now : best));
  const count = Math.min(one.count, Math.max(1, engineRoom(one.engine, width)));
  return withStage(plan, at, { width, tank, count });
}

/** Engines that make sense under a stage of this width: the present one, and all others that fit. */
export const enginesFor = (at: number, width: Width, now: string, knows: Knows): string[] =>
  Object.keys(ENGINES).filter(
    (key) =>
      key === now ||
      (ENGINES[key]?.made === (at === 0 ? 'ground' : 'space') &&
        open(knows, ENGINES[key]) &&
        engineRoom(key, width) > 0),
  );

export const widthsFor = (knows: Knows): Width[] =>
  (Object.keys(WIDTHS) as Width[]).filter((width) => open(knows, WIDTHS[width]));
const acrossOf = (one: StagePlan | undefined, none: number): number =>
  one ? WIDTHS[one.width].across : none;
/** A rocket never gets wider on its way up. */
export function widthFits({ stages }: RocketPlan, at: number, width: Width): boolean {
  const { across } = WIDTHS[width];
  return across <= acrossOf(stages[at - 1], Infinity) && across >= acrossOf(stages[at + 1], 0);
}

/** Noses that fit on the last stage. A flight to orbit needs one that opens. */
export const nosesFor = (plan: RocketPlan, goal: RocketGoalKey, knows: Knows): string[] => {
  const top = plan.stages.at(-1);
  const orbit = ROCKET_GOALS[goal].kind === 'orbit';
  return Object.keys(NOSES).filter((key) => {
    const info = NOSES[key];
    return (
      top && info && open(knows, info) && info.fits.includes(top.width) && info.opens === orbit
    );
  });
};

/** The kind of booster that belongs to this rocket, or null if there is none. */
export function boosterFor({ stages }: RocketPlan, knows: Knows): string | null {
  const [bottom] = stages;
  if (!bottom) return null;
  const long = bottom.tank + (ENGINES[bottom.engine]?.length ?? 0) + 1;
  const fits = Object.keys(BOOSTERS).filter((key) => {
    const info = BOOSTERS[key];
    return info && open(knows, info) && info.fits.includes(bottom.width) && info.length <= long;
  });
  // The large one is for the wide rocket, where the small one does not fit.
  return fits[0] ?? null;
}
export function withBoosters(plan: RocketPlan, count: 0 | 2 | 4, knows: Knows): RocketPlan {
  const kind = count === 0 ? null : boosterFor(plan, knows);
  return { ...plan, booster: kind === null || count === 0 ? null : { kind, count } };
}

/**
 * What follows by itself from another change: the smallest nose that fits, and boosters of the
 * right size. Whatever still fits stays, because it is the choice of the player.
 */
export function tidy(
  plan: RocketPlan,
  goal: RocketGoalKey,
  payload: number,
  knows: Knows,
): RocketPlan {
  const noses = nosesFor(plan, goal, knows);
  const holds = (key: string) => (NOSES[key]?.holds ?? 0) >= payload;
  const nose =
    noses.includes(plan.nose) && holds(plan.nose)
      ? plan.nose
      : (noses.find(holds) ?? noses.at(-1) ?? plan.nose);
  let { booster } = plan;
  if (booster) {
    const info = BOOSTERS[booster.kind];
    const [bottom] = plan.stages;
    if (!info || !bottom || !info.fits.includes(bottom.width)) {
      const kind = boosterFor(plan, knows);
      booster = kind === null ? null : { ...booster, kind };
    }
  }
  return nose === plan.nose && booster === plan.booster ? plan : { ...plan, nose, booster };
}

/** m/s of the whole rocket in empty space, or less than nothing if a stage is too weak for it. */
function worth(plan: RocketPlan, at: number, payload: number): number {
  const speeds = stageSpeeds(bodyOf(plan, payload));
  const { lift = 0, burn = 0 } = speeds[at] ?? {};
  const engine = ENGINES[plan.stages[at]?.engine ?? ''];
  if (!engine || burn > engine.longestBurn) return -Infinity;
  // The first stage has to leave the ground with all that stands on it.
  const ground = speeds[0]?.lift ?? 0;
  const weak = Math.max(0, GOOD_LIFT + 0.05 - ground) + (at > 0 ? Math.max(0, 0.7 - lift) : 0);
  return speeds.reduce((sum, { deltaV }) => sum + deltaV, 0) - weak * 9000;
}

const best = (all: readonly RocketPlan[], at: number, payload: number): RocketPlan | null => {
  let found: RocketPlan | null = null;
  let most = -Infinity;
  for (const one of all) {
    const now = worth(one, at, payload);
    if (now > most) [found, most] = [one, now];
  }
  return found;
};

/** Every stage of this width that the agency could build at a place. */
const stagesOf = (at: number, width: Width, knows: Knows): StagePlan[] =>
  enginesFor(at, width, '', knows).flatMap((engine) =>
    WIDTHS[width].lengths.flatMap((tank) =>
      Array.from({ length: engineRoom(engine, width) }, (_, i) => ({
        engine,
        width,
        tank,
        count: i + 1,
      })),
    ),
  );

/** One more stage on top, sized for what is below it. Null if there is no such stage. */
export function withStageOnTop(
  plan: RocketPlan,
  goal: RocketGoalKey,
  payload: number,
  knows: Knows,
): RocketPlan | null {
  const top = plan.stages.at(-1);
  const at = plan.stages.length;
  if (!top || at >= MOST_STAGES) return null;
  const all = widthsFor(knows)
    .filter((width) => WIDTHS[width].across <= WIDTHS[top.width].across)
    .flatMap((width) => stagesOf(at, width, knows))
    .map((stage) => tidy({ ...plan, stages: [...plan.stages, stage] }, goal, payload, knows));
  // The load has to fit under the shell that belongs on it.
  const roomy = all.filter(({ nose }) => (NOSES[nose]?.holds ?? 0) >= payload);
  return best(roomy.length > 0 ? roomy : all, at, payload);
}

/** One more stage under everything. It has to lift all the rest. */
export function withStageBelow(
  plan: RocketPlan,
  goal: RocketGoalKey,
  payload: number,
  knows: Knows,
  /** kg that crane and pad can take. */
  most: { readonly empty: number; readonly full: number },
): RocketPlan | null {
  const [bottom] = plan.stages;
  if (!bottom || plan.stages.length >= MOST_STAGES) return null;
  const all = widthsFor(knows)
    .filter((width) => WIDTHS[width].across >= WIDTHS[bottom.width].across)
    .flatMap((width) => stagesOf(0, width, knows))
    // What stands above gets its engine for empty space only by hand, and fins stay at the foot.
    .map((stage) => tidy({ ...plan, stages: [stage, ...plan.stages] }, goal, payload, knows));
  const light = all.filter((one) => {
    const { stages, boosters, fairing } = bodyOf(one, payload);
    const empty = stages.reduce((sum, { dryMass }) => sum + dryMass, fairing);
    const fuel = stages.reduce((sum, { propellant }) => sum + propellant, 0);
    const straps = boosters ? boosters.count * (boosters.dryMass + boosters.propellant) : 0;
    return empty <= most.empty && empty + fuel + straps + payload <= most.full;
  });
  return best(light.length > 0 ? light : all, 0, payload);
}

export function withoutStage(
  plan: RocketPlan,
  at: number,
  goal: RocketGoalKey,
  payload: number,
  knows: Knows,
): RocketPlan {
  if (plan.stages.length < 2) return plan;
  return tidy({ ...plan, stages: plan.stages.filter((_, i) => i !== at) }, goal, payload, knows);
}
