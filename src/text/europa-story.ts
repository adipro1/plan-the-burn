import type { Grade, LastHand } from '../game/company/europa/tour.ts';

const inYears = (years: number) => `${String(years)} ${years === 1 ? 'year' : 'years'}`;

/** How chapter 5 begins, and how the whole story ends. */
export const europaStoryText = {
  goals: {
    'ship-built': 'The biggest ship',
    'past-home': 'Past your own town',
    'at-jupiter': 'Your ship at Jupiter',
    'strong-signs': 'Enough proof at home',
    ocean: 'The last dive',
  },
  opening: {
    label: 'How chapter 5 begins',
    next: 'Go on',
    skip: 'Skip',
    /** The picture has hung on the wall since the end of chapter 4. */
    wall: ['It has hung there for weeks.', 'And everybody who walks past it stops.'],
    /** The same picture, and nothing around it. */
    moon: [
      'Europa',
      'Ice outside. Perhaps an ocean inside. Nobody has ever been near enough to know.',
    ],
    /** One after the other, over the ship that nobody has built yet. */
    promise: ['The biggest ship.', 'The longest way.', 'The last question.'],
    line: 'Five years there, a handful of dives, and one thing to find out.',
    begin: 'Draw the ship',
  },
  end: {
    label: 'The end of the story',
    next: 'Go on',
    /** The evening on the land, one line after the other. */
    quiet: [
      'The signal has stopped.',
      'Nobody goes home. Somebody switches off the lamps, to see better.',
    ],
    dot: (ship: string) => [
      'That bright dot is Jupiter.',
      `Its light needs the better part of an hour to get here. ${ship} lies on one of its moons now.`,
    ],
    hand: {
      mina: 'Mina has pressed the last button. It was lighter than she had thought.',
      me: 'You have pressed the last button. Nobody says anything, and that is right.',
    } satisfies Readonly<Record<LastHand, string>>,
    grades: {
      trace: [
        'We have seen it once.',
        'One blurred line of water under the ice. It is the first one that anybody has ever seen.',
      ],
      strong: [
        'There is water down there.',
        'Strong signs, from one dive after the other. Toni has read the numbers nine times.',
      ],
      certain: [
        'There is an ocean.',
        'Salty, dark, and deeper than every sea on Earth. Nobody in the world doubts it tonight.',
      ],
    } satisfies Readonly<Record<Grade, readonly [string, string]>>,
    /** She asked it for the first time when she was seven. */
    asks: (age: number) => [`Mina, ${String(age)}`, 'So. Do fish live up there?'],
    remembers: (years: number) =>
      `She asked us that once before. ${inYears(years)} ago, with crayons.`,
    /** Her question gets an honest answer, and the player gives it. */
    answer: 'Now somebody can go and look',
    /** The sky, without anybody. */
    last: 'Somebody will.',
    wall: {
      label: 'The whole way, from the field to Europa',
      title: 'From an empty field to Europa',
      /** What hangs there: a picture of each chapter with the names and numbers of this game. */
      field: (n: number) => `An empty field, and ${String(n)} satellites`,
      rocket: (n: number) =>
        n > 1 ? `${String(n)} rockets of our own in orbit` : 'Our own rocket in orbit',
      moon: (names: string) => `${names} on the Moon`,
      noMoon: 'Footprints on the Moon',
      mars: (rover: string, metres: string) => `${rover}, ${metres} of Mars`,
      europa: (ship: string, dives: number, ice: string) =>
        `${ship}, ${String(dives)} ${dives === 1 ? 'dive' : 'dives'}, ${ice} of ice`,
      over: 'The end',
      days: (days: string, name: string) => `${days} days of ${name}. It was you who did that.`,
      button: 'Play on freely',
      free: 'Your land stays yours. There are more jobs, more rockets and no plan at all.',
    },
  },
} as const;
