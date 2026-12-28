import { RAIL_LEAN, flyRocket } from './rocketAscent.ts';
import type { RocketBody, RocketFlight, RocketGoal } from './rocketAscent.ts';
import { payloadFor } from './rocketEquation.ts';

/** Leans that rockets of this size use, rad. */
const LEANS = [0.015, 0.8] as const;
const GOLD = (Math.sqrt(5) - 1) / 2;

/**
 * Finds the first lean with which the most propellant is left. Too little, and the engines carry
 * their own weight for too long; too much, and the rocket falls back into the air.
 * `near` is a good lean for a similar rocket, which makes the search much shorter.
 */
export function planLean(
  body: RocketBody,
  goal: RocketGoal,
  near?: number,
): { readonly lean: number; readonly flight: RocketFlight } {
  if (goal.kind === 'height') return { lean: RAIL_LEAN, flight: flyRocket(body, goal, RAIL_LEAN) };
  const tried = new Map<number, RocketFlight>();
  const go = (lean: number): number => {
    const known = tried.get(lean);
    if (known) return known.margin;
    const flight = flyRocket(body, goal, lean);
    tried.set(lean, flight);
    return flight.margin;
  };
  let low: number = LEANS[0];
  let high: number = LEANS[1];
  if (near !== undefined) [low, high] = [near / 1.35, near * 1.35];
  else {
    // A rough look first, because there can be flat places far from the best lean.
    const rough = [0.02, 0.05, 0.1, 0.17, 0.27, 0.4, 0.6];
    let best = 0;
    for (let i = 1; i < rough.length; i++) if (go(rough[i] ?? 0) > go(rough[best] ?? 0)) best = i;
    low = rough[best - 1] ?? LEANS[0];
    high = rough[best + 1] ?? LEANS[1];
  }
  let a = high - GOLD * (high - low);
  let b = low + GOLD * (high - low);
  for (let i = 0; i < (near === undefined ? 6 : 4); i++) {
    if (go(a) > go(b)) {
      high = b;
      b = a;
      a = high - GOLD * (high - low);
    } else {
      low = a;
      a = b;
      b = low + GOLD * (high - low);
    }
  }
  let found: [number, RocketFlight] | null = null;
  for (const one of tried) if (!found || one[1].margin > found[1].margin) found = one;
  if (!found) throw new Error('No lean was tried.');
  return { lean: found[0], flight: found[1] };
}

/**
 * The heaviest payload that still reaches the goal, kg, or 0 if not even a light one does.
 * Each try flies the whole climb, so the answer holds for the flight that follows.
 */
export function mostPayload(body: RocketBody, goal: RocketGoal): number {
  let payload = Math.max(1, 0.012 * body.stages.reduce((sum, one) => sum + one.propellant, 0));
  let lean: number | undefined;
  let good = 0;
  let bad = Infinity;
  for (let i = 0; i < 9; i++) {
    const now = { ...body, payload };
    let { flight, lean: found } = planLean(now, goal, lean);
    // The best lean of a lighter rocket can lead nowhere, so the whole range gets another look.
    if (flight.margin < 0 && lean !== undefined) ({ flight, lean: found } = planLean(now, goal));
    if (flight.margin > -2000) lean = found;
    if (flight.margin >= 0) good = Math.max(good, payload);
    else bad = Math.min(bad, payload);
    if (good > 0 && (flight.margin < 12 || bad - good < 0.008 * good) && flight.margin >= 0) break;
    // The rocket equation says how much heavier or lighter it would have to be.
    let next = payloadFor(now, Math.max(-4000, flight.margin) + (flight.margin < 0 ? 2 : -2));
    if (next <= good || next >= bad) next = bad === Infinity ? good * 1.3 : (good + bad) / 2;
    if (next < 1) return good;
    payload = next;
  }
  return good;
}
