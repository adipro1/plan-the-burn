import {
  ASTRONAUTS,
  CALLS,
  EXAMS,
  QUESTIONS,
  SITUATIONS,
  SKILLS,
  STATIONS,
} from '../../../data/company/astronauts.ts';
import type { Company } from '../state.ts';

/** Checks everything about the astronauts that comes out of a save. */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isDay = (value: unknown) => value === null || isNumber(value);
const isPerson = (value: unknown) => typeof value === 'string' && Object.hasOwn(ASTRONAUTS, value);
const isListOf = (value: unknown, test: (one: unknown) => boolean) =>
  Array.isArray(value) && value.every(test);
const isOneOf = (list: readonly string[]) => (value: unknown) =>
  typeof value === 'string' && list.includes(value);
const isTable = (
  value: unknown,
  isKey: (key: string) => boolean,
  test: (one: unknown) => boolean,
) => isRecord(value) && Object.entries(value).every(([key, one]) => isKey(key) && test(one));

const isStation = isOneOf(STATIONS);
const isSituation = isOneOf(Object.keys(SITUATIONS));
const isKnown = isOneOf(['first', 'second', 'flaw', 'riddle', 'secret']);

const isAstronaut = (one: unknown): boolean =>
  isRecord(one) &&
  isPerson(one['person']) &&
  isRecord(one['skills']) &&
  SKILLS.every((skill) => isNumber((one['skills'] as Record<string, unknown>)[skill])) &&
  [one['tired'], one['mood'], one['flights'], one['tests']].every(isNumber) &&
  isOneOf(['ready', 'hurt', 'grounded'])(one['status']) &&
  isDay(one['until']) &&
  isStation(one['station']) &&
  isTable(one['weeks'], isStation, isNumber) &&
  isListOf(one['known'], isKnown) &&
  isOneOf(['hidden', 'told'])(one['secret']) &&
  isTable(one['drilled'], isSituation, isNumber);

const isChoice = (one: unknown): boolean =>
  isRecord(one) &&
  isOneOf(['letters', 'talks', 'choice', 'others'])(one['step']) &&
  isListOf(one['letters'], isPerson) &&
  isListOf(one['invited'], isPerson) &&
  isTable(one['asked'], isPerson, (list) => isListOf(list, isOneOf(QUESTIONS))) &&
  isNumber(one['places']);

const isTalk = (one: unknown): boolean =>
  isRecord(one) &&
  isPerson(one['person']) &&
  isNumber(one['day']) &&
  isOneOf(['training', 'tired', 'hurt', 'praise', 'slip', 'friend', 'quarrel', 'loss', 'thanks'])(
    one['kind'],
  ) &&
  (one['about'] === undefined || isPerson(one['about']));

const isOffer = (one: unknown): boolean =>
  isRecord(one) &&
  isPerson(one['person']) &&
  isOneOf(CALLS)(one['call']) &&
  [one['exact'], one['seconds'], one['stress']].every(isNumber);
const isExam = (one: unknown): boolean =>
  isRecord(one) &&
  isOneOf(Object.keys(EXAMS))(one['key']) &&
  isNumber(one['left']) &&
  isOneOf(['0', '1', '2', '3'])(String(one['step'])) &&
  isListOf(one['out'], isPerson) &&
  isListOf(one['offers'], isOffer) &&
  (one['end'] !== null || (one['offers'] as unknown[]).length > 0) &&
  isListOf(one['said'], (said) => isOffer(said) && isRecord(said) && isNumber(said['step'])) &&
  isOneOf(['passed', 'close', 'failed', 'null'])(String(one['end'])) &&
  isListOf(
    one['seen'],
    (seen) => isRecord(seen) && isPerson(seen['person']) && isKnown(seen['what']),
  );

const isLost = (one: unknown): boolean =>
  isRecord(one) &&
  isPerson(one['person']) &&
  isNumber(one['day']) &&
  isNumber(one['flights']) &&
  typeof one['cause'] === 'string';

export const isCorps = (value: unknown): boolean =>
  isRecord(value) &&
  isListOf(value['crew'], isAstronaut) &&
  isListOf(value['written'], isPerson) &&
  isListOf(value['answered'], isPerson) &&
  isTable(value['bonds'], () => true, isNumber) &&
  isDay(value['centre']) &&
  isDay(value['tested']) &&
  isNumber(value['weeks']) &&
  isNumber(value['tests']) &&
  isListOf(value['talk'], isTalk) &&
  isListOf(value['lost'], isLost) &&
  (value['open'] === null || typeof value['open'] === 'string');

/**
 * Leaves out what nobody can read. A broken scene ends as if it had not begun. Only if the people
 * themselves are broken are all of them gone, with their entries in the calendar.
 */
export function mendAstronauts(company: Company): void {
  if (company.mortal !== undefined && typeof company.mortal !== 'boolean') delete company.mortal;
  const { astronauts: corps } = company;
  if (corps === undefined) return dropDays(company);
  if (!isCorps(corps)) {
    delete company.astronauts;
    return dropDays(company);
  }
  if (corps.choice !== null && !isChoice(corps.choice)) corps.choice = null;
  if (corps.exam !== null && !isExam(corps.exam)) corps.exam = null;
  if (!corps.crew.some(({ person }) => person === corps.tells)) corps.tells = null;
}
function dropDays(company: Company): void {
  company.calendar = company.calendar.filter(({ type }) => !type.startsWith('astronaut-'));
}
