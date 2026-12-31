/// <reference types="vite/client" />
import { describe, expect, test } from 'vitest';
import { LOOK_TEST_FLIGHT, RENTED_ROCKET } from '../../src/data/rocket.ts';
import { FrameMeter, Governor, STEPS } from '../../src/render/land/FrameMeter.ts';
import { launchEnd, launchShots, paceAt, shotAt } from '../../src/render/land/shots.ts';
import { planAscent } from '../../src/sim/ascent.ts';

const TOP = STEPS.length - 1;
const FAST = 16.7;
const SLOW = 25;

/** Feeds pictures of one length and returns how many times the step changed. */
function run(governor: Governor, ms: number, pictures: number, lowest = 0, highest = TOP): number {
  let changes = 0;
  for (let i = 0; i < pictures; i++) if (governor.add(ms, lowest, highest)) changes++;
  return changes;
}

describe('the frame meter', () => {
  test('gives the average and the slowest hundredth', () => {
    const meter = new FrameMeter();
    for (let i = 0; i < 198; i++) meter.add(10);
    meter.add(50);
    meter.add(30);
    const result = meter.result();
    expect(result?.average).toBeCloseTo(200_000 / 2060, 6);
    expect(result?.slowest).toBeCloseTo(25, 6);
  });

  test('says nothing before it has seen enough, or after it is cleared', () => {
    const meter = new FrameMeter();
    for (let i = 0; i < 29; i++) meter.add(FAST);
    expect(meter.result()).toBeNull();
    meter.add(FAST);
    expect(meter.result()?.average).toBeCloseTo(1000 / FAST, 6);
    meter.clear();
    expect(meter.count).toBe(0);
    expect(meter.result()).toBeNull();
  });

  test('leaves out the time while the page was hidden', () => {
    const meter = new FrameMeter();
    for (let i = 0; i < 40; i++) meter.add(20);
    meter.add(60_000);
    expect(meter.count).toBe(40);
    expect(meter.result()?.slowest).toBeCloseTo(50, 6);
  });
});

test('names the views with late pictures, worst first', () => {
  const meter = new FrameMeter();
  for (let i = 0; i < 50; i++) meter.add(FAST, 'office');
  for (let i = 0; i < 3; i++) meter.add(40 + i, 'hall');
  meter.add(90, 'pad');
  expect(meter.worst()).toEqual([
    { view: 'hall', late: 3, longest: 42 },
    { view: 'pad', late: 1, longest: 90 },
  ]);
  meter.clear();
  expect(meter.worst()).toEqual([]);
});

describe('the choice of detail', () => {
  test('never draws less than 0.6 of the screen in each direction', () => {
    for (const { screen, space } of STEPS) expect(Math.min(screen, space)).toBeGreaterThan(0.6);
  });

  test('waits before a step that the graphics chip seems to have no time for', () => {
    const governor = new Governor();
    const start = governor.step;
    // Nineteen looks of 30 pictures, almost ten seconds.
    for (let i = 0; i < 570; i++) governor.add(FAST, 0, TOP, 13);
    expect(governor.step).toBe(start);
    // A chip with little to do slows down and only looks busy, so the step is tried in the end.
    for (let i = 0; i < 30; i++) governor.add(FAST, 0, TOP, 13);
    expect(governor.step).toBe(start + 1);
    for (let i = 0; i < 60; i++) governor.add(SLOW, 0, TOP, 13);
    expect(governor.step).toBe(start);
    // It was too much, so it is not tried again for a while.
    for (let i = 0; i < 1800; i++) governor.add(FAST, 0, TOP, 13);
    expect(governor.step).toBe(start);
  });

  test('does not wait when the graphics chip has time', () => {
    const governor = new Governor();
    const start = governor.step;
    for (let i = 0; i < 180; i++) governor.add(FAST, 0, TOP, 6);
    expect(governor.step).toBe(start + 1);
  });

  test('goes down when every third picture is late, where that is asked for', () => {
    const [usual, strict] = [new Governor(), new Governor(3)];
    const start = strict.step;
    for (let i = 0; i < 60; i++)
      for (const one of [usual, strict]) one.add(i % 3 === 0 ? 33.4 : FAST, 0, TOP);
    expect(usual.step).toBe(start);
    expect(strict.step).toBe(start - 1);
    // A single hitch now and then costs nothing.
    const calm = new Governor(3);
    for (let i = 0; i < 120; i++) calm.add(i % 20 === 0 ? 50 : FAST, 0, TOP);
    expect(calm.step).toBeGreaterThanOrEqual(start);
  });

  test('goes down on slow pictures, one step at a time, to the lowest step', () => {
    const governor = new Governor();
    const start = governor.step;
    // Half a slow second can be a building that appears. A whole one costs a step.
    expect(run(governor, SLOW, 30)).toBe(0);
    expect(run(governor, SLOW, 30)).toBe(1);
    expect(governor.step).toBe(start - 1);
    run(governor, SLOW, 3000);
    expect(governor.step).toBe(0);
  });

  test('keeps the sharpness when something else than the graphics chip is slow', () => {
    const [idle, busy] = [new Governor(), new Governor()];
    const start = idle.step;
    for (let i = 0; i < 300; i++) {
      idle.add(SLOW, 0, TOP, 4);
      busy.add(SLOW, 0, TOP, 14);
    }
    expect(idle.step).toBe(start);
    expect(busy.step).toBe(0);
  });

  test('goes up only after steady fast pictures', () => {
    const governor = new Governor();
    const start = governor.step;
    run(governor, FAST, 60);
    expect(governor.step).toBe(start);
    run(governor, FAST, 240);
    expect(governor.step).toBe(start + 1);
    run(governor, FAST, 3000);
    expect(governor.step).toBe(TOP);
  });

  test('stays where it is between fast and slow', () => {
    const governor = new Governor();
    expect(run(governor, 18, 3000)).toBe(0);
  });

  test('does not go straight back to a step that was too much', () => {
    const governor = new Governor();
    const start = governor.step;
    // Exactly six looks at 30 pictures, so that fast and slow ones are not mixed in one look.
    run(governor, FAST, 180);
    const tooMuch = governor.step;
    expect(tooMuch).toBe(start + 1);
    run(governor, SLOW, 60);
    expect(governor.step).toBe(tooMuch - 1);
    // Half a minute of fast pictures is not enough to try again, some minutes are.
    expect(run(governor, FAST, 1800)).toBe(0);
    run(governor, FAST, 9000);
    expect(governor.step).toBeGreaterThanOrEqual(tooMuch);
  });

  test('is not misled by a single long pause', () => {
    const governor = new Governor();
    run(governor, FAST, 29);
    expect(governor.add(5000, 0, TOP)).toBe(false);
    expect(governor.add(FAST, 0, TOP)).toBe(false);
  });

  test('respects the limits of the chosen look', () => {
    const governor = new Governor();
    expect(governor.add(FAST, 3, 4)).toBe(true);
    expect(governor.step).toBe(3);
    run(governor, SLOW, 3000, 3, 4);
    expect(governor.step).toBe(3);
    expect(governor.add(FAST, 0, 2)).toBe(true);
    expect(governor.step).toBe(2);
    run(governor, FAST, 20_000, 0, 2);
    expect(governor.step).toBe(2);
  });
});

describe('the views of the launch', () => {
  const ascent = planAscent(RENTED_ROCKET, LOOK_TEST_FLIGHT);
  const shots = launchShots(ascent);
  const end = launchEnd(ascent);

  test('follow each other and end before the launch does', () => {
    const starts = [...shots.map(({ from }) => from), end];
    expect(starts[0]).toBe(-9);
    for (const [i, from] of starts.slice(1).entries())
      expect(from).toBeGreaterThan(starts[i] ?? Infinity);
  });

  test('are found by their time', () => {
    for (const [i, shot] of shots.entries()) {
      const until = shots[i + 1]?.from ?? end;
      expect(shotAt(shots, shot.from, end)).toEqual({ shot, share: 0 });
      const middle = shotAt(shots, (shot.from + until) / 2, end);
      expect(middle.shot).toBe(shot);
      expect(middle.share).toBeCloseTo(0.5, 9);
    }
    expect(shotAt(shots, end + 100, end).share).toBe(1);
  });

  test('show the whole launch in one to two minutes', () => {
    let t = -9;
    let seconds = 0;
    const picture = 1 / 60;
    while (t < end && seconds < 1000) {
      const { shot, share } = shotAt(shots, t, end);
      const pace = paceAt(shot, share);
      expect(pace).toBeGreaterThan(0);
      t += pace * picture;
      seconds += picture;
    }
    expect(seconds).toBeGreaterThan(60);
    expect(seconds).toBeLessThan(130);
  });
});
