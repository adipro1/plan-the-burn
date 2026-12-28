import { isMourning } from './astronauts/crew.ts';
import { LEADERS } from '../../data/company/leaders.ts';
import { MOMENTS } from '../../data/company/moments.ts';
import type { Choice, Effect, End, MomentInfo, Nature, Need } from '../../data/company/moments.ts';
import { maybeBet } from './bets.ts';
import { pick } from './contracts.ts';
import { book, cancel, newId, roll, schedule, tell } from './engine.ts';
import type { Change, Handlers } from './engine.ts';
import { addFame, crewOf } from './fame.ts';
import { officeRoom } from './land.ts';
import { checkMoney, POOR, relieve } from './money.ts';
import { headcount, TEAMS, TIRED } from './people.ts';
import { runningProjects } from './research.ts';
import { hangarOf } from './rocket/hangar.ts';
import type { Company, Craft, MomentEnd, TeamName } from './state.ts';

/** Days between two moments, at least, and how many more the dice can add. */
const REST = 50;
const MORE_REST = 30;
/** After so many days a moment may come again, once the others have been. */
const FORGOTTEN = 540;
/** Nobody has time for this so shortly before a launch. */
const CLOSE_TO_LAUNCH = 3;
/** How long a flight is on everybody's mind. */
const FRESH = 25;
/** With less than this nobody is asked for money. */
const SPARE = POOR + 0.4;

export const TONI = 'toni';

/** How somebody sees the world. Toni, who founded the agency with the player, is an optimist. */
export const natureOf = (person: string): Nature => LEADERS[person]?.nature ?? 'optimist';

/** Days after the first people on the Moon in which nobody comes with a small thing. */
const PROUD = 14;
export const isProud = ({ moonwalk, day }: Company): boolean =>
  moonwalk !== undefined && day < moonwalk.day + PROUD;

/** Called once a week, after everything else of that day. */
export function passCrewWeek(company: Company): void {
  // In the first days after a loss nobody comes with a small thing.
  if (company.reports.length === 0 || isMourning(company) || isProud(company)) return;
  maybeBet(company);
  const crew = crewOf(company);
  if (crew.moment || crew.told || company.rescue) return;
  const great = afterGreatFlight(company);
  if (company.day < crew.next && great === undefined) return;
  const flight = company.calendar.find(({ type }) => type === 'flight');
  if (flight && flight.day - company.day < CLOSE_TO_LAUNCH) return;
  const key = great ?? pick(company, possible(company));
  if (key) begin(company, key);
}

/** What the crew says to the first success of a great job, once and only while it is fresh. */
function afterGreatFlight(company: Company): string | undefined {
  const { reports } = hangarOf(company);
  const { met } = crewOf(company);
  return Object.keys(MOMENTS).find(
    (key) =>
      met[key] === undefined &&
      reports.some(
        ({ job, success, phase, day }) =>
          success &&
          job !== null &&
          (!phase || phase.end !== null) &&
          day > company.day - FRESH &&
          MOMENTS[key]?.after?.includes(job),
      ),
  );
}

/** The moments that fit today. Those that have never been come first. */
function possible(company: Company): string[] {
  const { met } = crewOf(company);
  const fits = Object.keys(MOMENTS).filter((key) => {
    const info = MOMENTS[key];
    return (
      !info?.after &&
      info?.needs.every((need) => isTrue(company, need)) &&
      (company.money >= SPARE || !info.choices.some(canCost))
    );
  });
  const fresh = fits.filter((key) => met[key] === undefined);
  return fresh.length > 0 ? fresh : fits.filter((key) => company.day - (met[key] ?? 0) > FORGOTTEN);
}

/** Somebody without money hears no ideas that cost some, except from the man in the shiny suit. */
const canCost = ({ now, after = 0, ends }: Choice) =>
  (now?.money ?? 0) < 0 || (after < 60 && ends.some(({ money = 0 }) => money < 0));

function isTrue(company: Company, need: Need): boolean {
  const last = company.reports.at(-1);
  const fresh = last !== undefined && last.day > company.day - FRESH;
  const at = (...stages: Craft['stage'][]) =>
    company.crafts.some((craft) => stages.includes(craft.stage));
  switch (need) {
    case 'hall-busy':
      return at('assembly');
    case 'waiting-for-parts':
      return at('parts');
    case 'on-rocket':
      return at('waiting');
    case 'building':
      return company.buildings.some((building) => building.works);
    case 'researching':
      return runningProjects(company).length > 0;
    case 'engineer':
      return company.teams.engineering.leader !== null;
    case 'free-desk':
      return headcount(company) < officeRoom(company) && company.teams.assembly.leader !== null;
    case 'just-won':
      return fresh && last.outcome === 'success' && company.reports.length > 1;
    case 'just-lost':
      return fresh && last.outcome === 'lost';
    case 'tired':
      return TEAMS.some((team) => company.teams[team].tired >= TIRED);
    case 'poor':
      return company.money < 5;
    case 'signed':
      return company.contracts.some(({ stage }) => stage === 'signed');
  }
}

function begin(company: Company, key: string): void {
  const info = MOMENTS[key];
  const people = info && speakers(company, info);
  if (!people) return;
  const crew = crewOf(company);
  crew.moment = { id: newId(company), key, day: company.day, people };
  crew.met[key] = company.day;
  tell(company, 'moment', { moment: key }, true);
}

/** How well somebody fits: 0 for the first of the characters. */
const place = (natures: readonly Nature[], person: string) => {
  const at = natures.indexOf(natureOf(person));
  return at < 0 ? natures.length : at;
};

/** Two people who would say such things. The character decides who argues for what. */
function speakers(company: Company, { bold, wary }: MomentInfo): [string, string] | null {
  const here = [...TEAMS.flatMap((team) => company.teams[team].leader?.person ?? []), TONI];
  // Toni has an opinion about everything, but leaves the word to the others if they want it.
  const best = (natures: readonly Nature[], without?: string) =>
    here
      .filter((person) => person !== without)
      .toSorted((a, b) => place(natures, a) - place(natures, b))[0];
  const second = best(wary);
  const first = best(bold, second);
  // Alone with Toni there is nobody to disagree with.
  return first && second ? [first, second] : null;
}

/** Whether the player can afford a choice. */
export const canChoose = (company: Company, { now, ends }: Choice): boolean => {
  const certain = (now?.money ?? 0) + (ends.length === 1 ? (ends[0]?.money ?? 0) : 0);
  return certain >= 0 || company.money + certain >= 0;
};

/** The player has decided who is right. */
export function choose(choice: 0 | 1): Change {
  return (company) => {
    const crew = crewOf(company);
    const { moment } = crew;
    const chosen = moment && MOMENTS[moment.key]?.choices[choice];
    if (!moment || !chosen) return 'nothing-to-choose';
    if (!canChoose(company, chosen)) return 'not-enough-money';
    crew.moment = null;
    crew.next = company.day + REST + Math.floor(roll(company) * MORE_REST);
    if (chosen.now) apply(company, chosen.now);
    if (moment.key === 'pink' && choice === 0)
      for (const craft of company.crafts)
        if (craft.stage === 'parts' || craft.stage === 'assembly') craft.pink = true;
    const end: MomentEnd = { ...moment, choice, end: draw(company, chosen.ends) };
    if (chosen.after) {
      crew.open.push(end);
      schedule(company, company.day + chosen.after, 'moment-end', moment.id);
    } else finish(company, end);
    return null;
  };
}

/** What has been told is read. */
export const closeMoment: Change = (company) => {
  crewOf(company).told = null;
  return null;
};

function draw(company: Company, ends: readonly End[]): number {
  if (ends.length < 2) return 0;
  const all = ends.reduce((sum, { odds = 1 }) => sum + odds, 0);
  let left = roll(company) * all;
  const at = ends.findIndex(({ odds = 1 }) => (left -= odds) < 0);
  return at < 0 ? ends.length - 1 : at;
}

/** The chance of one end, from 0 to 1. */
export const chanceOf = (ends: readonly End[], at: number): number =>
  (ends[at]?.odds ?? 1) / ends.reduce((sum, { odds = 1 }) => sum + odds, 0);

/** The end of a choice arrives. Only an uncertain one needs the player's attention. */
function finish(company: Company, end: MomentEnd): void {
  const ends = MOMENTS[end.key]?.choices[end.choice].ends;
  const effect = ends?.[end.end];
  if (!ends || !effect) return;
  apply(company, effect);
  if (ends.length > 1) crewOf(company).told = end;
}

export const crewHandlers: Handlers = {
  /** Somebody at home has written to the agency about the one who walked. */
  'moon-letter'(company) {
    const { moonwalk } = company;
    if (moonwalk) tell(company, 'moon-letter', { person: moonwalk.first }, true);
  },
  'moment-end'(company, id) {
    const crew = crewOf(company);
    const end = crew.open.find((one) => one.id === id);
    if (!end) return;
    // One story at a time. The next one waits a day.
    if (crew.moment || crew.told) return schedule(company, company.day + 1, 'moment-end', id);
    crew.open = crew.open.filter((one) => one !== end);
    finish(company, end);
    tell(company, 'moment-end', { moment: end.key }, true);
  },
};

function apply(company: Company, effect: Effect): void {
  const { money, tired, days, works, faults, fame, research, learns, joins } = effect;
  if (money) book(company, 'crew', money);
  if (tired) tire(company, ...tired);
  if (days) shiftAssembly(company, days);
  if (works) shiftWorks(company, works);
  if (faults)
    for (const craft of company.crafts)
      if (craft.stage === 'parts' || craft.stage === 'assembly')
        craft.care = Math.max(0.4, (craft.care ?? 1) * (1 + faults));
  if (fame) addFame(company, fame);
  if (research) {
    const [project] = runningProjects(company);
    if (project)
      project.done = Math.max(
        0,
        // Never quite done, so that the last day still belongs to the scientists.
        Math.min(project.needed - 0.1, project.done + (project.needed - project.done) * research),
      );
  }
  if (learns) {
    const { leader } = company.teams[learns[0]];
    if (leader) leader.experience += (1 - leader.experience) * learns[1];
  }
  if (joins && headcount(company) + joins[1] <= officeRoom(company))
    company.teams[joins[0]].size += joins[1];
  if (money && money > 0) relieve(company);
  checkMoney(company);
}

function tire(company: Company, who: TeamName | 'all', by: number): void {
  for (const team of who === 'all' ? TEAMS : [who]) {
    const one = company.teams[team];
    one.tired = Math.min(1, Math.max(0, one.tired + by));
  }
}

function shiftAssembly(company: Company, days: number): void {
  const craft = company.crafts.find(({ stage }) => stage === 'assembly');
  if (craft?.until == null) return;
  craft.until = Math.max(company.day + 1, craft.until + days);
  cancel(company, 'assembly', craft.id);
  schedule(company, craft.until, 'assembly', craft.id);
}

function shiftWorks(company: Company, days: number): void {
  const building = company.buildings.find(({ works }) => works);
  if (!building?.works) return;
  const ready = Math.max(company.day + 1, building.works.ready + days);
  building.works = { ...building.works, ready };
  cancel(company, 'works', building.id);
  schedule(company, ready, 'works', building.id);
}
