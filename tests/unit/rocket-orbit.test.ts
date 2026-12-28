import { describe, expect, it } from 'vitest';
import { HEADLAND } from '../../src/data/company/buildings.ts';
import { ROCKET_GOALS, ROCKET_JOBS } from '../../src/data/company/rockets.ts';
import { SEATS, STRANGERS } from '../../src/data/company/seats.ts';
import { TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import { chaptersOf } from '../../src/game/company/chapters.ts';
import { play } from '../../src/game/company/company.ts';
import { act } from '../../src/game/company/engine.ts';
import { nextStep } from '../../src/game/company/guide.ts';
import { launch, launchPrice } from '../../src/game/company/flight.ts';
import {
  answerPhase,
  billOf,
  buildRocket,
  chanceOfRocket,
  chanceWithSeat,
  craftJob,
  craftsToCarry,
  flightOfReport,
  jobDone,
  launchRocket,
  openPhase,
  readReport,
  rocketJobBoard,
  rocketJobs,
  rollOut,
  taskOf,
} from '../../src/game/company/rocket/agency.ts';
import type { RocketPlan } from '../../src/game/company/rocket/design.ts';
import { hangarOf } from '../../src/game/company/rocket/hangar.ts';
import type { RocketReport } from '../../src/game/company/rocket/hangar.ts';
import { homeChoices } from '../../src/game/company/rocket/home.ts';
import { meetChoices } from '../../src/game/company/rocket/meet.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import {
  askStrangers,
  giveSeatBack,
  knocking,
  roomFor,
  takeSeat,
} from '../../src/game/company/rocket/seats.ts';
import { drawingForJob, rocketOffers } from '../../src/game/company/rocket/workshop.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';
import { seatsText } from '../../src/text/seats.ts';
import { firstFlight, must, refusal, signed, start } from './company-c-help.ts';

const planOf = (key: string): RocketPlan => {
  const plan = SAMPLES.find((one) => one.key === key)?.plan;
  if (!plan) throw new Error(key);
  return plan;
};
const small = planOf('nine-small');
const strong = planOf('one-big');
const large = planOf('large');

const building = (kind: 'hall' | 'office' | 'lab', plot: number, level: 1 | 2 | 3) => ({
  id: 901 + plot,
  kind,
  plot,
  level,
  works: null,
});

/** Chapter 2 with everything built and known. `jobs` have been done, and the engines are trusted. */
function agency(jobs: Record<string, number> = {}, more: Partial<Company> = {}): Company {
  const known = { fired: 9, exploded: 0, flown: 30 };
  const old: RocketReport = {
    id: 1,
    day: 0,
    name: 'Old',
    plan: planOf('first-jump'),
    goal: 'height',
    payload: 60,
    job: null,
    lean: 0,
    failures: [],
    end: 'height',
    highest: 250,
    success: true,
    record: true,
    pay: 0,
    cost: 1,
  };
  return start({
    money: 60,
    chapter: 2,
    achieved: ['university-radio', 'earth-photos'],
    technologies: Object.keys(TECHNOLOGIES).filter((key) => TECHNOLOGIES[key]!.chapter <= 2),
    reports: [firstFlight],
    buildings: [
      building('hall', 0, 3),
      building('office', 1, 2),
      building('lab', 2, 1),
      { id: 950, kind: 'pad', plot: HEADLAND, level: 2, works: null },
    ],
    hangar: {
      draft: null,
      rocket: null,
      reports: [old],
      engines: Object.fromEntries(
        ['swift', 'swift-long', 'heron', 'gannet', 'petrel'].map((key) => [key, known]),
      ),
      flown: Object.fromEntries([small, strong, large].map((plan) => [JSON.stringify(plan), 30])),
      highest: 250,
      orbits: Object.keys(jobs).length,
      jobs,
    },
    ...more,
  });
}
const until = (company: Company, stage: string): Company => {
  let now = company;
  for (let i = 0; i < 200 && hangarOf(now).rocket?.stage !== stage; i += 1)
    now = play(now, now.day + 1);
  expect(hangarOf(now).rocket?.stage).toBe(stage);
  return now;
};
const inHall = (company: Company, plan: RocketPlan, job: string | null) =>
  until(must(company, buildRocket('Gull', plan, job)), 'ready');
const onPad = (company: Company, plan: RocketPlan, job: string | null) =>
  until(must(inHall(company, plan, job), rollOut()), 'pad');
/** Launches with other dice until it ends as wanted. */
function flown(company: Company, wanted: (after: Company) => boolean): Company {
  for (let seed = 1; seed < 400; seed += 1) {
    const after = must({ ...company, dice: seed * 7919 }, launchRocket());
    if (wanted(after)) return after;
  }
  throw new Error('It never ends like that.');
}
const second = (company: Company) => chaptersOf(company)[1]!;
const last = (company: Company) => hangarOf(company).reports.at(-1)!;
const without = (company: Company): Company => {
  const { rocket } = hangarOf(company);
  return {
    ...company,
    hangar: { ...hangarOf(company), rocket: rocket && { ...rocket, faults: [] } },
  };
};
const broken = (company: Company): Company => {
  const { rocket } = hangarOf(company);
  const fault = {
    kind: 'cracked-chamber',
    part: 'swift',
    chance: 1,
    found: false,
    stage: 0,
    unit: 0,
  };
  return {
    ...company,
    hangar: { ...hangarOf(company), rocket: rocket && { ...rocket, faults: [fault] } },
  };
};
/** Every answer the first that is offered. */
function answerAll(company: Company): Company {
  let now = company;
  for (let i = 0; i < 20 && openPhase(now); i += 1) {
    const { phase } = openPhase(now)!;
    if (phase!.kind === 'home') {
      const question = homeChoices(phase!.plan, phase!.choice)!;
      now = must(now, answerPhase({ [question.ask]: question.options[0]!.key }));
    } else if (phase!.kind === 'meet')
      now = must(now, answerPhase(meetChoices(phase!.plan, phase!.choices)[0]!));
  }
  return now;
}

const payAfter = (times: number) => taskOf(agency({ 'polar-weather': times }), 'polar-weather').pay;

describe('the list of jobs for own rockets', () => {
  it('has a rocket among the drawings for every job', { timeout: 60_000 }, () => {
    for (const [key, job] of Object.entries(ROCKET_JOBS)) {
      expect(job.flights, key).toBeGreaterThan(0);
      for (const before of job.after) expect(ROCKET_JOBS[before], before).toBeTruthy();
      for (const one of job.needs)
        expect(TECHNOLOGIES[one]?.chapter, one).toBeLessThanOrEqual(job.chapter ?? 2);
      expect(job.phase === 'meet').toBe(job.meeting !== undefined);
      if (job.goal === 'height') continue;
      const fits = SAMPLES.some(
        ({ plan }) =>
          roomFor({ plan, goal: job.goal, payload: job.payload, seats: [] } as never).mass > 0,
      );
      expect(fits, key).toBe(true);
      expect(ROCKET_GOALS[job.goal].kind).toBe('orbit');
    }
  });

  it('opens one after the other, up to the docking', () => {
    const fresh = agency();
    expect(rocketJobs(fresh)).toEqual(['weather-balloon']);
    expect(rocketJobs(agency({ 'weather-balloon': 1 }, {}))).not.toContain('there-and-back-again');
    const before = agency({ 'weather-balloon': 1 });
    before.hangar!.orbits = 0;
    expect(rocketJobs(before)).toEqual(['weather-balloon', 'first-orbit']);
    const reached = agency({ 'weather-balloon': 1, 'first-orbit': 1 });
    expect(rocketJobs(reached)).not.toContain('first-orbit');
    expect(rocketJobs(reached)).toEqual(
      expect.arrayContaining(['there-and-back', 'polar-weather', 'shared-ride']),
    );
    const eye = agency({ 'there-and-back': 1, 'lost-satellite': 1, 'the-eye': 2 });
    expect(rocketJobs(eye)).toContain('the-eye');
    // One meeting in space is enough for the station. The telescope is beside the way.
    expect(rocketJobs(eye)).toContain('station');
    expect(rocketJobs(agency({ 'there-and-back': 1 }))).not.toContain('station');
    const ready = agency({ 'there-and-back': 1, 'lost-satellite': 1, 'the-eye': 3 });
    expect(rocketJobs(ready)).toContain('station');
    expect(rocketJobs(ready)).not.toContain('the-eye');
    expect(rocketJobs(ready)).not.toContain('docking');
  });

  it('shows what the lab still has to find out', () => {
    const company = { ...agency({ 'first-orbit': 1 }), technologies: [] };
    const capsule = rocketJobBoard(company).find(({ key }) => key === 'there-and-back');
    expect(capsule).toMatchObject({ state: 'locked', missing: ['rocket-engine', 'rocket-stages'] });
    expect(rocketJobs(company)).not.toContain('there-and-back');
  });

  it('pays less for the same again, and never nothing', () => {
    expect(payAfter(0)).toBe(13);
    expect(payAfter(1)).toBe(7);
    expect(payAfter(2)).toBeLessThan(7);
    expect(payAfter(30)).toBe(4.9);
  });
});

describe('a job with a capsule or another craft', () => {
  const company = agency({ 'first-orbit': 1 });

  it('brings a part of the pay when the building begins, and only once', () => {
    const { rocket, gear, total, advance } = billOf(company, small, 'there-and-back');
    expect(total).toBeCloseTo(rocket + gear, 6);
    expect(advance).toBeCloseTo(14 * 0.3, 6);
    const pad = onPad(company, small, 'there-and-back');
    const crashed = must(broken(pad), launchRocket());
    expect(last(crashed)).toMatchObject({ success: false, pay: 0 });
    expect(last(crashed).phase).toBeUndefined();
    const again = billOf(crashed, small, 'there-and-back');
    expect(again.advance).toBe(0);
    expect(again.gear).toBeLessThan(gear);
    // In all, the client pays what was agreed.
    const landed = answerAll(must(without(pad), launchRocket()));
    const { pay, phase } = last(landed);
    const share = { success: 1, partial: 0.5, lost: 0 }[phase!.end!.outcome];
    expect(pay + (share > 0 ? advance : 0)).toBeCloseTo(14 * share, 6);
  });

  it('is not over before the last answer, and the same answers always end the same', () => {
    const pad = without(onPad(company, small, 'there-and-back'));
    const up = must(pad, launchRocket());
    expect(openPhase(up)?.phase?.kind).toBe('home');
    expect(jobDone(up, 'there-and-back')).toBe(false);
    expect(refusal(up, readReport())).toBe('rocket-still-flying');
    expect(refusal(up, buildRocket('Two', small, null))).toBe('rocket-still-flying');
    expect(refusal(up, answerPhase({ way: 'dance' as never }))).toBe('no-such-answer');
    const again = readSave(writeSave({ company: up, seen: 0 }))!.company;
    expect(answerAll(again)).toEqual(answerAll(up));
    expect(must(pad, launchRocket())).toEqual(up);
  });

  it('meets another craft with one answer after the other', () => {
    const ready = agency({ 'first-orbit': 1, 'there-and-back': 1 });
    const up = must(without(onPad(ready, strong, 'lost-satellite')), launchRocket());
    expect(openPhase(up)?.phase).toMatchObject({ kind: 'meet', end: null });
    const after = answerAll(up);
    expect(openPhase(after)).toBeNull();
    expect(jobDone(after, 'lost-satellite')).toBe(last(after).phase!.end!.outcome !== 'lost');
    expect(refusal(after, answerPhase('slow'))).toBe('nothing-to-answer');
  });

  it('ends the chapter with the station and the craft that docks with it', () => {
    let now = agency({ 'there-and-back': 1, 'lost-satellite': 1, 'the-eye': 3 });
    now.hangar!.highest = 700;
    expect(second(now).state).toBe('now');
    for (const [job, plan] of [
      ['station', large],
      ['docking', strong],
    ] as const)
      for (let i = 0; i < 9 && !jobDone(now, job); i += 1)
        now = must(
          answerAll(must(without(onPad({ ...now, money: 60 }, plan, job)), launchRocket())),
          readReport(),
        );
    expect(jobDone(now, 'docking')).toBe(true);
    expect(second(now).steps.find(({ key }) => key === 'station')).toMatchObject({ have: 2 });
    expect(second(now).state).toBe('done');
    expect(rocketJobs(now)).not.toContain('station');
    expect(rocketJobs(now)).not.toContain('docking');
  });
});

describe('strangers on board', () => {
  const company = agency({ 'first-orbit': 1 });

  it('ask only for a flight into orbit, and only after the first one', () => {
    const { rocket } = hangarOf(must(company, buildRocket('Gull', small, 'shared-ride')));
    expect(rocket?.offers).toHaveLength(SEATS.offers);
    expect(new Set(rocket?.offers?.map(({ key }) => key)).size).toBe(SEATS.offers);
    const first = agency({ 'weather-balloon': 1 });
    first.hangar!.orbits = 0;
    const early = hangarOf(must(first, buildRocket('Gull', small, 'first-orbit'))).rocket;
    expect(early?.offers).toBeUndefined();
    const all = Object.fromEntries(Object.keys(STRANGERS).map((key) => [key, company.day]));
    const tired = { ...company, hangar: { ...company.hangar!, rode: all } };
    expect(askStrangers(tired)).toEqual([]);
  });

  const waiting = (...keys: string[]): Company => {
    const ready = inHall(company, small, 'shared-ride');
    const offers = keys.map((key) => {
      const { mass, pay } = STRANGERS[key]!;
      return { key, mass, pay };
    });
    const hangar = hangarOf(ready);
    return { ...ready, hangar: { ...hangar, rocket: { ...hangar.rocket!, offers } } };
  };

  it('pay at once, count with every kg, and can get off again', () => {
    const before = waiting('beekeepers', 'tide-watchers');
    const after = must(before, takeSeat('beekeepers'));
    expect(after.money - before.money).toBeCloseTo(1.2, 6);
    const { rocket } = hangarOf(after);
    expect(rocket?.payload).toBe(hangarOf(before).rocket!.payload + 65);
    expect(roomFor(rocket!).places).toBe(SEATS.most - 1);
    expect(chanceWithSeat(before, 'beekeepers')).toEqual(chanceOfRocket(rocket!));
    const back = must(after, giveSeatBack('beekeepers'));
    expect(back.money).toBeCloseTo(before.money, 6);
    expect(hangarOf(back).rocket?.payload).toBe(hangarOf(before).rocket?.payload);
    const closed = must(after, rollOut());
    expect(refusal(closed, takeSeat('tide-watchers'))).toBe('rocket-is-closed');
    expect(refusal(closed, giveSeatBack('beekeepers'))).toBe('rocket-is-closed');
  });

  it('have wishes of their own', () => {
    const named = must(waiting('grandmother'), takeSeat('grandmother', 'Grandma Olga'));
    expect(hangarOf(named).rocket?.name).toBe('Grandma Olga');
    expect(hangarOf(must(named, giveSeatBack('grandmother'))).rocket?.name).toBe('Gull');
    const lind = must(waiting('professor-lind', 'professor-moreau'), takeSeat('professor-lind'));
    expect(refusal(lind, takeSeat('professor-moreau'))).toBe('seat-will-not-share');
    expect(refusal(waiting('insurance-man'), takeSeat('insurance-man'))).toBe('seat-wants-firing');
  });

  it('are never sold a seat that the rocket cannot lift', () => {
    const heavy = inHall(company, small, 'there-and-back');
    const offers = [
      { key: 'tide-watchers', mass: 90, pay: 1.5 },
      { key: 'cheese-maker', mass: 85, pay: 1.5 },
    ];
    const hangar = hangarOf(heavy);
    const now = { ...heavy, hangar: { ...hangar, rocket: { ...hangar.rocket!, offers } } };
    const one = must(now, takeSeat('tide-watchers'));
    expect(refusal(one, takeSeat('cheese-maker'))).toBe('seat-too-heavy');
  });

  it('are proud of a full rocket, and want their money back after a loss', () => {
    let now = waiting('beekeepers', 'chess-club', 'olive-farmer');
    for (const key of ['beekeepers', 'chess-club', 'olive-farmer']) now = must(now, takeSeat(key));
    const pad = until(must(now, rollOut()), 'pad');
    const good = must(without(pad), launchRocket());
    expect(last(good)).toMatchObject({ success: true, full: true });
    expect(last(good).seats).toHaveLength(3);
    expect(hangarOf(good).rode).toHaveProperty('beekeepers');
    expect(askStrangers(good).map(({ key }) => key)).not.toContain('beekeepers');
    expect(good.crew!.fame.at(-1)!.by).toBeGreaterThan(0);
    const bad = must(broken(pad), launchRocket());
    expect(last(bad)).toMatchObject({ success: false, refund: 3.6 });
    expect(last(bad).full).toBeUndefined();
    expect(pad.money - bad.money).toBeCloseTo(3.6 + 0.6, 6);
    expect(bad.crew!.fame.filter(({ by }) => by < 0)).toHaveLength(3);
  });

  it('have words for all of them', () => {
    for (const [key, { wants }] of Object.entries(STRANGERS)) {
      expect(seatsText.strangers[key]?.about, key).toBeTruthy();
      expect(Boolean(seatsText.strangers[key]?.wants), key).toBe(wants !== undefined);
      if (wants === 'name') expect(seatsText.renamed[key]).toBeTruthy();
    }
  });
});

const withCraft = (): Company => {
  const company = agency({ 'first-orbit': 1 });
  return {
    ...company,
    designs: [{ id: 5, name: 'Finch', body: 'small-satellite', parts: {}, flown: 3 }],
    contracts: [signed(1, 'university-radio')],
    crafts: [
      {
        id: 7,
        design: 5,
        contract: 1,
        stage: 'ready',
        until: null,
        risks: [],
        faults: [],
        tests: [],
        insured: false,
        cost: 1,
      },
    ],
  };
};

describe('an own satellite on the own rocket', () => {
  const job = craftJob(7);

  it('weighs what it weighs and ends its job like on a rented seat', () => {
    const company = withCraft();
    expect(craftsToCarry(company).map(({ id }) => id)).toEqual([7]);
    expect(taskOf(company, job)).toMatchObject({ goal: 'high', payload: 45 });
    const pad = onPad(company, small, job);
    expect(pad.crafts[0]?.stage).toBe('waiting');
    const after = flown(without(pad), (one) => one.reports.at(-1)?.outcome === 'success');
    expect(last(after)).toMatchObject({ craft: 7, success: true, pay: 0 });
    expect(after.reports.at(-1)).toMatchObject({ craft: 7, own: 'arrived' });
    expect(after.contracts[0]?.stage).toBe('done');
    expect(after.crafts[0]?.stage).toBe('gone');
    expect(after.money).toBeGreaterThan(pad.money);
    expect(flightOfReport(last(after)).delivered).toBe(true);
  });

  it('is lost with the rocket', () => {
    const after = must(broken(onPad(withCraft(), small, job)), launchRocket());
    expect(after.reports.at(-1)).toMatchObject({ outcome: 'lost', own: 'rocket-lost' });
    expect(after.contracts[0]?.stage).toBe('failed');
  });

  it('can still take the rented seat, which is dearer now', () => {
    expect(launchPrice(withCraft())).toBe(1.5);
    const ready = inHall(withCraft(), small, job);
    const rented = must(ready, launch(7, { insured: false }));
    const { rocket } = hangarOf(rented);
    expect(rocket).toMatchObject({ job: 'shared-ride', goal: 'low', payload: 15 });
    expect(rocket?.craft).toBeUndefined();
    const rolling = must(ready, rollOut());
    expect(refusal(rolling, launch(7, { insured: false }))).toBe('craft-not-ready');
  });

  it('keeps the rocket in the hall until it is finished', () => {
    const company = withCraft();
    company.crafts[0]!.stage = 'testing';
    const ready = inHall(company, small, job);
    expect(refusal(ready, rollOut())).toBe('rocket-waits-for-satellite');
    expect(nextStep(ready).kind).not.toBe('roll-out');
  });
});

describe('saves of chapter 2', () => {
  it('open again in the middle of everything', () => {
    const company = agency({ 'first-orbit': 1 });
    const steps = [
      must(company, buildRocket('Gull', small, 'there-and-back')),
      onPad(company, small, 'there-and-back'),
      must(without(onPad(company, small, 'there-and-back')), launchRocket()),
    ];
    for (const one of steps)
      expect(readSave(writeSave({ company: one, seen: 0 }))?.company).toEqual(one);
  });

  it('from before the first orbit go on where they were', () => {
    const old = agency();
    old.hangar!.orbits = 0;
    old.research = [{ technology: 'rocket-engine', done: 380, needed: 760 }];
    old.technologies = [];
    old.hangar!.rocket = {
      id: 40,
      name: 'Skylark',
      plan: planOf('edge-of-space'),
      goal: 'height',
      payload: 60,
      job: 'weather-balloon',
      stage: 'pad',
      until: null,
      risks: [],
      faults: [],
      cost: 0.5,
    };
    const read = readSave(writeSave({ company: old, seen: 3 }))!.company;
    const { work } = TECHNOLOGIES['rocket-engine']!;
    expect(read.research[0]).toMatchObject({ needed: work, done: work / 2 });
    const flew = must(read, launchRocket());
    expect(last(flew)).toMatchObject({ success: true, pay: ROCKET_JOBS['weather-balloon']!.pay });
    expect(rocketJobBoard(flew).map(({ key }) => key)).toContain('first-orbit');
  });

  it('drop a way home that nobody can go on with, and keep the rockets', () => {
    const company = agency({ 'first-orbit': 1 });
    const up = must(without(onPad(company, small, 'there-and-back')), launchRocket());
    const odd = structuredClone(up);
    Object.assign(odd.hangar!.reports.at(-1)!, { phase: { kind: 'meet', end: null } });
    const read = readSave(writeSave({ company: odd, seen: 0 }))!.company;
    expect(read.hangar?.reports).toHaveLength(2);
    expect(openPhase(read)).toBeNull();
    expect(act(read, readReport()).ok).toBe(true);
  });
});

describe('the list of flights for the own rocket', () => {
  it('puts one story in front, and says what comes after it', () => {
    const offers = rocketOffers(agency({ 'weather-balloon': 1, 'first-orbit': 1 }));
    expect(offers.great).toBe('there-and-back');
    expect(offers.more).toContain('shared-ride');
    expect(offers.later).toContain('weather-balloon');
    expect(offers.next?.after).toBe('there-and-back');
  });

  it('shows only a few new clients at once and loses none', () => {
    const company = agency({
      'weather-balloon': 1,
      'first-orbit': 1,
      'there-and-back': 1,
      'lost-satellite': 1,
    });
    const { great, more, later } = rocketOffers(company);
    expect(more.length).toBeLessThanOrEqual(3);
    expect([great, ...more, ...later].toSorted()).toEqual(rocketJobs(company).toSorted());
  });

  it('opens the drawing for the flight that was asked for', () => {
    const company = agency({ 'weather-balloon': 1, 'first-orbit': 1 });
    const { name } = drawingForJob(company, ['Old', 'New'], 'polar-weather');
    expect(name).toBe('New');
    expect(drawingForJob(company, ['New'], 'polar-weather').job).toBe('polar-weather');
  });

  it('lets strangers knock only when somebody fits', () => {
    const company = agency({ 'weather-balloon': 1, 'first-orbit': 1 }, { money: 90 });
    expect(knocking(company)).toEqual([]);
    const built = must(company, buildRocket('Two', strong, 'there-and-back'));
    expect(knocking(built)).toHaveLength(SEATS.offers);
    const full = structuredClone(built);
    const { rocket } = hangarOf(full);
    if (rocket) rocket.payload = 5000;
    expect(knocking(full)).toEqual([]);
  });
});
