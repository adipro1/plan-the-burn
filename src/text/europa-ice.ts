import type { LastHand, LastWords, PlaceKind, Trouble } from '../game/company/europa/tour.ts';

/** What is written over the films at the ice: the dives, the last one, and the end of the ship. */

const percent = (share: number) => `${String(Math.round(share * 100))} %`;
/** Small amounts are not called nothing. */
const points = (value: number) =>
  value > 0 && value < 0.95 ? 'less than 1' : String(Math.round(value));
/** As everybody would say it, because "7 proof" is no English. */
const proofs = (value: number) =>
  `${points(value)} ${Math.round(value) === 1 && value >= 0.95 ? 'point' : 'points'} of proof`;
const areGone = (value: number) => (Math.round(value) === 1 ? 'is' : 'are');
type Words = readonly [name: string, about: string];
type Said = 'brave' | 'safe';

const km = (value: number) =>
  value >= 1000
    ? `${String(Math.floor(value / 1000))},${String(Math.round((value % 1000) / 10) * 10).padStart(3, '0')}`
    : value >= 30
      ? String(Math.round(value))
      : value.toFixed(1);

const troubles: Readonly<
  Record<
    Trouble,
    {
      readonly says: string;
      /** Where to look. What is seen there says more than anybody on board. */
      readonly watch: string;
      readonly signs: Readonly<Record<'bad' | 'fine', string>>;
      readonly choices: Readonly<Record<Said, Words>>;
      readonly after: Readonly<Record<'well' | 'bad' | 'safe', string>>;
    }
  >
> = {
  blind: {
    says: 'White dots! A chip goes blind.',
    watch: 'Watch the dots. More, or fewer?',
    signs: { bad: 'More and more dots.', fine: 'The dots are getting fewer.' },
    choices: {
      brave: ['Keep looking', 'Perhaps its sight comes back'],
      safe: ['Close that eye', 'The others go on without it'],
    },
    after: {
      well: 'Its sight is back. Just a snowstorm.',
      bad: 'Blind. It hardly saw a thing.',
      safe: 'One eye closed. The others keep looking.',
    },
  },
  off: {
    says: 'We are off our line.',
    watch: 'Watch the gap. Does it grow?',
    signs: { bad: 'The gap is growing.', fine: 'The gap stays the same.' },
    choices: {
      brave: ['Fly on', 'Nobody has planned this way. It may be a good one'],
      safe: ['Steer back', 'It is only fuel'],
    },
    after: {
      well: 'Best wrong turn ever.',
      bad: 'Too much radiation on this way. That hurt.',
      safe: 'Back on the line.',
    },
  },
  hot: {
    says: 'The memory is getting hot.',
    watch: 'Watch it glow. Does it spread?',
    signs: { bad: 'And hotter, every second.', fine: 'It has stopped climbing.' },
    choices: {
      brave: ['Keep saving', 'It may hold'],
      safe: ['Save only half', 'The other half cools down'],
    },
    after: {
      well: 'It held. Somebody exhales.',
      bad: 'Half of the old finds have melted away.',
      safe: 'Cooler. And half as curious.',
    },
  },
  restart: {
    says: 'The computer has started again.',
    watch: 'Watch the bar. Does it get through?',
    signs: { bad: 'And again. It stumbles.', fine: 'Only once. It sounds awake.' },
    choices: {
      brave: ['Let it wake up', 'It has to be quick, the ice does not wait'],
      safe: ['Only the basics', 'Slow, simple, and it works'],
    },
    after: {
      well: 'Awake again, right on time.',
      bad: 'It slept through the best part.',
      safe: 'Basics only. Better than nothing.',
    },
  },
};

export const diveText = {
  height: 'Height',
  speed: 'Speed',
  km,
  kmUnit: 'km',
  kms: (value: number) => value.toFixed(1),
  kmsUnit: 'km/s',
  health: 'Health',
  radar: 'Radar',
  risk: 'Memory fails',
  percent,
  nobody: 'If nobody says anything, the crew decides.',
  timer: 'Time to decide',
  falls: (number: number, place: string, low: boolean) =>
    low ? `${place}. And this time, low.` : `Dive ${String(number)}. ${place}.`,
  skims: {
    crack: 'Longer than Italy, and nobody knows how deep.',
    broken: 'Plates of ice. They have drifted, and frozen again.',
    plain: 'So smooth. Here the radar sees deep.',
  } satisfies Record<PlaceKind, string>,
  lowest: { high: 'Everything is looking now.', low: 'Everything is looking now. Hold on.' },
  leaves: 'And away again, out of the radiation.',
  troubles,
  /** What an answer does, told before it is given. `finds` is a share, `health` what it costs. */
  effect: (
    one: { finds?: number; health?: number; rounds?: number; melts?: true },
    old: number,
  ): string => {
    const all = [
      one.finds === undefined
        ? 'All finds of this dive'
        : one.finds > 1
          ? `${percent(one.finds - 1)} more finds`
          : `Only ${percent(one.finds)} of the finds`,
      one.health ? `−${percent(one.health)} health` : '',
      one.rounds ? 'one dive less' : '',
      one.melts
        ? old > 0
          ? `but half of the older ones melt (${proofs(old / 2)})`
          : 'and nothing older is there to melt'
        : '',
    ];
    return all.filter(Boolean).join(', ');
  },
  ifWell: 'If it goes well',
  ifBad: 'If not',
  always: 'For sure',
  memory: 'In the memory',
  saved: (found: number) => `+${proofs(found)}`,
  savedAbout: 'Safe only when it is at home.',
  lost: 'All lost',
  /** The whole memory has failed, and perhaps the heat had taken something before. */
  lostAbout: (gone: number, after: boolean) =>
    after
      ? `Then the whole memory failed too. Another ${proofs(gone)} ${areGone(gone)} gone.`
      : `The memory has failed. ${proofs(gone)} ${areGone(gone)} gone.`,
  melted: (gone: number) =>
    `Half of the older finds have melted: −${proofs(gone)}. The new ones are fine.`,
  /** Nothing older was there. */
  spared: 'Far too hot. But nothing older was there to melt.',
  sparedAfter: 'Far too hot. Lucky that the memory was empty.',
} as const;

export const lastText = {
  falls: 'One last time. Lower than ever.',
  lowest: 'Ten kilometres over the ice. Radar on.',
  /** The picture, from the top to the bottom. */
  surface: 'That is the surface.',
  /** The electronics are old by now, and the picture shows it. */
  tired: 'The surface. Its eyes are tired by now.',
  ice: 'Ice. Nothing but ice.',
  broke: 'The power is gone.',
  again: 'It is back. Only blurred.',
  bottom: 'There. The ice ends.',
  water: 'And under it, water.',
  silence: '',
  spot: '',
  on: 'Nobody knows what that was.',
  end: 'There is water under the ice.',
  depth: 'Under the surface',
  depthUnit: 'km',
  depthValue: (value: number) => value.toFixed(1),
  ends: (value: number) => `${value.toFixed(1)} km`,
} as const;

const sent: Readonly<Record<LastWords, string>> = {
  thanks: '“Thank you. For everything.”',
  sleep: '“Sleep well. You have been awake for so long.”',
  hello: '“Say hello from us.”',
};
export const goodbyeText = {
  signal: 'Its signal',
  stopped: 'Silent',
  sent,
  /** The words travel for the better part of an hour, as everything out here. */
  hears: (name: string) => `${name} has heard it.`,
  why: 'So that it never falls into that ocean, it falls here.',
  press: 'Press it',
  pressAbout: 'Take your time.',
  button: 'Last command',
  hand: {
    mina: (age: number) => `Mina, ${String(age)}. She does not look at anybody.`,
    me: 'This one is yours.',
  } satisfies Record<LastHand, string | ((age: number) => string)>,
  falls: '',
  flash: '',
  stops: 'The signal stops.',
  silence: (name: string) => `Good night, ${name}.`,
} as const;
