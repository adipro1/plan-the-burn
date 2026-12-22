import { describe, expect, it } from 'vitest';
import { REFERENCE, moonPass } from '../reference/cases.ts';

describe('reference results from the spec', () => {
  for (const { test, value, expected, tolerance, unit, actual } of REFERENCE) {
    it(`${test}: ${value} is ${expected} ${unit}`, () => {
      expect(Math.abs(actual() - expected)).toBeLessThanOrEqual(tolerance);
    });
  }

  it('is as sensitive on the way to the Moon as the spec says', () => {
    expect(moonPass(3111)).toBeGreaterThan(4000);
    expect(moonPass(3111)).toBeLessThan(4200);
    expect(Math.abs(moonPass(3110, 5439.03) - moonPass())).toBeLessThan(15);
  });
});
