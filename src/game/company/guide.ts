import { BUILDINGS } from '../../data/company/buildings.ts';
import { PADS } from '../../data/company/rockets.ts';
import { LEADERS } from '../../data/company/leaders.ts';
import { FIRST_MISSION, findMission } from '../../data/company/missions.ts';
import { openOffers, progress } from './contracts.ts';
import {
  benches,
  freePlots,
  labRoom,
  landForSale,
  levelLocked,
  levelOf,
  officeRoom,
} from './land.ts';
import { POOR } from './money.ts';
import { headcount, hireLeader, people, setTeamSize } from './people.ts';
import { canStart, knows, runningProjects } from './research.ts';
import { firingChoice } from './rocket/firing.ts';
import { padHolds, canFillSeats } from './rocket/agency.ts';
import { chapterOf, hangarOf, savesForPad } from './rocket/hangar.ts';
import { TECHNOLOGIES } from '../../data/company/technologies.ts';
import { isMourning } from './astronauts/crew.ts';
import { type EuropaStep, europaStep } from './europa/way.ts';
import { launchClosed } from './mars/agency.ts';
import { buildDay, type MarsStep, marsStep } from './mars/way.ts';
import { type MoonStep, hasStation, moonStep } from './moonway.ts';
import {
  couldFly,
  type FlightStep,
  flightStep,
  KEEP,
  LEFT,
  nextIdea,
  savingsForWorks,
  type WorksStep,
  worksStep,
} from './way.ts';
import type { Change } from './engine.ts';
import type { BuildingKind, Company, Contract, Craft, TeamName } from './state.ts';

/** The one thing that the game suggests next. The interface has a sentence for each. */
export type Step =
  | { readonly kind: 'build'; readonly building: BuildingKind }
  | {
      readonly kind: 'wait';
      readonly why:
        // Nobody is asked for anything in the first days after a loss.
        | 'quiet'
        | 'works'
        | 'parts'
        | 'assembly'
        | 'test'
        | 'rocket'
        | 'own-rocket'
        | 'firing'
        | 'rolling'
        // The rocket for Mars is finished before the planets are ready.
        | 'window';
    }
  /** The headland waits for the launch pad, and there is enough money for it. */
  | { readonly kind: 'pad' }
  /** Time for a rocket of their own, or to say which client comes first. */
  | FlightStep
  /** The finished rocket should show its engines on the stand before it goes to the pad. */
  | { readonly kind: 'fire' }
  /** The finished rocket can go to the pad, or stands on it. */
  | { readonly kind: 'roll-out' | 'launch' }
  | { readonly kind: 'sign' | 'hire-builders' | 'free' }
  /** `idea`: what the rockets of chapter 2 need, and the lab could work on now. */
  | { readonly kind: 'hire-scientists' | 'research'; readonly idea?: string }
  /** The next step of chapter 2 needs a larger building, and there is enough money for it. */
  | WorksStep
  /** The people who will fly, and the place where a first stage can stand. */
  | MoonStep
  /** The rover, its yard, its drive, and the letters about it. */
  | MarsStep
  /** The drawing of the ship to Europa, and the letters about it. */
  | EuropaStep
  /** There is no room for the building, but a neighbour would sell now. */
  | { readonly kind: 'land'; readonly building: BuildingKind }
  /** A larger building would help now. It can wait, so time goes on. */
  | {
      readonly kind: 'enlarge';
      readonly building: BuildingKind;
      readonly id: number;
      readonly why?: undefined;
    }
  | { readonly kind: 'design'; readonly contract: number }
  | { readonly kind: 'finish'; readonly craft: number };

export const MILESTONE = 'earth-photos';

export { FIRST_ROCKET_JOB } from './way.ts';

/** How far the money for the launch pad is, or null if nobody saves for one. */
export function savingsForPad(
  company: Company,
): { readonly have: number; readonly needed: number } | null {
  if (!savesForPad(company)) return null;
  const needed = BUILDINGS.pad[1].cost + KEEP;
  return { have: Math.max(0, Math.min(needed, company.money)), needed };
}

/** What is finished costs one click, so it comes before everything else. */
export function finishedRocket(company: Company): Step | null {
  const { rocket } = hangarOf(company);
  const level = levelOf(company, 'pad');
  if (!rocket || level === 0 || launchClosed(company, rocket.job)) return null;
  // It waits for the satellite that it was built for.
  const waits = company.crafts.some(({ id, stage }) => id === rocket.craft && stage !== 'ready');
  if (rocket.stage === 'ready' && (waits || !padHolds(company))) return null;
  if (rocket.stage === 'ready')
    return { kind: firingChoice(company)?.advised ? 'fire' : 'roll-out' };
  // With people on board it also waits until enough of them are well.
  return rocket.stage === 'pad' && company.money >= PADS[level].crew && canFillSeats(company)
    ? { kind: 'launch' }
    : null;
}

/** From so many days before a deadline on, the player is reminded of it. */
export const DUE_SOON = 30;
/** From here on no rocket comes before the satellite, days. Until then it stands beside it. */
const URGENT = 14;
type SatelliteStep = Extract<Step, { kind: 'finish' | 'design' }>;

/** The satellite that waits for the player: a finished one, or one that has to be drawn. */
export function satelliteStep(company: Company): SatelliteStep | null {
  // The client who waits for the nearest day comes first.
  const dayOf = ({ contract }: Craft) =>
    company.contracts.find(({ id }) => id === contract)?.deadline ?? Infinity;
  const [ready] = company.crafts
    // What is meant for the own rocket is not sent with the rented one.
    .filter(({ id, stage }) => stage === 'ready' && hangarOf(company).rocket?.craft !== id)
    .toSorted((a, b) => Math.min(dayOf(a), 1e9) - Math.min(dayOf(b), 1e9));
  if (ready) return { kind: 'finish', craft: ready.id };
  const [job] = openJobs(company);
  return job && !craftAt(company, 'parts', 'assembly', 'testing')
    ? { kind: 'design', contract: job.id }
    : null;
}

/** Whether the client of that satellite wants it so soon that no rocket may come first. */
export function isUrgent(company: Company, step: SatelliteStep): boolean {
  const id =
    step.kind === 'design'
      ? step.contract
      : company.crafts.find((craft) => craft.id === step.craft)?.contract;
  const deadline = company.contracts.find((one) => one.id === id)?.deadline ?? null;
  return deadline !== null && deadline >= company.day && deadline - company.day <= URGENT;
}

const ABOUT_ROCKETS: readonly Step['kind'][] = [
  'pad',
  'rocket',
  'choose',
  'fire',
  'roll-out',
  'launch',
];

/** The satellite that waits beside the own rocket that Toni speaks of, so nobody forgets it. */
export function satelliteBeside(company: Company, step: Step): SatelliteStep | null {
  const rocket = ABOUT_ROCKETS.includes(step.kind) || (step.kind === 'enlarge' && step.why);
  return rocket ? satelliteStep(company) : null;
}

/**
 * What there is to do besides: the satellite that waits beside a rocket, or work for somebody who
 * would only wait. Nobody is sent there, and time goes on.
 */
export function besideStep(company: Company, step: Step): Step | null {
  if (step.kind !== 'wait' && step.kind !== 'free') return satelliteBeside(company, step);
  if (step.kind === 'wait' && step.why === 'quiet') return null;
  if (chapterOf(company) < 2 || lessonOf(company) || !mayRest(company)) return null;
  if (couldFly(company)) return { kind: 'choose', why: 'earn' };
  return openOffers(company).length > 0 && openJobs(company).length === 0 ? { kind: 'sign' } : null;
}

/** In chapter 5 the ship comes first. Whatever is left to do for Mars waits behind it. */
const marsFirst = (company: Company): MarsStep | null =>
  chapterOf(company) > 4 ? null : marsStep(company, KEEP);

/** What the player can do for the chapter of own rockets now, whatever else there is to do. */
export function rocketStep(company: Company): Step | null {
  const savings = savingsForPad(company);
  if (savings && savings.have >= savings.needed) return { kind: 'pad' };
  return (
    finishedRocket(company) ??
    europaStep(company) ??
    marsFirst(company) ??
    worksStep(company) ??
    moonStep(company, KEEP) ??
    flightStep(company) ??
    marsStep(company, KEEP) ??
    (chapterOf(company) > 1 && company.money >= POOR ? labStep(company) : null)
  );
}

/** Signed contracts that still need a spacecraft. */
export function openJobs(company: Company): Contract[] {
  return company.contracts.filter((contract) => {
    if (contract.stage !== 'signed') return false;
    const { done, needed } = progress(company, findMission(contract.mission));
    const working = company.crafts.filter((c) => c.contract === contract.id && c.stage !== 'gone');
    return working.length < needed - done;
  });
}

/** The first satellite is a guided lesson with one thing to do at a time. */
export type Lesson = 'hall' | 'works' | 'job' | 'team' | 'design' | 'making' | 'send' | 'rocket';

/** Where the player is in the lesson, or null once the first satellite has flown. */
export function lessonOf(company: Company): Lesson | null {
  if (company.reports.length > 0) return null;
  if (!has(company, 'hall')) return 'hall';
  if (levelOf(company, 'hall') === 0) return 'works';
  if (craftAt(company, 'waiting', 'flying')) return 'rocket';
  if (craftAt(company, 'ready')) return 'send';
  if (craftAt(company, 'parts', 'assembly', 'testing')) return 'making';
  if (!company.contracts.some((contract) => contract.stage === 'signed')) return 'job';
  return company.teams.assembly.leader ? 'design' : 'team';
}

/** Who wants to lead a team now. */
export const applicantsFor = (company: Company, team: TeamName): string[] =>
  company.applicants.filter((person) => LEADERS[person]?.team === team);

/**
 * The player chooses who builds the first satellite. An engineer and a helper come along, so the
 * first hire is one simple choice.
 */
export const hireFirstTeam =
  (person: string): Change =>
  (company) => {
    const why = hireLeader('assembly', person)(company);
    if (why) return why;
    const [engineer] = applicantsFor(company, 'engineering');
    if (engineer && !company.teams.engineering.leader) hireLeader('engineering', engineer)(company);
    if (company.teams.assembly.size === 0) setTeamSize('assembly', 1)(company);
    return null;
  };

/** So many people do their usual work without hurry. */
export const GOOD_SIZE: Readonly<Record<TeamName, number>> = {
  engineering: 2,
  assembly: 4,
  research: 3,
  operations: 2,
};

export type Area =
  | 'jobs'
  | 'craft'
  | 'rocket'
  | 'astronauts'
  | 'station'
  | 'mars'
  | 'europa'
  | 'build'
  | 'people'
  | 'research'
  | 'store'
  | 'extras'
  | 'wall';

/** The parts of the agency that the player can use already. They come one after another. */
export function areasOf(company: Company): Area[] {
  const flights = company.reports.length;
  if (flights === 0) return [];
  const areas: Area[] = ['jobs', 'craft', 'build'];
  if (levelOf(company, 'office') > 0) areas.push('people');
  if (levelOf(company, 'lab') > 0) areas.push('research');
  if (levelOf(company, 'warehouse') > 0) areas.push('store');
  // The workshop for rockets has a use as soon as there is a pad, or builders at one.
  if (chapterOf(company) > 1 && !savesForPad(company)) areas.splice(2, 0, 'rocket');
  if (company.astronauts) areas.splice(areas.indexOf('rocket') + 1, 0, 'astronauts');
  if (hasStation(company)) areas.splice(areas.indexOf('astronauts') + 1, 0, 'station');
  if (chapterOf(company) > 3 && areas.includes('rocket'))
    // The last journey takes the place of the one before. Its room has a door to the older one.
    areas.splice(areas.indexOf('build'), 0, company.europa ? 'europa' : 'mars');
  // First the second job, then the things that nobody needs.
  if (flights > 1) areas.push('extras', 'wall');
  return areas;
}

const has = (company: Company, kind: BuildingKind) =>
  company.buildings.some((building) => building.kind === kind);
const craftAt = (company: Company, ...stages: Craft['stage'][]) =>
  company.crafts.find((craft) => stages.includes(craft.stage));

export function nextStep(company: Company): Step {
  const step = duty(company);
  if (step.kind === 'wait' && step.why === 'quiet') return step;
  return step.kind === 'wait' || step.kind === 'free' ? (enlargement(company) ?? step) : step;
}

/** So long after a flight there is a hint about a larger building, days, and never a second one. */
const HINT = 25;

/** One larger building that would help right now, for a while after a flight. */
function enlargement(company: Company): Step | null {
  const last = company.reports.at(-1);
  // Whoever saves for the launch pad or the larger hall hears of nothing else to spend it on.
  if (!last || savingsForPad(company) || savingsForWorks(company)) return null;
  const fresh = last.day >= company.day - HINT;
  const failed = last.outcome !== 'success';
  const full = headcount(company) >= officeRoom(company);
  const helps: readonly (readonly [BuildingKind, boolean])[] = [
    // The vacuum chamber stands in the larger test centre.
    ['tests', fresh && failed && last.test === 'vacuum'],
    ['control', fresh && failed && last.trouble !== undefined],
    // The lab cannot work without its people, so that hint stays.
    ['office', full && (fresh || lacksScientists(company))],
    ['hall', fresh && benches(company) < 2 && jobsAtWork(company) > 1],
    ['lab', fresh && wantsRoom(company)],
  ];
  for (const [kind, now] of helps) {
    const building = company.buildings.find((one) => one.kind === kind);
    if (now && building && canEnlarge(company, kind))
      return { kind: 'enlarge', building: kind, id: building.id };
  }
  return null;
}

/** Whether a building can be made larger now without getting poor. One at a time is enough. */
const canEnlarge = (company: Company, kind: BuildingKind) =>
  levelLocked(company, 2) === null &&
  company.money >= BUILDINGS[kind][2].cost + LEFT &&
  company.buildings.every(({ works }) => works === null) &&
  company.buildings.find((one) => one.kind === kind)?.level === 1;

const lacksScientists = (company: Company) =>
  levelOf(company, 'lab') > 0 && people(company, 'research') < scientistsFor(company);

/** People that the lab needs for its next idea, or 0 if nothing has to be found out now. */
export function scientistsFor(company: Company): number {
  if (chapterOf(company) < 2) return wantsResearch(company) ? 3 : 0;
  // While they still work on something, nobody has to come.
  if (runningProjects(company).length > 0) return 0;
  return TECHNOLOGIES[nextIdea(company) ?? '']?.scientists ?? 0;
}

/** What the lab needs from the player now, or null. */
export function labStep(company: Company): Step | null {
  const needed = scientistsFor(company);
  if (levelOf(company, 'lab') === 0 || needed === 0) return null;
  const idea = nextIdea(company);
  const about = idea === null ? {} : { idea };
  if (people(company, 'research') >= needed)
    return runningProjects(company).length === 0 ? { kind: 'research', ...about } : null;
  const office = company.buildings.find(({ kind }) => kind === 'office');
  if (headcount(company) >= officeRoom(company) && office) {
    // Without a desk for them, a larger office comes first, if it is coming or can be paid.
    if (office.works) return null;
    if (idea === null) return canEnlarge(company, 'office') ? null : { kind: 'hire-scientists' };
    // Nobody is sent to look for people who could not sit down.
    return office.level === 1 &&
      levelLocked(company, 2) === null &&
      company.money >= BUILDINGS.office[2].cost + LEFT
      ? { kind: 'enlarge', building: 'office', id: office.id }
      : null;
  }
  return { kind: 'hire-scientists', ...about };
}

/** With so much in the bank nobody has to look for one more satellite, M. */
const ENOUGH = 8;
/** Whether time may simply pass: own rockets reach orbit, money is there, and something goes on. */
const mayRest = (company: Company): boolean =>
  hangarOf(company).orbits > 0 &&
  company.money >= ENOUGH &&
  (runningProjects(company).length > 0 ||
    hangarOf(company).rocket?.until != null ||
    company.buildings.some(({ works }) => works) ||
    // Everybody looks at the sky.
    (company.mars?.voyages.length ?? 0) > 0 ||
    ['joins', 'ready', 'way', 'tour'].includes(company.europa?.stage ?? '') ||
    buildDay(company) !== null);

const jobsAtWork = (company: Company) =>
  company.contracts.filter(({ stage }) => stage === 'signed').length;

/** Whether only the size of the lab keeps a second project from starting. */
const wantsRoom = (company: Company) =>
  runningProjects(company).length >= labRoom(company) &&
  Object.keys(TECHNOLOGIES).some((key) => canStart(company, key) === 'lab-is-busy');

/** What has to be done next, or what everybody is waiting for. */
function duty(company: Company): Step {
  if (!has(company, 'hall')) return { kind: 'build', building: 'hall' };
  if (isMourning(company)) return { kind: 'wait', why: 'quiet' };
  const signed = company.contracts.some((contract) => contract.stage === 'signed');
  const flown = company.reports.length > 0;
  const rocket = finishedRocket(company);
  if (rocket) return rocket;
  // It only takes a few days, and everybody walks along. Nothing else is worth missing it.
  const { rocket: made } = hangarOf(company);
  if (made?.stage === 'rolling') return { kind: 'wait', why: 'rolling' };
  const savings = savingsForPad(company);
  if (savings && savings.have >= savings.needed) return { kind: 'pad' };
  // Right after the first flight only the next job matters. Everything else can wait until then.
  const second = company.reports.length === 1 && openOffers(company).length > 0;
  if (!signed && (!flown || second)) return { kind: 'sign' };
  // A leader who assembles alone is slow and soon tired, and overlooks more.
  // Without money nobody hires, builds or looks for ideas. Only a job helps.
  const poor = flown && company.money < POOR;
  const alone =
    !poor && people(company, 'assembly') < 2 && headcount(company) < officeRoom(company);
  if (people(company, 'engineering') === 0 || people(company, 'assembly') === 0 || alone)
    return { kind: 'hire-builders' };
  // An own rocket comes before the next satellite, because it is built beside it and nobody waits
  // longer. The same goes for the lab and the builders. Only a client in a hurry comes first.
  const satellite = satelliteStep(company);
  const unfinished = levelOf(company, 'hall') === 0;
  const own = unfinished
    ? null
    : (europaStep(company) ??
      marsFirst(company) ??
      (poor ? null : worksStep(company)) ??
      moonStep(company, KEEP) ??
      flightStep(company) ??
      marsStep(company, KEEP) ??
      (poor || chapterOf(company) < 2 ? null : labStep(company)));
  if (own && !(satellite && isUrgent(company, satellite))) return own;
  if (satellite?.kind === 'finish') return satellite;
  if (unfinished) return { kind: 'wait', why: 'works' };
  if (satellite) return satellite;
  if (poor && !signed && openOffers(company).length > 0) return { kind: 'sign' };
  const wanted = has(company, 'office')
    ? company.reports.length > 1 && !has(company, 'lab')
      ? 'lab'
      : null
    : 'office';
  if (!poor && wanted) {
    if (freePlots(company) > 0) return { kind: 'build', building: wanted };
    const [offer] = landForSale(company);
    // Land without the money for the building would only make the player poor.
    const price = (offer?.price ?? 0) + BUILDINGS[wanted][1].cost + 1;
    if (offer?.ready && company.money >= price) return { kind: 'land', building: wanted };
  }
  const lab = poor ? null : labStep(company);
  if (lab) return lab;
  if (flown && !signed && openOffers(company).length > 0 && !mayRest(company))
    return { kind: 'sign' };
  if (made?.stage === 'building') return { kind: 'wait', why: 'own-rocket' };
  if (made?.stage === 'firing') return { kind: 'wait', why: 'firing' };
  if (made && launchClosed(company, made.job)) return { kind: 'wait', why: 'window' };
  if (craftAt(company, 'parts')) return { kind: 'wait', why: 'parts' };
  if (craftAt(company, 'assembly')) return { kind: 'wait', why: 'assembly' };
  if (craftAt(company, 'testing')) return { kind: 'wait', why: 'test' };
  if (craftAt(company, 'waiting')) return { kind: 'wait', why: 'rocket' };
  return { kind: 'free' };
}

/** Whether there is nothing for the player to do but wait. */
export const isWaiting = (company: Company): boolean => {
  const lesson = lessonOf(company);
  if (lesson) return lesson === 'works' || lesson === 'making' || lesson === 'rocket';
  const { kind } = duty(company);
  return kind === 'wait' || kind === 'free';
};

/** Whether nobody has any work, although the player could do something about it. */
export const isIdle = (company: Company): boolean =>
  lessonOf(company) === null &&
  !isWaiting(company) &&
  runningProjects(company).length === 0 &&
  hangarOf(company).rocket?.until == null &&
  !company.buildings.some(({ works }) => works) &&
  !company.crafts.some(({ stage }) =>
    ['parts', 'assembly', 'testing', 'waiting', 'flying'].includes(stage),
  );

/** Whether the milestone of the chapter still needs a technology. */
const wantsResearch = (company: Company) =>
  company.achieved.includes(FIRST_MISSION) &&
  findMission(MILESTONE).technologies.some((technology) => !knows(company, technology));
