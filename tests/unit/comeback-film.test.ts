import { describe, expect, it } from 'vitest';
import {
  COMING_BACK,
  type ComebackChoice,
  type ComebackPlan,
  NO_TRIES,
  comebackChoices,
  endComeback,
  planComeback,
  priceOfFirst,
  rocketThatReturns,
} from '../../src/game/company/rocket/comeback.ts';
import {
  type ComebackFilm,
  beatAt,
  comebackFilm,
} from '../../src/render/land/own/comeback/schedule.ts';
import { PERFECT } from '../../src/sim/boosterReturn.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { comebackText } from '../../src/text/comeback.ts';

const rocket = rocketThatReturns(COMING_BACK, 2200, 'low', 'field');
if (!rocket) throw new Error('This rocket was made for coming back.');
const base = {
  stage: rocket.stage,
  start: rocket.start,
  places: ['field', 'ship'] as const,
  worth: priceOfFirst(COMING_BACK),
};
const good: ComebackPlan = {
  ...planComeback(createRandom(1), base),
  wind: { field: 2, ship: 3 },
  sea: 'calm',
  sign: 'green',
  fault: null,
  luck: PERFECT,
  slope: 0,
};
const keys = (film: ComebackFilm) => film.beats.map(({ key }) => key);

describe('the film of the way back', () => {
  it('waits for both calls, and goes on where it stopped', () => {
    const first = comebackFilm(good, {});
    expect(keys(first)).toEqual(['parted']);
    expect(comebackChoices(good)?.ask).toBe('place');
    const second = comebackFilm(good, { place: 'field' });
    expect(keys(second)).toEqual(['parted', 'back', 'high', 'entry', 'fire', 'clouds']);
    expect(second.asks).toBeLessThan(second.lasts);
    const all = comebackFilm(good, { place: 'field', end: 'land' });
    expect(keys(all).slice(0, 6)).toEqual(keys(second));
    expect(keys(all).slice(6)).toEqual(['light', 'land', 'joy', 'home']);
    expect(all.asks).toBe(Infinity);
  });

  it('shows the last seconds as fast as they are', () => {
    const film = comebackFilm(good, { place: 'ship', end: 'land' });
    const land = film.beats.find(({ key }) => key === 'land');
    expect(land && (land.to - land.from) / land.lasts).toBeCloseTo(1, 5);
    expect(beatAt(film, film.lands).t).toBeCloseTo(film.flight.time, 5);
  });

  it('lasts 40 to 57 seconds whatever happens, never jumps back, and always has words', () => {
    const random = createRandom(3);
    for (let i = 0; i < 24; i++) {
      const plan = planComeback(random, base, { ...NO_TRIES, tries: i % 6 });
      const choice: ComebackChoice = {
        place: i % 2 ? 'ship' : 'field',
        end: i % 8 === 7 ? 'aside' : 'land',
      };
      const film = comebackFilm(plan, choice);
      expect(film.lasts).toBeGreaterThan(40);
      expect(film.lasts).toBeLessThan(57);
      let last = -Infinity;
      for (const { key, from, to } of film.beats) {
        expect(to).toBeGreaterThan(from);
        if (key !== 'again') expect(from).toBeGreaterThanOrEqual(last - 1.6);
        if (key !== 'again') last = to;
      }
      const { story, cause, outcome } = endComeback(plan, choice);
      expect(comebackText.story[story][0]).not.toBe('');
      expect(keys(film).at(-1)).toBe(outcome === 'lost' ? 'after' : 'home');
      if (outcome === 'lost') expect(cause && comebackText.causes[cause]).toBeTruthy();
    }
  });
});
