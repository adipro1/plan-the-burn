import type { HomeChoice, HomePlan } from '../../../../game/company/rocket/home.ts';
import { endHome, flightHome } from '../../../../game/company/rocket/home.ts';
import { type HomeFlight, homeTime } from '../../../../sim/reentry.ts';

/** The views of the way home, in the order in which they can come. */
export type HomeBeat =
  /** Over the dark side of the Earth. The first question is asked here. */
  | 'night'
  | 'burn'
  | 'apart'
  | 'glow'
  /** It came back out of the air. */
  | 'out'
  | 'around'
  | 'window'
  /** The fire is at its hottest, and no radio comes through. */
  | 'silence'
  | 'gone'
  | 'blue'
  /** The parachute comes out, but only half of it opens. The second question is asked here. */
  | 'bang'
  | 'knife'
  | 'opens'
  | 'stuck'
  | 'under'
  | 'splash'
  | 'cheer'
  /** Nobody is there. */
  | 'lone'
  | 'field'
  | 'visit'
  | 'drift';

export interface Beat {
  readonly key: HomeBeat;
  /** Seconds of the film. */
  readonly start: number;
  readonly lasts: number;
  /** Seconds of the flight at its start and its end. */
  readonly from: number;
  readonly to: number;
}
export interface HomeFilm {
  readonly beats: readonly Beat[];
  readonly lasts: number;
  readonly flight: HomeFlight;
  /** Seconds of the film at which the next question is asked, or Infinity. */
  readonly asks: number;
  /** Seconds of the film at which it touches the water or the ground, or Infinity. */
  readonly lands: number;
}

/** Before the burn there is time to look around, s. */
const BEFORE = 5;
/** The question stands so long after the bang, s. */
const HALF = 3.6;

/** The film as far as the player has decided. `land` says that it comes down on dry ground. */
export function homeFilm(plan: HomePlan, choice: HomeChoice, land: boolean): HomeFilm {
  const flight = flightHome(plan, choice, true);
  const beats: Beat[] = [];
  let start = 0;
  const add = (key: HomeBeat, lasts: number, from: number, to: number) => {
    beats.push({ key, start, lasts, from, to });
    start += lasts;
  };
  const at = (kind: Parameters<typeof homeTime>[1]) => homeTime(flight, kind);
  const done = (asks = Infinity): HomeFilm => {
    const last = beats.find(({ key }) => key === 'splash' || key === 'field');
    return {
      beats,
      lasts: start,
      flight,
      asks,
      lands: last
        ? last.start + ((flight.time - last.from) / (last.to - last.from)) * last.lasts
        : Infinity,
    };
  };
  add('night', BEFORE, -BEFORE, 0);
  if (!choice.way) return done(BEFORE - 0.05);
  const cutoff = at('cutoff');
  add('burn', 5, 0.2, cutoff);
  add('apart', 4.4, cutoff + 0.5, cutoff + 6);
  const out = at('out');
  const last = flight.events.findLast(({ kind }) => kind === 'air')?.t ?? Infinity;
  if (out < Infinity) {
    const low = lowest(flight, at('air'), out);
    add('glow', 5.4, low - (low - at('air')) * 0.8, low + 40);
    const high = Math.min(flight.time, last);
    add('out', 5.4, low + (out - low) * 0.5, Math.min(high, out + 500));
    if (flight.end === 'adrift') {
      add('drift', 7, high - 40, high);
      return done();
    }
  } else if (flight.end === 'adrift') {
    // It never even touched the air.
    add('drift', 9, flight.time - 60, flight.time);
    return done();
  }
  const { strongestHeat } = flight;
  const rises = (share: number) =>
    flight.samples.find(({ t, heat }) => t > last && heat >= share * strongestHeat)?.t ?? last;
  const [hottest, hardest, lost] = [at('hottest'), at('hardest'), at('lost')];
  const [faint, warm] = [rises(0.025), rises(0.36)];
  add('glow', out < Infinity ? 3.4 : 5.6, faint, warm);
  if (flight.end === 'burnt') {
    add('window', 7.6, warm, lost - 1.5);
    add('gone', 7, lost - 1, lost + 6);
    return done();
  }
  // Most of the way through the fire is seen from inside.
  const middle = Math.min(hottest + 4, hardest - 2);
  add('window', 8.6, warm, middle);
  add('silence', 5.2, middle, hardest + 5);
  const opens = at('parachute');
  add('blue', 4.2, opens - 42, opens - 9);
  add('bang', 1 + HALF, opens - 1, opens + HALF);
  if (!choice.line) return done(start - 0.05);
  const { time } = flight;
  if (choice.line === 'cut') add('knife', 6.4, at('cut') - 0.9, at('spare') + 6.6);
  else if (plan.held === null) add('stuck', 4.6, time - 34, time - 27);
  else add('opens', 5.4, opens + plan.held - 1.2, opens + plan.held + 7.6);
  add('under', 4.2, time - 17, time - 10);
  if (land) {
    add('field', 6.4, time - 2.2, time + 4.2);
    add('visit', 5.6, time + 4, time + 9.6);
  } else {
    add('splash', 6.2, time - 2.2, time + 4);
    const { story } = endHome(plan, choice);
    if (story === 'far') add('lone', 7.5, time + 7, time + 14.5);
    else add('cheer', 6, time + 7, time + 13);
  }
  return done();
}

/** The moment at which it is closest to the ground between two others. */
function lowest(flight: HomeFlight, from: number, to: number): number {
  let [best, at] = [Infinity, from];
  for (const { t, altitude } of flight.samples)
    if (t >= from && t <= to && altitude < best) [best, at] = [altitude, t];
  return at;
}

export function beatAt(film: HomeFilm, seconds: number): { beat: Beat; share: number; t: number } {
  const last = film.beats.at(-1);
  if (!last) throw new Error('An empty film.');
  const beat = film.beats.find(({ start, lasts }) => seconds < start + lasts) ?? last;
  const share = Math.min(1, Math.max(0, (seconds - beat.start) / beat.lasts));
  return { beat, share, t: beat.from + (beat.to - beat.from) * share };
}
