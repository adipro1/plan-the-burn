import type { MoonAsk, MoonCraftKey, MoonEnd, MoonQuestion } from '../game/company/rocket/moon.ts';

/** A landing on the Moon: what mission control says, and what the player can answer. */

type Words = readonly [name: string, price: string];

const SAYS: Readonly<Record<MoonAsk, string>> = {
  site: 'Three photos. Where do we land?',
  brake: 'How do we brake?',
  alarm: 'The computer reports trouble!',
  radar: 'The radar has lost the ground!',
  spot: 'There is the place. Do we take it?',
  dust: 'Dust. We see nothing any more.',
};

const CHOICES: Readonly<Record<MoonAsk, Readonly<Record<string, Words>>>> = {
  site: {
    plain: ['The plain', 'Flat and boring. That is good'],
    crater: ['The crater rim', 'Ice in the shadow. Steep in the light'],
    tube: ['The hole', 'A cave from old lava. Stones everywhere'],
  },
  brake: {
    late: ['Late and hard', 'Saves fuel. Has nothing in reserve'],
    book: ['By the book', 'Some fuel, some reserve'],
    early: ['Early and gently', 'Takes fuel. Forgives a weak engine'],
  },
  alarm: {
    go: ['Fly on', 'It may be nothing'],
    restart: ['Restart it now', 'Three seconds without an engine'],
    abort: ['Turn back', 'Back into orbit, without a landing'],
  },
  radar: {
    trust: ['Trust the map', 'The map may be wrong here'],
    look: ['Level out and look', 'Takes fuel until it finds the ground'],
  },
  spot: {
    take: ['Take it', 'Straight down from here'],
    move: ['Fly on a little', 'Takes fuel. The next one may be better'],
    abort: ['Turn back', 'Back into orbit, without a landing'],
  },
  dust: {
    down: ['Keep going down', 'If we drift, nobody sees it'],
    hold: ['Stop and steady it', 'Takes fuel'],
  },
};

const metres = (value: number) =>
  value < 0.1 ? 'no stones' : `stones up to ${value.toFixed(1)} m`;

/** The one thing that can be known about it. */
function signOf(call: MoonQuestion): string {
  switch (call.ask) {
    case 'site':
      return '';
    case 'brake':
      return call.engine === 'weak'
        ? 'The engine ran a little weak on the way in.'
        : 'The engine ran well on the way in.';
    case 'alarm':
      return call.alarm === 'again' ? 'It has come three times now.' : 'It came once.';
    case 'radar':
      return `The map may be wrong by ${String(call.map)} m here.`;
    case 'spot':
      if (!call.spot) return '';
      return `${String(call.spot.slope)}° steep, ${metres(call.spot.stone)}. It would lean ${String(
        Math.round(call.leans),
      )}°, and ${String(call.most)}° is fine.`;
    case 'dust':
      return call.drifts === 'aside'
        ? 'On the last picture it slid a little to the side.'
        : 'On the last picture it came straight down.';
  }
}

export const moonCall = (call: MoonQuestion) => ({
  says: SAYS[call.ask],
  sign: signOf(call),
  choice: (key: string): Words => CHOICES[call.ask][key] ?? [key, ''],
});

/** One line for each view. Empty where the picture says it all. */
const CAPTIONS: Readonly<Record<string, string>> = {
  away: 'Everything we know, getting smaller.',
  near: '',
  behind: 'Behind the Moon. Nobody hears us here.',
  orbit: 'Once around. We look for a place.',
  low: 'Fifteen kilometres. Engine in three, two, one.',
  brake: 'Ten minutes of braking. No air, so no parachute.',
  high: '',
  stopped: 'Off and on again.',
  look: 'There is the ground.',
  over: '',
  hover: '',
  move: 'A little further.',
  hold: 'Steady.',
  sink: '',
  still: '',
  rover: 'Go and have a look.',
  photo: '',
  gone: '',
  climb: 'Not today.',
  round: 'Next time.',
  ladder: '',
  two: 'Two people. Nobody else for 384 400 km.',
  flag: 'It will never move in any wind.',
  stand: 'Everyone they know is up there.',
};
const ENDS: Readonly<Record<string, string>> = {
  'still soft': 'It stands.',
  'still tilted': 'It stands. Sort of.',
  'still lies': 'It is down. On its side.',
  'still hard': 'That was not a small step.',
  'still far': 'It stands. Just not where we wanted.',
  'gone crashed': '',
  'gone empty': 'The tank was empty.',
};
export const moonCaption = (beat: string, end: MoonEnd | null): string =>
  ENDS[`${beat} ${end?.story ?? ''}`] ?? CAPTIONS[beat] ?? '';

export const moonText = {
  opening: 'To the Moon',
  skip: 'Skip',
  timer: 'Time to decide',
  height: 'Height',
  falls: 'Going down',
  along: 'Sideways',
  fuel: 'Fuel',
  heightValue: (m: number): readonly [string, string] =>
    m >= 1000 ? [(m / 1000).toFixed(m >= 10000 ? 0 : 1), 'km'] : [m.toFixed(m < 20 ? 1 : 0), 'm'],
  fallsValue: (speed: number) => Math.max(0, speed).toFixed(speed < 10 ? 1 : 0),
  fallsUnit: 'm/s',
  /** Fuel that would be left on the ground. */
  left: (seconds: number) =>
    seconds < 1 ? 'The tank would run dry' : `Fuel left for ${String(Math.round(seconds))} s more`,
  misses: (km: number) =>
    km < 1
      ? 'Lands there even with a weak engine'
      : `${String(Math.round(km))} km too far if the engine is weak`,
  photo: 'The first photo. Home is the small blue one.',
  photoTilted: 'The first photo. The Moon is level, we are not.',
} as const;

/** One sentence about how it ended, for the card and the news. */
export function moonEndText({ story, site, left, tilt, miss }: MoonEnd): string {
  switch (story) {
    case 'soft':
      return `It stands${
        site === 'crater'
          ? ' at the crater rim, next to the ice'
          : site === 'tube'
            ? ' beside the hole, and looks in'
            : ' on the plain'
      }, with fuel for ${String(Math.round(left))} s more.`;
    case 'tilted':
      return `It stands, but leans by ${String(Math.round(tilt))}°. The rover cannot get down.`;
    case 'lies':
      return 'It tipped over. It still sends pictures, all of them sideways.';
    case 'hard':
      return 'It came down hard and broke a leg. It sends, but it stays where it is.';
    case 'far':
      return `A good landing, ${String(Math.round(miss))} km from where we wanted.`;
    case 'aborted':
      return 'We turned back in time. The Moon will still be there.';
    case 'crashed':
      return 'It came down too fast. There is one more crater on the Moon now.';
    case 'empty':
      return 'The tank ran dry above the ground. It fell the rest of the way.';
  }
}

const TITLES: Readonly<Record<MoonEnd['story'], string>> = {
  soft: 'We are on the Moon',
  tilted: 'On the Moon, a little crooked',
  lies: 'On the Moon, lying down',
  hard: 'On the Moon, with a bang',
  far: 'On the Moon, somewhere else',
  aborted: 'Back in orbit',
  crashed: 'Lost on the Moon',
  empty: 'Out of fuel',
};
export const moonTitle = ({ story }: MoonEnd): string => TITLES[story];
export const moonCraftName: Readonly<Record<MoonCraftKey, string>> = {
  robot: 'Moon lander',
  crew: 'Moon lander for two',
};
