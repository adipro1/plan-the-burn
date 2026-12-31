import type { TouchAsk, TouchQuestion, TouchSign } from '../game/company/mars/asteroid.ts';

/** What is written over the visit to an asteroid. */

type Words = readonly [name: string, price: string];

const SAYS: Readonly<Record<TouchAsk, string>> = {
  where: 'Where do we touch it?',
  speed: 'Twenty metres left. How fast?',
  stay: 'Contact! How long do we stay?',
};
const CHOICES: Readonly<Record<TouchAsk, Readonly<Record<string, Words>>>> = {
  where: {
    pond: ['The pond of dust', 'Fine and rich. Nobody knows how deep it is'],
    ridge: ['The ridge', 'Coarse gravel. Less to take, but it holds'],
  },
  speed: {
    slow: ['As slow as a snail', 'Gentle. A hard crust would not even notice'],
    firm: ['A firm push', 'Breaks a crust. Goes deep where it is soft'],
  },
  stay: {
    short: ['Grab it and go', 'Takes what is there, and leaves'],
    long: ['A little longer', 'More in the head, and more time to sink'],
  },
};
const SIGNS: Readonly<Record<TouchSign, string>> = {
  'pond-loose': 'In the photos the pond looks very loose.',
  'pond-firm': 'In the photos the pond looks firm enough.',
  crust: 'The laser sees something like a crust.',
  dust: 'The laser sees soft dust.',
  sinking: 'The arm is sinking in!',
  holding: 'The ground holds.',
};
const NOTES: Readonly<Record<TouchAsk, (note: number) => string>> = {
  where: (grams) => `About ${String(grams)} g to hope for`,
  speed: (pace) => `${String(pace)} cm a second`,
  stay: (seconds) => `${String(seconds)} seconds on the ground`,
};
const CAPTIONS: Readonly<Record<string, string>> = {
  near: 'Half a kilometre of loose stones. Older than the Earth.',
  down: 'This takes fourteen minutes. We skip a few.',
  close: 'Nobody can land here. Nothing holds you.',
  touch: '',
  stays: '',
  leaves: 'Up and away. The gravel comes along for a while.',
  home: 'The small capsule flies home. It knows the way.',
  sinks: 'It goes in, and does not come out again.',
};
/** What a look into the head of the arm shows. */
const FOUND = {
  full: 'That is a lot of very old dust.',
  little: 'Not much. But nobody has older dust.',
  empty: 'A few grains. Well. They are ours.',
  sank: '',
} as const;

export const touchText = {
  height: 'Height',
  speed: 'Speed',
  speedUnit: 'cm/s',
  speedValue: (speed: number): string => (speed * 100).toFixed(0),
  heightUnit: 'm',
  heightValue: (m: number): string => m.toFixed(m < 20 ? 1 : 0),
  ground: 'On the ground',
  groundUnit: 's',
  /** What the clock shows before the touch. */
  nothing: '0',
  dust: 'Old dust',
  grams: (grams: number): string => `${String(grams)} g`,
  timer: 'Time to decide',
  call: ({ ask, sign }: TouchQuestion) => ({
    says: SAYS[ask],
    sign: SIGNS[sign],
    choice: (key: string): Words => CHOICES[ask][key] ?? [key, ''],
    note: (note: number | undefined): string => (note === undefined ? '' : NOTES[ask](note)),
  }),
  caption: (beat: string, story: keyof typeof FOUND | undefined): string =>
    beat === 'cup' && story ? FOUND[story] : (CAPTIONS[beat] ?? ''),
} as const;
