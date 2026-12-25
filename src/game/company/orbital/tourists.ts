import { type GuestKey, GUEST_INFOS, VISIT } from '../../../data/company/orbital.ts';
import {
  type Astronaut,
  areEnemies,
  areFriends,
  cameBack,
  changeBond,
  cheer,
  corpsOf,
  infoOf,
  isReady,
  share,
} from '../astronauts/crew.ts';
import { book, roll, schedule, tell, tenth } from '../engine.ts';
import type { Change, Handlers, Refusal } from '../engine.ts';
import { addFame } from '../fame.ts';
import type { Company } from '../state.ts';
import type { VisitEnd } from './state.ts';
import { bedsOf, isUp, lettersOf, orbitalOf } from './station.ts';

/** A week above for somebody who can pay for it, from the letter to the review. */

const personOf = (company: Company, person: string): Astronaut | undefined =>
  corpsOf(company).crew.find((one) => one.person === person);

/** How somebody gets on with a guest: -1 hard to bear, 0 it works, 1 made for each other. */
export function fits(guest: GuestKey, person: string): -1 | 0 | 1 {
  const { easy, hard } = GUEST_INFOS[guest];
  const { strengths, flaw } = infoOf(person);
  const good = strengths.some((one) => easy.includes(one));
  const bad = hard.includes(flaw);
  return good === bad ? 0 : good ? 1 : -1;
}

/** 0 to 1: how calm it is going to be with these two beside the guest. */
export function peace(company: Company, guest: GuestKey, crew: readonly string[]): number {
  const corps = corpsOf(company);
  const [a, b] = crew;
  const people = crew.reduce((all, one) => all + fits(guest, one) * 0.17, 0);
  const nerves =
    crew.reduce((all, one) => all + (personOf(company, one)?.skills.nerve ?? 0), 0) * 0.012;
  const pair =
    a !== undefined && b !== undefined
      ? areFriends(corps, a, b)
        ? 0.1
        : areEnemies(corps, a, b)
          ? -0.2
          : 0
      : 0;
  return share(0.36 + people + nerves + pair + GUEST_INFOS[guest].nerve * 0.015);
}

/** Why this trip cannot be sold now, or null. */
export function signClosed(
  company: Company,
  guest: GuestKey,
  crew: readonly string[],
): Refusal | null {
  const { orbital } = company;
  if (!orbital || !lettersOf(company).includes(guest)) return 'seat-gone';
  if (orbital.visit) return 'orbital-one-guest';
  if (crew.length !== 2 || crew[0] === crew[1]) return 'orbital-two-seats';
  if (
    crew.some((one) => {
      const found = personOf(company, one);
      return !found || !isReady(found) || isUp(company, one);
    })
  )
    return 'astronaut-away';
  if (bedsOf(orbital) < orbital.residents.length + 3) return 'orbital-no-beds';
  return null;
}
/** The contract. A part of the money comes at once, and the flight is a rocket job like any other. */
export function signGuest(guest: GuestKey, crew: readonly [string, string]): Change {
  return (company) => {
    const why = signClosed(company, guest, crew);
    if (why !== null) return why;
    const orbital = orbitalOf(company);
    orbital.visit = {
      guest,
      crew: [...crew],
      wish: null,
      stage: 'signed',
      answer: null,
      end: null,
    };
    orbital.letters = null;
    book(company, 'contract', tenth(GUEST_INFOS[guest].pay * VISIT.advance));
    return null;
  };
}
/** Everybody wants something before the flight. It costs a little, and saying no costs a star. */
export function answerWish(yes: boolean): Change {
  return (company) => {
    const { visit } = orbitalOf(company);
    if (visit?.stage !== 'signed' || visit.wish !== null) return 'nothing-to-answer';
    if (yes) book(company, 'operations', -GUEST_INFOS[visit.guest].wish);
    visit.wish = yes;
    return null;
  };
}
/** Another crew, as long as they are on the ground. */
export function changeSeats(crew: readonly [string, string]): Change {
  return (company) => {
    const { visit } = orbitalOf(company);
    if (visit?.stage !== 'signed') return 'nothing-to-answer';
    if (crew[0] === crew[1]) return 'orbital-two-seats';
    if (crew.some((one) => !personOf(company, one) || isUp(company, one))) return 'astronaut-away';
    orbitalOf(company).visit = { ...visit, crew: [...crew] };
    return null;
  };
}

/** The ship has docked. The week begins. */
export function guestArrives(company: Company): void {
  const { visit } = orbitalOf(company);
  if (visit?.stage !== 'signed') return;
  visit.wish ??= false;
  visit.stage = 'up';
  schedule(company, company.day + 3, 'orbital-guest');
  tell(company, 'orbital-guest-up', { guest: visit.guest });
}
/** The flight did not get there. The guest is alive, wants the money back, and will tell everybody. */
export function guestTurnsBack(company: Company): void {
  const orbital = orbitalOf(company);
  const { visit } = orbital;
  if (visit?.stage !== 'signed') return;
  book(company, 'contract', -tenth(GUEST_INFOS[visit.guest].pay * VISIT.advance));
  addFame(company, -0.03);
  orbital.visit = null;
}

/** The chance that an answer to the trouble goes well. */
export function visitChance(company: Company, choice: 0 | 1): number {
  const { visit } = orbitalOf(company);
  if (!visit) return 0;
  const { likes } = GUEST_INFOS[visit.guest];
  const calm = peace(company, visit.guest, visit.crew);
  return Math.min(
    0.95,
    0.24 + 0.62 * calm + (choice === likes ? 0.16 : 0) + (visit.wish ? 0.06 : 0),
  );
}
export function answerGuest(choice: 0 | 1): Change {
  return (company) => {
    const { visit } = orbitalOf(company);
    if (visit?.stage !== 'trouble') return 'nothing-to-answer';
    const well = roll(company) < visitChance(company, choice);
    visit.answer = { choice, well };
    visit.stage = 'told';
    for (const person of visit.crew) {
      const one = personOf(company, person);
      if (one) cheer(one, well ? 0.08 : -0.12);
    }
    schedule(company, company.day + 4, 'orbital-leave');
    return null;
  };
}

/** Down again. The review is written before the legs work. */
function writeReview(company: Company): void {
  const orbital = orbitalOf(company);
  const { visit } = orbital;
  if (!visit?.answer) return;
  const { guest, crew, wish, answer } = visit;
  const { pay, wants, likes } = GUEST_INFOS[guest];
  const calm = peace(company, guest, crew);
  const points =
    1.55 +
    1.5 * calm +
    (answer.well ? 1.25 : -0.55) +
    (wish ? 0.5 : -0.15) +
    (orbital.modules.includes(wants) ? 0.65 : 0) -
    (orbital.broken.length > 0 ? 0.2 : 0);
  const stars = Math.min(5, Math.max(1, Math.round(points))) as VisitEnd['stars'];
  const friend = stars === 5 && answer.well && (calm > 0.6 || answer.choice === likes);
  const rest = pay * (1 - VISIT.advance) + pay * VISIT.star * (stars - 3);
  const end: VisitEnd = { guest, day: company.day, stars, friend, pay: tenth(rest) };
  book(company, 'contract', end.pay);
  addFame(company, VISIT.fame * (stars - 3));
  const [a, b] = crew;
  if (personOf(company, a) && personOf(company, b))
    changeBond(corpsOf(company), a, b, answer.well ? 0.2 : 0.08);
  for (const person of crew) cameBack(company, person, stars >= 4 ? 'proud' : 'fine');
  orbital.past.push(end);
  Object.assign(visit, { stage: 'home', end });
  tell(company, 'orbital-review', { guest, stars }, true);
}
export function closeReview(): Change {
  return (company) => {
    const orbital = orbitalOf(company);
    if (orbital.visit?.stage !== 'home') return 'nothing-to-answer';
    orbital.visit = null;
    return null;
  };
}

export const touristHandlers: Handlers = {
  'orbital-guest'(company) {
    const visit = company.orbital?.visit;
    if (visit?.stage !== 'up') return;
    visit.stage = 'trouble';
    tell(company, 'orbital-guest', { guest: visit.guest }, true);
  },
  'orbital-leave'(company) {
    if (company.orbital?.visit?.stage === 'told') writeReview(company);
  },
};
