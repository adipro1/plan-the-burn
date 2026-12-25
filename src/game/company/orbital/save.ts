import { EVENTS, GUESTS, MODULES, SITES_OUTSIDE } from '../../../data/company/orbital.ts';
import type { Company } from '../state.ts';
import { flyWalk } from './spacewalk.ts';

/** Checks everything about the own station that comes out of a save. */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isOneOf = (list: readonly string[]) => (value: unknown) =>
  typeof value === 'string' && list.includes(value);
const isListOf = (value: unknown, test: (one: unknown) => boolean) =>
  Array.isArray(value) && value.every(test);

const isModule = isOneOf(MODULES);
const isGuest = isOneOf(GUESTS);
const isEventKey = isOneOf([...Object.keys(EVENTS), 'telescope']);

const isStation = (value: unknown): boolean =>
  isRecord(value) &&
  [value['since'], value['food'], value['air'], value['weeks'], value['walks']].every(isNumber) &&
  isListOf(value['modules'], isModule) &&
  isListOf(value['broken'], isOneOf(SITES_OUTSIDE)) &&
  isListOf(
    value['residents'],
    (one) => isRecord(one) && typeof one['person'] === 'string' && isNumber(one['since']),
  ) &&
  isRecord(value['met']) &&
  isListOf(
    value['past'],
    (one) =>
      isRecord(one) &&
      isGuest(one['guest']) &&
      [one['stars'], one['pay'], one['day']].every(isNumber),
  );

/**
 * Leaves out what nobody can read. A broken scene ends as if it had not begun. If the station itself
 * is broken it is gone, with its entries in the calendar, and everybody is at home.
 */
export function mendOrbital(company: Company): void {
  const { orbital } = company;
  if (orbital === undefined) return dropDays(company);
  if (!isStation(orbital)) {
    delete company.orbital;
    return dropDays(company);
  }
  const crew = new Set((company.astronauts?.crew ?? []).map(({ person }) => person));
  const isPerson = (one: unknown) => typeof one === 'string' && crew.has(one);
  orbital.residents = orbital.residents.filter(({ person }) => crew.has(person));
  if (orbital.next !== null && !isModule(orbital.next)) orbital.next = null;
  if (orbital.fresh && !orbital.modules.includes(orbital.fresh)) orbital.fresh = null;
  if (orbital.reminded !== null && !isNumber(orbital.reminded)) orbital.reminded = null;
  const isEvent = (one: unknown): boolean =>
    isRecord(one) &&
    isEventKey(one['key']) &&
    Array.isArray(one['who']) &&
    isPerson(one['who'][0]) &&
    (one['who'][1] === null || isPerson(one['who'][1]));
  if (!isEvent(orbital.event)) orbital.event = null;
  if (!isEvent(orbital.told) || ![0, 1].includes(orbital.told?.choice as number))
    orbital.told = null;
  if (
    orbital.letters &&
    !(isNumber(orbital.letters.day) && isListOf(orbital.letters.guests, isGuest))
  )
    orbital.letters = null;
  orbital.letters ??= null;
  if (!isWalkWhole(orbital.walk)) orbital.walk = null;
  const { visit } = orbital;
  const isVisit =
    isRecord(visit) &&
    isGuest(visit.guest) &&
    isListOf(visit.crew, (one) => typeof one === 'string') &&
    isOneOf(['signed', 'up', 'trouble', 'told', 'home'])(visit.stage) &&
    (visit.stage !== 'home' || isRecord(visit.end)) &&
    (visit.stage !== 'told' || isRecord(visit.answer));
  if (!isVisit) orbital.visit = null;
  // Without its entry in the calendar the clock of the station would stand still for ever.
  for (const [type, days] of [
    ['orbital-week', 7],
    ['orbital-event', 20],
  ] as const)
    if (!company.calendar.some((one) => one.type === type)) {
      company.calendar.push({ id: company.nextId++, day: company.day + days, type, about: 0 });
      company.calendar.sort((a, b) => a.day - b.day || a.id - b.id);
    }
}
function isWalkWhole(walk: unknown): boolean {
  if (!isRecord(walk) || !isRecord(walk['plan']) || !Array.isArray(walk['choices'])) return false;
  try {
    const flight = flyWalk(walk['plan'] as never, walk['choices'] as string[]);
    return (flight.end !== null) === (walk['end'] !== null);
  } catch {
    // It comes from another version of the game.
    return false;
  }
}
function dropDays(company: Company): void {
  company.calendar = company.calendar.filter(({ type }) => !type.startsWith('orbital-'));
}
