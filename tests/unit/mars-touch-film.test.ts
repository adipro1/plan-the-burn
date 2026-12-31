import { describe, expect, it } from 'vitest';
import { flyTouch, planTouch } from '../../src/game/company/mars/asteroid.ts';
import { touchAt, touchShots } from '../../src/render/mars/asteroid/schedule.ts';
import { createRandom } from '../../src/sim/rng.ts';

const WAYS = ['pond', 'ridge'].flatMap((a) =>
  ['slow', 'firm'].flatMap((b) => ['short', 'long'].map((c) => [a, b, c])),
);

describe('the film of the visit to an asteroid', () => {
  it('keeps every view that was already shown when the player answers', () => {
    for (let seed = 1; seed < 40; seed++)
      for (const way of WAYS) {
        const plan = planTouch(createRandom(seed), 0.6);
        for (let n = 0; n < 3; n++) {
          const before = touchShots(flyTouch(plan, way.slice(0, n)));
          const after = touchShots(flyTouch(plan, way.slice(0, n + 1)));
          expect(after.slice(0, before.length)).toEqual(before);
          expect(after.length).toBeGreaterThan(before.length);
        }
      }
  });

  it('comes down without a jump, and shows the calculated end', () => {
    for (let seed = 1; seed < 40; seed++)
      for (const way of WAYS) {
        const flight = flyTouch(planTouch(createRandom(seed), 0.6), way);
        const shots = touchShots(flight);
        const down = shots.filter(({ key }) => ['down', 'close', 'touch'].includes(key));
        expect(down.map(({ from }) => Math.round(touchAt(flight, from).h))).toEqual([
          120,
          20,
          way[1] === 'firm' ? 1 : 0,
        ]);
        expect(touchAt(flight, flight.touches).h).toBeCloseTo(0, 6);
        const keys = shots.map(({ key }) => key);
        expect(keys.includes('sinks')).toBe(flight.end?.story === 'sank');
        expect(keys.includes('cup')).toBe(flight.end?.story !== 'sank');
      }
  });
});
