import {
  AROUND_ROVER,
  kindOfJob,
  LATER,
  LEAVE_TIME,
  BRAKES,
  LONGEST_NAME,
  LONGEST_STAND,
  MARS_JOB_OF,
  MARS_JOBS,
  MARS_WINDOWS,
  type MarsKind,
  PAID_AT_START,
  PAID_FOR_HALF,
  PAY_PER_FIND,
  PRACTICE,
  ROVER_PACE,
  YARD,
} from '../../../data/company/mars.ts';
import { ROCKET_WORK } from '../../../data/company/rockets.ts';
import { chaptersOf } from '../chapters.ts';
import { book, newId, roll, schedule, tell, tenth } from '../engine.ts';
import type { Change, Handlers } from '../engine.ts';
import { addFame } from '../fame.ts';
import { relieve } from '../money.ts';
import { isUp } from '../orbital/station.ts';
import { learn } from '../people.ts';
import { checkGoals } from '../records.ts';
import { chapterOf, hangarOf } from '../rocket/hangar.ts';
import { flyMars, planMars } from '../rocket/mars.ts';
import type { MarsEnd, MarsKnown } from '../rocket/mars.ts';
import type { Company, Outcome } from '../state.ts';
import { flyTouch, planTouch } from './asteroid.ts';
import { flyBounce, planBounce } from './bounce.ts';
import type { BounceEnd } from './bounce.ts';
import { driveOn, planDrive } from './drive.ts';
import { checkRover, type RoverDesign, weighRover } from './rover.ts';
import type { Drive, Mars, MarsNews, OnMars, Voyage } from './state.ts';
import { callAfter, flyVoyage, planVoyage, tripOf } from './voyage.ts';
import type { VoyageQuestion } from './voyage.ts';

/**
 * Joins Mars with the money, the calendar and the people of the agency. Craft leave on own rockets;
 * from then on the calendar knows when each of them calls, and no day passes until it is answered.
 */

const PAST = 12;

export const marsOf = (company: Company): Mars | null => company.mars ?? null;

/** Whether chapter 3 has ended, so that the next one can begin. */
export const canBeginMars = (company: Company): boolean =>
  chapterOf(company) === 3 && chaptersOf(company)[2]?.state === 'done';

/** The player turns the page. From now on the planets move. */
export const beginMars = (): Change => (company) => {
  if (chapterOf(company) > 3) return 'chapter-already-open';
  if (!canBeginMars(company)) return 'chapter-not-open';
  company.chapter = 4;
  firstMars(company);
  return null;
};
/** Nothing is out there yet, and the calendar knows the day on which the planets will be right. */
export function firstMars(company: Company): void {
  company.mars = {
    since: company.day,
    first: company.day + MARS_WINDOWS.first,
    voyages: [],
    onMars: [],
    yard: null,
    driver: null,
    drive: null,
    told: null,
    past: [],
  };
  planWindows(company);
}

export interface MarsWindow {
  /** The best day to leave. The other two are the first and the last one on which something can. */
  readonly best: number;
  readonly opens: number;
  readonly closes: number;
  readonly open: boolean;
  /** The best day of the window after this one. */
  readonly next: number;
}
/** The window that is open on a day, or else the next one. */
export function windowOn(mars: Pick<Mars, 'first'>, day: number): MarsWindow {
  const { every, early, late } = MARS_WINDOWS;
  const best = mars.first + every * Math.max(0, Math.ceil((day - late - mars.first) / every));
  const [opens, closes] = [best - early, best + late];
  return { best, opens, closes, open: day >= opens && day <= closes, next: best + every };
}
export const windowOf = (company: Company): MarsWindow =>
  company.mars
    ? windowOn(company.mars, company.day)
    : { best: 0, opens: 0, closes: 0, open: false, next: 0 };

/** The calendar knows the day on which the window opens, and the one after it has closed. */
export function planWindows(company: Company): void {
  if (!company.mars) return;
  const { opens, closes } = windowOf(company);
  if (opens >= company.day) schedule(company, opens, 'mars-window');
  schedule(company, closes + 1, 'mars-closes');
}

const isRover = (kind: MarsKind): kind is 'rover' | 'small-rover' =>
  kind === 'rover' || kind === 'small-rover';
/** The rover that stands on Mars, or null. */
export const roverOf = (company: Company): OnMars | null =>
  company.mars?.onMars.findLast(({ kind }) => isRover(kind)) ?? null;
const works = (mars: Mars, kind: MarsKind) =>
  mars.onMars.some((one) => one.kind === kind && one.health > 0);
/** What the scouts at Mars tell about a landing. */
export const scoutsOf = (company: Company): MarsKnown => ({
  orbiter: !!company.mars && works(company.mars, 'orbiter'),
  air: !!company.mars && works(company.mars, 'lander'),
});

/** Whether somebody still waits for this craft: it is not there, not on its way, and not in the shed. */
export function marsWants(company: Company, job: string): boolean {
  const { mars } = company;
  const kind = kindOfJob(job);
  if (!mars || !kind || chapterOf(company) < 4) return false;
  if (mars.kept?.some((one) => one.job === job) || mars.voyages.some((one) => one.kind === kind))
    return false;
  if (isRover(kind)) {
    const away = mars.voyages.some((one) => isRover(one.kind)) || roverOf(company) !== null;
    return !away && mars.rover !== undefined && kind === kindOfRover(mars.rover);
  }
  // Nobody flies to a stone before the first one has shown that it can be done.
  if (kind === 'asteroid')
    return hasLeft(mars) && (hangarOf(company).jobs[MARS_JOB_OF.asteroid] ?? 0) === 0;
  return !works(mars, kind);
}
const hasLeft = ({ voyages, onMars, past, swung }: Mars): boolean =>
  swung !== undefined || voyages.length > 0 || onMars.length > 0 || past.length > 0;

const kindOfRover = ({ size }: RoverDesign) => (size === 'large' ? 'rover' : 'small-rover');
/** The job with which the rover on the drawing board flies, or null if there is none. */
export const jobOfRover = ({ mars }: Company): string | null =>
  mars?.rover ? MARS_JOB_OF[kindOfRover(mars.rover)] : null;

/** What the rover itself costs and weighs, M and kg, and the days in the workshop beside the rocket. */
export function priceOfRover(design: RoverDesign): {
  readonly cost: number;
  readonly days: number;
  readonly mass: number;
} {
  const { cost, days, mass } = weighRover(design);
  return { cost: tenth(cost), days: Math.round(days * ROVER_PACE), mass };
}
/** What a job weighs and costs when it depends on the drawing, or null for every other job. */
export function loadOf(
  company: Company,
  job: string | null,
): { readonly payload: number; readonly price: number; readonly days: number } | null {
  const rover = company.mars?.rover;
  if (!rover || job === null || job !== jobOfRover(company)) return null;
  const { cost, days, mass } = priceOfRover(rover);
  return { payload: AROUND_ROVER[rover.size] + mass, price: cost, days };
}

/** Whether a job has to wait for the planets. The asteroid does not mind. */
const needsWindow = (job: string | null): boolean => {
  const kind = kindOfJob(job);
  return kind !== null && kind !== 'asteroid';
};
/** Why the rocket for this job cannot leave today, or null. */
export const launchClosed = (company: Company, job: string | null): string | null =>
  needsWindow(job) && !windowOf(company).open ? 'mars-window-closed' : null;
/** Why nobody should build it yet: it would stand in the hall for a year. */
export function buildClosed(company: Company, job: string | null, ready: number): string | null {
  if (!company.mars || !needsWindow(job)) return null;
  const { opens } = windowOn(company.mars, ready + ROCKET_WORK.roll);
  return opens - ready > LONGEST_STAND ? 'mars-too-early' : null;
}
/** Whether something that takes so many days can still leave in the window that is next or open. */
export const reachesWindow = (company: Company, days: number): boolean =>
  company.day + days + LEAVE_TIME <= windowOf(company).closes;

/**
 * The rocket has brought it up. Its client pays a part now and the rest when it arrives. What was
 * paid stays written down, so that the next try after a loss is built from the same drawings.
 */
export function leaveEarth(company: Company, job: string, rocket: string): void {
  const { mars, day } = company;
  const kind = kindOfJob(job);
  const { hangar } = company;
  if (!mars || !kind || !hangar) return;
  const first = !hasLeft(mars);
  const { best } = windowOf(company);
  // Whoever leaves late still needs some days to fall back past the Earth.
  const swings = kind === 'asteroid' ? day : Math.max(best, day + 3);
  const dice = () => roll(company);
  const trouble = dice() < 0.5 || first ? ('storm' as const) : ('course' as const);
  const taught = (hangar.jobs[MARS_JOB_OF.asteroid] ?? 0) > 0;
  const voyage: Voyage = {
    id: newId(company),
    kind,
    name: isRover(kind) && mars.rover ? mars.rover.name : rocket,
    left: day,
    swings,
    arrives: swings + tripOf(kind),
    plan: planVoyage(dice, kind, Math.max(0, swings - best), trouble, taught),
    choices: [],
    call: null,
    fuel: 1,
    health: 1,
    stage: kind === 'asteroid' ? 'way' : 'loop',
  };
  mars.voyages.push(voyage);
  if (kind === 'asteroid') planCalls(company, voyage);
  else schedule(company, swings, 'mars-swing', voyage.id);
  const part = tenth((MARS_JOBS[job]?.pay ?? 0) * PAID_AT_START);
  const advance = hangar.paid?.[job] ?? 0;
  hangar.paid = { ...hangar.paid, [job]: advance + part };
  const report = hangar.reports.at(-1);
  if (report?.job === job)
    hangar.reports[hangar.reports.length - 1] = {
      ...report,
      pay: part,
      ...(advance > 0 && { advance }),
    };
  book(company, 'contract', part);
  relieve(company);
}
/** The second call and the arrival. */
function planCalls(company: Company, { id, kind, swings, arrives }: Voyage): void {
  schedule(company, swings + callAfter(kind), 'mars-trouble', id);
  schedule(company, arrives, 'mars-arrives', id);
}

const find = ({ mars }: Company, id: number): Voyage | undefined =>
  mars?.voyages.find((one) => one.id === id);

/** The craft that waits for an answer, with what it asks, or null. */
export function callOf(
  company: Company,
): { readonly voyage: Voyage; readonly question: VoyageQuestion } | null {
  const voyage = company.mars?.voyages.find(({ call }) => call !== null);
  const question = voyage ? flyVoyage(voyage.plan, voyage.choices).next : null;
  return voyage && question ? { voyage, question } : null;
}

/** One answer to a craft on its way. It counts at once and for good. */
export const answerVoyage =
  (id: number, choice: string): Change =>
  (company) => {
    const voyage = find(company, id);
    const { mars } = company;
    if (!voyage?.call || !mars) return 'nothing-to-answer';
    const { next } = flyVoyage(voyage.plan, voyage.choices);
    if (!next?.options.some(({ key }) => key === choice)) return 'no-such-answer';
    voyage.choices.push(choice);
    voyage.call = null;
    const { fuel, health, lost, earns } = flyVoyage(voyage.plan, voyage.choices);
    Object.assign(voyage, { fuel, health });
    if (lost) {
      const { name, kind: of } = voyage;
      dropDays(company, id);
      finish(company, voyage, 'lost', { kind: 'lost-way', name, day: company.day, of });
      return null;
    }
    // What it has measured in the storm is worth something as soon as it is home by radio.
    if (next.ask === 'storm' && earns > 0) {
      book(company, 'contract', earns);
      relieve(company);
    }
    if (next.ask === 'swing') {
      voyage.stage = 'way';
      mars.swung ??= company.day;
      planCalls(company, voyage);
    }
    return null;
  };
const dropDays = (company: Company, id: number): void => {
  company.calendar = company.calendar.filter(
    ({ type, about }) => !type.startsWith('mars-') || about !== id,
  );
};

/** One that has arrived and waits to be flown down, braked or touched, or null. */
export const landingOf = ({ mars }: Company): Voyage | null =>
  (!mars?.told && mars?.voyages.find(({ stage }) => stage === 'there')) || null;

/** How whole something is after its landing. Whoever came through a storm badly is worse off. */
const WHOLE: Readonly<Record<MarsEnd['story'] | BounceEnd['story'], number>> = {
  soft: 1,
  far: 0.85,
  tilted: 0.75,
  bent: 0.55,
  stuck: 0.6,
  hard: 0,
  crashed: 0,
  empty: 0,
  torn: 0,
};
const wholeOf = (story: keyof typeof WHOLE, { health }: Voyage): number =>
  Math.max(0.15, WHOLE[story]) * (0.5 + 0.5 * health);

/**
 * One answer during an arrival. The orbiter has nothing to ask: it brakes with the word `go`. With
 * the last answer it is over, and what came of it lies in `told`.
 */
export const answerLanding =
  (id: number, choice: string): Change =>
  (company) => {
    const voyage = landingOf(company);
    if (voyage?.id !== id) return 'nothing-to-answer';
    const { name, kind, landing } = voyage;
    const { day } = company;
    if (kind === 'orbiter') {
      if (choice !== 'go') return 'no-such-answer';
      // Whoever has little left in the tank cannot stay as long.
      const health = voyage.health * (0.6 + 0.4 * Math.min(1, voyage.fuel / BRAKES));
      settle(company, { kind, name, day, site: null, health });
      const outcome = health < 0.45 ? 'partial' : 'success';
      finish(company, voyage, outcome, { kind: 'orbit', name, day, health });
      return null;
    }
    if (!landing) return 'nothing-to-answer';
    const choices = [...landing.choices, choice];
    const before =
      landing.by === 'crane'
        ? flyMars(landing.plan, landing.choices)
        : landing.by === 'bounce'
          ? flyBounce(landing.plan, landing.choices)
          : flyTouch(landing.plan, landing.choices);
    const offered: readonly { readonly key: string }[] = before.next?.options ?? [];
    if (!offered.some(({ key }) => key === choice)) return 'no-such-answer';
    voyage.landing = { ...landing, choices } as Voyage['landing'] & object;
    if (landing.by === 'touch') {
      const { end } = flyTouch(landing.plan, choices);
      if (!end || kind !== 'asteroid') return null;
      const pay = finish(company, voyage, end.outcome, null);
      note(company, { kind: 'touch', name, day, of: kind, end, pay });
      // The box with the dust needs the other half of the year to come home.
      if (end.grams > 0) schedule(company, day + LATER.dust, 'mars-dust', Math.round(end.grams));
      return null;
    }
    const end =
      landing.by === 'crane'
        ? flyMars(landing.plan, choices).end
        : flyBounce(landing.plan, choices).end;
    if (!end || kind === 'asteroid') return null;
    if (end.outcome !== 'lost')
      settle(company, { kind, name, day, site: end.site, health: wholeOf(end.story, voyage) });
    finish(
      company,
      voyage,
      end.outcome,
      kind === 'rover'
        ? { kind: 'landing', name, day, of: kind, end: end as MarsEnd }
        : { kind: 'bounce', name, day, of: kind, end: end as BounceEnd },
    );
    return null;
  };

/** Something works at Mars now. Its first picture makes people write. */
function settle(company: Company, one: OnMars): void {
  const { mars, day } = company;
  if (!mars) return;
  mars.onMars.push(one);
  const planned = (type: string) => company.calendar.some((entry) => entry.type === type);
  if (!mars.letter && !planned('mars-letter')) schedule(company, day + LATER.letter, 'mars-letter');
  if (isRover(one.kind) && !mars.names && !planned('mars-names'))
    schedule(company, day + LATER.names, 'mars-names');
}

/** A voyage is over. The client pays what is still open, and gives back the M that came. */
function finish(company: Company, voyage: Voyage, outcome: Outcome, news: MarsNews | null): number {
  const { hangar } = company;
  const job = MARS_JOB_OF[voyage.kind];
  voyage.stage = 'over';
  if (news) note(company, news);
  learn(company, outcome);
  addFame(company, { success: 0.05, partial: 0.02, lost: -0.03 }[outcome]);
  if (outcome === 'lost' || !hangar) return 0;
  const share = outcome === 'partial' ? PAID_FOR_HALF : 1;
  const pay = tenth(Math.max(0, (MARS_JOBS[job]?.pay ?? 0) * share - (hangar.paid?.[job] ?? 0)));
  if (hangar.paid) delete hangar.paid[job];
  hangar.jobs[job] = (hangar.jobs[job] ?? 0) + 1;
  book(company, 'contract', pay);
  relieve(company);
  checkGoals(company);
  return pay;
}
function note({ mars }: Company, news: MarsNews): void {
  if (!mars) return;
  mars.told = news;
  mars.past = [...mars.past, news].slice(-PAST);
}

/** The player has read what came of it. */
export const readNews = (): Change => (company) => {
  const { mars } = company;
  if (!mars?.told) return 'nothing-to-answer';
  mars.told = null;
  mars.voyages = mars.voyages.filter(({ stage }) => stage !== 'over');
  return null;
};

/** Whether a rocket for this job has a rover on top. */
export const bringsRover = (job: string | null | undefined): boolean => {
  const kind = kindOfJob(job ?? null);
  return kind !== null && isRover(kind);
};
/** Whether the rover can still be changed: it is not being built, on its way, or there. */
export const canDrawRover = (company: Company): boolean => {
  const { mars } = company;
  const { rocket } = hangarOf(company);
  return (
    !!mars &&
    !bringsRover(rocket?.job) &&
    !mars.kept?.some(({ job }) => bringsRover(job)) &&
    !mars.voyages.some(({ kind }) => isRover(kind)) &&
    roverOf(company) === null
  );
};
export const drawRover =
  (design: RoverDesign): Change =>
  (company) => {
    const { mars } = company;
    if (!mars) return 'chapter-not-open';
    if (!canDrawRover(company)) return 'rover-gone';
    const [problem] = checkRover(design);
    if (problem) return `rover-${problem}`;
    mars.rover = { ...design, name: design.name.trim(), tools: [...design.tools] };
    return null;
  };

/** The yard behind the hermit's house: its day, with the picture of the works from 1 to 3, 0 when it is ready. */
export function yardOf(
  company: Company,
): { readonly ready: number; readonly step: 0 | 1 | 2 | 3 } | null {
  const ready = company.mars?.yard ?? null;
  if (ready === null) return null;
  const left = ready - company.day;
  if (left <= 0) return { ready, step: 0 };
  const { days, steps } = YARD;
  const step = Math.min(steps, Math.max(1, Math.ceil((1 - left / days) * steps)));
  return { ready, step: step as 1 | 2 | 3 };
}
/** Why the hermit does not sell yet, or null. He wants to see something fly to Mars first. */
export const yardClosed = ({ mars, money }: Company): string | null =>
  !mars || mars.swung === undefined
    ? 'yard-too-early'
    : mars.yard !== null
      ? 'yard-there'
      : money < YARD.cost
        ? 'not-enough-money'
        : null;
export const orderYard = (): Change => (company) => {
  const { mars } = company;
  const closed = yardClosed(company);
  if (closed || !mars) return closed ?? 'chapter-not-open';
  book(company, 'building', -YARD.cost);
  mars.yard = company.day + YARD.days;
  schedule(company, mars.yard, 'mars-yard');
  return null;
};

/** Who could drive: everybody at home, also those who do not fly any more. */
export const driversOf = (company: Company): string[] =>
  (company.astronauts?.crew ?? [])
    .map(({ person }) => person)
    .filter((person) => !isUp(company, person));
/** Somebody takes the wheel of the twin. Whoever was there before takes everything along that they knew. */
export const chooseDriver =
  (person: string): Change =>
  (company) => {
    const { mars } = company;
    if (!mars || yardOf(company)?.step !== 0) return 'yard-not-ready';
    if (!driversOf(company).includes(person)) return 'astronaut-seats';
    if (mars.driver?.person === person) return null;
    mars.driver = { person, practice: 0 };
    mars.drove ??= company.day;
    if (!company.calendar.some(({ type }) => type === 'mars-week'))
      schedule(company, company.day + 7, 'mars-week');
    return null;
  };

/** The rover rolls off its plate. Without a driver somebody of the crew does it, and learns on the way. */
export const startDrive = (): Change => (company) => {
  const { mars } = company;
  const rover = roverOf(company);
  if (!mars?.rover || !rover) return 'no-rover-there';
  if (mars.drive) return 'nothing-to-answer';
  const plan = planDrive(() => roll(company), {
    site: rover.site ?? 'plain',
    design: mars.rover,
    skill: mars.driver?.practice ?? PRACTICE.none,
    health: rover.health,
    orbiter: scoutsOf(company).orbiter,
  });
  mars.drive = { plan, choices: [], until: null, end: null };
  return null;
};
/** The drive as it is saved, or nothing. */
export const driveNow = ({ mars }: Company): Drive | null => mars?.drive ?? null;

/** The order of the day. Its picture comes when the days of that piece have passed. */
export const driveOrder =
  (key: string): Change =>
  (company) => {
    const drive = company.mars?.drive;
    if (!drive || drive.end) return 'nothing-to-answer';
    if (drive.until !== null || drive.unseen) return 'rover-on-its-way';
    const { next } = driveOn(drive.plan, drive.choices);
    if (!next?.ways.some((way) => way.key === key)) return 'no-such-answer';
    drive.choices.push(key);
    const leg = driveOn(drive.plan, drive.choices).legs.at(-1);
    drive.until = company.day + Math.max(1, Math.round(leg?.days ?? 1));
    schedule(company, drive.until, 'mars-picture');
    return null;
  };
/** The player has seen the picture. The last one is the end of the chapter. */
export const readPicture = (): Change => (company) => {
  const { mars } = company;
  const drive = mars?.drive;
  if (!mars || !drive?.unseen) return 'nothing-to-answer';
  delete drive.unseen;
  const { end } = driveOn(drive.plan, drive.choices);
  if (!end) return null;
  drive.end = end;
  mars.question = company.day;
  book(company, 'contract', tenth(end.finds.length * PAY_PER_FIND));
  addFame(company, 0.06);
  relieve(company);
  checkGoals(company);
  tell(company, 'milestone-reached', { mission: 'old-river' }, true);
  return null;
};

export const answerLetter =
  (answer: 0 | 1): Change =>
  ({ mars }) => {
    if (mars?.letter?.answer !== null) return 'nothing-to-answer';
    mars.letter.answer = answer;
    return null;
  };
/** The player writes the first name on the list that will fly to Europa. */
export const signNames =
  (first: string): Change =>
  ({ mars }) => {
    if (mars?.names?.first !== null) return 'nothing-to-answer';
    const name = first.replaceAll(/\s+/g, ' ').trim().slice(0, LONGEST_NAME);
    if (!name) return 'name-missing';
    mars.names.first = name;
    return null;
  };

/** Whether something at Mars waits for the player, so that no day passes and the Mars room opens. */
export const marsAsks = (company: Company): boolean =>
  !!company.mars &&
  (company.mars.told !== null ||
    company.mars.drive?.unseen === true ||
    callOf(company) !== null ||
    landingOf(company) !== null);

/**
 * Finished rockets that waited for the next window come out of their shed one after the other, as
 * soon as the hall is free. Outside of a window they would only stand in the way.
 */
function fetchKept(company: Company): void {
  const { mars, hangar } = company;
  const [first, ...rest] = mars?.kept ?? [];
  if (!mars || !first || !hangar || !windowOf(company).open) return;
  if (hangar.rocket || rest.length > 0) schedule(company, company.day + 5, 'mars-fetch');
  if (hangar.rocket) return;
  hangar.rocket = { ...first, stage: 'ready', until: null };
  if (rest.length > 0) mars.kept = rest;
  else delete mars.kept;
  tell(company, 'mars-fetched', { name: hangar.rocket.name }, true);
}

export const marsHandlers: Handlers = {
  'mars-window'(company) {
    if (!company.mars) return;
    // In chapter 5 only a rocket that still waits in its shed wants to know it.
    if (chapterOf(company) < 5 || company.mars.kept?.length)
      tell(company, 'mars-window', { until: windowOf(company).closes }, true);
    fetchKept(company);
  },
  'mars-fetch': fetchKept,
  'mars-closes'(company) {
    const { mars, hangar } = company;
    if (!mars) return;
    const rocket = hangar?.rocket;
    if (hangar && rocket && needsWindow(rocket.job)) {
      if (rocket.stage !== 'ready' && rocket.stage !== 'pad') {
        // It is still on the road, or on the stand.
        schedule(company, company.day + 5, 'mars-closes');
        return;
      }
      mars.kept = [...(mars.kept ?? []), rocket];
      hangar.rocket = null;
      tell(company, 'mars-stored', { name: rocket.name }, true);
    }
    planWindows(company);
  },
  'mars-swing'(company, id) {
    const voyage = find(company, id);
    if (voyage?.stage !== 'loop') return;
    voyage.call = { ask: 'swing', day: company.day };
    tell(company, 'mars-call', { name: voyage.name, ask: 'swing' }, true);
  },
  'mars-trouble'(company, id) {
    const voyage = find(company, id);
    if (voyage?.stage !== 'way' || voyage.call) return;
    const { trouble: ask } = voyage.plan;
    voyage.call = { ask, day: company.day };
    tell(company, 'mars-call', { name: voyage.name, ask }, true);
  },
  'mars-arrives'(company, id) {
    const voyage = find(company, id);
    if (voyage?.stage !== 'way') return;
    voyage.stage = 'there';
    if (voyage.kind !== 'orbiter') voyage.landing ??= landingFor(company, voyage);
    tell(company, 'mars-there', { name: voyage.name, kind: voyage.kind }, true);
  },
  'mars-yard'(company) {
    tell(company, 'mars-yard', {}, true);
  },
  'mars-week'(company) {
    const { mars } = company;
    const { driver } = mars ?? {};
    const one = company.astronauts?.crew.find(({ person }) => person === driver?.person);
    if (!mars || !driver) return;
    if (!one) {
      mars.driver = null;
      return;
    }
    if (!isUp(company, one.person))
      driver.practice = Math.min(
        1,
        driver.practice + PRACTICE.week + PRACTICE.hands * one.skills.hands,
      );
    if (!mars.drive) schedule(company, company.day + 7, 'mars-week');
  },
  'mars-letter'(company) {
    const { mars } = company;
    if (!mars || mars.letter) return;
    mars.letter = { day: company.day, answer: null };
    tell(company, 'mars-letter', {}, true);
  },
  'mars-names'(company) {
    const { mars } = company;
    if (!mars || mars.names) return;
    mars.names = { first: null, since: company.day };
    tell(company, 'mars-names', {}, true);
  },
  'mars-picture'(company) {
    const drive = company.mars?.drive;
    if (!drive || drive.until === null) return;
    drive.until = null;
    drive.unseen = true;
    tell(company, 'mars-picture', {}, true);
  },
  'mars-dust'(company, grams) {
    tell(company, 'mars-dust', { grams }, true);
  },
};

/** Everything that is hidden about a landing or a touch, thrown on the day of the arrival. */
function landingFor(company: Company, { kind }: Voyage): NonNullable<Voyage['landing']> {
  const dice = () => roll(company);
  if (kind === 'rover')
    return { by: 'crane', plan: planMars(dice, scoutsOf(company)), choices: [] };
  if (kind === 'asteroid') {
    const skill = company.teams.operations.leader?.experience ?? 0;
    return { by: 'touch', plan: planTouch(dice, skill), choices: [] };
  }
  return {
    by: 'bounce',
    plan: planBounce(dice, kind === 'small-rover', scoutsOf(company)),
    choices: [],
  };
}
