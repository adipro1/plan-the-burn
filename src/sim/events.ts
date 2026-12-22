import { BODIES, EARTH, MOON, MOON_DISTANCE, MOON_SPHERE } from '../data/bodies.ts';
import { MOON_SPEED, moonVectors } from './bodies.ts';
import { coast, conic, timeToRadius } from './kepler.ts';
import type { State } from './state.ts';

/** Things that end a coasting arc by themselves. */
export type CoastEventKind = 'reentry' | 'impact' | 'moon-entry' | 'moon-exit';

export interface CoastEvent {
  readonly kind: CoastEventKind;
  readonly t: number;
}

/** The smallest step when searching for the Moon, s. Only grazes shorter than this can be missed. */
const SMALLEST_SEARCH_STEP = 1;

/** The first event on a coasting path before `until`, or null when nothing happens. */
export function nextCoastEvent(state: State, until: number, moonPhase0: number): CoastEvent | null {
  const body = BODIES[state.body];
  const path = conic(body.mu, state);
  const surface = state.t + timeToRadius(path, body.radius + body.endAltitude, 'down');
  const fall: CoastEvent | null =
    surface <= until ? { kind: state.body === 'earth' ? 'reentry' : 'impact', t: surface } : null;

  if (state.body === 'moon') {
    const exit = state.t + timeToRadius(path, MOON_SPHERE, 'up');
    return exit <= until && !(fall && fall.t < exit) ? { kind: 'moon-exit', t: exit } : fall;
  }
  const entry = moonEntry(state, fall ? fall.t : until, moonPhase0);
  return entry === null ? fall : { kind: 'moon-entry', t: entry };
}

/** Kilometres between the craft and the edge of the Moon's sphere. Negative inside. */
export function distanceToMoonSphere(state: State, moonPhase0: number): number {
  const moon = moonVectors(moonPhase0, state.t);
  return Math.hypot(state.x - moon.x, state.y - moon.y) - MOON_SPHERE;
}

/**
 * When a craft coasting around Earth enters the Moon's sphere.
 *
 * The search steps forward by the time the craft would need if it flew straight at the
 * Moon at the highest speed possible there, so it can never step over an entry.
 */
function moonEntry(state: State, until: number, moonPhase0: number): number | null {
  const innerEdge = MOON_DISTANCE - MOON_SPHERE;
  const outerEdge = MOON_DISTANCE + MOON_SPHERE;
  const path = conic(EARTH.mu, state);
  if (path.apoapsis < innerEdge || path.periapsis > outerEdge) return null;

  const speedInside = Math.sqrt(
    Math.max(0, EARTH.mu * (2 / Math.max(innerEdge, path.periapsis) - path.alpha)),
  );
  const fastest = speedInside + MOON_SPEED;
  const at = (t: number): State => ({
    body: 'earth',
    t,
    ...coast(EARTH.mu, state, t - state.t),
  });

  let t = state.t;
  let gap = distanceToMoonSphere(state, moonPhase0);
  while (t < until) {
    // Close to Earth the Moon is out of reach: jump straight to where the craft can meet it.
    const here = at(t);
    if (Math.hypot(here.x, here.y) < innerEdge - 1) {
      const reach = t + timeToRadius(conic(EARTH.mu, here), innerEdge, 'up');
      if (!(reach < until)) return null;
      if (reach > t) {
        t = reach;
        gap = distanceToMoonSphere(at(t), moonPhase0);
      }
    }
    const next = Math.min(until, t + Math.max(SMALLEST_SEARCH_STEP, gap / fastest));
    const nextGap = distanceToMoonSphere(at(next), moonPhase0);
    if (gap > 0 && nextGap <= 0) {
      return firstTime(t, next, (time) => distanceToMoonSphere(at(time), moonPhase0) <= 0);
    }
    t = next;
    gap = nextGap;
  }
  return null;
}

/** Halves an interval until it finds the first moment a condition is true. It must be true at the end. */
export function firstTime(from: number, to: number, reached: (t: number) => boolean): number {
  let before = from;
  let after = to;
  for (;;) {
    const middle = (before + after) / 2;
    if (middle <= before || middle >= after) return after;
    if (reached(middle)) after = middle;
    else before = middle;
  }
}

/** What happens to a craft at this exact place, checked after every step of a burn. */
export function eventAt(state: State, moonPhase0: number): CoastEventKind | null {
  const r = Math.hypot(state.x, state.y);
  if (state.body === 'moon') {
    if (r <= MOON.radius + MOON.endAltitude) return 'impact';
    return r > MOON_SPHERE ? 'moon-exit' : null;
  }
  if (r <= EARTH.radius + EARTH.endAltitude) return 'reentry';
  if (r < MOON_DISTANCE - MOON_SPHERE) return null;
  return distanceToMoonSphere(state, moonPhase0) < 0 ? 'moon-entry' : null;
}
