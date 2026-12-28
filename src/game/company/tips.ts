import type { Change } from './engine.ts';
import { type Area, areasOf } from './guide.ts';
import type { Company } from './state.ts';

/** What Toni explains once: every part of the agency, and a few things besides. */
export type Tip = Area | 'money' | 'lead' | 'time' | 'workshop' | 'bench';

/** Whoever has flown so often without any help knows the way. */
const EXPERIENCED = 3;

/** What an agency from before the first tips knows already. */
export const tipsOf = (company: Company): readonly string[] => {
  if (company.tips) return company.tips;
  if (company.reports.length < EXPERIENCED) return [];
  return [...areasOf(company), 'money', 'lead', 'time', 'workshop', 'bench'];
};

export const isNew = (company: Company, tip: Tip): boolean => !tipsOf(company).includes(tip);

/** From now on Toni says nothing about it any more. */
export const learn =
  (tip: Tip): Change =>
  (company) => {
    company.tips = [...new Set([...tipsOf(company), tip])];
    return null;
  };

/** These come all at once with the first satellite, and Toni leads through them. */
const FIRST: readonly Area[] = ['jobs', 'craft', 'build'];

/** The parts of the agency that have come up later and were never opened. */
export const freshAreas = (company: Company): readonly Area[] =>
  areasOf(company).filter((area) => !FIRST.includes(area) && isNew(company, area));
