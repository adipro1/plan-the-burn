import {
  FIRST_ORBIT,
  NOSES,
  ROCKET_GOALS,
  ROCKET_JOBS,
  SHARED_RIDE,
} from '../../../data/company/rockets.ts';
import { SEATS, STRANGERS } from '../../../data/company/seats.ts';
import { mostPayload, planLean } from '../../../sim/rocketSearch.ts';
import { trust } from '../contracts.ts';
import { book, roll, schedule, tell, tenth } from '../engine.ts';
import type { Change } from '../engine.ts';
import type { Company } from '../state.ts';
import { bodyOf, goalOf } from './design.ts';
import { hangarOf } from './hangar.ts';
import type { BuiltRocket, SeatOffer } from './hangar.ts';

/** Strangers who ride along on an own rocket. What they weigh counts in the calculated flight. */

/** The rocket while it can still be opened, or a reason. */
function inHall(company: Company): BuiltRocket | string {
  const { rocket } = hangarOf(company);
  if (!rocket) return 'no-rocket';
  return rocket.stage === 'rolling' || rocket.stage === 'pad' ? 'rocket-is-closed' : rocket;
}

/** Who asks for a seat on the next rocket. Whoever rode along lately has nothing new to send. */
export function askStrangers(
  company: Company,
  count = SEATS.offers + SEATS.late.length,
): SeatOffer[] {
  const { rode = {} } = hangarOf(company);
  let left = Object.keys(STRANGERS).filter(
    (key) => company.day - (rode[key] ?? -Infinity) >= SEATS.rest,
  );
  const offers: SeatOffer[] = [];
  while (offers.length < count && left.length > 0) {
    const key = left[Math.floor(roll(company) * left.length)] as string;
    left = left.filter((one) => one !== key);
    const { mass, pay } = STRANGERS[key] as (typeof STRANGERS)[string];
    // An agency with a bad name gets less for the same seat.
    offers.push({ key, mass, pay: tenth(pay * Math.min(1.1, trust(company))) });
  }
  return offers;
}

/** Word gets around: some ask at once, and others come while the rocket is being built. */
export function sellSeats(company: Company, rocket: BuiltRocket, until: number): void {
  const all = askStrangers(company);
  rocket.offers = all.slice(0, SEATS.offers);
  rocket.late = all.slice(SEATS.offers);
  rocket.late.forEach((_, i) => {
    const days = Math.max(1, Math.floor((until - company.day) * (SEATS.late[i] ?? 1)));
    schedule(company, company.day + days, 'rocket-stranger', rocket.id);
  });
}

/** One more stands in the door of the hall. Whoever comes too late looks after the rocket. */
export function letStrangerIn(company: Company, id: number): void {
  const { rocket } = hangarOf(company);
  const [next, ...late] = rocket?.late ?? [];
  if (rocket?.id !== id || !next || typeof inHall(company) === 'string') return;
  rocket.late = late;
  rocket.offers = [...(rocket.offers ?? []), next];
  tell(company, 'rocket-stranger', { stranger: next.key });
}

/** The rocket that strangers can still get into, or null. */
export function sellingRocket(company: Company): BuiltRocket | null {
  const rocket = inHall(company);
  return typeof rocket !== 'string' && rocket.offers ? rocket : null;
}

/** Who stands in front of the hall while at least one of them could ride along. */
export function knocking(company: Company): readonly SeatOffer[] {
  const offers = sellingRocket(company)?.offers ?? [];
  return offers.some(({ key }) => seatClosed(company, key) === null) ? offers : [];
}

/** kg that the rocket could still carry, as the calculated flight says, and places that are left. */
export function roomFor({ plan, goal, payload, seats = [] }: BuiltRocket): {
  readonly places: number;
  readonly mass: number;
} {
  if (ROCKET_GOALS[goal].kind !== 'orbit') return { places: 0, mass: 0 };
  const most = Math.min(mostPayload(bodyOf(plan, 0), goalOf(goal)), NOSES[plan.nose]?.holds ?? 0);
  return {
    places: SEATS.most - seats.length,
    mass: Math.max(0, Math.floor(most - payload)),
  };
}
/** Whether nobody else fits. */
export function isFull(rocket: BuiltRocket): boolean {
  const { places, mass } = roomFor(rocket);
  return places <= 0 || mass < SEATS.gap;
}

/** Why a stranger cannot ride along now, or null. */
export function seatClosed(company: Company, key: string): string | null {
  const rocket = inHall(company);
  if (typeof rocket === 'string') return rocket;
  const { offers = [], seats = [], plan, goal, payload, firings = [] } = rocket;
  const offer = offers.find((one) => one.key === key);
  if (!offer) return 'seat-gone';
  if (seats.length >= SEATS.most) return 'seats-taken';
  const wants = STRANGERS[key]?.wants;
  if (wants === 'alone' && seats.some((one) => STRANGERS[one.key]?.wants === 'alone'))
    return 'seat-will-not-share';
  if (wants === 'fired' && firings.length === 0) return 'seat-wants-firing';
  const heavier = payload + offer.mass;
  if (heavier > (NOSES[plan.nose]?.holds ?? 0)) return 'seat-too-heavy';
  return planLean(bodyOf(plan, heavier), goalOf(goal)).flight.delivered ? null : 'seat-too-heavy';
}

/**
 * A stranger gets a seat and pays at once. `called` is the new name of the rocket for the one who
 * asks for that.
 */
export function takeSeat(key: string, called?: string): Change {
  return (company) => {
    const why = seatClosed(company, key);
    const rocket = inHall(company);
    if (why !== null || typeof rocket === 'string') return why ?? 'no-rocket';
    const { offers = [] } = rocket;
    const offer = offers.find((one) => one.key === key);
    if (!offer) return 'seat-gone';
    rocket.offers = offers.filter((one) => one !== offer);
    rocket.seats = [...(rocket.seats ?? []), offer];
    rocket.payload += offer.mass;
    if (STRANGERS[key]?.wants === 'name' && called) {
      rocket.before = rocket.name;
      rocket.name = called;
    }
    book(company, 'contract', offer.pay);
    return null;
  };
}

/** The stranger gets off again and gets the money back, as long as the rocket is in the hall. */
export function giveSeatBack(key: string): Change {
  return (company) => {
    const rocket = inHall(company);
    if (typeof rocket === 'string') return rocket;
    const seat = rocket.seats?.find((one) => one.key === key);
    if (!seat) return 'seat-gone';
    if (company.money < seat.pay) return 'not-enough-money';
    rocket.seats = rocket.seats?.filter((one) => one !== seat) ?? [];
    rocket.offers = [...(rocket.offers ?? []), seat];
    rocket.payload -= seat.mass;
    if (STRANGERS[key]?.wants === 'name' && rocket.before !== undefined) {
      rocket.name = rocket.before;
      delete rocket.before;
    }
    book(company, 'contract', -seat.pay);
    return null;
  };
}

/**
 * The own satellite leaves the rocket that was built for it. The rocket stays and flies for
 * somebody else: strangers, or the first beacon in orbit.
 */
export function unload(company: Company, craft: number): void {
  const { rocket, orbits } = hangarOf(company);
  if (rocket?.craft !== craft) return;
  const job = orbits > 0 ? SHARED_RIDE : FIRST_ORBIT;
  const { goal, payload } = ROCKET_JOBS[job] as (typeof ROCKET_JOBS)[string];
  delete rocket.craft;
  const seats = rocket.seats?.reduce((sum, { mass }) => sum + mass, 0) ?? 0;
  Object.assign(rocket, { job, goal, payload: payload + seats });
}
