import { EARTH } from '../../../data/bodies.ts';
import {
  LOWEST_ORBIT,
  type RocketEvent,
  type RocketFlight,
  type RocketGoal,
} from '../../../sim/rocketAscent.ts';
import type { Vectors } from '../../../sim/state.ts';
import {
  type Beat,
  type BeatKey,
  EDGE,
  IGNITION,
  type Loss,
  type OwnFilm,
  type Reason,
  heightAt,
  ownFilm,
  when,
} from './schedule.ts';

/**
 * The film of a flight that wants to go round the Earth. Whatever happens on the way has a view at
 * its own pace, and time runs faster in between. Like the short films it follows from the
 * calculated flight alone.
 */

/** Above this the round Earth is the background, and below it the land, km. */
const HIGH = 14;
/** The payload is let go so long after the engine has stopped, s. */
export const RELEASE = 8;
/** Higher than this, a round of the Earth takes longer than a film can show, km. */
const LOW = 900;
/** The film is not longer than this if its quiet parts can help it, s. */
const LONGEST = 74;
const QUIET: ReadonlySet<BeatKey> = new Set([
  'beside',
  'climb',
  'thin',
  'up',
  'push',
  'coast',
  'round',
  'proud',
]);
/** An angle from the pad at which the Sun rises, if nobody says a better one. */
const DAWN = 5.2;

interface Scene {
  readonly key: BeatKey;
  readonly from: number;
  readonly to: number;
  readonly lasts: number;
}
type Draft = Omit<Beat, 'start'>;

/** The film that belongs to a flight. `dawn` is how far from the pad the Sun comes up, rad. */
export const filmOf = (flight: RocketFlight, goal: RocketGoal, dawn = DAWN): OwnFilm =>
  goal.kind === 'height' || flight.end === 'no-liftoff' || flight.end === 'tipped-over'
    ? ownFilm(flight)
    : orbitFilm(flight, goal, dawn);

/** The failures with their times, in the order of the flight. */
export const failuresOf = ({ failures, events }: RocketFlight) => {
  const times = events.filter(({ kind }) => kind === 'failure');
  return failures.map((one, i) => ({ ...one, t: times[i]?.t ?? Infinity }));
};

/** Why it did not get where it should. A failure that it survived is no reason. */
export function reasonOf(flight: RocketFlight): Reason | null {
  if (flight.end === 'orbit' && flight.delivered) return null;
  if (flight.end === 'broke-up') return 'air';
  return flight.failures.at(-1)?.kind ?? 'fuel';
}

function orbitFilm(flight: RocketFlight, goal: RocketGoal, dawn: number): OwnFilm {
  const { end, time, events, orbit } = flight;
  const lost: Loss | null = end === 'exploded' || end === 'broke-up' ? end : null;
  const drafts: Draft[] = [];
  let now = -5.2;
  const go = (key: BeatKey, lasts: number, to: number, space = true, bend = 0) => {
    if (to < now) return;
    drafts.push({ key, lasts, from: now, to, space, bend });
    now = to;
  };
  /** A look back at a moment that is over. */
  const back = (key: BeatKey, lasts: number, from: number, to: number) =>
    drafts.push({ key, lasts, from, to, space: heightAt(flight, from) > HIGH, bend: 0 });
  const done = (more: Partial<OwnFilm> = {}): OwnFilm => {
    let start = 0;
    // A flight with many stations hurries through what lies between them.
    const all = drafts.reduce((sum, { lasts }) => sum + lasts, 0);
    const quiet = drafts.reduce((sum, { key, lasts }) => sum + (QUIET.has(key) ? lasts : 0), 0);
    const pace = Math.max(0.55, Math.min(1, 1 - (all - LONGEST) / Math.max(1, quiet)));
    const beats = drafts.map((one) => {
      const beat = { ...one, lasts: one.lasts * (QUIET.has(one.key) ? pace : 1), start };
      start += beat.lasts;
      return beat;
    });
    return {
      beats,
      lasts: start,
      ignition: IGNITION,
      lossAt: Infinity,
      loss: null,
      cutoff: last,
      spaceAt,
      opens: Infinity,
      why: reasonOf(flight),
      ...more,
    };
  };

  const high = when(flight, 0, (altitude) => altitude >= HIGH);
  const spaceAt =
    flight.highest > EDGE ? when(flight, 0, (altitude) => altitude >= EDGE) : Infinity;
  /** The last time that an engine stops. */
  const stops = events.filter(({ kind }) => kind === 'burnout' || kind === 'cutoff');
  const last = lost ? time : (stops.at(-1)?.t ?? time);
  const failures = failuresOf(flight);

  go('count', 3.1, -2.1, false);
  if (lost && time < 3) {
    go('ignite', 2.1 + time, time, false);
  } else {
    go('ignite', 3.7, 1.6, false);
    if (lost && time < 11) go('away', Math.max(1.4, time - 1.6), time, false);
    else go('away', 4.7, 8.2, false);
  }

  const scenes = scenesOf(flight, failures, last, spaceAt).filter(({ from }) => from < time - 0.5);
  /** Fills the way to the next view. */
  const travel = (to: number) => {
    if (now < high - 0.5) {
      const until = to - high < 2 ? to : Math.min(to, high);
      const first = !drafts.some(({ key }) => key === 'beside');
      if (first && until - now > 16) {
        go('beside', 3.8, now + (until - now) * 0.4, false, 0.3);
        go('climb', 3.5, until, false, 0.2);
      } else if (until - now > 1) go(first ? 'beside' : 'climb', 2.8, until, false, 0.2);
    }
    const left = to - now;
    if (left < 1.6) return;
    const burns = flight.samples.find(({ t }) => t >= now + left / 2)?.phase === 'burn';
    if (!drafts.some(({ key }) => key === 'split' || key === 'jam'))
      go('thin', Math.min(3.7, 1.8 + left * 0.025), to, true, 0.25);
    else if (!burns) go('coast', Math.min(4.2, 2 + left * 0.01), to, true, -0.2);
    else if (left > 45) go('push', Math.min(4.7, 2.8 + left * 0.012), to, true, 0.3);
    else go('up', Math.min(2, 1 + left * 0.04), to);
  };
  for (const { key, from, to, lasts } of scenes) {
    if (to <= now + 0.6) continue;
    if (from > now) travel(from);
    // Two things that happen at almost the same time share one view after the other.
    const seen = Math.min(1, (to - Math.max(from, now)) / (to - from));
    go(key, Math.max(1.6, lasts * seen), Math.min(to, time), heightAt(flight, now) > HIGH);
  }

  if (lost) {
    travel(time);
    const latest = drafts.at(-1);
    if (latest) drafts[drafts.length - 1] = { ...latest, to: time, bend: 0 };
    now = time;
    const space = heightAt(flight, time) > HIGH;
    go('loss', 6, time + 6, space);
    drafts.push({
      key: 'again',
      lasts: 6,
      from: Math.max(0, time - 1.3),
      to: time + 1.1,
      space,
      bend: 0,
    });
    return done({ lossAt: time, loss: lost });
  }

  if (orbit) {
    if (end === 'wrong-orbit' || !flight.delivered) {
      go('stray', 6.4, Math.max(now + 6, last + 12));
      return done();
    }
    go('orbit', 4.9, last + RELEASE - 1.4);
    const release = last + RELEASE;
    go('release', 6, release + 7);
    if (orbit.apogee > LOW) {
      go('round', 6.5, Math.max(now + 30, time), true, 0.2);
      return done({ release });
    }
    // On to the first morning, half a round further.
    const rises = whenAt(flight, goal, dawn);
    go('round', 4.2, rises - 45, true, 0.35);
    go('sunrise', 7.8, rises + 125);
    return done({ release });
  }

  const burns = events.some(({ kind }) => kind === 'burns-up');
  const cause = failures.at(-1)?.t ?? Infinity;
  if (burns) {
    go('fall', 3.6, Math.max(now, time - 15), true, 0.3);
    go('glow', 3.2, time);
    go('loss', 4.6, time + 4.6);
  } else {
    const down = Math.min(
      time,
      when(flight, Math.max(1, time - 3), (altitude) => altitude <= 0),
    );
    if (down - now > 5) go('fall', 3, down - 2, false, 0.3);
    go('impact', 2, down, false);
    go('loss', 6, down + 6, false);
  }
  if (cause < Infinity && failures.at(-1)?.kind !== 'drift')
    back('why', 5.2, Math.max(0, cause - 0.8), cause + 1.8);
  return done({
    lossAt: burns ? time : (drafts.find(({ key }) => key === 'loss')?.from ?? time),
    loss: burns ? 'broke-up' : 'impact',
  });
}

/** Every event that is worth a view of its own, with the seconds around it. */
function scenesOf(
  flight: RocketFlight,
  failures: ReturnType<typeof failuresOf>,
  last: number,
  spaceAt: number,
): Scene[] {
  const { events, orbit } = flight;
  const scenes: Scene[] = [];
  const add = (key: BeatKey, t: number, before: number, after: number, lasts = before + after) =>
    scenes.push({ key, from: t - before, to: t + after, lasts });
  const near = (kind: RocketEvent['kind'], t: number, within: number) =>
    events.some((one) => one.kind === kind && Math.abs(one.t - t) < within);

  for (const { kind, t, stage } of events) {
    if (kind === 'boosters-away') add('strap', t, 0.9, 3.4, 4.6);
    else if (kind === 'separation' && near('ignition', t, 3))
      add('split', t, 2.3, stage > 1 ? 3 : 4, stage > 1 ? 4.6 : 6.1);
    else if (kind === 'fairing-away') add('shell', t, 0.6, 4.6, 5.3);
    // An engine that starts again after a quiet time.
    else if (kind === 'ignition' && !near('separation', t, 3)) add('relight', t, 1.2, 2, 3.2);
    else if (kind === 'cutoff' && t < last) add('cutoff', t, 1, 1.8, 2.8);
  }
  for (const { kind, t } of failures) {
    if (kind === 'stuck-joint') add('jam', t, 2.2, 3.6, 6);
    else if (kind === 'stuck-fairing') add('stiff', t, 0.6, 4.4, 5.4);
    else if (kind === 'leak') add('leak', t, 0.6, 3.9, 4.6);
    else if (kind === 'engine-stop' || kind === 'weak-engine') {
      add('cough', t, 0.9, 3, 4.2);
      // The others go on without it. That is what they are nine for.
      if (kind === 'engine-stop' && !near('burnout', t, 1)) add('proud', t + 3, 0, 5, 3.4);
    }
  }
  if (spaceAt < Infinity) add('line', spaceAt, 0.9, 2.7, 3.4);
  const cut = events.some(({ kind, t }) => kind === 'cutoff' && t === last);
  const jams = failures.some(({ kind, t }) => kind === 'stuck-joint' && t - last < 3);
  const dies = failures.some(({ t }) => Math.abs(t - last) < 0.5);
  if (cut && orbit) add('stop', last, 2.4, 0.2, 2.8);
  else if (!jams && !dies) add('dry', last, 1.6, 4, 5.2);
  return scenes.toSorted((a, b) => a.from - b.from);
}

/** When it is this far from the pad, which turns along with the Earth, for the first time, s. */
function whenAt(flight: RocketFlight, { latitude, polar }: RocketGoal, angle: number): number {
  const { samples, time, orbit } = flight;
  const end = samples.at(-1);
  if (!end || !orbit) return time;
  const full = 2 * Math.PI;
  const spin = polar === true ? 0 : (full / 86164.1) * Math.cos((latitude * Math.PI) / 180);
  const here = Math.atan2(end.y, end.x) - spin * time;
  const size = EARTH.radius + (orbit.perigee + orbit.apogee) / 2;
  const rate = Math.sqrt(EARTH.mu / size ** 3);
  let way = (((angle - here) % full) + full) % full;
  // It needs some night first, or there is nothing to rise from.
  if (way < 0.6) way += full;
  return time + way / (rate - spin);
}

/** Points of the way that lies ahead if no engine burns any more, one for each few degrees. */
export const AHEAD = 120;
/**
 * Writes angle and distance from the middle of the Earth into `out` until the ground comes, and
 * returns how many. All of them, one full round, mean that it stays up.
 */
export function wayAhead({ x, y, vx, vy }: Vectors, out: Float32Array): number {
  const r = Math.hypot(x, y);
  const turn = x * vy - y * vx;
  if (turn <= 0) return 0;
  const p = turn ** 2 / EARTH.mu;
  const ex = (vy * turn) / EARTH.mu - x / r;
  const ey = (-vx * turn) / EARTH.mu - y / r;
  const here = Math.atan2(y, x);
  const stays = p / (1 + Math.hypot(ex, ey)) >= EARTH.radius + LOWEST_ORBIT;
  for (let i = 0; i <= AHEAD; i++) {
    const angle = here + (i / AHEAD) * 2 * Math.PI;
    const under = 1 + ex * Math.cos(angle) + ey * Math.sin(angle);
    const far = under > 0.02 ? p / under : p / 0.02;
    if (i > 0 && !stays && far < EARTH.radius) return i;
    out[i * 2] = angle;
    out[i * 2 + 1] = far;
  }
  return AHEAD + 1;
}
