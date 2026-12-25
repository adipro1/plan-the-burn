import { describe, expect, it } from 'vitest';
import { ROCKET_JOBS } from '../../src/data/company/rockets.ts';
import { patchOf } from '../../src/ui/agency/Patch.tsx';

describe('the patches', () => {
  it('give every job of an own rocket a picture of its own', () => {
    for (const job of Object.keys(ROCKET_JOBS)) expect(patchOf(job)).toBe(job);
  });
});
