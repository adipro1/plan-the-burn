import { PLACES, type Place } from '../../../game/company/europa/tour.ts';
import { type Pass, passAt } from '../../mars/voyage/pass.ts';

/** km³/s² and km. */
export const EUROPA = { mu: 3202.7, radius: 1560.8 } as const;
export const GANYMEDE = { mu: 9887.8, radius: 2634.1 } as const;
/** km over the ground at the lowest point: a usual dive, a low one, and the last. */
export const HEIGHTS = { high: 100, low: 25, last: 10 } as const;
/** km/s there. */
const FAST = 4.5;

/** The exact way past Europa. Lowest at 0 s, straight up from the middle, and flying to +x. */
export const flyby = (height: number): Pass => ({
  mu: EUROPA.mu,
  radius: EUROPA.radius,
  low: EUROPA.radius + height,
  before: FAST,
  after: FAST,
  burns: 1,
});
export { type Pass, passAt };

/**
 * How high Jupiter stands over a place, radians. Europa always shows it the same side, so it never
 * rises or sets there. Our way may come from anywhere, so here it always comes towards Jupiter.
 */
export function jupiterOver(place: Place): number {
  const [north, east] = PLACES[place].at;
  const turn = Math.PI / 180;
  return Math.asin(Math.cos(north * turn) * Math.cos(east * turn));
}

/** A soft line through places that says also how steep it is there. */
export interface Knot {
  /** Second of the film, second of the flight, and seconds of flight for one of film. */
  readonly at: number;
  readonly t: number;
  readonly fast: number;
}
/** Asked in every picture, so it makes nothing new. */
export function through(knots: readonly Knot[], at: number): number {
  let a: Knot | undefined;
  for (const b of knots) {
    if (b.at > at) {
      if (!a) return b.t;
      const long = b.at - a.at;
      const s = (at - a.at) / long;
      const s2 = s * s;
      const s3 = s2 * s;
      return (
        (2 * s3 - 3 * s2 + 1) * a.t +
        (s3 - 2 * s2 + s) * long * a.fast +
        (3 * s2 - 2 * s3) * b.t +
        (s3 - s2) * long * b.fast
      );
    }
    a = b;
  }
  return a ? a.t + a.fast * (at - a.at) : 0;
}
