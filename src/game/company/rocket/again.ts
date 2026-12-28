import { ENGINES } from '../../../data/company/rockets.ts';
import { COMEBACK_NEEDS, LANDING_PLACES } from '../../../data/company/comeback.ts';
import type { ReturnPlace } from '../../../sim/boosterReturn.ts';
import { keepFor } from '../../../sim/boosterReturn.ts';
import type { RocketFlight, RocketGoal } from '../../../sim/rocketAscent.ts';
import { book, newId, roll, schedule, tell } from '../engine.ts';
import type { Change, Handlers } from '../engine.ts';
import { checkMoney } from '../money.ts';
import { knows } from '../research.ts';
import type { Company } from '../state.ts';
import {
  type ComebackChoice,
  type ComebackEnd,
  type ComebackPlan,
  NO_TRIES,
  type UsedStage,
  comebackChoices,
  comesBack,
  endComeback,
  learnFrom,
  overhauled,
  planComeback,
  priceOfFirst,
  readyAgain,
  riskOfUse,
  stageAfter,
  stageThatReturns,
  startOfReturn,
  tooOld,
} from './comeback.ts';
import { type RocketPlan, priceOfRocket, tankOf } from './design.ts';
import type { RocketRisk } from './faults.ts';
import { chapterOf, hangarOf } from './hangar.ts';
import type { ComingBack, HallStage, RocketReport } from './hangar.ts';

/**
 * First stages that come back, as a part of the agency: the places where they land, what a landing
 * leaves in the hall, and what it costs to fly it again. comeback.ts knows the flight itself.
 */

/** Days from the order of a rocket to its launch, at the very least. */
const SOON = 20;
/** More of them only stand in the way. The oldest one goes into the garden. */
const MOST_STAGES_KEPT = 4;

/** Whether the lab has done its part, so that a rocket can have legs. */
export const canComeBack = (company: Company): boolean =>
  chapterOf(company) > 2 && knows(company, COMEBACK_NEEDS);

/** Orders a place where first stages land. */
export function buyPlace(place: ReturnPlace): Change {
  return (company) => {
    if (!canComeBack(company)) return 'chapter-not-open';
    if (hangarOf(company).places?.[place] !== undefined) return 'place-there';
    const { price, days } = LANDING_PLACES[place];
    if (company.money < price) return 'not-enough-money';
    book(company, 'building', -price);
    close(company, place, days);
    return null;
  };
}

/** Until the builders are done, nothing lands there. */
function close(company: Company, place: ReturnPlace, days: number): void {
  const hangar = hangarOf(company);
  const ready = company.day + days;
  company.hangar = { ...hangar, places: { ...hangar.places, [place]: ready } };
  schedule(company, ready, 'rocket-place', place === 'field' ? 0 : 1);
}
export const placeHandlers: Handlers = {
  'rocket-place'(company, about) {
    const place = about === 0 ? 'field' : 'ship';
    if (hangarOf(company).places?.[place] === company.day)
      tell(company, 'landing-place', { place }, true);
  },
};

const PLACES: readonly ReturnPlace[] = ['field', 'ship'];
/** The places that can be used so many days from now. */
export const placesIn = (company: Company, days = SOON): ReturnPlace[] =>
  PLACES.filter((place) => (hangarOf(company).places?.[place] ?? Infinity) <= company.day + days);

/** The same rocket, made ready for coming back from this flight to the places that there are. */
export const fitted = (
  company: Company,
  plan: RocketPlan,
  { payload, goal }: { readonly payload: number; readonly goal: Parameters<typeof comesBack>[2] },
): RocketPlan => comesBack(plan, payload, goal, placesIn(company));

/** A new first stage, one that has flown checked quickly, or the same one taken apart. */
export type StageUse = 'new' | 'check' | 'overhaul';

/** The stages in the hall that this rocket could use, the freshest first. */
export const stagesFor = (company: Company, plan: RocketPlan): HallStage[] =>
  plan.back
    ? (hangarOf(company).stages ?? [])
        .filter((one) => JSON.stringify(one.stage) === JSON.stringify(plan.stages[0]))
        .toSorted((a, b) => a.since - b.since || a.flights - b.flights)
    : [];

/** The stage that this rocket gets, as it is after its check, or null for a new one. */
export function stageFor(company: Company, plan: RocketPlan, use: StageUse): HallStage | null {
  const [one] = use === 'new' ? [] : stagesFor(company, plan);
  if (!one) return null;
  return use === 'overhaul' ? { ...overhauled(one), id: one.id, stage: one.stage } : one;
}

/** M for the whole rocket with a first stage from the hall. */
export function priceAgain(plan: RocketPlan, stage: HallStage, use: StageUse): number {
  const { price } = readyAgain(plan, stage, use === 'overhaul');
  return Math.round((priceOfRocket(plan).total - priceOfFirst(plan) + price) * 100) / 100;
}

/** Days until the stage from the hall can fly again. */
export const daysAgain = (plan: RocketPlan, stage: HallStage, use: StageUse): number =>
  readyAgain(plan, stage, use === 'overhaul').days;

/** Whoever has flown before has more hidden faults, but only below. */
export const riskOf = (risks: RocketRisk[], used: UsedStage | null): RocketRisk[] => {
  const more = used ? riskOfUse(used) : 1;
  return more === 1
    ? risks
    : risks.map((one) =>
        one.stage === 0 ? { ...one, likely: Math.min(0.95, one.likely * more) } : one,
      );
};

/** All dice for the way back, or null when the first stage did not get far enough to come back. */
export function comingBack(
  company: Company,
  plan: RocketPlan,
  flight: RocketFlight,
  goal: RocketGoal,
  used: UsedStage | undefined,
): ComingBack | null {
  const start = startOfReturn(flight, goal);
  const first = plan.stages[0];
  if (!start || !plan.back || !first || !ENGINES[first.engine]) return null;
  // Something may have broken on the way up, so it is not always as far as it was planned.
  const kept = Math.min(plan.back.kept, tankOf(first).propellant * 0.9);
  const stage = stageThatReturns(plan, kept);
  const open = placesIn(company, 0);
  const places = plan.back.places.filter(
    (place) => open.includes(place) && (keepFor(stage, start, place) ?? Infinity) <= kept * 1.04,
  );
  if (places.length === 0) return null;
  const worth = Math.round((priceOfFirst(plan) / (used ? 1 + used.flights * 0.15 : 1)) * 10) / 10;
  const { lessons = NO_TRIES } = hangarOf(company);
  return {
    kind: 'comeback',
    plan: planComeback(() => roll(company), { stage, start, places, worth }, lessons),
    choice: {},
    end: null,
  };
}

/** The way back after one more answer, or null if nobody has asked for that. */
export function answeredBack(back: ComingBack, said: ComebackChoice): ComingBack | null {
  const question = comebackChoices(back.plan, back.choice);
  let choice = back.choice;
  if (question?.ask === 'place') {
    const { place } = said;
    if (!place || !question.options.some(({ key }) => key === place)) return null;
    choice = { ...choice, place };
  } else if (question) {
    if (said.end !== 'land' && said.end !== 'aside') return null;
    choice = { ...choice, end: said.end };
  }
  const over = comebackChoices(back.plan, choice) === null;
  return { ...back, choice, end: over ? endComeback(back.plan, choice) : null };
}

/** What a landing leaves behind: a black stage in the hall, a hole in the deck, and something learned. */
export function endOfBack(
  company: Company,
  { plan, used }: RocketReport,
  back: ComebackPlan,
  end: ComebackEnd,
): void {
  const hangar = hangarOf(company);
  const { place, repair } = end;
  const [stage] = plan.stages;
  const after = stageAfter(used ?? null, end);
  const stages = [...(hangar.stages ?? [])];
  if (after && stage && !tooOld(after)) stages.push({ ...after, id: newId(company), stage });
  company.hangar = {
    ...hangar,
    lessons: learnFrom(hangar.lessons ?? NO_TRIES, back, end),
    stages: stages.slice(-MOST_STAGES_KEPT),
  };
  book(company, 'rockets', -LANDING_PLACES[place].use - repair.price);
  if (repair.days > 0) close(company, place, repair.days);
  checkMoney(company);
}
