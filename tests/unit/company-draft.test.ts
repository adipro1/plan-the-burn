import { describe, expect, it } from 'vitest';
import { idea } from '../../src/game/company/answers.ts';
import { BODIES } from '../../src/data/company/bodies.ts';
import { MISSIONS } from '../../src/data/company/missions.ts';
import { PARTS } from '../../src/data/company/parts.ts';
import { check, helpers, needsOf, saveDesign } from '../../src/game/company/design.ts';
import type { Plan } from '../../src/game/company/design.ts';
import {
  builtBefore,
  choicesFor,
  draftOf,
  isKnown,
  keepDraft,
  withPart,
  withSupplier,
} from '../../src/game/company/draft.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company, Craft } from '../../src/game/company/state.ts';
import { FAULTS } from '../../src/data/company/faults.ts';
import { companyTextC } from '../../src/text/company-c.ts';
import { workshopText } from '../../src/text/workshop.ts';
import { basics, must, signed, start } from './company-c-help.ts';

const job = signed(500, 'university-radio');
const craft = (id: number, design: number, contract: number, stage: Craft['stage']): Craft => ({
  id,
  design,
  contract,
  stage,
  until: null,
  risks: [],
  faults: [],
  tests: [],
  insured: false,
  cost: 1,
});

describe('what stands in the workshop', () => {
  it('is an empty body for something new', () => {
    const company = start({ contracts: [job] });
    expect(draftOf(company, job)).toEqual({ body: 'small-satellite', parts: {}, suppliers: {} });
    expect(isKnown(company, job, draftOf(company, job))).toBe(false);
  });

  it('is the known satellite when the job needs another one, also after a loss', () => {
    let company = start({ contracts: [job, { ...job, id: 400, stage: 'failed' }] });
    company = must(company, saveDesign('Echo', 'small-satellite', basics));
    // Built but never flown, and for no such job: nothing to go by yet.
    expect(builtBefore(company, job)).toBeNull();
    company.crafts = [craft(7, company.designs[0]!.id, 400, 'gone')];
    expect(draftOf(company, job).parts).toEqual(basics);
    expect(isKnown(company, job, draftOf(company, job))).toBe(true);
    const other = withPart(draftOf(company, job), 'battery', 'large-battery');
    expect(isKnown(company, job, other)).toBe(false);
  });

  it('is never a known satellite that cannot do this job', () => {
    let company = start({ contracts: [job, signed(501, 'weather-camera')] });
    company = must(company, saveDesign('Echo', 'small-satellite', basics));
    company.designs[0]!.flown = 2;
    expect(builtBefore(company, company.contracts[0]!)?.name).toBe('Echo');
    expect(builtBefore(company, company.contracts[1]!)).toBeNull();
  });

  it('is still there after closing the page', () => {
    const company = start({ contracts: [job] });
    const draft = withSupplier(
      withPart(draftOf(company, job), 'antenna', 'rod-antenna'),
      'antenna',
      'premium',
    );
    const kept = must(company, keepDraft(500, draft));
    const again = readSave(writeSave({ company: kept, seen: 0 }))!.company;
    expect(draftOf(again, job)).toEqual(draft);
    expect(must(again, keepDraft(500, null)).drafts).toEqual({});
  });

  it('forgets parts that no longer exist, and old saves have no draft at all', () => {
    const strange = {
      '500': { body: 'small-satellite', parts: { antenna: 'spoon', battery: 'rod-antenna' } },
    } as unknown as NonNullable<Company['drafts']>;
    const company = start({ contracts: [job], drafts: strange });
    expect(draftOf(company, job).parts).toEqual({});
  });

  it('gives a new part the usual supplier', () => {
    const draft = withSupplier(
      withPart(draftOf(start(), job), 'battery', 'small-battery'),
      'battery',
      'budget',
    );
    expect(withPart(draft, 'battery', 'large-battery').suppliers).toEqual({});
  });
});

const keys = (company: Company, mission: string) =>
  choicesFor(company, mission, draftOf(company, job)).map(({ key }) => key);

describe('the tray', () => {
  it('has only what the job needs and what the team knows', () => {
    expect(keys(start(), 'university-radio')).toEqual([
      'rod-antenna',
      'spring-antenna',
      'small-battery',
      'large-battery',
      'pouch-battery',
      'fixed-panels',
      'long-panels',
      'twin-computer',
      'electric-heater',
    ]);
    const wise = start({ technologies: ['earth-camera', 'light-frame', 'insulating-foil'] });
    expect(keys(wise, 'weather-camera')).toEqual(
      expect.arrayContaining(['wide-camera', 'insulating-foil', 'small-satellite-light']),
    );
    expect(keys(wise, 'weather-camera')).not.toContain('cold-gas-jets');
  });
});

/** Every satellite that the tray lets a player build for a mission. */
function* plans(company: Company, mission: string): Generator<Plan> {
  const choices = choicesFor(company, mission, draftOf(company, job));
  const spots = [...new Set(choices.map(({ spot }) => spot))].filter((spot) => spot !== 'body');
  const bodies = Object.keys(BODIES);
  const fill = function* (parts: Record<string, string>, at: number): Generator<Plan> {
    const spot = spots[at];
    if (spot === undefined) {
      for (const body of bodies) yield { body, parts };
      return;
    }
    for (const one of choices.filter((choice) => choice.spot === spot))
      yield* fill({ ...parts, [spot]: one.key }, at + 1);
    if (!choices.some((choice) => choice.spot === spot && choice.needed))
      yield* fill(parts, at + 1);
  };
  yield* fill({}, 0);
}

const KNOWLEDGE = [
  [],
  ['earth-camera', 'better-antenna'],
  ['earth-camera', 'better-antenna', 'folding-solar-panels', 'reliable-electronics'],
  ['small-thrusters', 'star-tracker', 'better-antenna', 'earth-camera'],
  ['small-thrusters', 'star-tracker', 'better-antenna', 'earth-camera', 'light-frame'],
];

describe('advice', () => {
  it('has a sentence for every problem and every change, and points at a card in the tray', () => {
    const said = new Set<string>();
    for (const technologies of KNOWLEDGE) {
      const company = start({ technologies });
      for (const { key } of MISSIONS) {
        const tray = choicesFor(company, key, draftOf(company, job)).map((one) => one.key);
        for (const plan of plans(company, key))
          for (const { problem, change } of check(plan, needsOf(key), company).problems) {
            const words = `${problem}: ${change}`;
            if (said.has(words)) continue;
            said.add(words);
            expect(companyTextC.problems, words).toHaveProperty(problem);
            expect(companyTextC.changes, words).toHaveProperty(change);
            if (change.startsWith('use-') && change !== 'use-known-parts')
              expect(tray, `${words} for ${key}`).toEqual(expect.arrayContaining(helpers(change)));
          }
      }
    }
    expect(said.size).toBeGreaterThan(6);
  }, 60_000);

  it('always has an idea that works, from an empty stand and from the last satellite', () => {
    for (const technologies of KNOWLEDGE) {
      const company = start({ technologies });
      for (const { key, technologies: asked, legs } of MISSIONS) {
        if (!asked.every((one) => technologies.includes(one))) continue;
        for (let leg = 0; leg < (legs?.length ?? 1); leg++) {
          const needs = needsOf(key, [], leg);
          for (const parts of [{}, basics]) {
            const draft = { body: 'small-satellite', parts, suppliers: {} };
            const found = idea(company, needs, draft);
            expect(found, `${key} with ${technologies.join()}`).not.toBeNull();
            // The parts that Toni names are parts that the player can take from the tray.
            const tray = choicesFor(company, needs, draft).map((one) => one.key);
            expect([...tray, ...Object.keys(BODIES)]).toEqual(
              expect.arrayContaining([...found!.parts]),
            );
          }
        }
      }
    }
  });

  it('names a way out when folding panels are not known yet', () => {
    const company = start({ technologies: ['earth-camera', 'better-antenna'] });
    const plan = {
      body: 'small-satellite',
      parts: { ...basics, antenna: 'strong-antenna', 'instrument-1': 'earth-camera' },
    };
    const [first] = check(plan, needsOf('weather-camera'), company).problems;
    expect(first).toEqual({ problem: 'not-enough-power', change: 'use-long-panels' });
    expect(helpers(first!.change)).toEqual(['long-panels']);
  });

  it('leads step by step to a satellite that works', () => {
    const company = start({ technologies: KNOWLEDGE[1]! });
    let plan: Plan = {
      body: 'small-satellite',
      parts: { ...basics, battery: 'large-battery', antenna: 'strong-antenna' },
    };
    const load = needsOf('small-load-low');
    for (let i = 0; i < 4; i++) {
      const [problem] = check(plan, load, company).problems;
      if (!problem) break;
      const [key] = helpers(problem.change);
      const spot = Object.entries(BODIES[plan.body]!.spots).find(([, { accepts }]) =>
        accepts.includes(PARTS[key!]!.function),
      )![0];
      plan = { ...plan, parts: { ...plan.parts, [spot]: key! } };
    }
    expect(check(plan, load, company).problems).toEqual([]);
  });
});

it('has words on the test bench for every fault', () => {
  expect(Object.keys(workshopText.found).toSorted()).toEqual(Object.keys(FAULTS).toSorted());
});
