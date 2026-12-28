import type { EngineFiring } from '../../../game/company/rocket/hangar.ts';

/**
 * The film of a firing on the stand as a plan, from its result alone. The clock on the screen shows
 * the real seconds of the firing. In the middle it runs faster than a watch. Nothing here draws, so
 * that tests can read it.
 */
export type FiringKey =
  | 'watch'
  | 'light'
  | 'roar'
  | 'near'
  | 'cough'
  | 'button'
  | 'calm'
  | 'bang'
  | 'again'
  | 'after'
  | 'wreck';

export interface FiringBeat {
  readonly key: FiringKey;
  /** Seconds of the film. */
  readonly start: number;
  readonly lasts: number;
  /** Seconds since the ignition. */
  readonly from: number;
  readonly to: number;
}

export interface FiringFilm {
  readonly beats: readonly FiringBeat[];
  readonly lasts: number;
  readonly end: EngineFiring['end'];
  /** Seconds after the ignition at which the engines stop, by plan, by hand or by themselves. */
  readonly at: number;
}

/** The count begins here, s. */
export const COUNT = -3;
/** From the ignition to full thrust, s. */
export const RISES = 0.9;
/** A blown engine is seen for this long before it goes, s. */
const DOUBT = 0.45;
/** The engines cough for this long before somebody has reached the button, s. */
export const COUGHS = 1.5;

export function firingFilm({ end, at }: Pick<EngineFiring, 'end' | 'at'>): FiringFilm {
  const beats: FiringBeat[] = [];
  let now = COUNT;
  const add = (key: FiringKey, lasts: number, to: number, from = now) => {
    const last = beats.at(-1);
    beats.push({ key, lasts, from, to, start: last ? last.start + last.lasts : 0 });
    now = to;
  };
  add('watch', 2, -0.8);
  // What decides begins here. An early fault leaves little time to get used to the noise.
  const turns = at - (end === 'clean' ? 1.1 : end === 'found' ? COUGHS : DOUBT);
  add('light', Math.min(2.4, turns + 0.8), Math.min(1.6, turns));
  const rest = turns - now;
  if (rest > 4) {
    add('roar', 1.8, now + rest * 0.45);
    add('near', 1.7, turns);
  } else if (rest > 0.6) add('roar', Math.min(2.6, rest), turns);
  else if (rest > 0) {
    // Too short for a view of its own.
    const last = beats.pop();
    if (last) add('light', last.lasts + rest, turns, last.from);
  }
  if (end === 'clean') add('calm', 4.2, at + 3.1);
  else if (end === 'found') {
    add('cough', 1.1, at - COUGHS + 1.1);
    add('button', 1.3, at + 0.75);
    add('calm', 2.6, at + 3.35);
  } else {
    add('bang', 2.7, at + 2.7 - DOUBT);
    add('again', 2.2, at + 0.5, at - 0.12);
    add('after', 1.9, at + 6.9, at + 5);
    add('wreck', 2.1, at + 12.1, at + 10);
  }
  const last = beats.at(-1);
  return { beats, lasts: last ? last.start + last.lasts : 0, end, at };
}

export interface FiringMoment {
  readonly beat: FiringBeat;
  readonly index: number;
  /** 0 to 1 over the view. */
  readonly share: number;
  /** Seconds since the ignition. */
  readonly t: number;
  /** Seconds that smoke and steam have had since the ignition: they never run faster than a watch. */
  readonly air: number;
  /** When the engines stopped, in the same time, or Infinity. */
  readonly off: number;
}

export function firingMoment(film: FiringFilm, seconds: number): FiringMoment {
  const { beats, at } = film;
  let index = 0;
  while (index + 1 < beats.length && (beats[index + 1]?.start ?? Infinity) <= seconds) index++;
  const beat = beats[index];
  if (!beat) throw new Error('A film without views.');
  const share = Math.min(1, Math.max(0, (seconds - beat.start) / beat.lasts));
  const t = beat.from + (beat.to - beat.from) * share;
  const off = airOf(film, at);
  return { beat, index, share, t, air: t > at ? off + t - at : airOf(film, t), off };
}

/** The time of the smoke at this second of the firing: the time that the film has taken for it. */
function airOf({ beats }: FiringFilm, t: number): number {
  let air = 0;
  for (const { key, from, to, lasts } of beats) {
    if (key === 'again' || t <= from) break;
    const begins = Math.max(0, from);
    if (to > begins && t > begins) air += ((Math.min(t, to) - begins) / (to - from)) * lasts;
  }
  return t < 0 ? t : air;
}

/** How strongly the engines burn, as a share of their thrust. `rough` shakes between -1 and 1. */
export function thrustAt(
  { end, at }: Pick<FiringFilm, 'end' | 'at'>,
  t: number,
  full: number,
  rough: number,
): number {
  if (t <= 0) return 0;
  const rises = Math.min(1, t / RISES);
  const up = rises * rises * (3 - 2 * rises);
  if (t >= at) {
    if (end === 'exploded') return 0;
    // By plan it fades. The red button closes the valves at once.
    const fades = end === 'clean' ? 0.9 : 0.35;
    return full * Math.max(0, 1 - (t - at) / fades) ** 1.6;
  }
  let power = full * up * (1 + 0.012 * rough);
  if (end === 'found' && t > at - COUGHS) {
    const s = Math.min(1, (t - at + COUGHS) / 0.5);
    power *= 1 - s * (0.3 + 0.24 * rough);
  }
  if (end === 'exploded' && t > at - DOUBT) power *= 1 + 0.12 * rough;
  return power;
}

/** The button for the impatient leads to the moment that decides, and from there to the end. */
export function skipFiring(film: FiringFilm, seconds: number): number {
  const wanted = film.beats.find(({ key }) => ['cough', 'bang', 'calm'].includes(key))?.start ?? 0;
  return seconds < wanted - 0.5 ? wanted : film.lasts;
}
