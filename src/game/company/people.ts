import { EFFECTS } from '../../data/company/extras.ts';
import { owns } from './extras.ts';
import { LATER, LEADERS, TRAITS } from '../../data/company/leaders.ts';
import type { Effects, LeaderInfo } from '../../data/company/leaders.ts';
import { book, roll, schedule, tell } from './engine.ts';
import type { Change, Handlers, Refusal } from './engine.ts';
import { levelOf, officeRoom, perk } from './land.ts';
import type { Company, Outcome, TeamName } from './state.ts';
import { workload } from './workshop.ts';

export const TEAMS: readonly TeamName[] = ['engineering', 'assembly', 'research', 'operations'];

/** M a month for one person in a team. */
export const MEMBER_SALARY = 0.008;

const WEEK = 7;
const APPLICANTS_EVERY = 30;
/** Two for each team, so that there is always a choice. */
const APPLICANTS_PER_TEAM = 2;
/** What it costs to look for two other people for one team at once, M. */
export const SEARCH_PRICE = 0.1;

/** From here on a team counts as tired, and the player hears about it. */
export const TIRED = 0.5;
/** A team that goes back and forth around the limit is not announced again before this. */
const QUIET_DAYS = 60;

/** Finds the first applicants and starts the calendar of the people. Called once at the start. */
export function startPeople(company: Company): void {
  findApplicants(company);
  schedule(company, company.day + APPLICANTS_EVERY, 'applicants');
  schedule(company, company.day + WEEK, 'week');
}

export const peopleHandlers: Handlers = {
  week(company) {
    for (const team of TEAMS) passWeek(company, team);
    schedule(company, company.day + WEEK, 'week');
  },
  applicants(company) {
    findApplicants(company);
    schedule(company, company.day + APPLICANTS_EVERY, 'applicants');
  },
};

export function hireLeader(team: TeamName, person: string): Change {
  return (company) => {
    const info = LEADERS[person];
    if (!info || !company.applicants.includes(person)) return 'not-applying';
    if (info.team !== team) return 'wrong-team';
    if (company.teams[team].leader) return 'team-has-leader';
    if (freeDesks(company) < 1) return fullKey(company);
    company.teams[team].leader = { person, experience: info.experience };
    company.applicants = company.applicants.filter((other) => other !== person);
    return null;
  };
}

/** Two other people for one team, without waiting for the next ones to write by themselves. */
export function searchAgain(team: TeamName): Change {
  return (company) => {
    if (othersFor(company, team).length === 0) return 'nobody-else';
    if (company.money < SEARCH_PRICE) return 'not-enough-money';
    book(company, 'salaries', -SEARCH_PRICE);
    const found = draw(company, team);
    company.applicants = [
      ...company.applicants.filter((person) => LEADERS[person]?.team !== team),
      ...found,
    ];
    return null;
  };
}

/** Somebody who applies takes over from the leader of the team, who leaves. */
export function replaceLeader(team: TeamName, person: string): Change {
  return (company) => {
    // Nobody is sent away for somebody who cannot come.
    const info = LEADERS[person];
    if (!info || !company.applicants.includes(person)) return 'not-applying';
    if (info.team !== team) return 'wrong-team';
    return dismissLeader(team)(company) ?? hireLeader(team, person)(company);
  };
}

/** Days until new people apply. */
export function daysToApplicants(company: Company): number {
  const entry = company.calendar.find(({ type }) => type === 'applicants');
  return Math.max(1, (entry?.day ?? company.day) - company.day);
}

/**
 * People who are sent away get one more month of pay. Without it, a team could be sent home the
 * day before pay-day and hired again the day after. The rescues do not ask for it.
 */
function sendAway(company: Company, pay: number): Refusal | null {
  if (company.money < pay) return 'not-enough-money';
  book(company, 'salaries', -pay);
  return null;
}

/** Whoever leaves takes their experience along. */
export function dismissLeader(team: TeamName): Change {
  return (company) => {
    if (!company.teams[team].leader) return 'no-leader';
    const why = sendAway(company, leaderInfo(company, team)?.salary ?? 0);
    if (why) return why;
    company.teams[team].leader = null;
    return null;
  };
}

/** Sets the number of people besides the leader. */
export function setTeamSize(team: TeamName, size: number): Change {
  return (company) => {
    if (!Number.isInteger(size) || size < 0) return 'impossible-team-size';
    // A smaller team is always allowed, even if the office has become too small for everybody.
    const more = size - company.teams[team].size;
    if (more > 0 && more > freeDesks(company)) return fullKey(company);
    const why = more < 0 ? sendAway(company, -more * MEMBER_SALARY) : null;
    if (why) return why;
    company.teams[team].size = size;
    return null;
  };
}

/** Everybody in a team, with the leader. */
export function people(company: Company, team: TeamName): number {
  const { leader, size } = company.teams[team];
  return size + (leader ? 1 : 0);
}

export function headcount(company: Company): number {
  return TEAMS.reduce((sum, team) => sum + people(company, team), 0);
}

const freeDesks = (company: Company) => officeRoom(company) - headcount(company);

const fullKey = (company: Company) =>
  levelOf(company, 'office') === 0 ? 'cabin-full' : 'office-full';

/** All salaries of one month, M. */
export function salaries(company: Company): number {
  return TEAMS.reduce((sum, team) => {
    const leader = leaderInfo(company, team);
    return sum + (leader?.salary ?? 0) + company.teams[team].size * MEMBER_SALARY;
  }, 0);
}

/** What the traits of a team's leader do to one thing, as a factor. 1 without a leader. */
export function traitEffect(company: Company, team: TeamName, effect: keyof Effects): number {
  const leader = leaderInfo(company, team);
  if (!leader) return 1;
  const strong: Partial<Effects> = TRAITS[leader.strength];
  const weak: Partial<Effects> = TRAITS[leader.weakness];
  return (strong[effect] ?? 1) * (weak[effect] ?? 1);
}

/** How well a team works: about 1 for a solid small team, 0 without anybody, up to 2.5. */
export function strength(company: Company, team: TeamName): number {
  const { leader, tired } = company.teams[team];
  const heads = people(company, team);
  // Four people give 1, ten give 1.4, and even a crowd stays below 2.
  const plain = (2 * heads) / (heads + 4);
  // Up to four people work together without effort. Beyond that it depends on the leader.
  const hands = Math.min(1, plain) + Math.max(0, plain - 1) * traitEffect(company, team, 'crowd');
  const guidance = leader
    ? (0.9 + 0.25 * leader.experience) * traitEffect(company, team, 'pace')
    : 0.6;
  return Math.min(2.5, hands * guidance * (1 - 0.4 * tired));
}

/** 0 fresh, 1 worn out. */
export const tiredness = (company: Company, team: TeamName): number => company.teams[team].tired;

/** Factor on hidden faults from engineering: 1 for a solid small team, lower is better. */
export function careful(company: Company): number {
  // Strength is already lower for a tired team. Tired people also overlook more.
  const eyes = 1.4 ** (1 - strength(company, 'engineering'));
  const tired = 1 + 0.4 * tiredness(company, 'engineering');
  return eyes * tired * traitEffect(company, 'engineering', 'faults');
}

const LESSON: Readonly<Record<Outcome, number>> = { success: 0.12, partial: 0.1, lost: 0.08 };

/** The leaders learn from a flight. The more they know, the less is new to them. */
export function learn(company: Company, outcome: Outcome): void {
  for (const team of TEAMS) {
    const { leader } = company.teams[team];
    if (!leader) continue;
    const lesson = LESSON[outcome] * traitEffect(company, team, 'learning');
    leader.experience += lesson * (1 - leader.experience);
  }
}

function passWeek(company: Company, name: TeamName): void {
  const team = company.teams[name];
  const before = team.tired;
  team.tired = Math.min(1, Math.max(0, before + weeklyStrain(company, name)));
  if (before >= TIRED || team.tired < TIRED || toldRecently(company, name)) return;
  tell(company, 'team-tired', { team: name });
}

/** Change of tiredness in one week. Twice the work a team can do wears it out in ten weeks. */
function weeklyStrain(company: Company, team: TeamName): number {
  const heads = people(company, team);
  if (heads === 0) return -1;
  const load = workload(company, team) / heads;
  const coffee = owns(company, 'coffee') ? EFFECTS.coffee.strain : 1;
  const calm = coffee * (perk(company, 'office')?.strain ?? 1);
  if (load > 1) return 0.1 * Math.min(2, load - 1) * traitEffect(company, team, 'strain') * calm;
  // A busy team recovers half as fast as one with nothing to do.
  return -0.08 * (1 - load / 2);
}

function toldRecently(company: Company, team: TeamName): boolean {
  return company.notices.some(
    (notice) =>
      notice.kind === 'team-tired' &&
      notice.values['team'] === team &&
      notice.day > company.day - QUIET_DAYS,
  );
}

/** Draws new applicants from everybody who is not working for the player. */
function findApplicants(company: Company): void {
  company.applicants = TEAMS.flatMap((team) => draw(company, team));
}

/** Everybody who could lead a team and does not do it already. */
const candidates = (company: Company, team: TeamName) =>
  Object.keys(LEADERS).filter(
    (key) =>
      LEADERS[key]?.team === team &&
      company.teams[team].leader?.person !== key &&
      (company.day > 0 || !LATER.has(key)),
  );

/** Those among them who do not apply at the moment. */
export const othersFor = (company: Company, team: TeamName): string[] =>
  candidates(company, team).filter((key) => !company.applicants.includes(key));

/** Two people for a team: new faces first, and known ones only if there are not enough. */
function draw(company: Company, team: TeamName): string[] {
  const others = othersFor(company, team);
  const known = candidates(company, team).filter((key) => !others.includes(key));
  const drawn: string[] = [];
  for (const free of [others, known])
    while (drawn.length < APPLICANTS_PER_TEAM && free.length > 0)
      drawn.push(...free.splice(Math.floor(roll(company) * free.length), 1));
  return drawn;
}

function leaderInfo(company: Company, team: TeamName): LeaderInfo | undefined {
  const { leader } = company.teams[team];
  return leader ? LEADERS[leader.person] : undefined;
}
