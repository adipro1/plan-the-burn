import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HEADLAND } from '../../src/data/company/buildings.ts';
import { ENGINES, WIDTHS } from '../../src/data/company/rockets.ts';
import { beginRockets, buildRocket } from '../../src/game/company/rocket/agency.ts';
import { engineRoom } from '../../src/game/company/rocket/design.ts';
import type { RocketPlan } from '../../src/game/company/rocket/design.ts';
import { hangarOf } from '../../src/game/company/rocket/hangar.ts';
import type { RocketReport } from '../../src/game/company/rocket/hangar.ts';
import {
  drawingOf,
  lookAtRocket,
  rocketParts,
  tooHeavyForHall,
} from '../../src/game/company/rocket/workshop.ts';
import type { Company } from '../../src/game/company/state.ts';
import { rocketRefusal, rocketText as text } from '../../src/text/rocket.ts';
import { firstFlight, must, start } from './company-c-help.ts';

const JOB = 'weather-balloon';
const begun = (): Company => {
  const company = must(
    start({
      money: 40,
      achieved: ['university-radio', 'earth-photos'],
      technologies: ['earth-camera', 'better-antenna', 'reliable-electronics'],
      reports: [firstFlight],
      hadLab: true,
    }),
    beginRockets(),
  );
  const pad = { id: 950, kind: 'pad', plot: HEADLAND, level: 1, works: null } as const;
  return { ...company, buildings: [...company.buildings, pad] };
};
/** The same agency after its first own flight. */
const flown = (company: Company, name: string): Company => ({
  ...company,
  hangar: {
    ...hangarOf(company),
    rocket: null,
    reports: [{ name, job: null } as RocketReport],
  },
});

/** Every rocket that can be put together at the start of the chapter. */
const every: RocketPlan[] = [true, false].flatMap((fins) =>
  WIDTHS.slim.lengths.flatMap((tank) =>
    Array.from({ length: engineRoom('wren', 'slim') }, (_, i): RocketPlan => ({
      stages: [{ engine: 'wren', count: i + 1, width: 'slim', tank }],
      booster: null,
      fins,
      nose: 'test-nose',
    })),
  ),
);

describe('the button that repairs a rocket', () => {
  it('ends the problem that it names, and leads to a good rocket in a few clicks', () => {
    const company = flown(begun(), 'First');
    for (const job of [null, JOB])
      for (const first of every) {
        let plan = first;
        let clicks = 0;
        for (;;) {
          const { problem, fix, flight } = lookAtRocket(company, plan, job);
          if (problem === null) {
            expect(flight?.delivered).toBe(true);
            if (job) expect(flight?.highest).toBeGreaterThanOrEqual(100);
            break;
          }
          // What the crane cannot lift has to wait for a larger hall.
          if (problem.problem === 'hall-too-small' && !fix) break;
          expect(fix, `${JSON.stringify(plan)} ${problem.problem}`).not.toBeNull();
          if (!fix) break;
          expect(lookAtRocket(company, fix, job).problem?.problem).not.toBe(problem.problem);
          plan = fix;
          expect(++clicks).toBeLessThanOrEqual(4);
        }
      }
  });

  it('warns about fins before money is spent, and one click helps', () => {
    const company = begun();
    const { plan, job } = drawingOf(company, text.names);
    const look = lookAtRocket(company, plan, job);
    expect(look.problem?.problem).toBe('tips-over');
    expect(look.fix).toEqual({ ...plan, fins: true });
    expect(look.fix && lookAtRocket(company, look.fix, job).problem).toBeNull();
  });
});

const rocket = (count: number, tank: number): RocketPlan => ({
  stages: [{ engine: 'wren', count, width: 'slim', tank }],
  booster: null,
  fins: true,
  nose: 'test-nose',
});

describe('the first hall', () => {
  it('is large enough for a rocket that reaches space', () => {
    const { possible, problem, flight } = lookAtRocket(begun(), rocket(2, 1.8), JOB);
    expect([possible, problem]).toEqual([true, null]);
    expect(flight?.highest).toBeGreaterThan(100);
  });

  it('says why it cannot build a heavier one, shows its height, and knows a lighter one', () => {
    const company = begun();
    const look = lookAtRocket(company, rocket(4, 3), JOB);
    expect(look.possible).toBe(false);
    expect(look.blocked?.problem).toBe('hall-too-small');
    expect(look.flight?.highest).toBeGreaterThan(500);
    expect(look.fix).toEqual(rocket(2, 1.8));
    expect(tooHeavyForHall(company, rocket(4, 3))).toBe(true);
    expect(tooHeavyForHall(company, rocket(2, 1.8))).toBe(false);
  });

  it('points at the part that ends the problem, and still builds a bad rocket', () => {
    const { look, possible } = lookAtRocket(begun(), { ...rocket(1, 0.8), fins: false }, null);
    expect([look, possible]).toEqual(['fins', true]);
    expect(lookAtRocket(begun(), rocket(1, 1.8), null).look).toBe('engine');
  });
});

describe('the drawing board', () => {
  it('keeps what lies there, and starts anew with another name after a flight', () => {
    const company = begun();
    const first = drawingOf(company, text.names);
    expect(first.name).toBe(text.names[0]);
    const plan = { ...first.plan, fins: true };
    const built = must(company, buildRocket(first.name, plan, null));
    const next = drawingOf(flown(built, first.name), text.names);
    expect(next).toEqual({ name: text.names[1], plan, job: JOB });
  });

  it('never opens with a part that does not exist', () => {
    const company = begun();
    const { plan } = drawingOf(company, text.names);
    const broken = { ...plan, stages: [{ engine: 'x', count: 1, width: 'slim', tank: 7 }] };
    const hangar = {
      ...hangarOf(company),
      draft: { name: 'Old', plan: broken as RocketPlan, job: 'gone' },
    };
    expect(drawingOf({ ...company, hangar }, text.names)).toEqual({ name: 'Old', plan, job: null });
  });

  it('offers only parts that the agency knows', () => {
    const { engines, noses } = rocketParts(begun(), 'slim');
    expect(engines).toEqual(['wren']);
    expect(noses).toEqual(['test-nose']);
  });
});

describe('the words of the rocket workshop', () => {
  const rules = ['design', 'preview', 'workshop']
    .map((name) => readFileSync(`src/game/company/rocket/${name}.ts`, 'utf8'))
    .join('\n');
  const all = (pattern: RegExp) => [...rules.matchAll(pattern)].map((one) => one[1] ?? '');

  it('has a sentence for every problem', () => {
    const keys = [...all(/problem: '([a-z-]+)'/g), ...all(/add\('([a-z-]+)'/g)];
    keys.push(...all(/^ {2}'?([a-z-]+)'?: '(?:fire|shake|test)-/gm));
    expect(keys.length).toBeGreaterThan(30);
    for (const key of keys) {
      expect(text.problems[key], key).toBeTruthy();
      expect(rocketRefusal(`rocket-${key}`), key).toBe(text.problems[key]);
    }
  });

  it('has an order for every change', () => {
    const quoted = all(/'([a-z]+(?:-[a-z]+)+)'/g);
    const changes = quoted.filter((key) =>
      /^(add|remove|choose|fewer|more|wider-stage|use|longer|shorter|less|larger|other|upgrade|build|fire|shake|test-in)(-|$)/.test(
        key,
      ),
    );
    expect(changes.length).toBeGreaterThan(30);
    for (const key of changes) expect(text.changes[key], key).toBeTruthy();
    for (const { needs } of [...Object.values(ENGINES), ...Object.values(WIDTHS)])
      if (needs) expect(text.changes[`research-${needs}`], needs).toBeTruthy();
  });

  it('has a name for every engine', () => {
    for (const key of Object.keys(ENGINES)) expect(text.engines[key], key).toBeTruthy();
  });
});
