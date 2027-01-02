import { SKIPS } from '../../data/company/skips.ts';
import { centreOf } from './astronauts/crew.ts';
import type { Change } from './engine.ts';
import { isWaiting } from './guide.ts';
import { forecast } from './money.ts';
import { europaAsks } from './europa/agency.ts';
import { callOf, landingOf, launchClosed, marsAsks } from './mars/agency.ts';
import { buildDay, marsNeeds } from './mars/way.ts';
import { isRunning, researchEnds } from './research.ts';
import { chapterOf, hangarOf } from './rocket/hangar.ts';
import type { BuiltRocket } from './rocket/hangar.ts';
import type { Company, Notice } from './state.ts';
import { TAX, taxDay, taxDue } from './tax.ts';
import { hallPlan } from './workshop.ts';

/** Time skips that the player can use now. */
export const skipsOf = (company: Company): number => company.skips ?? SKIPS.most;

export function earnSkips(company: Company, count: number): void {
  company.skips = Math.min(SKIPS.most, skipsOf(company) + count);
}

/** Takes one away when a skip begins. */
export const takeSkip = (): Change => (company) => {
  const left = skipsOf(company);
  if (left < 1) return 'no-skips';
  company.skips = left - 1;
  return null;
};

/** One comes back when a skip was over at once, and some come for an advertisement. */
export const giveSkips =
  (count: number): Change =>
  (company) => {
    earnSkips(company, count);
    return null;
  };

/** What a wait is about. `making` is the whole way from the order to the finished satellite. */
export type WaitKind =
  | 'making'
  | 'testing'
  | 'rocket'
  | 'own-rocket'
  | 'firing'
  | 'rolling'
  | 'research'
  | 'works'
  | 'centre'
  | 'place'
  | 'deadline'
  | 'money'
  | 'mayor'
  /** A craft calls or arrives, the planets are ready, the yard, and a picture of the rover. */
  | 'voyage'
  | 'window'
  /** The day on which somebody should begin to build for the next window. */
  | 'planets'
  | 'yard'
  | 'picture'
  /** The ship to Europa calls, or its halves meet. */
  | 'europa';

/** The next moment that needs the player, as far as anybody can plan it. */
export interface Wait {
  readonly kind: WaitKind;
  /** The satellite that it is about, for `making`, `testing` and `rocket`. */
  readonly craft?: number;
  /** For `research`. */
  readonly technology?: string;
  /** For `own-rocket`, `firing` and `rolling`: the rocket that is built, fired or brought to the pad. */
  readonly rocket?: number;
  /** For `works`: the number of the building. */
  readonly building?: number;
  /** For `voyage`: the craft on its way. */
  readonly voyage?: number;
  /** For `deadline`: the job that will be late. */
  readonly contract?: number;
  readonly until: number;
  /** `until`, counted from today. */
  readonly days: number;
}
type Planned = Omit<Wait, 'days'> & {
  /** What the agency is like after it. It changes a copy that has lists of its own. */
  readonly after: (copy: Company) => void;
  /** It needs the player, whatever else there is to do. */
  readonly stops?: true;
};

const nothing = () => undefined;
const payMayor = (copy: Company) => void (copy.money -= taxDue(copy));

/** So long before his visit the player hears of the mayor's letter, even in the middle of a skip. */
const WARNING = 10;

/** What the stages of an own rocket are to somebody who waits. */
const AT_WORK: Readonly<Partial<Record<BuiltRocket['stage'], WaitKind>>> = {
  building: 'own-rocket',
  firing: 'firing',
  rolling: 'rolling',
};

/** Everything that is in the calendar for sure and can end a wait, the next one first. */
function planned(company: Company): Planned[] {
  const { crafts, buildings, calendar, contracts } = company;
  const list: Planned[] = [];
  const hall = hallPlan(company);
  for (const { id, stage, until } of crafts) {
    const craft = { craft: id, after: nothing, stops: true } as const;
    const ready = hall.get(id);
    if (ready !== undefined) list.push({ ...craft, kind: 'making', until: ready });
    else if (stage === 'testing' && until !== null) list.push({ ...craft, kind: 'testing', until });
    else if (stage === 'waiting' && until !== null) list.push({ ...craft, kind: 'rocket', until });
  }
  const { rocket } = hangarOf(company);
  if (rocket && rocket.until !== null) {
    list.push({
      kind: AT_WORK[rocket.stage] ?? 'rolling',
      rocket: rocket.id,
      until: rocket.until,
      after: (copy) => {
        const stage = rocket.stage === 'rolling' ? 'pad' : 'ready';
        copy.hangar = { ...hangarOf(copy), rocket: { ...rocket, stage, until: null } };
      },
    });
  }
  for (const { technology, day: until } of researchEnds(company))
    list.push({
      kind: 'research',
      technology,
      until,
      after: (copy) => {
        copy.technologies = [...copy.technologies, technology];
        copy.research = copy.research.filter((one) => one.technology !== technology);
      },
    });
  for (const { id, works } of buildings)
    if (works)
      list.push({
        kind: 'works',
        building: id,
        until: works.ready,
        after: (copy) => {
          copy.buildings = copy.buildings.map((one) =>
            one.id === id ? { ...one, level: works.level, works: null } : one,
          );
        },
      });
  const centre = centreOf(company);
  if (centre && centre.step !== 0)
    list.push({ kind: 'centre', until: centre.ready, after: nothing });
  const nextPlace = Math.min(
    ...Object.values(hangarOf(company).places ?? {}).filter((day) => day > company.day),
  );
  if (nextPlace < Infinity) list.push({ kind: 'place', until: nextPlace, after: nothing });
  list.push(...plannedAtMars(company));
  // The first time that a job is late, the client asks what should happen now.
  for (const { type, about, day: until } of calendar)
    if (type === 'deadline') {
      const job = contracts.find(({ id }) => id === about);
      if (job?.stage === 'signed' && !job.extended)
        list.push({ kind: 'deadline', contract: about, until, after: nothing, stops: true });
    }
  // The end of a month can empty the bank, or bring what the next step costs.
  let before = company.money;
  for (const { day: until, money } of forecast(company)) {
    const change = money - before;
    before = money;
    list.push({ kind: 'money', until, after: (copy) => void (copy.money += change) });
  }
  const visit = taxDay(company);
  if (visit !== null) list.push({ kind: 'mayor', until: visit, after: payMayor });
  const letter = calendar.find(({ type }) => type === 'tax-letter')?.day;
  if (letter !== undefined && company.money > TAX.free)
    list.push({
      kind: 'mayor',
      until: letter + TAX.notice - WARNING,
      after: nothing,
      stops: true,
    });
  return list.toSorted((a, b) => a.until - b.until);
}

/** What comes from the planets. Whatever calls or arrives needs the player. */
function plannedAtMars(company: Company): Planned[] {
  const { calendar, mars } = company;
  if (!mars) return [];
  const list = calendar.flatMap(({ type, about, day: until }): Planned[] => {
    switch (type) {
      case 'mars-swing':
      case 'mars-trouble':
      case 'mars-arrives':
        return [{ kind: 'voyage', voyage: about, until, after: nothing, stops: true }];
      case 'mars-window': {
        const waits = launchClosed(company, hangarOf(company).rocket?.job ?? null) !== null;
        const after = (copy: Company) => void (copy.day = until);
        return [
          { kind: 'window', until, after, ...((waits || mars.kept?.length) && { stops: true }) },
        ];
      }
      case 'europa-joins':
      case 'europa-go':
      case 'europa-mars':
      case 'europa-earth':
      case 'europa-cold':
      case 'europa-jupiter':
      case 'europa-back':
        return [{ kind: 'europa', until, after: nothing, stops: true }];
      case 'mars-yard':
        return [{ kind: 'yard', until, after: nothing, stops: true }];
      case 'mars-picture':
        return [{ kind: 'picture', until, after: nothing, stops: true }];
      default:
        return [];
    }
  });
  const until = buildDay(company);
  return until === null
    ? list
    : [...list, { kind: 'planets', until, after: (copy) => void (copy.day = until) }];
}

/** Something new, even if it leaves nothing to do. */
const WORTH_IT: readonly WaitKind[] = [
  'works',
  'centre',
  'place',
  'research',
  'own-rocket',
  'firing',
  'rolling',
  'voyage',
  'window',
  'planets',
  'yard',
  'picture',
  'europa',
];

/**
 * What everybody is waiting for, and until when: the first planned thing after which the player has
 * something to do. If none of them leaves anything to do, it is the next building or idea. Only
 * promised dates count, so it never gives away a delay that has not happened yet. Null if nothing
 * is coming, or if there is something to do today.
 */
export function waitNow(company: Company): Wait | null {
  if (!isWaiting(company)) return null;
  const list = planned(company);
  const copy = { ...company };
  const needed = list.find(({ after, stops }) => {
    after(copy);
    return stops || copy.money < 0 || !isWaiting(copy);
  });
  const next = needed ?? list.find(({ kind }) => WORTH_IT.includes(kind));
  if (!next) return null;
  const { after: _after, stops: _stops, ...what } = next;
  return { ...what, days: Math.max(0, next.until - company.day) };
}

/**
 * Work that somebody does right now. What Mars waits for, or else the one that ends first, or null
 * if nobody does any.
 */
export function workNow(company: Company): Wait | null {
  const list = planned(company).filter(({ kind }) => WORK.includes(kind));
  const idea = marsNeeds(company)?.idea;
  const next =
    list.find(({ technology }) => technology !== undefined && technology === idea) ?? list[0];
  if (!next) return null;
  const { after: _after, stops: _stops, ...what } = next;
  return { ...what, days: Math.max(0, next.until - company.day) };
}
const WORK: readonly WaitKind[] = [...WORTH_IT, 'making', 'testing', 'rocket'];

/** Days of the present wait, or null if there is none. */
export const waitLeft = (company: Company): number | null => waitNow(company)?.days ?? null;

/** Whether the thing that somebody waited for is still to come. */
export function stillComing(company: Company, wait: Wait): boolean {
  switch (wait.kind) {
    case 'making':
      return company.crafts.some(
        ({ id, stage }) => id === wait.craft && (stage === 'parts' || stage === 'assembly'),
      );
    case 'testing':
      return company.crafts.some(({ id, stage }) => id === wait.craft && stage === 'testing');
    case 'rocket':
      return company.crafts.some(({ id, stage }) => id === wait.craft && stage === 'waiting');
    case 'own-rocket':
    case 'firing':
    case 'rolling': {
      const { rocket } = hangarOf(company);
      return rocket !== null && rocket.id === wait.rocket && AT_WORK[rocket.stage] === wait.kind;
    }
    case 'research':
      return wait.technology !== undefined && isRunning(company, wait.technology);
    case 'works':
      return company.buildings.some(({ id, works }) => id === wait.building && works !== null);
    case 'centre':
    case 'place':
    case 'deadline':
    case 'money':
    case 'mayor':
    case 'window':
    case 'planets':
    case 'yard':
    case 'picture':
      return company.day < wait.until;
    case 'europa':
      return company.day < wait.until && !europaAsks(company);
    case 'voyage':
      return company.day < wait.until && !marsAsks(company);
  }
}

/** Whether an advertisement can be offered: no skip is left, and there is a long wait to skip. */
export const adWorth = (company: Company): boolean =>
  skipsOf(company) < 1 && (waitLeft(company) ?? 0) >= SKIPS.worthAd;

/** News that can be told after a skip. If it leaves something to do, the wait is over anyway. */
const NEWS = ['building-ready', 'research-done', 'tax-letter', 'tax-paid', 'tax-gift'];
export const canWait = ({ kind }: Notice): boolean => NEWS.includes(kind);

/**
 * Whether everybody looks at Mars: the rover is on its way to the next picture, or a craft calls.
 * Until that has been seen, nobody at home comes with anything that could wait.
 */
export const looksAtMars = (company: Company): boolean => {
  const drive = company.mars?.drive;
  return (
    (!!drive && !drive.end && (drive.until !== null || drive.unseen === true)) ||
    europaAsks(company) ||
    company.europa?.stage === 'tour' ||
    callOf(company) !== null ||
    landingOf(company) !== null
  );
};
/** What is told even then: Mars itself, the end of a chapter, and whatever has a date. */
const NOW = /^(mars-|europa-|milestone-|deadline-|tax-|flight-|money-)/;
export const holds = (company: Company, { kind }: Notice): boolean =>
  looksAtMars(company) && !NOW.test(kind);

/** Letters that ask for nothing. In chapter 4 one a month is enough to read. */
const LETTERS = ['mars-dust', 'mars-stored', 'moon-letter', 'landing-place', 'astronaut-hurt'];
const MONTH = 30;
/** What nobody has to hear of when it is two months old. */
const OLD_NEWS =
  /^(tax|deadline|orbital|astronaut|moment|building|research|landing|moon)-|^moment$/;
/** The letters that come too soon after another one. They only stand on Toni's card. */
export function tooManyLetters(company: Company): ReadonlySet<number> {
  const over = new Set<number>();
  if (chapterOf(company) < 4) return over;
  // Nobody reads the mail of years after a long sleep beside the ship.
  if (['way', 'tour', 'over'].includes(company.europa?.stage ?? ''))
    for (const { id, kind, day } of company.notices)
      if (day < company.day - 2 * MONTH && OLD_NEWS.test(kind)) over.add(id);
  let last = -Infinity;
  for (const { id, kind, day, stop } of company.notices)
    if (stop && LETTERS.includes(kind)) {
      if (day < last + MONTH) over.add(id);
      else last = day;
    }
  return over;
}

/**
 * News from a skip that nobody has to read after it. New ideas are always told. A building can be
 * seen on the land, so only the last one is told, and only if there is no other news.
 */
export function notWorthTelling(alerts: readonly Notice[]): number[] {
  const last = alerts.at(-1);
  return alerts
    .filter(({ kind, id }) => {
      if (kind !== 'building-ready') return false;
      return id !== last?.id || alerts.some((one) => one.kind !== 'building-ready');
    })
    .map(({ id }) => id);
}
