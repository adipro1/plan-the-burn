import {
  AFTER_MARS,
  CALLS,
  EUROPA_JOBS,
  EVERY,
  type Half,
  halfOfJob,
  HALVES,
  JOINS,
  LATEST,
  LISTENERS,
  PAID_AT_JUPITER,
  PAY_PER_PROOF,
  PAYS,
  ROUND_DAYS,
  SOONEST,
} from '../../../data/company/europa.ts';
import { chaptersOf } from '../chapters.ts';
import { book, type Change, type Handlers, roll, schedule, tell, tenth } from '../engine.ts';
import { addFame } from '../fame.ts';
import { roverOf } from '../mars/agency.ts';
import { relieve } from '../money.ts';
import { checkGoals } from '../records.ts';
import { chapterOf, hangarOf } from '../rocket/hangar.ts';
import type { Company } from '../state.ts';
import { checkShip, type ShipDesign, weighShip } from './ship.ts';
import type { Europa, LetterKey } from './state.ts';
import { answersTo, flyTour, planTour, type TourState } from './tour.ts';
import { flyWay, NEAR_MARS, planShip, WAY_ASKS, type WayAsk, type WayState } from './voyage.ts';

/**
 * Joins the ship to Europa with the money, the calendar and the people of the agency. Its halves go
 * up on own rockets. Then the calendar knows when it calls, and no day passes until it has an answer.
 */

export const canBeginEuropa = (company: Company): boolean =>
  chapterOf(company) === 4 && chaptersOf(company)[3]?.state === 'done';

/** The player turns the last page. */
export const beginEuropa = (): Change => (company) => {
  if (chapterOf(company) > 4) return 'chapter-already-open';
  if (!canBeginEuropa(company)) return 'chapter-not-open';
  company.chapter = 5;
  firstEuropa(company);
  return null;
};
export function firstEuropa(company: Company): void {
  const { day, mars } = company;
  // The planets are where they were for Mars. Jupiter is put right once, for the first good day.
  const start = (mars?.first ?? day) + AFTER_MARS;
  const first = start + EVERY * Math.max(0, Math.ceil((day + SOONEST - start) / EVERY));
  company.europa = {
    since: day,
    first,
    up: {},
    stage: 'build',
    plan: null,
    choices: [],
    left: null,
    late: 0,
    call: null,
    told: null,
    tour: null,
    end: null,
    letters: {},
  };
}

/** The good day that is next, or the one on which a late ship can still leave. */
export function startDay({ europa, day }: Company): number {
  if (!europa) return Infinity;
  return europa.first + EVERY * Math.max(0, Math.ceil((day - LATEST - europa.first) / EVERY));
}

/** The jobs that carry the ship up, as long as somebody waits for them. */
export function europaWants({ europa }: Company, job: string): boolean {
  const half = halfOfJob(job);
  return !!half && !!europa?.design && europa.stage === 'build' && europa.up[half] === undefined;
}
/** What the half with the tools weighs and costs, because that depends on the drawing. */
export function shipLoad(
  { europa }: Company,
  job: string | null,
): { readonly payload: number; readonly price: number; readonly days: number } | null {
  const info = job === null ? undefined : EUROPA_JOBS[job];
  if (!info?.gear || halfOfJob(job) !== 'ship' || !europa?.design) return null;
  const { mass, cost, days } = weighShip(europa.design);
  return {
    payload: info.payload + mass - LIGHTEST,
    price: tenth(info.gear.price + cost),
    days: info.gear.days + days,
  };
}
/** kg that are in the payload of the job already. */
const LIGHTEST = 200;

/** Whether the drawing can still be changed: no half is up or being built. */
export const canDrawShip = (company: Company): boolean =>
  company.europa?.stage === 'build' &&
  (!company.europa.design ||
    (HALVES.every((half) => company.europa?.up[half] === undefined) &&
      halfOfJob(hangarOf(company).rocket?.job ?? null) === null));
export const drawShip =
  (design: ShipDesign): Change =>
  (company) => {
    if (!company.europa) return 'chapter-not-open';
    if (!canDrawShip(company)) return 'ship-gone';
    const [problem] = checkShip(design);
    if (problem) return `ship-${problem}`;
    company.europa.design = { ...design, name: design.name.trim(), tools: [...design.tools] };
    return null;
  };

/** A half is up. With the second one they meet at the station. */
export function halfUp(company: Company, half: Half): void {
  const { europa, day } = company;
  if (!europa || europa.stage !== 'build') return;
  europa.up[half] ??= day;
  if (!HALVES.every((one) => europa.up[one] !== undefined)) return;
  europa.stage = 'joins';
  schedule(company, day + JOINS, 'europa-joins');
}

/** How the ship is, or null before its halves have met. */
export const wayOf = ({ europa }: Company): WayState | null =>
  europa?.plan ? flyWay(europa.plan, europa.choices, europa.late) : null;
export const tourOf = ({ europa }: Company): TourState | null =>
  europa?.tour ? flyTour(europa.tour.plan, europa.tour.moves) : null;
/** Whether the old rover still has eyes to see the ship go by. Otherwise the ship looks for it. */
export const roverSees = (company: Company): boolean => (roverOf(company)?.health ?? 0) >= 0.4;

/** Whether the ship waits for the player, so that no day passes and its room opens. */
export const europaAsks = ({ europa }: Company): boolean =>
  !!europa &&
  (europa.call !== null ||
    europa.told !== null ||
    (!!europa.tour && europa.tour.until === null && !europa.end));

/** The next day on which the ship calls, or null while nobody knows it. */
export function nextCall({ calendar }: Company): number | null {
  return (
    calendar.find(({ type }) => type.startsWith('europa-') && type !== 'europa-month')?.day ?? null
  );
}

/** The player sends it on its way. */
export const sendShip = (): Change => (company) => {
  const { europa, day } = company;
  if (europa?.call !== 'go') return 'nothing-to-answer';
  const start = startDay(company);
  europa.call = null;
  europa.stage = 'way';
  europa.left = start;
  europa.late = Math.max(0, day - start);
  for (const key of ['mars', 'lights', 'earth', 'cold', 'help', 'jupiter'] as const)
    schedule(company, start + CALLS[key], `europa-${key}`);
  schedule(company, day + MONTH, 'europa-month');
  addFame(company, 0.04);
  checkGoals(company);
  return null;
};
const MONTH = 30;

/** One answer on the way. It counts at once and for good. */
export const answerShip =
  (key: string): Change =>
  (company) => {
    const { europa } = company;
    const next = wayOf(company)?.next;
    if (!europa?.plan || !next || europa.call !== next.ask) return 'nothing-to-answer';
    if (!next.options.some((option) => option.key === key)) return 'no-such-answer';
    const { ask } = next;
    europa.choices.push(key);
    // The engine coughs in the middle of the film, so the next question comes at once.
    europa.call = ask === 'brake' ? 'stutter' : null;
    if (ask === 'brake') return null;
    europa.told = ask;
    if (ask === 'mars' && key === 'near') pay(company, PAYS.rover);
    else if (ask === 'mars' && roverSees(company)) pay(company, PAYS.star);
    if (ask === 'earth') pay(company, PAYS.town);
    if (ask !== 'stutter') return null;
    const ship = wayOf(company);
    if (!ship) return null;
    const plan = planTour(() => roll(company), europa.plan.design, ship);
    europa.stage = 'tour';
    europa.tour = { plan, moves: [], until: null };
    pay(company, PAID_AT_JUPITER);
    addFame(company, 0.05);
    checkGoals(company);
    return null;
  };
function pay(company: Company, amount: number): void {
  book(company, 'contract', tenth(amount));
  relieve(company);
}
/** The player has seen what came of it. */
export const readShip = (): Change => (company) => {
  const { europa } = company;
  if (!europa?.told) return 'nothing-to-answer';
  const { told } = europa;
  europa.told = null;
  if (told === 'wing') {
    europa.stage = 'ready';
    // It can leave tomorrow at the earliest, and that may be too late for this good day.
    const day = company.day + 1;
    schedule(company, Math.max(day, startDay({ ...company, day })), 'europa-go');
  }
  return null;
};

/** One move at Jupiter. After the one for the quiet week its days pass. */
export const moveShip =
  (key: string): Change =>
  (company) => {
    const { europa, day } = company;
    const { tour } = europa ?? {};
    const before = tourOf(company);
    if (!europa || !tour || tour.until !== null || europa.told || !before?.next)
      return 'nothing-to-answer';
    if (!answersTo(before.next).includes(key)) return 'no-such-answer';
    tour.moves.push(key);
    const after = flyTour(tour.plan, tour.moves);
    if (after.home > before.home) pay(company, (after.home - before.home) * PAY_PER_PROOF);
    if (after.days > before.days) {
      tour.until = day + ROUND_DAYS;
      schedule(company, tour.until, 'europa-back');
    }
    if (!after.end) return null;
    europa.end = { ...after.end, day };
    europa.stage = 'over';
    company.calendar = company.calendar.filter(({ type }) => !type.startsWith('europa-'));
    pay(company, PAYS.last[after.end.grade]);
    addFame(company, 0.1);
    checkGoals(company);
    tell(company, 'milestone-reached', { mission: 'ocean' }, true);
    return null;
  };

export const answerMina =
  (key: LetterKey, answer: 0 | 1): Change =>
  ({ europa }) => {
    const letter = europa?.letters[key];
    if (!europa || letter?.answer !== null || !inTime(europa, key)) return 'nothing-to-answer';
    letter.answer = answer;
    return null;
  };
/** The lights are about the night over home, and the help about listening to the ship. */
const inTime = ({ stage, choices }: Europa, key: LetterKey): boolean =>
  key === 'lights' ? choices.length <= WAY_ASKS.indexOf('earth') : stage !== 'over';
/** The letter that waits for an answer, or null. */
export const letterOpen = ({ europa }: Company): LetterKey | null =>
  (['lights', 'help'] as const).find(
    (key) => europa?.letters[key]?.answer === null && inTime(europa, key),
  ) ?? null;
/** How old Mina is now. She was seven when she wrote for the first time. */
export const ageOfMina = ({ mars, europa, day }: Company): number =>
  7 + Math.floor((day - (mars?.letter?.day ?? europa?.since ?? day)) / 365.25);

const call = (ask: WayAsk) => (company: Company) => {
  const { europa } = company;
  if (europa?.stage !== 'way' || wayOf(company)?.next?.ask !== ask) return;
  europa.call = ask;
  tell(company, 'europa-call', { ask, name: europa.design?.name ?? '' }, true);
};
const letter = (key: LetterKey) => (company: Company) => {
  const { europa } = company;
  if (!europa || europa.letters[key]) return;
  europa.letters[key] = { day: company.day, answer: null };
  tell(company, 'europa-letter', { key }, true);
};
export const europaHandlers: Handlers = {
  'europa-joins'(company) {
    const { europa } = company;
    if (europa?.stage !== 'joins' || !europa.design) return;
    europa.plan ??= planShip(() => roll(company), europa.design);
    europa.call = 'wing';
    tell(company, 'europa-call', { ask: 'wing', name: europa.design.name }, true);
  },
  'europa-go'(company) {
    const { europa } = company;
    if (europa?.stage !== 'ready') return;
    europa.call = 'go';
    tell(company, 'europa-call', { ask: 'go', name: europa.design?.name ?? '' }, true);
  },
  'europa-mars': call('mars'),
  'europa-lights': letter('lights'),
  'europa-earth': call('earth'),
  'europa-cold': call('cold'),
  'europa-help': letter('help'),
  'europa-jupiter': call('brake'),
  'europa-back'(company) {
    const { europa } = company;
    if (!europa?.tour || europa.end) return;
    europa.tour.until = null;
    tell(company, 'europa-back', { name: europa.design?.name ?? '' }, true);
  },
  // Somebody always listens, also in the long sleep, and somebody pays for that.
  'europa-month'(company) {
    const { europa } = company;
    if (!europa || (europa.stage !== 'way' && europa.stage !== 'tour')) return;
    pay(company, LISTENERS);
    schedule(company, company.day + MONTH, 'europa-month');
  },
};
export { NEAR_MARS };
export type { Europa };
