import type { Call, Skill } from '../data/company/astronauts.ts';
import type { Seats, Warning } from '../data/company/capsules.ts';
import { DUMMY } from './home.ts';

/** Everything that is said about the crew capsule, before, on and after a flight with people. */

/** What each of the fourteen brings along, and what they say where nobody of us has been yet. */
export interface FlyerText {
  /** Why it has to be now. On the card where the player chooses. */
  readonly wish: string;
  /** What floats beside them, and which shape it has. */
  readonly takes: string;
  /** At the foot of the tower, into all the cameras. */
  readonly goes: string;
  /** The first words with the whole Earth in the window. */
  readonly earth: string;
  /** Into the silence, after the fire and before the splash. */
  readonly back: string;
}

export const flyers: Readonly<Record<string, FlyerText>> = {
  ines: {
    wish: 'Once, I want to arrive somewhere that has no harbour.',
    takes: 'The ferry’s old whistle',
    goes: 'The 16:40 is cancelled today. Tell them why.',
    earth: 'All that water, and I know every bit of it. I never knew it was round.',
    back: 'Harbour in sight. No, the sea in sight. The sea will do.',
  },
  bogdan: {
    wish: 'Vesna says I should finally look out of a proper window.',
    takes: 'A ticket for line 7',
    goes: 'I am on time. Please write that down for Vesna.',
    earth: 'Vesna. I have been looking out of the wrong window for 28 years.',
    back: 'Next stop, the sea. Everybody changes there.',
  },
  wanjiru: {
    wish: 'I have run out of places to land. Help me.',
    takes: 'A feather from the old plane',
    goes: 'If they are dancing when I come back, do not stop them.',
    earth: 'There is not one border on it. I have flown over so many of them. They are not there.',
    back: 'Hello, air! I missed you. You are very hot today.',
  },
  emil: {
    wish: 'I tell people not to be afraid all day. I should check.',
    takes: 'A drawing by his daughters',
    goes: 'I am fine. I am really fine. No, I am terrified. There, I said it.',
    earth: 'Girls. Everybody you have ever met is down there. And nobody is holding it up.',
    back: 'You can stop holding hands now, everybody. I will too.',
  },
  soledad: {
    wish: 'I have been as high as you can walk.',
    takes: 'Julio’s old carabiner',
    goes: 'One step, and the next. The stairs here are easy.',
    earth: 'We were so high up, Julio. And it was still at the very bottom.',
    back: 'Coming down is the hard half. I know. I am here.',
  },
  kenji: {
    wish: 'I want to hear a place where nothing hums.',
    takes: 'A tuning fork',
    goes: 'The rocket is a B flat. I have told it that this is good.',
    earth:
      'So this is where all the noise is kept. From here it is one note, held for a very long time.',
    back: 'It is singing. The whole shield is singing. Please do not talk.',
  },
  priya: {
    wish: 'I promise to look at only one thing. All of it.',
    takes: 'A small stone',
    goes: 'I have one stone with me. All right. Two.',
    earth: 'It is one stone. It is all just one stone, and somebody has painted the sea on it.',
    back: 'I am inside a volcano that is falling. It is wonderful. I want to go home.',
  },
  callum: {
    wish: 'Everybody down there would be so quiet. Imagine.',
    takes: 'The bell of his bicycle',
    goes: 'Gran! Row one! That is my gran!',
    earth: 'I had a joke for this. I had been working on it for weeks. It is gone.',
    back: 'Over water, Gran. I know. I can swim now. A bit.',
  },
  zofia: {
    wish: 'Forty years in tubes, and not one had a window.',
    takes: 'The good spoon',
    goes: 'There is soup for everybody in the canteen. Go and eat while I am gone.',
    earth: 'So many kitchens. Somewhere down there it is always time to eat.',
    back: 'It is as hot as my galley. I have cooked in worse.',
  },
  obinna: {
    wish: 'Thirty-one children think that I have already been.',
    takes: 'A pencil with teeth marks',
    goes: 'No homework today! Look up! That is the homework!',
    earth: 'Class. Please put down your pencils. I do not have a sentence for this.',
    back: 'Children, this is what I meant by friction.',
  },
  maren: {
    wish: 'Somebody has to go first. I do not mind.',
    takes: 'A wire with her brother’s label',
    goes: 'Do not cry. Any of you. I mean it.',
    earth: 'It is blue. That one I can see. Nobody has to tell me. It is so blue.',
    back: 'Still in one piece. Tell my brother. Tell him first.',
  },
  tariq: {
    wish: 'I have said goodbye to so many of them.',
    takes: 'The headset from the tower',
    goes: 'This is my first flight. Of any kind. I thought you should know.',
    earth: 'To all stations, to everybody down there. You are doing well. I can see all of you.',
    back: 'Requesting permission to land. From anyone.',
  },
  odile: {
    wish: 'I have less time than the others. That is a very good reason.',
    takes: 'A small yellow note',
    goes: 'I have written on it: “Look out of the window.” As if I could forget.',
    earth: 'I will lose so many things, they say. Not this one. This one I keep.',
    back: 'I remember everything. Come and get me before I am finished telling it.',
  },
  davi: {
    wish: 'Somebody told me that you do not have to be sure. Is that true?',
    takes: 'His old goalkeeper’s glove',
    goes: 'If I get anything wrong, sorry. If I do not, that is for my mum.',
    earth: 'Mum. It is right there. I could put my arms round it. I would not let it go in.',
    back: 'Last minute. I am good in the last minute.',
  },
};

const capsule = {
  title: 'Crew capsule',
  seats: { 1: 'One seat', 3: 'Three seats' } satisfies Record<Seats, string>,
  seatsName: 'Seats',
  air: 'Air',
  days: (days: number) => (days === 1 ? '1 day' : `${String(days)} days`),
  shield: 'Heat shield',
  thick: (mm: number) => `${String(mm)} mm`,
  escape: 'Escape rocket',
  spare: 'Second parachute',
  windows: 'Windows',
  on: 'On board',
  off: 'Left out',
  less: 'Less',
  more: 'More',
  home: 'Comes home',
  /** The honest number, with one decimal only where it matters. */
  chance: (share: number) =>
    share > 0.985 ? `${(share * 100).toFixed(1)} %` : `${String(Math.round(share * 100))} %`,
  weight: 'Weight',
  carries: (kg: string) => `Your rocket lifts ${kg}`,
  heavy: 'Too heavy for your rocket',
  open: 'Look inside',
  close: 'Close it',
  done: 'That is the one',
  /** Toni about the capsule as it stands there. */
  says: {
    good: 'I would let my own sister fly in that.',
    heavy: 'Safe as a bank. And as heavy. Your rocket stays on the ground.',
    dummy: `${DUMMY} goes first. He has volunteered. He always does.`,
    tried: 'Nothing on it is new any more. That is the best thing I can say about it.',
  },
  trying: {
    title: 'Try the escape rocket',
    about: 'From the pad, with nobody in it.',
    done: 'Escape rocket tried',
    button: (money: string, days: number) => `Try it, ${money}, ${String(days)} days`,
    dummy: `${DUMMY} has flown in it`,
    noDummy: `${DUMMY} has not flown in it yet`,
  },
  tried: {
    fine: [
      'It works',
      'Off the pad in one second. Whoever sits in it will have a sore neck and a birthday.',
    ],
    late: [
      'It lit a second late',
      'A dirty contact. It is mended now. With people on board, that second is long.',
    ],
  },
} as const;

/** What Toni says aloud before a launch. Short, so that nobody can have missed it. */
const warnings: Readonly<Record<Warning, string>> = {
  'no-escape': 'There is no escape rocket. If this one breaks, nobody gets them out.',
  'no-escape-test': 'Nobody has ever tried the escape rocket.',
  'no-dummy': `${DUMMY} has not flown in it. You would be sending a person first.`,
  'thin-shield': 'The heat shield is thin. With one bad block it burns through.',
  'no-spare': 'There is one parachute. One.',
  'little-air': 'The air is only enough if nothing takes longer.',
  tired: 'Somebody in there is worn out.',
  untrained: 'Somebody in there has never practised an emergency.',
};

const choosing = {
  title: { 1: 'Who goes first?', 2: 'Which two go?', 3: 'Who goes?' } satisfies Record<
    Seats | 2,
    string
  >,
  seat: 'Free seat',
  above: 'In your station',
  ready: 'Ready',
  /** What somebody can do best and worst of what may happen on a flight. */
  good: {
    pilot: 'Can stop a spin',
    hands: 'Finds smoke and leaks',
    science: 'Gets the power back',
    nerve: 'Steady on the way down',
  } satisfies Record<Skill, string>,
  bad: {
    pilot: 'Bad at steering',
    hands: 'Clumsy when it smokes',
    science: 'Lost without power',
    nerve: 'Shaky on the way down',
  } satisfies Record<Skill, string>,
  calm: ['Very nervous', 'Nervous', 'Calm', 'Very calm'],
  ask: 'Before you say go',
  still: 'Fly anyway',
  back: 'Go back',
  go: 'Good morning',
  /** What still helps, beside the warning that it helps against. */
  fix: { capsule: 'Change it', dummy: `${DUMMY} first`, test: 'Try it first' },
  takes: 'Takes along',
  practised: (things: string) => `Has practised ${things}`,
  never: 'Has never practised an emergency',
  grounded: 'Cannot fly now',
} as const;

/** One line for each view. An empty one leaves the picture alone. */
const captions: Readonly<Record<string, string>> = {
  dawn: 'Launch day.',
  walk: '',
  wave: '',
  lift: 'Going up. Nobody speaks.',
  hatch: 'One look back.',
  town: 'In town the bakery is shut. Everybody is out here.',
  tower: 'Nobody in it. Only a rocket on top that knows one trick.',
  pull: 'Go!',
  pulled: 'The escape rocket pulls them away.',
  far: 'It lets go of the capsule.',
  turned: 'The tower has done its work.',
  cloth: 'The parachute is open.',
  high: 'The rocket is gone. The capsule falls back by itself.',
  days: '',
  burn: 'Engine on. It is time to go home.',
  apart: 'Only the shield is left now.',
  glow: 'The first air.',
  silence: 'No radio.',
  hush: 'Nobody down here says a word.',
  under: 'There it is!',
  splash: '',
  boat: '',
  gone: '',
  shore: '',
};

/** The first question: something happens up there. */
const above = {
  says: 'What do they do?',
  /** What the time that it takes means for the way home, in tenths. */
  price: [
    'Over in a moment',
    'Takes the evening. The way home gets 1 in 10 harder',
    'Takes the whole night. The way home gets 2 in 10 harder',
  ],
  one: (name: string) => `What do you tell ${name}?`,
  idle: (name: string) => `Say nothing, and ${name} decides.`,
};
/** The second: how the nose is held in the fire. */
const down = {
  says: 'Who holds the nose up?',
  one: (name: string) => `How does ${name} hold the nose up?`,
  sign: 'If it tilts right, it floats a little longer and stays cooler.',
  calls: {
    book: 'By the book, line by line',
    hand: 'By hand',
    ear: 'By ear',
    head: 'Work out the angle first',
    bold: 'Look out of the window and steer',
    help: 'Let the ground count along',
  } satisfies Record<Call, string>,
};
/** How it went, said by nobody in particular. */
const went = {
  weightless: [
    'Two deep breaths, and it is over.',
    'It takes the whole evening.',
    'Up and down do not come back today.',
  ],
  smoke: [
    'A cable. It is out, and the air is clear.',
    'Out. The air tastes of it, and a lot had to go outside.',
    'It burned for a long time.',
  ],
  leak: [
    'Found it. It was as wide as a hair.',
    'Found it, in the end. Half a day of air is gone.',
    'It hissed all night.',
  ],
  dark: [
    'A fuse. The lamps come back, one after the other.',
    'Some of the lamps come back.',
    'It stays dark, and it gets cold.',
  ],
  spin: [
    'Three short pushes. The stars stand still.',
    'It turns slowly now. Slowly is all right.',
    'It takes a very long time to stop.',
  ],
} as const;

/** What came of it, for the card afterwards. Nobody makes a joke here if somebody was hurt. */
const story = {
  soft: ['Home', 'Right beside the boat.'],
  spare: ['Home, on the second one', 'The first parachute stayed tied up. The second one did not.'],
  steep: ['Home, and hard', 'It came down steeper than anybody trains for.'],
  hole: ['Home, with a hole in the shield', 'A block of it was missing. Nobody knew.'],
  escaped: ['The rocket is gone. They are not', 'The escape rocket took one second.'],
  late: ['Out, but late', 'The escape rocket lit a second too late.'],
  alone: ['The rocket broke', 'There was nothing that could pull the capsule away.'],
  high: [
    'Back sooner than planned',
    'The rocket gave up high in the air. The capsule came down alone.',
  ],
  burnt: ['The shield did not hold', 'Toni had said that it was thin.'],
  fell: ['The parachute did not open', 'There was only one.'],
  air: ['The air ran out', 'It would have been enough if nothing had taken longer.'],
} as const;
/** The same ends with nobody on board but the dummy. */
const dummy: Readonly<Record<keyof typeof story, readonly [string, string]>> = {
  soft: [`${DUMMY} is home`, 'He would like to know when he goes again.'],
  spare: [`${DUMMY} is home`, 'The first parachute stayed tied up. That is mended now.'],
  steep: [`${DUMMY} is home`, 'He is a little shorter.'],
  hole: [`${DUMMY} is home, with a view`, 'The shield had a hole. That is mended now.'],
  escaped: ['The rocket is gone', `${DUMMY} is not. The escape rocket works.`],
  late: ['The rocket is gone', 'The escape rocket lit late. Better today than later.'],
  alone: ['The rocket is gone', `And so is most of ${DUMMY}. There was no escape rocket.`],
  high: [`${DUMMY} came back early`, 'The rocket gave up. The capsule did not.'],
  burnt: [`That was ${DUMMY}`, 'The shield was too thin. Now you know, and nobody was in it.'],
  fell: [`${DUMMY} arrived early`, 'One parachute was not enough.'],
  air: [`${DUMMY} is home`, 'He does not breathe. A person would have had to.'],
};

const fates = {
  proud: 'Proud',
  fine: 'Well',
  scared: 'Shaken, and at home for some weeks',
  hurt: 'Hurt, and will be well again',
  retired: 'Will not fly again',
  lost: 'Did not come back',
} as const;

export const crewText = {
  capsule,
  warnings,
  warner: 'Toni',
  choosing,
  captions,
  above,
  down,
  went,
  story,
  dummy,
  fates,
  /** What the flight has shown. It is mended before the next one. */
  found: {
    shield: 'A block of the shield was loose. The new ones are glued twice.',
    parachute: 'The parachute stayed tied up. It is packed another way now.',
  },
  /** Over the card of the greatest day so far. */
  firstEver: (name: string) => `${name} was in space`,
  /** Under the photo of that day, and over what was said up there. */
  photo: (name: string) => `${name}, one of us`,
  firstWords: 'First words from space',
  paid: (money: string) => `The flight brought ${money}`,
  /** On the wall of the capsule, where somebody of the workshop has stuck it. */
  note: ['Breathe.', 'Then look', 'outside.'],
  seconds: (s: number) => `${String(s)} s`,
  odds: (tens: number) => `${String(tens)} in 10`,
  timer: 'Seconds left to decide',
  live: 'Live',
  noSignal: 'No signal',
  skip: 'Skip',
  done: 'Good',
  /** Under the portrait of somebody who did not come back. */
  on: 'Go on',
  waits: 'The engine does not light. They try again tomorrow.',
  day: (day: number) => `Day ${String(day)}`,
  /** Under the picture of the parade. */
  parade: (name: string) => `Welcome home, ${name}`,
  paradeAll: 'Welcome home',
  dummyParade: 'Nobody waves back.',
  /** The passenger who never minds. */
  norman: {
    goes: 'He says nothing. He never does.',
    space: 'It is very quiet up here. I like quiet.',
    earth: 'Is that where I live?',
    back: 'Is it warm in here?',
    home: 'Was that all?',
  },
  /** After a loss: no title, no number. */
  quiet: 'Nobody goes home for a long time.',
} as const;
