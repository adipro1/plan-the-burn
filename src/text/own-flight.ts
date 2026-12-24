import type { RocketEnd } from '../sim/rocketAscent.ts';
import { rocketText } from './rocket.ts';

/** Everything that is said while an own rocket flies, and about what came of it. */

/** What people say to each view of the film. An empty line leaves the picture alone. */
const captions: Readonly<Record<string, string>> = {
  count: 'Everybody is behind the wall.',
  ignite: 'Ignition.',
  away: 'Lift-off. This one is yours.',
  climb: 'The air gets thin, and the sky dark.',
  cough: 'Something is wrong with an engine.',
  cutoff: 'Engine off. From here it coasts.',
  part: 'That part has done its work.',
  rise: 'No engine, and still climbing.',
  highest: 'As high as it gets.',
  round: 'It goes round the Earth now.',
  fall: 'The nose comes home alone.',
  chute: 'The parachute is open.',
  splash: 'And down. The boat has seen it.',
  wobble: 'It leans.',
  tumble: 'It turns over.',
  loss: 'Gone. Nobody was near it.',
  again: 'Once more, slowly.',
  stuck: 'Full fire, and it does not move.',
  still: 'Engine off. It stands where it stood.',
  impact: 'It comes straight back down.',
};

/**
 * What helps against a fault that only a test finds. There is no test stand for rockets yet, so the
 * card says what the player can really do.
 */
const NOT_YET: Readonly<Record<string, string>> = {
  'fire-on-the-stand': 'Fly again. Every flight makes this engine better',
  'shake-it': 'Build another one. This was bad luck',
  'test-in-vacuum': 'Build another one. This was bad luck',
};
const changes: Readonly<Record<string, string>> = { ...rocketText.changes, ...NOT_YET };

const lost: Readonly<Partial<Record<RocketEnd, string>>> = {
  'tipped-over': 'It fell over',
  exploded: 'It blew up',
  'broke-up': 'It broke apart',
  'no-liftoff': 'It never left the pad',
  'wrong-orbit': 'It missed its orbit',
};

/** What is said while the rocket goes to its pad. */
const road: Readonly<Record<string, string>> = {
  walk: 'Walking pace. Nobody wants to stay in the hall.',
  near: 'There is the pad.',
  raise: 'And up.',
  stands: 'It stands.',
};

/** The engines on the test stand: what is said while they burn, and what came of it. */
const stand = {
  thrust: 'Thrust',
  captions: {
    watch: 'Everybody is in the bunker.',
    light: 'Ignition.',
    near: 'Hold on.',
    cough: 'That does not sound right.',
    button: 'Off!',
    calm: 'Engines off. It held.',
    bang: 'There it goes.',
    after: 'Everybody is fine.',
    wreck: 'The engine is not.',
  } as Readonly<Record<string, string>>,
  hard: 'More than it will ever need.',
  inTime: 'Off, just in time.',
  title: {
    clean: 'It ran clean',
    found: 'Caught in time',
    exploded: 'It blew up on the stand',
  },
  /** What was found, by the key of the fault, and that it is mended. */
  found: {
    'cracked-chamber': 'A crack in a combustion chamber. A new one is in.',
    'worn-pump': 'A worn pump that was about to stop. A new one is in.',
    'dirty-injector': 'Dirt in an injector. It is clean again.',
    'thin-seam': 'A thin seam in the tank. It is welded again.',
  } as Readonly<Record<string, string>>,
  clean: 'Thirty seconds of fire, and nothing showed.',
  broke: 'A good engine that could not take the hard firing. A new one is in.',
  better: 'Better here than in the air. Nobody was near it.',
  chance: 'Chance that it works',
  before: 'Before',
  now: 'Now',
  between: (low: string, high: string) => `${low} to ${high} %`,
  cost: 'Cost',
  took: 'Time',
  days: (days: number) => (days === 1 ? '1 day' : `${String(days)} days`),
} as const;

export const ownFlightText = {
  captions,
  road,
  stand,
  problems: rocketText.problems,
  changes,
  height: 'Height',
  speed: 'Speed',
  skip: 'Skip',
  /** The moment of its own. */
  space: { line: '100 km', name: 'This is space' },
  peak: (height: string) => `${height}, the highest point`,
  title: {
    orbit: 'It is in orbit',
    space: 'Your rocket was in space',
    record: 'Higher than ever',
    back: 'Up, and safely back',
    hard: 'Up, and down hard',
    short: 'Not high enough',
    lost: (end: RocketEnd) => lost[end] ?? 'Not high enough',
  },
  highest: 'Highest point',
  /** Under the small line that shows how far up it came. */
  toSpace: 'The way to space',
  toJob: 'What the job needs',
  safer: (engine: string) => `The ${engine} engine is safer now.`,
  record: 'New record',
  /** For a test flight there is no money, and that is fine. */
  test: 'A test flight. It paid in knowledge.',
  paid: 'for the job',
  unpaid: 'The job is not done, so nobody pays.',
  helps: 'What helps',
  safe: 'Nobody was near it.',
  home: 'Back to the land',
  replay: 'Again, slowly',
} as const;
