import { chapterThreeText as three } from './chapter-three.ts';
import { type ChapterGoal, type ChapterInfo, CHAPTERS } from '../data/company/chapters.ts';
import { marsStoryText as story } from './mars-story.ts';
import { europaStoryText } from './europa-story.ts';
import type { Area } from '../game/company/guide.ts';
import type { Unlock } from '../game/company/journey.ts';

type Key = ChapterInfo['key'];

/** The names of the chapters stand here and nowhere else. */
const names: Readonly<Record<Key, string>> = {
  orbit: 'First light',
  rocket: 'Your own rocket',
  moon: 'People in space',
  mars: 'Mars',
  europa: 'Europa',
};

/** What a later chapter brings: the name of its picture, a line for the ticket, a word for the map. */
const promises = {
  orbit: [],
  rocket: [
    ['stages', 'Rockets that you design', 'Your design'],
    ['capsule', 'A capsule that comes home', 'Capsule'],
    ['station', 'A station run by robots', 'Station'],
  ],
  moon: [
    ['astronaut', 'Your first astronauts', 'Astronauts'],
    ['reuse', 'Rockets that come back', 'Reuse'],
    ['landing', 'A landing on the Moon', 'The Moon'],
  ],
  mars: [
    ['rover', 'A rover that you design', 'Your rover'],
    ['shield', 'Seven minutes through thin air', 'The landing'],
    ['old-river', 'A drive along an old river', 'Old river'],
  ],
  europa: [
    ['ship', 'The biggest ship of all', 'The ship'],
    ['home', 'A swing over your own town', 'Your town'],
    ['ocean', 'The ocean under the ice', 'The ocean'],
  ],
} as const satisfies Readonly<Record<Key, readonly (readonly [string, string, string])[]>>;

/** The chapters as something that is worth getting to. */
const wishes: Readonly<Record<Key, string>> = {
  orbit: 'your first satellite',
  rocket: 'your own rocket',
  moon: 'your first astronauts',
  mars: 'Mars',
  europa: 'Europa',
};
const COUNTS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];

export type Treat = (typeof promises)[Key][number][0];

export const journeyText = {
  title: 'From the field to Europa',
  /** Under the five patches, before a new game. */
  whole: 'Five chapters, from a field to an ocean under the ice.',
  open: 'Your journey',
  close: 'Close',
  field: 'Your field',
  chapter: (n: number) => `Chapter ${String(n)}`,
  /** On the map, with one word about where it stands. */
  tape: (n: number, state: string | null) =>
    state === null ? `Chapter ${String(n)}` : `Chapter ${String(n)}: ${state.toLowerCase()}`,
  /** Whoever reads it knows that there is more to come. */
  chapterOf: (n: number) => `Chapter ${String(n)} of ${String(CHAPTERS.length)}`,
  /** At the end of a chapter, and on the label until the next one begins. */
  complete: (n: number) => `Chapter ${String(n)} of ${String(CHAPTERS.length)} done`,
  /** The last chapter has no next one, but it has an end. */
  finale: 'The finale',
  untilEnd: (goals: number) =>
    `${COUNTS[goals] ?? String(goals)} ${goals === 1 ? 'goal' : 'goals'} left until the last answer`,
  /** After the end of the story. */
  free: {
    label: 'All five chapters done',
    name: 'Free play',
    text: 'The story is told, and your agency goes on. Take any job, build what is missing, and launch for fun.',
  },
  names,
  promises,
  lines: {
    orbit: 'Put eyes into orbit and photograph the whole Earth.',
    rocket: 'No more rented seats. This one has your name on the side.',
    moon: 'Your station has a window. Somebody should look out of it.',
    mars: 'Something that you built, alone on another world.',
    europa: 'A white, cracked moon. And maybe an ocean under it.',
  } satisfies Readonly<Record<Key, string>>,
  states: {
    done: 'Done',
    now: 'You are here',
    next: 'Next',
    building: 'Being made now',
    later: 'Still to come',
  },
  ahead: 'What comes next',
  goals: {
    'first-signal': 'First signal',
    lab: 'A research lab',
    eyes: 'Better eyes',
    'whole-earth': 'Three photo satellites',
    'launch-pad': 'Your own launch pad',
    'edge-of-space': 'The edge of space',
    'own-orbit': 'Your rocket in orbit',
    station: 'A small station',
    ...three.goals,
    ...story.goals,
    ...europaStoryText.goals,
  } satisfies Readonly<Record<ChapterGoal, string>>,
  /** Leads to the screen on which a goal is reached. */
  go: {
    jobs: 'To the jobs',
    craft: 'To the satellites',
    rocket: 'To the rocket',
    astronauts: 'To the astronauts',
    station: 'To the station',
    mars: 'To the Mars room',
    europa: 'To the ship',
    build: 'To the buildings',
    people: 'To the crew',
    research: 'To the research',
    store: 'To the parts',
    extras: 'To the extras',
    wall: 'To the wall',
  } satisfies Readonly<Record<Area, string>>,
  /** How far a goal is. Only for goals with more than one step. */
  progress: {
    'first-signal': () => 'Not yet',
    lab: () => 'Not yet',
    eyes: (have: number, needed: number) => `${String(have)} of ${String(needed)} researched`,
    'whole-earth': (have: number, needed: number) =>
      `${String(have)} of ${String(needed)} in orbit`,
    'launch-pad': () => 'Not yet',
    'edge-of-space': (have: number, needed: number) =>
      have === 0 ? 'Not yet' : `${String(have)} of ${String(needed)} km up`,
    'own-orbit': () => 'Not yet',
    station: (have: number, needed: number) => `${String(have)} of ${String(needed)} launches`,
    crew: (have: number, needed: number) => `${String(have)} of ${String(needed)} chosen`,
    'first-human': () => 'Not yet',
    'rocket-lands': () => 'Not yet',
    'moon-robot': () => 'Not yet',
    'moon-landing': () => 'Not yet',
    'to-mars': () => 'Not yet',
    'mars-scout': () => 'Not yet',
    'red-yard': () => 'Not yet',
    'rover-lands': () => 'Not yet',
    'old-river': () => 'Not yet',
    'ship-built': (have: number, needed: number) => `${String(have)} of ${String(needed)} halves`,
    'past-home': () => 'Not yet',
    'at-jupiter': () => 'Not yet',
    'strong-signs': (have: number, needed: number) =>
      have === 0 ? 'Not yet' : `${String(have)} of ${String(needed)} signs`,
    ocean: () => 'Not yet',
  } satisfies Readonly<Record<ChapterGoal, (have: number, needed: number) => string>>,
  reached: 'Done',
  /** For a goal that nobody can reach yet. */
  soon: 'Still to come',
  /** When only such goals are left. */
  more: 'More of this chapter is on its way',
  share: (done: number, all: number) => `${String(done)} of ${String(all)} goals reached`,
  /** How close the next chapter is. */
  left: (goals: number, next: Key) =>
    `${COUNTS[goals] ?? String(goals)} ${goals === 1 ? 'goal' : 'goals'} left until ${wishes[next]}`,
  /** On the card that tells of something that was a goal, too. */
  goal: 'Goal reached',
  /** After a goal: what comes next. */
  next: (goal: string) => `Next: ${goal}`,
  /** On the picture of the next chapter. */
  waiting: 'Next chapter',
  unlocked: 'New for you',
  unlocks: {
    larger: 'Larger buildings',
    land: 'A neighbour sells land',
    extras: 'Extras',
  } satisfies Readonly<Record<Unlock, string>>,
  tease: {
    text: 'This chapter is still to come. Your agency goes on until it is ready.',
    button: 'Back to your land',
  },
} as const;

/** "Chapter 1: First light", for lists. */
export const chapterName = ({ number, key }: Pick<ChapterInfo, 'number' | 'key'>): string =>
  `${journeyText.chapter(number)}: ${names[key]}`;
