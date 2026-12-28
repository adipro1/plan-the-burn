import {
  type MoonwalkAsk,
  type MoonwalkChoice,
  type MoonwalkEnd,
  type MoonwalkPlan,
  endMoonwalk,
  flyMoonwalk,
  landingPlan,
  wayHome,
} from '../../../game/company/rocket/moonwalk.ts';
import {
  type MoonFlight,
  type MoonPlan,
  type MoonSite,
  flyMoon,
} from '../../../game/company/rocket/moon.ts';
import { homeTime } from '../../../sim/reentry.ts';
import type { CrewBeat, CrewFilm, CrewMoment } from '../../land/own/crew/schedule.ts';
import { CLIMB, STEP } from './Climb.ts';
import { type Beat, type MoonBeat, type MoonFilm, moonFilm } from '../schedule.ts';

/** The way to the Moon and the days there, as far as it is decided. */
export interface WalkFilm {
  readonly plan: MoonPlan;
  readonly film: MoonFilm;
  /** The question at its end, or null if the way home comes next. */
  readonly ask: MoonwalkAsk | null;
}

/** Views of the landing that only the robot needs, or that this film shows in its own way. */
const LEFT_OUT: ReadonlySet<MoonBeat> = new Set(['away', 'near', 'behind', 'photo', 'round']);

/** From the meeting over the Earth to the way home. It waits wherever somebody has to decide. */
export function walkFilm(plan: MoonwalkPlan, choices: readonly MoonwalkChoice[]): WalkFilm {
  const state = flyMoonwalk(plan, choices);
  const pair = state.pair.length > 0 ? state.pair : plan.crew.slice(0, 2);
  const { moon } = landingPlan(plan, pair);
  const flight: MoonFlight = state.landing?.flight ?? state.flight ?? flyMoon(moon, []);
  const beats: Beat[] = [];
  let start = 0;
  let lands = Infinity;
  let stops = Infinity;
  const add = (key: MoonBeat, lasts: number) => {
    beats.push({ key, start, lasts, from: 0, to: lasts, spot: flight.spot });
    start += lasts;
  };
  const cut = (): WalkFilm => {
    const ask = state.next?.ask ?? null;
    return {
      plan: moon,
      ask,
      film: {
        beats,
        flight,
        lasts: start,
        asks: ask === null ? Infinity : start - 0.03,
        ask: null,
        lands,
        stops,
        stays: state.stays?.person ?? null,
      },
    };
  };
  add('meet', 11);
  if (!state.dock) return cut();
  add('joined', 7);
  if (state.went === null) return cut();
  if (!state.went) {
    add('turned', 6);
    return cut();
  }
  add('leave', 5.5);
  add('small', 5.5);
  add('smaller', 9);
  add('smallest', 8);
  add('moon', 7);
  add('lunar', 6);
  add('above', 3.4);
  if (!state.stays) return cut();
  add('part', 10);
  if (!state.looked) {
    // The landing itself is the film of the robot, with another craft and other words.
    const down = moonFilm(moon, state.said, flight);
    const offset = start;
    let skipped = 0;
    for (const beat of down.beats) {
      if (LEFT_OUT.has(beat.key)) {
        skipped += beat.lasts;
        continue;
      }
      beats.push({ ...beat, start });
      start += beat.lasts;
    }
    // Everything that is left out before the contact lies at the beginning.
    const before = down.beats
      .filter(({ key, start: at }) => LEFT_OUT.has(key) && at < down.lands)
      .reduce((sum, { lasts }) => sum + lasts, 0);
    if (down.lands < Infinity) lands = offset + down.lands - Math.min(before, skipped);
    ({ stops } = down);
    if (!state.landing) return cut();
  }
  if (state.landing?.gone) {
    add('quiet', 15);
    return cut();
  }
  const { landing } = state;
  const stood =
    landing && !landing.pulled && !landing.gone && landing.flight.end?.story !== 'aborted';
  if (stood) {
    if (!state.first) return cut();
    add('rung', CLIMB);
    if (state.words === null) return cut();
    add('step', STEP);
    add('said', 9);
    add('two', 8);
    add('flag', 9);
    add('stand', 6);
    add('portrait', 5.5);
    add('looks', 11);
    if (!state.errand) return cut();
    add(state.errand.key, 10);
    add('leaving', 6);
    if (!state.lift) return cut();
    add('rise', 10);
    add('up', 5);
  }
  if (!state.looked) add('found', 10);
  add('homeward', 8);
  add('growing', 7);
  return cut();
}

/** Only the photo, for whoever has not kept it. */
export function photoFilm(plan: MoonwalkPlan, site: MoonSite): WalkFilm {
  const { moon } = landingPlan(plan, plan.crew.slice(0, 2));
  const flight: MoonFlight = { ...flyMoon(moon, []), site, spot: 0 };
  const beats: Beat[] = [{ key: 'portrait', start: 0, lasts: 5.5, from: 0, to: 5.5, spot: 0 }];
  const film = { beats, flight, lasts: 5.5, asks: Infinity, ask: null, lands: -1, stops: 0 };
  return { plan: moon, film, ask: null };
}

/** Through the air with the calculated flight, into the sea, and to those who wait. */
export function shoreFilm(plan: MoonwalkPlan, choices: readonly MoonwalkChoice[]): CrewFilm {
  const { down, went } = flyMoonwalk(plan, choices);
  const end = endMoonwalk(plan, choices);
  const home = wayHome(plan, down ?? 'well', went ?? false, true);
  const beats: CrewMoment[] = [];
  let now = 0;
  const add = (key: CrewBeat, lasts: number, from = 0, to = from + lasts) => {
    beats.push({ key, start: now, lasts, from, to });
    now += lasts;
  };
  const lost = lostAtSea(end);
  const at = (kind: Parameters<typeof homeTime>[1]) => homeTime(home, kind);
  const air = home.events.findLast(({ kind }) => kind === 'air')?.t ?? 0;
  const rises = (share: number) =>
    home.samples.find(({ t, heat }) => t > air && heat >= share * home.strongestHeat)?.t ?? air;
  let lands = Infinity;
  if (end.home !== 'air') {
    const [faint, warm] = [rises(0.02), rises(0.3)];
    const [hottest, hardest] = [at('hottest'), at('hardest')];
    add('glow', 6, faint, warm);
    const middle = Math.max(warm + 4, Math.min(hottest + 4, hardest - 1));
    add('window', 9, warm, middle);
    add('silence', 6, middle, Math.max(middle + 4, hardest + 4));
  }
  add('hush', 6.5);
  if (lost) add('shore', 11);
  else {
    const { time } = home;
    const opens = Math.min(at('spare'), Infinity) < Infinity ? at('spare') : at('parachute');
    add('cloth', 5, opens - 1, opens + 4);
    add('splash', 6.5, time - 2.4, time + 4.1);
    lands = now - 4.1;
    add('boat', 6.5, time + 7, time + 13.5);
    add('beach', end.story === 'alone' ? 10 : 15);
  }
  return { beats, lasts: now, home, away: null, end: null, asks: Infinity, lands };
}
/** Whoever came back from the Moon did not come out of the sea. */
export const lostAtSea = ({ story, people, stays }: MoonwalkEnd): boolean =>
  people.some(({ person, fate }) => fate === 'lost' && (story !== 'alone' || person === stays));
