import { COMEBACK_KITS, COMEBACK_NEEDS } from '../../../data/company/comeback.ts';
import {
  BOOSTERS,
  BOOSTER_COUNTS,
  ENGINES,
  FILL,
  FINS,
  HOME_LATITUDE,
  NOSES,
  PADS,
  PRESSED_TANK,
  ROCKET_GOALS,
  STRENGTH,
  STRONGEST_PUSH,
  WIDTHS,
  densityOf,
} from '../../../data/company/rockets.ts';
import type { RocketGoalKey, Width } from '../../../data/company/rockets.ts';
import type { ReturnPlace } from '../../../sim/boosterReturn.ts';
import type { RocketBody, RocketGoal, RocketStage } from '../../../sim/rocketAscent.ts';
import { LEAST_LIFT } from '../../../sim/rocketAscent.ts';
import { massOfRocket, stageSpeeds } from '../../../sim/rocketEquation.ts';
import type { StageSpeed } from '../../../sim/rocketEquation.ts';

/** What the player puts together in the rocket workshop. Plain data, so that it can be saved. */
export interface StagePlan {
  readonly engine: string;
  readonly count: number;
  readonly width: Width;
  /** m of tank. One of the lengths that this width is sold in. */
  readonly tank: number;
}
export interface RocketPlan {
  /** From the ground up. */
  readonly stages: readonly StagePlan[];
  readonly booster: { readonly kind: string; readonly count: 2 | 4 } | null;
  readonly fins: boolean;
  readonly nose: string;
  /** Its first stage comes back. Missing means that it is thrown away. */
  readonly back?: WayBack;
}
/** What the first stage keeps for the way back, and where it could go then. The first one is the plan. */
export interface WayBack {
  /** kg of propellant. */
  readonly kept: number;
  /** Empty when this rocket cannot do it. */
  readonly places: readonly ReturnPlace[];
}

/** Legs, fins that steer and small jets for the first stage, kg and M. */
export function kitOf({ stages }: RocketPlan) {
  const kit = COMEBACK_KITS[stages[0]?.width ?? 'slim'];
  return {
    ...kit,
    mass: kit.legs.mass + kit.steering.mass,
    price: cents(kit.legs.price + kit.steering.price),
  };
}
/** The same rocket, whose first stage is thrown away. */
export function thrownAway(plan: RocketPlan): RocketPlan {
  const { back: _, ...rest } = plan;
  return rest;
}

export const MOST_STAGES = 3;
export const MOST_ENGINES = 9;
/** Any slower, and it burns too much just to stay up. */
export const GOOD_LIFT = 1.2;
/** Share of its own width by which a nozzle may be too wide for the hull above it. */
const SQUEEZE = 1.02;

/** Width of a circle that holds so many circles of width 1 side by side. */
const PACKED = [0, 1, 2, 2.155, 2.414, 2.701, 3, 3, 3.305, 3.613] as const;

/** How many engines of a kind fit under a stage. */
export function engineRoom(engine: string, width: Width): number {
  const nozzle = ENGINES[engine]?.nozzle;
  if (nozzle === undefined) return 0;
  let fit = 0;
  for (let n = 1; n <= MOST_ENGINES; n++)
    if ((PACKED[n] ?? Infinity) * nozzle <= WIDTHS[width].across * SQUEEZE) fit = n;
  return fit;
}

/** kg of propellant that reaches the engines, and kg of the empty stage without engines. */
export function tankOf({ engine, width, tank }: StagePlan) {
  const info = ENGINES[engine];
  const { across, wall, base } = WIDTHS[width];
  const volume = (Math.PI / 4) * across ** 2 * tank;
  const filled = volume * FILL.filled * densityOf(info?.fuel ?? 'kerosene');
  // The side, and three round floors: one at each end and one between the two liquids.
  const skin = Math.PI * across * tank + 3 * (Math.PI / 4) * across ** 2;
  const walls = skin * wall * (info?.pressureFed ? PRESSED_TANK : 1);
  return {
    volume,
    propellant: filled * (1 - FILL.unusable),
    mass: base + walls + filled * FILL.unusable,
  };
}

const widest = (plan: RocketPlan): number =>
  Math.max(...plan.stages.map(({ width }) => WIDTHS[width].across), NOSES[plan.nose]?.across ?? 0);

/** The rocket as the flight calculation knows it. */
export function bodyOf(plan: RocketPlan, payload: number): RocketBody {
  const nose = NOSES[plan.nose];
  const top = plan.stages.length - 1;
  const bottom = plan.stages[0];
  const fins = plan.fins && bottom ? FINS[bottom.width] : null;
  const stages = plan.stages.map((one, at): RocketStage => {
    const engine = ENGINES[one.engine];
    if (!engine) throw new Error(`There is no engine ${one.engine}.`);
    const { mass, propellant: filled } = tankOf(one);
    // Whatever it keeps for the way back is only weight on the way up.
    const kept = at === 0 && plan.back ? Math.min(plan.back.kept, filled - 1) : 0;
    const propellant = filled - kept;
    const joint = at < top ? WIDTHS[one.width].joint : null;
    return {
      dryMass:
        mass +
        kept +
        (at === 0 && plan.back ? kitOf(plan).mass : 0) +
        one.count * engine.mass +
        (joint?.mass ?? 0) +
        (at === 0 ? (fins?.mass ?? 0) : 0) +
        // A nose that does not open stays where it is.
        (at === top && nose && !nose.opens ? nose.mass : 0),
      propellant,
      engines: one.count,
      thrust: engine.thrust,
      seaThrust: engine.seaThrust,
      isp: engine.isp,
      leastThrottle: engine.leastThrottle,
      restarts: engine.restarts,
      steers: engine.steers,
      length: one.tank + engine.length + (joint?.length ?? 0),
      middle: engine.length + one.tank / 2,
    };
  });
  const strap = plan.booster && BOOSTERS[plan.booster.kind];
  const length = stages.reduce((sum, one) => sum + one.length, nose?.length ?? 0);
  const width = widest(plan);
  return {
    stages,
    boosters:
      plan.booster && strap
        ? {
            count: plan.booster.count,
            dryMass: strap.mass,
            propellant: strap.propellant,
            thrust: strap.thrust,
            seaThrust: strap.seaThrust,
            isp: strap.isp,
          }
        : null,
    payload,
    fairing: nose?.opens ? nose.mass : 0,
    length,
    width,
    finArea: fins?.area ?? 0,
    strongestAir: Math.max(
      STRENGTH.least,
      STRENGTH.best - STRENGTH.each * Math.max(0, length / width - STRENGTH.stout),
    ),
    strongestPush: STRONGEST_PUSH,
  };
}

export const goalOf = (key: RocketGoalKey): RocketGoal => ({
  ...ROCKET_GOALS[key],
  latitude: HOME_LATITUDE,
});

const cents = (amount: number) => Math.round(amount * 100) / 100;

/** M for everything it is made of, by what it is spent on. */
export function priceOfRocket(plan: RocketPlan) {
  let engines = 0;
  let stages = 0;
  plan.stages.forEach((one, at) => {
    const width = WIDTHS[one.width];
    engines += one.count * (ENGINES[one.engine]?.price ?? 0);
    stages += width.basePrice + tankOf(one).volume * width.tankPrice;
    if (at < plan.stages.length - 1) stages += width.joint.price;
  });
  const bottom = plan.stages[0];
  const rest =
    (NOSES[plan.nose]?.price ?? 0) +
    (plan.fins && bottom ? FINS[bottom.width].price : 0) +
    (plan.back ? kitOf(plan).price : 0) +
    (plan.booster ? plan.booster.count * (BOOSTERS[plan.booster.kind]?.price ?? 0) : 0);
  const all = { engines: cents(engines), stages: cents(stages), rest: cents(rest) };
  return { ...all, total: cents(all.engines + all.stages + all.rest) };
}

export interface RocketNumbers {
  /** kg on the pad with full tanks, and with nothing in them. */
  readonly mass: number;
  readonly dryMass: number;
  /** m */
  readonly height: number;
  /** Thrust against weight at the moment of lift-off. */
  readonly lift: number;
  readonly stages: readonly StageSpeed[];
  /** m/s of all stages together, in empty space. */
  readonly deltaV: number;
  /** M */
  readonly price: number;
}

export function measureRocket(plan: RocketPlan, payload: number): RocketNumbers {
  const body = bodyOf(plan, payload);
  const stages = stageSpeeds(body);
  return {
    mass: massOfRocket(body),
    dryMass:
      body.stages.reduce((sum, one) => sum + one.dryMass, body.fairing) +
      (body.boosters ? body.boosters.count * body.boosters.dryMass : 0),
    height: body.length,
    lift: stages[0]?.lift ?? 0,
    stages,
    deltaV: stages.reduce((sum, one) => sum + one.deltaV, 0),
    price: priceOfRocket(plan).total,
  };
}

/** What the agency can do today. Whoever calls it reads this from the company. */
export interface RocketMeans {
  readonly knows: (technology: string) => boolean;
  /** 0 without a launch pad. */
  readonly pad: 0 | 1 | 2 | 3;
  /** kg that the assembly hall can lift, for the empty rocket. */
  readonly hall: number;
}

/** The key of what is wrong, the change that helps, and the stage that it is about. */
export interface RocketProblem {
  readonly problem: string;
  readonly change: string;
  readonly stage?: number;
}

/**
 * Everything that makes a plan impossible, the one to solve first in front. Whether a possible
 * rocket is also a good one is not said here: that is what the flight shows.
 */
export function checkRocket(
  plan: RocketPlan,
  payload: number,
  goal: RocketGoalKey,
  means: RocketMeans,
  /** A crew capsule sits on the rocket itself, so nothing has to fit under the nose. */
  capsule = false,
): RocketProblem[] {
  const found: RocketProblem[] = [];
  const add = (problem: string, change: string, stage?: number) =>
    found.push({ problem, change, ...(stage !== undefined && { stage }) });
  const { stages, booster } = plan;
  const nose = NOSES[plan.nose];
  if (stages.length === 0) return [{ problem: 'no-stage', change: 'add-stage' }];
  if (stages.length > MOST_STAGES) add('too-many-stages', 'remove-stage', stages.length - 1);
  if (!nose) return [{ problem: 'no-nose', change: 'choose-nose' }];

  for (const [at, one] of stages.entries()) {
    const engine = ENGINES[one.engine];
    if (!engine) return [{ problem: 'no-engine', change: 'choose-engine', stage: at }];
    if (!WIDTHS[one.width]?.lengths.includes(one.tank))
      return [{ problem: 'no-tank', change: 'choose-tank', stage: at }];
    if (!Number.isInteger(one.count) || one.count < 1) add('no-engine', 'choose-engine', at);
    else if (one.count > engineRoom(one.engine, one.width))
      add('engines-do-not-fit', one.count > 1 ? 'fewer-engines' : 'wider-stage', at);
    if (at === 0 && engine.made === 'space') add('needs-ground-engine', 'use-ground-engine', at);
    const below = stages[at - 1];
    if (below && WIDTHS[one.width].across > WIDTHS[below.width].across)
      add('wider-above', 'wider-stage-below', at);
    const burn = (tankOf(one).propellant * engine.isp * 9.80665) / (one.count * engine.thrust);
    if (burn > engine.longestBurn)
      add(
        'burns-too-long',
        one.count < engineRoom(one.engine, one.width) ? 'more-engines' : 'shorter-tank',
        at,
      );
    if (ROCKET_GOALS[goal].kind === 'orbit' && !engine.steers)
      add('cannot-steer', 'use-steering-engine', at);
  }
  const top = stages.at(-1);
  const bottom = stages[0];
  if (top && !nose.fits.includes(top.width)) add('nose-does-not-fit', 'choose-nose');
  if (ROCKET_GOALS[goal].kind === 'orbit' && !nose.opens) add('nose-stays-shut', 'use-fairing');
  if (!capsule && payload > nose.holds) add('payload-does-not-fit', 'larger-nose');
  if (booster) {
    const info = BOOSTERS[booster.kind];
    if (!info || !BOOSTER_COUNTS.includes(booster.count)) add('no-booster', 'choose-booster');
    else if (bottom && !info.fits.includes(bottom.width))
      add('boosters-do-not-fit', 'other-boosters');
    else if (bottom && info.length > bottom.tank + (ENGINES[bottom.engine]?.length ?? 0) + 1)
      add('boosters-too-long', 'longer-tank', 0);
  }
  // Somebody has to fly on while it turns round, and boosters would be in the way of its legs.
  if (plan.back && (plan.back.places.length === 0 || stages.length < 2 || booster))
    add('cannot-come-back', 'throw-it-away', 0);
  if (found.length > 0) return found;

  const unknown = needsOfRocket(plan).filter((one) => !means.knows(one));
  if (unknown[0] !== undefined) add('not-researched', `research-${unknown[0]}`);
  const { mass, dryMass, lift } = measureRocket(plan, payload);
  if (lift < LEAST_LIFT) add('too-weak', 'more-engines-or-less-tank', 0);
  if (dryMass > means.hall) add('hall-too-small', 'upgrade-hall');
  if (means.pad === 0) add('no-pad', 'build-pad');
  else if (mass > PADS[means.pad].holds)
    add('pad-too-small', means.pad < 3 ? 'upgrade-pad' : 'less-weight');
  return found;
}

/** All technologies behind the parts of a plan. */
export function needsOfRocket(plan: RocketPlan): string[] {
  const all = [
    ...plan.stages.flatMap(({ engine, width }) => [ENGINES[engine]?.needs, WIDTHS[width].needs]),
    plan.stages.length > 1 ? 'rocket-stages' : null,
    plan.booster ? BOOSTERS[plan.booster.kind]?.needs : null,
    NOSES[plan.nose]?.needs,
    plan.back ? COMEBACK_NEEDS : null,
  ];
  return [...new Set(all.filter((one) => typeof one === 'string'))];
}
