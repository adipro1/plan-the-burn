import {
  AFTER_LOSS,
  FIRST_ORBIT,
  GEAR_AGAIN,
  HIGHEST_OWN_SATELLITE,
  HOME_LATITUDE,
  LAST_JOB,
  PADS,
  PAD_FOR_PEOPLE,
  ROCKET_ADVANCE,
  ROCKET_AGAIN,
  ROCKET_CHECK,
  ROCKET_GOALS,
  ROCKET_JOBS,
  ROCKET_PARTIAL,
  ROCKET_WORK,
  SHARED_RIDE,
  SPACE,
  STAND,
  TEST_PAYLOAD,
} from '../../../data/company/rockets.ts';
import type { RocketGoalKey, RocketJobInfo } from '../../../data/company/rockets.ts';
import { ROCKET_FAULTS } from '../../../data/company/rockets.ts';
import { CREW_JOBS, DUMMY_FOR, REFIT } from '../../../data/company/capsules.ts';
import { GUEST_JOB, STATION_JOBS } from '../../../data/company/orbital.ts';
import { SEATS } from '../../../data/company/seats.ts';
import { findMission } from '../../../data/company/missions.ts';
import type { RocketFlight } from '../../../sim/rocketAscent.ts';
import { flyRocket } from '../../../sim/rocketAscent.ts';
import { planLean } from '../../../sim/rocketSearch.ts';
import { chaptersOf } from '../chapters.ts';
import { book, newId, roll, schedule, tell, tenth } from '../engine.ts';
import type { Change, Handlers } from '../engine.ts';
import { hallLimit, levelOf } from '../land.ts';
import { restOf } from '../contracts.ts';
import { findDesign, massOf } from '../design.ts';
import { addFame } from '../fame.ts';
import { landOwn } from '../flight.ts';
import { checkMoney, relieve } from '../money.ts';
import { halfOfJob } from '../../../data/company/europa.ts';
import { kindOfJob } from '../../../data/company/mars.ts';
import { flightsStopped } from '../astronauts/crew.ts';
import { europaWants, halfUp, shipLoad } from '../europa/agency.ts';
import { buildClosed, launchClosed, leaveEarth, loadOf, marsWants } from '../mars/agency.ts';
import { onGround, stationFlown, stationWants } from '../orbital/station.ts';
import { careful, strength } from '../people.ts';
import { checkGoals, famousRockets } from '../records.ts';
import { knows } from '../research.ts';
import type { Company, Craft, TestStrength } from '../state.ts';
import type { ComebackChoice } from './comeback.ts';
import { bodyOf, checkRocket, goalOf, measureRocket, priceOfRocket, thrownAway } from './design.ts';
import type { RocketMeans, RocketPlan, RocketProblem } from './design.ts';
import { rocketChance, rocketRisks, showFaults, throwFaults } from './faults.ts';
import type { RocketExperience } from './faults.ts';
import { chapterOf, hangarOf } from './hangar.ts';
import type { BuiltRocket, Hangar, RocketPhase, RocketReport } from './hangar.ts';
import { answeredBack, comingBack, endOfBack, fitted, placeHandlers, stageFor } from './again.ts';
import { daysAgain, priceAgain, riskOf } from './again.ts';
import type { StageUse } from './again.ts';
import { capsuleFor, capsuleMass, capsuleOf } from './capsule.ts';
import type { CapsuleDesign } from './capsule.ts';
import { bookCrew, crewChoices, endCrew, liftOf, planOfCompany } from './crewFlight.ts';
import type { CrewChoice } from './crewFlight.ts';
import { endHome, homeChoices, planHome } from './home.ts';
import type { HomeChoice } from './home.ts';
import { endMeet, meetChoices, planMeet } from './meet.ts';
import type { MeetChoice } from './meet.ts';
import { endMoon, moonChoices, planMoon } from './moon.ts';
import {
  bookMoonwalk,
  endMoonwalk,
  isMoonwalkAnswer,
  moonwalkChoices,
  moonwalkOf,
} from './moonwalk.ts';
import { isFull, letStrangerIn, seatClosed, sellSeats } from './seats.ts';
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

// The way up is the same, whether its first stage comes back or not.
const keyOf = (plan: RocketPlan): string => JSON.stringify(thrownAway(plan));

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
  /** M for this flight in all. A part of it may have been paid when the building began. */
  readonly pay: number;
  /** It is a crew capsule, which needs no nose around it. */
  readonly capsule?: true;
}

/** The job of a rocket that carries a satellite of the player's own, in place of a rented seat. */
export const craftJob = (craft: number): string => `craft-${String(craft)}`;
/** The satellite that such a job is about, or null. */
export const craftOfJob = (job: string | null): number | null =>
  job?.startsWith('craft-') ? Number(job.slice('craft-'.length)) : null;

const missionOf = (company: Company, craft: Craft): string | undefined =>
  company.contracts.find(({ id, stage }) => id === craft.contract && stage === 'signed')?.mission;

/** Satellites that can ride on an own rocket: they are being made or ready, and somebody waits for them. */
export const craftsToCarry = (company: Company): Craft[] =>
  chapterOf(company) < 2
    ? []
    : company.crafts.filter((craft) => {
        const mission = missionOf(company, craft);
        return (
          ['parts', 'assembly', 'testing', 'ready'].includes(craft.stage) &&
          mission !== undefined &&
          findMission(mission).altitude <= HIGHEST_OWN_SATELLITE
        );
      });

/** kg of a satellite with its fuel and what its client brings along. */
function massOfCraft(company: Company, craft: Craft): number {
  const mission = company.contracts.find(({ id }) => id === craft.contract)?.mission;
  const design = findDesign(company, craft.design);
  if (!design) return 0;
  return Math.ceil(massOf(design, mission === undefined ? undefined : findMission(mission).cargo));
}
export function taskOf(company: Company, job: string | null): RocketTask {
  const craft = company.crafts.find(({ id }) => id === craftOfJob(job));
  if (craft) {
    const contract = company.contracts.find(({ id }) => id === craft.contract);
    const pay = contract?.stage === 'signed' ? tenth(restOf(company, contract)) : 0;
    return { goal: 'high', height: 0, payload: massOfCraft(company, craft), pay };
  }
  const info = job === null ? undefined : ROCKET_JOBS[job];
  if (job === null || !info) return { goal: 'height', height: 0, payload: TEST_PAYLOAD, pay: 0 };
  const { goal, height } = info;
  const capsule = capsuleFor(company, job);
  const payload = capsule
    ? withCapsule(job, capsule)
    : ((loadOf(company, job) ?? shipLoad(company, job))?.payload ?? info.payload);
  const pay = payOfJob(company, job, info);
  return { goal, height, payload, pay, ...(capsule && { capsule: true }) };
}

/** kg on top of the rocket. A capsule for the Moon has a ship and a stage below it, which weigh the rest. */
const withCapsule = (job: string | null, capsule: CapsuleDesign): number =>
  ROCKET_JOBS[job ?? '']?.phase === 'moonwalk'
    ? (ROCKET_JOBS[job ?? '']?.payload ?? 0)
    : capsuleMass(capsule);

const doneOf = (company: Company, job: string): number => hangarOf(company).jobs[job] ?? 0;

/** The first flights of a job pay in full. Whoever asks for the same later pays less every time. */
function payOfJob(
  company: Company,
  job: string,
  { pay, again, flights, steady }: RocketJobInfo,
): number {
  const repeats = doneOf(company, job) - flights;
  if (repeats < 0) return pay;
  if (steady) return again;
  // Weather balloons are cheap enough already.
  const worth = again > 2 ? Math.max(ROCKET_AGAIN.least, ROCKET_AGAIN.each ** repeats) : 1;
  return tenth(again * worth);
}

/** Whether a job has been done as often as its first client wanted. */
export const jobDone = (company: Company, job: string): boolean =>
  job === FIRST_ORBIT
    ? hangarOf(company).orbits > 0
    : doneOf(company, job) >= (ROCKET_JOBS[job]?.flights ?? Infinity);

/** What the client of a rocket job needs from the agency, for the list of jobs. */
export interface RocketJobState {
  readonly key: string;
  /** `open` can be flown now, `locked` waits for technologies. Later ones are not in the list. */
  readonly state: 'open' | 'locked';
  /** Technologies that are missing. */
  readonly missing: readonly string[];
  /** Good flights so far, and until it is done. */
  readonly done: number;
  readonly flights: number;
  /** It was done before, and somebody else wants the same. */
  readonly again: boolean;
}

/** Everything that somebody would give the agency now, and what it does not know enough for yet. */
export function rocketJobBoard(company: Company): RocketJobState[] {
  if (chapterOf(company) < 2) return [];
  return Object.entries(ROCKET_JOBS).flatMap(([key, info]) => {
    if ((info.chapter ?? 2) > chapterOf(company)) return [];
    const forStation = Object.hasOwn(STATION_JOBS, key);
    if (forStation && !stationWants(company, key)) return [];
    if (kindOfJob(key) && !marsWants(company, key)) return [];
    if (halfOfJob(key) && !europaWants(company, key)) return [];
    // The station never has enough of it.
    const again = !forStation && !kindOfJob(key) && jobDone(company, key);
    if (hangarOf(company).reports.length < info.flown) return [];
    if (!info.after.every((before) => jobDone(company, before))) return [];
    if (info.either.length > 0 && !info.either.some((one) => jobDone(company, one))) return [];
    if (again && info.again === 0 && key !== SHARED_RIDE) return [];
    const missing = info.needs.filter((technology) => !knows(company, technology));
    const done = doneOf(company, key);
    const state = missing.length > 0 ? 'locked' : 'open';
    return [{ key, state, missing, done, flights: info.flights, again }];
  });
}

/** The jobs that the agency could fly now. */
export const rocketJobs = (company: Company): string[] =>
  rocketJobBoard(company).flatMap(({ key, state }) => (state === 'open' ? [key] : []));

/** Whether a rocket can be built for this now: a job, an own satellite, or a test flight. */
export function canFlyFor(company: Company, job: string | null): boolean {
  const craft = craftOfJob(job);
  if (craft !== null) return craftsToCarry(company).some(({ id }) => id === craft);
  return job === null || rocketJobs(company).includes(job);
}

const cents = (amount: number) => Math.round(amount * 100) / 100;

/** The first flight of all is quiet: nothing breaks by chance. A wrong design still fails. */
const isFirst = (company: Company): boolean => hangarOf(company).reports.length === 0;

const risksOf = (company: Company, plan: RocketPlan, job: string | null) => {
  if (isFirst(company)) return [];
  const twice = AFTER_LOSS.stays ** Math.min(AFTER_LOSS.most, lossesInARow(company, job));
  const risks = rocketRisks(plan, experienceOf(company, plan), careful(company) * twice);
  // A crew capsule flies without a cover around it, so none can jam.
  return CREW_JOBS[job ?? ''] ? risks.filter(({ kind }) => kind !== 'stuck-halves') : risks;
};

/** The chance of a design before it is built, as a range. */
export function designChance(
  company: Company,
  plan: RocketPlan,
  job: string | null,
  use: StageUse = 'new',
): readonly [low: number, high: number] {
  const { goal, payload, height } = taskOf(company, job);
  if (flightOf(plan, payload, goal).flight.highest < height) return [0, 0];
  const checked = checkOf(company);
  const risks = riskOf(risksOf(company, plan, job), stageFor(company, plan, use));
  return rocketChance(plan, payload, goal, risks, ({ test }) => (test === 'firing' ? 0 : checked));
}

/** Flights for a job that went wrong since the last good one. */
export function lossesInARow(company: Company, job: string | null): number {
  const flights = hangarOf(company).reports.filter((one) => one.job === job);
  return flights.length - 1 - flights.findLastIndex(({ success }) => success);
}

/** Share of the shaking and vacuum faults that the agency finds while it builds. */
const checkOf = (company: Company): number => ROCKET_CHECK[levelOf(company, 'tests')];

/** What the crew builds besides the rocket. The second time the drawings are there already. */
function gearFor(company: Company, job: string | null): { price: number; days: number } {
  const gear =
    job === null
      ? null
      : (loadOf(company, job) ?? shipLoad(company, job) ?? ROCKET_JOBS[job]?.gear);
  if (job === null || !gear) return { price: 0, days: 0 };
  // Every piece of the telescope is another one, so it is only the same after the last of them.
  const same = hangarOf(company).paid?.[job] !== undefined || jobDone(company, job);
  const share = same ? GEAR_AGAIN : 1;
  return { price: tenth(gear.price * share), days: Math.round(gear.days * share) };
}

/** Days for what the crew builds beside the rocket, today. No rocket for the job is ready before. */
export const gearDays = (company: Company, job: string | null): number =>
  gearFor(company, job).days;
/** Why a rocket for this job should not be begun today, if it takes so many days. */
export const tooEarly = (
  company: Company,
  job: string | null,
  days = gearDays(company, job),
): string | null => buildClosed(company, job, company.day + days);

/** What the building of a rocket for a job costs, M. */
export interface RocketBill {
  readonly rocket: number;
  /** What the crew builds besides it: a capsule, a tug, a station. */
  readonly gear: number;
  readonly total: number;
  /** What the client pays when the building begins. After a loss nobody pays that again. */
  readonly advance: number;
}
export function billOf(
  company: Company,
  plan: RocketPlan,
  job: string | null,
  use: StageUse = 'new',
): RocketBill {
  const again = stageFor(company, plan, use);
  const rocket = again ? priceAgain(plan, again, use) : priceOfRocket(plan).total;
  const { gear, advance } = gearBill(company, job);
  return { rocket, gear, total: cents(rocket + gear), advance };
}
/** The part of the bill that is the same for every rocket. */
export function gearBill(
  company: Company,
  job: string | null,
): Pick<RocketBill, 'gear' | 'advance'> {
  const { price: gear } = gearFor(company, job);
  const paid = job !== null && hangarOf(company).paid?.[job] !== undefined;
  const info = job === null ? undefined : ROCKET_JOBS[job];
  const first = info?.advance ?? (gear > 0 ? ROCKET_ADVANCE : 0);
  const part = paid ? (info?.second ?? 0) : first;
  const advance = part > 0 ? tenth(taskOf(company, job).pay * part) : 0;
  return { gear, advance };
}

/** Days until the rocket is finished, with everything that the crew builds beside it for the job. */
export function buildingDays(
  company: Company,
  plan: RocketPlan,
  job: string | null = null,
  use: StageUse = 'new',
): number {
  const used = stageFor(company, plan, use);
  const again = used ? daysAgain(plan, used, use) : 0;
  return Math.max(gearFor(company, job).days, daysOfRocket(company, plan), again);
}
function daysOfRocket(company: Company, plan: RocketPlan): number {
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
  const { goal, payload, capsule } = taskOf(company, job);
  const found = checkRocket(plan, payload, goal, meansOf(company), capsule);
  return hasBridge(company, job)
    ? found
    : [...found, { problem: 'needs-bridge', change: 'upgrade-pad' }];
};
/** Whether the pad is good enough for this job, or will be: people have to get up to their hatch. */
const hasBridge = (company: Company, job: string | null): boolean =>
  CREW_JOBS[job ?? ''] === undefined || meansOf(company).pad >= PAD_FOR_PEOPLE;

export const saveRocketDraft =
  (draft: Hangar['draft']): Change =>
  (company) => {
    if (chapterOf(company) < 2) return 'chapter-not-open';
    open(company).draft = draft;
    return null;
  };

export function buildRocket(
  name: string,
  drawn: RocketPlan,
  job: string | null,
  use: StageUse = 'new',
): Change {
  return (company) => {
    if (chapterOf(company) < 2) return 'chapter-not-open';
    const hangar = open(company);
    if (hangar.rocket) return 'rocket-in-hall';
    if (openPhase(company)) return 'rocket-still-flying';
    if (!canFlyFor(company, job)) return 'no-such-job';
    if (levelOf(company, 'hall') === 0) return 'needs-hall';
    // What it keeps for the way back depends on what it carries today.
    const plan = drawn.back ? fitted(company, drawn, taskOf(company, job)) : drawn;
    const used = stageFor(company, plan, use);
    if (use !== 'new' && !used) return 'no-such-stage';
    const [problem] = problemsOf(company, plan, job);
    if (problem) return `rocket-${problem.problem}`;
    const { total, advance } = billOf(company, plan, job, use);
    if (company.money + advance < total) return 'not-enough-money';
    const { goal, payload } = taskOf(company, job);
    const days = buildingDays(company, plan, job, use);
    const until = company.day + days;
    const early = tooEarly(company, job, days);
    if (early) return early;
    const id = newId(company);
    const craft = craftOfJob(job);
    const checked = checkOf(company);
    const capsule = capsuleFor(company, job);
    const rocket: BuiltRocket = {
      id,
      name: name.trim(),
      plan,
      goal,
      payload,
      job,
      stage: 'building',
      until,
      risks: riskOf(risksOf(company, plan, job), used),
      faults: [],
      cost: total,
      ...(craft !== null && { craft }),
      ...(capsule && { capsule }),
      ...(checked > 0 && { checked }),
      ...(used && { used }),
    };
    if (used) hangar.stages = hangar.stages?.filter((one) => one.id !== used.id) ?? [];
    hangar.rocket = rocket;
    hangar.draft = { name: name.trim(), plan, job };
    if (advance > 0 && job !== null) {
      hangar.paid = { ...hangar.paid, [job]: advance };
      book(company, 'contract', advance);
    }
    book(company, 'rockets', -total);
    // Nobody books a seat with somebody who has never been in orbit.
    const orbits = ROCKET_GOALS[goal].kind === 'orbit' && goal !== 'transfer';
    if (orbits && !capsule && hangar.orbits > 0) sellSeats(company, rocket, until);
    schedule(company, until, 'rocket-built', id);
    return null;
  };
}

/** The satellite on board of the rocket in the hall or on the pad. */
const craftOn = (company: Company, rocket: BuiltRocket | null): Craft | undefined =>
  company.crafts.find(({ id }) => id === rocket?.craft);

/** Whether the pad, as it stands today, carries the finished rocket. The builders may still be at work. */
export function padHolds(company: Company): boolean {
  const { rocket } = hangarOf(company);
  const level = levelOf(company, 'pad');
  return (
    !rocket || level === 0 || measureRocket(rocket.plan, rocket.payload).mass <= PADS[level].holds
  );
}

/** Brings the finished rocket to the pad. */
export const rollOut = (): Change => (company) => {
  const { rocket } = open(company);
  if (rocket?.stage !== 'ready') return 'rocket-not-ready';
  if (levelOf(company, 'pad') === 0) return 'rocket-no-pad';
  if (rocket.capsule && levelOf(company, 'pad') < PAD_FOR_PEOPLE) return 'rocket-needs-bridge';
  if (!padHolds(company)) return 'rocket-pad-too-weak';
  const craft = craftOn(company, rocket);
  if (craft && craft.stage !== 'ready') return 'rocket-waits-for-satellite';
  if (craft) craft.stage = 'waiting';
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
  { plan, payload, goal, job, risks, firings = [], checked = 0 }: BuiltRocket,
  /** One more firing that the player thinks about. */
  more?: TestStrength,
): readonly [low: number, high: number] {
  const height = ROCKET_JOBS[job ?? '']?.height ?? 0;
  if (flightOf(plan, payload, goal).flight.highest < height) return [0, 0];
  const all = [...firings.map(({ how }) => how), ...(more ? [more] : [])];
  const missed = all.reduce((left, how) => left * (1 - STAND.finds[how]), 1);
  return rocketChance(plan, payload, goal, risks, ({ test, stage }) =>
    test !== 'firing' ? checked : stage === 0 ? 1 - missed : 0,
  );
}

/** The same chance with one more stranger on board, or null if that one cannot ride along now. */
export function chanceWithSeat(company: Company, key: string): readonly [number, number] | null {
  const { rocket } = hangarOf(company);
  const offer = rocket?.offers?.find((one) => one.key === key);
  if (!rocket || !offer || seatClosed(company, key) !== null) return null;
  return chanceOfRocket({ ...rocket, payload: rocket.payload + offer.mass });
}

/** What the people at the pad cost for one launch, M. */
export const crewPrice = (company: Company): number => {
  const level = levelOf(company, 'pad');
  return level === 0 ? 0 : PADS[level].crew;
};

function flightOf(plan: RocketPlan, payload: number, goal: RocketGoalKey) {
  return planLean(bodyOf(plan, payload), goalOf(goal));
}

/** So many people have to sit in the rocket of the hangar before it can fly. The dummy asks nobody. */
export function seatsToFill(company: Company): number {
  const { rocket } = hangarOf(company);
  const info = CREW_JOBS[rocket?.job ?? ''];
  return rocket?.capsule && info && !info.dummy ? (info.people ?? info.seats) : 0;
}
/** Whether there are enough healthy people for it, and nobody has stopped all flights. */
export const canFillSeats = (company: Company, seats = seatsToFill(company)): boolean =>
  seats === 0 || (flightsStopped(company) === null && onGround(company).length >= seats);

/** Whether the capsule on the finished rocket can still be changed. */
const isOpen = (rocket: BuiltRocket | null): rocket is BuiltRocket =>
  rocket?.capsule !== undefined && (rocket.stage === 'ready' || rocket.stage === 'pad');
/** The capsule of the finished rocket becomes the one on the drawing board, if the rocket can lift it. */
export const refitCapsule = (): Change => (company) => {
  const { rocket } = open(company);
  if (!isOpen(rocket)) return 'rocket-not-ready';
  const capsule = capsuleFor(company, rocket.job);
  if (!capsule || JSON.stringify(capsule) === JSON.stringify(rocket.capsule)) return null;
  if (company.money < REFIT) return 'not-enough-money';
  const payload = withCapsule(rocket.job, capsule);
  if (!flightOf(rocket.plan, payload, rocket.goal).flight.delivered)
    return 'rocket-carries-too-little';
  book(company, 'rockets', -REFIT);
  Object.assign(rocket, { capsule, payload, cost: cents(rocket.cost + REFIT) });
  return null;
};
/** The flight without people that the finished rocket could make first, or null. */
export function dummyInstead(company: Company): string | null {
  const { rocket } = hangarOf(company);
  if (!isOpen(rocket) || !rocket.capsule) return null;
  const job = DUMMY_FOR[rocket.job ?? ''];
  return job !== undefined && !capsuleOf(company).dummy.includes(rocket.capsule.seats) ? job : null;
}
/** The dummy takes the seat. Whoever wanted to go waits for the next rocket. */
export const sendDummy = (): Change => (company) => {
  const { rocket } = open(company);
  const job = dummyInstead(company);
  if (!rocket || !job) return 'rocket-not-ready';
  rocket.job = job;
  return null;
};

/** These people fly. The player has chosen them, and has heard every warning. */
export const boardCrew =
  (people: readonly string[]): Change =>
  (company) => {
    const { rocket } = open(company);
    if (rocket?.stage !== 'pad') return 'rocket-not-on-pad';
    const seats = seatsToFill(company);
    const stopped = seats > 0 ? flightsStopped(company) : null;
    if (stopped) return stopped;
    const fit = onGround(company).map(({ person }) => person);
    if (new Set(people).size !== seats || people.length !== seats) return 'astronaut-seats';
    if (!people.every((one) => fit.includes(one))) return 'astronaut-seats';
    if (needsEscape(company)) return 'guest-needs-escape';
    rocket.crew = [...people];
    return null;
  };

/** Nobody takes a guest along without an escape rocket. The guest's lawyer has asked. */
export const needsEscape = (company: Company): boolean => {
  const { rocket } = hangarOf(company);
  return rocket?.job === GUEST_JOB && rocket.capsule !== undefined && !rocket.capsule.escape;
};

/**
 * The player says go. All dice are thrown here, and the calculated flight decides everything else.
 * The interface shows it first with `flightOfReport` and lets the result count afterwards.
 */
export const launchRocket = (): Change => (company) => {
  const hangar = open(company);
  const { rocket } = hangar;
  if (rocket?.stage !== 'pad') return 'rocket-not-on-pad';
  if (company.money < crewPrice(company)) return 'not-enough-money';
  const people = rocket.crew ?? [];
  if (people.length !== seatsToFill(company)) return 'astronaut-seats';
  if (needsEscape(company)) return 'guest-needs-escape';
  const closed = launchClosed(company, rocket.job);
  if (closed) return closed;
  const { id, name, plan, goal, payload, job, capsule } = rocket;
  const body = bodyOf(plan, payload);
  const { lean } = flightOf(plan, payload, goal);
  const failures = showFaults(rocket.faults, () => roll(company));
  // What comes back begins its own way where the climb was, so that has to be written down.
  const record = plan.back !== undefined || capsule !== undefined;
  const flight = flyRocket(body, goalOf(goal), lean, { failures, record });
  const task = taskOf(company, job);
  const success = flight.delivered && flight.highest >= task.height;
  const crew = crewPrice(company);
  const { seats = [], craft: craftId } = rocket;
  const craft = craftOn(company, rocket);
  const info = job === null ? undefined : ROCKET_JOBS[job];
  const full = success && seats.length > 1 && isFull(rocket);
  const back = plan.back ? comingBack(company, plan, flight, goalOf(goal), rocket.used) : null;
  const refund = success ? 0 : cents(seats.reduce((sum, { pay }) => sum + pay, 0));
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
    pay: 0,
    cost: rocket.cost + crew,
    ...(rocket.firings && { fired: rocket.firings.length }),
    ...(craftId !== undefined && { craft: craftId }),
    ...(seats.length > 0 && { seats }),
    ...(refund > 0 && { refund }),
    ...(full && { full }),
    ...(back && { back }),
    ...(rocket.used && { used: { flights: rocket.used.flights, since: rocket.used.since } }),
    ...(capsule && { capsule, crew: people }),
    // Whoever sits in a capsule has a flight of their own, also when their rocket is gone.
    ...(success && capsule && info?.phase === 'moonwalk'
      ? {
          phase: {
            kind: 'moonwalk' as const,
            plan: moonwalkOf(company, people, () => roll(company), capsule),
            choices: [],
            end: null,
          },
        }
      : capsule && job !== null && !(success && Object.hasOwn(STATION_JOBS, job))
        ? {
            phase: {
              kind: 'crew' as const,
              plan: planOfCompany(
                company,
                job,
                people,
                liftOf(flight, HOME_LATITUDE),
                () => roll(company),
                capsule,
              ),
              choices: [],
              end: null,
            },
          }
        : success &&
          !capsule &&
          info?.phase && { phase: planPhase(company, info, doneOf(company, job ?? '') + 1) }),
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
  if (success) hangar.flown[keyOf(plan)] = (hangar.flown[keyOf(plan)] ?? 0) + 1;
  book(company, 'rockets', -crew);
  book(company, 'contract', -refund);
  if (!success) for (const _ of seats) addFame(company, SEATS.lost);
  else
    hangar.rode = {
      ...hangar.rode,
      ...Object.fromEntries(seats.map(({ key }) => [key, company.day])),
    };
  if (full) addFame(company, SEATS.full);
  if (job !== null && Object.hasOwn(STATION_JOBS, job)) stationFlown(company, job, people, success);
  // With a capsule or another craft to meet, the job is not over yet.
  if (success && job !== null && kindOfJob(job)) leaveEarth(company, job, name);
  else if (success && !report.phase) payJob(company, 1);
  const half = success ? halfOfJob(job) : null;
  if (half) halfUp(company, half);
  if (craft) {
    // Its share of the rocket is what a seat would have been.
    const share = massOfCraft(company, craft) / Math.max(1, payload);
    craft.cost = cents(craft.cost + report.cost * Math.min(1, share));
    landOwn(company, craft.id, success);
  }
  checkGoals(company);
  const famous = famousRockets(company);
  const { length } = hangar.reports;
  hangar.reports = hangar.reports.filter(
    (one, i) => i >= length - KEPT_REPORTS || famous.includes(one),
  );
  checkMoney(company);
  return null;
};

/** They turned round before the Moon. Half of it is paid, and the next try gets only the rest. */
function payForTry(company: Company, share: number): void {
  const hangar = open(company);
  const report = hangar.reports.at(-1);
  if (!report || report.job === null) return;
  const { job } = report;
  const advance = hangar.paid?.[job] ?? 0;
  // Turning back is paid once. Nobody lives from it.
  const before = hangar.reports.some(
    (one) =>
      one !== report &&
      one.job === job &&
      one.phase?.kind === 'moonwalk' &&
      one.phase.end?.outcome === 'partial',
  );
  const sum = before ? advance : Math.max(advance, tenth(taskOf(company, job).pay * share));
  const pay = tenth(sum - advance);
  hangar.paid = { ...hangar.paid, [job]: sum };
  hangar.reports[hangar.reports.length - 1] = {
    ...report,
    pay,
    ...(advance > 0 && { advance }),
  };
  book(company, 'contract', pay);
  relieve(company);
}

/** The last flight has done its job, or a part of it. Its client pays what is still open. */
function payJob(company: Company, share: number, bonus = 0): void {
  const hangar = open(company);
  const report = hangar.reports.at(-1);
  // The client of a satellite pays for the satellite.
  if (!report || report.job === null || craftOfJob(report.job) !== null) return;
  const { job } = report;
  const advance = hangar.paid?.[job] ?? 0;
  const pay = tenth(Math.max(0, taskOf(company, job).pay * share + bonus - advance));
  hangar.jobs[job] = (hangar.jobs[job] ?? 0) + 1;
  // The great job of the chapter, like the three photo satellites of the first one.
  if (job === LAST_JOB && hangar.jobs[job] === 1)
    tell(company, 'milestone-reached', { mission: job }, true);
  if (hangar.paid) delete hangar.paid[job];
  // Whoever has lent the money for the pad was promised a part of this day.
  const owed = job === 'moon-crew' ? (company.investors?.owed ?? 0) : 0;
  if (owed > 0) {
    company.investors = { day: company.day, owed: 0 };
    book(company, 'contract', -owed);
  }
  hangar.reports[hangar.reports.length - 1] = {
    ...report,
    pay,
    ...(advance > 0 && { advance }),
    ...(owed > 0 && { owed }),
  };
  book(company, 'contract', pay);
  relieve(company);
}

/** All dice for what comes after the climb. The player's answers are added one by one. */
function planPhase(company: Company, { phase, meeting }: RocketJobInfo, leg: number): RocketPhase {
  const dice = () => roll(company);
  if (phase === 'moon') return { kind: 'moon', plan: planMoon(dice), choices: [], end: null };
  if (phase === 'home' || !meeting)
    return { kind: 'home', plan: planHome(dice), choice: {}, end: null };
  // Everybody gets better at finding another craft with each time.
  const met = Object.entries(hangarOf(company).jobs).reduce(
    (sum, [key, times]) => sum + (ROCKET_JOBS[key]?.phase === 'meet' ? times : 0),
    0,
  );
  return { kind: 'meet', plan: planMeet(meeting, dice, met, leg), choices: [], end: null };
}

/** The flight that waits for the player's next answer, or null. */
export function openPhase(company: Company): RocketReport | null {
  const last = hangarOf(company).reports.at(-1);
  return last && stepOf(last) !== 'result' ? last : null;
}
/** What comes next for a flight after its climb: first the stage that falls back, then the rest. */
export type FlightStep = 'comeback' | RocketPhase['kind'] | 'result';
export function stepOf({ back, phase }: RocketReport): FlightStep {
  if (back && back.end === null) return 'comeback';
  return phase && phase.end === null ? phase.kind : 'result';
}
/** Answers that are plain text: `MoonwalkChoice` is one of them. */
export type PhaseChoice = HomeChoice | MeetChoice | ComebackChoice | CrewChoice;

/**
 * One answer of the player on the way home or beside another craft. It counts at once and for good.
 * With the last one the flight is over, and the client pays.
 */
export const answerPhase =
  (choice: PhaseChoice): Change =>
  (company) => {
    const report = openPhase(company);
    if (report?.back && report.back.end === null) {
      const back =
        typeof choice === 'string' ? null : answeredBack(report.back, choice as ComebackChoice);
      if (!back) return 'no-such-answer';
      const { reports } = open(company);
      reports[reports.length - 1] = { ...report, back };
      if (back.end) endOfBack(company, report, back.plan, back.end);
      return null;
    }
    if (!report?.phase) return 'nothing-to-answer';
    const phase = answered(report.phase, choice);
    if (!phase) return 'no-such-answer';
    const { reports } = open(company);
    const outcome = phase.end?.outcome;
    // Whoever was pulled away from a broken rocket is safe, but nobody was up there.
    const onTheirWay = ROCKET_JOBS[report.job ?? '']?.phase !== 'moonwalk';
    const flew = phase.kind !== 'crew' || (phase.plan.lift.how === 'orbit' && onTheirWay);
    reports[reports.length - 1] = { ...report, phase, success: flew && outcome !== 'lost' };
    if (outcome === undefined) return null;
    if (phase.kind === 'crew' && phase.end) bookCrew(company, phase.plan, phase.end);
    if (!flew) {
      checkGoals(company);
      return null;
    }
    if (phase.kind === 'moonwalk') {
      const { plan, end } = phase;
      if (outcome === 'success') payJob(company, 1, end?.bonus ?? 0);
      else if (outcome === 'partial') payForTry(company, ROCKET_PARTIAL);
      if (end) bookMoonwalk(company, plan, end);
      checkGoals(company);
      return null;
    }
    const moon = phase.kind === 'moon' ? phase.end : null;
    const bonus = (moon?.worth ?? 0) * (ROCKET_JOBS[report.job ?? '']?.bonus ?? 0);
    if (outcome !== 'lost') payJob(company, outcome === 'partial' ? ROCKET_PARTIAL : 1, bonus);
    if (moon && outcome !== 'lost') {
      const { story, site, tilt } = moon;
      const hangar = open(company);
      hangar.moon = [...(hangar.moon ?? []), { day: company.day, story, site, tilt }];
    }
    checkGoals(company);
    return null;
  };

/** The phase after an answer, or null if nobody has offered that one. */
function answered(phase: RocketPhase, choice: PhaseChoice): RocketPhase | null {
  if (phase.kind === 'home') {
    if (typeof choice === 'string') return null;
    const question = homeChoices(phase.plan, phase.choice);
    const said = question && (choice as HomeChoice)[question.ask];
    if (!question || !question.options.some(({ key }) => key === said)) return null;
    // What has been said before stays as it was.
    const now = { ...phase.choice, [question.ask]: said };
    const over = homeChoices(phase.plan, now) === null;
    return { ...phase, choice: now, end: over ? endHome(phase.plan, now) : null };
  }
  if (typeof choice !== 'string') return null;
  if (phase.kind === 'crew') {
    const { plan, choices: before } = phase;
    const next = crewChoices(plan, before);
    // With nobody on board, or without a rocket, there is nothing to say. An empty word ends it.
    const said = next ? [...before, choice] : before;
    if (next ? !next.options.some(({ key }) => key === choice) : choice !== '') return null;
    const over = !next || crewChoices(plan, said) === null;
    return { ...phase, choices: said, end: over ? endCrew(plan, said) : null };
  }
  if (phase.kind === 'moon') {
    const next = moonChoices(phase.plan, phase.choices);
    if (!next?.options.some(({ key }) => key === choice)) return null;
    const choices = [...phase.choices, choice];
    const over = moonChoices(phase.plan, choices) === null;
    return { ...phase, choices, end: over ? endMoon(phase.plan, choices) : null };
  }
  if (phase.kind === 'moonwalk') {
    const next = moonwalkChoices(phase.plan, phase.choices);
    if (!next || !isMoonwalkAnswer(next, choice)) return null;
    const choices = [...phase.choices, choice];
    const over = moonwalkChoices(phase.plan, choices) === null;
    return { ...phase, choices, end: over ? endMoonwalk(phase.plan, choices) : null };
  }
  if (!meetChoices(phase.plan, phase.choices).includes(choice)) return null;
  const choices = [...phase.choices, choice];
  const over = meetChoices(phase.plan, choices).length === 0;
  return { ...phase, choices, end: over ? endMeet(phase.plan, choices) : null };
}

/** The player has read what came of the last flight. */
export const readReport = (): Change => (company) => {
  if (openPhase(company)) return 'rocket-still-flying';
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
    const { checked } = rocket;
    if (checked)
      rocket.faults = rocket.faults.map((fault) =>
        ROCKET_FAULTS[fault.kind]?.test !== 'firing' && roll(company) < checked
          ? { ...fault, found: true }
          : fault,
      );
    tell(company, 'rocket-built', { name: rocket.name }, true);
  },
  'rocket-stranger': letStrangerIn,
  ...placeHandlers,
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
