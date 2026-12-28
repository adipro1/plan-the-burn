import { forecast } from './money.ts';
import type { Company } from './state.ts';

/** Why the clock stops while nobody looks, although time could go on. */
export type Stop = 'money' | 'deadline' | 'year';

/** With less than this at one of the next two months' ends somebody has to think about money, M. */
const TIGHT = 0.5;
/** Days before a deadline on which somebody should look. */
const LOOKS = [14, 3];
/** Nobody comes back to an agency that is more than a year older. */
const LONGEST = 365;

/**
 * Time goes on while the player is in another tab. Whatever asks for an answer stops it anyway.
 * This is for the things that creep up without asking, so nobody comes back to an empty bank.
 * `left` is the day on which the player looked away.
 */
export function stopsUnwatched(company: Company, left: number): Stop | null {
  const [next, after] = forecast(company, 2);
  // An agency that earns more than it costs only gets richer by waiting.
  const shrinks = next && next.money < company.money;
  if (shrinks && Math.min(next.money, after?.money ?? next.money) < TIGHT) return 'money';
  const due = company.contracts.some(
    ({ id, stage, deadline }) =>
      stage === 'signed' &&
      deadline !== null &&
      LOOKS.includes(deadline - company.day) &&
      // Once it is on the rocket nobody can do more for it.
      !company.crafts.some(
        (craft) => craft.contract === id && ['waiting', 'flying'].includes(craft.stage),
      ),
  );
  if (due && company.day > left) return 'deadline';
  return company.day - left >= LONGEST ? 'year' : null;
}
