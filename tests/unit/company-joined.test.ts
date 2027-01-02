import { astronautHandlers } from '../../src/game/company/astronauts/train.ts';
import { europaHandlers } from '../../src/game/company/europa/agency.ts';
import { marsHandlers } from '../../src/game/company/mars/agency.ts';
import { orbitalHandlers } from '../../src/game/company/orbital/station.ts';
import { touristHandlers } from '../../src/game/company/orbital/tourists.ts';
import { rocketHandlers } from '../../src/game/company/rocket/agency.ts';
import { taxHandlers } from '../../src/game/company/tax.ts';
import { expect, it } from 'vitest';
import { handlers, play, startCompany } from '../../src/game/company/company.ts';
import {
  contractHandlers,
  demand,
  openOffers,
  progress,
  sign,
} from '../../src/game/company/contracts.ts';
import { crewHandlers } from '../../src/game/company/crew.ts';
import { findMission } from '../../src/data/company/missions.ts';
import { saveDesign } from '../../src/game/company/design.ts';
import { flightHandlers, launch } from '../../src/game/company/flight.ts';
import { landHandlers, placeBuilding, sellBuilding } from '../../src/game/company/land.ts';
import { moneyHandlers } from '../../src/game/company/money.ts';
import {
  dismissLeader,
  hireLeader,
  MEMBER_SALARY,
  peopleHandlers,
  setTeamSize,
} from '../../src/game/company/people.ts';
import { researchHandlers, startResearch, stopResearch } from '../../src/game/company/research.ts';
import { shopHandlers } from '../../src/game/company/shop.ts';
import type { Company } from '../../src/game/company/state.ts';
import {
  startCraft,
  successRange,
  workload,
  workshopHandlers,
} from '../../src/game/company/workshop.ts';
import { LEADERS } from '../../src/data/company/leaders.ts';
import { basics, must, refusal } from './company-c-help.ts';

// These tests use all the rules together, without any stand-ins.

const mission = 'university-radio';

/** Plays past every stop. */
function pass(company: Company, until: number): Company {
  let now = company;
  while (now.day < until && !now.rescue) now = play(now, until);
  return now;
}
/** An agency whose first satellite is finished and waits for the launch. */
function withCraft(seed = 5): Company {
  let now = must(startCompany('Echo', 'normal', seed), placeBuilding('hall', 1));
  now = must(now, setTeamSize('engineering', 2));
  now = must(now, setTeamSize('assembly', 2));
  now = must(now, sign(openOffers(now)[0]!.id));
  now = must(now, saveDesign('Echo', 'small-satellite', basics));
  now = pass(now, 15);
  now = must(now, startCraft(now.designs[0]!.id, now.contracts[0]!.id));
  while (now.crafts[0]!.stage !== 'ready') now = play(now, 300);
  return now;
}

it('starts with empty land, one job, applicants and a full calendar', () => {
  const company = startCompany('  Echo ', 'hard', 12.7);
  expect(company).toMatchObject({ name: 'Echo', day: 0, buildings: [], plots: 2, money: 7 });
  expect(openOffers(company).map((offer) => offer.mission)).toEqual([mission]);
  expect(company.applicants).toHaveLength(8);
  expect(JSON.parse(JSON.stringify(company))).toEqual(company);
  expect(startCompany('Echo', 'hard', 13).applicants).not.toEqual(
    startCompany('Echo', 'hard', 14).applicants,
  );
});

it('has one handler for every kind of event, and no two with the same name', () => {
  const lists = [
    landHandlers,
    moneyHandlers,
    contractHandlers,
    peopleHandlers,
    researchHandlers,
    shopHandlers,
    workshopHandlers,
    flightHandlers,
    crewHandlers,
    taxHandlers,
    rocketHandlers,
    astronautHandlers,
    orbitalHandlers,
    touristHandlers,
    marsHandlers,
    europaHandlers,
  ];
  const names = lists.flatMap((list) => Object.keys(list));
  expect(new Set(names).size).toBe(names.length);
  expect(Object.keys(handlers).toSorted()).toEqual(names.toSorted());
});

it('keeps the chance of success of a finished spacecraft, whoever leaves or comes later', () => {
  const company = withCraft();
  const before = successRange(company, company.crafts[0]!);
  const alone = must(company, setTeamSize('engineering', 0));
  alone.teams.assembly.tired = 1;
  alone.technologies.push('insulating-foil');
  expect(successRange(alone, alone.crafts[0]!)).toEqual(before);
});

it('flies a real first mission and offers the next jobs', () => {
  for (let seed = 1; seed < 20; seed++) {
    const company = withCraft(seed);
    const flown = pass(must(company, launch(company.crafts[0]!.id, { insured: true })), 140);
    expect(flown.reports).toHaveLength(1);
    expect(openOffers(flown).length).toBeGreaterThan(1);
    // Even a lost craft has sent something that helps research.
    expect(flown.research.length).toBeGreaterThan(0);
  }
});

it('pays people who are sent away for one more month', () => {
  let now = startCompany('Echo', 'normal', 3);
  const person = now.applicants.find((key) => LEADERS[key]?.team === 'assembly')!;
  now = must(must(now, hireLeader('assembly', person)), setTeamSize('assembly', 3));
  const smaller = must(now, setTeamSize('assembly', 1));
  expect(now.money - smaller.money).toBeCloseTo(2 * MEMBER_SALARY);
  const without = must(now, dismissLeader('assembly'));
  expect(now.money - without.money).toBeCloseTo(LEADERS[person]!.salary);
  // So nobody saves money by sending a team home just before pay-day.
  const stayed = pass(now, 30);
  const back = must(
    pass(must(pass(now, 29), setTeamSize('assembly', 0)), 30),
    setTeamSize('assembly', 3),
  );
  expect(back.money).toBeLessThanOrEqual(stayed.money + 1e-9);
  expect(refusal({ ...now, money: 0.001 }, setTeamSize('assembly', 0))).toBe('not-enough-money');
});

it('lets a lab go when its only project was stopped', () => {
  let now = startCompany('Echo', 'normal', 3);
  now.buildings = [{ id: 900, kind: 'lab', plot: 0, level: 1, works: null }];
  now = must(must(now, setTeamSize('research', 3)), startResearch('earth-camera'));
  expect(workload(now, 'research')).toBe(3);
  now = pass(now, 10);
  expect(refusal(now, sellBuilding(900))).toBe('lab-in-use');
  now = must(now, stopResearch('earth-camera'));
  expect(refusal(now, sellBuilding(900))).toBeNull();
});

it('lets the same small job be done again, for less money each time', () => {
  const company = withCraft();
  const job = findMission('small-message-low');
  expect(demand(company, job)).toBe(1);
  company.achieved.push(job.key);
  expect(progress(company, job)).toEqual({ done: 1, needed: 1 });
  const contract = company.contracts[0]!;
  company.contracts[0] = { ...contract, mission: job.key };
  expect(progress(company, job)).toEqual({ done: 0, needed: 1 });

  company.contracts[0].stage = 'done';
  company.reports = [
    {
      craft: company.crafts[0]!.id,
      day: company.day,
      outcome: 'success',
      fault: null,
      test: null,
      pay: 1,
    },
  ];
  expect(demand(company, job)).toBeLessThan(0.9);
  expect(demand(company, findMission('small-message-middle'))).toBeLessThan(0.9);
  expect(demand(company, findMission('small-photo-low'))).toBe(1);
  // After a year, it is something new again.
  expect(demand({ ...company, day: company.day + 400 }, job)).toBe(1);
});
