import { describe, expect, it } from 'vitest';
import { ROCKET_JOBS } from '../../src/data/company/rockets.ts';
import { freshPatches, patches } from '../../src/game/company/records.ts';
import { hangarOf, type RocketReport } from '../../src/game/company/rocket/hangar.ts';
import type { Company } from '../../src/game/company/state.ts';
import { patchOf } from '../../src/ui/agency/Patch.tsx';
import { start } from './company-c-help.ts';

/** An agency with so many pieces of the telescope up there. */
const after = (pieces: number): Company => {
  const company = start({ chapter: 2 });
  return { ...company, hangar: { ...hangarOf(company), jobs: { 'the-eye': pieces } } };
};

describe('the patches', () => {
  it('give every job of an own rocket a picture of its own', () => {
    for (const job of Object.keys(ROCKET_JOBS)) expect(patchOf(job)).toBe(job);
  });

  it('give the end of the Mars chapter one, too', () => {
    expect(patchOf('old-river')).toBe('old-river');
  });

  it('come with the last piece of a job that takes several flights', () => {
    const report = { id: 9, highest: 0, job: 'the-eye', success: true } as RocketReport;
    expect(freshPatches(after(1), report)).toEqual([]);
    expect(patches(after(2))).not.toContain('the-eye');
    expect(freshPatches(after(3), report)).toEqual(['the-eye']);
    expect(patches(after(3))).toContain('the-eye');
    expect(freshPatches(after(4), report)).toEqual([]);
  });
});
