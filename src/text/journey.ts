import type { ChapterGoal, ChapterInfo } from '../data/company/chapters.ts';
import type { Unlock } from '../game/company/journey.ts';

type Key = ChapterInfo['key'];

/** The names of the chapters stand here and nowhere else. */
const names: Readonly<Record<Key, string>> = {
  orbit: 'First light',
  rocket: 'Your own rocket',
  moon: 'The Moon',
  mars: 'Mars',
  europa: 'Europa',
};

/** What a later chapter brings. The first word of a pair is the name of its picture. */
const promises = {
  orbit: [],
  rocket: [
    ['stages', 'Rockets that you design'],
    ['capsule', 'A capsule that comes home'],
    ['station', 'A station run by robots'],
  ],
  moon: [
    ['astronaut', 'Your first astronauts'],
    ['landing', 'A landing in the dust'],
    ['reuse', 'Rockets that come back'],
  ],
  mars: [
    ['rover', 'A rover of your own'],
    ['shield', 'A dive through thin air'],
    ['asteroid', 'A visit to an asteroid'],
  ],
  europa: [
    ['flyby', 'Jupiter from close up'],
    ['ion', 'Engines that burn for years'],
    ['ocean', 'An ocean under the ice'],
  ],
} as const satisfies Readonly<Record<Key, readonly (readonly [string, string])[]>>;

export type Treat = (typeof promises)[Key][number][0];

export const journeyText = {
  title: 'From the field to Europa',
  open: 'Your journey',
  close: 'Close',
  field: 'Your field',
  chapter: (n: number) => `Chapter ${String(n)}`,
  names,
  promises,
  lines: {
    orbit: 'Put eyes into orbit and photograph the whole Earth.',
    rocket: 'No more rented seats. This one has your name on the side.',
    moon: 'Somebody has to go and see it for themselves.',
    mars: 'Months of travel, and nobody there to catch you.',
    europa: 'The furthest you can get from a field.',
  } satisfies Readonly<Record<Key, string>>,
  states: {
    done: 'Complete',
    now: 'You are here',
    building: 'Being built',
    later: 'Still to come',
  },
  ahead: 'Next',
  goals: {
    'first-signal': { name: 'First signal', go: 'To the jobs' },
    lab: { name: 'A research lab', go: 'Build the lab' },
    eyes: { name: 'Sharp, tough eyes', go: 'To the research' },
    'whole-earth': { name: 'The whole Earth', go: 'On with it' },
  } satisfies Readonly<Record<ChapterGoal, { name: string; go: string }>>,
  /** How far a goal is. Only for goals with more than one step. */
  progress: {
    'first-signal': () => 'Not yet',
    lab: () => 'Not yet',
    eyes: (have: number, needed: number) => `${String(have)} of ${String(needed)} ideas`,
    'whole-earth': (have: number, needed: number) =>
      `${String(have)} of ${String(needed)} satellites`,
  } satisfies Readonly<Record<ChapterGoal, (have: number, needed: number) => string>>,
  reached: 'Done',
  share: (done: number, all: number) => `${String(done)} of ${String(all)} goals reached`,
  /** After a goal: what comes next. */
  next: (goal: string) => `Next: ${goal}`,
  unlocked: 'New for you',
  unlocks: {
    larger: 'Larger buildings',
    land: 'A neighbour sells land',
    extras: 'Extras and your wall',
  } satisfies Readonly<Record<Unlock, string>>,
  tease: {
    title: (name: string) => `Next stop: ${name.charAt(0).toLowerCase()}${name.slice(1)}`,
    text: 'This chapter is being built. Until it opens, your agency goes on as long as you like.',
    button: 'Back to your land',
  },
} as const;

/** "Chapter 1: First light", for lists. */
export const chapterName = ({ number, key }: Pick<ChapterInfo, 'number' | 'key'>): string =>
  `${journeyText.chapter(number)}: ${names[key]}`;
