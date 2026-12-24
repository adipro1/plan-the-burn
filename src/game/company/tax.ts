import { book, schedule, tell, tenth } from './engine.ts';
import type { Handlers } from './engine.ts';
import type { Company } from './state.ts';

/**
 * The mayor counts what lies in the bank and takes a share of everything above a limit. He says so
 * long before, so whoever spends the money on something useful pays nothing. Nobody who is poor
 * pays, and whoever has nearly nothing gets something from the village, so this can never ruin an
 * agency. It only keeps the rich from sitting on their money.
 */
export const TAX = {
  /** Flights after which he has heard of the agency. */
  flights: 3,
  /** Days until his letter comes, from the letter to his visit, and from a visit to the next letter. */
  letter: 6,
  notice: 40,
  again: 140,
  /** M that are free, and the share of the rest. */
  free: 3,
  share: 0.33,
  /** Whoever has less than this gets help instead, M. */
  help: { under: 1.6, money: 0.9 },
} as const;

/** M that he would take today. Less than nothing is a gift. */
export const taxDue = ({ money }: Pick<Company, 'money'>): number =>
  money < TAX.help.under ? -TAX.help.money : tenth(Math.max(0, money - TAX.free) * TAX.share);

/** Day of his next visit, or null while none is announced. */
export const taxDay = (company: Company): number | null =>
  company.calendar.find(({ type }) => type === 'tax')?.day ?? null;

/** Puts him into the calendar once the agency has flown often enough. */
export function callMayor(company: Company): void {
  const known = company.calendar.some(({ type }) => type === 'tax' || type === 'tax-letter');
  if (!known && company.reports.length >= TAX.flights)
    schedule(company, company.day + TAX.letter, 'tax-letter');
}

export const taxHandlers: Handlers = {
  'tax-letter'(company) {
    schedule(company, company.day + TAX.notice, 'tax');
    tell(company, 'tax-letter', { on: company.day + TAX.notice, due: taxDue(company) }, true);
  },
  tax(company) {
    const due = taxDue(company);
    book(company, 'tax', -due);
    schedule(company, company.day + TAX.again, 'tax-letter');
    const kind = due > 0 ? 'tax-paid' : due < 0 ? 'tax-gift' : 'tax-none';
    tell(company, kind, { due: Math.abs(due) }, due !== 0);
  },
};
