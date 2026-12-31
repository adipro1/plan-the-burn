import { BODIES } from '../../data/company/bodies.ts';
import { BUILDINGS } from '../../data/company/buildings.ts';
import { MISSIONS } from '../../data/company/missions.ts';
import { MOMENTS } from '../../data/company/moments.ts';
import { PARTS } from '../../data/company/parts.ts';
import { mendAstronauts } from './astronauts/save.ts';
import { handlers } from './company.ts';
import { mendMars } from './mars/save.ts';
import { mendOrbital } from './orbital/save.ts';
import { homeChoices } from './rocket/home.ts';
import { comebackChoices } from './rocket/comeback.ts';
import { capsuleFor, isCapsule, isDesign } from './rocket/capsule.ts';
import { crewChoices, endCrew } from './rocket/crewFlight.ts';
import { meetChoices } from './rocket/meet.ts';
import { moonChoices } from './rocket/moon.ts';
import { endMoonwalk, isMoonMemory, moonwalkChoices } from './rocket/moonwalk.ts';
import type { ComingBack, RocketReport } from './rocket/hangar.ts';
import { ENGINES, NOSES, WIDTHS } from '../../data/company/rockets.ts';
import type { Company, ResearchProject } from './state.ts';
import { TECHNOLOGIES } from '../../data/company/technologies.ts';

/** Changes whenever an older save could no longer be read as it is. */
export const SAVE_VERSION = 1;

export interface Save {
  readonly company: Company;
  /** The last notice that the player has seen. */
  readonly seen: number;
}

export const writeSave = (save: Save): string => JSON.stringify({ version: SAVE_VERSION, ...save });

/** Reads a save. Anything broken gives null, so it can never crash the game. */
export function readSave(text: string | null): Save | null {
  if (!text) return null;
  try {
    const save = JSON.parse(text) as unknown;
    if (!isRecord(save) || save['version'] !== SAVE_VERSION) return null;
    const { company, seen } = save;
    // Broken people cost the astronauts, not the agency. Their entries in the calendar go first.
    if (isRecord(company) && Array.isArray(company['calendar'])) {
      mendAstronauts(company as unknown as Company);
      mendOrbital(company as unknown as Company);
    }
    if (!isCompany(company) || !isNumber(seen)) return null;
    // The crew's opinions are not worth losing a game for: whatever is odd is left out.
    if (company.crew !== undefined && !isCrew(company.crew)) delete company.crew;
    mendMars(company);
    if (company.aunt !== undefined && !(isNumber(company.aunt) && company.aunt >= 0))
      delete company.aunt;
    if (company.tips !== undefined && !isWords(company.tips)) delete company.tips;
    if (company.skips !== undefined && !(isNumber(company.skips) && company.skips >= 0))
      delete company.skips;
    if (company.chapter !== undefined && ![1, 2, 3, 4, 5].includes(company.chapter))
      delete company.chapter;
    // A broken hangar costs the rockets, not the whole agency.
    if (company.hangar !== undefined && !isHangar(company.hangar)) {
      delete company.hangar;
      company.calendar = company.calendar.filter(({ type }) => !type.startsWith('rocket-'));
    }
    const { investors } = company;
    if (
      investors !== undefined &&
      !(isRecord(investors) && isNumber(investors.day) && isNumber(investors.owed))
    )
      delete company.investors;
    if (company.moonwalk !== undefined && !isMoonMemory(company.moonwalk)) delete company.moonwalk;
    mendStages(company);
    mendCapsules(company);
    dropBrokenPhase(company);
    company.research = company.research.map(asToday);
    return { company, seen };
  } catch {
    return null;
  }
}

const isWords = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((one) => typeof one === 'string');

/** Work that was begun when an idea took longer keeps its share of the whole. */
function asToday(project: ResearchProject): ResearchProject {
  const work = TECHNOLOGIES[project.technology]?.work;
  if (work === undefined || project.needed === work || !(project.needed > 0)) return project;
  return { ...project, done: (project.done / project.needed) * work, needed: work };
}

/** A way home or a meeting that nobody can go on with ends as if there had been none. */
function dropBrokenPhase({ hangar }: Company): void {
  const last = hangar?.reports.at(-1);
  if (!hangar || !last) return;
  const put = (report: RocketReport) => (hangar.reports[hangar.reports.length - 1] = report);
  if (last.back?.end === null && !isBackWhole(last.back)) {
    const { back: _, ...rest } = last;
    put(rest);
    return dropBrokenPhase({ hangar } as Company);
  }
  if (!last.phase) return;
  try {
    const { phase } = last;
    if (phase.end !== null) return;
    if (phase.kind === 'crew') {
      // Both have to work: the next question, and the end without any.
      crewChoices(phase.plan, phase.choices);
      endCrew(phase.plan, phase.choices);
      return;
    }
    if (phase.kind === 'home' && homeChoices(phase.plan, phase.choice)) return;
    if (phase.kind === 'moonwalk') {
      if (!moonwalkChoices(phase.plan, phase.choices)) throw new Error('Nothing left to ask.');
      endMoonwalk(phase.plan, phase.choices);
      return;
    }
    if (phase.kind === 'moon' && moonChoices(phase.plan, phase.choices)) return;
    if (phase.kind === 'meet' && meetChoices(phase.plan, phase.choices).length > 0) return;
  } catch {
    // It comes from another version of the game.
  }
  const { phase: _, ...rest } = last;
  put(rest);
}
/** Whether the way back of a first stage can go on, with or without a question. */
function isBackWhole({ plan, choice }: ComingBack): boolean {
  try {
    comebackChoices(plan, choice);
    return true;
  } catch {
    return false;
  }
}
/** A capsule that nobody can read is drawn anew. The one on a rocket gets the drawing of today. */
function mendCapsules(company: Company): void {
  if (company.capsule !== undefined && !isCapsule(company.capsule)) delete company.capsule;
  const { hangar } = company;
  if (!hangar) return;
  const { rocket } = hangar;
  if (rocket) {
    const wanted = capsuleFor(company, rocket.job);
    if (!wanted) delete rocket.capsule;
    else if (!isDesign(rocket.capsule)) rocket.capsule = wanted;
    const { crew } = rocket;
    const known = company.astronauts?.crew.map(({ person }) => person) ?? [];
    if (crew !== undefined && !(Array.isArray(crew) && crew.every((one) => known.includes(one))))
      delete rocket.crew;
  }
  hangar.reports = hangar.reports.map((report) => {
    if (report.capsule === undefined || isDesign(report.capsule)) return report;
    const { capsule: _, crew: _crew, phase: _phase, ...rest } = report;
    return rest;
  });
}
/** Whatever is odd about landings and used stages is left out. The rockets stay. */
function mendStages({ hangar }: Company): void {
  if (!hangar) return;
  const isUsed = (one: unknown) =>
    isRecord(one) && isNumber(one['flights']) && isNumber(one['since']);
  const { places, lessons, stages, moon } = hangar;
  if (places !== undefined && !(isRecord(places) && Object.values(places).every(isNumber)))
    delete hangar.places;
  if (
    lessons !== undefined &&
    !(
      isRecord(lessons) &&
      [lessons.tries, lessons.landed].every(isNumber) &&
      Array.isArray(lessons.seen)
    )
  )
    delete hangar.lessons;
  if (stages !== undefined) {
    const whole = Array.isArray(stages)
      ? stages.filter((one) => isUsed(one) && isPlan({ nose: 'test-nose', stages: [one.stage] }))
      : [];
    if (whole.length > 0) hangar.stages = whole;
    else delete hangar.stages;
  }
  if (
    moon !== undefined &&
    !(Array.isArray(moon) && moon.every((one) => isRecord(one) && isNumber(one['day'])))
  )
    delete hangar.moon;
  if (hangar.rocket?.used !== undefined && !isUsed(hangar.rocket.used)) delete hangar.rocket.used;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isPlan = (value: unknown): boolean =>
  isRecord(value) &&
  typeof value['nose'] === 'string' &&
  value['nose'] in NOSES &&
  Array.isArray(value['stages']) &&
  value['stages'].length > 0 &&
  value['stages'].every(
    (one: unknown) =>
      isRecord(one) &&
      String(one['engine']) in ENGINES &&
      String(one['width']) in WIDTHS &&
      isNumber(one['count']) &&
      isNumber(one['tank']),
  );

const isListOrNothing = (value: unknown) => value === undefined || Array.isArray(value);

function isHangar(value: unknown): boolean {
  if (!isRecord(value)) return false;
  const { draft, rocket, reports, engines, flown, highest, orbits, jobs, unread } = value;
  const { paid, rode } = value;
  const holds = (one: unknown) => isRecord(one) && isPlan(one['plan']);
  return (
    (draft === null || holds(draft)) &&
    (rocket === null ||
      (holds(rocket) &&
        isRecord(rocket) &&
        Array.isArray(rocket['faults']) &&
        Array.isArray(rocket['risks']) &&
        [rocket['firings'], rocket['offers'], rocket['late'], rocket['seats']].every(
          isListOrNothing,
        ))) &&
    Array.isArray(reports) &&
    reports.every(holds) &&
    [engines, flown, jobs, paid ?? {}, rode ?? {}].every(isRecord) &&
    isNumber(highest) &&
    isNumber(orbits) &&
    (unread === undefined || isNumber(unread))
  );
}

const LISTS = [
  'bookings',
  'buildings',
  'applicants',
  'stock',
  'designs',
  'crafts',
  'contracts',
  'technologies',
  'research',
  'satellites',
  'reports',
  'achieved',
  'calendar',
  'notices',
] as const;
const NUMBERS = ['day', 'dice', 'nextId', 'money', 'plots'] as const;
const TEAMS = ['engineering', 'assembly', 'research', 'operations'] as const;

function isCrew(value: unknown): boolean {
  if (!isRecord(value) || !isNumber(value['next']) || !isNumber(value['lastBet'])) return false;
  const { moment, told, open, met, fame } = value;
  const isMoment = (one: unknown) =>
    isRecord(one) &&
    typeof one['key'] === 'string' &&
    one['key'] in MOMENTS &&
    Array.isArray(one['people']) &&
    one['people'].length === 2;
  const isEnd = (one: unknown) =>
    isMoment(one) && isRecord(one) && isNumber(one['end']) && isNumber(one['choice']);
  return (
    (moment === null || isMoment(moment)) &&
    (told === null || isEnd(told)) &&
    Array.isArray(open) &&
    open.every(isEnd) &&
    isRecord(met) &&
    Array.isArray(fame) &&
    fame.every((one) => isRecord(one) && isNumber(one['day']) && isNumber(one['by']))
  );
}

const known = (key: string) => PARTS[key] !== undefined || BODIES[key] !== undefined;

/** Checks everything that the rules would stumble over: the shape, and the names of things. */
function isCompany(value: unknown): value is Company {
  if (!isRecord(value) || value['version'] !== 1) return false;
  if (typeof value['name'] !== 'string' || typeof value['rescue'] !== 'boolean') return false;
  if (!['easy', 'normal', 'hard'].includes(value['difficulty'] as string)) return false;
  if (!NUMBERS.every((key) => isNumber(value[key]))) return false;
  if (!LISTS.every((key) => Array.isArray(value[key]))) return false;
  const { teams } = value;
  if (!isRecord(teams)) return false;
  if (!TEAMS.every((team) => isRecord(teams[team]) && isNumber(teams[team]['size']))) return false;
  const company = value as unknown as Company;
  return (
    company.calendar.every((entry) => entry.type in handlers && isNumber(entry.day)) &&
    company.buildings.every((building) => building.kind in BUILDINGS) &&
    company.contracts.every((one) => MISSIONS.some((mission) => mission.key === one.mission)) &&
    company.stock.every((item) => known(item.part)) &&
    company.designs.every(
      (design) => BODIES[design.body] !== undefined && Object.values(design.parts).every(known),
    )
  );
}
