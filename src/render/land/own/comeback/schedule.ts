import {
  type ComebackChoice,
  type ComebackEnd,
  type ComebackPlan,
  endComeback,
  flightBack,
} from '../../../../game/company/rocket/comeback.ts';
import type { ReturnEventKind, ReturnFlight } from '../../../../sim/boosterReturn.ts';

/** The views of the way back, in the order in which they can come. */
export type ComebackBeat =
  /** The upper stage flies on, and this one turns round. The first question is asked here. */
  | 'parted'
  /** Back towards the coast, which only the field needs. */
  | 'back'
  /** The highest point, with the whole sea below. */
  | 'high'
  | 'entry'
  /** The air glows around it. */
  | 'fire'
  | 'gone'
  /** Down through the clouds. The second question is asked here. */
  | 'clouds'
  /** The engine lights, seen from far away. */
  | 'light'
  | 'land'
  /** Everybody runs out. */
  | 'joy'
  /** The last seconds again, slowly, and why. */
  | 'again'
  | 'after'
  /** The black stage rolls home. */
  | 'home';

export interface Beat {
  readonly key: ComebackBeat;
  /** Seconds of the film. */
  readonly start: number;
  readonly lasts: number;
  /** Seconds after the separation at its start and its end. */
  readonly from: number;
  readonly to: number;
}
export interface ComebackFilm {
  readonly beats: readonly Beat[];
  readonly lasts: number;
  readonly flight: ReturnFlight;
  /** What comes of it, once every question has its answer. */
  readonly end: ComebackEnd | null;
  /** Seconds of the film at which the next question is asked, or Infinity. */
  readonly asks: number;
  /** Seconds of the film at which it touches down, or Infinity. */
  readonly lands: number;
}

/** km at which the view through the clouds begins, and seconds that it lasts. */
const CLOUDS = 4.3;
const FALLS = 5.4;
/** So many seconds before the touchdown the view changes to the place itself. */
const NEAR = 3.4;

/** The film as far as the player has decided. */
export function comebackFilm(plan: ComebackPlan, choice: ComebackChoice): ComebackFilm {
  const flight = flightBack(plan, choice, true);
  const beats: Beat[] = [];
  let start = 0;
  const add = (key: ComebackBeat, lasts: number, from: number, to: number) => {
    beats.push({ key, start, lasts, from, to });
    start += lasts;
  };
  const { time, events, samples } = flight;
  const at = (kind: ReturnEventKind) => events.find((one) => one.kind === kind)?.t;
  const done = (asks = Infinity): ComebackFilm => {
    const land = beats.find(({ key }) => key === 'land');
    return {
      beats,
      lasts: start,
      flight,
      end: asks === Infinity ? endComeback(plan, choice) : null,
      asks,
      lands: land
        ? land.start + ((time - land.from) / (land.to - land.from)) * land.lasts
        : Infinity,
    };
  };
  add('parted', 5.2, 0.4, 9);
  if (!choice.place && plan.places.length > 1) return done(start - 0.05);
  const [back, off] = [at('back'), at('back-off')];
  if (back !== undefined && off !== undefined) add('back', 4.4, back - 1, off - 0.5);
  const highest = at('highest') ?? 60;
  add('high', 4, highest - 12, highest + 12);
  const low = samples.find(({ t, altitude }) => t > highest && altitude < CLOUDS)?.t ?? time - 20;
  const entry = at('entry') ?? low - 80;
  const brakes = at('entry-off') ?? entry + 6;
  const hottest = Math.min(at('hottest') ?? brakes + 15, low - 14);
  add('entry', 5, entry - 1.6, brakes + 1.2);
  if (flight.end === 'burnt') {
    add('fire', 3.6, brakes + 1.2, time - 1);
    add('gone', 7, time - 1, time + 6);
    return done();
  }
  add('fire', 3.8, Math.min(brakes + 1.2, hottest - 4), hottest + 3);
  add('clouds', FALLS, low, low + FALLS);
  if (!choice.end) return done(start - 0.05);
  const lit = Math.min(at('landing') ?? time - 7, time - NEAR - 2.4);
  const from = Math.max(low + FALLS, lit - 1.3);
  add('light', Math.min(6, time - NEAR - from), from, time - NEAR);
  const end = endComeback(plan, choice);
  add('land', NEAR + 5, time - NEAR, time + 5);
  if (end.outcome === 'lost') {
    // Where it burst at once, the reason lies before that.
    const burst = end.story === 'fast' || end.story === 'dark' || end.story === 'dry';
    if (burst) add('again', 6, time - 1.7, time + 0.3);
    else add('again', 7, time - 1.1, time + 2.2);
    add('after', 5, time + 14, time + 19);
  } else {
    add('joy', 6, time + 20, time + 26);
    add('home', 5.6, time + 60, time + 65.6);
  }
  return done();
}

export function beatAt(
  film: ComebackFilm,
  seconds: number,
): { beat: Beat; share: number; t: number } {
  const last = film.beats.at(-1);
  if (!last) throw new Error('An empty film.');
  const beat = film.beats.find(({ start, lasts }) => seconds < start + lasts) ?? last;
  const share = Math.min(1, Math.max(0, (seconds - beat.start) / beat.lasts));
  return { beat, share, t: beat.from + (beat.to - beat.from) * share };
}
