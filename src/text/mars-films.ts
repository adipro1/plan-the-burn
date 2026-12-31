import type {
  BounceAsk,
  BounceEnd,
  BounceQuestion,
  BounceSign,
} from '../game/company/mars/bounce.ts';

/** What is written over the films of the voyage to Mars and of the small landing. */

const km = (value: number) =>
  value >= 10_000
    ? `${String(Math.round(value / 1000))},000`
    : value >= 1000
      ? `${String(Math.floor(value / 1000))},${String(Math.round((value % 1000) / 10) * 10).padStart(3, '0')}`
      : String(Math.round(value / 10) * 10);

export const filmText = {
  opening: 'To the craft',
  skip: 'Skip',
  height: 'Height',
  speed: 'Speed',
  km,
  kmUnit: 'km',
  kms: (value: number) => value.toFixed(1),
  kmsUnit: 'km/s',
} as const;

export const swingText = {
  /** `free` is what the Earth gave, km/s. */
  captions: {
    comes: () => 'Once more past home.',
    past: (height: number) => `${km(height)} km over the ground. Hold on.`,
    bends: () => 'The Earth pulls, and the way bends.',
    away: (free: number) =>
      `${free.toFixed(1)} km/s from the Earth, for free. The red dot is Mars.`,
  },
  hot: 'Too low. The air up here is thin, but it is hot.',
} as const;

export const arriveText = {
  health: 'Health',
  fuel: 'Fuel',
  /** What the numbers show while nobody hears it. */
  nothing: '?',
  captions: {
    grows: (name: string) => `Seven months, and ${name} is there.`,
    burns: () => 'Brake now, or fly past forever.',
    behind: () => 'It has to brake behind the planet.',
    silence: () => 'No signal. Nobody can help it now.',
    back: (name: string) => `There! ${name} is in orbit.`,
    picture: () => '',
  },
  photo: 'The first picture. A river ran here once.',
} as const;

type Words = readonly [name: string, price: string];
const BOUNCE_SAYS: Readonly<Record<BounceAsk, string>> = {
  site: 'Where shall it bounce?',
  bags: 'When does the parachute let go?',
  roll: 'It still rolls. Let the air out?',
};
const BOUNCE_CHOICES: Readonly<Record<BounceAsk, Readonly<Record<string, Words>>>> = {
  site: {
    plain: ['The plain', 'Flat and calm. A good place to bounce'],
    dunes: ['The dunes', 'Soft sand, but steep and windy'],
    river: ['The old river', 'Stones everywhere, and more to find'],
  },
  bags: {
    high: ['At 40 m', 'Hits harder. The cloth is out of the way'],
    low: ['At 10 m', 'Hits softer. A gust could drag it along'],
  },
  roll: {
    stop: ['Now', 'It stops right here'],
    roll: ['Let it roll', 'It stops by itself, somewhere further on'],
  },
};
const FEELS: Readonly<Record<BounceQuestion['feels'], string>> = {
  thin: 'The air feels thin, so it falls fast.',
  right: 'The air feels as in the forecast.',
  thick: 'The air feels thick. That helps.',
  '': '',
};
const SIGNS: Readonly<Record<BounceSign, string>> = {
  '': '',
  gusts: 'It looks gusty at the ground.',
  calm: 'It looks calm at the ground.',
  'stones-ahead': 'The camera sees big stones ahead.',
  'hollow-here': 'The camera sees a hollow right here.',
};
const BOUNCE_ENDS: Readonly<Record<BounceEnd['story'], string>> = {
  soft: 'It stands. Best parcel ever.',
  tilted: 'It lies a little crooked, but it is awake.',
  stuck: 'Stuck between the stones, but it is awake.',
  torn: 'One bag burst. It is still awake.',
  hard: 'That was too hard for the bags. It does not answer.',
};
const BOUNCE_CAPTIONS: Readonly<Record<string, string>> = {
  near: 'No crane this time. Only bags.',
  hangs: 'The shield is off. There is the ground.',
  puffs: 'Bags!',
  hits: '',
  bounces: 'It is supposed to do that.',
  hops: 'And again.',
  rolls: '',
  shrinks: 'Air out.',
  opens: 'Unfold, please.',
};

export const bounceText = {
  count: 'Bounces',
  speedUnit: 'm/s',
  speedValue: (speed: number) => speed.toFixed(speed < 10 ? 1 : 0),
  heightValue: (m: number): readonly [value: string, unit: string] =>
    m >= 1000 ? [(m / 1000).toFixed(m >= 10_000 ? 0 : 1), 'km'] : [m.toFixed(m < 20 ? 1 : 0), 'm'],
  timer: 'Time to decide',
  call: ({ ask, sign, feels }: BounceQuestion) => ({
    says: BOUNCE_SAYS[ask],
    // What the air was like matters only while it still falls.
    sign: [ask === 'bags' ? FEELS[feels] : '', SIGNS[sign]].filter(Boolean).join(' '),
    choice: (key: string): Words => BOUNCE_CHOICES[ask][key] ?? [key, ''],
    note: (note: number | undefined): string =>
      note === undefined
        ? ''
        : ask === 'site'
          ? `Wind about ${note.toFixed(0)} m/s`
          : ask === 'bags'
            ? `Hits at about ${note.toFixed(0)} m/s`
            : `About ${note.toFixed(0)} m further`,
  }),
  caption: (beat: string, story: BounceEnd['story'] | undefined): string =>
    (beat === 'rises' || beat === 'gone') && story
      ? BOUNCE_ENDS[story]
      : (BOUNCE_CAPTIONS[beat] ?? ''),
} as const;
