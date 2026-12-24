import { SKIPS } from '../../data/company/skips.ts';
import type { Change } from './engine.ts';
import type { Company } from './state.ts';

/** Time skips that the player can use now. */
export const skipsOf = (company: Company): number => company.skips ?? SKIPS.most;

export function earnSkips(company: Company, count: number): void {
  company.skips = Math.min(SKIPS.most, skipsOf(company) + count);
}

/** Takes one away when a skip begins. */
export const takeSkip = (): Change => (company) => {
  const left = skipsOf(company);
  if (left < 1) return 'no-skips';
  company.skips = left - 1;
  return null;
};

/** One comes back when a skip was over at once, and some come for an advertisement. */
export const giveSkips =
  (count: number): Change =>
  (company) => {
    earnSkips(company, count);
    return null;
  };
