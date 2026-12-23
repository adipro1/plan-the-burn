import { describe, expect, it } from 'vitest';
import { FIRST_ORBIT, MISSIONS, findMission } from '../../src/data/missions.ts';
import type { ResearchId } from '../../src/data/research.ts';
import {
  type Results,
  betterResult,
  giveBack,
  hindrance,
  isOpen,
  points,
  suggested,
} from '../../src/game/agency.ts';
import {
  assemble,
  betterDesign,
  canFly,
  costOf,
  missingResearch,
  performance,
} from '../../src/game/craft.ts';
import type { SavedResult } from '../../src/game/save.ts';
import { FULL_MARKS, cheapest, pointsFor, scoreFlight } from '../../src/game/score.ts';
import type { Design } from '../../src/data/parts.ts';

const first = FIRST_ORBIT.design;
const higher = findMission('higher-ground');
const paid = (amount: number): SavedResult => ({
  score: 50,
  points: amount,
  ambitious: false,
  design: first,
  orbit: null,
});

describe('research', () => {
  const save = { results: { 'first-orbit': paid(60), 'higher-ground': paid(90) } as Results };

  it('counts what is earned, spent and left', () => {
    expect(points({ ...save, research: ['s1'] })).toEqual({ earned: 150, spent: 60, left: 90 });
  });

  it('says why something cannot be learned yet', () => {
    expect(hindrance('s1', { ...save, research: [] })).toBeNull();
    expect(hindrance('s1', { ...save, research: ['s1'] })).toBe('known');
    expect(hindrance('s2', { ...save, research: [] })).toBe('order');
    expect(hindrance('s2', { ...save, research: ['s1'] })).toBe('points');
  });

  it('gives back everything that was built on it', () => {
    const known: ResearchId[] = ['s1', 'p1', 's2'];
    expect(giveBack('s1', known)).toEqual(['p1']);
    expect(giveBack('s2', known)).toEqual(['s1', 'p1']);
  });
});

describe('jobs', () => {
  it('open one after the other', () => {
    expect(suggested({})).toBe(FIRST_ORBIT);
    expect(MISSIONS.filter((mission) => isOpen(mission, {}))).toEqual([FIRST_ORBIT]);
    const results = { 'first-orbit': paid(36) };
    expect(suggested(results)).toBe(higher);
    expect(isOpen(findMission('weather-eye'), results)).toBe(true);
    expect(isOpen(findMission('fixed-star'), results)).toBe(false);
  });

  it('pay only for the best flight', () => {
    expect(betterResult(paid(50), paid(40)).points).toBe(50);
    expect(betterResult(paid(50), paid(60)).points).toBe(60);
  });
});

describe('the workshop', () => {
  it('adds up the parts to the reference values of the spec', () => {
    // The first craft with the payload of the second mission.
    const { loadedMass, deltaV } = performance(higher, first, 24);
    expect(loadedMass).toBe(2305);
    expect(deltaV).toBeCloseTo(267, 1);
    expect(assemble(first, higher.payload).dryMass).toBe(2105);
    expect(performance(FIRST_ORBIT, first, 15).problems).toEqual([]);
  });

  it('says what is wrong with a craft, and which swap would help', () => {
    const weak = performance(higher, first, 24);
    expect(weak.problems).toEqual(['too-weak']);
    expect(canFly(weak)).toBe(true);
    const advice = betterDesign(higher, first, 24, []);
    expect(advice).toEqual({ slot: 'tank', part: 'm' });

    const heavy = performance(higher, { ...first, tank: 'l' }, 24);
    expect(heavy.problems).toContain('too-heavy');
    expect(canFly(heavy)).toBe(false);
    expect(canFly(performance(higher, first, costOf(first) - 1))).toBe(false);
  });

  it('knows which research a craft needs', () => {
    expect(missingResearch(first, [])).toBeNull();
    const better: Design = { ...first, frame: 'composite', tank: 'm' };
    expect(missingResearch(better, ['s1'])).toBe('s2');
    expect(missingResearch(better, ['s1', 's2'])).toBeNull();
  });
});

describe('the score', () => {
  const { standard: terms } = higher;
  const design: Design = { ...first, tank: 'm' };
  const perfect = { verdict: 'good', lowest: 800, highest: 800, misses: [] } as const;
  const flight = { design, outcome: perfect, deltaVUsed: higher.need, tries: 1 };

  it('gives full marks for a perfect flight with the cheapest craft', () => {
    expect(costOf(design)).toBe(cheapest(higher, terms.cap));
    expect(scoreFlight(higher, terms, flight)).toEqual({ ...FULL_MARKS, total: 100 });
  });

  it('takes marks off for each weakness on its own', () => {
    const score = (change: Partial<typeof flight> | { outcome: object }) =>
      scoreFlight(higher, terms, { ...flight, ...change } as typeof flight);
    expect(score({ outcome: { ...perfect, lowest: 775 } }).accuracy).toBe(0);
    expect(score({ outcome: { ...perfect, highest: 812.5 } }).accuracy).toBe(20);
    expect(score({ deltaVUsed: higher.need * 1.25 }).propellant).toBe(13);
    expect(score({ tries: 2 }).tries).toBe(10);
    expect(score({ tries: 9 }).tries).toBe(0);
    expect(score({ design: { ...design, guidance: 'advanced' } }).budget).toBeLessThan(20);
  });

  it('pays more than half for the plainest success and more for ambitious terms', () => {
    expect(pointsFor(higher, false, 0)).toBe(54);
    expect(pointsFor(higher, false, 100)).toBe(90);
    expect(pointsFor(higher, true, 100)).toBe(135);
  });
});
