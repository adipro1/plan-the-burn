import { describe, expect, it } from 'vitest';
import { ROCKET_FAULTS } from '../../src/data/company/rockets.ts';
import type { EngineFiring } from '../../src/game/company/rocket/hangar.ts';
import {
  firingFilm,
  firingMoment,
  skipFiring,
  thrustAt,
} from '../../src/render/land/own/firingPlan.ts';
import { ownFlightText } from '../../src/text/own-flight.ts';

const ends: readonly Pick<EngineFiring, 'end' | 'at'>[] = [
  { end: 'clean', at: 30 },
  ...[2, 2.4, 3, 4.2, 9, 17, 28].flatMap((at) => [
    { end: 'found' as const, at },
    { end: 'exploded' as const, at },
  ]),
];

describe('the film of a firing', () => {
  for (const firing of ends)
    it(`runs without a gap: ${firing.end} at ${String(firing.at)}`, () => {
      const film = firingFilm(firing);
      expect(film.lasts).toBeGreaterThan(7);
      expect(film.lasts).toBeLessThan(18);
      let [start, last, key] = [0, -Infinity, ''];
      for (const beat of film.beats) {
        expect(beat.start).toBeCloseTo(start, 6);
        expect(beat.lasts).toBeGreaterThan(0.5);
        expect(beat.to).toBeGreaterThan(beat.from);
        start += beat.lasts;
      }
      let air = -Infinity;
      for (let s = 0; s <= film.lasts; s += 0.03) {
        const now = firingMoment(film, s);
        // Only the replay goes back in time.
        if (now.beat.key !== 'again' || key === 'again') {
          expect(now.t).toBeGreaterThanOrEqual(last - 1e-9);
          expect(now.air).toBeGreaterThanOrEqual(air - 1e-9);
          // Smoke never runs faster than a watch, except over a cut.
          if (key === now.beat.key && last >= 0) expect(now.air - air).toBeLessThan(0.05);
        }
        [last, air, key] = [now.t, now.air, now.beat.key];
      }
      expect(skipFiring(film, 1)).toBeLessThan(film.lasts);
      expect(skipFiring(film, skipFiring(film, 1))).toBe(film.lasts);
    });

  it('ends as the rules say, at the second that they say', () => {
    for (const { end, at } of ends) {
      const film = firingFilm({ end, at });
      const keys = film.beats.map(({ key }) => key);
      expect(keys.includes('bang')).toBe(end === 'exploded');
      expect(keys.includes('button')).toBe(end === 'found');
      expect(thrustAt(film, at - 0.05, 1, 0)).toBeGreaterThan(0.5);
      expect(thrustAt(film, at + 1, 1, 0)).toBe(0);
      const views = film.beats.filter(({ from, to }) => from <= at && at <= to);
      expect(views.length).toBeGreaterThan(0);
    }
    expect(thrustAt(firingFilm({ end: 'clean', at: 30 }), 10, 1.1, 0)).toBeCloseTo(1.1, 6);
  });

  it('has words for every fault that a firing can find', () => {
    for (const [kind, { test }] of Object.entries(ROCKET_FAULTS))
      if (test === 'firing') expect(ownFlightText.stand.found[kind]).toBeTruthy();
  });
});
