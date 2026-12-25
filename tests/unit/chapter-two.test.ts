import { describe, expect, it } from 'vitest';
import { BUILDINGS, HEADLAND } from '../../src/data/company/buildings.ts';
import { TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import { chaptersOf } from '../../src/game/company/chapters.ts';
import { play } from '../../src/game/company/company.ts';
import { choose, passCrewWeek } from '../../src/game/company/crew.ts';
import { launchPrice } from '../../src/game/company/flight.ts';
import {
  areasOf,
  isIdle,
  isWaiting,
  nextStep,
  satelliteBeside,
} from '../../src/game/company/guide.ts';
import { chapterNow, goalOfNotice, nextGoal } from '../../src/game/company/journey.ts';
import { freePlots, placeBuilding } from '../../src/game/company/land.ts';
import { allPatches, famousRockets, openGoals, patches } from '../../src/game/company/records.ts';
import { rankedRescues } from '../../src/game/company/rescue.ts';
import { canStart, technologiesOf } from '../../src/game/company/research.ts';
import {
  beginRockets,
  buildRocket,
  designChance,
  fireEngines,
  launchRocket,
  lossesInARow,
  rollOut,
} from '../../src/game/company/rocket/agency.ts';
import type { RocketPlan } from '../../src/game/company/rocket/design.ts';
import { firingChoice, knownAs } from '../../src/game/company/rocket/firing.ts';
import { chapterOf, hangarOf } from '../../src/game/company/rocket/hangar.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import {
  chapterFlown,
  chosenJobs,
  earners,
  greatFlight,
  nextIdea,
  savingsForWorks,
  WAY_IDEAS,
} from '../../src/game/company/way.ts';
import { stillComing, waitNow } from '../../src/game/company/skips.ts';
import type { Company } from '../../src/game/company/state.ts';
import { OPEN_CHAPTERS } from '../../src/state/open.ts';
import { firstFlight, must, refusal, signed, start } from './company-c-help.ts';

const planOf = (key: string): RocketPlan => {
  const plan = SAMPLES.find((one) => one.key === key)?.plan;
  if (!plan) throw new Error(key);
  return plan;
};
const jump = planOf('first-jump');
const space = planOf('edge-of-space');
const crooked = { ...space, fins: false };

/** The end of chapter 1: everything stands, the lab knows enough, and no job is signed. */
const finished = (more: Partial<Company> = {}): Company =>
  start({
    money: 6,
    achieved: ['university-radio', 'earth-photos'],
    technologies: ['earth-camera', 'better-antenna', 'reliable-electronics'],
    reports: [firstFlight, firstFlight, firstFlight],
    buildings: (['hall', 'office', 'lab'] as const).map((kind, plot) => ({
      id: 901 + plot,
      kind,
      plot,
      level: 1,
      works: null,
    })),
    hadLab: true,
    ...more,
  });
const begun = (more: Partial<Company> = {}) => must(finished(more), beginRockets());
const pad = { id: 950, kind: 'pad', plot: HEADLAND, level: 1, works: null } as const;
const withPad = (more: Partial<Company> = {}) => {
  const company = begun({ money: 12, ...more });
  return { ...company, buildings: [...company.buildings, pad] };
};
/** The lab has nothing left to find out for the chapter. */
const clever = (company: Company): Company => ({
  ...company,
  technologies: [...new Set([...company.technologies, ...WAY_IDEAS])],
});
const until = (company: Company, stage: string) => {
  let now = company;
  for (let i = 0; i < 200 && hangarOf(now).rocket?.stage !== stage; i += 1)
    now = play(now, now.day + 1);
  expect(hangarOf(now).rocket?.stage).toBe(stage);
  return now;
};
const onPad = (company: Company, plan = jump, job: string | null = null) => {
  const built = until(must(company, buildRocket('Skylark', plan, job)), 'ready');
  return until(must(built, rollOut()), 'pad');
};
const fly = (company: Company, plan = jump, job: string | null = null) =>
  must(onPad(company, plan, job), launchRocket());

describe('what Toni suggests in chapter 2', () => {
  it('leads to a job while the money for the pad is missing, and to the pad when it is there', () => {
    expect(nextStep(begun({ money: 4 })).kind).not.toBe('pad');
    expect(nextStep(begun({ money: BUILDINGS.pad[1].cost + 2 }))).toEqual({ kind: 'pad' });
  });

  it('goes from the pad to the workshop, out to the pad and to the launch', () => {
    const paid = must(begun({ money: 14 }), placeBuilding('pad', HEADLAND));
    // The rocket can be built while the builders are still busy on the headland.
    expect(nextStep(paid)).toEqual({ kind: 'rocket', why: 'first', job: null });
    const ready = until(must(paid, buildRocket('Skylark', jump, null)), 'ready');
    expect(nextStep(ready).kind).not.toBe('roll-out');
    expect(refusal(ready, rollOut())).toBe('rocket-no-pad');
    const open = play(ready, ready.day + BUILDINGS.pad[1].days);
    expect(nextStep(open)).toEqual({ kind: 'roll-out' });
    const there = until(must(open, rollOut()), 'pad');
    expect(nextStep(there)).toEqual({ kind: 'launch' });
  });

  it('offers the weather job after a flight that went well, and nothing more after the job', () => {
    const flown = fly(withPad());
    expect(nextStep(flown)).toEqual({ kind: 'rocket', why: 'job', job: 'weather-balloon' });
    let done = flown;
    for (let i = 0; i < 9 && !hangarOf(done).jobs['weather-balloon']; i += 1)
      done = fly({ ...done, money: 12 }, space, 'weather-balloon');
    expect(hangarOf(done).jobs['weather-balloon']).toBe(1);
    expect(nextStep(done).kind).not.toBe('rocket');
  });

  it('says try again after a loss, even before the next satellite is drawn', () => {
    const lost = fly(withPad(), crooked);
    expect(hangarOf(lost).reports.at(-1)?.success).toBe(false);
    expect(nextStep(lost)).toEqual({ kind: 'rocket', why: 'again', job: null });
    const busy = { ...lost, contracts: [signed(1, 'university-radio')] };
    expect(nextStep(busy)).toEqual({ kind: 'rocket', why: 'again', job: null });
    const building = must(busy, buildRocket('Skylark', jump, null));
    // The lab is free, and that takes one click. Then the satellite is next.
    expect(nextStep(building)).toEqual({ kind: 'research', idea: 'light-frame' });
    expect(nextStep(clever(building))).toEqual({ kind: 'design', contract: 1 });
  });

  it('goes on with the rocket after its flight, and names the satellite that waits beside it', () => {
    const flown = { ...fly(withPad()), contracts: [signed(1, 'university-radio')] };
    const step = nextStep(flown);
    expect(step).toEqual({ kind: 'rocket', why: 'job', job: 'weather-balloon' });
    expect(satelliteBeside(flown, step)).toEqual({ kind: 'design', contract: 1 });
    expect(satelliteBeside(flown, { kind: 'sign' })).toBeNull();
  });

  it('draws the satellite first for a client who is in a hurry', () => {
    const flown = fly(withPad());
    const due = (days: number) => ({
      ...flown,
      contracts: [{ ...signed(1, 'university-radio'), deadline: flown.day + days }],
    });
    expect(nextStep(due(5)).kind).toBe('design');
    expect(nextStep(due(60)).kind).toBe('rocket');
    // Late already: the rocket does not make it worse, and the card still names the satellite.
    expect(nextStep(due(-5)).kind).toBe('rocket');
  });

  it('gives a patch to a rocket that gets higher than space stations fly, large hall needed', () => {
    const strong: RocketPlan = {
      ...space,
      stages: [{ engine: 'wren', count: 4, width: 'slim', tank: 3 }],
    };
    const small = { ...fly(withPad()), money: 20 };
    expect(refusal(small, buildRocket('Albatross', strong, null))).toBe('rocket-hall-too-small');
    let up: Company = enlarged(small, 'hall', 2);
    for (let i = 0; i < 9 && !up.goals?.includes('above-stations'); i += 1)
      up = fly({ ...up, money: 20 }, strong);
    expect(up.goals).toContain('above-stations');
    expect(patches(up)).toEqual(expect.arrayContaining(['edge-of-space', 'above-stations']));
    expect(famousRockets(up).map(({ highest }) => highest >= 100)).not.toContain(false);
    // Nobody hears of any of this in chapter 1.
    expect(allPatches(finished())).not.toContain('above-stations');
    expect(openGoals(finished()).map(({ key }) => key)).not.toContain('above-stations');
  });

  it('never leaves anybody without a way on after a loss without money', () => {
    const poor = { ...fly(withPad(), crooked), money: 0.4 };
    expect(nextStep(poor).kind).not.toBe('rocket');
    const { best } = rankedRescues(poor);
    expect(best.length).toBeGreaterThan(0);
    // A rocket in the hall and an empty account: no suggestion that cannot be paid.
    const stands = { ...onPad(withPad()), money: 0 };
    expect(nextStep(stands).kind).not.toBe('launch');
  });
});

/** The second rocket, finished in the hall. */
const second = (job: string | null, plan = space, money = 12) => {
  const flown = fly(withPad());
  const ready = until(must({ ...flown, money: 12 }, buildRocket('Curlew', plan, job)), 'ready');
  return { ...ready, money };
};

/** An agency of chapter 2 that has done some of its jobs and knows some of its ideas. */
const after = (jobs: string[], ideas: number, more: Partial<Company> = {}): Company => {
  const base = fly(withPad());
  const last = { ...hangarOf(base).reports[0]!, job: jobs.at(-1) ?? null, success: true };
  return {
    ...base,
    money: 60,
    contracts: [],
    crafts: [],
    technologies: [...base.technologies, ...WAY_IDEAS.slice(0, ideas)],
    hangar: {
      ...hangarOf(base),
      highest: jobs.length > 1 ? 400 : 255,
      orbits: Math.max(0, jobs.length - 1),
      reports: [last],
      jobs: Object.fromEntries(jobs.map((job) => [job, 1])),
    },
    ...more,
  };
};
const report = (company: Company) => hangarOf(company).reports.at(-1)!;
const enlarged = (company: Company, kind: string, level: 2 | 3): Company => ({
  ...company,
  buildings: company.buildings.map((one) => (one.kind === kind ? { ...one, level } : one)),
});
/** What the crew has to say once a week. */
const week = (now: Company) =>
  must(now, (copy) => {
    passCrewWeek(copy);
    return null;
  });
const FLOWN = ['weather-balloon', 'first-orbit', 'there-and-back', 'sweeping', 'station'];

describe('the way from the first height to the station', () => {
  it('asks for the larger hall when orbit needs it, and shows how far the money is', () => {
    const done = after(FLOWN.slice(0, 1), 0);
    expect(nextStep(done)).toMatchObject({ kind: 'enlarge', building: 'hall', why: 'orbit' });
    const saving = { ...done, money: 5 };
    expect(savingsForWorks(saving)).toMatchObject({
      have: 5,
      needed: BUILDINGS.hall[2].cost + 3,
      why: 'orbit',
    });
    expect(nextStep(saving)).toEqual({ kind: 'research', idea: 'light-frame' });
  });

  it('leads the lab through the ideas in an order in which each can begin', () => {
    for (const [i, idea] of WAY_IDEAS.entries()) {
      const company = after(FLOWN.slice(0, 1), i);
      expect(nextIdea(company)).toBe(idea);
      const crowd = { ...company, teams: { ...company.teams } };
      crowd.teams.research = { ...crowd.teams.research, size: 6 };
      expect(canStart(crowd, idea)).toBeNull();
    }
  });

  it('goes from orbit to the capsule, to a choice, to the station and to the docking', () => {
    const hall = (company: Company) => enlarged(company, 'hall', 2);
    expect(nextStep(hall(after(FLOWN.slice(0, 1), 8)))).toMatchObject({ job: 'first-orbit' });
    expect(nextStep(hall(after(FLOWN.slice(0, 2), 8)))).toMatchObject({ job: 'there-and-back' });
    const choice = hall(after(FLOWN.slice(0, 3), 8));
    expect(nextStep(choice)).toEqual({ kind: 'choose', why: 'meet' });
    expect(chosenJobs(choice)).toEqual(['lost-satellite', 'sweeping']);
    const met = hall(after(FLOWN.slice(0, 4), 8));
    expect(nextStep(met)).toMatchObject({ kind: 'enlarge', building: 'hall', why: 'station' });
    const large = enlarged(met, 'hall', 3);
    expect(nextStep(large)).toMatchObject({ kind: 'enlarge', building: 'pad', why: 'station' });
    const ready = enlarged(large, 'pad', 2);
    expect(nextStep(ready)).toMatchObject({ kind: 'rocket', why: 'station', job: 'station' });
    const up = enlarged(enlarged(after(FLOWN, 8), 'hall', 3), 'pad', 2);
    expect(nextStep(up)).toMatchObject({ kind: 'rocket', why: 'dock', job: 'docking' });
    const goals = chaptersOf(up)[1]!.steps.map(({ key, have, needed }) => [key, have, needed]);
    expect(goals.at(-1)).toEqual(['station', 1, 2]);
    expect(chapterFlown(up)).toBe(false);
  });

  it('ends, and the next great thing waits', () => {
    const all = [...FLOWN, 'docking'];
    const over = enlarged(enlarged(after(all, 8), 'hall', 3), 'pad', 2);
    expect(chapterFlown(over)).toBe(true);
    expect(chaptersOf(over)[1]?.state).toBe('done');
    expect(nextStep(over)).toEqual({ kind: 'rocket', why: 'great', job: 'the-eye' });
    expect(chosenJobs(over)).toEqual(['the-eye']);
  });

  it('looks for money on the way when the next step costs too much', () => {
    const poor = enlarged(after(FLOWN.slice(0, 4), 8, { money: 9 }), 'hall', 2);
    expect(nextStep(poor)).toEqual({ kind: 'choose', why: 'earn' });
    expect(chosenJobs(poor)).not.toContain('station');
    // The same after a loss that has cost everything: nobody waits for money that never comes.
    const large = enlarged(enlarged({ ...poor, money: 6.5 }, 'hall', 3), 'pad', 2);
    const { hangar } = large;
    const lost = { ...report(large), job: 'station', success: false };
    const broke = { ...large, hangar: { ...hangar!, reports: [lost], paid: { station: 4.2 } } };
    expect(nextStep(broke)).toEqual({ kind: 'choose', why: 'earn' });
    expect(nextStep({ ...broke, money: 60 })).toMatchObject({ why: 'again', job: 'station' });
  });

  it('suggests no rocket into orbit while the hall is too small for one', () => {
    const choice = enlarged(after(FLOWN.slice(0, 3), 8), 'hall', 2);
    expect(nextStep(choice)).toEqual({ kind: 'choose', why: 'meet' });
    // Somebody sold the large hall and built a small one.
    const small = { ...choice, buildings: finished().buildings.concat(pad) };
    expect(earners(small)).toEqual([]);
    expect(nextStep(small)).toMatchObject({ kind: 'enlarge', building: 'hall', why: 'orbit' });
  });

  it('celebrates only the first of its kind', () => {
    const first = after(FLOWN.slice(0, 3), 8);
    expect(greatFlight(first, report(first))).toBe(true);
    first.hangar!.jobs['there-and-back'] = 2;
    expect(greatFlight(first, report(first))).toBe(false);
    const lost = after(FLOWN.slice(0, 3), 8);
    expect(greatFlight(lost, { ...report(lost), success: false })).toBe(false);
  });

  it('is talked about by two people of the crew, once', () => {
    const company = after(FLOWN, 8, { money: 10 });
    company.teams.assembly = {
      ...company.teams.assembly,
      leader: { person: 'mira-okonjo', experience: 0 },
    };
    const soon = week({ ...company, day: company.day + 5 });
    expect(soon.crew?.moment?.key).toBe('lamp');
    const later = week({ ...must(soon, choose(0)), day: soon.day + 7 });
    expect(later.crew?.moment).toBeNull();
    expect(later.crew?.met['lamp']).toBe(soon.crew?.moment?.day);
  });
});

describe('after a loss', () => {
  it('looks twice, so that nobody is stuck at a hard job', () => {
    const company = enlarged(after(FLOWN.slice(0, 2), 8), 'hall', 2);
    const last = report(company);
    const { plan } = SAMPLES.find(
      (one) => designChance(company, one.plan, 'there-and-back')[1] > 0,
    )!;
    const lost = { ...last, job: 'there-and-back', success: false };
    const twice = { ...company, hangar: { ...company.hangar!, reports: [last, lost, lost] } };
    expect(lossesInARow(company, 'there-and-back')).toBe(0);
    expect(lossesInARow(twice, 'there-and-back')).toBe(2);
    expect(designChance(twice, plan, 'there-and-back')[0]).toBeGreaterThan(
      designChance(company, plan, 'there-and-back')[0],
    );
  });
});

describe('the test stand before the pad', () => {
  it('is not there for the first rocket, and not for one that nobody can pay a firing for', () => {
    const first = until(must(withPad(), buildRocket('Skylark', jump, null)), 'ready');
    expect(firingChoice(first)).toBeNull();
    expect(firingChoice(second('weather-balloon', space, 0.01))).toBeNull();
    expect(nextStep(second('weather-balloon', space, 0.01))).toEqual({ kind: 'roll-out' });
  });

  it('is advised for a client, but not for a small test flight', () => {
    const job = second('weather-balloon');
    const choice = firingChoice(job);
    expect(choice).toMatchObject({ how: 'normal', advised: true, first: true });
    expect(choice!.after).toBeGreaterThan(choice!.now);
    expect(nextStep(job)).toEqual({ kind: 'fire' });
    const test = second(null, jump);
    expect(firingChoice(test)).toMatchObject({ how: 'normal', advised: false });
    expect(nextStep(test)).toEqual({ kind: 'roll-out' });
  });

  it('is advised only while an explosion would leave the money for the launch', () => {
    const poor = second('weather-balloon', space, 0.2);
    expect(firingChoice(poor)?.advised).toBe(false);
    expect(nextStep(poor)).toEqual({ kind: 'roll-out' });
  });

  it('does not promise anything to a rocket that cannot do its job anyway', () => {
    expect(firingChoice(second(null, crooked))).toBeNull();
    expect(firingChoice(second('weather-balloon', jump))).toBeNull();
  });

  it('is waited for, and leads to the pad afterwards with one harder firing as a choice', () => {
    const job = clever({ ...second('weather-balloon'), contracts: [], crafts: [] });
    const firing = must(job, fireEngines('normal'));
    expect(isWaiting(firing)).toBe(true);
    expect(isIdle(firing)).toBe(false);
    const wait = waitNow(firing);
    expect(wait).toMatchObject({ kind: 'firing', until: hangarOf(firing).rocket?.until });
    expect(stillComing(firing, wait!)).toBe(true);
    const ready = until(firing, 'ready');
    expect(stillComing(ready, wait!)).toBe(false);
    expect(ready.notices.at(-1)?.kind).toBe('rocket-fired');
    expect(nextStep(ready)).toEqual({ kind: 'roll-out' });
    expect(firingChoice(ready)).toMatchObject({ how: 'hard', advised: false, first: false });
    const enough = until(must(ready, fireEngines('hard')), 'ready');
    expect(firingChoice(enough)).toBeNull();
    expect(nextStep(enough)).toEqual({ kind: 'roll-out' });
  });

  it('makes an engine known, and trusted in the end', () => {
    expect(knownAs(undefined)).toBe(1);
    expect(knownAs({ fired: 0, exploded: 0, flown: 1 })).toBe(2);
    expect(knownAs({ fired: 1, exploded: 0, flown: 0 })).toBe(2);
    expect(knownAs({ fired: 2, exploded: 0, flown: 3 })).toBe(3);
  });
});

describe('waiting in chapter 2', () => {
  it('knows the rocket in the hall and the one on its way', () => {
    const building = clever(must(withPad(), buildRocket('Skylark', jump, null)));
    const wait = waitNow({ ...building, contracts: [] });
    expect(wait).toMatchObject({ kind: 'own-rocket', days: hangarOf(building).rocket?.until });
    if (!wait) throw new Error('no wait');
    expect(stillComing(building, wait)).toBe(true);
    const ready = until(building, 'ready');
    expect(stillComing(ready, wait)).toBe(false);
    const rolling = must(ready, rollOut());
    expect(isIdle(rolling)).toBe(false);
    expect(isWaiting(rolling)).toBe(true);
    expect(waitNow(rolling)?.kind).toBe('rolling');
  });
});

describe('the land and the lab in chapter 2', () => {
  it('count the pad as no plot, and never make it larger or sell it under a rocket', () => {
    const company = begun({ money: 30, plots: 3 });
    expect(freePlots(company)).toBe(0);
    const built = must(company, placeBuilding('pad', HEADLAND));
    expect(freePlots(built)).toBe(0);
    expect(refusal(built, placeBuilding('pad', HEADLAND))).not.toBeNull();
  });

  it('let the lab work on everything that the rockets of the chapter need', () => {
    const company = begun({ money: 90 });
    for (const [key, { chapter }] of Object.entries(TECHNOLOGIES)) {
      if (chapter === 2) expect(technologiesOf(company), key).toContain(key);
      if (chapter > 2) expect(canStart(company, key), key).toBe('chapter-not-open');
    }
  });
});

describe('the goals of chapter 2', () => {
  it('leads from the pad to the station, one after the other', () => {
    const steps = chaptersOf(begun())[1]?.steps ?? [];
    expect(steps.map(({ key }) => key)).toEqual([
      'launch-pad',
      'edge-of-space',
      'own-orbit',
      'station',
    ]);
    expect(steps.some(({ later }) => later)).toBe(false);
    expect(nextGoal(chapterNow(begun()))?.key).toBe('launch-pad');
    expect(nextGoal(chapterNow(withPad()))?.key).toBe('edge-of-space');
  });

  it('celebrates the pad when the builders are done', () => {
    const paid = must(begun({ money: 14 }), placeBuilding('pad', HEADLAND));
    const open = play(paid, paid.day + BUILDINGS.pad[1].days + 1);
    const goals = open.notices.map((notice) => goalOfNotice(open, notice));
    expect(goals).toContain('launch-pad');
  });
});

describe('everything before chapter 2', () => {
  it('stays as it was: the price of a seat, the areas, the steps and the saves', () => {
    const company = finished({ money: 40 });
    expect(chapterOf(company)).toBe(1);
    expect(areasOf(company)).not.toContain('rocket');
    expect(nextStep(company).kind).not.toBe('pad');
    expect(launchPrice(company)).toBe(0.8);
    expect(launchPrice(begun())).toBe(1);
    const read = readSave(writeSave({ company, seen: 0 }))?.company;
    expect(read).toEqual(company);
    expect(read).not.toHaveProperty('chapter');
  });

  it('opens with the first part of chapter 2 in the game that is online', () => {
    expect(OPEN_CHAPTERS).toBe(2);
  });
});
