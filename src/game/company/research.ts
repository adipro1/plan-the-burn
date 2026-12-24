import { PERKS } from '../../data/company/buildings.ts';
import { NOT_BUILT, TECHNOLOGIES } from '../../data/company/technologies.ts';
import type { Technology } from '../../data/company/technologies.ts';
import { chapterOf } from './rocket/hangar.ts';
import { cancel, schedule, tell } from './engine.ts';
import type { Change, Handlers, Refusal } from './engine.ts';
import { labRoom, perk } from './land.ts';
import { people, strength } from './people.ts';
import type { Company, ResearchProject } from './state.ts';

/** A team of strength 1 is four people, so it does four scientist days in a day. */
const DAILY_WORK = 4;

/** Part of the remaining work that the data of a fitting mission saves. */
const DATA_HELPS = 0.25;

/**
 * A project is running as long as it has an entry in the calendar. A stopped one stays in the
 * list without an entry, so its work is kept and it costs nothing.
 *
 * Work is added once a day, with the team as it is on that day. A new or tired scientist counts
 * from the next day on, and the result does not depend on the speed of time.
 */
export const researchHandlers: Handlers = {
  research(company, about) {
    const project = company.research.find((one) => TECHNOLOGIES[one.technology]?.number === about);
    if (!project) return;
    // Its own entry has just left the calendar, so it is not among the running ones.
    project.done += dailyWork(company, runningProjects(company).length + 1);
    if (project.done < project.needed) schedule(company, company.day + 1, 'research', about);
    else finish(company, project);
  },
};

/** The technologies that an agency can work on in its chapter, known ones included. */
export const technologiesOf = (company: Company): string[] =>
  Object.entries(TECHNOLOGIES)
    .filter(([key, { chapter }]) => chapter <= chapterOf(company) && !NOT_BUILT.has(key))
    .map(([key]) => key);

/** The reason why a project cannot start now, or null if it can. */
export function canStart(company: Company, technology: string): Refusal | null {
  const info = TECHNOLOGIES[technology];
  if (!info) return 'unknown-technology';
  if (knows(company, technology)) return 'already-known';
  if (isRunning(company, technology)) return 'already-researching';
  if (info.chapter > chapterOf(company) || NOT_BUILT.has(technology)) return 'chapter-not-open';
  if (info.needs.some((needed) => !knows(company, needed))) return 'needs-other-technology';
  const room = labRoom(company);
  if (room === 0) return 'needs-lab';
  if (runningProjects(company).length >= room) return 'lab-is-busy';
  if (people(company, 'research') < scientistsBusy(company) + info.scientists)
    return 'too-few-scientists';
  if (company.money < info.monthly) return 'no-money-for-research';
  return null;
}

/** Starts a project, or goes on with one that was stopped. */
export function startResearch(technology: string): Change {
  return (company) => {
    const why = canStart(company, technology);
    if (why) return why;
    const info = TECHNOLOGIES[technology] as Technology;
    projectFor(company, technology, info);
    schedule(company, company.day + 1, 'research', info.number);
    return null;
  };
}

export function stopResearch(technology: string): Change {
  return (company) => {
    const info = TECHNOLOGIES[technology];
    if (!info || !isRunning(company, technology)) return 'not-researching';
    cancel(company, 'research', info.number);
    company.research = company.research.filter(
      (one) => one.technology !== technology || one.done > 0,
    );
    return null;
  };
}

export function isRunning(company: Company, technology: string): boolean {
  const number = TECHNOLOGIES[technology]?.number;
  return company.calendar.some((entry) => entry.type === 'research' && entry.about === number);
}

/** The projects that people work on now, without the stopped ones. */
export function runningProjects(company: Company): ResearchProject[] {
  return company.research.filter((project) => isRunning(company, project.technology));
}

/** Money that the running projects need in one month, M. */
export function researchCosts(company: Company): number {
  return sumOverRunning(company, (info) => info.monthly);
}

export function knows(company: Company, technology: string): boolean {
  return company.technologies.includes(technology);
}

/** Days until a project is done if nothing changes. Null if nobody works on it. */
export function daysLeft(company: Company, technology: string): number | null {
  const project = runningProjects(company).find((one) => one.technology === technology);
  const daily = dailyWork(company, runningProjects(company).length);
  if (!project || daily <= 0) return null;
  return Math.max(1, Math.ceil((project.needed - project.done) / daily));
}

/**
 * The last day of every running project if nothing changes, the first one first. Whoever is left
 * gets the whole team, and a larger lab counts from the day on which it is finished.
 */
export function researchEnds(company: Company): { technology: string; day: number }[] {
  const running = runningProjects(company).map(({ technology, done, needed }) => ({
    technology,
    left: needed - done,
  }));
  const larger = company.buildings.find(({ kind, works }) => kind === 'lab' && works)?.works;
  const now = perk(company, 'lab')?.pace ?? 1;
  const later = larger ? Math.max(now, PERKS.lab[larger.level].pace) : now;
  const work = DAILY_WORK * strength(company, 'research');
  const ends: { technology: string; day: number }[] = [];
  if (work <= 0) return ends;
  let left = running;
  for (let day = company.day + 1; left.length > 0; day++) {
    const pace = larger && day > larger.ready ? later : now;
    const share = (work * pace) / left.length;
    for (const one of left) one.left -= share;
    for (const { technology, left: rest } of left) if (rest <= 0) ends.push({ technology, day });
    left = left.filter((one) => one.left > 0);
  }
  return ends;
}

/**
 * Data of a mission helps the projects that it fits, also those that have not started yet. It
 * saves a part of the remaining work, so the same data helps less and less. `share` is less than 1
 * if only a part of the data has arrived.
 */
export function useData(company: Company, mission: string, share = 1): void {
  for (const [technology, info] of Object.entries(TECHNOLOGIES)) {
    if (!info.helpedBy.includes(mission) || knows(company, technology)) continue;
    const project = projectFor(company, technology, info);
    project.done += (project.needed - project.done) * DATA_HELPS * share;
    tell(company, 'research-data', { technology, mission });
  }
}

/** The team shares its time evenly between the running projects. */
function dailyWork(company: Company, projects: number): number {
  const lab = perk(company, 'lab')?.pace ?? 1;
  return (DAILY_WORK * strength(company, 'research') * lab) / projects;
}

function finish(company: Company, project: ResearchProject): void {
  company.research = company.research.filter((one) => one !== project);
  company.technologies.push(project.technology);
  tell(company, 'research-done', { technology: project.technology }, true);
}

function projectFor(company: Company, technology: string, info: Technology): ResearchProject {
  const known = company.research.find((one) => one.technology === technology);
  if (known) return known;
  const project = { technology, done: 0, needed: info.work };
  company.research.push(project);
  return project;
}

/** People that the running projects need. */
export const scientistsBusy = (company: Company) =>
  sumOverRunning(company, (info) => info.scientists);

function sumOverRunning(company: Company, value: (info: Technology) => number): number {
  return runningProjects(company).reduce((sum, { technology }) => {
    const info = TECHNOLOGIES[technology];
    return info ? sum + value(info) : sum;
  }, 0);
}
