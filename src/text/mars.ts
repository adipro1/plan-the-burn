import {
  HIGHEST,
  type MarsAsk,
  type MarsEnd,
  type MarsOption,
  type MarsQuestion,
  STEEPEST,
} from '../game/company/rocket/mars.ts';

/** A landing on Mars: what mission control says, and what the player can answer. */

type Words = readonly [name: string, price: string];

const SAYS: Readonly<Record<MarsAsk, string>> = {
  site: 'Three photos. Where do we land?',
  open: 'When does the parachute open?',
  lines: 'The lines of the parachute are twisted!',
  shield: 'The heat shield does not come off!',
  radar: 'Radar and camera do not agree!',
  spot: 'There is the place. Do we take it?',
  swing: 'The rover swings on its ropes.',
};

const CHOICES: Readonly<Record<MarsAsk, Readonly<Record<string, Words>>>> = {
  site: {
    plain: ['The plain', 'Flat and calm. Not much to find'],
    dunes: ['The dunes', 'Soft sand, steep sides, strong wind'],
    river: ['The old river', 'Water ran here once. Stones everywhere'],
  },
  open: {
    early: ['Early', 'More time. Pulls hard on the cloth'],
    book: ['By the book', 'As planned for normal air'],
    late: ['Late', 'Easy on the cloth. Close to the ground'],
  },
  lines: {
    wait: ['Wait', 'They may turn back by themselves'],
    spin: ['Turn against it', 'Costs fuel, but it works'],
  },
  shield: {
    again: ['Fire the bolts again', 'Costs nothing. May not be enough'],
    shake: ['Shake it off', 'Costs fuel, but it works'],
  },
  radar: {
    radar: ['Trust the radar', 'It may be measuring the falling shield'],
    camera: ['Trust the camera', 'It may be looking at dust'],
  },
  spot: {
    take: ['Take it', 'Straight down from here'],
    move: ['Fly on a little', 'Costs fuel. The next one may be better'],
  },
  swing: {
    down: ['Keep going down', 'It may land on two wheels'],
    calm: ['Wait until it is calm', 'Costs fuel'],
  },
};

/** What the landing camera sees of a place, in words. It is fine only if the wheels can take it. */
function groundOf({ slope, stone }: { readonly slope: number; readonly stone: number }): string {
  const ground =
    slope > STEEPEST
      ? 'Too steep. The wheels would slide.'
      : slope > 10
        ? 'Steep, but the wheels would just hold.'
        : slope > 4
          ? 'A gentle slope.'
          : 'Flat ground.';
  const stones =
    stone > HIGHEST
      ? 'There is a stone that is too big for the wheels.'
      : stone < 0.1
        ? 'No stones.'
        : stone < 0.3
          ? 'Only small stones.'
          : slope > STEEPEST
            ? 'The biggest stone is knee-high.'
            : 'The biggest stone is knee-high, and that is fine.';
  return `${ground} ${stones}`;
}

/** The one thing that can be known about it. */
function signOf({ ask, sign, spot }: MarsQuestion): string {
  switch (ask) {
    case 'site':
      return '';
    case 'open':
      return sign === 'thin'
        ? 'The air feels thinner than the forecast.'
        : sign === 'thick'
          ? 'The air feels thicker than the forecast.'
          : 'The air feels as in the forecast.';
    case 'lines':
      return sign === 'turning'
        ? 'On the camera they are slowly turning back.'
        : 'On the camera nothing moves.';
    case 'shield':
      return sign === 'one' ? 'One bolt still holds.' : 'Several bolts still hold.';
    case 'radar':
      return sign === 'shield'
        ? 'The shield is still falling right below us.'
        : 'The camera sees a lot of dust.';
    case 'spot':
      return spot ? groundOf(spot) : '';
    case 'swing':
      return sign === 'much' ? 'It swings far.' : 'It swings only a little.';
  }
}

export const marsCall = (call: MarsQuestion) => ({
  says: SAYS[call.ask],
  sign: signOf(call),
  choice: (key: string): Words =>
    call.last && key === 'move'
      ? ['Fly on a little', 'Costs fuel, and we must take the next one']
      : (CHOICES[call.ask][key] ?? [key, '']),
});

/** What an answer costs, below its name. `low` is a warning. */
export function marsCosts(
  { left, drifts, height }: MarsOption,
  back: number,
): readonly { readonly text: string; readonly low: boolean }[] {
  const costs = [];
  if (height !== undefined) costs.push({ text: `Opens at ${height.toFixed(0)} km`, low: false });
  if (left !== null)
    costs.push({
      text:
        left < 1 ? 'Too low, or out of fuel' : `Fuel left for ${String(Math.round(left))} s more`,
      low: left < 10,
    });
  if (drifts !== undefined && left !== null && left >= 1)
    costs.push({
      text: `Wind carries it ${String(Math.round(drifts / 10) * 10)} m`,
      low: drifts > back,
    });
  return costs;
}

/** One line for each view. Empty where the picture says it all. */
const CAPTIONS: Readonly<Record<string, string>> = {
  near: 'Seven months of flying. Seven minutes to land.',
  edge: '19,000 km/h. Here the air begins.',
  fire: 'Now the shield has to hold.',
  slower: '',
  opens: 'Parachute!',
  twist: '',
  held: '',
  drops: 'The shield is off. Now it can see the ground.',
  hang: 'The air is too thin. A parachute alone is not enough.',
  leaves: 'Let go, and engines on.',
  fly: '',
  hover: '',
  move: 'A little further.',
  sink: '',
  ropes: 'The crane lets the rover down.',
  calm: 'Steady.',
  touch: '',
  still: '',
  photo: '',
  gone: '',
};
const ENDS: Readonly<Record<string, string>> = {
  'still soft': 'It stands on Mars.',
  'still bent': 'It stands. One wheel does not look right.',
  'still stuck': 'It stands, and it is stuck.',
  'still far': 'It stands. Just not where we wanted.',
};
export const marsCaption = (beat: string, end: MarsEnd | null): string =>
  ENDS[`${beat} ${end?.story ?? ''}`] ?? CAPTIONS[beat] ?? '';

/** Two short sentences about how it ended, and why. */
export function marsEndText({ story, site, left, tilt, stone, miss, fall, side }: MarsEnd): string {
  switch (story) {
    case 'soft':
      return `The rover stands ${
        site === 'dunes'
          ? 'between the dunes'
          : site === 'river'
            ? 'where water once ran'
            : 'on the plain'
      }. The crane had fuel for ${String(Math.round(left))} s more.`;
    case 'bent':
      return side > fall
        ? `It touched the ground sideways, at ${side.toFixed(1)} m/s. One wheel is broken, so it will drive slowly.`
        : `It touched the ground too fast, at ${fall.toFixed(1)} m/s. One wheel is broken, so it will drive slowly.`;
    case 'stuck':
      return stone > 0.4
        ? `It came down on a stone of ${stone.toFixed(1)} m. It sends pictures, but it cannot drive away.`
        : `The ground is ${String(Math.round(tilt))}° steep. Its wheels slide, so it stays where it is.`;
    case 'far':
      return `A good landing, but the wind carried it ${String(
        Math.round(miss),
      )} m too far for the fuel of the crane. There is nothing to find here.`;
    case 'crashed':
      return `It hit the ground at ${String(Math.round(Math.hypot(fall, side)))} m/s. The rover is lost.`;
    case 'empty':
      return 'The crane ran out of fuel above the ground. The rover is lost.';
    case 'torn':
      return 'The parachute opened too fast and tore. Nothing could stop it any more.';
  }
}
const TITLES: Readonly<Record<MarsEnd['story'], string>> = {
  soft: 'We are on Mars',
  bent: 'On Mars, with a broken wheel',
  stuck: 'On Mars, and stuck',
  far: 'On Mars, somewhere else',
  crashed: 'Lost on Mars',
  empty: 'Out of fuel',
  torn: 'The parachute tore',
};
export const marsTitle = ({ story }: MarsEnd): string => TITLES[story];

export const marsText = {
  page: 'Landing on Mars: a trial',
  title: 'Landing on Mars',
  about: 'A first trial for chapter 4. It takes about two minutes. Your game is not touched.',
  honest:
    'In reality, a radio call to Mars takes many minutes, so nobody could answer in time. Here the landing waits for you.',
  start: 'Start the landing',
  loading: 'To Mars',
  failed: 'The landing could not be shown. Please reload the page.',
  again: 'Another landing',
  same: 'The same one again',
  game: 'To the game',
  phone: 'This needs a computer. Please open it on one.',
  noGraphics: 'This browser cannot draw 3D pictures.',
  skip: 'Skip',
  timer: 'Time to decide',
  height: 'Height',
  speed: 'Speed',
  push: 'Push',
  fuel: 'Fuel',
  heightValue: (m: number): readonly [string, string] =>
    m >= 1000 ? [(m / 1000).toFixed(m >= 10000 ? 0 : 1), 'km'] : [m.toFixed(m < 20 ? 1 : 0), 'm'],
  speedValue: (speed: number) => speed.toFixed(speed < 10 ? 1 : 0),
  speedUnit: 'm/s',
  pushValue: (push: number) => push.toFixed(1),
  pushUnit: 'g',
  photo: 'The first photo.',
  smooth: (mean: number, low: number) =>
    `Smoothness: ${String(mean)} pictures a second, slowest ${String(low)}`,
  copy: 'Copy the numbers',
  copied: 'Copied',
  signature: 'Mission control',
} as const;
