import type { RocketEnd } from '../sim/rocketAscent.ts';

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

/** Stand-in until the words of the workshop are here: `rocketText.problems` and `.changes`. */
const problems: Readonly<Record<string, string>> = {
  'too-weak': 'It is too heavy to leave the ground.',
  'tips-over': 'Without fins it tips over after a few seconds.',
  'too-fast-in-thick-air': 'It gets so fast that the air tears it apart.',
  'burns-against-its-weight': 'It burns most of its fuel just to stay up.',
  'too-short': 'It runs out of fuel too early.',
  'too-low': 'It does not get high enough for this job.',
  'nose-stays-shut': 'This nose never opens in space.',
  explosion: 'An engine blew up.',
  'engine-stop': 'An engine stopped too early.',
  'weak-engine': 'An engine lost its strength.',
  'booster-explosion': 'A booster blew up.',
  leak: 'A valve leaked, and the fuel ran out.',
  'loose-fin': 'A fin came off.',
  drift: 'It lost its sense of direction.',
  'stuck-joint': 'The stages did not let go of each other.',
  'stuck-fairing': 'The nose did not open.',
};
const changes: Readonly<Record<string, string>> = {
  'add-stage': 'Add a stage',
  'more-engines': 'Use more engines',
  'less-weight': 'Make it lighter',
  'add-boosters': 'Add boosters',
  'add-fins': 'Add fins',
  'use-steering-engine': 'Use an engine that steers',
  'fewer-boosters': 'Use fewer boosters',
  'fewer-engines': 'Use fewer engines',
  'shorter-rocket': 'Make it shorter',
  'longer-tank': 'Use a longer tank',
  'less-payload': 'Carry less',
  'use-fairing': 'Use a nose that opens',
  'fire-on-the-stand': 'Fire the engine on a stand first',
  'shake-it': 'Shake the rocket before it flies',
  'test-in-vacuum': 'Test it without air first',
};

const lost: Readonly<Partial<Record<RocketEnd, string>>> = {
  'tipped-over': 'It fell over',
  exploded: 'It blew up',
  'broke-up': 'It broke apart',
  'no-liftoff': 'It never left the pad',
  'wrong-orbit': 'It missed its orbit',
};

export const ownFlightText = {
  captions,
  problems,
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
    short: 'Not high enough',
    lost: (end: RocketEnd) => lost[end] ?? 'Not high enough',
  },
  highest: 'Highest point',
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
