import { EXTRAS_FOR_SALE } from '../../data/company/extras.ts';
import type { ExtraKey } from '../../data/company/extras.ts';
import { book } from './engine.ts';
import type { Change } from './engine.ts';
import type { Company } from './state.ts';

export const owns = (company: Pick<Company, 'extras'>, key: ExtraKey): boolean =>
  company.extras?.includes(key) ?? false;

/** What the agency could buy now, and what it has already. */
export const extrasOnOffer = (company: Company): ExtraKey[] =>
  (Object.keys(EXTRAS_FOR_SALE) as ExtraKey[]).filter(
    (key) => owns(company, key) || company.reports.length >= EXTRAS_FOR_SALE[key].flights,
  );

export function buyExtra(key: ExtraKey): Change {
  return (company) => {
    if (owns(company, key)) return 'already-yours';
    const { price, flights } = EXTRAS_FOR_SALE[key];
    if (company.reports.length < flights) return 'not-on-offer';
    if (company.money < price) return 'not-enough-money';
    book(company, 'extras', -price);
    company.extras = [...(company.extras ?? []), key];
    return null;
  };
}
