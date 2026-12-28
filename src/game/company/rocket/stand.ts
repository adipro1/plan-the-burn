import { ENGINES, ROCKET_FAULTS, STAND } from '../../../data/company/rockets.ts';
import type { TestStrength } from '../state.ts';
import type { RocketPlan } from './design.ts';
import type { Dice, EngineLessons, RocketFault } from './faults.ts';

/**
 * The test stand beside the pad. An engine is bolted down and fired, and a weak one blows up on
 * the ground, where it costs an engine and not a rocket. Every firing also teaches how to build
 * that type better.
 */
export interface StandOffer {
  /** M, and days, if nothing goes wrong. */
  readonly price: number;
  readonly days: number;
  /** M on top if an engine is destroyed. */
  readonly risk: number;
}

/** One engine of a stage, or all of them together with the tank above. */
export interface Firing {
  readonly stage: number;
  /** Missing: the whole stage. */
  readonly unit?: number;
  readonly how: TestStrength;
}

const cents = (amount: number) => Math.round(amount * 100) / 100;

export function standOffer(plan: RocketPlan, { stage, unit }: Firing): StandOffer | null {
  const one = plan.stages[stage];
  const engine = one && ENGINES[one.engine];
  if (!one || !engine || (unit !== undefined && unit >= one.count)) return null;
  const engines = unit === undefined ? one.count : 1;
  return {
    price: cents(STAND.price + STAND.share * engines * engine.price),
    // The whole stage has to be brought there and filled.
    days: unit === undefined ? STAND.days * 2 : STAND.days,
    risk: cents(engine.price + STAND.mend.price),
  };
}

export interface StandResult {
  /** `clean` proves little, `found` was switched off in time, `exploded` was not. */
  readonly end: 'clean' | 'found' | 'exploded';
  /** Seconds after ignition when it was over, for the picture. */
  readonly at: number;
  readonly found: readonly RocketFault[];
  /** An engine that was fine did not stand the hard test. */
  readonly broke: boolean;
  readonly price: number;
  readonly days: number;
}

/** Seconds of a firing. */
const FIRING = 30;
/** An engine that wants to explode does it on the stand too, unless somebody is quicker. */
const TOO_LATE = 0.6;

/**
 * Fires an engine or a stage. The found faults are repaired afterwards: the returned list of
 * faults takes the place of the old one.
 */
export function fire(
  plan: RocketPlan,
  faults: readonly RocketFault[],
  firing: Firing,
  dice: Dice,
): { readonly result: StandResult; readonly faults: RocketFault[] } | null {
  const offer = standOffer(plan, firing);
  if (!offer) return null;
  const { stage, unit, how } = firing;
  const found: RocketFault[] = [];
  let exploded = false;
  const after = faults.map((fault): RocketFault => {
    const info = ROCKET_FAULTS[fault.kind];
    const here =
      fault.stage === stage &&
      info?.test === 'firing' &&
      (unit === undefined || (info.in === 'engine' && fault.unit === unit));
    if (!here || fault.found || dice() >= STAND.finds[how]) return fault;
    if (info.effect === 'explosion' && dice() < TOO_LATE) exploded = true;
    const known = { ...fault, found: true };
    found.push(known);
    return known;
  });
  const broke = how === 'hard' && !exploded && dice() < STAND.breaks;
  const end = exploded || broke ? 'exploded' : found.length > 0 ? 'found' : 'clean';
  const bang = end === 'exploded';
  return {
    result: {
      end,
      at: end === 'clean' ? FIRING : 2 + dice() * (FIRING - 4),
      found,
      broke,
      price: cents(offer.price + (bang ? offer.risk : 0)),
      days: offer.days + (bang ? STAND.mend.days : 0),
    },
    faults: after,
  };
}

/** What the engineers know after a firing. */
export const learnFrom = (
  known: EngineLessons | undefined,
  { end }: Pick<StandResult, 'end'>,
): EngineLessons => ({
  fired: (known?.fired ?? 0) + 1,
  exploded: (known?.exploded ?? 0) + (end === 'exploded' ? 1 : 0),
  flown: known?.flown ?? 0,
});
