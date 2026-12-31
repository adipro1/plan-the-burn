import { kindOfJob, MARS_JOB_OF, type MarsKind } from '../../../data/company/mars.ts';
import { ASTRONAUTS } from '../../../data/company/astronauts.ts';
import { schedule } from '../engine.ts';
import { chapterOf } from '../rocket/hangar.ts';
import { isBuiltRocket } from '../rocket/check.ts';
import { flyMars, MARS_SITES } from '../rocket/mars.ts';
import type { Company } from '../state.ts';
import { bringsRover, firstMars, planWindows, roverOf } from './agency.ts';
import { flyTouch } from './asteroid.ts';
import { flyBounce } from './bounce.ts';
import { driveOn } from './drive.ts';
import { checkRover, ROVER, type RoverDesign } from './rover.ts';
import type { Mars, Voyage } from './state.ts';
import { callAfter, flyVoyage } from './voyage.ts';

/** Checks everything about Mars that comes out of a save. */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isTexts = (value: unknown) => Array.isArray(value) && value.every(isText);
const isKind = (value: unknown): value is MarsKind =>
  isText(value) && Object.hasOwn(MARS_JOB_OF, value);
const isSite = (value: unknown) => isText(value) && Object.hasOwn(MARS_SITES, value);
/** Whether a calculation can be made with what the save says. It may come from another version. */
const works = (calculate: () => unknown): boolean => {
  try {
    return calculate() !== undefined;
  } catch {
    return false;
  }
};

const isVoyage = (value: unknown): value is Voyage => {
  if (!isRecord(value) || !isKind(value['kind']) || !isText(value['name'])) return false;
  const { id, left, swings, arrives, fuel, health, plan, choices, stage, call } = value;
  if (![id, left, swings, arrives, fuel, health].every(isNumber) || !isTexts(choices)) return false;
  if (!isText(stage) || !['loop', 'way', 'there', 'over'].includes(stage) || !isRecord(plan))
    return false;
  if (call !== null && !(isRecord(call) && isText(call['ask']))) return false;
  const voyage = value as unknown as Voyage;
  return works(() => {
    const { fuel: left_, health: whole, next } = flyVoyage(voyage.plan, voyage.choices);
    // Somebody who calls has to have a question.
    return isNumber(left_) && isNumber(whole) && (voyage.call === null || next) ? true : undefined;
  });
};
/** The landing begins anew if nobody can go on with it. */
const isLanding = ({ landing }: Voyage): boolean =>
  !!landing &&
  works(() => {
    const { by, plan, choices } = landing;
    const { next, end } =
      by === 'crane'
        ? flyMars(plan, choices)
        : by === 'bounce'
          ? flyBounce(plan, choices)
          : flyTouch(plan, choices);
    return next ?? end ?? undefined;
  });

const isMars = (value: unknown): value is Mars =>
  isRecord(value) &&
  isNumber(value['since']) &&
  isNumber(value['first']) &&
  [value['voyages'], value['onMars'], value['past']].every(Array.isArray) &&
  (value['yard'] === null || isNumber(value['yard']));

/**
 * Leaves out what nobody can read. A broken voyage is over, and its client asks again. If all of it
 * is broken, the chapter begins anew, and the agency stays as it is.
 */
export function mendMars(company: Company): void {
  const drop = (is: (about: number) => boolean) =>
    (company.calendar = company.calendar.filter(
      ({ type, about }) => !type.startsWith('mars-') || !is(about),
    ));
  if (chapterOf(company) < 4) {
    delete company.mars;
    drop(() => true);
    return;
  }
  if (!isMars(company.mars)) {
    drop(() => true);
    firstMars(company);
    return;
  }
  const { mars } = company;
  mars.voyages = mars.voyages.filter(isVoyage);
  mars.onMars = mars.onMars.filter(
    (one: unknown) =>
      isRecord(one) &&
      isKind(one['kind']) &&
      isText(one['name']) &&
      isNumber(one['day']) &&
      isNumber(one['health']) &&
      (one['site'] === null || isSite(one['site'])),
  );
  mars.past = mars.past.filter(isNews);
  if (!isNews(mars.told)) mars.told = null;
  // What is over stays only until it is read.
  if (!mars.told) mars.voyages = mars.voyages.filter(({ stage }) => stage !== 'over');
  if (mars.swung !== undefined && !isNumber(mars.swung)) delete mars.swung;
  if (mars.drove !== undefined && !isNumber(mars.drove)) delete mars.drove;
  if (mars.question !== undefined && !isNumber(mars.question)) delete mars.question;
  if (mars.kept !== undefined) {
    // An older save knows only one rocket in the shed.
    const kept = [mars.kept].flat().filter(isKept);
    if (kept.length > 0) mars.kept = kept;
    else delete mars.kept;
  }
  if (mars.rover !== undefined && !isRover(mars.rover)) delete mars.rover;
  const plain = mars.rover ? undefined : roverOnItsWay(company);
  if (plain) mars.rover = plain;
  const { driver, letter, names } = mars;
  const known = (person: unknown) => isText(person) && Object.hasOwn(ASTRONAUTS, person);
  if (!isRecord(driver) || !known(driver.person) || !isNumber(driver.practice)) mars.driver = null;
  if (
    letter !== undefined &&
    !(isRecord(letter) && isNumber(letter.day) && [0, 1, null].includes(letter.answer))
  )
    delete mars.letter;
  if (
    names !== undefined &&
    !(isRecord(names) && isNumber(names.since) && (names.first === null || isText(names.first)))
  )
    delete mars.names;
  if (!isDrive(mars.drive)) mars.drive = null;
  for (const voyage of mars.voyages)
    if (voyage.landing && !isLanding(voyage)) delete voyage.landing;
  mendCalendar(company, mars);
}

const isKept = (value: unknown): boolean =>
  isBuiltRocket(value) &&
  isRecord(value) &&
  isText(value['name']) &&
  isKind(kindOfJob(value['job'] as string));

const isRover = (value: unknown): value is RoverDesign => {
  if (!isRecord(value) || !isText(value['name']) || !isTexts(value['tools'])) return false;
  const { size, wheels, power, tools } = value;
  const has = (key: 'size' | 'wheels' | 'power' | 'tools', one: unknown) =>
    isText(one) && Object.hasOwn(ROVER[key], one);
  return (
    has('size', size) &&
    has('wheels', wheels) &&
    has('power', power) &&
    (tools as string[]).every((one) => has('tools', one)) &&
    checkRover(value as unknown as RoverDesign).length === 0
  );
};
/** Something has been built already, so it needs a drawing, too: the plainest one with its name. */
function roverOnItsWay(company: Company): RoverDesign | undefined {
  const { mars, hangar } = company;
  const job = [hangar?.rocket, ...(mars?.kept ?? [])].find((one) => bringsRover(one?.job))?.job;
  const built = [roverOf(company), ...(mars?.voyages ?? [])].find(
    (one) => one && bringsRover(MARS_JOB_OF[one.kind]),
  );
  const kind = built?.kind ?? kindOfJob(job ?? null);
  if (!kind) return undefined;
  const size = kind === 'rover' ? 'large' : 'small';
  return { name: built?.name ?? 'Rover', size, wheels: 'soft', power: 'sun', tools: ['camera'] };
}

/** Numbers that the page about an arrival shows. Without them there is nothing to read. */
const ENDS = {
  landing: ['worth', 'fall', 'side', 'tilt', 'stone', 'left', 'miss', 'push', 'heat'],
  bounce: ['fall', 'bounces', 'tilt'],
  touch: ['grams', 'depth'],
} as const;
const STORIES = {
  landing: ['soft', 'bent', 'stuck', 'far', 'crashed', 'empty', 'torn'],
  bounce: ['soft', 'tilted', 'torn', 'hard', 'stuck'],
  touch: ['full', 'little', 'empty', 'sank'],
} as const;
const isEnd = (kind: unknown, end: unknown): boolean => {
  if (kind !== 'landing' && kind !== 'bounce' && kind !== 'touch') return false;
  return (
    isRecord(end) &&
    ['success', 'partial', 'lost'].includes(String(end['outcome'])) &&
    (STORIES[kind] as readonly string[]).includes(String(end['story'])) &&
    ENDS[kind].every((key) => isNumber(end[key])) &&
    (kind === 'touch' || isSite(end['site']))
  );
};
const isNews = (value: unknown): boolean =>
  isRecord(value) &&
  isText(value['name']) &&
  isNumber(value['day']) &&
  (value['kind'] === 'orbit'
    ? isNumber(value['health'])
    : value['kind'] === 'lost-way'
      ? isKind(value['of'])
      : isEnd(value['kind'], value['end']) &&
        isKind(value['of']) &&
        (value['kind'] !== 'touch' || isNumber(value['pay'])));

const isDrive = (value: unknown): boolean =>
  isRecord(value) &&
  isRecord(value['plan']) &&
  isRover(value['plan']['design']) &&
  isTexts(value['choices']) &&
  (value['until'] === null || isNumber(value['until'])) &&
  works(() => {
    const { next, end } = driveOn(value['plan'] as never, value['choices'] as string[]);
    return next ?? end ?? undefined;
  });

/** Without its entry in the calendar a craft would never arrive, and a window never open. */
function mendCalendar(company: Company, mars: Mars): void {
  const { day } = company;
  const ids = new Set(mars.voyages.map(({ id }) => id));
  company.calendar = company.calendar.filter(
    ({ type, about }) =>
      !['mars-swing', 'mars-trouble', 'mars-arrives'].includes(type) || ids.has(about),
  );
  const has = (type: string, about = 0) =>
    company.calendar.some((one) => one.type === type && one.about === about);
  const need = (type: string, on: number, about = 0) => {
    if (!has(type, about)) schedule(company, Math.max(day, on), type, about);
  };
  if (!has('mars-closes')) {
    company.calendar = company.calendar.filter(({ type }) => type !== 'mars-window');
    planWindows(company);
  }
  for (const { id, kind, stage, swings, arrives, call, choices, landing } of mars.voyages) {
    if (stage === 'loop' && !call) need('mars-swing', swings, id);
    if (stage === 'way') {
      const asked = choices.length >= (kind === 'asteroid' ? 1 : 2);
      if (!asked && !call) need('mars-trouble', swings + callAfter(kind), id);
      need('mars-arrives', arrives, id);
    }
    // Its landing could not be read, so it arrives once more.
    if (stage === 'there' && kind !== 'orbiter' && !landing) {
      const voyage = mars.voyages.find((one) => one.id === id);
      if (voyage) voyage.stage = 'way';
      need('mars-arrives', day, id);
    }
  }
  if (mars.yard !== null && mars.yard > day) need('mars-yard', mars.yard);
  const { drive, driver } = mars;
  if (drive && drive.until !== null) need('mars-picture', drive.until);
  if (driver && !drive) need('mars-week', day + 7);
}
