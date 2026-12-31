import type { DriveFind, DriveLeg, DriveState } from '../../../game/company/mars/drive.ts';
import type { Way } from './way.ts';

/** The views of one order. The film shows some pieces of the way that was calculated, not all of it. */
export type DriveView =
  | 'wide'
  | 'wheel'
  | 'behind'
  | 'front'
  | 'mast'
  | 'dusk'
  /** Trouble comes: sand, dust, a wheel that stands still. */
  | 'dig'
  | 'storm'
  | 'caught'
  /** And what becomes of it. */
  | 'free'
  | 'sleeps'
  | 'blind'
  | 'clears'
  | 'shake'
  | 'drag'
  /** At the stone at the end. */
  | 'work'
  | 'photo'
  | 'stand';

export interface DriveBeat {
  readonly key: DriveView;
  /** Which order it belongs to. -1 is before the first one. */
  readonly leg: number;
  readonly start: number;
  readonly lasts: number;
  /** m along the way: the middle of the ground that is shown, and the rover from where to where. */
  readonly place: number;
  readonly from: number;
  readonly to: number;
  /** It comes to a stop at the end of this view. */
  readonly stops: boolean;
  /** Hour of the day on Mars. */
  readonly hour: number;
  /** How much dust is in the air at its beginning and at its end, 0 to 1. */
  readonly dust: readonly [from: number, to: number];
}
export interface DriveFilm {
  readonly leg: number;
  readonly beats: readonly DriveBeat[];
  readonly lasts: number;
}

/** What is the most worth a picture, if there was more than one thing. */
const WORTH: readonly DriveFind[] = [
  'water-stone',
  'devil',
  'layers',
  'ripples',
  'clay',
  'salt',
  'pebbles',
  'shield',
];
export const bestOf = (found: readonly DriveFind[]): DriveFind | null =>
  WORTH.find((one) => found.includes(one)) ?? null;

/** m/s in the film. A real rover needs half a minute for a metre. */
const PACE = 1.25;
/** m from the stone, for a picture of all of it. */
const BACK = 1.3;
/** Hours that suit the light of the valley. */
const MORNING = 8.1;
const NOON = 13.2;
const EVENING = 17.62;
const NEXT = 9.4;

/** The rover where it stands after this order, for as long as nobody says anything. */
export function standing({ legs }: Pick<DriveState, 'legs'>, way: Way, leg: number): DriveBeat {
  const at = way.starts[leg + 1] ?? way.long;
  // Whoever has to decide about a storm sees it.
  const storm = legs[leg]?.trouble === 'storm' ? 0.62 : 0;
  return {
    key: 'stand',
    leg,
    start: 0,
    lasts: Infinity,
    place: at,
    from: at,
    to: at,
    stops: true,
    hour: storm > 0 ? NOON : 15.9,
    dust: [storm, storm],
  };
}

export function driveFilm({ legs }: Pick<DriveState, 'legs'>, leg: number, way: Way): DriveFilm {
  const order: DriveLeg | undefined = legs[leg];
  const [a, b] = [way.starts[leg] ?? 0, way.starts[leg + 1] ?? way.long];
  const beats: DriveBeat[] = [];
  let start = 0;
  const add = (
    key: DriveView,
    lasts: number,
    hour: number,
    place: number,
    { shift = 0, pace = PACE, stops = false, dust = [0, 0] as readonly [number, number] } = {},
  ) => {
    const goes = pace * lasts;
    // At the end it arrives at the place where it stops. Elsewhere it drives through the middle.
    const to = stops ? place : Math.min(b, place + shift + goes / 2);
    const from = Math.max(0, stops ? place - goes : to - goes);
    beats.push({ key, leg, start, lasts, place, from, to, stops, hour, dust });
    start += lasts;
  };
  /** It sets out from where it stands. */
  const leaves = { shift: 0, pace: 0.55 };
  if (!order) return { leg, beats: [standing({ legs }, way, leg)], lasts: 1 };
  const { trouble, stop, ask, key, well } = order;
  const long = b - a;
  const between = (['behind', 'front', 'mast'] as const)[stop % 3] ?? 'behind';
  const hour = between === 'mast' ? MORNING : NOON;

  if (ask === 'way') {
    const first = a + long * (trouble ? 0.45 : 0.3);
    add('wide', 4.2, MORNING, first, { shift: 1.5 });
    add(trouble && stop % 2 ? 'behind' : 'wheel', 2.8, MORNING, first, { shift: 5 });
    if (!trouble) add(between, 3.3, hour, a + long * 0.7);
  }
  if (ask === 'sand') {
    if (key === 'push') add('dig', well ? 2.4 : 3.8, MORNING, a, { pace: 0 });
    add('free', well && key === 'push' ? 3 : 4.4, MORNING, a, leaves);
  }
  if (ask === 'storm') {
    const thick = well && key === 'drive' ? 0.5 : 1;
    if (key === 'sleep') add('sleeps', 4.6, NOON, a, { pace: 0, dust: [0.75, 1] });
    else add('blind', 4.4, NOON, a, { ...leaves, dust: [0.62, thick] });
    add('clears', 3.6, 14.6, a, { ...leaves, shift: 2.4, dust: [0.8 * thick, 0] });
  }
  if (ask === 'wheel') {
    if (key === 'shake') add('shake', 4.2, MORNING, a, { pace: 0 });
    if (key === 'drag' || !well) add('drag', 4.4, MORNING, a, { ...leaves, shift: 2.6 });
    else add('wheel', 2.8, MORNING, a, { shift: 2.4, pace: 0.9 });
  }
  if (ask !== 'way' && ask !== 'drill') add(between, 3.2, hour, a + long * 0.6);

  if (trouble === 'sand') add('dig', 4.6, NOON, b, { stops: true, pace: 0.16 });
  if (trouble === 'storm') add('storm', 4.8, NOON, b, { stops: true, pace: 0.4, dust: [0, 0.8] });
  if (trouble === 'wheel') add('caught', 4.2, NOON, b, { stops: true, pace: 0.42 });
  if (trouble) {
    const dust = trouble === 'storm' ? 0.72 : 0;
    add('photo', 3.4, NOON, b, { stops: true, pace: 0, dust: [dust, dust] });
    return { leg, beats, lasts: start };
  }
  add('dusk', ask === 'drill' ? 4.6 : 3.7, EVENING, b, {
    stops: true,
    pace: Math.min(0.55, long / 5),
  });
  if (ask === 'drill') add('work', 6, NEXT, b, { stops: true, pace: 0 });
  add('photo', 3.8, NEXT, b, { stops: true, pace: 0 });
  const photo = beats.at(-1);
  // For the whole stone it rolls back a little.
  if (ask === 'drill' && photo)
    beats[beats.length - 1] = { ...photo, from: Math.max(0, b - BACK), to: Math.max(0, b - BACK) };
  return { leg, beats, lasts: start };
}

export interface DriveMoment {
  readonly beat: DriveBeat;
  /** Its number, and 0 to 1 how far it has come. */
  readonly index: number;
  readonly share: number;
}
export function momentAt({ beats }: DriveFilm, seconds: number): DriveMoment {
  let index = beats.length - 1;
  while (index > 0 && (beats[index]?.start ?? 0) > seconds) index -= 1;
  const beat = beats[index];
  if (!beat) throw new Error('A film without a view.');
  return { beat, index, share: Math.min(1, Math.max(0, (seconds - beat.start) / beat.lasts)) };
}

/** Where the rover is in a view, m along the way. */
export function metresAt({ key, from, to, stops }: DriveBeat, share: number): number {
  // Out of the sand it goes backwards first.
  if (key === 'free') {
    const middle = (from + to) / 2;
    const back = Math.sin(Math.PI * Math.min(1, share / 0.45)) * 0.5;
    return middle - back + 1.5 * Math.max(0, share - 0.45) ** 1.4 * (to - from + 1);
  }
  // Braking is the end of a parabola, so it begins twice as fast.
  const s = stops ? 1 - (1 - share) ** 2 : share;
  return from + (to - from) * s;
}
