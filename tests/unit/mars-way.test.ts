import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  LATER,
  MARS_JOB_OF,
  MARS_JOBS,
  MARS_WINDOWS,
  type MarsKind,
  PAID_AT_START,
  YARD,
} from '../../src/data/company/mars.ts';
import { ROCKET_JOBS } from '../../src/data/company/rockets.ts';
import { LAST_CHAPTER, NOT_BUILT, TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import { chaptersOf } from '../../src/game/company/chapters.ts';
import { play } from '../../src/game/company/company.ts';
import type { Change } from '../../src/game/company/engine.ts';
import { areasOf, nextStep } from '../../src/game/company/guide.ts';
import {
  answerLanding,
  answerLetter,
  answerVoyage,
  beginMars,
  buildClosed,
  callOf,
  canBeginMars,
  canDrawRover,
  chooseDriver,
  driveNow,
  driveOrder,
  drawRover,
  driversOf,
  landingOf,
  launchClosed,
  leaveEarth,
  loadOf,
  marsAsks,
  marsWants,
  orderYard,
  priceOfRover,
  readNews,
  readPicture,
  roverOf,
  signNames,
  startDrive,
  windowOf,
  yardOf,
} from '../../src/game/company/mars/agency.ts';
import { flyTouch } from '../../src/game/company/mars/asteroid.ts';
import { flyBounce } from '../../src/game/company/mars/bounce.ts';
import { driveOn } from '../../src/game/company/mars/drive.ts';
import type { RoverDesign } from '../../src/game/company/mars/rover.ts';
import type { Voyage } from '../../src/game/company/mars/state.ts';
import {
  craftOn,
  flyVoyage,
  lateCosts,
  planVoyage,
  positionsOn,
  voyagePath,
} from '../../src/game/company/mars/voyage.ts';
import { MARS_IDEAS, marsAims, marsNeeds, marsStep } from '../../src/game/company/mars/way.ts';
import {
  billOf,
  buildRocket,
  launchRocket,
  rocketJobs,
} from '../../src/game/company/rocket/agency.ts';
import { startResearch } from '../../src/game/company/research.ts';
import { hangarOf } from '../../src/game/company/rocket/hangar.ts';
import { flyMars } from '../../src/game/company/rocket/mars.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import { stillComing, waitNow } from '../../src/game/company/skips.ts';
import type { Company } from '../../src/game/company/state.ts';
import { speedOut, swingPast, wayToMars, marsOn } from '../../src/sim/mars/voyage.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { marsWayText } from '../../src/text/mars-way.ts';
import { marsView } from '../../src/ui/mars/view.ts';
import { must, refusal } from './company-c-help.ts';

const stored = (name: string): Company => {
  const save = readSave(readFileSync(new URL(`../saves/${name}.json`, import.meta.url), 'utf8'));
  if (!save) throw new Error(name);
  return save.company;
};
const BEFORE = stored('chapter-4-start');
const BEGUN = must(BEFORE, beginMars());
const LANDS = stored('before-the-mars-landing');
const DRIVES = stored('on-the-mars-drive');
const LARGE = SAMPLES.find(({ key }) => key === 'large')?.plan as (typeof SAMPLES)[number]['plan'];
const BIGGEST = SAMPLES.find(({ key }) => key === 'moon-rocket')
  ?.plan as (typeof SAMPLES)[number]['plan'];
const BIG: RoverDesign = {
  name: ' Biscuit ',
  size: 'large',
  wheels: 'soft',
  power: 'sun',
  tools: ['drill', 'lamp'],
};

/** What has to be known, and the money for it, without years of work. */
const knowing = (company: Company): Company => ({
  ...company,
  money: 200,
  technologies: [...company.technologies, ...MARS_IDEAS],
});
/** The rocket has done its part. */
const leaves =
  (job: string): Change =>
  (company) => {
    leaveEarth(company, job, 'Red Lark');
    return null;
  };
/** Answers what a craft or a landing asks, as the crew would, until the ground is quiet. */
function settled(company: Company, reads = true): Company {
  let now = company;
  for (let i = 0; i < 40 && marsAsks(now); i++) {
    const call = callOf(now);
    const landing = landingOf(now);
    if (call) now = must(now, answerVoyage(call.voyage.id, call.question.crew));
    else if (landing) now = must(now, answerLanding(landing.id, crewOf(landing)));
    else if (now.mars?.told) {
      if (!reads) return now;
      now = must(now, readNews());
    } else now = must(now, readPicture());
  }
  return now;
}
function crewOf({ landing }: Voyage): string {
  if (!landing) return 'go';
  const { next } =
    landing.by === 'crane'
      ? flyMars(landing.plan, landing.choices)
      : landing.by === 'bounce'
        ? flyBounce(landing.plan, landing.choices)
        : flyTouch(landing.plan, landing.choices);
  return next?.crew ?? '';
}
/** Lets days pass and answers everything on the way. */
function until(company: Company, day: number, reads = true): Company {
  let now = company;
  while (now.day < day) {
    now = play(now, Math.min(day, now.day + 5));
    if (now.rescue) throw new Error('No money.');
    now = settled(now, reads);
    if (!reads && now.mars?.told) return now;
  }
  return now;
}
const best = (company: Company) => windowOf(company).best;

const at = (late: number) => speedOut(late, 210);
const goals = (company: Company) =>
  chaptersOf(company)[3]?.steps.map(({ key, done }) => [key, done]);
const planned = () => planVoyage(createRandom(4), 'orbiter', 12, 'storm');
const lost = (late: number, said: readonly string[]) =>
  Array.from({ length: 300 }, (_, i) =>
    flyVoyage(planVoyage(createRandom(i + 1), 'orbiter', late, 'storm'), said),
  ).filter((end) => end.lost).length;
const through = (company: unknown) =>
  readSave(writeSave({ company: company as Company, seen: 0 }))?.company ?? null;
describe('the way to Mars in the sky', () => {
  it('has a window every 780 days in which a craft needs the least speed', () => {
    expect(at(0)).toBeLessThan(at(20));
    expect(at(20)).toBeLessThan(at(40));
    expect(lateCosts(40)).toBeGreaterThan(lateCosts(10));
    expect(lateCosts(0)).toBe(0);
  });

  it('ends where Mars is on that day', () => {
    const [x, y] = wayToMars(0, 210, 210);
    const [mx, my] = marsOn(210);
    expect(Math.hypot(x - mx, y - my)).toBeLessThan(0.001);
  });

  it('gets more out of a low swing than out of a high one, and turns it further', () => {
    const [low, high] = [swingPast(250, 3.1), swingPast(9000, 3.1)];
    expect(low.gives).toBeGreaterThan(high.gives);
    expect(low.turn).toBeGreaterThan(high.turn);
    expect(low.burn).toBeLessThan(high.burn);
  });

  it('draws every craft on its own path', () => {
    const now = must(BEGUN, leaves('mars-orbiter'));
    const [voyage] = now.mars?.voyages ?? [];
    if (!now.mars || !voyage) throw new Error('No voyage.');
    const { mars } = now;
    const path = voyagePath(mars, voyage);
    expect(path.length).toBeGreaterThan(20);
    const [x, y] = craftOn(mars, voyage, voyage.arrives);
    const there = positionsOn(mars, voyage.arrives).mars;
    expect(Math.hypot(x - there[0], y - there[1])).toBeLessThan(0.02);
  });
});

describe('chapter 4', () => {
  it('begins after people were on the Moon, once, and nothing is lost by it', () => {
    expect(LAST_CHAPTER).toBe(5);
    expect(canBeginMars(BEFORE)).toBe(true);
    expect(BEGUN).toMatchObject({ chapter: 4, money: BEFORE.money, day: BEFORE.day });
    expect(canBeginMars(BEGUN)).toBe(false);
    expect(refusal(BEGUN, beginMars())).not.toBeNull();
    expect(best(BEGUN)).toBe(BEFORE.day + MARS_WINDOWS.first);
    expect(areasOf(BEGUN)).toContain('mars');
    expect(areasOf(BEFORE)).not.toContain('mars');
    expect(nextStep(BEGUN)).toMatchObject({ kind: 'research', idea: 'planet-flybys' });
  });

  it('needs only ideas that the lab can work on', () => {
    for (const key of MARS_IDEAS) {
      expect(TECHNOLOGIES[key], key).toBeDefined();
      expect(NOT_BUILT.has(key), key).toBe(false);
    }
    for (const job of Object.values(MARS_JOB_OF)) {
      expect(ROCKET_JOBS[job]).toMatchObject({ chapter: 4 });
      for (const need of ROCKET_JOBS[job]?.needs ?? []) expect(NOT_BUILT.has(need)).toBe(false);
    }
  });

  it('has its five goals', () => {
    expect(goals(LANDS)).toEqual([
      ['to-mars', true],
      ['mars-scout', true],
      ['red-yard', expect.any(Boolean)],
      ['rover-lands', false],
      ['old-river', false],
    ]);
  });
});

describe('the windows', () => {
  it('let nobody go outside of them, but the asteroid at any time', () => {
    expect(windowOf(BEGUN).open).toBe(false);
    expect(launchClosed(BEGUN, 'mars-orbiter')).toBe('mars-window-closed');
    expect(launchClosed(BEGUN, 'asteroid')).toBeNull();
    expect(launchClosed(BEGUN, 'the-eye')).toBeNull();
    const open = until(BEGUN, windowOf(BEGUN).opens);
    expect(windowOf(open).open).toBe(true);
    expect(launchClosed(open, 'mars-orbiter')).toBeNull();
  });

  it('refuse a rocket on the pad until the planets are right, and take it then', () => {
    const ready = knowing(BEGUN);
    let now = must(ready, buildRocket('Red Lark', LARGE, 'mars-orbiter', 'new'));
    const { rocket } = hangarOf(now);
    if (!rocket) throw new Error('No rocket.');
    now = {
      ...now,
      hangar: { ...hangarOf(now), rocket: { ...rocket, stage: 'pad', until: null } },
    };
    now.calendar = now.calendar.filter(({ type }) => !type.startsWith('rocket-'));
    expect(refusal(now, launchRocket())).toBe('mars-window-closed');
    expect(marsWayText.refusals['mars-window-closed']).toBeTruthy();
    // The mayor and his taxes are left out: they may come before the planets do.
    const quiet = { ...must(now, drawRover(BIG)), contracts: [], crafts: [] };
    quiet.calendar = quiet.calendar.filter(({ type }) => !type.startsWith('tax-'));
    expect(nextStep(quiet)).toEqual({ kind: 'wait', why: 'window' });
    expect(waitNow(quiet)).toMatchObject({ kind: 'window', until: windowOf(now).opens });
    expect(refusal(until(now, windowOf(now).opens), launchRocket())).toBeNull();
  });

  it('do not let a rocket stand in the hall for a year', () => {
    const { closes } = windowOf(BEGUN);
    expect(buildClosed(BEGUN, 'mars-orbiter', closes + 60)).toBe('mars-too-early');
    expect(buildClosed(BEGUN, 'asteroid', closes + 60)).toBeNull();
    expect(buildClosed(BEGUN, 'mars-orbiter', closes - 60)).toBeNull();
  });

  it('put a finished rocket that is late into a shed, and bring it back for the next one', () => {
    let now = must(knowing(BEGUN), buildRocket('Red Lark', LARGE, 'mars-orbiter', 'new'));
    now = until(now, windowOf(now).closes + 2);
    expect(hangarOf(now).rocket).toBeNull();
    expect(now.mars?.kept?.map(({ name }) => name)).toEqual(['Red Lark']);
    expect(marsWants(now, 'mars-orbiter')).toBe(false);
    const { opens } = windowOf(now);
    expect(opens).toBeGreaterThan(now.day);
    now = until({ ...now, money: 200 }, opens + 1);
    expect(hangarOf(now).rocket).toMatchObject({ name: 'Red Lark', stage: 'ready' });
    expect(now.mars?.kept).toBeUndefined();
  });

  it('keep every rocket that was too late, and give them back one by one', () => {
    let now = must(knowing(BEGUN), buildRocket('One', LARGE, 'mars-orbiter', 'new'));
    const { rocket } = hangarOf(now);
    if (!rocket || !now.mars) throw new Error('No rocket.');
    const { closes } = windowOf(now);
    // Another one is in the shed already, and the first one is finished on the last evening.
    now = {
      ...now,
      day: closes - 1,
      mars: { ...now.mars, kept: [{ ...rocket, name: 'Two', job: 'mars-lander' }] },
      hangar: { ...hangarOf(now), rocket: { ...rocket, stage: 'pad', until: null } },
      calendar: [{ id: 1, day: closes + 1, type: 'mars-closes', about: 0 }],
    };
    while (now.day < closes + 3) now = play(now, closes + 3);
    expect(now.mars?.kept?.map(({ name }) => name)).toEqual(['Two', 'One']);
    // Nothing comes out before the next window, whatever the calendar says.
    now.calendar.push({ id: 2, day: now.day + 1, type: 'mars-fetch', about: 0 });
    now = play(now, now.day + 3);
    expect(hangarOf(now).rocket).toBeNull();
    const { opens } = windowOf(now);
    now = { ...now, day: opens - 1 };
    while (now.day < opens + 1) now = play(now, opens + 1);
    expect(hangarOf(now).rocket?.name).toBe('Two');
    expect(now.mars?.kept?.map(({ name }) => name)).toEqual(['One']);
    now = { ...now, hangar: { ...hangarOf(now), rocket: null } };
    while (now.day < opens + 9) now = play(now, opens + 9);
    expect(hangarOf(now).rocket?.name).toBe('One');
    expect(now.mars?.kept).toBeUndefined();
  });

  it('say the same in the Mars room and in the workshop', () => {
    const drawn = must(knowing(BEGUN), drawRover({ ...BIG, power: 'nuclear' }));
    const { opens } = windowOf(drawn);
    for (const left of [400, 330, 320, 310, 300, 250, 100]) {
      const now = { ...drawn, day: opens - left };
      const seen = marsView(now)?.jobs.find(({ kind }) => kind === 'rover')?.state;
      const why = refusal(now, buildRocket('Lark', BIGGEST, 'mars-rover', 'new'));
      expect(seen === 'early', String(left)).toBe(why === 'mars-too-early');
    }
  });

  it('say which idea is missing for a scout, and when it is known', () => {
    expect(marsNeeds(BEGUN)).toMatchObject({ idea: 'planet-flybys', readyOn: null });
    const none = {
      ...BEGUN,
      teams: { ...BEGUN.teams, research: { ...BEGUN.teams.research, size: 0 } },
    };
    expect(marsNeeds(none)?.scientists).toBeGreaterThan(0);
    const busy = must(BEGUN, startResearch('planet-flybys'));
    const need = marsNeeds(busy);
    expect(need?.readyOn).toBeGreaterThan(busy.day);
    expect(marsView(busy)?.jobs.find(({ kind }) => kind === 'orbiter')).toMatchObject({
      state: 'research',
      lacks: 'planet-flybys',
      readyOn: need?.readyOn,
      scientists: 0,
    });
    expect(marsNeeds(knowing(BEGUN))).toBeNull();
  });

  it('are named by the guide in time, and can be skipped to', () => {
    const idle = { ...must(knowing(BEGUN), drawRover(BIG)), contracts: [], crafts: [] };
    expect(marsAims(idle)).toEqual([]);
    const wait = waitNow(idle);
    expect(wait?.kind).toBe('planets');
    if (wait) expect(stillComing(idle, wait)).toBe(true);
    // The rover is not known well enough yet.
    const near = {
      ...idle,
      technologies: idle.technologies.filter((key) => key !== 'folding-rover-bay'),
      day: windowOf(idle).opens - 60,
    };
    expect(marsAims(near)).toEqual(['mars-orbiter', 'mars-lander']);
    // One that would only be ready after the window is of no use.
    expect(marsAims({ ...idle, day: windowOf(idle).closes - 40 })).toEqual([]);
  });
});

describe('a voyage', () => {
  it('is paid in parts and never twice', () => {
    const { pay } = MARS_JOBS['mars-orbiter'] ?? { pay: 0 };
    let now = must(BEGUN, leaves('mars-orbiter'));
    expect(now.money - BEGUN.money).toBeCloseTo(pay * PAID_AT_START, 1);
    const [voyage] = now.mars?.voyages ?? [];
    expect(voyage).toMatchObject({ stage: 'loop', swings: best(BEGUN), choices: [] });
    now = until(now, (voyage?.arrives ?? 0) + 1, false);
    expect(now.mars?.told?.kind).toBe('orbit');
    // The craft stays on the map until the player has read it, so that its film can end.
    expect(now.mars?.voyages[0]?.stage).toBe('over');
    now = must(now, readNews());
    expect(now.mars?.voyages).toEqual([]);
    expect(now.mars?.onMars).toMatchObject([{ kind: 'orbiter', site: null }]);
    expect(now.hangar?.paid?.['mars-orbiter']).toBeUndefined();
    expect(now.mars?.past).toHaveLength(1);
    expect(marsWants(now, 'mars-orbiter')).toBe(false);
    expect(chaptersOf(now)[3]?.steps[0]?.done).toBe(true);
  });

  it('stops the days until somebody answers', () => {
    let now = until(must(BEGUN, leaves('mars-lander')), best(BEGUN) - 1);
    now = play(now, best(BEGUN) + 30);
    expect(now.day).toBe(best(BEGUN));
    expect(callOf(now)?.question.ask).toBe('swing');
    expect(marsAsks(now)).toBe(true);
    const id = callOf(now)?.voyage.id ?? 0;
    expect(refusal(now, answerVoyage(id, 'nonsense'))).toBe('no-such-answer');
    expect(refusal(now, answerVoyage(id + 1, 'high'))).toBe('nothing-to-answer');
    const said = must(now, answerVoyage(id, 'high'));
    expect(marsAsks(said)).toBe(false);
    expect(said.mars).toMatchObject({ swung: now.day, voyages: [{ stage: 'way' }] });
  });

  it('always tells the same for the same dice and the same answers', () => {
    expect(planned()).toEqual(planned());
    expect(flyVoyage(planned(), ['high', 'sleep'])).toEqual(
      flyVoyage(planned(), ['high', 'sleep']),
    );
  });

  it('brings one home whose crew was asked, and may lose one that left late and goes past high', () => {
    expect(lost(0, ['middle', 'sleep'])).toBeLessThan(6);
    expect(lost(40, ['high', 'sleep'])).toBeGreaterThan(20);
  });

  it('says what a sleep costs at most, and nobody is lost who can pay that', () => {
    for (let seed = 1; seed <= 400; seed++)
      for (const kind of ['orbiter', 'asteroid'] as const)
        for (const late of [0, 20, 40]) {
          const plan = planVoyage(createRandom(seed), kind, late, 'storm');
          const said = kind === 'asteroid' ? [] : ['high'];
          const before = flyVoyage(plan, said);
          const sleep = before.next?.options.find(({ key }) => key === 'sleep');
          if (!sleep) continue;
          const after = flyVoyage(plan, [...said, 'sleep']);
          expect(sleep.fuel).toBe(sleep.fuelHigh);
          if (before.fuel < sleep.fuel) continue;
          expect(after.lost).toBe(false);
          expect(before.fuel - after.fuel).toBeLessThanOrEqual(sleep.fuel + 1e-9);
          expect(before.fuel - after.fuel).toBeGreaterThanOrEqual((sleep.fuelLow ?? 1) - 1e-9);
        }
  });

  it('is paid for staying awake in a storm, if it comes through it', () => {
    let now = until(must(BEGUN, leaves('mars-orbiter')), best(BEGUN) + 1);
    while (!callOf(now)) now = play(now, now.day + 5);
    const { voyage, question } = callOf(now) ?? {};
    if (!voyage || question?.ask !== 'storm') throw new Error('No storm.');
    const awake = question.options.find(({ key }) => key === 'awake');
    expect(awake?.pays).toBe(question.sign === 'strong' ? 3 : 1.5);
    const paid = must(now, answerVoyage(voyage.id, 'awake'));
    expect(paid.money - now.money).toBeCloseTo(awake?.pays ?? 0, 5);
    expect(must(now, answerVoyage(voyage.id, 'sleep')).money).toBe(now.money);
    // Somebody who is hurt already does not come through every one.
    const gone = Array.from({ length: 3000 }, (_, i) =>
      flyVoyage(planVoyage(createRandom(i + 1), 'orbiter', 0, 'storm'), ['low', 'awake']),
    ).find((end) => end.lost);
    expect(gone?.lost).toBe(true);
    expect(gone?.earns).toBe(0);
  });

  it('that was lost can be flown again, and is cheaper then', () => {
    const known = knowing(BEGUN);
    const first = billOf(known, LARGE, 'mars-orbiter', 'new');
    let now = must(known, leaves('mars-orbiter'));
    while (!callOf(now)) now = play(now, now.day + 5);
    const voyage = now.mars?.voyages[0];
    if (!voyage) throw new Error('No voyage.');
    // Dice with which even a good answer does not help.
    const bad = Array.from({ length: 4000 }, (_, i) =>
      planVoyage(createRandom(i + 1), 'orbiter', 40, 'storm'),
    ).find((plan) => flyVoyage(plan, ['high', 'sleep']).lost);
    if (!bad) throw new Error('No bad luck.');
    if (!now.mars) throw new Error('No Mars.');
    now = { ...now, mars: { ...now.mars, voyages: [{ ...voyage, plan: bad }] } };
    now = must(now, answerVoyage(voyage.id, 'high'));
    while (!callOf(now)) now = play(now, now.day + 5);
    now = must(now, answerVoyage(voyage.id, 'sleep'));
    expect(now.mars?.told).toMatchObject({ kind: 'lost-way', of: 'orbiter' });
    now = must(now, readNews());
    expect(marsWants(now, 'mars-orbiter')).toBe(true);
    const again = billOf(now, LARGE, 'mars-orbiter', 'new');
    expect(again.total).toBeLessThan(first.total);
    expect(again.advance).toBeLessThan(first.advance);
  });

  it('to the asteroid only goes after somebody has left, and once', () => {
    const known = knowing(BEGUN);
    expect(rocketJobs(known)).not.toContain('asteroid');
    let now = must(known, leaves('mars-orbiter'));
    expect(rocketJobs(now)).toContain('asteroid');
    now = must(now, leaves('asteroid'));
    const stone = now.mars?.voyages.find(({ kind }) => kind === 'asteroid');
    now = until(now, (stone?.arrives ?? 0) + 1);
    expect(now.mars?.past.some(({ kind }) => kind === 'touch' || kind === 'lost-way')).toBe(true);
  });
});

describe('the rover', () => {
  it('is drawn once, weighed honestly, and not changed on its way', () => {
    const known = knowing(BEGUN);
    expect(marsStep(known, 0)?.why).toBe('draw');
    expect(refusal(known, drawRover({ ...BIG, name: ' ' }))).toBe('rover-name');
    expect(refusal(known, drawRover({ ...BIG, tools: [] }))).toBe('rover-no-tool');
    let now = must(known, drawRover(BIG));
    expect(now.mars?.rover?.name).toBe('Biscuit');
    const { cost, mass, days } = priceOfRover(BIG);
    expect(loadOf(now, 'mars-rover')).toMatchObject({ price: cost, days });
    expect(loadOf(now, 'mars-rover')?.payload).toBe(13_100 + mass);
    expect(loadOf(now, 'mars-small-rover')).toBeNull();
    expect(rocketJobs(now)).toContain('mars-rover');
    expect(rocketJobs(now)).not.toContain('mars-small-rover');
    now = must(now, drawRover({ ...BIG, size: 'small', tools: ['lamp'] }));
    expect(rocketJobs(now)).toContain('mars-small-rover');
    now = must(now, leaves('mars-small-rover'));
    expect(canDrawRover(now)).toBe(false);
    expect(refusal(now, drawRover(BIG))).toBe('rover-gone');
    expect(now.mars?.voyages[0]?.name).toBe('Biscuit');
  });

  it('is brought down by its player, and people write about it', () => {
    const before = landingOf(LANDS);
    expect(before?.kind).toBe('rover');
    let now = settled(LANDS, false);
    expect(now.mars?.told).toMatchObject({ kind: 'landing', name: before?.name });
    now = settled(now);
    expect(roverOf(now)).not.toBeNull();
    expect(marsStep(now, 0)?.why).toMatch(/drive|letter/);
    now = until(now, now.day + LATER.names);
    expect(now.mars?.names).toEqual({ first: null, since: now.day });
    expect(marsStep(now, 0)?.why).toBe('names');
    expect(refusal(now, signNames('  '))).toBe('name-missing');
    now = must(now, signNames('  Little   Pip '));
    expect(now.mars?.names?.first).toBe('Little Pip');
    expect(refusal(now, signNames('Other'))).toBe('nothing-to-answer');
  });

  it('goes on in the middle of a landing after the page was closed', () => {
    const voyage = landingOf(LANDS);
    if (!voyage) throw new Error('No landing.');
    const half = must(LANDS, answerLanding(voyage.id, crewOf(voyage)));
    const back = readSave(writeSave({ company: half, seen: 0 }))?.company;
    expect(back).toEqual(half);
    if (!back) return;
    expect(landingOf(back)?.landing?.choices).toHaveLength(1);
    expect(settled(back).mars).toEqual(settled(half).mars);
  });
});

describe('the yard', () => {
  it('is sold after something has flown to Mars, and is ready after 60 days', () => {
    const rich = { ...BEGUN, money: 100 };
    expect(refusal(rich, orderYard())).toBe('yard-too-early');
    const flown = until(must(rich, leaves('mars-orbiter')), best(rich) + 1);
    expect(refusal({ ...flown, money: 1 }, orderYard())).toBe('not-enough-money');
    expect(marsStep(flown, 0)?.why).toBe('yard');
    let now = must(flown, orderYard());
    expect(flown.money - now.money).toBeCloseTo(YARD.cost, 1);
    expect(yardOf(now)?.step).toBe(1);
    expect(refusal(now, chooseDriver(driversOf(now)[0] ?? ''))).toBe('yard-not-ready');
    // Nobody has to buy it, so the guide does not speak of it for ever.
    expect(marsStep({ ...flown, day: flown.day + 200 }, 0)?.why).not.toBe('yard');
    now = until(now, now.day + YARD.days);
    expect(yardOf(now)?.step).toBe(0);
    now = must(now, chooseDriver(driversOf(now)[0] ?? ''));
    const later = until(now, now.day + 70);
    const practice = later.mars?.driver?.practice ?? 0;
    expect(practice).toBeGreaterThan(0.4);
    expect(until(later, later.day + 200).mars?.driver?.practice).toBe(1);
  });
});

describe('the drive', () => {
  it('takes one order, some days, and shows its picture then', () => {
    const drive = driveNow(DRIVES);
    if (!drive) throw new Error('No drive.');
    const { next } = driveOn(drive.plan, drive.choices);
    expect(refusal(DRIVES, driveOrder('nonsense'))).toBe('no-such-answer');
    let now = must(DRIVES, driveOrder(next?.crew ?? ''));
    const back = driveNow(now)?.until ?? 0;
    expect(back).toBeGreaterThan(now.day);
    expect(refusal(now, driveOrder(next?.crew ?? ''))).toBe('rover-on-its-way');
    expect(waitNow(now)).not.toBeNull();
    now = play(now, back + 20);
    expect(now.day).toBe(back);
    expect(marsAsks(now)).toBe(true);
    now = must(now, readPicture());
    expect(marsAsks(now)).toBe(false);
  });

  it('ends at the old river, with the picture of another moon on the wall', () => {
    let now = DRIVES;
    for (let i = 0; i < 40 && !driveNow(now)?.end; i++) {
      const drive = driveNow(now);
      if (!drive) throw new Error('No drive.');
      const { next } = driveOn(drive.plan, drive.choices);
      now = must(now, driveOrder(next?.crew ?? ''));
      while (driveNow(now)?.until != null) now = play(now, now.day + 5);
      now = settled(now);
    }
    expect(driveNow(now)?.end?.story).toMatch(/river/);
    expect(now.mars?.question).toBe(now.day);
    expect(now.notices.findLast(({ kind }) => kind === 'milestone-reached')?.values).toMatchObject({
      mission: 'old-river',
    });
    expect(chaptersOf(now)[3]?.state).toBe('done');
    // The agency goes on after it.
    expect(nextStep(until(now, now.day + 30)).kind).toBeDefined();
  });

  it('needs a rover', () => {
    expect(refusal(BEGUN, startDrive())).toBe('no-rover-there');
    expect(refusal(BEGUN, driveOrder('short'))).toBe('nothing-to-answer');
  });
});

it('a child writes after the first picture, and is answered once', () => {
  let now = must(BEGUN, leaves('mars-orbiter'));
  now = until(now, (now.mars?.voyages[0]?.arrives ?? 0) + LATER.letter + 1);
  expect(now.mars?.letter?.answer).toBeNull();
  now = must(now, answerLetter(1));
  expect(refusal(now, answerLetter(0))).toBe('nothing-to-answer');
});

describe('a save', () => {
  it('from before the chapter still works, and a whole one stays as it is', () => {
    expect(through(BEFORE)?.mars).toBeUndefined();
    for (const company of [BEGUN, LANDS, DRIVES]) expect(through(company)).toEqual(company);
  });

  it('with a broken Mars keeps its agency, and the chapter begins anew', () => {
    for (const mars of [null, 7, 'x', [], {}, { first: 1 }, { ...BEGUN.mars, voyages: 3 }]) {
      const now = through({ ...BEGUN, mars });
      expect(now).toMatchObject({ day: BEGUN.day, money: BEGUN.money });
      expect(now?.mars?.voyages).toEqual([]);
      expect(now?.calendar.filter(({ type }) => type === 'mars-window')).toHaveLength(1);
    }
  });

  it('loses only the part that is broken', () => {
    const { mars } = LANDS;
    if (!mars) throw new Error('No Mars.');
    const odd = through({
      ...LANDS,
      mars: {
        ...mars,
        voyages: [...mars.voyages, { id: 3, kind: 'ufo' }, null],
        driver: { person: 'nobody', practice: 'much' },
        rover: { name: 4 },
        letter: 'fish',
        told: { kind: 'what' },
        drive: { plan: null },
        strange: true,
      },
    });
    expect(odd?.mars?.voyages).toHaveLength(mars.voyages.length);
    expect(odd?.mars).toMatchObject({ driver: null, told: null, drive: null });
    expect(odd?.mars?.letter).toBeUndefined();
  });

  it('with one rocket in the shed, from before there could be more, keeps it', () => {
    const now = must(knowing(BEGUN), buildRocket('Old', LARGE, 'mars-orbiter', 'new'));
    const { rocket } = hangarOf(now);
    const kept = (value: unknown) => through({ ...BEGUN, mars: { ...BEGUN.mars, kept: value } });
    expect(kept(rocket)?.mars?.kept).toEqual([rocket]);
    expect(kept([rocket, 4, { ...rocket, risks: 3 }])?.mars?.kept).toEqual([rocket]);
    for (const odd of [
      { plan: {} },
      { ...rocket, faults: null },
      { ...rocket, plan: { nose: 'x' } },
    ])
      expect(kept(odd)?.mars?.kept).toBeUndefined();
  });

  it('with news that nobody can read leaves them out', () => {
    const { mars } = settled(LANDS, false);
    const told = mars?.told;
    expect(told?.kind).toBe('landing');
    expect(through({ ...LANDS, mars })?.mars?.told).toEqual(told);
    for (const end of [{}, null, { outcome: 'success' }, { outcome: 'success', story: 'soft' }])
      expect(
        through({ ...LANDS, mars: { ...mars, told: { ...told, end } } })?.mars?.told,
      ).toBeNull();
  });

  it('with a broken drawing gives the rover on Mars a plain one with its own name', () => {
    const { mars } = DRIVES;
    const name = roverOf(DRIVES)?.name ?? '';
    for (const rover of [
      undefined,
      3,
      { ...mars?.rover, wheels: 'square' },
      { ...mars?.rover, power: 'steam' },
    ]) {
      const now = through({ ...DRIVES, mars: { ...mars, rover, drive: null } });
      expect(now?.mars?.rover).toMatchObject({ name, size: 'large', wheels: 'soft', power: 'sun' });
      if (now) expect(driveNow(must(now, startDrive()))).not.toBeNull();
    }
    // Nothing is there that needs one.
    const none = through({ ...BEGUN, mars: { ...BEGUN.mars, rover: { name: 'x' } } });
    expect(none?.mars?.rover).toBeUndefined();
  });

  it('with a landing that nobody can read lets the craft arrive once more', () => {
    const { mars } = LANDS;
    const [voyage] = mars?.voyages ?? [];
    const now = through({
      ...LANDS,
      mars: { ...mars, voyages: [{ ...voyage, landing: { by: 'crane', plan: 1, choices: [] } }] },
    });
    if (!now) throw new Error('No save.');
    const later = play(now, now.day + 2);
    expect(landingOf(later)?.landing?.choices).toEqual([]);
  });

  it('never leaves a craft without its next day in the calendar', () => {
    const now = must(BEGUN, leaves('mars-lander'));
    const bare = through({
      ...now,
      calendar: now.calendar.filter(({ type }) => !type.startsWith('mars-')),
    });
    if (!bare) throw new Error('No save.');
    let later = bare;
    while (later.day < best(bare)) later = play(later, best(bare));
    expect(callOf(later)?.question.ask).toBe('swing');
  });
});

it('has a text for every job and every kind of craft', () => {
  for (const kind of Object.keys(MARS_JOB_OF) as MarsKind[])
    expect(Object.keys(marsWayText.jobs)).toContain(MARS_JOB_OF[kind]);
});
