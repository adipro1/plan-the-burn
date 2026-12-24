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
import { chapterOf, hangarOf, savesForPad } from './rocket/hangar.ts';
import { TECHNOLOGIES } from '../../data/company/technologies.ts';
import type { Change } from './engine.ts';
import type { BuildingKind, Company, Contract, Craft, TeamName } from './state.ts';

/** The one thing that the game suggests next. The interface has a sentence for each. */
export type Step =
  | { readonly kind: 'build'; readonly building: BuildingKind }
  | {
      readonly kind: 'wait';
      readonly why: 'works' | 'parts' | 'assembly' | 'test' | 'rocket' | 'own-rocket' | 'rolling';
    }
  /** The headland waits for the launch pad, and there is enough money for it. */
  | { readonly kind: 'pad' }
  /** Time for a rocket of their own: the first one, one more after a loss, or one for a job. */
  | { readonly kind: 'rocket'; readonly why: 'first' | 'again' | 'job' }
  /** The finished rocket can go to the pad, or stands on it. */
  | { readonly kind: 'roll-out' | 'launch' }
  | { readonly kind: 'sign' | 'hire-builders' | 'hire-scientists' | 'research' | 'free' }
  /** There is no room for the building, but a neighbour would sell now. */
  | { readonly kind: 'land'; readonly building: BuildingKind }
  /** A larger building would help now. It can wait, so time goes on. */
  | { readonly kind: 'enlarge'; readonly building: BuildingKind; readonly id: number }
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
  if (rocket.stage === 'ready') return { kind: 'roll-out' };
  return rocket.stage === 'pad' && company.money >= PADS[level].crew ? { kind: 'launch' } : null;
}

/** A reason for another rocket, as long as a satellite could still be paid besides. */
export function nextRocketStep(company: Company): Step | null {
  const { rocket, reports, jobs } = hangarOf(company);
  if (chapterOf(company) < 2 || rocket || savesForPad(company)) return null;
  if (company.money < SMALL_ROCKET + KEEP) return null;
  const last = reports.at(-1);
  if (!last) return { kind: 'rocket', why: 'first' };
  if (!last.success) return { kind: 'rocket', why: 'again' };
  return jobs[FIRST_ROCKET_JOB] ? null : { kind: 'rocket', why: 'job' };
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
  return step.kind === 'wait' || step.kind === 'free' ? (enlargement(company) ?? step) : step;
}

/** So long after a flight there is a hint about a larger building, days, and never a second one. */
const HINT = 25;
/** M that have to be left after an enlargement: the next satellite and its launch. */
const LEFT = 3;

/** One larger building that would help right now, for a while after a flight. */
function enlargement(company: Company): Step | null {
  const last = company.reports.at(-1);
  if (!last) return null;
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
  const ready = craftAt(company, 'ready');
  if (ready) return { kind: 'finish', craft: ready.id };
  if (levelOf(company, 'hall') === 0) return { kind: 'wait', why: 'works' };
  // The first own rocket and a new try after a loss come before the next satellite: they are built
  // beside it, so nobody waits longer. A rocket for a job can wait until the satellite is drawn.
  const fly = nextRocketStep(company);
  if (fly?.kind === 'rocket' && fly.why !== 'job') return fly;
  const job = openJobs(company)[0];
  if (job && !craftAt(company, 'parts', 'assembly', 'testing'))
    return { kind: 'design', contract: job.id };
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
