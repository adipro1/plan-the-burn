import { describe, expect, it } from 'vitest';
import { corpsOf, newAstronaut } from '../../src/game/company/astronauts/crew.ts';
import {
  answerPhase,
  boardCrew,
  dummyInstead,
  jobDone,
  launchRocket,
  problemsOf,
  refitCapsule,
  seatsToFill,
  sendDummy,
  stepOf,
} from '../../src/game/company/rocket/agency.ts';
import {
  FIRST_CAPSULE,
  capsuleFor,
  capsuleMass,
  readEscape,
  tryEscape,
} from '../../src/game/company/rocket/capsule.ts';
import { crewChoices } from '../../src/game/company/rocket/crewFlight.ts';
import type { RocketFault } from '../../src/game/company/rocket/faults.ts';
import { type RocketReport, hangarOf } from '../../src/game/company/rocket/hangar.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';
import { firstFlight, must, refusal, start } from './company-c-help.ts';

const PEOPLE = ['ines', 'kenji', 'wanjiru'];
/** A rocket with a capsule on top stands on the pad, and three people know what to do. */
function onPad(job: string, more: { faults?: RocketFault[]; pad?: 1 | 2 } = {}): Company {
  const company = start({ money: 60, chapter: 3 });
  company.reports = [firstFlight, firstFlight, firstFlight];
  company.buildings.push({ id: 990, kind: 'pad', plot: 99, level: more.pad ?? 2, works: null });
  company.astronauts = {
    ...corpsOf(company),
    crew: PEOPLE.map((person) => {
      const one = newAstronaut(person, []);
      return { ...one, tests: 1, weeks: { ...one.weeks, simulator: 3 } };
    }),
  };
  const capsule = capsuleFor(company, job);
  const plan = SAMPLES.find(({ key }) => key === 'large')?.plan;
  if (!capsule || !plan) throw new Error(job);
  company.hangar = {
    ...hangarOf(company),
    orbits: 12,
    highest: 400,
    jobs: { docking: 1 },
    rocket: {
      id: 5,
      name: 'Heron',
      plan,
      goal: 'low',
      payload: capsuleMass(capsule),
      job,
      stage: 'pad',
      until: null,
      risks: [],
      faults: more.faults ?? [],
      cost: 6,
      capsule,
    },
  };
  return company;
}
const last = (company: Company): RocketReport => {
  const report = hangarOf(company).reports.at(-1);
  if (!report) throw new Error('Nothing has flown.');
  return report;
};
const reload = (company: Company): Company => {
  const save = readSave(writeSave({ company, seen: company.nextId }));
  if (!save) throw new Error('The save is broken.');
  return save.company;
};
/** The crew decides everything alone. The game is closed and opened before every answer. */
function flown(company: Company): Company {
  let now = company;
  for (let i = 0; i < 5 && stepOf(last(now)) === 'crew'; i++) {
    now = reload(now);
    const { phase } = last(now);
    if (phase?.kind !== 'crew') throw new Error('Nobody is on board.');
    now = must(now, answerPhase(crewChoices(phase.plan, phase.choices)?.crew ?? ''));
  }
  return now;
}
const BLAST: RocketFault = {
  kind: 'thin-seam',
  part: 'tank',
  chance: 1,
  found: false,
  stage: 0,
  unit: 0,
};

const noBridge = (pad: 1 | 2) => {
  const company = onPad('first-human', { pad });
  const { rocket } = hangarOf(company);
  if (!rocket) throw new Error('No rocket.');
  return problemsOf(company, rocket.plan, 'first-human').some(
    ({ problem }) => problem === 'needs-bridge',
  );
};

describe('a flight with people', () => {
  it('starts only when every seat has somebody who is well', () => {
    const company = onPad('first-human');
    expect(seatsToFill(company)).toBe(1);
    expect(refusal(company, launchRocket())).toBe('astronaut-seats');
    expect(refusal(company, boardCrew([]))).toBe('astronaut-seats');
    expect(refusal(company, boardCrew(['ines', 'kenji']))).toBe('astronaut-seats');
    expect(refusal(company, boardCrew(['toni']))).toBe('astronaut-seats');
    const week = onPad('week-above');
    expect(seatsToFill(week)).toBe(3);
    expect(refusal(week, boardCrew(['ines', 'ines', 'kenji']))).toBe('astronaut-seats');
  });

  it('survives a reload at every step and brings the first human home', () => {
    const boarded = must(onPad('first-human'), boardCrew(['ines']));
    const up = must(reload(boarded), launchRocket());
    expect(last(up)).toMatchObject({ crew: ['ines'], capsule: FIRST_CAPSULE });
    expect(stepOf(last(up))).toBe('crew');
    // The same morning always leads to the same flight.
    expect(last(must(boarded, launchRocket()))).toEqual(last(up));
    const home = flown(up);
    expect(stepOf(last(home))).toBe('result');
    expect(jobDone(home, 'first-human')).toBe(true);
    expect(home.astronauts?.crew.find(({ person }) => person === 'ines')?.flights).toBe(1);
  });

  it('gets them away from a rocket that breaks, and the job stays open', () => {
    const company = must(onPad('first-human', { faults: [BLAST] }), boardCrew(['ines']));
    const home = flown(must(company, launchRocket()));
    const { phase, success, pay } = last(home);
    if (phase?.kind !== 'crew') throw new Error('Nobody was on board.');
    const { lift } = phase.plan;
    if (lift.how === 'orbit') throw new Error('It has reached orbit.');
    // They leave the rocket where it broke, and not at the pad.
    expect(lift.height).toBeGreaterThan(200);
    expect(lift.height / 1000).toBeCloseTo(last(home).highest, 0);
    expect(phase.end?.people.map(({ fate }) => fate)).not.toContain('lost');
    expect([success, pay]).toEqual([false, 0]);
    expect(jobDone(home, 'first-human')).toBe(false);
  });

  it('asks nobody when the dummy flies, and he can take the seat of a person', () => {
    const company = onPad('first-human');
    expect(dummyInstead(company)).toBe('dummy-first');
    const now = must(company, sendDummy());
    expect(seatsToFill(now)).toBe(0);
    const home = flown(must(now, launchRocket()));
    expect(jobDone(home, 'dummy-first')).toBe(true);
    expect(home.capsule?.dummy).toEqual([1]);
    expect(home.astronauts?.crew.every(({ flights }) => flights === 0)).toBe(true);
  });

  it('needs the bridge of the second pad', () => {
    expect([noBridge(1), noBridge(2)]).toEqual([true, false]);
  });

  it('pays once for the escape test, and its film waits for whoever loads the game again', () => {
    const company = onPad('first-human');
    const tried = must(company, tryEscape('first-human'));
    expect(tried.money).toBeGreaterThan(company.money);
    expect(reload(tried).capsule?.test).toEqual(tried.capsule?.test);
    const again = must(must(tried, readEscape()), tryEscape('first-human'));
    expect(again.money).toBeLessThan(tried.money);
  });

  it('can change the capsule on the finished rocket', () => {
    const company = onPad('first-human');
    company.capsule = { design: { ...FIRST_CAPSULE, spare: false }, dummy: [], escape: [] };
    const now = must(company, refitCapsule());
    expect(hangarOf(now).rocket?.capsule?.spare).toBe(false);
    expect(hangarOf(now).rocket?.payload).toBeLessThan(hangarOf(company).rocket?.payload ?? 0);
    expect(now.money).toBeLessThan(company.money);
  });
});
