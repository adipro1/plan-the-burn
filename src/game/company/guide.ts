import { LEADERS } from '../../data/company/leaders.ts';
import { FIRST_MISSION, findMission } from '../../data/company/missions.ts';
import { openOffers, progress } from './contracts.ts';
import { landForSale, levelOf, officeRoom } from './land.ts';
import { POOR } from './money.ts';
import { headcount, hireLeader, people, setTeamSize } from './people.ts';
import { knows, runningProjects } from './research.ts';
import type { Change } from './engine.ts';
import type { BuildingKind, Company, Contract, Craft, TeamName } from './state.ts';

/** The one thing that the game suggests next. The interface has a sentence for each. */
export type Step =
  | { readonly kind: 'build'; readonly building: BuildingKind }
  | { readonly kind: 'wait'; readonly why: 'works' | 'parts' | 'assembly' | 'test' | 'rocket' }
  | { readonly kind: 'sign' | 'hire-builders' | 'hire-scientists' | 'research' | 'free' }
  /** There is no room for the building, but a neighbour would sell now. */
  | { readonly kind: 'land'; readonly building: BuildingKind }
  | { readonly kind: 'design'; readonly contract: number }
  | { readonly kind: 'finish'; readonly craft: number };

export const MILESTONE = 'earth-photos';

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

export type Area = 'jobs' | 'craft' | 'build' | 'people' | 'research' | 'store' | 'extras' | 'wall';

/** The parts of the agency that the player can use already. They come one after another. */
export function areasOf(company: Company): Area[] {
  const flights = company.reports.length;
  if (flights === 0) return [];
  const areas: Area[] = ['jobs', 'craft', 'build'];
  if (levelOf(company, 'office') > 0) areas.push('people');
  if (levelOf(company, 'lab') > 0) areas.push('research');
  if (levelOf(company, 'warehouse') > 0) areas.push('store');
  // First the second job, then the things that nobody needs.
  if (flights > 1) areas.push('extras', 'wall');
  return areas;
}

const has = (company: Company, kind: BuildingKind) =>
  company.buildings.some((building) => building.kind === kind);
const craftAt = (company: Company, ...stages: Craft['stage'][]) =>
  company.crafts.find((craft) => stages.includes(craft.stage));

export function nextStep(company: Company): Step {
  if (!has(company, 'hall')) return { kind: 'build', building: 'hall' };
  const signed = company.contracts.some((contract) => contract.stage === 'signed');
  const flown = company.reports.length > 0;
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
  const job = openJobs(company)[0];
  if (job && !craftAt(company, 'parts', 'assembly', 'testing'))
    return { kind: 'design', contract: job.id };
  if (poor && !signed && openOffers(company).length > 0) return { kind: 'sign' };
  const wanted = has(company, 'office')
    ? company.reports.length > 1 && !has(company, 'lab')
      ? 'lab'
      : null
    : 'office';
  if (!poor && wanted) {
    if (company.buildings.length < company.plots) return { kind: 'build', building: wanted };
    const [offer] = landForSale(company);
    if (offer?.ready && company.money >= offer.price) return { kind: 'land', building: wanted };
  }
  if (!poor && levelOf(company, 'lab') > 0 && wantsResearch(company)) {
    if (people(company, 'research') < 3) return { kind: 'hire-scientists' };
    if (runningProjects(company).length === 0) return { kind: 'research' };
  }
  if (flown && !signed && openOffers(company).length > 0) return { kind: 'sign' };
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
  const { kind } = nextStep(company);
  return kind === 'wait' || kind === 'free';
};

/** Whether the agency only costs money, although the player could do something about it. */
export const isIdle = (company: Company): boolean =>
  lessonOf(company) === null &&
  !isWaiting(company) &&
  !company.crafts.some(({ stage }) =>
    ['parts', 'assembly', 'testing', 'waiting', 'flying'].includes(stage),
  );

/** Whether the milestone of the chapter still needs a technology. */
const wantsResearch = (company: Company) =>
  company.achieved.includes(FIRST_MISSION) &&
  findMission(MILESTONE).technologies.some((technology) => !knows(company, technology));
