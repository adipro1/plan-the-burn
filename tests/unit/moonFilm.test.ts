import { describe, expect, it } from 'vitest';
import { flyMoon, planMoon } from '../../src/game/company/rocket/moon.ts';
import { MoonLand } from '../../src/render/moon/heights.ts';
import { moonFilm } from '../../src/render/moon/schedule.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { moonCall, moonCaption, moonEndText, moonTitle } from '../../src/text/moon.ts';

/** Flights of the robot with calls by chance, to the end. */
const flights = Array.from({ length: 60 }, (_, i) => {
  const random = createRandom(i + 500);
  const plan = planMoon(createRandom(i + 40), i % 4 === 0 ? 'crew' : 'robot');
  const said: string[] = [];
  for (;;) {
    const { next, end } = flyMoon(plan, said);
    if (end) return { plan, said, end };
    const options = next?.options ?? [];
    said.push(options[Math.floor(random() * options.length)]?.key ?? '');
  }
});

describe('the film of a landing', () => {
  it('has no gaps, and ends as the flight ended', () => {
    for (const { plan, said, end } of flights) {
      const { beats, lasts } = moonFilm(plan, said);
      let at = 0;
      for (const { start, lasts: long, from, to } of beats) {
        expect(start).toBeCloseTo(at, 6);
        expect(to).toBeGreaterThanOrEqual(from);
        at += long;
      }
      expect(at).toBeCloseTo(lasts, 6);
      const last = beats.at(-1)?.key;
      expect(last).toBe(
        end.outcome === 'lost' ? 'gone' : end.story === 'aborted' ? 'round' : 'photo',
      );
      expect(beats.some(({ key }) => key === 'rover')).toBe(
        end.outcome === 'success' && plan.craft === 'robot',
      );
    }
  });
  it('takes one to two minutes', () => {
    for (const { plan, said } of flights) {
      const { lasts } = moonFilm(plan, said);
      expect(lasts).toBeGreaterThan(55);
      expect(lasts).toBeLessThan(125);
    }
  });
  it('shows what was seen before an answer again in the same way', () => {
    for (const { plan, said } of flights.slice(0, 12)) {
      const before = moonFilm(plan, said.slice(0, 1));
      const whole = moonFilm(plan, said);
      const same = before.beats.slice(0, 4);
      expect(whole.beats.slice(0, 4)).toEqual(same);
    }
  });
  it('has words for every call and every end', () => {
    for (const { plan, said, end } of flights) {
      expect(moonTitle(end).split(' ').length).toBeLessThanOrEqual(7);
      expect(moonEndText(end).length).toBeGreaterThan(10);
      expect(moonCaption('still', end)).toBeTypeOf('string');
      said.forEach((_, i) => {
        const { next } = flyMoon(plan, said.slice(0, i));
        if (!next) return;
        const words = moonCall(next);
        for (const { key } of next.options) expect(words.choice(key)[1]).not.toBe('');
      });
    }
  });
});

describe('the ground', () => {
  it('has a height everywhere, also in the middle of the great crater', () => {
    for (const site of ['plain', 'crater', 'tube'] as const) {
      const land = new MoonLand(site, []);
      for (const [x, z] of [
        [0, 0],
        [4180, -1500],
        [118, -86],
        [-90000, 40000],
      ] as const)
        expect(Number.isFinite(land.heightAt(x, z, 1))).toBe(true);
    }
  });
  it('is as steep where it lands as the flight found it', () => {
    const flat = { x: 0, z: 0, slope: 6, towards: 0, long: 3, wide: 1 };
    const land = new MoonLand('plain', [flat]);
    const falls = land.heightAt(-1.5, 0, 0.3) - land.heightAt(1.5, 0, 0.3);
    expect((Math.atan(falls / 3) * 180) / Math.PI).toBeGreaterThan(3.5);
    expect((Math.atan(falls / 3) * 180) / Math.PI).toBeLessThan(8.5);
  });
});
