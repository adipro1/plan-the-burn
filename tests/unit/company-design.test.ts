import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../../src/data/company/missions.ts';
import { TWISTS } from '../../src/data/company/twists.ts';
import { ways } from '../../src/game/company/answers.ts';
import { BODIES } from '../../src/data/company/bodies.ts';
import { FAULTS } from '../../src/data/company/faults.ts';
import { PARTS } from '../../src/data/company/parts.ts';
import { TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import {
  check,
  copyDesign,
  needsOf,
  renameDesign,
  saveDesign,
} from '../../src/game/company/design.ts';
import type { Needs, Plan } from '../../src/game/company/design.ts';
import { companyTextC } from '../../src/text/company-c.ts';
import { basics, must, refusal, start } from './company-c-help.ts';

const everything = Object.keys(TECHNOLOGIES);

const plan = (more: Record<string, string> = {}, body = 'small-satellite'): Plan => ({
  body,
  parts: { ...basics, ...more },
});
const photo = plan({ 'instrument-1': 'wide-camera' });
const junk = plan({ 'instrument-1': 'grapple-arm', engine: 'cold-gas-jets', tank: 'large-tank' });

const problems = (
  tried: Plan,
  needs: Needs | null,
  company = start({ technologies: everything }),
) => check(tried, needs, company).problems;

describe('the catalogue', () => {
  it('knows the technology of every part and body, and has a text for each', () => {
    for (const [key, { needs }] of [...Object.entries(PARTS), ...Object.entries(BODIES)])
      if (needs !== null) expect(TECHNOLOGIES[needs]?.chapter, key).toBe(1);
    expect(Object.keys(companyTextC.parts).toSorted()).toEqual(Object.keys(PARTS).toSorted());
    expect(Object.keys(companyTextC.bodies).toSorted()).toEqual(Object.keys(BODIES).toSorted());
    expect(Object.keys(companyTextC.faults).toSorted()).toEqual(Object.keys(FAULTS).toSorted());
  });

  it('offers a choice for every important function', () => {
    for (const wanted of ['radio', 'battery', 'panel', 'camera', 'receiver', 'grapple', 'engine'])
      expect(
        Object.values(PARTS).filter((part) => part.function === wanted).length,
      ).toBeGreaterThan(1);
  });

  it('has no part that is better than its rival in everything', () => {
    for (const [a, one] of Object.entries(PARTS))
      for (const [b, other] of Object.entries(PARTS)) {
        if (a === b || one.function !== other.function) continue;
        const good = (part: typeof one) => [
          -part.mass,
          -part.price,
          -part.faults,
          -part.uses,
          part.makes ?? 0,
          part.stores ?? 0,
          part.isp ?? 0,
          part.propellant ?? 0,
          part.earns ?? 1,
        ];
        const mine = good(one);
        const theirs = good(other);
        expect(
          mine.some((value, at) => value < theirs[at]!),
          `${a} against ${b}`,
        ).toBe(true);
      }
  });

  it('makes complete small satellites of 60 to 250 kg for about 1.3 M', () => {
    const receiver = plan({ 'instrument-1': 'ship-receiver' });
    const all = [plan(), photo, receiver].map((one) =>
      check(one, null, start({ technologies: everything })),
    );
    for (const { mass } of [...all, check(junk, null, start({ technologies: everything }))]) {
      expect(mass).toBeGreaterThanOrEqual(60);
      expect(mass).toBeLessThanOrEqual(250);
    }
    const mean = all.reduce((sum, one) => sum + one.price, 0) / all.length;
    expect(mean).toBeGreaterThan(1.2);
    expect(mean).toBeLessThan(1.45);
  });
});

describe('the check', () => {
  it('accepts the first satellite with nothing researched', () => {
    expect(problems(plan(), needsOf('university-radio'), start())).toEqual([]);
  });

  it('finds a design for every mission of chapter 1', () => {
    // The storm has to be seen clearly: with a better camera, or with a steadier hand.
    expect(problems(photo, needsOf('weather-camera'))).toMatchObject([{ problem: 'more-sharp' }]);
    const steady = { ...photo, parts: { ...photo.parts, guidance: 'star-tracker' } };
    expect(problems(steady, needsOf('weather-camera'))).toEqual([]);
    const ships = plan({ 'instrument-1': 'ship-receiver' });
    expect(problems(ships, needsOf('ship-tracking'))).toMatchObject([
      { problem: 'battery-too-small' },
    ]);
    const night = plan({ 'instrument-1': 'ship-receiver', battery: 'large-battery' });
    expect(problems(night, needsOf('ship-tracking'))).toEqual([]);
    const thruster = { engine: 'small-thruster', tank: 'large-tank' };
    expect(
      problems(plan({ 'instrument-1': 'grapple-arm', ...thruster }), needsOf('space-junk')),
    ).toEqual([]);
    expect(problems(plan(thruster), needsOf('small-message-high'))).toEqual([]);
  });

  it('has two or more really different answers to every job and every wish', () => {
    for (const { key, technologies, legs, type } of MISSIONS) {
      if (type === 'small' || type === 'rescue') continue;
      const company = start({ technologies: [...technologies] });
      for (let leg = 0; leg < (legs?.length ?? 1); leg++)
        expect(ways(company, needsOf(key, [], leg), 2), `${key} ${leg}`).toBe(2);
    }
    for (const [job, wishes] of Object.entries(TWISTS))
      for (const wish of Object.keys(wishes)) {
        const company = start({ technologies: everything });
        const needs = needsOf(`small-${job}-middle`, [`${job}-${wish}`]);
        expect(ways(company, needs, 2), `${job} ${wish}`).toBe(2);
      }
  });

  it('follows the rocket equation', () => {
    const tested = plan({ engine: 'small-thruster', tank: 'large-tank', guidance: 'star-tracker' });
    const { mass, deltaV } = check(tested, null, start({ technologies: everything }));
    const ideal = 225 * 9.80665 * Math.log(mass / (mass - 40));
    expect(deltaV).toBeLessThan(ideal);
    expect(deltaV).toBeGreaterThan(ideal * 0.97);
    const { deltaV: without } = check(
      { ...tested, parts: { ...tested.parts, tank: 'small-tank' } },
      null,
      start(),
    );
    expect(without).toBeLessThan(deltaV);
    expect(check(plan(), null, start()).deltaV).toBe(0);
  });

  it('counts darkness: panels work about 60 percent of a low orbit', () => {
    const { makes } = check(plan(), null, start()).power;
    expect(makes / 62).toBeGreaterThan(0.58);
    expect(makes / 62).toBeLessThan(0.66);
  });

  it('has to fit what the client brings along', () => {
    // The experiment is hungry, so the small battery does not last through the night.
    const experiment = needsOf('small-experiment-low');
    expect(problems(plan(), experiment)).toEqual([
      { problem: 'battery-too-small', change: 'use-large-battery' },
    ]);
    expect(problems(plan({ battery: 'large-battery' }), experiment)).toEqual([]);
    // The heavy load leaves no weight for a better battery.
    const load = needsOf('small-load-low');
    expect(problems(plan(), load)).toEqual([]);
    expect(
      problems(plan({ battery: 'large-battery', antenna: 'strong-antenna' }), load)[0],
    ).toMatchObject({
      problem: 'too-heavy',
    });
  });

  it('names each problem with one change', () => {
    const { antenna, battery } = basics;
    const dark = { body: 'small-satellite', parts: { antenna, battery } };
    expect(problems(dark, null)).toEqual([{ problem: 'no-panel', change: 'add-panel' }]);
    expect(problems(plan(), needsOf('earth-photos'))[0]).toEqual({
      problem: 'no-camera',
      change: 'add-camera',
    });
    expect(problems(plan({ engine: 'cold-gas-jets' }), null)).toEqual([
      { problem: 'no-tank', change: 'add-tank' },
    ]);
    expect(problems(photo, null, start())).toContainEqual({
      problem: 'not-researched',
      change: 'use-known-parts',
    });
  });

  it('suggests a change that really helps and that the player knows', () => {
    const short = plan({
      'instrument-1': 'grapple-arm',
      engine: 'cold-gas-jets',
      tank: 'small-tank',
    });
    const range = { problem: 'not-enough-fuel-range' };
    const needs = needsOf('space-junk');
    expect(problems(short, needs)).toEqual([{ ...range, change: 'use-small-thruster' }]);
    const better = { ...short, parts: { ...short.parts, engine: 'small-thruster' } };
    expect(problems(better, needs)).toEqual([]);
    expect(problems(short, needs, start())).toContainEqual({
      ...range,
      change: 'save-weight-or-research-engine',
    });
  });

  it('sees when the power or the battery is too small', () => {
    const hungry = plan({
      antenna: 'strong-antenna',
      'instrument-1': 'earth-camera',
      'instrument-2': 'earth-camera',
    });
    expect(problems(hungry, null)).toEqual([
      { problem: 'not-enough-power', change: 'use-long-panels' },
      { problem: 'battery-too-small', change: 'use-large-battery' },
    ]);
  });

  it('has words for every problem and change', () => {
    const functions = [
      'radio',
      'battery',
      'panel',
      'camera',
      'receiver',
      'grapple',
      'engine',
      'tank',
    ];
    for (const key of functions) {
      expect(companyTextC.problems).toHaveProperty(`no-${key}`);
      expect(companyTextC.changes).toHaveProperty(`add-${key}`);
    }
  });
});

const save = (name: string, body: string, parts: Record<string, string>) =>
  refusal(start(), saveDesign(name, body, parts));

describe('saving designs', () => {
  it('keeps the plan and trims the name', () => {
    const saved = must(start(), saveDesign('  Echo ', 'small-satellite', basics));
    expect(saved.designs).toMatchObject([{ name: 'Echo', body: 'small-satellite', flown: 0 }]);
  });

  it('refuses what does not fit', () => {
    expect(save(' ', 'small-satellite', basics)).toBe('name-missing');
    expect(save('x'.repeat(41), 'small-satellite', basics)).toBe('name-too-long');
    expect(save('A', 'teapot', basics)).toBe('unknown-body');
    expect(save('A', 'small-satellite', { roof: 'rod-antenna' })).toBe('unknown-spot');
    expect(save('A', 'small-satellite', { antenna: 'small-tank' })).toBe('part-does-not-fit');
    expect(save('A', 'small-satellite', { antenna: 'spoon' })).toBe('unknown-part');
  });

  it('copies and renames, and a copy is as proven as the original', () => {
    let company = must(start(), saveDesign('Echo', 'small-satellite', basics));
    const { id } = company.designs[0]!;
    company.designs[0]!.flown = 2;
    company = must(company, copyDesign(id, 'Echo two'));
    expect(company.designs[1]).toMatchObject({ name: 'Echo two', parts: basics, flown: 2 });
    company = must(company, renameDesign(company.designs[1]!.id, 'Second'));
    expect(company.designs.map((one) => one.name)).toEqual(['Echo', 'Second']);
    // One other part makes it a new design.
    company = must(
      company,
      saveDesign('C', 'small-satellite', { ...basics, battery: 'large-battery' }),
    );
    expect(company.designs[2]?.flown).toBe(0);
    expect(refusal(company, copyDesign(12345, 'X'))).toBe('unknown-design');
  });
});
