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
  thin: 'The air is almost behind it.',
  strap: 'Boosters away.',
  split: 'The first stage is done. The next one takes over.',
  jam: 'The stages should part now.',
  shell: 'The nose opens. No air left to hide from.',
  stiff: 'The nose should open now.',
  leak: 'Something runs out of the tank.',
  proud: 'Eight still burn, and that is enough.',
  push: 'Faster now, not higher.',
  coast: 'It coasts up to the top of its path.',
  relight: 'The engine lights once more.',
  stop: 'Almost fast enough.',
  dry: 'Out of fuel, and still too slow.',
  release: 'A gentle push, and it flies on its own.',
  sunrise: 'The first morning up there.',
  glow: 'The air catches it again.',
};

/** What the slow replay shows, by what decided the flight. */
const why: Readonly<Record<string, string>> = {
  explosion: 'A hidden flaw near the engine. Then everything at once.',
  'booster-explosion': 'Fire comes out of the side of a booster, not the end.',
  'engine-stop': 'The engine dies, and there is no other.',
  'weak-engine': 'This engine never got its full strength.',
  leak: 'A valve leaks. That fuel is missing later.',
  'stuck-joint': 'One bolt holds. The next engine cannot light.',
  'stuck-fairing': 'One lock holds, and the nose opens only halfway.',
  drift: 'It lost its sense of direction.',
  air: 'Too fast, too low. The air was stronger.',
};
/** Said instead of the usual words, where a flight went another way. */
const instead = {
  /** With this many engines still burning, in words. */
  proud: (left: number) => `${COUNTS[left] ?? String(left)} still burn, and that is enough.`,
  cutoff: 'Engine off. Now it coasts up.',
  drift: 'It believes that it is fast enough. It is not.',
  stray: 'It goes round the Earth, but not where it should.',
  shut: 'In orbit, but the nose never came off.',
  end: 'It was too slow to stay up.',
  fall: 'It comes down again, very fast.',
} as const;
const COUNTS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'] as const;

/**
 * What helps against a fault that only a test finds. The stand fires engines, but nobody can shake a
 * rocket or take its air away yet, so the card says what the player can really do.
 */
const NOT_YET: Readonly<Record<string, string>> = {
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
  why,
  instead,
  road,
  stand,
  problems: rocketText.problems,
  changes,
  height: 'Height',
  speed: 'Speed',
  skip: 'Skip',
  /** The moment of its own. */
  space: { line: '100 km', name: 'This is space' },
  orbit: { line: 'Orbit', name: 'It falls round the Earth and never lands' },
  way: 'Its way round the Earth',
  peak: (height: string) => `${height}, the highest point`,
  title: {
    first: 'Your first orbit',
    phase: 'So near, and then not',
    slow: 'Too slow for an orbit',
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
  /** What the card says about a flight into an orbit. */
  up: {
    orbit: 'Orbit',
    round: (every: string) => `Once round in ${every}`,
    first: 'The first rocket of yours up there',
    delivered: (mass: string) => `${mass} set free, right where it should be.`,
    craft: 'Your satellite flies on its own now.',
    seats: (count: number, full: boolean) =>
      full
        ? `All ${String(count)} passengers are set free. Not one seat was empty.`
        : count === 1
          ? 'Your passenger is set free.'
          : `Your ${String(count)} passengers are set free.`,
  },
  /** What came of the part after the climb, by what it was. */
  phases: {
    home: {
      success: 'The capsule is home, and all is well inside.',
      partial: 'The capsule is home, but it had a hard way.',
      lost: 'The capsule did not come home.',
    },
    rescue: {
      success: 'The lost satellite is awake again.',
      partial: 'The lost satellite is awake, but not for long.',
      lost: 'The lost satellite stays lost.',
    },
    junk: {
      success: 'One dead rocket less up there.',
      partial: 'The dead rocket flies lower now. It takes longer to fall.',
      lost: 'The dead rocket is still there.',
    },
    telescope: {
      success: 'The new part sits where it belongs.',
      partial: 'The new part holds, but it is crooked.',
      lost: 'The new part has drifted away.',
    },
    station: {
      success: 'Your station is open.',
      partial: 'Your station is up, but not all of it has opened.',
      lost: 'The station did not wake up.',
    },
    dock: {
      success: 'The two are one now.',
      partial: 'They hold together, though not quite straight.',
      lost: 'They never met.',
    },
  } as Readonly<Record<string, Readonly<Record<'success' | 'partial' | 'lost', string>>>>,
  money: {
    before: 'Paid when they signed',
    seats: 'Paid by your passengers',
    refund: 'Given back to your passengers',
  },
  home: 'Back to the land',
  replay: 'Again, slowly',
} as const;
