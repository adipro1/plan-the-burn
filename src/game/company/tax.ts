import { BUILDINGS } from '../../data/company/buildings.ts';
import { type ExtraKey, EXTRAS_FOR_SALE } from '../../data/company/extras.ts';
import { book, schedule, tell, tenth } from './engine.ts';
import type { Handlers } from './engine.ts';
import { extrasOnOffer, owns } from './extras.ts';
import { freePlots, landForSale, levelLocked } from './land.ts';
import { savesForPad } from './rocket/hangar.ts';
import type { BuildingKind, Company } from './state.ts';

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
  /** Days until he looks again whether there is anything to write about. */
  later: 7,
} as const;

/** M that he would take today. Less than nothing is a gift. */
export const taxDue = ({ money }: Pick<Company, 'money'>): number =>
  money < TAX.help.under ? -TAX.help.money : tenth(Math.max(0, money - TAX.free) * TAX.share);

/** Day of his next visit, or null while none is announced. */
export const taxDay = (company: Company): number | null =>
  company.calendar.find(({ type }) => type === 'tax')?.day ?? null;

/** What Toni would do with the money. All of it is possible and can be paid on that day. */
export type Advice =
  | { readonly advice: 'build' | 'enlarge'; readonly what: BuildingKind }
  | { readonly advice: 'extra'; readonly what: ExtraKey }
  | { readonly advice: 'land' };

/** The first thing that makes sense and that the money is enough for, or nothing. */
export function adviceOf(company: Company): Advice | Record<string, never> {
  const { money, buildings } = company;
  const free = freePlots(company) > 0;
  const missing = USEFUL.find(
    (kind) => buildings.every((one) => one.kind !== kind) && money >= BUILDINGS[kind][1].cost,
  );
  if (free && missing) return { advice: 'build', what: missing };
  const larger = levelLocked(company, 2)
    ? undefined
    : USEFUL.find((kind) =>
        buildings.some(
          (one) =>
            one.kind === kind &&
            one.level === 1 &&
            one.works === null &&
            money >= BUILDINGS[kind][2].cost,
        ),
      );
  if (larger) return { advice: 'enlarge', what: larger };
  const [offer] = landForSale(company);
  if (offer?.ready && money >= offer.price) return { advice: 'land' };
  const extra = extrasOnOffer(company).find(
    (key) => !owns(company, key) && money >= EXTRAS_FOR_SALE[key].price,
  );
  return extra ? { advice: 'extra', what: extra } : {};
}
const USEFUL: readonly BuildingKind[] = ['lab', 'tests', 'control', 'office', 'hall', 'warehouse'];

/** Puts him into the calendar once the agency has flown often enough. */
export function callMayor(company: Company): void {
  const known = company.calendar.some(({ type }) => type === 'tax' || type === 'tax-letter');
  if (!known && company.reports.length >= TAX.flights)
    schedule(company, company.day + TAX.letter, 'tax-letter');
}

export const taxHandlers: Handlers = {
  'tax-letter'(company) {
    // Whoever has nothing above his limit hears nothing from him.
    // While the money is for the launch pad he waits, because he wants to open it.
    if (company.money <= TAX.free || savesForPad(company))
      return schedule(company, company.day + TAX.later, 'tax-letter');
    const on = company.day + TAX.notice;
    schedule(company, on, 'tax');
    const values = { on, due: taxDue(company), ...adviceOf(company) };
    tell(company, 'tax-letter', values, true);
  },
  tax(company) {
    const due = taxDue(company);
    book(company, 'tax', -due);
    schedule(company, company.day + TAX.again, 'tax-letter');
    const kind = due > 0 ? 'tax-paid' : due < 0 ? 'tax-gift' : 'tax-none';
    tell(company, kind, { due: Math.abs(due) }, due !== 0);
  },
};
