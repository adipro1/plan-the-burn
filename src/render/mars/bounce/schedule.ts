import {
  type BounceAsk,
  type BounceFlight,
  type BouncePlan,
  flyBounce,
} from '../../../game/company/mars/bounce.ts';
import type { Shot } from '../voyage/Reel.ts';

/** The views of a landing on airbags, in the order in which they come. */
export type BounceBeat =
  /** Mars ahead, then on the parachute, the bags blow up, and it lets go. */
  | 'near'
  | 'hangs'
  | 'puffs'
  | 'hits'
  | 'bounces'
  | 'hops'
  | 'rolls'
  /** The bags shrink, the petals open, and what was inside looks out. */
  | 'shrinks'
  | 'opens'
  | 'rises'
  | 'gone';

export interface BounceShot extends Shot<BounceBeat> {
  /** Seconds of the flight at its start and its end. */
  readonly from: number;
  readonly to: number;
  /** m from the first contact: the middle of the ground that lies below. */
  readonly around: number;
}
export interface BounceFilm {
  readonly flight: BounceFlight;
  readonly shots: readonly BounceShot[];
  /** Second of the film at which the next question is asked, or Infinity. */
  readonly asks: number;
  readonly ask: BounceAsk | null;
}

/** Seconds that all bags need to blow up. */
export const PUFFS = 1.5;
/** A long roll is shown faster than it is. */
const ROLLS = 5;
/** s before the first contact, and m past it, where the camera on the ground begins. */
const SEEN = 1.7;
const NEAR = 6;
/** m that it still rolls when the air is let out at once. */
const SHORT = 2;

/** The film as far as the player has decided. Every view shows a piece of the calculated flight. */
export function bounceFilm(plan: BouncePlan, choices: readonly string[]): BounceFilm {
  const flight = flyBounce(plan, choices);
  const { path, times, hops, roll, next, end } = flight;
  const shots: BounceShot[] = [];
  let start = 0;
  const add = (key: BounceBeat, lasts: number, from = 0, to = from, around = 0) => {
    shots.push({ key, start, lasts, from, to, around });
    start += lasts;
  };
  add('near', 5);
  if (path.length > 0) {
    // The last question before the ground came at this moment.
    const asked = flyBounce(plan, choices.slice(0, 1)).path.at(-1)?.t ?? 0;
    add('hangs', 7, asked - 24, asked, NEAR);
    if (times.touch < Infinity) {
      const { touch } = times;
      // The camera on the ground sees it come before it hits.
      const seen = touch - SEEN;
      add('puffs', Math.max(PUFFS + 0.5, seen - asked), asked, seen, NEAR);
      const ends = hops.map((hop) => touch + hop.t + hop.lasts);
      const last = ends.at(-1) ?? touch;
      const [first = last, , third = last] = ends;
      const middle = hops.slice(0, 2).reduce((sum, { far }) => sum + far, 0);
      const stands = hops.reduce((sum, { far }) => sum + far, 0) + SHORT;
      const many = hops.length > 1;
      add('hits', first - seen + (many ? 0.5 : 0.2), seen, first + (many ? 0.5 : 0.2), NEAR);
      if (many) add('bounces', third - first - 0.5, first + 0.5, third, middle);
      if (hops.length > 3) add('hops', last - third, third, last, stands);
      if (end?.outcome === 'lost') add('gone', 7, last, last + 7, stands);
      else if (roll) {
        const lies = last + roll.lasts;
        const rests = stands - SHORT + roll.far;
        const around = roll.far > SHORT ? rests : stands;
        add('rolls', Math.min(ROLLS, roll.lasts) + 0.4, last, lies, stands);
        add('shrinks', 3.4, lies, lies, around);
        add('opens', 4.2, lies, lies, around);
        add('rises', 7, lies, lies, around);
      }
    }
  }
  // It would forget what it has shown if the clock stood right at the edge of the next view.
  return { flight, shots, asks: next ? start - 0.03 : Infinity, ask: next?.ask ?? null };
}
