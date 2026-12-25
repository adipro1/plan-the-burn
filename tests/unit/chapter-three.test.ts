import { describe, expect, it } from 'vitest';
import { CREW } from '../../src/data/company/astronauts.ts';
import { LANDING_PLACES } from '../../src/data/company/comeback.ts';
import { ROCKET_JOBS } from '../../src/data/company/rockets.ts';
import { buildCentre, centreOf } from '../../src/game/company/astronauts/crew.ts';
import {
  answerLetters,
  invite,
  letThemIn,
  stopTalking,
  take,
} from '../../src/game/company/astronauts/choose.ts';
import { chaptersOf } from '../../src/game/company/chapters.ts';
import { play } from '../../src/game/company/company.ts';
import { areasOf, nextStep } from '../../src/game/company/guide.ts';
import {
  asksNow,
  beginMoon,
  canBeginMoon,
  COMEBACK_JOB,
  MOON_IDEAS,
  MOON_JOBS,
  moonStep,
  savingsForCentre,
  wantsComeback,
} from '../../src/game/company/moonway.ts';
import {
  buyPlace,
  canComeBack,
  fitted,
  placesIn,
  priceAgain,
  stageFor,
  stagesFor,
} from '../../src/game/company/rocket/again.ts';
import {
  billOf,
  buildRocket,
  rocketJobs,
  stepOf,
  taskOf,
} from '../../src/game/company/rocket/agency.ts';
import { type RocketPlan, priceOfRocket } from '../../src/game/company/rocket/design.ts';
import { hangarOf } from '../../src/game/company/rocket/hangar.ts';
import type { RocketReport } from '../../src/game/company/rocket/hangar.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { glanceAtRocket, readyFor } from '../../src/game/company/rocket/workshop.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';
import { chapterThreeText } from '../../src/text/chapter-three.ts';
import { OPEN_CHAPTERS } from '../../src/state/open.ts';
import { firstFlight, must, refusal, start } from './company-c-help.ts';

const JOBS = Object.fromEntries(
  Object.entries(ROCKET_JOBS)
    .filter(([, job]) => (job.chapter ?? 2) < 3)
    .map(([key, { flights }]) => [key, flights]),
);
const KNOWN = [
  'rocket-engine',
  'rocket-stages',
  'radiators',
  'precise-burns',
  'landing-legs',
  'heat-shield',
  'fairings',
  'methane-engine',
  'large-tanks',
];

/** The end of chapter 2: the station has had its first visitor. */
const docked = (more: Partial<Company> = {}): Company => {
  const company = start({ money: 60, technologies: KNOWN, ...more });
  company.achieved = ['university-radio', 'earth-photos'];
  company.reports = [firstFlight, firstFlight, firstFlight];
  company.hadLab = true;
  company.chapter = more.chapter ?? 2;
  company.buildings = (['office', 'hall', 'lab', 'tests', 'control', 'warehouse'] as const).map(
    (kind, plot) => ({ id: 900 + plot, kind, plot, level: 3, works: null }),
  );
  company.buildings.push({ id: 990, kind: 'pad', plot: 99, level: 2, works: null });
  company.hangar = { ...hangarOf(company), orbits: 12, highest: 400, jobs: JOBS };
  return company;
};
const begun = (more: Partial<Company> = {}): Company => must(docked(more), beginMoon());

/** Three of the nine who wrote. */
function chosen(company: Company): Company {
  let now = company;
  const letters = now.astronauts?.choice?.letters.slice(0, 3) ?? [];
  for (const one of letters) now = must(now, invite(one));
  now = must(now, letThemIn);
  now = must(now, stopTalking);
  now = must(now, take(letters));
  return must(now, answerLetters('hand'));
}

const task = { goal: 'low', payload: 1200 } as const;
const large = (): RocketPlan => {
  const found = SAMPLES.map(({ plan }) => readyFor(begun(), plan, task)).find(
    (plan) =>
      plan.stages.length > 1 &&
      !plan.booster &&
      (fitted(ready(), plan, task).back?.places.length ?? 0) > 0,
  );
  if (!found) throw new Error('No drawing can come back.');
  return found;
};
/** Both places are there. */
function ready(): Company {
  const company = begun();
  company.hangar = { ...hangarOf(company), places: { field: company.day, ship: company.day } };
  return company;
}

describe('the way into chapter 3', () => {
  it('stays closed for everybody until it is published', () => {
    expect(OPEN_CHAPTERS).toBe(2);
  });

  it('begins after chapter 2, with nine letters on the table', () => {
    expect(refusal(start(), beginMoon())).toBe('chapter-not-open');
    expect(canBeginMoon(docked())).toBe(true);
    const company = begun();
    expect(company.astronauts?.choice?.letters).toHaveLength(9);
    expect(refusal(company, beginMoon())).toBe('chapter-already-open');
    expect(nextStep(company)).toEqual({ kind: 'astronauts', why: 'letters' });
    expect(areasOf(company)).toContain('astronauts');
    expect(areasOf(docked())).not.toContain('astronauts');
  });

  it('offers none of its jobs before, and has words for all of them after', () => {
    expect(rocketJobs(docked())).not.toContain(COMEBACK_JOB);
    expect(rocketJobs(begun())).toContain(COMEBACK_JOB);
    for (const [key, { chapter }] of Object.entries(ROCKET_JOBS))
      if (chapter === 3) expect(chapterThreeText.jobs[key], key).toBeDefined();
    for (const key of MOON_JOBS) expect(ROCKET_JOBS[key], key).toBeDefined();
  });

  it('finds everything out that the robot needs', () => {
    for (const key of ROCKET_JOBS['moon-robot']?.needs ?? []) expect(MOON_IDEAS).toContain(key);
    expect(rocketJobs(begun())).not.toContain('moon-robot');
    expect(rocketJobs(begun({ technologies: [...KNOWN, ...MOON_IDEAS] }))).toContain('moon-robot');
  });

  it('counts a goal only when it is reached, and never waits for one that is not built', () => {
    const goals = (company: Company) => chaptersOf(company)[2]?.steps ?? [];
    expect(goals(begun()).every(({ done }) => !done)).toBe(true);
    const crew = chosen(begun());
    expect(goals(crew).find(({ key }) => key === 'crew')?.done).toBe(true);
    const moon = chosen(begun());
    moon.hangar = { ...hangarOf(moon), jobs: { ...JOBS, 'moon-robot': 1 } };
    expect(goals(moon).find(({ key }) => key === 'moon-robot')?.done).toBe(true);
  });
});

describe('the astronauts in the agency', () => {
  it('saves for the training centre, builds it and lives through its weeks', () => {
    const poor = chosen(begun());
    poor.money = 5;
    expect(savingsForCentre(poor, 2)).toEqual({ have: 5, needed: CREW.centre.cost + 2 });
    expect(moonStep(poor, 2)).not.toMatchObject({ kind: 'astronauts' });
    const rich = chosen(begun());
    expect(moonStep(rich, 2)).toEqual({ kind: 'astronauts', why: 'centre' });
    const before = rich.money;
    let now = must(rich, buildCentre());
    expect(now.money).toBeCloseTo(before - CREW.centre.cost);
    expect(centreOf(now)?.step).toBe(1);
    now = play(now, now.day + CREW.centre.days);
    expect(centreOf(now)?.step).toBe(0);
    expect(moonStep(now, 2)).toEqual({ kind: 'astronauts', why: 'train' });
  });

  it('knows when somebody waits for an answer', () => {
    const company = chosen(begun());
    expect(asksNow(company)).toBe(false);
    expect(asksNow(start())).toBe(false);
    if (company.astronauts) company.astronauts.tells = company.astronauts.crew[0]?.person ?? null;
    expect(asksNow(company)).toBe(true);
  });
});

describe('a first stage that comes back', () => {
  it('needs legs, then a place', () => {
    expect(canComeBack(docked())).toBe(false);
    expect(refusal(docked(), buyPlace('field'))).toBe('chapter-not-open');
    const company = begun();
    expect(canComeBack(company)).toBe(true);
    expect(wantsComeback(company)).toBe(false);
    let now = must(company, buyPlace('field'));
    expect(refusal(now, buyPlace('field'))).toBe('place-there');
    expect(placesIn(now, 0)).toEqual([]);
    now = play(now, now.day + LANDING_PLACES.field.days);
    expect(placesIn(now, 0)).toEqual(['field']);
    expect(now.notices.some(({ kind }) => kind === 'landing-place')).toBe(true);
  });

  it('costs payload, and nothing at all while nobody asks for it', { timeout: 60_000 }, () => {
    const company = ready();
    const plan = large();
    const back = fitted(company, plan, task);
    const carries = (one: RocketPlan) =>
      glanceAtRocket(company, one, { height: 0, pay: 0, ...task }).carries;
    expect(back.back?.kept).toBeGreaterThan(0);
    expect(carries(back)).toBeLessThan(carries(plan));
    expect(carries(back)).toBeGreaterThanOrEqual(task.payload);
    expect(priceOfRocket(back).total).toBeGreaterThan(priceOfRocket(plan).total);
  });

  it(
    'flies again for much less, with the stage that stands in the hall',
    { timeout: 60_000 },
    () => {
      const company = ready();
      const plan = fitted(company, large(), task);
      const [stage] = plan.stages;
      if (!stage || !company.hangar) throw new Error('No stage.');
      expect(stagesFor(company, plan)).toEqual([]);
      company.hangar.stages = [{ id: 1, stage, flights: 1, since: 1 }];
      const black = stageFor(company, plan, 'check');
      if (!black) throw new Error('No black stage.');
      const fresh = billOf(company, plan, COMEBACK_JOB).total;
      expect(billOf(company, plan, COMEBACK_JOB, 'check').total).toBeLessThan(fresh * 0.6);
      expect(priceAgain(plan, black, 'overhaul')).toBeGreaterThan(priceAgain(plan, black, 'check'));
      const now = must(company, buildRocket('Again', plan, COMEBACK_JOB, 'check'));
      expect(hangarOf(now).rocket?.used?.flights).toBe(1);
      expect(hangarOf(now).stages).toEqual([]);
    },
  );

  it('comes back before the rest of the flight goes on', () => {
    const open = { end: null };
    const report = (more: object) => more as unknown as RocketReport;
    expect(stepOf(report({ back: open, phase: { kind: 'moon', end: null } }))).toBe('comeback');
    expect(stepOf(report({ back: { end: {} }, phase: { kind: 'moon', end: null } }))).toBe('moon');
    expect(stepOf(report({ back: { end: {} } }))).toBe('result');
    expect(stepOf(report({}))).toBe('result');
  });
});

describe('the robot for the Moon', () => {
  it('brings half of its pay before anything is built', () => {
    const company = begun({ technologies: [...KNOWN, ...MOON_IDEAS] });
    const { pay } = taskOf(company, 'moon-robot');
    const { advance, gear } = billOf(company, large(), 'moon-robot');
    expect(advance).toBeCloseTo(pay / 2);
    expect(gear).toBeGreaterThan(advance);
  });
});

describe('groceries', () => {
  it('pay the same every time, and a part of it at the beginning', () => {
    const company = begun();
    company.hangar = { ...hangarOf(company), jobs: { ...JOBS, [COMEBACK_JOB]: 9 } };
    const { pay } = taskOf(company, COMEBACK_JOB);
    expect(pay).toBe(ROCKET_JOBS[COMEBACK_JOB]?.again);
    const { advance, gear } = billOf(company, large(), COMEBACK_JOB);
    expect(gear).toBe(0);
    expect(advance).toBeGreaterThan(3);
  });
});

describe('saves of chapter 3', () => {
  const again = (company: Company) => readSave(writeSave({ company, seen: 0 }))?.company ?? null;

  it('come back as they were at every step', () => {
    const letters = begun();
    const crew = chosen(letters);
    const site = must(must(crew, buildCentre()), buyPlace('ship'));
    for (const company of [docked(), letters, crew, site]) expect(again(company)).toEqual(company);
  });

  it('lose a broken part, and never the game', () => {
    const company = must(chosen(begun()), buyPlace('field'));
    const text = writeSave({ company, seen: 0 });
    const spoil = (change: (raw: Company & Record<string, unknown>) => void) => {
      const raw = JSON.parse(text) as { company: Company & Record<string, unknown> };
      change(raw.company);
      return readSave(JSON.stringify(raw))?.company ?? null;
    };
    for (const broken of [
      spoil((raw) => (raw.astronauts = 'gone' as never)),
      spoil(
        (raw) => ((raw.astronauts as unknown as { crew: unknown }).crew = [{ person: 'nobody' }]),
      ),
      spoil((raw) => ((raw.hangar as unknown as { stages: unknown }).stages = [{ flights: 'x' }])),
      spoil((raw) => ((raw.hangar as unknown as { places: unknown }).places = 7)),
      spoil((raw) => ((raw.hangar as unknown as { moon: unknown }).moon = 'cheese')),
    ]) {
      expect(broken?.name).toBe(company.name);
      expect(broken?.chapter).toBe(3);
      if (broken) expect(() => play(broken, broken.day + 30)).not.toThrow();
    }
  });
});
