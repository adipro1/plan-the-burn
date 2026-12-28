import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LEADERS, TRAITS } from '../../src/data/company/leaders.ts';
import { act, advance } from '../../src/game/company/engine.ts';
import type { Change } from '../../src/game/company/engine.ts';
import {
  careful,
  daysToApplicants,
  dismissLeader,
  headcount,
  hireLeader,
  learn,
  othersFor,
  peopleHandlers,
  replaceLeader,
  salaries,
  SEARCH_PRICE,
  searchAgain,
  setTeamSize,
  startPeople,
  strength,
  TEAMS,
  tiredness,
} from '../../src/game/company/people.ts';
import type { Company, Level, TeamName } from '../../src/game/company/state.ts';
import { companyTextB } from '../../src/text/company-b.ts';

const world = vi.hoisted(() => ({ office: 1, load: 0 }));
vi.mock('../../src/game/company/land.ts', () => ({
  levelOf: () => world.office as 0 | Level,
  perk: () => null,
  officeRoom: () => [4, 10, 40, 150][world.office],
}));
vi.mock('../../src/game/company/workshop.ts', () => ({ workload: () => world.load }));

beforeEach(() => {
  world.office = 1;
  world.load = 0;
});

const emptyTeam = () => ({ leader: null, size: 0, tired: 0 });

function emptyCompany(dice = 1): Company {
  return {
    version: 1,
    name: 'Test',
    difficulty: 'normal',
    day: 0,
    dice,
    nextId: 1,
    money: 12,
    bookings: [],
    plots: 4,
    buildings: [],
    teams: {
      engineering: emptyTeam(),
      assembly: emptyTeam(),
      research: emptyTeam(),
      operations: emptyTeam(),
    },
    applicants: [],
    stock: [],
    designs: [],
    crafts: [],
    contracts: [],
    technologies: [],
    research: [],
    satellites: [],
    reports: [],
    achieved: [],
    rescue: false,
    calendar: [],
    notices: [],
  };
}

function newCompany(dice = 1): Company {
  const company = emptyCompany(dice);
  startPeople(company);
  return company;
}

function must(company: Company, change: Change): Company {
  const result = act(company, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
}

function withTeam(team: TeamName, person: string | null, size: number, experience = 0.25) {
  const company = newCompany();
  company.teams[team] = { leader: person ? { person, experience } : null, size, tired: 0 };
  return company;
}

const of = (company: Company, team: TeamName) =>
  company.applicants.filter((person) => LEADERS[person]?.team === team);
const applicantFor = (company: Company, team: TeamName) =>
  company.applicants.find((person) => LEADERS[person]?.team === team) ?? 'nobody';

describe('the leaders on offer', () => {
  it('cost what the spec says and have two traits that change something', () => {
    expect(Object.keys(LEADERS)).toHaveLength(20);
    for (const [key, leader] of Object.entries(LEADERS)) {
      expect(leader.salary).toBeGreaterThanOrEqual(0.015);
      expect(leader.salary).toBeLessThanOrEqual(0.04);
      expect(companyTextB.leaders).toHaveProperty(key);
      const strong = Object.keys(TRAITS[leader.strength]);
      const weak = Object.keys(TRAITS[leader.weakness]);
      expect(strong).not.toEqual(weak);
      // Hidden faults come from engineering, so elsewhere such a trait would do nothing.
      if (leader.team !== 'engineering') expect([...strong, ...weak]).not.toContain('faults');
    }
    expect(Object.keys(companyTextB.traits).toSorted()).toEqual(Object.keys(TRAITS).toSorted());
  });

  it('give a choice for every team, and another one in another game', () => {
    const company = newCompany();
    for (const team of TEAMS)
      expect(company.applicants.filter((p) => LEADERS[p]?.team === team)).toHaveLength(2);
    const games = [1, 2, 3, 4, 5].map((dice) => newCompany(dice).applicants.join());
    expect(new Set(games).size).toBeGreaterThan(1);
  });

  it('change over time, without the people who already work here', () => {
    const start = newCompany();
    const person = applicantFor(start, 'engineering');
    let company = must(start, hireLeader('engineering', person));
    const seen = new Set<string>();
    for (let day = 30; day <= 600; day += 30) {
      company = advance(company, day, peopleHandlers);
      expect(company.applicants).not.toContain(person);
      seen.add(company.applicants.join());
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('come on a day that everybody can look up, and most of them are new then', () => {
    const start = newCompany();
    expect(daysToApplicants(start)).toBe(30);
    const later = advance(start, 12, peopleHandlers);
    expect(daysToApplicants(later)).toBe(18);
    expect(later.applicants).toEqual(start.applicants);
    const next = advance(start, 30, peopleHandlers);
    expect(daysToApplicants(next)).toBe(30);
    // In every team there are at least three more people than places on the list.
    expect(next.applicants.filter((person) => start.applicants.includes(person))).toEqual([]);
  });

  it('can be looked for again for a price, without waiting and only for one team', () => {
    const start = newCompany();
    const found = must(start, searchAgain('research'));
    expect(found.money).toBeCloseTo(start.money - SEARCH_PRICE);
    expect(of(found, 'research')).toHaveLength(2);
    expect(of(found, 'research')).not.toEqual(of(start, 'research'));
    for (const team of ['engineering', 'assembly', 'operations'] as const)
      expect(of(found, team)).toEqual(of(start, team));
    // The next ones still come on their day.
    expect(daysToApplicants(found)).toBe(30);
    expect(act({ ...start, money: 0.05 }, searchAgain('research'))).toEqual({
      ok: false,
      why: 'not-enough-money',
    });
  });

  it('shows everybody sooner or later to somebody who keeps looking', () => {
    let company = advance(newCompany(), 30, peopleHandlers);
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) {
      company = must(company, searchAgain('operations'));
      for (const person of company.applicants) seen.add(person);
      expect(othersFor(company, 'operations')).toHaveLength(3);
    }
    for (const [person, { team }] of Object.entries(LEADERS))
      if (team === 'operations') expect(seen).toContain(person);
  });
});

describe('hiring', () => {
  it('refuses more people than the office has room for, leaders included', () => {
    const start = newCompany();
    const led = must(start, hireLeader('engineering', applicantFor(start, 'engineering')));
    expect(act(led, setTeamSize('engineering', 10))).toEqual({ ok: false, why: 'office-full' });
    const full = must(led, setTeamSize('assembly', 9));
    expect(headcount(full)).toBe(10);
    expect(act(full, setTeamSize('research', 1))).toEqual({ ok: false, why: 'office-full' });
    const hire = hireLeader('assembly', applicantFor(full, 'assembly'));
    expect(act(full, hire)).toEqual({ ok: false, why: 'office-full' });
    world.office = 2;
    expect(headcount(must(full, setTeamSize('research', 30)))).toBe(40);
  });

  it('allows four people before there is an office', () => {
    world.office = 0;
    const four = must(newCompany(), setTeamSize('assembly', 4));
    expect(act(four, setTeamSize('assembly', 5))).toEqual({ ok: false, why: 'cabin-full' });
  });

  it('swaps a leader in one go, even when every desk is taken', () => {
    const start = newCompany();
    const first = applicantFor(start, 'engineering');
    const led = must(must(start, hireLeader('engineering', first)), setTeamSize('assembly', 9));
    const second = applicantFor(led, 'engineering');
    const swapped = must(led, replaceLeader('engineering', second));
    expect(swapped.teams.engineering.leader?.person).toBe(second);
    expect(headcount(swapped)).toBe(10);
    // Whoever leaves gets one more month of pay.
    expect(swapped.money).toBeCloseTo(led.money - (LEADERS[first]?.salary ?? 0));
    // Nobody leaves for somebody who does not come.
    const why = act(led, replaceLeader('engineering', applicantFor(led, 'research')));
    expect(why).toEqual({ ok: false, why: 'wrong-team' });
  });

  it('always lets people go, even when there are too many for the office', () => {
    const crowded = withTeam('assembly', null, 30);
    expect(must(crowded, setTeamSize('assembly', 20)).teams.assembly.size).toBe(20);
  });

  it('refuses people who are not there, do not fit or are not needed', () => {
    const company = newCompany();
    const engineer = applicantFor(company, 'engineering');
    const absent = Object.keys(LEADERS).find((p) => !company.applicants.includes(p)) ?? '';
    const absentTeam = LEADERS[absent]?.team ?? 'research';
    const why = (change: Change, from = company) => {
      const result = act(from, change);
      return result.ok ? null : result.why;
    };
    expect(why(hireLeader(absentTeam, absent))).toBe('not-applying');
    expect(why(hireLeader('research', engineer))).toBe('wrong-team');
    expect(why(dismissLeader('research'))).toBe('no-leader');
    expect(why(setTeamSize('research', -1))).toBe('impossible-team-size');
    expect(why(setTeamSize('research', 1.5))).toBe('impossible-team-size');
    const led = must(company, hireLeader('engineering', engineer));
    const second = applicantFor(led, 'engineering');
    expect(why(hireLeader('engineering', second), led)).toBe('team-has-leader');
    const free = must(led, dismissLeader('engineering'));
    expect(why(hireLeader('engineering', second), free)).toBeNull();
  });

  it('costs the salary of the leader and 0.008 M for each member', () => {
    const company = withTeam('engineering', 'mira-okonjo', 3);
    company.teams.assembly.size = 2;
    expect(salaries(company)).toBeCloseTo(0.026 + 5 * 0.008, 9);
    expect(salaries(newCompany())).toBe(0);
  });
});

const strengthWith = (size: number) =>
  strength(withTeam('assembly', 'lupe-carranza', size, 1), 'assembly');
const faultsWith = (size: number) => careful(withTeam('engineering', 'yuki-haranobe', size));

describe('the strength of a team', () => {
  it('is about 1 for a leader with three people and 0 without anybody', () => {
    for (const [person, { team, experience }] of Object.entries(LEADERS)) {
      const value = strength(withTeam(team, person, 3, experience), team);
      expect(value).toBeGreaterThan(0.75);
      expect(value).toBeLessThan(1.3);
    }
    expect(strength(newCompany(), 'research')).toBe(0);
  });

  it('grows less and less with more people, up to 2.5', () => {
    expect(strengthWith(4) - strengthWith(3)).toBeGreaterThan(strengthWith(11) - strengthWith(10));
    expect(strengthWith(11)).toBeGreaterThan(strengthWith(10));
    expect(strengthWith(150)).toBe(2.5);
  });

  it('falls when the team is tired, and tired engineers miss more faults', () => {
    const fresh = withTeam('engineering', 'mira-okonjo', 3);
    const worn = withTeam('engineering', 'mira-okonjo', 3);
    worn.teams.engineering.tired = 0.8;
    expect(strength(worn, 'engineering')).toBeLessThan(strength(fresh, 'engineering'));
    expect(careful(worn)).toBeGreaterThan(careful(fresh));
  });

  it('makes the choice of a leader matter', () => {
    const careful1 = withTeam('engineering', 'mira-okonjo', 3);
    const quick = withTeam('engineering', 'tomas-lindqvist', 3);
    expect(strength(quick, 'engineering')).toBeGreaterThan(strength(careful1, 'engineering'));
    expect(careful(quick)).toBeGreaterThan(careful(careful1) * 1.3);
    // Someone who is organised is worth the money only in a large team.
    const gain = (size: number) =>
      strength(withTeam('research', 'elif-karaduman', size), 'research') /
      strength(withTeam('research', 'sunniva-dahlberg', size), 'research');
    expect(gain(3)).toBeLessThan(1);
    expect(gain(20)).toBeGreaterThan(1);
  });

  it('lowers hidden faults with more engineers', () => {
    expect(faultsWith(3)).toBeCloseTo(1, 1);
    expect(faultsWith(9)).toBeLessThan(faultsWith(3));
    expect(careful(newCompany())).toBeGreaterThan(faultsWith(0));
  });
});

const tiredAfterMonth = (person: string, size: number) =>
  tiredness(advance(withTeam('assembly', person, size), 28, peopleHandlers), 'assembly');

describe('tiredness', () => {
  it('comes slowly with too much work, is announced once and goes away again', () => {
    world.load = 8;
    let company = withTeam('assembly', 'lupe-carranza', 3);
    company = advance(company, 7, peopleHandlers);
    expect(tiredness(company, 'assembly')).toBeGreaterThan(0);
    expect(tiredness(company, 'assembly')).toBeLessThan(0.25);
    company = advance(company, 200, peopleHandlers);
    expect(tiredness(company, 'assembly')).toBe(1);
    const told = company.notices.filter((notice) => notice.kind === 'team-tired');
    expect(told.map((notice) => notice.values)).toEqual([{ team: 'assembly' }]);
    world.load = 2;
    company = advance(company, 340, peopleHandlers);
    expect(tiredness(company, 'assembly')).toBe(0);
  });

  it('is avoided by a bigger team, and a tireless leader gives more time', () => {
    world.load = 8;
    expect(tiredAfterMonth('lupe-carranza', 7)).toBe(0);
    expect(tiredAfterMonth('anselm-grube', 3)).toBeLessThan(tiredAfterMonth('lupe-carranza', 3));
  });

  it('is the same in one jump and in many small steps', () => {
    world.load = 6;
    const start = withTeam('operations', 'hana-novotna', 3);
    let steps = start;
    for (let day = 0.3; day < 200; day += 0.3) steps = advance(steps, day, peopleHandlers);
    expect(advance(steps, 200, peopleHandlers)).toEqual(advance(start, 200, peopleHandlers));
  });
});

describe('experience', () => {
  it('grows with every flight, also a lost one, and more slowly each time', () => {
    const company = withTeam('operations', 'tala-whitcombe', 3, 0.1);
    const read = () => company.teams.operations.leader?.experience ?? 0;
    const strongBefore = strength(company, 'operations');
    const gains = [1, 2, 3].map(() => {
      const before = read();
      learn(company, 'success');
      return read() - before;
    });
    expect(gains[0]).toBeGreaterThan(gains[1] ?? 0);
    expect(gains[1]).toBeGreaterThan(gains[2] ?? 0);
    expect(strength(company, 'operations')).toBeGreaterThan(strongBefore);
    const before = read();
    learn(company, 'lost');
    expect(read()).toBeGreaterThan(before);
    for (let flight = 0; flight < 200; flight++) learn(company, 'success');
    expect(read()).toBeLessThanOrEqual(1);
  });
});
