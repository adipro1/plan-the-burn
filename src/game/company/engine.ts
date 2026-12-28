import type { Company, MoneyKind, Notice } from './state.ts';

/** Why something cannot be done now. The interface has a sentence for each. */
export type Refusal = string;
export type Result =
  { readonly ok: true; readonly company: Company } | { readonly ok: false; readonly why: Refusal };

/** Changes a copy of the company. It returns a reason if the action is not possible. */
export type Change = (company: Company) => Refusal | null;
/** What happens when an entry of the calendar is due. `about` names the thing it is about. */
export type Handler = (company: Company, about: number) => void;
export type Handlers = Readonly<Record<string, Handler>>;

/** Runs an action on a copy, so that the old state stays as it was. */
export function act(company: Company, change: Change): Result {
  const copy = clone(company);
  const why = change(copy);
  return why === null ? { ok: true, company: copy } : { ok: false, why };
}

export const clone = (company: Company): Company => JSON.parse(JSON.stringify(company)) as Company;

/** A fair number from 0 to 1. The dice are part of the saved state and never thrown again. */
export function roll(company: Company): number {
  company.dice = (company.dice + 0x6d2b79f5) | 0;
  let t = Math.imul(company.dice ^ (company.dice >>> 15), 1 | company.dice);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const newId = (company: Company): number => company.nextId++;

export function schedule(company: Company, day: number, type: string, about = 0): void {
  if (!Number.isFinite(day) || day < company.day)
    throw new Error(`Cannot plan ${type} for day ${day} on day ${company.day}.`);
  const entry = { id: newId(company), day, type, about };
  // Entries of the same day keep the order in which they were made.
  const at = company.calendar.findIndex((other) => other.day > day);
  company.calendar.splice(at < 0 ? company.calendar.length : at, 0, entry);
}

export function cancel(company: Company, type: string, about: number): void {
  company.calendar = company.calendar.filter((e) => e.type !== type || e.about !== about);
}

/** All money goes through here, so the books are always complete. */
export function book(company: Company, kind: MoneyKind, amount: number): void {
  if (amount === 0) return;
  company.money = tidy(company.money + amount);
  company.bookings.push({ day: company.day, kind, amount: tidy(amount) });
}

/**
 * What clients pay is always a whole number of tenths of a million, so that every screen shows the
 * same amount and the parts of a pay add up.
 */
export const tenth = (amount: number): number => Math.round(amount * 10 + 1e-6) / 10;

/** Whole credits, so that small errors do not add up. */
const tidy = (amount: number) => Math.round(amount * 1e6) / 1e6;

export function tell(
  company: Company,
  kind: string,
  values: Notice['values'] = {},
  stop = false,
): void {
  company.notices.push({ id: newId(company), day: company.day, kind, values, stop });
  if (company.notices.length > 200) company.notices.shift();
}

/**
 * Lets time pass up to a day. The game jumps from entry to entry, so the result does not depend
 * on the speed of time. It stops early after an entry that needs the player.
 */
export function advance(company: Company, until: number, handlers: Handlers): Company {
  const now = clone(company);
  while (!now.rescue) {
    const next = now.calendar[0];
    if (!next || next.day > until) break;
    now.calendar.shift();
    now.day = Math.max(now.day, next.day);
    const handler = handlers[next.type];
    if (!handler) throw new Error(`Nobody handles ${next.type}.`);
    const last = now.nextId;
    handler(now, next.about);
    if (now.notices.some((n) => n.stop && n.id >= last)) return now;
  }
  if (!now.rescue) now.day = Math.max(now.day, until);
  return now;
}
