import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BODIES } from '../../src/data/company/bodies.ts';
import { MISSIONS } from '../../src/data/company/missions.ts';
import { PARTS } from '../../src/data/company/parts.ts';
import { TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import { act, advance } from '../../src/game/company/engine.ts';
import type { Change } from '../../src/game/company/engine.ts';
import { peopleHandlers, setTeamSize, startPeople } from '../../src/game/company/people.ts';
import {
  canStart,
  daysLeft,
  isRunning,
  knows,
  researchCosts,
  researchHandlers,
  runningProjects,
  startResearch,
  stopResearch,
  useData,
} from '../../src/game/company/research.ts';
import type { Company, Level } from '../../src/game/company/state.ts';
import { companyTextB } from '../../src/text/company-b.ts';

const world = vi.hoisted(() => ({ office: 1, lab: 1, load: 0 }));
vi.mock('../../src/game/company/land.ts', () => ({
  levelOf: () => world.office as 0 | Level,
  perk: () => null,
  officeRoom: () => [4, 10, 40, 150][world.office],
  labRoom: () => world.lab,
}));
vi.mock('../../src/game/company/workshop.ts', () => ({ workload: () => world.load }));

beforeEach(() => {
  world.office = 1;
  world.lab = 1;
  world.load = 0;
});

const handlers = { ...peopleHandlers, ...researchHandlers };
const firstChapter = Object.entries(TECHNOLOGIES).filter(([, info]) => info.chapter === 1);

const team = () => ({ leader: null, size: 0, tired: 0 });

/** A company with a normal research team: a leader and three people. */
function labCompany(size = 3): Company {
  const company: Company = {
    version: 1,
    name: 'Test',
    difficulty: 'normal',
    day: 0,
    dice: 1,
    nextId: 1,
    money: 12,
    bookings: [],
    plots: 4,
    buildings: [],
    teams: {
      engineering: team(),
      assembly: team(),
      research: { leader: { person: 'sunniva-dahlberg', experience: 0 }, size, tired: 0 },
      operations: team(),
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
  startPeople(company);
  return company;
}

function must(company: Company, change: Change): Company {
  const result = act(company, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
}

/** Goes on after every stop until the day is reached. */
function advanceTo(company: Company, day: number): Company {
  let now = company;
  while (now.day < day) now = advance(now, day, handlers);
  return now;
}

const start = (technology: string, company = labCompany()) =>
  must(company, startResearch(technology));

/** Day on which a project is finished. */
function dayDone(company: Company): number {
  const later = advance(company, 2000, handlers);
  expect(later.notices.at(-1)).toMatchObject({ kind: 'research-done', stop: true });
  return later.day;
}

describe('the list of technologies', () => {
  it('has eight branches with one step in each of five chapters', () => {
    const all = Object.values(TECHNOLOGIES);
    expect(all).toHaveLength(40);
    expect(new Set(all.map((info) => `${info.branch} ${info.chapter}`)).size).toBe(40);
    expect(new Set(all.map((info) => info.number)).size).toBe(40);
    expect(Object.keys(companyTextB.technologies).toSorted()).toEqual(
      Object.keys(TECHNOLOGIES).toSorted(),
    );
  });

  it('can all be reached, and nothing needs a later chapter', () => {
    for (const info of Object.values(TECHNOLOGIES)) {
      expect(info.unlocks.length).toBeGreaterThan(0);
      if (info.chapter > 1)
        expect(info.needs.map((key) => TECHNOLOGIES[key]?.branch)).toContain(info.branch);
      for (const key of info.needs)
        expect(TECHNOLOGIES[key]?.chapter ?? 9).toBeLessThanOrEqual(info.chapter);
    }
    const known = new Set<string>();
    for (let round = 0; round < 40; round++)
      for (const [key, info] of Object.entries(TECHNOLOGIES))
        if (info.needs.every((needed) => known.has(needed))) known.add(key);
    expect(known.size).toBe(40);
  });

  it('opens exactly the parts and missions that ask for it', () => {
    for (const [key, item] of [...Object.entries(PARTS), ...Object.entries(BODIES)])
      if (item.needs) expect(TECHNOLOGIES[item.needs]?.unlocks).toContain(key);
    const things = new Set([
      ...Object.keys(PARTS),
      ...Object.keys(BODIES),
      ...MISSIONS.map((mission) => mission.key),
    ]);
    for (const [, info] of firstChapter)
      for (const unlocked of info.unlocks) expect(things).toContain(unlocked);
  });

  it('is never helped by a mission that needs it first', () => {
    for (const mission of MISSIONS)
      for (const key of mission.technologies)
        expect(TECHNOLOGIES[key]?.helpedBy).not.toContain(mission.key);
  });

  it('costs a small part of the 0.3 M a month that chapter 1 has for fixed costs', () => {
    for (const [, info] of firstChapter) {
      expect(info.monthly).toBeGreaterThan(0);
      expect(info.monthly).toBeLessThanOrEqual(0.1);
      // The office has ten desks for everybody.
      expect(info.scientists).toBeLessThanOrEqual(4);
    }
  });
});

describe('starting a project', () => {
  it('says what is missing', () => {
    const company = labCompany();
    expect(canStart(company, 'nonsense')).toBe('unknown-technology');
    expect(canStart(company, 'rocket-engine')).toBe('chapter-not-open');
    expect(canStart(labCompany(0), 'earth-camera')).toBe('too-few-scientists');
    expect(canStart({ ...company, money: 0.01 }, 'earth-camera')).toBe('no-money-for-research');
    expect(canStart({ ...company, technologies: ['earth-camera'] }, 'earth-camera')).toBe(
      'already-known',
    );
    world.lab = 0;
    expect(act(company, startResearch('earth-camera'))).toEqual({ ok: false, why: 'needs-lab' });
  });

  it('runs one project for each level of the lab, if there are enough scientists', () => {
    const one = start('earth-camera');
    expect(canStart(one, 'earth-camera')).toBe('already-researching');
    expect(canStart(one, 'light-frame')).toBe('lab-is-busy');
    world.lab = 2;
    expect(canStart(one, 'light-frame')).toBe('too-few-scientists');
    const two = start('light-frame', must(one, setTeamSize('research', 6)));
    expect(runningProjects(two)).toHaveLength(2);
    expect(researchCosts(two)).toBeCloseTo(
      (TECHNOLOGIES['earth-camera']?.monthly ?? 0) + (TECHNOLOGIES['light-frame']?.monthly ?? 0),
      9,
    );
  });
});

describe('progress', () => {
  it('takes two to four months in chapter 1 with a normal team', () => {
    for (const [key] of firstChapter) {
      const running = start(key);
      const day = dayDone(running);
      expect(day).toBeGreaterThanOrEqual(50);
      expect(day).toBeLessThanOrEqual(125);
      expect(daysLeft(running, key)).toBe(day);
    }
  });

  it('ends with the technology known, a stop, and no more costs', () => {
    const done = advance(start('light-frame'), 2000, handlers);
    expect(done.day).toBeLessThan(2000);
    expect(knows(done, 'light-frame')).toBe(true);
    expect(done.research).toEqual([]);
    expect(researchCosts(done)).toBe(0);
    expect(canStart(done, 'light-frame')).toBe('already-known');
  });

  it('is the same in one jump and in many small steps', () => {
    world.lab = 2;
    world.load = 12;
    const both = start('light-frame', start('earth-camera', labCompany(5)));
    let steps = both;
    for (let day = 0.7; day < 300; day += 0.7) steps = advanceTo(steps, day);
    const jump = advanceTo(both, 300);
    expect(jump.technologies).toHaveLength(2);
    expect(advanceTo(steps, 300)).toEqual(jump);
  });

  it('reacts to changes of the team while it runs', () => {
    const running = advance(start('earth-camera'), 30, handlers);
    const normal = dayDone(running);
    expect(dayDone(must(running, setTeamSize('research', 8)))).toBeLessThan(normal);
    expect(dayDone(must(running, setTeamSize('research', 1)))).toBeGreaterThan(normal);
    const nobody = must(running, setTeamSize('research', 0));
    nobody.teams.research.leader = null;
    expect(daysLeft(nobody, 'earth-camera')).toBeNull();
    const later = advance(nobody, 400, handlers);
    expect(later.research[0]?.done).toBe(running.research[0]?.done);
  });

  it('is slower with a tired team', () => {
    const rested = dayDone(start('earth-camera'));
    world.load = 12;
    expect(dayDone(start('earth-camera'))).toBeGreaterThan(rested);
  });

  it('shares the team between two projects', () => {
    world.lab = 2;
    const alone = start('light-frame', labCompany(5));
    expect(dayDone(start('earth-camera', alone))).toBeGreaterThan(dayDone(alone));
  });
});

describe('stopping a project', () => {
  it('keeps the work, costs nothing and frees the lab', () => {
    const running = advance(start('earth-camera'), 30, handlers);
    const stopped = must(running, stopResearch('earth-camera'));
    const work = running.research[0]?.done;
    expect(work).toBeGreaterThan(0);
    expect(researchCosts(stopped)).toBe(0);
    expect(isRunning(stopped, 'earth-camera')).toBe(false);
    expect(canStart(stopped, 'light-frame')).toBeNull();
    const later = advance(stopped, 100, handlers);
    expect(later.research[0]?.done).toBe(work);
    // It needs the same number of days as without the break.
    expect(dayDone(start('earth-camera', later)) - 70).toBe(dayDone(running));
  });

  it('is refused if nobody works on it, and leaves nothing behind on the first day', () => {
    expect(act(labCompany(), stopResearch('earth-camera'))).toEqual({
      ok: false,
      why: 'not-researching',
    });
    expect(must(start('earth-camera'), stopResearch('earth-camera')).research).toEqual([]);
  });
});

describe('data of a mission', () => {
  it('shortens a fitting project, before or after it starts, and no other', () => {
    const plain = dayDone(start('earth-camera'));
    const before = labCompany();
    useData(before, 'university-radio');
    expect(runningProjects(before)).toEqual([]);
    expect(dayDone(start('earth-camera', before))).toBeLessThan(plain);
    const during = start('earth-camera');
    useData(during, 'university-radio');
    expect(dayDone(during)).toBeLessThan(plain);
    const other = start('earth-camera');
    useData(other, 'space-junk');
    expect(dayDone(other)).toBe(plain);
  });

  it('never finishes a project alone', () => {
    const company = labCompany();
    for (let flight = 0; flight < 20; flight++) useData(company, 'university-radio');
    expect(knows(company, 'earth-camera')).toBe(false);
    expect(canStart(company, 'earth-camera')).toBeNull();
  });
});

it('has a sentence for every reason and notice', () => {
  const reasons = Object.values(companyTextB.refusals);
  expect(reasons.length).toBeGreaterThan(0);
  expect(JSON.stringify(companyTextB)).not.toContain('\u2014');
  for (const kind of ['team-tired', 'research-done', 'research-data'])
    expect(companyTextB.notices).toHaveProperty(kind);
});
