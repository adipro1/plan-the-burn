import { EARTH } from '../../../data/bodies.ts';
import { coast } from '../../../sim/kepler.ts';
import type { FailureKind, RocketFlight, RocketGoal } from '../../../sim/rocketAscent.ts';
import { type RocketState, rocketAt } from '../../../sim/rocketPath.ts';

/**
 * The film of an own rocket as a plan: which view comes when, and how fast time runs in it. It
 * follows from the calculated flight alone, so the same flight always gives the same film. It
 * needs nothing that draws, so that tests can read it.
 */
export type BeatKey =
  | 'count'
  | 'ignite'
  | 'away'
  | 'beside'
  | 'climb'
  | 'cough'
  | 'cutoff'
  | 'part'
  | 'rise'
  | 'line'
  | 'up'
  | 'highest'
  | 'round'
  | 'fall'
  | 'chute'
  | 'splash'
  | 'wobble'
  | 'tumble'
  | 'loss'
  | 'again'
  | 'stuck'
  | 'still'
  | 'impact'
  // Only on the way to an orbit.
  | 'thin'
  | 'strap'
  | 'split'
  | 'jam'
  | 'shell'
  | 'stiff'
  | 'leak'
  | 'proud'
  | 'push'
  | 'coast'
  | 'relight'
  | 'stop'
  | 'dry'
  | 'orbit'
  | 'release'
  | 'stray'
  | 'sunrise'
  | 'glow'
  | 'why';

export interface Beat {
  readonly key: BeatKey;
  /** Seconds of the film. */
  readonly start: number;
  readonly lasts: number;
  /** Seconds of the flight. */
  readonly from: number;
  readonly to: number;
  /** Above 0 time starts slowly and speeds up, below 0 the other way round. -1 to 1. */
  readonly bend: number;
  /** Drawn with the round Earth instead of the land. */
  readonly space: boolean;
}

/** What decided a flight that did not end where it should, for the replay and its words. */
export type Reason = FailureKind | 'air' | 'fuel';

export type Loss = 'tipped-over' | 'exploded' | 'broke-up' | 'impact';

export interface OwnFilm {
  readonly beats: readonly Beat[];
  /** Seconds. */
  readonly lasts: number;
  /** Flight time at which the engines light, before the clamps open. */
  readonly ignition: number;
  /** Flight time of the burst, or Infinity. */
  readonly lossAt: number;
  readonly loss: Loss | null;
  /** Flight time at which the last engine stops. */
  readonly cutoff: number;
  /** Flight time at which it passes 100 km on its way up, or Infinity. */
  readonly spaceAt: number;
  /** Flight time at which the parachute opens, or Infinity. */
  readonly opens: number;
  /** Why it went wrong, or null. Only on the way to an orbit. */
  readonly why?: Reason | null;
  /** Flight time at which the payload is let go. */
  readonly release?: number;
}

export interface OwnMoment {
  readonly beat: Beat;
  /** 0 to 1 over the view. */
  readonly share: number;
  /** Seconds of the flight. */
  readonly t: number;
  /** km and km/s, for the numbers on the screen. */
  readonly altitude: number;
  readonly speed: number;
}

/** The edge of space, km. */
export const EDGE = 100;
/** The engines burn this long before the clamps let go, s. */
export const IGNITION = -1.7;
/** A rocket that turns over holds together for this long, s. */
const HOLDS = 1.3;
/** The rocket that cannot leave gives up after this time, s. */
export const GIVES_UP = 4.6;
/** The parachute opens at this height, km. */
const OPENS_AT = 1.5;
/** How fast the nose sinks under its parachute, km/s: 100 kg under 20 m² of cloth at the sea. */
export const SINKS = 0.0073;
/** The nose is seen for this long before it meets the water, s. */
const TOUCH = 2.6;

export const at = (flight: RocketFlight, kind: string) =>
  flight.events.find((one) => one.kind === kind)?.t ?? Infinity;

/** The first moment after `from` at which `yes` is true, to a tenth of a second. */
export function when(
  flight: RocketFlight,
  from: number,
  yes: (altitude: number) => boolean,
): number {
  const { samples } = flight;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const b = samples[i];
    if (!a || !b || b.t < from || !yes(heightOf(b))) continue;
    let [low, high] = [Math.max(from, a.t), b.t];
    while (high - low > 0.05) {
      const middle = (low + high) / 2;
      if (yes(heightOf(rocketAt(flight, middle, LEVEL)))) high = middle;
      else low = middle;
    }
    return high;
  }
  return Infinity;
}
const LEVEL = { latitude: 0 };
export const heightOf = ({ x, y }: { x: number; y: number }) => Math.hypot(x, y) - EARTH.radius;

type Draft = Omit<Beat, 'start'>;

export function ownFilm(flight: RocketFlight): OwnFilm {
  const { end, time, highest } = flight;
  const drafts: Draft[] = [];
  const add = (key: BeatKey, lasts: number, from: number, to: number, space = false, bend = 0) => {
    // Every view begins at the end of the one before. Only a replay goes back.
    const begins = key === 'again' ? from : Math.max(from, drafts.at(-1)?.to ?? from);
    if (to >= from)
      drafts.push({ key, lasts, from: begins, to: Math.max(begins, to), space, bend });
  };
  const done = (more: Partial<OwnFilm> = {}): OwnFilm => {
    let start = 0;
    const beats = drafts.map((one) => {
      const beat = { ...one, start };
      start += one.lasts;
      return beat;
    });
    return {
      beats,
      lasts: start,
      ignition: IGNITION,
      lossAt: Infinity,
      loss: null,
      cutoff: Infinity,
      spaceAt: Infinity,
      opens: Infinity,
      ...more,
    };
  };

  add('count', 3.1, -5.2, -2.1);
  if (end === 'no-liftoff') {
    add('ignite', 3.4, -2.1, 1.3);
    add('stuck', 5.4, 1.3, 6.7);
    add('still', 3.4, 6.7, 10.1);
    return done({ cutoff: GIVES_UP });
  }
  if (end === 'tipped-over') {
    const lossAt = time + HOLDS;
    add('ignite', 2.9, -2.1, Math.min(0.8, time));
    // It may fly well for a while before it loses its fins.
    const leans = time > 7 ? time - 3.6 : Math.min(0.8, time);
    if (time > 7) add('away', Math.min(5.4, leans - 0.8), 0.8, leans);
    add('wobble', Math.max(1, time - leans), leans, time);
    add('tumble', HOLDS, time, lossAt);
    add('loss', 6.4, lossAt, lossAt + 6.4);
    // Once more from close by and slowly, so that everybody sees why.
    add('again', 6.4, Math.max(0.2, time - 1.9), lossAt + 1.2);
    return done({ lossAt, loss: end, cutoff: lossAt });
  }

  const cutoff = Math.min(
    ...flight.events.filter(({ kind }) => kind === 'burnout' || kind === 'cutoff').map((e) => e.t),
    time,
  );
  const lost: Loss | null = end === 'exploded' || end === 'broke-up' ? end : null;
  // With too little push it turns round while its engines still burn.
  const summit = flight.orbit === null ? summitOf(flight) : time;
  const sinks = lost === null && cutoff > summit + 1;
  const flown = Math.min(cutoff, time, sinks ? summit - 2 : time);
  add('ignite', 3.5, -2.1, 1.4);
  if (flown < 9) add('away', 5.4, 1.4, Math.max(1.5, Math.min(6.8, flown - 0.6)));
  else add('away', 5.4, 1.4, 6.8);
  // A short burn has less to show, so the two views share what there is.
  const middle = Math.min(20, 6.8 + (flown - 6.8) * 0.4);
  if (flown >= 9) {
    add('beside', 5, 6.8, middle, false, 0.35);
    add('climb', 5.6, middle, Math.max(middle, flown - (lost ? 0 : 1.5)), false, 0.2);
  }
  if (lost) {
    cutAt(drafts, time);
    const high = heightAt(flight, time) > 45;
    add('loss', 6.4, time, time + 6.4, high);
    add('again', 5.6, Math.max(0, time - 1), time + 1.2, high);
    return done({ lossAt: time, loss: lost, cutoff: time });
  }

  // Trouble that the rocket survives is watched in its own time.
  const troubles = flight.events.filter(({ kind, t }) => kind === 'failure' && t < flown - 0.5);
  const kinds = failuresAt(flight);
  for (const { t } of troubles.slice(0, 2)) insert(drafts, t);
  // The engines beside it go on, and everybody sees that they do.
  const ill = troubles.find(({ t }) => kinds(t) === 'engine-stop' || kinds(t) === 'weak-engine');
  if (ill && flown - ill.t > 5 && !troubles.some(({ t }) => t > ill.t && t < ill.t + 6))
    insert(drafts, ill.t + SHOCK, 'proud');

  const high = heightAt(flight, cutoff) > 14;
  // Every view begins where the one before has ended.
  const before = Math.max(flown - 1.5, drafts.at(-1)?.to ?? 0);
  // An only engine that fails is seen to fail. It is not the planned end of its work.
  const dies = !sinks && flight.events.some(({ kind, t }) => kind === 'failure' && t === cutoff);
  const rests = dies ? 2.7 : 1.6;
  if (dies) {
    const begins = Math.max(before, flown - 0.9);
    const last = drafts.at(-1);
    if (last) drafts[drafts.length - 1] = { ...last, to: Math.max(last.to, begins) };
    add('cough', flown + rests - begins, begins, flown + rests, high);
  } else if (!sinks) add('cutoff', 2.8, before, Math.max(before, flown) + rests, high);
  const top = at(flight, 'highest');
  let now = sinks ? before : Math.max(before, flown) + rests;

  const spaceAt = highest > EDGE ? when(flight, 0, (altitude) => altitude >= EDGE) : Infinity;
  const round = flight.orbit !== null;
  const peak = round ? time - 20 : top === Infinity || sinks ? summit : top;
  if (spaceAt < peak) {
    if (spaceAt - 2 > now) add('rise', 2, now, spaceAt - 2, true, 0.2);
    add('line', 3.3, Math.max(now, spaceAt - 2), Math.min(peak, spaceAt + 5), true);
    now = Math.min(peak, spaceAt + 5);
  }
  // Every parting on the way is seen at its own pace.
  const partings = () => {
    for (const { kind, t } of flight.events)
      if ((kind === 'separation' || kind === 'fairing-away') && t > flown - 1)
        insert(drafts, t, 'part');
  };
  if (round) {
    if (peak > now) add('up', 3, now, peak, true);
    add('round', 6, peak, time, true);
    partings();
    return done({ cutoff, spaceAt });
  }
  const around = Math.min(12, Math.max(2, (peak - now) * 0.35));
  if (peak - around > now) add('up', 2.2, now, peak - around, highest > 9, -0.3);
  add('highest', 4.6, Math.max(now, peak - around), peak + around, highest > 9);

  partings();
  if (flight.events.some(({ kind }) => kind === 'burns-up')) {
    add('fall', 3.4, peak + around, time, true, 0.3);
    add('loss', 5, time, time + 5, true);
    return done({ cutoff, spaceAt, lossAt: time, loss: 'broke-up' });
  }
  // A rocket that comes down burning has no time for a parachute.
  const alive = !sinks && highest > 0.35 && time - peak > 6;
  if (!alive) {
    // The calculation ends below the ground, the film at the ground.
    const down = Math.min(
      time,
      when(flight, Math.max(1, time - 3), (altitude) => altitude <= 0),
    );
    add('impact', 2, Math.max(Math.min(peak, down - 1), down - 2), down);
    add('loss', 6, down, down + 6);
    return done({ cutoff, spaceAt, lossAt: down, loss: 'impact' });
  }
  const height = Math.min(OPENS_AT, highest * 0.6);
  const opens = Math.max(
    peak + around + 0.8,
    when(flight, peak + 0.5, (altitude) => altitude <= height),
  );
  const falls = Math.max(peak + around, opens - 1);
  if (falls > peak + around + 3)
    add('fall', 2.8, peak + around, falls, heightAt(flight, peak + around) > 24, 0.3);
  add('chute', 4.2, opens - 0.8, opens + 3.4);
  add('splash', 5.2, opens + 3.4, opens + 8.6);
  return done({ cutoff, spaceAt, opens });
}

/** When it is highest, by the calculation. */
const summitOf = ({ samples }: RocketFlight) => {
  let [t, most] = [0, -Infinity];
  for (const one of samples) {
    const height = heightOf(one);
    if (height > most) [t, most] = [one.t, height];
  }
  return t;
};

export const heightAt = (flight: RocketFlight, t: number) => heightOf(rocketAt(flight, t, LEVEL));

/** Whatever was planned for later than this no longer happens. */
function cutAt(drafts: Draft[], t: number): void {
  while (drafts.length > 1 && (drafts.at(-1)?.from ?? 0) >= t - 0.4) drafts.pop();
  const last = drafts.at(-1);
  if (!last) return;
  const share = Math.max(0.05, (t - last.from) / Math.max(0.01, last.to - last.from));
  drafts[drafts.length - 1] = {
    ...last,
    to: t,
    lasts: Math.max(1, last.lasts * Math.min(1, share)),
    bend: 0,
  };
}

const failuresAt = ({ events, failures }: RocketFlight) => {
  const times = events.filter(({ kind }) => kind === 'failure');
  return (t: number) => failures[times.findIndex((one) => one.t === t)]?.kind;
};

/** So long after an engine has failed the others get their view, s. */
const SHOCK = 2.8;
/** Puts a view at the pace of a watch into the middle of a faster one. */
function insert(drafts: Draft[], t: number, key: BeatKey = 'cough'): void {
  const i = drafts.findIndex(({ from, to }) => t >= from && t < to);
  const one = drafts[i];
  if (!one) return;
  const [from, to] = [
    Math.max(one.from, t - (key === 'proud' ? 0 : 0.9)),
    Math.min(one.to, t + 2.7),
  ];
  const part = (a: number, b: number): Draft[] =>
    b - a < 0.3
      ? []
      : [
          {
            ...one,
            from: a,
            to: b,
            lasts: Math.max(1.2, (one.lasts * (b - a)) / (one.to - one.from)),
            bend: 0,
          },
        ];
  drafts.splice(
    i,
    1,
    ...part(one.from, from),
    { ...one, key, from, to, lasts: Math.max(1, to - from), bend: 0 },
    ...part(to, one.to),
  );
}

const DAY = 86164.1;
/** The calculation ends a minute after the engine. From there on nothing but gravity acts. */
function afterwards(
  flight: RocketFlight,
  goal: Pick<RocketGoal, 'latitude' | 'polar'>,
  t: number,
): RocketState {
  const last = rocketAt(flight, flight.time, goal);
  const { x, y, vx, vy } = coast(EARTH.mu, last, t - flight.time);
  const full = 2 * Math.PI;
  const rate = goal.polar === true ? 0 : (full / DAY) * Math.cos((goal.latitude * Math.PI) / 180);
  const up = Math.atan2(y, x);
  return {
    ...last,
    t,
    x,
    y,
    vx,
    vy,
    altitude: Math.hypot(x, y) - EARTH.radius,
    speed: Math.hypot(vx + y * rate, vy - x * rate),
    orbitalSpeed: Math.hypot(vx, vy),
    downrange: (((up - rate * t) % full) + full) % full,
    // It lies along its path.
    lean: Math.PI / 2 - Math.atan2(vx * x + vy * y, vy * x - vx * y),
  };
}

/**
 * The calculated state. A rocket that never leaves has one state only: it stands on ground that
 * turns with the Earth.
 */
export const stateOf = (
  flight: RocketFlight,
  goal: Pick<RocketGoal, 'latitude' | 'polar'>,
  t: number,
): RocketState =>
  t > flight.time && flight.orbit !== null
    ? afterwards(flight, goal, t)
    : rocketAt(
        flight,
        flight.end === 'no-liftoff' ? 0 : Math.min(Math.max(0, t), flight.time),
        goal,
      );

/** What is shown after so many seconds of the film. `made` is filled and returned. */
export function momentAt(
  film: OwnFilm,
  flight: RocketFlight,
  goal: Pick<RocketGoal, 'latitude' | 'polar'>,
  seconds: number,
): OwnMoment & { readonly state: RocketState } {
  const { beats } = film;
  let i = 0;
  while (i + 1 < beats.length && (beats[i + 1]?.start ?? Infinity) <= seconds) i++;
  const beat = beats[i];
  if (!beat) throw new Error('A film without views.');
  const share = Math.min(1, Math.max(0, (seconds - beat.start) / beat.lasts));
  const t = beat.from + (beat.to - beat.from) * (share + beat.bend * share * (share - 1));
  const state = stateOf(flight, goal, t);
  let { speed } = state;
  let altitude = t > flight.time ? state.altitude : Math.min(state.altitude, flight.highest);
  if (flight.orbit === null) altitude = Math.min(altitude, flight.highest);
  if (t < 0) [altitude, speed] = [0, 0];
  if (film.opens < Infinity && t > film.opens && beat.key === 'chute') {
    // The cloth takes the speed out within a second.
    const before = rocketAt(flight, film.opens, goal);
    const since = t - film.opens;
    const slow = Math.exp(-since * 2.4);
    speed = SINKS + (before.speed - SINKS) * slow;
    altitude = before.altitude - SINKS * since - ((before.speed - SINKS) * (1 - slow)) / 2.4;
  } else if (beat.key === 'splash') {
    const left = TOUCH - share * beat.lasts;
    altitude = Math.max(0, left) * SINKS;
    speed = left > 0 ? SINKS : 0;
  }
  return { beat, share, t, altitude: Math.max(0, altitude), speed, state };
}
/** Share of the last view at which the nose meets the water. */
export const touchesAt = (beat: Beat): number => TOUCH / beat.lasts;

/** Where the button for the impatient leads: to the moment that decides, and from there to the end. */
export function skipTo(film: OwnFilm, seconds: number): number {
  const last = film.beats.find(({ key }) =>
    film.loss
      ? key === 'loss'
      : key === 'splash' || key === 'orbit' || key === 'stray' || key === 'still',
  );
  const wanted = last ? last.start - (film.loss ? 1 : 0) : film.lasts;
  return seconds < wanted - 0.5 ? wanted : film.lasts;
}
