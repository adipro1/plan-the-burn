import {
  PADS,
  ROCKET_JOBS,
  ROCKET_WORK,
  SPACE,
  STAND,
  TEST_PAYLOAD,
} from '../../../data/company/rockets.ts';
import type { RocketGoalKey } from '../../../data/company/rockets.ts';
import type { RocketFlight } from '../../../sim/rocketAscent.ts';
import { flyRocket } from '../../../sim/rocketAscent.ts';
import { planLean } from '../../../sim/rocketSearch.ts';
import { chaptersOf } from '../chapters.ts';
import { book, newId, roll, schedule, tell, tenth } from '../engine.ts';
import type { Change, Handlers } from '../engine.ts';
import { hallLimit, levelOf } from '../land.ts';
import { checkMoney, relieve } from '../money.ts';
import { careful, strength } from '../people.ts';
import { checkGoals, famousRockets } from '../records.ts';
import { knows } from '../research.ts';
import type { Company, TestStrength } from '../state.ts';
import { bodyOf, checkRocket, goalOf, priceOfRocket } from './design.ts';
import type { RocketMeans, RocketPlan, RocketProblem } from './design.ts';
import { rocketChance, rocketRisks, showFaults, throwFaults } from './faults.ts';
import type { RocketExperience } from './faults.ts';
import { chapterOf, hangarOf } from './hangar.ts';
import type { BuiltRocket, Hangar, RocketReport } from './hangar.ts';
import { fire, learnFrom, standOffer } from './stand.ts';
import type { StandOffer } from './stand.ts';

/** Joins the rockets with the money, the calendar and the people of the agency. */

const KEPT_REPORTS = 20;

/** The hangar of a copy that may be changed. */
function open(company: Company): Hangar {
  company.hangar = hangarOf(company);
  return company.hangar;
}

/** Whether chapter 1 has ended, so that the next one can begin. */
export const canBeginRockets = (company: Company): boolean =>
  chapterOf(company) === 1 && chaptersOf(company)[0]?.state === 'done';

/** The player turns the page. Until then nothing of chapter 2 is in the way. */
export const beginRockets = (): Change => (company) => {
  if (chapterOf(company) !== 1) return 'chapter-already-open';
  if (!canBeginRockets(company)) return 'chapter-not-open';
  company.chapter = 2;
  open(company);
  return null;
};

export const meansOf = (company: Company): RocketMeans => ({
  knows: (technology) => knows(company, technology),
  // It can be planned and built while the builders are still at work on the pad.
  pad: Math.max(
    0,
    ...company.buildings.map(({ kind, level, works }) =>
      kind === 'pad' ? (works?.level ?? level) : 0,
    ),
  ) as RocketMeans['pad'],
  hall: hallLimit(company),
});

const keyOf = (plan: RocketPlan): string => JSON.stringify(plan);

export const experienceOf = (company: Company, plan: RocketPlan): RocketExperience => {
  const { engines, flown } = hangarOf(company);
  return { engines, flown: flown[keyOf(plan)] ?? 0 };
};

/** What a flight is for: a job, or a test flight that only wants to know how high it gets. */
export interface RocketTask {
  readonly goal: RocketGoalKey;
  /** km, or 0 if every height is a success. */
  readonly height: number;
  readonly payload: number;
  readonly pay: number;
}
export function taskOf(company: Company, job: string | null): RocketTask {
  const info = job === null ? undefined : ROCKET_JOBS[job];
  if (job === null || !info) return { goal: 'height', height: 0, payload: TEST_PAYLOAD, pay: 0 };
  const { goal, height, payload, pay, again } = info;
  return { goal, height, payload, pay: (hangarOf(company).jobs[job] ?? 0) > 0 ? again : pay };
}

/** The jobs that somebody would give the agency now. */
export const rocketJobs = (company: Company): string[] =>
  chapterOf(company) < 2
    ? []
    : Object.keys(ROCKET_JOBS).filter(
        (key) => hangarOf(company).reports.length >= (ROCKET_JOBS[key]?.after ?? Infinity),
      );

/** The first flight of all is quiet: nothing breaks by chance. A wrong design still fails. */
const isFirst = (company: Company): boolean => hangarOf(company).reports.length === 0;

const risksOf = (company: Company, plan: RocketPlan) =>
  isFirst(company) ? [] : rocketRisks(plan, experienceOf(company, plan), careful(company));

/** The chance of a design before it is built, as a range. */
export function designChance(
  company: Company,
  plan: RocketPlan,
  job: string | null,
): readonly [low: number, high: number] {
  const { goal, payload, height } = taskOf(company, job);
  if (flightOf(plan, payload, goal).flight.highest < height) return [0, 0];
  return rocketChance(plan, payload, goal, risksOf(company, plan));
}

export function buildingDays(company: Company, plan: RocketPlan): number {
  const engines = plan.stages.reduce((sum, { count }) => sum + count, 0);
  const { base, stage, engine, least } = ROCKET_WORK;
  const work = base + stage * plan.stages.length + engine * engines;
  return Math.max(least, Math.ceil(work / Math.max(0.3, strength(company, 'assembly'))));
}

/** What keeps the agency from building this rocket, the first thing to solve in front. */
export const problemsOf = (
  company: Company,
  plan: RocketPlan,
  job: string | null,
): RocketProblem[] => {
  const { goal, payload } = taskOf(company, job);
  return checkRocket(plan, payload, goal, meansOf(company));
};

export const saveRocketDraft =
  (draft: Hangar['draft']): Change =>
  (company) => {
    if (chapterOf(company) < 2) return 'chapter-not-open';
    open(company).draft = draft;
    return null;
  };

export function buildRocket(name: string, plan: RocketPlan, job: string | null): Change {
  return (company) => {
    if (chapterOf(company) < 2) return 'chapter-not-open';
    const hangar = open(company);
    if (hangar.rocket) return 'rocket-in-hall';
    if (job !== null && !rocketJobs(company).includes(job)) return 'no-such-job';
    if (levelOf(company, 'hall') === 0) return 'needs-hall';
    const [problem] = problemsOf(company, plan, job);
    if (problem) return `rocket-${problem.problem}`;
    const price = priceOfRocket(plan).total;
    if (company.money < price) return 'not-enough-money';
    const { goal, payload } = taskOf(company, job);
    const until = company.day + buildingDays(company, plan);
    const id = newId(company);
    hangar.rocket = {
      id,
      name: name.trim(),
      plan,
      goal,
      payload,
      job,
      stage: 'building',
      until,
      risks: risksOf(company, plan),
      faults: [],
      cost: price,
    };
    hangar.draft = { name: name.trim(), plan, job };
    book(company, 'rockets', -price);
    schedule(company, until, 'rocket-built', id);
    return null;
  };
}

/** Brings the finished rocket to the pad. */
export const rollOut = (): Change => (company) => {
  const { rocket } = open(company);
  if (rocket?.stage !== 'ready') return 'rocket-not-ready';
  if (levelOf(company, 'pad') === 0) return 'rocket-no-pad';
  rocket.stage = 'rolling';
  rocket.until = company.day + ROCKET_WORK.roll;
  schedule(company, rocket.until, 'rocket-on-pad', rocket.id);
  return null;
};

/** More than two firings teach nothing new about one rocket. */
const MOST_FIRINGS = 2;

/**
 * Why the engines of the finished rocket cannot be fired now, or null. The stand comes with the
 * launch pad. The first rocket of all needs none, because nothing breaks in it by chance.
 */
export function standClosed(company: Company): string | null {
  const { rocket } = hangarOf(company);
  if (levelOf(company, 'pad') === 0) return 'no-stand';
  if (isFirst(company)) return 'first-flight';
  if (rocket?.stage !== 'ready') return 'rocket-not-ready';
  return (rocket.firings?.length ?? 0) >= MOST_FIRINGS ? 'fired-enough' : null;
}

/** What it costs to fire all engines of the first stage together, or null while that is closed. */
export function firingOffer(company: Company): StandOffer | null {
  const { rocket } = hangarOf(company);
  return rocket && standClosed(company) === null
    ? standOffer(rocket.plan, { stage: 0, how: 'normal' })
    : null;
}

/**
 * Fires the engines on the stand. All dice are thrown here. What is found is mended, and an engine
 * that blew up is replaced: that takes more days and money, but the rocket is still there.
 */
export function fireEngines(how: TestStrength): Change {
  return (company) => {
    const closed = standClosed(company);
    if (closed) return closed;
    const hangar = open(company);
    const { rocket } = hangar;
    const offer = firingOffer(company);
    if (!rocket || !offer) return 'rocket-not-ready';
    if (company.money < offer.price) return 'not-enough-money';
    const fired = fire(rocket.plan, rocket.faults, { stage: 0, how }, () => roll(company));
    if (!fired) return 'rocket-not-ready';
    const { end, at, found, broke, price, days } = fired.result;
    rocket.faults = fired.faults;
    const firing = { how, end, at, found: found.map(({ kind }) => kind), broke, price, days };
    rocket.firings = [...(rocket.firings ?? []), firing];
    rocket.unread = true;
    rocket.cost += price;
    const engine = rocket.plan.stages[0]?.engine;
    if (engine !== undefined)
      hangar.engines[engine] = learnFrom(hangar.engines[engine], fired.result);
    rocket.stage = 'firing';
    rocket.until = company.day + days;
    book(company, 'rockets', -price);
    checkMoney(company);
    schedule(company, rocket.until, 'rocket-fired', rocket.id);
    return null;
  };
}

/** The player has read what the last firing has shown. */
export const readFiring = (): Change => (company) => {
  delete open(company).rocket?.unread;
  return null;
};

/** What the player can expect of the finished rocket, with all that its firings have shown. */
export function chanceOfRocket(
  { plan, payload, goal, job, risks, firings = [] }: BuiltRocket,
  /** One more firing that the player thinks about. */
  more?: TestStrength,
): readonly [low: number, high: number] {
  const height = ROCKET_JOBS[job ?? '']?.height ?? 0;
  if (flightOf(plan, payload, goal).flight.highest < height) return [0, 0];
  const all = [...firings.map(({ how }) => how), ...(more ? [more] : [])];
  const missed = all.reduce((left, how) => left * (1 - STAND.finds[how]), 1);
  return rocketChance(plan, payload, goal, risks, ({ test, stage }) =>
    test === 'firing' && stage === 0 ? 1 - missed : 0,
  );
}

/** What the people at the pad cost for one launch, M. */
export const crewPrice = (company: Company): number => {
  const level = levelOf(company, 'pad');
  return level === 0 ? 0 : PADS[level].crew;
};

function flightOf(plan: RocketPlan, payload: number, goal: RocketGoalKey) {
  return planLean(bodyOf(plan, payload), goalOf(goal));
}

/**
 * The player says go. All dice are thrown here, and the calculated flight decides everything else.
 * The interface shows it first with `flightOfReport` and lets the result count afterwards.
 */
export const launchRocket = (): Change => (company) => {
  const hangar = open(company);
  const { rocket } = hangar;
  if (rocket?.stage !== 'pad') return 'rocket-not-on-pad';
  if (company.money < crewPrice(company)) return 'not-enough-money';
  const { id, name, plan, goal, payload, job } = rocket;
  const body = bodyOf(plan, payload);
  const { lean } = flightOf(plan, payload, goal);
  const failures = showFaults(rocket.faults, () => roll(company));
  const flight = flyRocket(body, goalOf(goal), lean, { failures });
  const task = taskOf(company, job);
  const success = flight.delivered && flight.highest >= task.height;
  const pay = success ? tenth(task.pay) : 0;
  const crew = crewPrice(company);
  const report: RocketReport = {
    id,
    day: company.day,
    name,
    plan,
    goal,
    payload,
    job,
    lean,
    failures,
    end: flight.end,
    highest: flight.highest,
    success,
    record: flight.highest > hangar.highest,
    pay,
    cost: rocket.cost + crew,
  };
  hangar.rocket = null;
  hangar.reports = [...hangar.reports, report];
  hangar.unread = id;
  hangar.highest = Math.max(hangar.highest, flight.highest);
  if (flight.end === 'orbit') hangar.orbits += 1;
  for (const engine of new Set(plan.stages.map((one) => one.engine))) {
    const known = hangar.engines[engine] ?? { fired: 0, exploded: 0, flown: 0 };
    hangar.engines[engine] = { ...known, flown: known.flown + 1 };
  }
  if (success) {
    hangar.flown[keyOf(plan)] = (hangar.flown[keyOf(plan)] ?? 0) + 1;
    if (job !== null) hangar.jobs[job] = (hangar.jobs[job] ?? 0) + 1;
  }
  book(company, 'rockets', -crew);
  book(company, 'contract', pay);
  relieve(company);
  checkGoals(company);
  const famous = famousRockets(company);
  const { length } = hangar.reports;
  hangar.reports = hangar.reports.filter(
    (one, i) => i >= length - KEPT_REPORTS || famous.includes(one),
  );
  return null;
};

/** The player has read what came of the last flight. */
export const readReport = (): Change => (company) => {
  delete open(company).unread;
  return null;
};
/** The flight whose card was still open, or null. */
export const unreadReport = (company: Company): RocketReport | null => {
  const { unread, reports } = hangarOf(company);
  const last = reports.at(-1);
  return unread !== undefined && last?.id === unread ? last : null;
};

/** The same flight once more, with its whole path, for the picture. */
export const flightOfReport = ({
  plan,
  payload,
  goal,
  lean,
  failures,
}: RocketReport): RocketFlight =>
  flyRocket(bodyOf(plan, payload), goalOf(goal), lean, { failures, record: true });

/** Whether this flight was the first of all to reach space. */
export function firstInSpace(company: Company, report: RocketReport): boolean {
  const { reports } = hangarOf(company);
  return (
    report.highest >= SPACE &&
    report.record &&
    reports.every(({ id, highest }) => id === report.id || highest < SPACE)
  );
}

export const reachedSpace = (company: Company): boolean => hangarOf(company).highest >= SPACE;

export const rocketHandlers: Handlers = {
  'rocket-built'(company, id) {
    const { rocket } = open(company);
    if (rocket?.id !== id) return;
    rocket.stage = 'ready';
    rocket.until = null;
    rocket.faults = throwFaults(rocket.risks, () => roll(company));
    tell(company, 'rocket-built', { name: rocket.name }, true);
  },
  'rocket-fired'(company, id) {
    const { rocket } = open(company);
    if (rocket?.id !== id) return;
    rocket.stage = 'ready';
    rocket.until = null;
    tell(company, 'rocket-fired', { name: rocket.name }, true);
  },
  'rocket-on-pad'(company, id) {
    const { rocket } = open(company);
    if (rocket?.id !== id) return;
    rocket.stage = 'pad';
    rocket.until = null;
    tell(company, 'rocket-on-pad', { name: rocket.name }, true);
  },
};
