import { BODIES } from '../../data/company/bodies.ts';
import { PARTS } from '../../data/company/parts.ts';
import type { Item } from '../../data/company/parts.ts';
import { book, newId, roll, schedule, tell } from './engine.ts';
import type { Change, Handlers, Refusal } from './engine.ts';
import { perk, warehouseRoom } from './land.ts';
import { relieve } from './money.ts';
import { knows } from './research.ts';
import type { Company, StockItem, Supplier } from './state.ts';
import { partsArrived } from './workshop.ts';

export interface SupplierInfo {
  /** Factor on the normal price. */
  readonly price: number;
  /** Days from order to delivery. */
  readonly days: number;
  /** Chance that a delivery comes later than promised. */
  readonly late: number;
  /** Factor on hidden faults. */
  readonly faults: number;
}

export const SUPPLIERS: Readonly<Record<Supplier, SupplierInfo>> = {
  // Second-hand things of unclear origin. Cheap and at once, but a shaking test shows only half of
  // what is wrong with them, and what falls off has to be bought again.
  surplus: { price: 0.45, days: 4, late: 0.12, faults: 6 },
  budget: { price: 0.68, days: 24, late: 0.12, faults: 1.35 },
  standard: { price: 1, days: 14, late: 0.05, faults: 1 },
  premium: { price: 1.5, days: 6, late: 0.02, faults: 0.6 },
};

/** Loose parts that fit into a corner of the shed while there is no warehouse. */
const SHED_ROOM = 6;
/** Share of the paid price that an unused part brings back. */
export const RESALE = 0.6;

/** A part or a body, whichever has this key. */
export const itemInfo = (key: string): Item | undefined => PARTS[key] ?? BODIES[key];

/** What a part costs from a supplier, M. An agency with a warehouse buys in bulk and pays less. */
export const priceOf = (key: string, supplier: Supplier, buyer?: Company): number =>
  cents(
    (itemInfo(key)?.price ?? 0) *
      SUPPLIERS[supplier].price *
      ((buyer && perk(buyer, 'warehouse')?.parts) ?? 1),
  );

/** Days from an order to the delivery. A larger warehouse has its own lorries. */
export const daysOf = (supplier: Supplier, buyer: Company): number =>
  Math.ceil(SUPPLIERS[supplier].days * (perk(buyer, 'warehouse')?.days ?? 1));

/** One supplier for everything, or one for each spot of a design and for its `body`. */
export type Suppliers = Supplier | Readonly<Partial<Record<string, Supplier>>>;
export const supplierOf = (suppliers: Suppliers, spot: string): Supplier =>
  typeof suppliers === 'string' ? suppliers : (suppliers[spot] ?? 'standard');

/** Whole credits, as in the books. */
export const cents = (amount: number): number => Math.round(amount * 1e6) / 1e6;

export const storeRoom = (company: Company): number => Math.max(SHED_ROOM, warehouseRoom(company));

/** Loose parts, also those on their way. What belongs to a craft lies in the hall instead. */
export const storeUsed = (company: Company): number =>
  company.stock.filter((item) => item.craft === null).length;

/** Orders one part for the warehouse. */
export function order(part: string, supplier: Supplier): Change {
  return (company) => {
    const why = cannotBuy(company, part);
    if (why) return why;
    if (storeUsed(company) >= storeRoom(company)) return 'store-full';
    if (company.money < priceOf(part, supplier, company)) return 'not-enough-money';
    buy(company, part, supplier, null);
    return null;
  };
}

export function cannotBuy(company: Company, part: string): Refusal | null {
  const info = itemInfo(part);
  if (!info) return 'unknown-part';
  if (info.needs !== null && !knows(company, info.needs)) return 'not-researched';
  return null;
}

/** Pays for a part and plans its delivery. The caller has checked that this is possible. */
export function buy(
  company: Company,
  part: string,
  supplier: Supplier,
  craft: number | null,
): StockItem {
  const paid = priceOf(part, supplier, company);
  const arrives = company.day + daysOf(supplier, company);
  const item = { id: newId(company), part, supplier, paid, arrives, delivered: false, craft };
  company.stock.push(item);
  book(company, 'parts', -paid);
  schedule(company, arrives, 'delivery', item.id);
  return item;
}

/** Sells a part that nothing needs. */
export function sellPart(id: number): Change {
  return (company) => {
    const item = company.stock.find((other) => other.id === id);
    if (!item) return 'unknown-part';
    if (item.craft !== null) return 'part-in-use';
    if (!item.delivered) return 'not-delivered-yet';
    company.stock = company.stock.filter((other) => other !== item);
    book(company, 'sale', cents(item.paid * RESALE));
    relieve(company);
    return null;
  };
}

export const shopHandlers: Handlers = {
  delivery(company, about) {
    const at = company.stock.findIndex((item) => item.id === about);
    const item = company.stock[at];
    if (!item || item.delivered) return;
    if (roll(company) >= SUPPLIERS[item.supplier].late) return deliver(company, item);
    // Nobody knows about a delay before the promised day. It happens only once to an order.
    const days = 5 + Math.floor(roll(company) * 8);
    company.stock[at] = { ...item, arrives: company.day + days };
    schedule(company, company.day + days, 'late-delivery', item.id);
    tell(company, 'delivery-late', { part: item.part, supplier: item.supplier, days });
    if (item.craft !== null) partsArrived(company, item.craft);
  },
  'late-delivery'(company, about) {
    const item = company.stock.find((other) => other.id === about);
    if (item && !item.delivered) deliver(company, item);
  },
};

function deliver(company: Company, item: StockItem): void {
  item.delivered = true;
  // Parts for a craft are announced together, when the last one is there.
  if (item.craft === null) tell(company, 'part-delivered', { part: item.part });
  else partsArrived(company, item.craft);
}
