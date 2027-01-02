import { schedule } from '../engine.ts';
import { chapterOf } from '../rocket/hangar.ts';
import type { Company } from '../state.ts';
import { CALLS, HALVES, JOINS, ROUND_DAYS } from '../../../data/company/europa.ts';
import { firstEuropa, startDay } from './agency.ts';
import { checkShip, SHIP_TOOLS, type ShipDesign } from './ship.ts';
import type { Europa } from './state.ts';
import { flyTour } from './tour.ts';
import { flyWay, WAY_ASKS } from './voyage.ts';

/** Checks everything about the ship to Europa that comes out of a save. */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((one) => typeof one === 'string');
const works = (calculate: () => unknown): boolean => {
  try {
    return calculate() === true;
  } catch {
    return false;
  }
};

const isDesign = (value: unknown): value is ShipDesign =>
  isRecord(value) &&
  typeof value['name'] === 'string' &&
  isTexts(value['tools']) &&
  value['tools'].every((tool) => Object.hasOwn(SHIP_TOOLS, tool)) &&
  isNumber(value['armour']) &&
  checkShip(value as unknown as ShipDesign).length === 0;

const STAGES: readonly unknown[] = ['build', 'joins', 'ready', 'way', 'tour', 'over'];
function isEuropa(value: unknown): value is Europa {
  if (!isRecord(value) || !isNumber(value['since']) || !isNumber(value['first'])) return false;
  const { design, up, stage, plan, choices, left, late, tour, end, letters } = value;
  if (!STAGES.includes(stage) || !isRecord(up) || !isRecord(letters) || !isNumber(late))
    return false;
  if (!Object.values(up).every(isNumber) || !isTexts(choices)) return false;
  if (design !== undefined && !isDesign(design)) return false;
  if (left !== null && !isNumber(left)) return false;
  // Whatever has left the ground has a drawing, and whatever has met has a plan.
  if (stage === 'build') return true;
  if (!design || !HALVES.every((half) => isNumber(up[half]))) return false;
  if (stage === 'joins') return true;
  const one = value as unknown as Europa;
  if (!isRecord(plan) || !one.plan) return false;
  const { plan: ship } = one;
  if (!works(() => isNumber(flyWay(ship, one.choices, one.late).rounds))) return false;
  if (stage === 'ready') return true;
  if (left === null) return false;
  if (stage === 'way') return true;
  const { tour: round } = one;
  if (!isRecord(tour) || !round || !isTexts(round.moves)) return false;
  return works(() => {
    const now = flyTour(round.plan, round.moves);
    return isNumber(now.home) &&
      isNumber(now.health) &&
      (stage === 'tour' ? now.next : now.end && end)
      ? true
      : false;
  });
}

/** Whatever cannot be read begins anew, and the agency stays as it is. */
export function mendEuropa(company: Company): void {
  const clear = () =>
    (company.calendar = company.calendar.filter(({ type }) => !type.startsWith('europa-')));
  if (chapterOf(company) < 5) {
    delete company.europa;
    clear();
    return;
  }
  if (!isEuropa(company.europa)) {
    clear();
    firstEuropa(company);
    return;
  }
  const { europa } = company;
  for (const key of ['lights', 'help'] as const) {
    const letter: unknown = europa.letters[key];
    if (
      letter !== undefined &&
      !(
        isRecord(letter) &&
        isNumber(letter['day']) &&
        [0, 1, null].includes(letter['answer'] as null)
      )
    )
      delete europa.letters[key];
  }
  const next = europa.plan ? flyWay(europa.plan, europa.choices, europa.late).next?.ask : null;
  if (europa.told !== null && !WAY_ASKS.includes(europa.told)) europa.told = null;
  if (
    europa.call !== null &&
    europa.call !== next &&
    !(europa.call === 'go' && europa.stage === 'ready')
  )
    europa.call = null;
  if (europa.stage !== 'over') europa.end = null;
  const { tour } = europa;
  if (tour && tour.until !== null && !isNumber(tour.until)) tour.until = null;
  mendCalendar(company, europa);
}

/** Every day on which the ship still has something to say is in the calendar, once. */
function mendCalendar(company: Company, europa: Europa): void {
  const { day } = company;
  const has = (type: string) => company.calendar.some((entry) => entry.type === type);
  const plan = (type: string, on: number) => {
    if (!has(type)) schedule(company, Math.max(day, on), type);
  };
  switch (europa.stage) {
    case 'joins':
      if (europa.call === null && europa.told === null) plan('europa-joins', day + JOINS);
      return;
    case 'ready':
      if (europa.call === null) plan('europa-go', startDay(company));
      return;
    case 'way': {
      const left = europa.left ?? day;
      const asks = { mars: 'mars', earth: 'earth', cold: 'cold', brake: 'jupiter' } as const;
      for (const [i, ask] of WAY_ASKS.entries())
        if (ask in asks && i >= europa.choices.length && europa.call !== ask) {
          const key = asks[ask as keyof typeof asks];
          plan(`europa-${key}`, left + CALLS[key]);
        }
      for (const key of ['lights', 'help'] as const)
        if (!europa.letters[key]) plan(`europa-${key}`, left + CALLS[key]);
      plan('europa-month', day + 30);
      return;
    }
    case 'tour':
      if (europa.tour && europa.tour.until !== null)
        plan('europa-back', Math.min(europa.tour.until, day + ROUND_DAYS));
      plan('europa-month', day + 30);
      return;
    default:
  }
}
