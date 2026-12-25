import { describe, expect, it } from 'vitest';
import { HEADLAND } from '../../src/data/company/buildings.ts';
import { ROCKET_JOBS } from '../../src/data/company/rockets.ts';
import { corpsOf, newAstronaut } from '../../src/game/company/astronauts/crew.ts';
import { sendTo } from '../../src/game/company/astronauts/train.ts';
import { startCompany } from '../../src/game/company/company.ts';
import { type Change, act } from '../../src/game/company/engine.ts';
import { areasOf } from '../../src/game/company/guide.ts';
import { largestOf } from '../../src/game/company/land.ts';
import { stationHint } from '../../src/game/company/moonway.ts';
import {
  chooseModule,
  comeHome,
  moveIn,
  onGround,
  orbitalOf,
  stationFlown,
  dockModule,
} from '../../src/game/company/orbital/station.ts';
import { signGuest } from '../../src/game/company/orbital/tourists.ts';
import {
  answerPhase,
  boardCrew,
  gearBill,
  launchRocket,
  openPhase,
  padHolds,
  rocketJobs,
  rollOut,
} from '../../src/game/company/rocket/agency.ts';
import { capsuleFor } from '../../src/game/company/rocket/capsule.ts';
import { hangarOf } from '../../src/game/company/rocket/hangar.ts';
import { moonwalkChoices } from '../../src/game/company/rocket/moonwalk.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';

const TEAM = ['ines', 'callum', 'priya', 'emil'];
const FLOWN = ['station', 'docking', 'dummy-first', 'first-human', 'moon-robot', 'moon-lander-up'];
const NEEDS = [...new Set(Object.values(ROCKET_JOBS).flatMap(({ needs }) => needs))];

function agency(pad: 1 | 2 | 3 = 3): Company {
  const company = startCompany('Test', 'normal', 5);
  company.chapter = 3;
  company.money = 200;
  company.technologies.push(...NEEDS);
  company.buildings.push({ id: 900, kind: 'pad', plot: HEADLAND, level: pad, works: null });
  company.hangar = hangarOf(company);
  for (const job of FLOWN) company.hangar.jobs[job] = ROCKET_JOBS[job]?.flights ?? 1;
  corpsOf(company).crew = TEAM.map((one) => ({
    ...newAstronaut(one, []),
    status: 'ready' as const,
    tests: 2,
  }));
  return company;
}
const must = (company: Company, change: Change): Company => {
  const result = act(company, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
};
/** A finished rocket that waits for this job. */
function rocketFor(company: Company, job: string, sample: string, stage: 'ready' | 'pad'): void {
  const plan = SAMPLES.find(({ key }) => key === sample)?.plan;
  if (!plan) throw new Error('No such drawing.');
  const capsule = capsuleFor(company, job);
  hangarOf(company).rocket = {
    id: 901,
    name: 'Test',
    plan,
    goal: 'low',
    payload: ROCKET_JOBS[job]?.payload ?? 0,
    job,
    stage,
    until: null,
    risks: [],
    faults: [],
    cost: 1,
    ...(capsule && { capsule }),
  };
}

describe('the landing with people in the game', () => {
  it('goes on after every reload, pays, and stays in the agency', () => {
    let now = agency();
    rocketFor(now, 'moon-crew', 'moon-rocket', 'pad');
    now = must(must(now, boardCrew(TEAM.slice(0, 3))), launchRocket());
    for (let i = 0; openPhase(now) && i < 60; i++) {
      // As if the page had been loaded again before each answer.
      const save = readSave(writeSave({ company: now, seen: 0 }));
      expect(save?.company.hangar?.reports.at(-1)?.phase?.kind).toBe('moonwalk');
      now = save!.company;
      const phase = openPhase(now)?.phase;
      if (phase?.kind !== 'moonwalk') throw new Error('It is another flight now.');
      const next = moonwalkChoices(phase.plan, phase.choices);
      now = must(now, answerPhase(next?.crew ?? ''));
    }
    expect(openPhase(now)).toBeNull();
    const last = hangarOf(now).reports.at(-1);
    expect(last?.phase?.end).not.toBeNull();
    const outcome = last?.phase?.kind === 'moonwalk' ? last.phase.end?.outcome : null;
    expect(hangarOf(now).jobs['moon-crew'] ?? 0).toBe(outcome === 'success' ? 1 : 0);
    expect(now.moonwalk !== undefined).toBe(outcome === 'success');
  });

  it('needs the third pad, which nobody can build before chapter 3', () => {
    const early = agency(2);
    early.chapter = 2;
    expect(largestOf(early, 'pad')).toBe(2);
    const now = agency(2);
    expect(largestOf(now, 'pad')).toBe(3);
    rocketFor(now, 'moon-crew', 'moon-rocket', 'ready');
    expect(padHolds(now)).toBe(false);
    expect(act(now, rollOut())).toMatchObject({ ok: false, why: 'rocket-pad-too-weak' });
  });

  it('helps once more after a loss, with less', () => {
    const now = agency();
    const first = gearBill(now, 'moon-crew');
    hangarOf(now).paid = { 'moon-crew': first.advance };
    const second = gearBill(now, 'moon-crew');
    expect(second.advance).toBeGreaterThan(0);
    expect(second.advance).toBeLessThan(first.advance);
  });
});

describe('the own station in the game', () => {
  it('opens after the first person in space, and asks for its rockets itself', () => {
    const early = agency();
    delete hangarOf(early).jobs['first-human'];
    expect(areasOf({ ...early, reports: [{} as never] })).not.toContain('station');
    let now = agency();
    expect(stationHint(now)).toBe('grow');
    expect(rocketJobs(now).some((job) => job.startsWith('module-'))).toBe(false);
    now = must(now, chooseModule('living'));
    expect(rocketJobs(now)).toContain('module-living');
    expect(rocketJobs(now)).not.toContain('module-power');
    rocketFor(now, 'module-living', 'large', 'pad');
    now = must(now, launchRocket());
    expect(hangarOf(now).reports.at(-1)?.success).toBe(true);
    expect(now.orbital).toMatchObject({ modules: ['living'], next: null, fresh: 'living' });
    expect(rocketJobs(now)).not.toContain('module-living');
    expect(rocketJobs(now)).toEqual(expect.arrayContaining(['station-crew', 'station-supplies']));
  });

  it('takes two who live there out of training and of every other flight', () => {
    let now = agency();
    dockModule(now, 'living');
    rocketFor(now, 'station-crew', 'large', 'pad');
    now = must(must(now, boardCrew(['ines', 'callum'])), launchRocket());
    expect(openPhase(now)).toBeNull();
    expect(orbitalOf(now).residents.map(({ person }) => person)).toEqual(['ines', 'callum']);
    expect(onGround(now).map(({ person }) => person)).toEqual(['priya', 'emil']);
    expect(act(now, sendTo('ines', 'simulator')).ok).toBe(false);
    // Three are needed for the Moon, and Toni says who is missing.
    expect(stationHint(now)).toBe('home');
    rocketFor(now, 'moon-crew', 'moon-rocket', 'pad');
    expect(act(now, boardCrew(['ines', 'priya', 'emil'])).ok).toBe(false);
    now = must(now, comeHome(['ines', 'callum']));
    expect(onGround(now)).toHaveLength(4);
  });

  it('brings a guest up, or gives the money back', () => {
    const start = agency();
    for (const key of ['living', 'dock'] as const) dockModule(start, key);
    hangarOf(start).jobs['module-living'] = 1;
    moveIn(start, ['ines']);
    orbitalOf(start).letters = { day: start.day, guests: ['opera'] };
    const signed = must(start, signGuest('opera', ['callum', 'priya']));
    expect(rocketJobs(signed)).toContain('station-guest');
    const lost = structuredClone(signed);
    stationFlown(lost, 'station-guest', ['callum', 'priya'], false);
    expect(lost.orbital?.visit).toBeNull();
    expect(lost.money).toBeLessThan(signed.money);
    // Whoever really flew is with the guest, not whoever stands in the contract.
    stationFlown(signed, 'station-guest', ['priya', 'emil'], true);
    expect(signed.orbital?.visit).toMatchObject({ stage: 'up', crew: ['priya', 'emil'] });
  });
});
