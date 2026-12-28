import { forecast } from '../../game/company/money.ts';
import type { Company } from '../../game/company/state.ts';

export interface Point {
  readonly day: number;
  readonly money: number;
}

/** Days of the past that the curve shows. */
const PAST = 90;

/** The money after every payment of the last months, worked back from what is in the bank now. */
export function pastMoney({ bookings, day, money }: Company): Point[] {
  const from = Math.max(0, day - PAST);
  const points: Point[] = [{ day, money }];
  let before = money;
  for (const booking of bookings.toReversed()) {
    if (booking.day < from) break;
    // Several payments of one day are one step.
    if (points.at(-1)?.day !== booking.day || points.length === 1)
      points.push({ day: booking.day, money: before });
    before -= booking.amount;
  }
  points.push({ day: from, money: before });
  return points.toReversed();
}

/** The coming half year if nothing new is done, from today on. */
export const comingMoney = (company: Company): Point[] => [
  { day: company.day, money: company.money },
  ...forecast(company),
];

/** The day on which the money is gone, or null if it lasts for the whole forecast. */
export const emptyDay = (company: Company): number | null =>
  forecast(company).find(({ money }) => money < 0)?.day ?? null;
