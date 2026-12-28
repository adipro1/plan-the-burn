import { CatmullRomCurve3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { WAYS } from '../../src/data/land.ts';
import { DEPARTURES, TIMETABLE, tripOf } from '../../src/render/land/Movers.ts';

const NAMES = ['delivery', 'road', 'back'] as const;
const vehicles = NAMES.map((name) => {
  const curve = new CatmullRomCurve3(
    WAYS[name].map(([x, z]) => new Vector3(x, 0, z)),
    false,
    'centripetal',
  );
  const departure = DEPARTURES[name];
  const trip = tripOf(curve, 'stop' in departure ? departure.stop : undefined);
  return { curve, trip, start: departure.start, length: curve.getLength() };
});

describe('the traffic on the land', () => {
  it('lets everybody arrive before the next round begins', () => {
    for (const { trip } of vehicles) expect(trip.length / 2).toBeLessThan(TIMETABLE);
  });

  it('never bunches up: whoever drives the same way keeps far apart', () => {
    let closest = Infinity;
    for (let time = 0; time < TIMETABLE; time++) {
      const there = vehicles.flatMap(({ curve, trip, start, length }) => {
        const gone = trip[((((time - start) % TIMETABLE) + TIMETABLE) % TIMETABLE) * 2];
        if (gone === undefined) return [];
        const share = Math.min(1, gone / length);
        return [{ at: curve.getPointAt(share), way: curve.getTangentAt(share) }];
      });
      for (const [i, one] of there.entries())
        for (const other of there.slice(i + 1))
          if (one.way.dot(other.way) > 0.5)
            closest = Math.min(closest, one.at.distanceTo(other.at));
    }
    expect(closest).toBeGreaterThan(25);
  });
});
