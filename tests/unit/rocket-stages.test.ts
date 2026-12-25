import { describe, expect, it } from 'vitest';
import {
  ENGINES,
  NOSES,
  ROCKET_GOALS,
  ROCKET_JOBS,
  WIDTHS,
} from '../../src/data/company/rockets.ts';
import type { RocketTask } from '../../src/game/company/rocket/agency.ts';
import { bodyOf, engineRoom, goalOf } from '../../src/game/company/rocket/design.ts';
import type { RocketPlan } from '../../src/game/company/rocket/design.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { previewRocket } from '../../src/game/company/rocket/preview.ts';
import {
  tidy,
  widthFits,
  withEngine,
  withStageBelow,
  withStageOnTop,
  withWidth,
  withoutStage,
} from '../../src/game/company/rocket/shaping.ts';
import {
  additions,
  drawingsFor,
  glanceAtRocket,
  repairRocket,
  tooHeavy,
} from '../../src/game/company/rocket/workshop.ts';
import type { Company } from '../../src/game/company/state.ts';
import { rocketText as text } from '../../src/text/rocket.ts';
import { flyRocket } from '../../src/sim/rocketAscent.ts';
import { orbitLine } from '../../src/ui/rocket/orbitLine.ts';
import { HEADLAND } from '../../src/data/company/buildings.ts';
import { start } from './company-c-help.ts';

const ALL = ['rocket-engine', 'rocket-stages', 'precise-burns', 'radiators', 'small-thrusters'];
const agency = (technologies: string[], hall: 1 | 2 | 3, pad: 1 | 2 | 3): Company => {
  const company = start({ money: 60, technologies });
  return {
    ...company,
    buildings: [
      ...company.buildings.filter(({ kind }) => kind !== 'hall'),
      { id: 950, kind: 'hall', plot: 3, level: hall, works: null },
      { id: 951, kind: 'pad', plot: HEADLAND, level: pad, works: null },
    ],
  };
};
const full = agency(ALL, 3, 2);
// The two flights with people to the Moon need the largest pad and what their client asks for.
const fullest = agency([...ALL, 'landing-engine'], 3, 3);
const knows = (technology: string) => ALL.includes(technology);
const task = (goal: RocketTask['goal'], payload: number): RocketTask => ({
  goal,
  payload,
  height: 0,
  pay: 0,
});
function run<T>(steps: Generator<undefined, T>): T {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

const small: RocketPlan = {
  stages: [
    { engine: 'swift', count: 9, width: 'slim', tank: 8 },
    { engine: 'swift-long', count: 1, width: 'slim', tank: 1.8 },
  ],
  booster: null,
  fins: false,
  nose: 'small-fairing',
};
const large: RocketPlan = {
  stages: [
    { engine: 'gannet', count: 2, width: 'wide', tank: 15 },
    { engine: 'petrel', count: 1, width: 'medium', tank: 4 },
  ],
  booster: null,
  fins: false,
  nose: 'large-fairing',
};

describe('changing a rocket with stages', () => {
  it('keeps every rocket buildable after each kind of change', () => {
    for (const plan of [small, large])
      plan.stages.forEach((_, at) => {
        for (const width of Object.keys(WIDTHS) as (keyof typeof WIDTHS)[]) {
          if (!widthFits(plan, at, width)) continue;
          const next = tidy(withWidth(plan, width, at), 'low', 160, knows);
          const one = next.stages[at];
          if (!one) throw new Error('The stage is gone.');
          expect(WIDTHS[width].lengths).toContain(one.tank);
          expect(one.count).toBeLessThanOrEqual(Math.max(1, engineRoom(one.engine, width)));
          expect(NOSES[next.nose]?.fits).toContain(next.stages.at(-1)?.width);
        }
      });
  });

  it('takes as many of another engine as give about the same strength', () => {
    const next = withEngine(small, 'wren');
    expect(next.stages[0]?.count).toBe(engineRoom('wren', 'slim'));
    expect(withEngine(next, 'swift').stages[0]?.count).toBeLessThanOrEqual(9);
  });

  it('puts a stage on top or below, and takes it off again', () => {
    for (const plan of [small, large]) {
      const load = plan === large ? 3000 : 160;
      const top = withStageOnTop(plan, 'low', load, knows);
      if (!top) throw new Error('No stage fits on top.');
      expect(top.stages.slice(0, -1)).toEqual(plan.stages);
      expect(NOSES[top.nose]?.holds).toBeGreaterThanOrEqual(load);
      expect(withoutStage(top, 2, 'low', load, knows).stages).toEqual(plan.stages);
      const below = withStageBelow(plan, 'low', load, knows, { empty: 1e6, full: 1e7 });
      expect(below?.stages.slice(1)).toEqual(plan.stages);
      expect(ENGINES[below?.stages[0]?.engine ?? '']?.made).toBe('ground');
      expect(withStageOnTop(top, 'low', load, knows)).toBeNull();
    }
  });

  it('never offers a stage before the lab knows how two of them hold together', () => {
    const early = agency(['rocket-engine'], 2, 1);
    const plan = { ...small, stages: small.stages.slice(0, 1) };
    const keys = additions(early, plan, task('low', 60)).map(({ key }) => key);
    expect(keys).not.toContain('top');
    expect(keys).not.toContain('below');
  });

  it('says whether the crane or the pad is too weak', () => {
    expect(tooHeavy(full, large, 3000)).toBeNull();
    expect(tooHeavy(agency(ALL, 2, 1), large, 3000)).not.toBeNull();
  });
});

describe('the drawings to begin with', () => {
  it('offers up to four for every job, and each of them flies it', { timeout: 60_000 }, () => {
    const jobs = Object.values(ROCKET_JOBS).filter(
      ({ goal }) => ROCKET_GOALS[goal].kind === 'orbit',
    );
    expect(jobs.length).toBeGreaterThan(5);
    for (const { goal, payload } of jobs) {
      const place = payload > 5000 ? fullest : full;
      const drawings = run(drawingsFor(place, task(goal, payload)));
      expect(drawings.length).toBeGreaterThan(0);
      expect(drawings.length).toBeLessThanOrEqual(4);
      for (const { plan, carries } of drawings) {
        expect(carries).toBeGreaterThanOrEqual(payload);
        expect(glanceAtRocket(place, plan, task(goal, payload)).problem).toBeNull();
      }
    }
  });
});

describe('the button that repairs a rocket for orbit', () => {
  it('saves a drawing after one bad change in a few clicks', { timeout: 60_000 }, () => {
    const job = task('low', 180);
    const [first] = run(drawingsFor(full, job));
    if (!first) throw new Error('There is no drawing.');
    const { plan } = first;
    const broken = plan.stages.flatMap(({ width, count }, at) => {
      const change = (more: object) =>
        tidy(
          { ...plan, stages: plan.stages.map((one, i) => (i === at ? { ...one, ...more } : one)) },
          'low',
          180,
          knows,
        );
      const { lengths } = WIDTHS[width];
      return [
        change({ tank: lengths[0] }),
        change({ tank: lengths.at(-1) }),
        ...(count > 1 ? [change({ count: 1 })] : []),
      ];
    });
    for (let one of broken) {
      let clicks = 0;
      for (; ; clicks++) {
        const glance = glanceAtRocket(full, one, job);
        if (!glance.problem) break;
        const { fix } = run(repairRocket(full, one, job, glance));
        if (!fix || clicks > 4) throw new Error(`Stuck: ${JSON.stringify(one.stages)}`);
        one = fix;
      }
      expect(clicks).toBeLessThanOrEqual(4);
    }
  });
});

describe('the picture of the climb', () => {
  it('closes the orbit only for a rocket that stays up', () => {
    const job = task('low', 160);
    const fly = (plan: RocketPlan) => {
      const { lean } = previewRocket(plan, job.payload, job.goal);
      return flyRocket(bodyOf(plan, job.payload), goalOf(job.goal), lean, { record: true });
    };
    const good = fly(small);
    expect(good.delivered).toBe(true);
    expect(orbitLine(good, ROCKET_GOALS.low).round).not.toBeNull();
    const [bottom, top] = small.stages;
    if (!bottom || !top) throw new Error('A stage is missing.');
    const short = { ...small, stages: [{ ...bottom, tank: 3 }, top] };
    const bad = fly(short);
    expect(bad.delivered).toBe(false);
    const line = orbitLine(bad, ROCKET_GOALS.low);
    expect(line.round).toBeNull();
    // It ends where it falls back into the air, far below the orbit that it wanted.
    const { earth, end } = line;
    expect(Math.hypot(end[0] - earth.x, end[1] - earth.y)).toBeLessThan(earth.r + 10);
  });
});

describe('the words of the workshop', () => {
  it('has some for every job, engine, nose and drawing', () => {
    for (const key of Object.keys(ROCKET_JOBS)) expect(text.jobs[key], key).toBeDefined();
    for (const key of Object.keys(ENGINES)) expect(text.engines[key], key).toBeDefined();
    for (const key of Object.keys(NOSES)) expect(text.noses[key], key).toBeDefined();
    for (const { key, plan } of SAMPLES)
      if (plan.stages.length > 1) expect(text.drawings.names[key], key).toBeDefined();
  });
});
