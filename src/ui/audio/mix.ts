/** The rules of the mix, as plain sums: what is loud when. The engine and the tests use the same. */

export type Bus = 'music' | 'effects' | 'around' | 'radio';
export type Volumes = Readonly<Record<Bus, number>>;

/** Where the player is, as far as the music is concerned. */
export type Scene =
  | 'title'
  | 'day'
  | 'night'
  | 'workshop'
  | 'after'
  | 'drift'
  | 'party'
  | 'chapter'
  | 'waiting'
  | 'count'
  | 'flight'
  | 'trouble'
  | 'space';

export const DEFAULT_VOLUME = 0.6;
export const DEFAULT_VOLUMES: Volumes = { music: 0.7, effects: 0.7, around: 0.7, radio: 0.7 };

/** A slider goes by ear: half way is about half as loud. At the default everything plays as mixed. */
export const master = (volume: number, muted: boolean): number =>
  muted ? 0 : (Math.min(1, Math.max(0, volume)) / DEFAULT_VOLUME) ** 1.6;
export const busGain = (value: number): number => (Math.min(1, Math.max(0, value)) / 0.7) ** 1.6;

/** Of the finished recordings, which are mastered at about -20 LUFS. */
const MUSIC: Readonly<Record<Scene, number>> = {
  title: 0.5,
  day: 0.42,
  night: 0.36,
  workshop: 0.4,
  after: 0.2,
  drift: 0.24,
  party: 0.55,
  chapter: 0.8,
  waiting: 0.55,
  count: 0.8,
  flight: 0,
  trouble: 0.6,
  space: 0.5,
};
export const musicGain = (scene: Scene): number => MUSIC[scene];

/** Pieces that take turns in a place. An empty list means silence. */
export const PIECES: Readonly<Record<Scene, readonly string[]>> = {
  title: ['title', 'tide'],
  day: ['tide', 'path', 'day'],
  night: ['night', 'lamps'],
  workshop: ['bench', 'sketch'],
  after: ['still'],
  drift: ['still'],
  party: ['bonfire'],
  chapter: ['chapter'],
  waiting: ['hold'],
  count: ['count'],
  flight: [],
  trouble: ['trouble'],
  space: ['orbit', 'still'],
};

/** Seconds of quiet between two pieces, so that the land is heard as well. `dice` from 0 to 1. */
export function pause(scene: Scene, dice: number): number {
  if (scene === 'workshop') return 60 + 60 * dice;
  if (scene === 'title') return 6;
  // The result pages and the view from space are never quite dead.
  if (scene === 'after' || scene === 'drift' || scene === 'space') return 8 + 8 * dice;
  return 45 + 50 * dice;
}

/** The last piece of the flight may play to its end while the satellite drifts. */
export const staysOn = (piece: string, next: Scene): boolean =>
  PIECES[next].includes(piece) || (next === 'drift' && piece === 'orbit');

/** Seconds of silence before the first piece of a scene: the land wakes up, a sting rings out. */
export function wait(scene: Scene): number {
  if (scene === 'after') return 7;
  if (scene === 'drift') return 4;
  return scene === 'day' || scene === 'night' ? 2.5 : 0;
}

/** Seconds that it takes a scene to give way to the next one. */
export function fade(from: Scene | null, to: Scene): number {
  if (to === 'trouble') return 0.25;
  if (to === 'count') return 0.6;
  if (from === 'count' || to === 'flight') return 0.5;
  if (from === 'trouble') return 1.2;
  return 2.4;
}

export interface Moment {
  readonly company: boolean;
  readonly mode: 'land' | 'ready' | 'launch' | 'done';
  /** Mission time, s. */
  readonly t: number;
  readonly ignition: number;
  readonly boosterCutoff: number;
  readonly asking: boolean;
  readonly lost: boolean;
  readonly hour: number;
  readonly workshop: boolean;
  /** The pages after a flight are open. */
  readonly pages: boolean;
  readonly chapter: boolean;
  /** The guests celebrate. */
  readonly party: boolean;
}

/** What is going on, from everything that is known. */
export function sceneOf(now: Moment): Scene {
  if (!now.company) return 'title';
  if (now.chapter) return 'chapter';
  if (now.mode === 'ready') return 'waiting';
  if (now.mode === 'launch') {
    if (now.asking) return 'trouble';
    if (now.lost) return 'flight';
    if (now.t < now.ignition) return 'count';
    // The launch belongs to the engines. Music comes back where there is no air.
    return now.t > now.boosterCutoff + 2 ? 'space' : 'flight';
  }
  if (now.pages) return 'after';
  if (now.mode === 'done') return 'drift';
  if (now.workshop) return 'workshop';
  if (now.party) return 'party';
  return isNight(now.hour) ? 'night' : 'day';
}

export const isNight = (hour: number): boolean => hour < 6 || hour >= 19;

/** Surf, insects and birds are almost nothing. They come and go, and the night is quieter. */
export function around(hour: number, scene: Scene): { surf: number; crickets: number } {
  // The window of the office is open while the papers are read.
  if (scene === 'after') return { surf: 0.1, crickets: 0 };
  const outside = scene === 'day' || scene === 'night' || scene === 'party' || scene === 'title';
  if (!outside) return { surf: 0, crickets: 0 };
  const night = isNight(hour);
  return { surf: night ? 0.07 : 0.1, crickets: night ? 0.11 : 0 };
}

const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/** Sound travels the three kilometres from the pad to the land in this many seconds. */
export const DELAY = 9;

export interface EngineMix {
  roar: number;
  crackle: number;
  flame: number;
  deep: number;
  far: number;
  /** Cut-off of the engine sound, Hz: thin air and distance take the high tones first. */
  tone: number;
}

/**
 * What a microphone next to the camera hears of the engines. `air` is the density of the air
 * against the ground, `power` the thrust at any moment, both from 0 to 1. Without air only the hull
 * passes something on, and without engines there is silence.
 */
export function engines(
  t: number,
  boosterCutoff: number,
  air: number,
  power: (t: number) => number,
): EngineMix {
  let near = 0;
  let far = 0;
  if (t < 8.5) near = power(t) * (1 - 0.5 * smooth(2, 9, t));
  // The player's land lies three kilometres away.
  else if (t < 33) far = power(t - DELAY) * (1 - 0.45 * smooth(14, 33, t));
  // Flying along, the sound fades with the air. The hull passes on the rest.
  else if (t < boosterCutoff) near = power(t) * (0.06 + 0.5 * Math.sqrt(Math.max(0, air)));
  const space = t >= 33 ? air : 1;
  return {
    roar: near * 0.85,
    crackle: near * 1.35 * space + far * 0.18,
    flame: near * 0.42,
    deep: near * 0.5 + far * 0.5,
    far: far * 0.95,
    tone: 500 + 11000 * near * Math.sqrt(space),
  };
}

/** Everything else makes room when something bursts, and a hair for a click of the radio. */
export function ducked(cause: 'voice' | 'bang' | 'sting' | null): number {
  return cause === 'bang' ? 0.12 : cause === 'sting' ? 0.3 : cause === 'voice' ? 0.86 : 1;
}

/**
 * How loud single sounds are played against their recording. They are set by measurement: whatever
 * hisses, beeps or bursts stays well below the music's own peaks, so that nothing makes a player
 * reach for the volume. A sound that is not named here plays as recorded.
 */
const TRIM: Readonly<Record<string, number>> = {
  alarm: 0.42,
  weak: 0.7,
  tick: 0.8,
  wrong: 0.85,
  pay: 0.7,
  coin: 0.8,
  spend: 0.85,
  paper: 0.8,
  stamp: 0.8,
  crack: 0.7,
  'snap-metal': 0.85,
  valves: 0.7,
  ignite: 0.72,
  blast: 0.78,
  cheer: 0.7,
};
export const trim = (name: string): number => TRIM[name] ?? 1;

/** So many one-shot sounds at once, and so many of one kind. */
export const MOST_VOICES = 24;
export const MOST_ALIKE = 4;

/** May this sound start now? `playing` holds the names of those that are heard. */
export function mayPlay(name: string, playing: readonly string[], sinceLast: number): boolean {
  if (sinceLast < 0.035) return false;
  if (playing.length >= MOST_VOICES) return false;
  return playing.filter((one) => one === name).length < MOST_ALIKE;
}

/** Picks a take, never the same twice in a row. */
export function takeOf(count: number, last: number, dice: number): number {
  if (count < 2) return 0;
  const step = 1 + Math.floor(dice * (count - 1));
  return last < 0 ? Math.floor(dice * count) % count : (last + step) % count;
}

const STRAIGHT = 0.8;
const TOP = 0.97;
/** Leaves everything up to `STRAIGHT` as it is and never goes over `TOP`. Made for half the signal. */
export function softTop(points = 4097): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(points);
  const room = TOP - STRAIGHT;
  for (let i = 0; i < points; i++) {
    const x = ((i / (points - 1)) * 2 - 1) * 2;
    const size = Math.abs(x);
    curve[i] =
      size <= STRAIGHT ? x : Math.sign(x) * (STRAIGHT + room * Math.tanh((size - STRAIGHT) / room));
  }
  return curve;
}
