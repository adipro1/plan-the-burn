import { describe, expect, it } from 'vitest';
import {
  type Motion,
  STILL,
  Track,
  chanceToHold,
  dipAt,
  drift,
  energyOf,
  fuelFor,
  isGlare,
  isNight,
  lengthOf,
  liftCost,
  liftedBy,
  offsetFrom,
  orbitRate,
  otherEnd,
  speedFrom,
  speedToReach,
  strain,
  sunAhead,
} from '../../src/sim/meeting.ts';

const n = orbitRate(550);
const PERIOD = (2 * Math.PI) / n;
const at = (place: Partial<Motion['place']>, speed: Partial<Motion['speed']> = {}): Motion => ({
  place: { ...STILL, ...place },
  speed: { ...STILL, ...speed },
});

/** The same motion, worked out in small steps from the forces alone (Runge and Kutta). */
function inSteps(start: Motion, seconds: number, steps = 3000): Motion {
  type State = readonly number[];
  const forces = ([x = 0, , z = 0, u = 0, v = 0, w = 0]: State): State => [
    ...[u, v, w],
    3 * n * n * x + 2 * n * v,
    -2 * n * u,
    -n * n * z,
  ];
  const moved = (state: State, by: State, dt: number) =>
    state.map((value, i) => value + (by[i] ?? 0) * dt);
  const { place, speed } = start;
  let now: State = [place.x, place.y, place.z, speed.x, speed.y, speed.z];
  const dt = seconds / steps;
  for (let i = 0; i < steps; i++) {
    const a = forces(now);
    const b = forces(moved(now, a, dt / 2));
    const c = forces(moved(now, b, dt / 2));
    const d = forces(moved(now, c, dt));
    now = now.map(
      (value, k) =>
        value + (dt / 6) * ((a[k] ?? 0) + 2 * (b[k] ?? 0) + 2 * (c[k] ?? 0) + (d[k] ?? 0)),
    );
  }
  const [x = 0, y = 0, z = 0, u = 0, v = 0, w = 0] = now;
  return { place: { x, y, z }, speed: { x: u, y: v, z: w } };
}

describe('drifting beside another craft', () => {
  it('goes once around in the time of a low orbit', () => {
    expect(PERIOD / 60).toBeGreaterThan(95);
    expect(PERIOD / 60).toBeLessThan(96);
  });

  it('stays where it is in front and behind', () => {
    const { place, speed } = drift(at({ y: -240 }), n, 4000);
    expect(place.x).toBeCloseTo(0, 12);
    expect(place.y).toBe(-240);
    expect(lengthOf(speed)).toBe(0);
  });

  it('gets ahead below and falls behind above', () => {
    expect(drift(at({ x: -20 }), n, 600).place.y).toBeGreaterThan(5);
    expect(drift(at({ x: 20 }), n, 600).place.y).toBeLessThan(-5);
  });

  it('is behind by 12 pi times its height after one orbit, as the theory says', () => {
    const after = drift(at({ x: 10 }), n, PERIOD);
    expect(after.place.y).toBeCloseTo(-12 * Math.PI * 10, 6);
    expect(after.place.x).toBeCloseTo(10, 6);
  });

  it('comes back to its place after one orbit if it was pushed up or to the side', () => {
    const { place } = drift(at({ y: -50 }, { x: 0.1, z: 0.2 }), n, PERIOD);
    expect(place.x).toBeCloseTo(0, 6);
    expect(place.y).toBeCloseTo(-50, 6);
    expect(place.z).toBeCloseTo(0, 6);
  });

  it('agrees with the forces, worked out step by step', () => {
    const start = at({ x: 12, y: -80, z: 6 }, { x: 0.05, y: 0.12, z: -0.03 });
    const exact = drift(start, n, 1500);
    const slow = inSteps(start, 1500);
    for (const axis of ['x', 'y', 'z'] as const) {
      expect(exact.place[axis]).toBeCloseTo(slow.place[axis], 4);
      expect(exact.speed[axis]).toBeCloseTo(slow.speed[axis], 6);
    }
  });

  it('keeps its energy without thrust', () => {
    const start = at({ x: 12, y: -80, z: 6 }, { x: 0.05, y: 0.12, z: -0.03 });
    for (const t of [10, 700, 5000])
      expect(energyOf(drift(start, n, t), n)).toBeCloseTo(energyOf(start, n), 10);
  });

  it('finds the push that leads to a place', () => {
    const from = { x: 5, y: -100, z: 3 };
    const to = { x: 0, y: -10, z: 0 };
    const speed = speedToReach(from, to, n, 300);
    const { place } = drift({ place: from, speed }, n, 300);
    for (const axis of ['x', 'y', 'z'] as const) expect(place[axis]).toBeCloseTo(to[axis], 8);
  });
});

describe('a way in short puffs', () => {
  const way = (speed: number) => {
    const track = new Track(n, { ...STILL, y: -240 });
    const used = track.go({ ...STILL, y: -10 }, speed, 40);
    return { track, used };
  };

  it('stops where it should and stays there', () => {
    const { track } = way(0.5);
    const end = track.at(track.end);
    expect(end.place.y).toBeCloseTo(-10, 6);
    expect(lengthOf(end.speed)).toBeCloseTo(0, 10);
    expect(track.at(track.end + 900).place.y).toBeCloseTo(-10, 6);
  });

  it('never leaves the straight way by more than a metre or two', () => {
    const { track } = way(0.5);
    for (let t = 0; t < track.end; t += 5) expect(Math.abs(track.at(t).place.x)).toBeLessThan(1.5);
  });

  it('takes the speed twice, and what the orbit bends away', () => {
    for (const speed of [0.25, 0.5, 0.9]) {
      const { used } = way(speed);
      const least = 2 * speed;
      expect(used).toBeGreaterThan(least);
      // Against the bend: twice the rate of the orbit for every metre.
      expect(used).toBeLessThan(least + 2 * n * 230 * 1.4 + 0.05);
    }
  });

  it('needs more gas for a quick way', () => {
    expect(way(0.9).used).toBeGreaterThan(way(0.5).used);
    expect(way(0.5).used).toBeGreaterThan(way(0.25).used);
  });

  it('arrives with the speed of a contact', () => {
    const track = new Track(n, { ...STILL, y: -1 });
    track.go(STILL, 0.12, 3, 'touches');
    const { place, speed } = track.at(track.end);
    expect(lengthOf(place)).toBeLessThan(1e-9);
    expect(lengthOf(speed)).toBeCloseTo(0.12, 2);
  });

  it('is the same every time', () => {
    expect(way(0.45).track.arcs).toEqual(way(0.45).track.arcs);
  });
});

describe('gas and heights', () => {
  it('gives back what a tank can do', () => {
    const fuel = fuelFor(400, 3, 65);
    expect(fuel).toBeGreaterThan(1.8);
    expect(fuel).toBeLessThan(1.9);
    expect(speedFrom(400, fuel, 65)).toBeCloseTo(3, 9);
  });

  it('knows the way up and the way down', () => {
    expect(liftCost(550, 750)).toBeGreaterThan(100);
    expect(liftCost(550, 750)).toBeLessThan(115);
    expect(liftedBy(550, liftCost(550, 750))).toBeCloseTo(750, 3);
    // About 150 m/s bring something from 620 km down into the air.
    expect(otherEnd(620, -155)).toBeLessThan(80);
    expect(otherEnd(620, -140)).toBeGreaterThan(80);
    expect(otherEnd(620, 0)).toBeCloseTo(620, 6);
  });
});

describe('light', () => {
  it('has the Sun ahead, above, behind and under the Earth', () => {
    expect(sunAhead(0, n, PERIOD / 4)).toBeCloseTo(90);
    expect(isNight(90, 550)).toBe(false);
    expect(isNight(-90, 550)).toBe(true);
    expect(dipAt(550)).toBeCloseTo(23, 0);
    expect(isNight(-22, 550)).toBe(false);
    expect(isNight(-25, 550)).toBe(true);
    expect(isNight(180 + 25, 550)).toBe(true);
  });

  it('blinds only from ahead', () => {
    expect(isGlare(10, 550)).toBe(true);
    expect(isGlare(60, 550)).toBe(false);
    expect(isGlare(170, 550)).toBe(false);
    expect(isGlare(-30, 550)).toBe(false);
  });
});

describe('latches', () => {
  const latch = { offset: 0.1, angle: 5, speed: 0.3 };

  it('hold at one and no further', () => {
    expect(strain(latch, { offset: 0.1, angle: 0, speed: 0 })).toBe(1);
    expect(strain(latch, { offset: 0.05, angle: 2, speed: 0.1 })).toBeLessThan(1);
    expect(strain(latch, { offset: 0.05, angle: 5, speed: 0.1 })).toBeGreaterThan(1);
  });

  it('hold exactly as often as the crew says', () => {
    const chance = chanceToHold(latch, 2, 0.12, 0.05);
    let held = 0;
    for (let i = 0; i < 10000; i++) {
      const offset = offsetFrom((i + 0.5) / 10000, 0.05);
      if (strain(latch, { offset, angle: 2, speed: 0.12 }) <= 1) held += 1;
    }
    expect(held / 10000).toBeCloseTo(chance, 3);
  });

  it('never hold something that is turned away', () => {
    expect(chanceToHold(latch, 6, 0.1, 0.01)).toBe(0);
  });
});
