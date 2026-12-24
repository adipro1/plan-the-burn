import { SKIPS } from '../../data/company/skips.ts';
import type { Change } from './engine.ts';
import { isWaiting } from './guide.ts';
import { benches } from './land.ts';
import { daysLeft, runningProjects } from './research.ts';
import type { Company, Notice } from './state.ts';
import { assemblyDays } from './workshop.ts';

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

/**
 * Days until the wait is over as far as anybody can plan it: the first satellite that comes out of
 * the hall, off the test bench or onto its rocket, else the next building or idea. Only promised
 * dates count, so it never gives away a delay that has not happened yet. Null if nothing is coming
 * or if there is something to do.
 */
export function waitLeft(company: Company): number | null {
  if (!isWaiting(company)) return null;
  const { day, crafts, buildings } = company;
  const until = (days: readonly number[]) =>
    days.length === 0 ? null : Math.max(0, Math.min(...days) - day);
  const busy = crafts.filter(({ stage }) => stage === 'assembly').length;
  const making = crafts.flatMap((craft) => {
    if (craft.until === null) return [];
    if (craft.stage === 'parts')
      // While every bench is taken, the satellite on it is finished before this one anyway.
      return busy < benches(company) ? [craft.until + assemblyDays(company, craft)] : [];
    return ['assembly', 'testing', 'waiting'].includes(craft.stage) ? [craft.until] : [];
  });
  return (
    until(making) ??
    until([
      ...buildings.flatMap(({ works }) => (works ? [works.ready] : [])),
      ...runningProjects(company).flatMap(({ technology }) => {
        const left = daysLeft(company, technology);
        return left === null ? [] : [day + left];
      }),
    ])
  );
}

/** Whether an advertisement can be offered: no skip is left, and there is a long wait to skip. */
export const adWorth = (company: Company): boolean =>
  skipsOf(company) < 1 && (waitLeft(company) ?? 0) >= SKIPS.worthAd;

/** News that changes nothing for a skip. If it leaves something to do, the wait is over anyway. */
const NEWS = ['building-ready', 'research-done'];
export const canWait = ({ kind }: Notice): boolean => NEWS.includes(kind);

/**
 * News from a skip that nobody has to read after it. New ideas are always told. A building can be
 * seen on the land, so only the last one is told, and only if there is no other news.
 */
export function notWorthTelling(alerts: readonly Notice[]): number[] {
  const last = alerts.at(-1);
  return alerts
    .filter(({ kind, id }) => {
      if (kind !== 'building-ready') return false;
      return id !== last?.id || alerts.some((one) => one.kind !== 'building-ready');
    })
    .map(({ id }) => id);
}
