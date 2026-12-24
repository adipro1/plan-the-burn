import { BUILDINGS } from '../../data/company/buildings.ts';
import { ABOVE_STATIONS, PADS } from '../../data/company/rockets.ts';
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
import { chapterOf, hangarOf, savesForPad } from './rocket/hangar.ts';
import { TECHNOLOGIES } from '../../data/company/technologies.ts';
import type { Change } from './engine.ts';
import type { Building, BuildingKind, Company, Contract, Craft, TeamName } from './state.ts';

/** The one thing that the game suggests next. The interface has a sentence for each. */
export type Step =
  | { readonly kind: 'build'; readonly building: BuildingKind }
  | {
      readonly kind: 'wait';
      readonly why:
        'works' | 'parts' | 'assembly' | 'test' | 'rocket' | 'own-rocket' | 'firing' | 'rolling';
    }
  /** The headland waits for the launch pad, and there is enough money for it. */
  | { readonly kind: 'pad' }
  /** Time for a rocket of their own: the first one, one more after a loss, or one for a job. */
  | { readonly kind: 'rocket'; readonly why: 'first' | 'again' | 'job' | 'higher' }
  /** The finished rocket should show its engines on the stand before it goes to the pad. */
  | { readonly kind: 'fire' }
  /** The finished rocket can go to the pad, or stands on it. */
  | { readonly kind: 'roll-out' | 'launch' }
  | { readonly kind: 'sign' | 'hire-builders' | 'hire-scientists' | 'research' | 'free' }
  /** There is no room for the building, but a neighbour would sell now. */
  | { readonly kind: 'land'; readonly building: BuildingKind }
  /** A larger building would help now. It can wait, so time goes on. */
  | {
      readonly kind: 'enlarge';
      readonly building: BuildingKind;
      readonly id: number;
      /** For a rocket that is too heavy for the small hall. */
      readonly why?: 'higher';
    }
  | { readonly kind: 'design'; readonly contract: number }
  | { readonly kind: 'finish'; readonly craft: number };

export const MILESTONE = 'earth-photos';

/** The first job for an own rocket. */
export const FIRST_ROCKET_JOB = 'weather-balloon';
/** M that stay in the bank for the next satellite when the pad or a rocket is suggested. */
const KEEP = 2;
/** M for a small rocket and its launch. */
const SMALL_ROCKET = 1;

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
  if (!rocket || level === 0) return null;
  // It waits for the satellite that it was built for.
  const waits = company.crafts.some(({ id, stage }) => id === rocket.craft && stage !== 'ready');
  if (rocket.stage === 'ready' && waits) return null;
  if (rocket.stage === 'ready')
    return { kind: firingChoice(company)?.advised ? 'fire' : 'roll-out' };
  return rocket.stage === 'pad' && company.money >= PADS[level].crew ? { kind: 'launch' } : null;
}

/** Whether the first job is done and only the bonus is left: higher than space stations fly. */
export function dreamsHigher(company: Company): boolean {
  const { jobs, highest } = hangarOf(company);
  return Boolean(jobs[FIRST_ROCKET_JOB]) && highest < ABOVE_STATIONS;
}

/** Whether everything has been done that the game has for own rockets so far. */
export function rocketsDone(company: Company): boolean {
  const { jobs, highest } = hangarOf(company);
  return Boolean(jobs[FIRST_ROCKET_JOB]) && highest >= ABOVE_STATIONS;
}

/** The hall that is too small for a rocket that gets so high, or null. */
export function hallForHigher(company: Company): Building | null {
  if (!dreamsHigher(company) || levelOf(company, 'hall') > 1) return null;
  return company.buildings.find(({ kind, works }) => kind === 'hall' && !works) ?? null;
}

/** How far the money for that hall is, or null if nobody needs it. */
export function savingsForHall(
  company: Company,
): { readonly have: number; readonly needed: number } | null {
  if (!hallForHigher(company)) return null;
  const needed = BUILDINGS.hall[2].cost + LEFT;
  return { have: Math.max(0, Math.min(needed, company.money)), needed };
}

/** The larger hall for the bonus, as soon as it can be paid. */
function largerHall(company: Company): Step | null {
  const building = hallForHigher(company);
  return building && canEnlarge(company, 'hall')
    ? { kind: 'enlarge', building: 'hall', id: building.id, why: 'higher' }
    : null;
}

/** A reason for another rocket, as long as a satellite could still be paid besides. */
export function nextRocketStep(company: Company): Step | null {
  const { rocket, reports, jobs } = hangarOf(company);
  if (chapterOf(company) < 2 || rocket || savesForPad(company)) return null;
  if (company.money < SMALL_ROCKET + KEEP) return null;
  const last = reports.at(-1);
  if (!last) return { kind: 'rocket', why: 'first' };
  if (rocketsDone(company)) return null;
  if (!last.success) return { kind: 'rocket', why: 'again' };
  if (!jobs[FIRST_ROCKET_JOB]) return { kind: 'rocket', why: 'job' };
  return levelOf(company, 'hall') > 1 ? { kind: 'rocket', why: 'higher' } : null;
}

/** From so many days before a deadline on, the player is reminded of it. */
export const DUE_SOON = 30;
/** From here on no rocket comes before the satellite, days. Until then it stands beside it. */
const URGENT = 14;
/** So long after the flight of an own rocket everybody still talks about it, days. */
const TALK = 10;
const justFlown = (company: Company) =>
  (hangarOf(company).reports.at(-1)?.day ?? -Infinity) >= company.day - TALK;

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
function isUrgent(company: Company, step: SatelliteStep): boolean {
  const id =
    step.kind === 'design'
      ? step.contract
      : company.crafts.find((craft) => craft.id === step.craft)?.contract;
  const deadline = company.contracts.find((one) => one.id === id)?.deadline ?? null;
  return deadline !== null && deadline >= company.day && deadline - company.day <= URGENT;
}

const ABOUT_ROCKETS: readonly Step['kind'][] = ['pad', 'rocket', 'fire', 'roll-out', 'launch'];

/** The satellite that waits beside the own rocket that Toni speaks of, so nobody forgets it. */
export function satelliteBeside(company: Company, step: Step): SatelliteStep | null {
  const rocket = ABOUT_ROCKETS.includes(step.kind) || (step.kind === 'enlarge' && step.why);
  return rocket ? satelliteStep(company) : null;
}

/** What the player can do for the chapter of own rockets now, whatever else there is to do. */
export function rocketStep(company: Company): Step | null {
  const savings = savingsForPad(company);
  if (savings && savings.have >= savings.needed) return { kind: 'pad' };
  return finishedRocket(company) ?? nextRocketStep(company) ?? largerHall(company);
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
  'jobs' | 'craft' | 'rocket' | 'build' | 'people' | 'research' | 'store' | 'extras' | 'wall';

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
  if (step.kind === 'wait' || step.kind === 'free')
    return largerHall(company) ?? enlargement(company) ?? step;
  // Right after a flight the next dream comes before the usual work.
  const usual = step.kind === 'sign' || step.kind === 'finish' || step.kind === 'design';
  const urgent = (step.kind === 'finish' || step.kind === 'design') && isUrgent(company, step);
  return (usual && !urgent && justFlown(company) ? largerHall(company) : null) ?? step;
}

/** So long after a flight there is a hint about a larger building, days, and never a second one. */
const HINT = 25;
/** M that have to be left after an enlargement: the next satellite and its launch. */
const LEFT = 3;

/** One larger building that would help right now, for a while after a flight. */
function enlargement(company: Company): Step | null {
  const last = company.reports.at(-1);
  // Whoever saves for the launch pad or the larger hall hears of nothing else to spend it on.
  if (!last || savingsForPad(company) || savingsForHall(company)) return null;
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
  levelOf(company, 'lab') > 0 && wantsResearch(company) && people(company, 'research') < 3;

const jobsAtWork = (company: Company) =>
  company.contracts.filter(({ stage }) => stage === 'signed').length;

/** Whether only the size of the lab keeps a second project from starting. */
const wantsRoom = (company: Company) =>
  runningProjects(company).length >= labRoom(company) &&
  Object.keys(TECHNOLOGIES).some((key) => canStart(company, key) === 'lab-is-busy');

/** What has to be done next, or what everybody is waiting for. */
function duty(company: Company): Step {
  if (!has(company, 'hall')) return { kind: 'build', building: 'hall' };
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
  // longer. Only a client who is in a hurry comes first, and the bonus can wait for everybody.
  const satellite = satelliteStep(company);
  const unfinished = levelOf(company, 'hall') === 0;
  const fly = unfinished ? null : nextRocketStep(company);
  const bonus = fly?.kind === 'rocket' && fly.why === 'higher' && !justFlown(company);
  if (fly && !bonus && !(satellite && isUrgent(company, satellite))) return fly;
  if (satellite?.kind === 'finish') return satellite;
  if (unfinished) return { kind: 'wait', why: 'works' };
  if (satellite) return satellite;
  if (fly) return fly;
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
  if (!poor && levelOf(company, 'lab') > 0 && wantsResearch(company)) {
    // Without a desk for them, a larger office comes first, if it is coming or can be paid.
    const soon =
      headcount(company) >= officeRoom(company) &&
      (canEnlarge(company, 'office') ||
        company.buildings.some(({ kind, works }) => kind === 'office' && works));
    if (people(company, 'research') < 3) {
      if (!soon) return { kind: 'hire-scientists' };
    } else if (runningProjects(company).length === 0) return { kind: 'research' };
  }
  if (flown && !signed && openOffers(company).length > 0) return { kind: 'sign' };
  if (made?.stage === 'building') return { kind: 'wait', why: 'own-rocket' };
  if (made?.stage === 'firing') return { kind: 'wait', why: 'firing' };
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
