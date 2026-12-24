import { expect, it } from 'vitest';
import { progressOf } from '../../src/ui/agency/progress.ts';

it('goes forward to the planned day', () => {
  expect(progressOf('a', 10, 20).done).toBe(0);
  expect(progressOf('a', 15, 20)).toEqual({ done: 0.5, late: 0 });
  expect(progressOf('a', 20, 20).done).toBe(1);
});

it('never goes back when something is late, and still ends on the new day', () => {
  progressOf('b', 0, 20);
  expect(progressOf('b', 10, 20).done).toBe(0.5);
  const late = progressOf('b', 10, 30);
  expect(late.done).toBe(0.5);
  // Ten of the twenty days that are left are the delay.
  expect(late.late).toBeCloseTo(0.25);
  let before = late.done;
  for (let day = 11; day <= 30; day++) {
    const { done } = progressOf('b', day, 30);
    expect(done).toBeGreaterThan(before);
    before = done;
  }
  expect(before).toBeCloseTo(1);
});

it('begins again in a game that was loaded from an earlier day', () => {
  progressOf('c', 50, 60);
  expect(progressOf('c', 5, 15).done).toBe(0);
});
