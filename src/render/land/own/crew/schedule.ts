import {
  type CrewChoice,
  type CrewEnd,
  type CrewPlan,
  callsOf,
  crewChoices,
  endCrew,
  flightAway,
  flightDown,
} from '../../../../game/company/rocket/crewFlight.ts';
import type { EscapeFlight } from '../../../../sim/escape.ts';
import { type HomeFlight, homeTime } from '../../../../sim/reentry.ts';
import type { OwnFilm } from '../schedule.ts';

/** The views of a flight with people, from the morning of the launch to the way through the town. */
export type CrewBeat =
  // The morning.
  | 'dawn'
  | 'walk'
  | 'wave'
  | 'lift'
  | 'hatch'
  | 'town'
  // The escape rocket, from the pad or from a rocket that breaks.
  | 'tower'
  | 'pulled'
  | 'far'
  | 'turned'
  | 'high'
  // Up there.
  | 'quiet'
  | 'earth'
  | 'days'
  | 'trouble'
  | 'after'
  | 'waits'
  | 'round'
  // The way home.
  | 'burn'
  | 'apart'
  | 'glow'
  | 'window'
  | 'silence'
  | 'gone'
  | 'hush'
  | 'cloth'
  | 'under'
  | 'splash'
  | 'boat'
  | 'parade'
  /** Everybody by the sea at night, under the Moon that they come from. */
  | 'beach'
  /** For whoever does not come back. */
  | 'shore';

export interface CrewMoment {
  readonly key: CrewBeat;
  /** Seconds of the film. */
  readonly start: number;
  readonly lasts: number;
  /** Seconds of the flight at its start and its end. */
  readonly from: number;
  readonly to: number;
}
export interface CrewFilm {
  readonly beats: readonly CrewMoment[];
  readonly lasts: number;
  /** The way home, or the way away from a broken rocket. */
  readonly home: HomeFlight | null;
  readonly away: EscapeFlight | null;
  /** What comes of it, once everything is decided. */
  readonly end: CrewEnd | null;
  /** Seconds of the film at which the next question is asked, or Infinity. */
  readonly asks: number;
  /** Seconds of the film at which it touches the water, or Infinity. */
  readonly lands: number;
}

class Cut {
  readonly beats: CrewMoment[] = [];
  now = 0;
  add(key: CrewBeat, lasts: number, from = 0, to = from + lasts): void {
    this.beats.push({ key, start: this.now, lasts, from, to });
    this.now += lasts;
  }
  film(more: Partial<CrewFilm> = {}): CrewFilm {
    const { beats, now } = this;
    const time = more.home?.time ?? more.away?.time ?? 0;
    const last = beats.find(({ key }) => key === 'splash');
    const lands = last
      ? last.start + ((time - last.from) / (last.to - last.from)) * last.lasts
      : Infinity;
    return { beats, lasts: now, home: null, away: null, end: null, asks: Infinity, lands, ...more };
  }
}

/** From the first light to the closed hatch. The dummy is carried up without a farewell. */
export function morningFilm(crew: number): CrewFilm {
  const cut = new Cut();
  cut.add('dawn', 5.4);
  if (crew > 0) {
    cut.add('walk', 6.4);
    cut.add('wave', 5.6);
    cut.add('lift', 5.4);
  }
  cut.add('hatch', 5.4);
  cut.add('town', 5.2);
  return cut.film();
}

/** Fifteen seconds from the pad into the sea. */
export function testFilm(away: EscapeFlight): CrewFilm {
  const cut = new Cut();
  cut.add('tower', 2.4, -2.4, 0);
  const { free, opens, time } = away;
  cut.add('pulled', Math.min(4.2, free), 0, Math.min(4.2, free));
  cut.add('turned', 2.8, free - 0.5, free + 2.3);
  cut.add('cloth', 3.2, opens - 0.6, opens + 2.6);
  cut.add('splash', 4.4, time - 1.6, time + 2.8);
  return cut.film({ away });
}

/** Whether somebody did not live through it. */
const isLost = (end: CrewEnd) => end.people.some(({ fate }) => fate === 'lost');
/** Whether everybody can stand on a truck and wave. */
const isWell = (end: CrewEnd) =>
  end.people.every(({ fate }) => fate === 'fine' || fate === 'proud' || fate === 'scared');

const awayFilm = (plan: CrewPlan, away: EscapeFlight): CrewFilm => {
  const cut = new Cut();
  const end = endCrew(plan);
  const { free, opens, time, top } = away;
  const done = () => cut.film({ away, end });
  if (plan.lift.how === 'high') cut.add('high', 6, 0, 6);
  else if (plan.design.escape) {
    const from = plan.late ? 0 : -0.3;
    cut.add('pulled', 4.6, from, from + 4.6);
    cut.add('turned', 3.6, free - 0.6, free + 3);
  } else cut.add('far', 4.4, Math.min(1, top), Math.min(1, top) + 4.4);
  // What came of the people is only told after the splash, and never shown.
  if (end.outcome === 'lost' && plan.crew.length > 0) {
    cut.add('hush', 5);
    cut.add('shore', 9);
    return done();
  }
  cut.add('hush', 3.6);
  cut.add('cloth', 4, opens - 0.8, opens + 3.2);
  cut.add('splash', 6, time - 2.2, time + 3.8);
  if (plan.crew.length > 0) cut.add('boat', 6.4, time + 7, time + 13.4);
  return done();
};

/** The film as far as the player has decided. */
export function crewFilm(plan: CrewPlan, choices: readonly CrewChoice[]): CrewFilm {
  const away = flightAway(plan);
  if (away) return awayFilm(plan, away);
  const cut = new Cut();
  const dummy = plan.crew.length === 0;
  const { above, down } = callsOf(plan, choices);
  cut.add('quiet', 7.4);
  cut.add('earth', dummy ? 6 : 9);
  if (plan.days > 1) cut.add('days', 6);
  if (!dummy) {
    cut.add('trouble', 4.2);
    if (!above) return cut.film({ asks: cut.now - 0.05 });
    cut.add('after', 5);
    const next = crewChoices(plan, choices);
    if (plan.waits > 0) cut.add('waits', 4.6);
    if (!next && !down) {
      // There is no air left for the way home.
      cut.add('hush', 5);
      cut.add('shore', 9);
      return cut.film({ end: endCrew(plan, choices) });
    }
    cut.add('round', 4, -9, -5);
    if (!down) return cut.film({ asks: cut.now - 0.05 });
  } else {
    if (plan.waits > 0) cut.add('waits', 4.6);
    cut.add('round', 3, -8, -5);
  }
  const home = flightDown(plan, dummy ? null : down, true);
  const end = endCrew(plan, choices);
  const done = () => cut.film({ home, end });
  const at = (kind: Parameters<typeof homeTime>[1]) => homeTime(home, kind);
  const cutoff = at('cutoff');
  cut.add('burn', 5, 0.2, cutoff);
  cut.add('apart', 4.4, cutoff + 0.5, cutoff + 6);
  const air = home.events.findLast(({ kind }) => kind === 'air')?.t ?? 0;
  const rises = (share: number) =>
    home.samples.find(({ t, heat }) => t > air && heat >= share * home.strongestHeat)?.t ?? air;
  const [faint, warm] = [rises(0.025), rises(0.36)];
  cut.add('glow', 5.4, faint, warm);
  const [hottest, hardest, lost] = [at('hottest'), at('hardest'), at('lost')];
  if (home.end === 'burnt' || end.story === 'burnt') {
    const last = Math.min(lost, hardest);
    cut.add('window', 7.6, warm, last - 1.5);
    cut.add(dummy ? 'gone' : 'silence', 6, last - 1, last + 5);
    if (!dummy) {
      // For those who wait, it only stays quiet.
      cut.add('hush', 6);
      cut.add('shore', 9);
    }
    return done();
  }
  const middle = Math.min(hottest + 4, hardest - 2);
  cut.add('window', 9, warm, middle);
  cut.add('silence', 5, middle, hardest + 4);
  cut.add('hush', dummy ? 3 : 6.2);
  if (isLost(end)) {
    cut.add('shore', 9);
    return done();
  }
  const { time } = home;
  // The second one comes out where the first one stays tied up.
  const opens = Math.min(at('spare'), Infinity) < Infinity ? at('spare') : at('parachute');
  cut.add('cloth', 4.6, opens - 1, opens + 3.6);
  cut.add('under', 4.2, time - 16, time - 9);
  cut.add('splash', 6.2, time - 2.2, time + 4);
  if (dummy && end.story === 'fell') return done();
  cut.add('boat', 6.6, time + 7, time + 13.6);
  if (isWell(end) && end.outcome === 'success') cut.add('parade', dummy ? 7 : 11);
  return done();
}

/**
 * The climb with a capsule on top. A break is never shown twice, and the way of the capsule goes on at
 * once. In orbit the climb ends when the capsule flies alone, because from there on this film tells it.
 */
export function climbFilm(film: OwnFilm): OwnFilm {
  const kept = film.beats.filter(
    ({ key }) => key !== 'again' && key !== 'why' && key !== 'round' && key !== 'sunrise',
  );
  let start = 0;
  const beats = kept.map((one) => {
    const lasts = one.key === 'loss' ? Math.min(one.lasts, 2.4) : one.lasts;
    const to = one.key === 'loss' ? Math.min(one.to, one.from + lasts) : one.to;
    const beat = { ...one, start, lasts, to };
    start += lasts;
    return beat;
  });
  return { ...film, beats, lasts: start };
}

export function crewBeatAt(
  film: CrewFilm,
  seconds: number,
): { beat: CrewMoment; share: number; t: number } {
  const last = film.beats.at(-1);
  if (!last) throw new Error('An empty film.');
  const beat = film.beats.find(({ start, lasts }) => seconds < start + lasts) ?? last;
  const share = Math.min(1, Math.max(0, (seconds - beat.start) / beat.lasts));
  return { beat, share, t: beat.from + (beat.to - beat.from) * share };
}
