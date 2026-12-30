import {
  type MarsAsk,
  type MarsChoice,
  type MarsFlight,
  type MarsPlan,
  flyMars,
} from '../../game/company/rocket/mars.ts';

/** The views of a landing on Mars, in the order in which they can come. */
export type MarsBeat =
  /** Mars grows, the craft reaches the air, burns, and gets slower. */
  | 'near'
  | 'edge'
  | 'fire'
  | 'slower'
  /** On the parachute: it opens, something holds, the shield falls, the ground comes closer. */
  | 'opens'
  | 'twist'
  | 'held'
  | 'drops'
  | 'hang'
  /** The crane falls out of its shell and flies to its place. */
  | 'leaves'
  | 'fly'
  | 'hover'
  | 'move'
  | 'sink'
  | 'ropes'
  | 'calm'
  | 'touch'
  /** It stands, or what is left of it. */
  | 'still'
  | 'photo'
  | 'gone';

export interface MarsView {
  readonly key: MarsBeat;
  /** Seconds of the film. */
  readonly start: number;
  readonly lasts: number;
  /** Seconds of the flight at its start and its end. */
  readonly from: number;
  readonly to: number;
  /** Which of the landing places lies below. */
  readonly spot: number;
}
export interface MarsFilm {
  readonly beats: readonly MarsView[];
  readonly lasts: number;
  readonly flight: MarsFlight;
  /** Seconds of the film at which the next question is asked, or Infinity. */
  readonly asks: number;
  readonly ask: MarsAsk | null;
  /** Seconds of the film at which it touches the ground, or Infinity. */
  readonly lands: number;
}

/** Seconds after the contact that the last view of it goes on, and those of a crash. */
const AFTER = 6;
const WRECK = 6.5;

/** The film as far as the player has decided. Every view shows a piece of the calculated flight. */
export function marsFilm(
  plan: MarsPlan,
  choices: readonly MarsChoice[],
  flight: MarsFlight = flyMars(plan, choices),
): MarsFilm {
  const { path, parts, next, end, times } = flight;
  const beats: MarsView[] = [];
  let start = 0;
  let spot = 0;
  let lands = Infinity;
  const add = (key: MarsBeat, lasts: number, from = 0, to = from) => {
    beats.push({ key, start, lasts, from, to, spot });
    start += lasts;
  };
  add('near', 7);
  const hottest = path.reduce((most, one) => (one.heat > most.heat ? one : most), {
    t: 0,
    heat: 0,
  }).t;
  let entered = false;
  let dropped = false;
  parts.forEach(({ key, from, to }, i) => {
    const final = end !== null && i === parts.length - 1;
    const long = to - from;
    if (final && end.outcome === 'lost') {
      // It comes down too fast to watch more of it.
      const seen = Math.min(3.5, long);
      if (long > 9)
        add(
          key === 'ropes' ? 'ropes' : key === 'fall' ? 'fly' : 'hang',
          5,
          Math.max(from, to - 24),
          to - seen,
        );
      add('gone', seen + WRECK, to - seen, to + WRECK);
      lands = start - WRECK;
      return;
    }
    if (key === 'enter') {
      if (!entered) {
        add('edge', 4.5, hottest - 62, hottest - 34);
        add('fire', 8, hottest - 24, hottest + 22);
        add('slower', 4.5, to - 9, to);
        entered = true;
      } else if (long > 0.6) add('slower', Math.min(4, long), Math.max(from, to - 9), to);
    } else if (key === 'open') add('opens', long, from, to);
    else if (key === 'twist') add('twist', Math.min(7, long), from, to);
    else if (key === 'free') add('held', Math.min(8, long), from, to);
    else if (key === 'hang') {
      const falls = times.bare >= from - 4 && times.bare < to - 6 && !dropped;
      const after = falls ? from + 5.5 : from;
      if (falls) add('drops', 5.5, from, after);
      dropped = true;
      if (to - after > 1) add('hang', 6.5, Math.max(after, to - 26), to);
    } else if (key === 'fly') {
      add('leaves', 4.5, from, from + 4.5);
      add('fly', 8, from + 4.5, to);
    } else if (key === 'hover') add('hover', 3, from, to);
    else if (key === 'move') {
      add('move', 5.5, from, to);
      // The ground around the next place is there from the next view on.
      spot += 1;
    } else if (key === 'sink') add('sink', 5, from, to);
    else if (key === 'calm') add('calm', 6, from, to);
    else if (key === 'ropes' && !final) add('ropes', 5, from, to);
    else if (final) {
      // The last seconds are as long as they are.
      if (long > 9) add('ropes', 6.5, from, to - 7);
      add('touch', 7 + AFTER, Math.max(from, to - 7), Math.max(from, to - 7) + 7 + AFTER);
      lands = start - 7 - AFTER + Math.min(7, long);
    }
  });
  if (end && end.outcome !== 'lost') {
    const last = path.at(-1)?.t ?? 0;
    add('still', 6.5, last + 20, last + 26.5);
    add('photo', 5, last + 60, last + 65);
  }
  return {
    beats,
    lasts: start,
    flight,
    asks: next ? start - 0.03 : Infinity,
    ask: next?.ask ?? null,
    lands,
  };
}

/** What is on the screen at a second of the film. */
export function marsBeatAt(
  film: MarsFilm,
  seconds: number,
): { readonly beat: MarsView; readonly share: number; readonly t: number } {
  const beat = film.beats.findLast(({ start }) => start <= seconds) ?? film.beats[0];
  if (!beat) throw new Error('A film without a view.');
  const share = Math.min(1, Math.max(0, (seconds - beat.start) / beat.lasts));
  return { beat, share, t: beat.from + share * (beat.to - beat.from) };
}
