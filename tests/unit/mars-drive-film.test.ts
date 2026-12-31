import { describe, expect, it } from 'vitest';
import { type DriveState, driveOn, planDrive } from '../../src/game/company/mars/drive.ts';
import type { MarsSite } from '../../src/game/company/rocket/mars.ts';
import { bestOf, driveFilm, metresAt, momentAt } from '../../src/render/mars/drive/film.ts';
import { Way } from '../../src/render/mars/drive/way.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { findWords, marsDriveText } from '../../src/text/mars-drive.ts';

/** Many whole drives, each with other orders. */
function drives(): DriveState[] {
  return Array.from({ length: 60 }, (_, seed) => {
    const site = (['river', 'plain', 'dunes'] as MarsSite[])[seed % 3] ?? 'river';
    const plan = planDrive(createRandom(seed * 7919 + 1), {
      site,
      design: {
        name: 'Marta',
        size: seed % 2 ? 'large' : 'small',
        wheels: seed % 4 < 2 ? 'hard' : 'soft',
        power: seed % 5 ? 'sun' : 'nuclear',
        tools: seed % 2 ? ['drill', 'lamp'] : ['air'],
      },
      skill: 0.5,
      health: 0.9,
      orbiter: true,
    });
    const said: string[] = [];
    let state = driveOn(plan, said);
    while (state.next) {
      const { ways } = state.next;
      said.push(ways[(seed + said.length) % ways.length]?.key ?? '');
      state = driveOn(plan, said);
    }
    return state;
  });
}

describe('the film of the drive', () => {
  const all = drives();
  it('lasts about as long as it should, and ends with a picture', () => {
    for (const state of all) {
      const way = new Way(state);
      state.legs.forEach((_, leg) => {
        const film = driveFilm(state, leg, way);
        expect(film.lasts).toBeGreaterThan(10);
        expect(film.lasts).toBeLessThan(21);
        expect(film.beats.at(-1)?.key).toBe('photo');
      });
    }
  });
  it('stays on the way that was calculated, and never shows a place without numbers', () => {
    for (const state of all) {
      const way = new Way(state);
      state.legs.forEach((_, leg) => {
        const film = driveFilm(state, leg, way);
        for (let t = 0; t <= film.lasts; t += 0.25) {
          const { beat, share } = momentAt(film, t);
          const metres = metresAt(beat, share);
          const { x, z, turn } = way.at(metres);
          expect([x, z, turn].every(Number.isFinite)).toBe(true);
          expect(metres).toBeLessThan((way.starts[leg + 1] ?? 0) + 4);
        }
      });
    }
  });
  it('has a line for every picture and every order at the stone', () => {
    for (const { legs } of all)
      for (const leg of legs) {
        expect(findWords(leg, bestOf(leg.found))).toBeTruthy();
        if (leg.ask === 'drill') expect(marsDriveText.work[leg.key]).toBeTruthy();
      }
  });
});
