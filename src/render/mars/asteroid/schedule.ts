import type { TouchFlight } from '../../../game/company/mars/asteroid.ts';
import type { Shot } from '../voyage/Reel.ts';

/** The views of the visit, in the order in which they can come. */
export type TouchBeat =
  /** The whole heap, then the craft over it. */
  | 'near'
  /** Down to 20 m, down to the ground, and the touch itself. */
  | 'down'
  | 'close'
  | 'touch'
  | 'stays'
  /** Away again, a look into the head of the arm, and the capsule leaves for home. */
  | 'leaves'
  | 'cup'
  | 'home'
  /** Or it does not come out any more. */
  | 'sinks';

export interface TouchShot extends Shot<TouchBeat> {
  /** Seconds of the flight at its start and its end. */
  readonly from: number;
  readonly to: number;
}
/** Seconds of the flight that the touch is watched before the ground is there. */
const BEFORE = 4;

/** The film as far as the player has decided. Every view shows a piece of the calculated flight. */
export function touchShots(flight: TouchFlight): TouchShot[] {
  const { path, touches, leaves, next, end } = flight;
  const shots: TouchShot[] = [];
  let start = 0;
  const add = (key: TouchBeat, lasts: number, from: number, to: number) => {
    shots.push({ key, start, lasts, from, to });
    start += lasts;
  };
  add('near', 7, 0, 0);
  if (next?.ask === 'where') return shots;
  // Where the second question comes, the path has its first corner.
  const near = path.findLast(({ t, h }) => t < touches && h >= 19.99)?.t ?? 0;
  add('down', 6, 0, near);
  if (next?.ask === 'speed') return shots;
  add('close', 5.5, near, touches - BEFORE);
  // From here on the clock of the film is the clock of the flight.
  add('touch', BEFORE + 3, touches - BEFORE, touches + 3);
  if (!end) return shots;
  if (end.story === 'sank') {
    add('sinks', 9, touches + 3, path.at(-1)?.t ?? touches + 40);
    return shots;
  }
  add('stays', leaves - touches - 3, touches + 3, leaves);
  add('leaves', 6.5, leaves, leaves + 6.5);
  const last = path.at(-1)?.t ?? leaves;
  add('cup', 6, last, last + 6);
  if (end.grams > 0) add('home', 5, last + 60, last + 65);
  return shots;
}

/** m over the ground and m/s, straight from the calculated path. */
export function touchAt({ path }: TouchFlight, t: number): { h: number; speed: number } {
  const i = path.findIndex((one) => one.t >= t);
  const [a, b] = [path[Math.max(0, i - 1)], path[i]];
  if (i < 0 || !a || !b) return { h: path.at(-1)?.h ?? 0, speed: 0 };
  if (i === 0) return { h: b.h, speed: 0 };
  const s = (t - a.t) / Math.max(1e-6, b.t - a.t);
  return { h: a.h + (b.h - a.h) * s, speed: Math.abs(b.h - a.h) / Math.max(1e-6, b.t - a.t) };
}
