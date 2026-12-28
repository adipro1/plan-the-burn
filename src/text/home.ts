/** Everything that is said on the way home of the return capsule. */

/** The dummy. It says little, and it has never complained. */
export const DUMMY = 'Norman';

/** The first call: how deep it goes into the air. */
const way = {
  says: 'How do we bring him down?',
  signs: {
    green: 'All lights are green.',
    pressure: 'The fuel pressure is low. The engine may stop early.',
    tile: 'One block of the heat shield sounds hollow.',
  },
  choices: {
    steep: ['Steep', 'Short, hot and hard. A weak engine matters least here.'],
    middle: ['In between', 'The way it is in the book.'],
    flat: ['Flat', 'Long and gentle. If the engine stops early, he skips off.'],
  },
  push: 'Push',
  heat: 'Heat',
  idle: 'No answer means in between.',
} as const;

/** The second call: the parachute that is only half open. */
const line = {
  says: 'Only half of it has opened!',
  signs: {
    breathes: 'It is still moving. It may open by itself.',
    across: 'A line lies across it. It will not open.',
  },
  sea: { calm: 'The sea is calm.', rough: 'Big waves come up to meet him.' },
  choices: {
    cut: ['Cut it off, take the spare', 'The spare is small, and it always opens.'],
    wait: ['Give it time', 'It frees itself, or it never does.'],
  },
  /** What waiting means once a line can be seen. */
  caught: 'He goes in with half a parachute.',
  lands: 'Hits the water at',
  worst: 'If not',
  speed: (metres: number) => `${String(Math.round(metres))} m/s`,
  cracks: 'The capsule cracks',
  idle: 'No answer means waiting.',
} as const;

/** What is said to each view. An empty line leaves the picture alone. */
const captions: Readonly<Record<string, string>> = {
  burn: 'Engine on. It pushes against the flight.',
  apart: 'The engine has done its work.',
  glow: 'The first air.',
  out: 'It has skipped off the air, like a stone off a lake.',
  silence: 'No radio. The fire is in the way.',
  gone: `That was ${DUMMY}. Most of him is still up there.`,
  knife: 'Loose. Now the spare.',
  opens: 'There it goes.',
  stuck: 'It does not open.',
  drift: 'He goes round and round. The battery does not.',
};

/** What Norman says. His voice was recorded before the flight, with an answer for everything. */
const dummy: Readonly<Record<string, string>> = {
  window: 'Is it warm in here?',
  hole: 'I can see outside. There was no window there.',
  blue: 'Still here. Still plastic.',
  again: 'I was nearly down.',
  soft: 'Was that all?',
  splash: 'I have had worse Mondays.',
  late: 'I did not go anywhere.',
  far: 'Lovely view. No boat.',
  hard: 'I used to be taller.',
  leak: 'It smells of burnt cork in here.',
  field: 'Is this the sea?',
};

const lands = {
  spain: 'in Spain',
  morocco: 'in Morocco',
  algeria: 'in Algeria',
  desert: 'at the edge of a desert',
  africa: 'in Africa',
  asia: 'in Asia',
  australia: 'in Australia',
  america: 'in America',
  brazil: 'in Brazil',
} as const;

/** What came of it, for the card afterwards. */
const story = {
  soft: ['Home, soft and dry', 'Right beside the boat.'],
  splash: ['Home, with a splash', 'The spare parachute was enough.'],
  late: ['Home, a little late', 'The boat had to go and find him.'],
  hole: ['Home, with a hole', 'The shield burned through. Nobody could have sat in there.'],
  hard: ['Down, and hard', 'The capsule cracked. Nobody could have sat in there.'],
  field: ['Down, in a field', 'The engine stopped early, so he flew on over the land.'],
  far: ['Down, far away', 'The engine stopped early, so he flew on and on.'],
  burnt: ['Burnt up', 'Too steep for this shield.'],
  sunk: ['Sunk', 'Half a parachute and big waves were too much.'],
  adrift: ['It never came down', 'The engine stopped too early to leave the orbit.'],
} as const;

export const homeText = {
  name: DUMMY,
  /** On a note beside the seat, in lines. */
  note: ['Please do', 'not feed', 'the dummy'],
  way,
  line,
  captions,
  dummy,
  timer: 'Seconds left to decide',
  height: 'Height',
  push: 'Push',
  heat: 'Heat',
  g: (push: number) => `${push.toFixed(1)} g`,
  silent: 'No radio',
  skip: 'Skip',
  /** The boat comes later than planned. */
  days: (days: number) => (days === 1 ? 'The next day.' : `${String(days)} days later.`),
  soon: 'There is the boat.',
  alone: 'No boat anywhere.',
  field: (land: keyof typeof lands) => `A field ${lands[land]}. Nobody there had asked for him.`,
  hits: { hard: 'That was hard.', sunk: 'It lies too deep in the water.' },
  sunk: 'He has the deep sea to himself now.',
  story,
} as const;
