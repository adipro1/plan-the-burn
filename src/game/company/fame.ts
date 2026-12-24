import { EFFECTS } from '../../data/company/extras.ts';
import { owns } from './extras.ts';
import type { Company } from './state.ts';

/** People talk about something for a year. */
const REMEMBERED = 360;
/** However good or bad the stories are, new jobs never pay more or less than this, as a factor. */
const RANGE = [0.7, 1.2] as const;

/** What people say about the agency, as a factor on the pay of new jobs. */
export function fame(company: Company): number {
  const stories = (company.crew?.fame ?? []).filter(({ day }) => day > company.day - REMEMBERED);
  const [least, most] = RANGE;
  const statue = owns(company, 'statue') ? 1 + EFFECTS.statue.fame : 1;
  return Math.min(
    most,
    Math.max(
      least,
      stories.reduce((product, { by }) => product * (1 + by), statue),
    ),
  );
}

/** A new story about the agency. 0.05 means that new jobs pay 5% more for a year. */
export function addFame(company: Company, by: number): void {
  const crew = crewOf(company);
  crew.fame = crew.fame.filter(({ day }) => day > company.day - REMEMBERED);
  crew.fame.push({ day: company.day, by });
}

/** The people behind the numbers. Older saves get them on the first look. */
export function crewOf(company: Company): NonNullable<Company['crew']> {
  company.crew ??= {
    // The first days after the first flight belong to the next job.
    next: company.day + 12,
    moment: null,
    told: null,
    open: [],
    met: {},
    fame: [],
    lastBet: company.day,
  };
  return company.crew;
}
