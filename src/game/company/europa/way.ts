import { EUROPA_JOB_OF, EUROPA_JOBS } from '../../../data/company/europa.ts';
import { NOT_BUILT, TECHNOLOGIES } from '../../../data/company/technologies.ts';
import { knows } from '../research.ts';
import { chapterOf } from '../rocket/hangar.ts';
import type { Company } from '../state.ts';
import { canDrawShip, europaWants, letterOpen } from './agency.ts';

/** The way through chapter 5: what the lab finds out, what the hall builds, and what waits in the room. */

const withNeeds = (key: string): string[] => [
  ...(TECHNOLOGIES[key]?.needs ?? []).flatMap(withNeeds),
  key,
];
export const EUROPA_IDEAS: readonly string[] = [
  ...new Set(Object.values(EUROPA_JOBS).flatMap(({ needs }) => needs.flatMap(withNeeds))),
].filter((key) => !NOT_BUILT.has(key));

/** The half that the hall should build next. The tank needs one idea less, so it goes first. */
export function europaAims(company: Company): string[] {
  if (chapterOf(company) < 5 || !company.europa) return [];
  const wanted = [EUROPA_JOB_OF.tank, EUROPA_JOB_OF.ship].filter((job) =>
    europaWants(company, job),
  );
  const ready = wanted.find((job) =>
    (EUROPA_JOBS[job]?.needs ?? []).every((one) => knows(company, one)),
  );
  return [ready ?? wanted[0]].filter((job) => job !== undefined);
}

export interface EuropaStep {
  readonly kind: 'europa';
  readonly why: 'draw' | 'letter';
}
/** What there is to do in the room of the ship, apart from its calls. Those open it by themselves. */
export function europaStep(company: Company): EuropaStep | null {
  if (letterOpen(company)) return { kind: 'europa', why: 'letter' };
  if (company.europa && !company.europa.design && canDrawShip(company))
    return { kind: 'europa', why: 'draw' };
  return null;
}
