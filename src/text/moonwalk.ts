import type { Call } from '../data/company/astronauts.ts';
import type { Nature } from '../data/company/moments.ts';
import type { MoonErrand, MoonPrice, MoonWarning, Snag } from '../data/company/moonwalk.ts';
import { ASTRONAUTS } from '../data/company/astronauts.ts';
import type { CallEnd, Fate } from '../game/company/astronauts/crew.ts';
import type {
  HomeStoryOf,
  MoonAlarm,
  MoonMemory,
  MoonwalkEnd,
  MoonwalkQuestion,
} from '../game/company/rocket/moonwalk.ts';
import { firstName } from './astronauts.ts';
import { moonCall } from './moon.ts';

/** Three people fly to the Moon. What they say, what everybody else says, and what is left unsaid. */

/** What each of the fourteen says on this one flight. */
export interface MoonwalkerText {
  /** On the way there, when the Earth gets small. */
  readonly talk: string;
  /** When it has to be decided who stays above. */
  readonly wants: string;
  /** The last words to the other two, before their craft goes down. */
  readonly last: string;
  /** On the ground, with the Earth over the horizon. */
  readonly looks: string;
  /** The one call home. */
  readonly calls: string;
  /** From above, when the other two are back. */
  readonly again: string;
}

export const moonwalkers: Readonly<Record<string, MoonwalkerText>> = {
  ines: {
    talk: 'Three days, and no tide. I keep looking for the harbour lights.',
    wants: 'I would like to put it down myself. But a good ferry also has somebody who waits.',
    last: 'I come round every two hours. That is a timetable. Be at the pier.',
    looks: 'Every crossing I ever made. I can cover it with one thumb.',
    calls: 'To the ferry, please. I am not coming today. No. Tell them why.',
    again: 'I left the light on. Come in, and wipe your feet.',
  },
  bogdan: {
    talk: 'Vesna packed sandwiches. For three days. For a whole tram.',
    wants: 'Somebody has to keep the doors open. I have done that for 28 years. I would not mind.',
    last: 'I will be here. I have never left without a passenger.',
    looks: 'So this is the last stop. I always wanted to know what it looks like.',
    calls: 'Vesna? I found the window. It is outside.',
    again: 'You are four minutes early. I will write it down as on time.',
  },
  wanjiru: {
    talk: 'Is it bad that I want it to go faster?',
    wants: 'It is a landing. The best one there is. Please do not make me watch it.',
    last: 'I would have come in lower. Go on. Show me.',
    looks: 'No runway, no wind, nobody dancing. Then we have to.',
    calls: 'Mama, it was loud, and I was cheerful. You were right about the condition.',
    again: 'I flew eleven rounds and did not touch one button. Two. Two buttons.',
  },
  emil: {
    talk: 'I have told everybody that I am calm. How is my voice? Is it the voice?',
    wants: 'I would go. I would also stay. I would really be fine. This time it is true.',
    last: 'This will not hurt at all. There. Now I have said it. Come back.',
    looks: 'Girls, wave. I know that you are waving. I am waving back.',
    calls: 'Hello, my two. Go to the window. I am standing on it. Yes. On that one.',
    again: 'Open wide. The hatch, I mean. Oh, I am so glad to see you.',
  },
  soledad: {
    talk: 'On a mountain you see where you came from. Here too. That helps.',
    wants: 'It is only one more step up. But I can also be the one who holds the rope.',
    last: 'I count to two now. When you are back, I count to three. I will not stop at two.',
    looks: 'We are above everything, Julio. There is nothing left to carry anybody down from.',
    calls: 'Sister, light a candle for nobody today. Everybody is here.',
    again: 'One. Two. Three. Good. Now it is good.',
  },
  kenji: {
    talk: 'Something hums. It is me. Please excuse me.',
    wants: 'Behind the Moon it is completely quiet for 46 minutes. I would like to stay for that.',
    last: 'Your engine sounds very clean. I will listen until I cannot hear it.',
    looks: 'There is no sound here at all. I finally know which side it comes from.',
    calls: 'Please put the telephone on the piano. Now play the low A. Thank you.',
    again: 'I heard you before I saw you. Two hearts, both too fast. Beautiful.',
  },
  priya: {
    talk: 'It was all lava once. I have packed very small socks, so that there is room.',
    wants: 'It is one enormous old volcano, and I brought a hammer. Please.',
    last: 'Bring me one. Any one. No. The ugly one next to the pretty one.',
    looks: 'Nobody has ever moved this stone. Four billion years. Hello. Sorry.',
    calls: 'Mother, make some room on the shelf. No, the good shelf.',
    again: 'What did you bring? Show me. Oh, look at it. And hello, yes, hello.',
  },
  callum: {
    talk: 'Longest jump ever. We are over bus nine million, about.',
    wants: 'Four hundred thousand people would pay to see that. Fine. One. My gran.',
    last: 'If you fall over, do it nicely. I am filming.',
    looks: 'It is so quiet that you can hear yourself being nobody. I like it. Do not tell Gran.',
    calls: 'Gran, are you sitting down? Then sit down. Then look up.',
    again: 'I had nobody to be funny for. It was awful. Come here.',
  },
  zofia: {
    talk: 'Everybody eats at eight. I do not care which side the Sun is on.',
    wants: 'Go, both of you. Somebody has to have the soup warm.',
    last: 'You have eaten? You have not eaten. Here. Now go.',
    looks: 'Such a clean kitchen. Nobody has ever cooked here.',
    calls: 'It is me. Yes, from there. Have you eaten?',
    again: 'You smell of fireworks. Sit down. It is still warm.',
  },
  obinna: {
    talk: 'If the Earth were a football, we would be in the next street! Who wants to know more?',
    wants: 'Thirty-one children have drawn me with a flag. In one of them I am very tall.',
    last: 'Off you go! And remember, show your working!',
    looks: 'I have explained this so many times. I had it wrong. It is much bigger than that.',
    calls: 'Class, there will be a test. One question. Where is your teacher?',
    again: 'Full marks! Both of you! I have been talking to myself for hours. It was a good talk.',
  },
  maren: {
    talk: 'Three days, three people, one toilet. I have had worse.',
    wants: 'I want to touch it. That is all. If it is not me, I will live.',
    last: 'I checked your seals. Twice. I just like it tidy.',
    looks: 'It is grey. All of it. For once we all see the same colour.',
    calls: 'It is me. The wires were all right. You named them well. That is all.',
    again: 'You took your time. I was not worried. Shut up. Come in.',
  },
  tariq: {
    talk: 'I have asked for clearance to be this far away. I am still waiting for an answer.',
    wants: 'I know how to be the voice that brings somebody home. I would be good at it.',
    last: 'You are cleared to land. I have waited all my life to say that to somebody like you.',
    looks: 'No traffic. In any direction. I have never seen a sky like this one.',
    calls: 'Tower, good evening. Look up, please. A little to the left. Yes. That is me.',
    again: 'You are number one for docking. There is no number two. Welcome back.',
  },
  odile: {
    talk: 'I have made no notes today. I do not think that I will need them.',
    wants: 'I would like to have been there. While I am still the one who was.',
    last: 'Look at everything twice, dears. Once for you, and once for me.',
    looks: 'Snow that has never fallen. Nobody can ever drill this again. I will be very careful.',
    calls: 'This is a message for me, at home. Odile, you were here. It is true.',
    again: 'Tell me all of it. Slowly. I have the time, and I will keep it.',
  },
  davi: {
    talk: 'Three days without a shot on goal. I do not trust it.',
    wants: 'I can wait. It is what I do. Ninety minutes, and nobody gets past me.',
    last: 'I am right behind you. If anything drops, I have it.',
    looks: 'Mum, it is not falling. Nobody has to catch it. It just stays there.',
    calls: 'Mum? Are you taping this? Good. You can keep this one.',
    again: 'Held it! Both of them! Did anybody see that?',
  },
};

/** The first words on the Moon, three for each nature. The player can also write their own. */
const FIRST: Readonly<Record<Nature, readonly [string, string, string]>> = {
  grumbler: [
    'Well. Somebody had to come and look.',
    'It is dusty, it is far, and I would not be anywhere else.',
    'Nobody told us that it would be beautiful.',
  ],
  optimist: [
    'Hello, Moon. You are even better from close up.',
    'This one is for everybody who ever stood in a field and looked up.',
    'It holds. I knew that it would hold.',
  ],
  daredevil: [
    'Best landing of my life. Who is next?',
    'There is room for everybody. Come on up.',
    'We were told that it cannot be done from a field.',
  ],
  worrier: [
    'I was afraid the whole way. I came anyway.',
    'It holds. You can all breathe now.',
    'If I can stand here, then so can you.',
  ],
  perfectionist: [
    'It is so quiet here that I can hear all of you.',
    'One step. It is exactly where it should be.',
    'We came slowly, and we did it properly.',
  ],
  dreamer: [
    'Everybody I love fits behind my thumb.',
    'It was only far away until today.',
    'I have been here so often. Now I am here.',
  ],
  miser: [
    'It was worth every coin.',
    'One small stone for me. The rest is for everybody.',
    'Nothing here belongs to anybody. That is the best part.',
  ],
};
const natureOf = (person: string): Nature => ASTRONAUTS[person]?.nature ?? 'optimist';
export const proposalsFor = (person: string) => FIRST[natureOf(person)];
/** What was said, whether it was a proposal or the player's own. */
export function wordsOf(person: string, choice: string): string {
  if (choice.startsWith('own:')) return choice.slice(4);
  return proposalsFor(person)[Number(choice.slice(4))] ?? proposalsFor(person)[0];
}

/** One line for each view. An empty one leaves the picture alone. */
const captions: Readonly<Record<string, string>> = {
  meet: 'Two rockets went up. Up here they become one ship.',
  leave: 'Engine on. This time they do not come round again.',
  small: 'Day 1',
  smaller: 'Day 2',
  smallest: 'Day 3',
  moon: 'Nobody has said anything for a while.',
  behind: 'Behind the Moon. For 46 minutes nobody hears them.',
  part: '',
  orbit: '',
  ladder: '',
  step: '',
  said: '',
  flag: '',
  stand: '',
  leaving: 'Everything that they do not need stays here.',
  rise: '',
  up: 'The lower half stays. It has done its work.',
  found: '',
  growing: 'It gets bigger again.',
  homeward: 'Home, then.',
  turned: 'No Moon today. All three are fine.',
  quiet: '',
  // At home, at night.
  glow: 'Eleven kilometres a second. The first air.',
  silence: 'No radio.',
  under: '',
  beach: '',
};

/** The person at the desk. */
const SAYS = {
  go: 'Lander and ship are one. Do they go?',
  stays: 'Two can go down. Who stays up here?',
  first: 'It stands. Who opens the door?',
  words: 'One more rung. What does the first one say?',
  errand: 'There is time for one more thing. Which one?',
} as const;
const SIGNS = {
  go: 'From here they can still be home for dinner.',
  stays: 'They have not asked you. They have been very polite to each other all day.',
  first: '',
  words: '',
} as const;
const HOME: readonly [string, string] = [
  'Not today',
  'Look at it, and fly home. Nobody will ask why',
];

type Words = readonly [name: string, price: string];
const GO: Readonly<Record<string, Words>> = {
  go: ['Go', 'Seven and a half days, there and back'],
  home: ['Bring them home', 'The Moon will wait. It is good at that'],
};
const ERRANDS: Readonly<Record<MoonErrand, Words>> = {
  ice: ['Down into the shadow', 'Maybe ice. A miss costs them their sleep'],
  hole: ['Look into the hole', 'One hangs on a rope. A miss costs them their sleep'],
  far: ['Walk until the lander is small', 'A stone from there. Takes 7 hours of air'],
  robot: ['Visit the robot', 'It may wake up. A miss costs them their sleep'],
  call: ['Call home', 'No science at all. They sleep well after it'],
};
const ERRAND_ENDS: Readonly<
  Record<Exclude<MoonErrand, 'call'>, Readonly<Record<CallEnd, string>>>
> = {
  ice: {
    well: 'It glitters in the lamp. Ice. Enough to drink.',
    half: 'A little frost on the shovel. It counts.',
    badly: 'Only dust, and very cold feet.',
  },
  hole: {
    well: 'The lamp finds the floor. It is as big as a church down there.',
    half: 'A dark hall, and the lamp does not reach the end.',
    badly: 'The rope is too short. They say hello into it anyway.',
  },
  far: {
    well: 'A green one. Green glass, from very deep down. It goes into the bag.',
    half: 'An ordinary stone. Nobody at home will think so.',
    badly: 'Out here you cannot tell near from far. They turn round in time.',
  },
  robot: {
    well: 'One wire. It wakes up, and turns its camera to look at them.',
    half: 'It blinks once. They bring its memory home.',
    badly: 'It stays asleep. They wipe the dust off its camera.',
  },
};
const SNAGS: Readonly<Record<Snag, string>> = {
  switch: 'The switch for the engine has broken off. The one that takes them home.',
  valve: 'A valve is frozen. Without it the engine does not start.',
  clock: 'The computer counts down, and stops at three. Every time.',
};
const LIFTS: Readonly<Record<CallEnd, string>> = {
  well: 'Three, two, one.',
  half: 'It works, some hours late. Three, two, one.',
  badly: 'It takes a whole day, and nobody sleeps. Then it works. Three, two, one.',
};
const LIFT_CALLS: Readonly<Record<Snag, Readonly<Record<Call, string>>>> = {
  switch: {
    book: 'Page 212, the other way round',
    hand: 'Push it in by hand',
    ear: 'Listen for the contact',
    head: 'Find another way for the current',
    bold: 'Use the tip of a pen',
    help: 'Ask Toni to try it in the hall',
  },
  valve: {
    book: 'Warm it up, line by line',
    hand: 'Turn it by hand, slowly',
    ear: 'Knock on it and listen',
    head: 'Work out how warm it has to be',
    bold: 'Hit it. Once',
    help: 'Ask Toni to try it in the hall',
  },
  clock: {
    book: 'Start the computer again, page by page',
    hand: 'Fly it up by hand',
    ear: 'Listen for the pump that is late',
    head: 'Count for the computer',
    bold: 'Switch the computer off',
    help: 'Let the ground count',
  },
};
const DOCK_CALLS: Readonly<Record<Call, string>> = {
  book: 'Slowly, line by line',
  hand: 'By hand, eyes on the cross',
  ear: 'By ear',
  head: 'Work out the turn first',
  bold: 'Straight in',
  help: 'Let the ground count the metres',
};
const DOCKS: Readonly<Record<CallEnd, string>> = {
  well: 'Click. Nobody has felt anything.',
  half: 'It scrapes, and then it holds. Some of the landing fuel is gone.',
  badly: 'Back out, and again, and again. It holds. It has cost a day, and a lot of fuel.',
};

/** What somebody says aloud against an answer. It stands on the answer itself. */
const ALARMS: Readonly<Record<MoonAlarm, string>> = {
  alarm: 'Three alarms. I would not.',
  map: 'The map is a guess here.',
  lean: 'It will tip over there.',
  fuel: 'There is no fuel left for a mistake.',
  // The sign above and the distances say enough. Whoever reads them knows it.
  engine: '',
  drift: 'We are sliding. I can feel it.',
};
/** What Toni says before the start. */
const warnings: Readonly<Record<MoonWarning, string>> = {
  'no-robot': 'Nothing of ours has ever stood there. Not even a robot.',
  'thin-shield':
    'From the Moon you come back much faster. With one bad block this shield burns through.',
  'no-spare': 'One parachute. For three people.',
  'little-air': 'The air is only enough if nothing takes longer.',
  tired: 'Somebody in there is worn out.',
  untrained: 'None of them has ever practised a landing.',
};

const homes: Readonly<Record<HomeStoryOf, string>> = {
  soft: 'They came down right beside the boat.',
  spare: 'The first parachute stayed tied up. The second one did not.',
  steep: 'The way down was steeper than anybody trains for.',
  hole: 'The shield came home with a hole in it.',
  burnt: 'The shield did not hold. Toni had said so.',
  fell: 'There was only one parachute, and it did not open.',
  air: 'The air ran out on the way. It would have been enough if nothing had taken longer.',
};

const other = ({ stays, people }: MoonwalkEnd) =>
  people.filter(({ person }) => person !== stays).map(({ person }) => firstName(person));
/** Title and one sentence for the card. */
export function moonwalkEndText(end: MoonwalkEnd): readonly [title: string, about: string] {
  const [a = '', b = ''] = other(end);
  switch (end.story) {
    case 'walked':
      return ['They have been there', `${a} and ${b} stood on the Moon. ${homes[end.home]}`];
    case 'turned':
      return [
        'All three are home',
        end.landing
          ? `They were nearly down, and turned back in time. ${homes[end.home]}`
          : `They looked at it from above and said no. ${homes[end.home]}`,
      ];
    case 'near':
      return ['Home for dinner', 'They turned round while they still could. The Moon will wait.'];
    case 'alone':
      return [
        `${firstName(end.stays ?? '')} came home alone`,
        `${a} and ${b} stayed on the Moon. They had been warned, and so had we.`,
      ];
    case 'lost':
      return ['They did not come home', homes[end.home]];
  }
}

/** What an idea costs, even if it works. */
const PRICES: Readonly<
  Record<'dock' | 'lift' | 'down', Readonly<Partial<Record<MoonPrice, string>>>>
> = {
  dock: {
    time: 'Takes 7 hours of air',
    fuel: 'Burns 15 s of the landing fuel',
    stress: 'Nobody sleeps before the landing',
    risk: 'Quick. A miss costs twice as much',
  },
  lift: {
    time: 'Takes 7 hours of air',
    fuel: 'Burns more. The ship is harder to find',
    stress: 'Nobody sleeps before the way home',
    outside: 'Somebody goes out again. A slip hurts',
    risk: 'Quick. A miss costs twice as much',
  },
  down: {
    time: 'A longer way, 7 hours of air',
    stress: 'All on one pair of nerves',
    risk: 'Quick. A slip is a bad one',
  },
};
const people =
  (table: Readonly<Record<Call, string>>, { ask, options }: MoonwalkQuestion) =>
  (key: string): Words => {
    const { price } = options.find((one) => one.key === key) ?? {};
    const costs = ask === 'dock' || ask === 'lift' || ask === 'down' ? PRICES[ask] : {};
    return [table[(key.split(':')[1] ?? 'book') as Call], (price && costs[price]) ?? ''];
  };
/** What the last mistakes and answers have left behind. Somebody says it at the next question. */
const leftOver = ({ toll, air, ask }: MoonwalkQuestion): string => {
  if (ask === 'go' && toll.fuel >= 50)
    return 'Much of the landing fuel is gone. It will be tight down there.';
  if (ask === 'go' && toll.fuel > 0) return 'There is a little less fuel for the landing now.';
  if (air < 1) return 'The air is only just enough.';
  if (toll.tired >= 2) return 'They are worn out. Everything is harder now.';
  return toll.tired === 1 ? 'They are tired.' : '';
};
/** The words of one question. */
export function moonwalkCall(question: MoonwalkQuestion, snag: Snag) {
  const { ask, moon, by, sure } = question;
  const left = leftOver(question);
  if (moon) {
    const words = moonCall(moon);
    return {
      says: words.says,
      sign: words.sign,
      knows: sure && by ? `${firstName(by)} is sure.` : '',
      choice: (key: string): Words => (key === 'home' ? HOME : words.choice(key)),
    };
  }
  const quiet = { knows: '' };
  switch (ask) {
    case 'dock':
      return {
        ...quiet,
        says: 'Ten metres. How do they come in?',
        sign: 'The lander turns a little.',
        choice: people(DOCK_CALLS, question),
      };
    case 'lift':
      return {
        ...quiet,
        says: 'It does not start.',
        sign: `${SNAGS[snag]} ${left}`.trim(),
        choice: people(LIFT_CALLS[snag], question),
      };
    case 'down':
      return {
        ...quiet,
        says: 'Who holds the nose up?',
        sign: left || 'Too flat, and they bounce off. Too steep, and nobody can stand it.',
        choice: people(
          {
            book: 'By the book, line by line',
            hand: 'By hand',
            ear: 'By ear',
            head: 'Work out the angle first',
            bold: 'Look out of the window and steer',
            help: 'Let the ground count along',
          },
          question,
        ),
      };
    case 'go':
      return {
        ...quiet,
        says: SAYS.go,
        sign: left || SIGNS.go,
        choice: (key: string): Words => GO[key] ?? [key, ''],
      };
    case 'errand':
      return {
        ...quiet,
        says: SAYS.errand,
        sign: left,
        choice: (key: string): Words => ERRANDS[key as MoonErrand],
      };
    case 'stays':
    case 'first':
      return {
        ...quiet,
        says: SAYS[ask],
        sign: SIGNS[ask],
        choice: (key: string): Words => [firstName(key), ''],
      };
    default:
      return {
        ...quiet,
        says: SAYS.words,
        sign: SIGNS.words,
        choice: (key: string): Words => [key, ''],
      };
  }
}

export const moonwalkText = {
  opening: 'To the Moon',
  homes,
  captions,
  warnings,
  alarms: ALARMS,
  docks: DOCKS,
  lifts: LIFTS,
  errands: ERRAND_ENDS,
  skip: 'Skip',
  timer: 'Seconds left to decide',
  odds: (tens: number) => `${String(tens)} in 10`,
  idle: (name: string) => `Say nothing, and ${name} decides.`,
  /** Beside each person when it is decided who stays above. */
  stays: {
    pick: (name: string) => `${name} stays above`,
    down: (a: string, b: string) => `${a} and ${b} go down`,
    friends: 'Good friends',
    enemies: 'They do not talk much',
    lands: (name: string) => `${name} lands it`,
    longs: ['Would be glad to stay', 'Does not mind', 'Wants to go'],
  },
  ideas: 'Who does it, and how?',
  first: { pick: (name: string) => `${name} goes first` },
  words: {
    own: 'Or your own words',
    place: 'Write them here',
    say: 'Say it',
    left: (letters: number) => `${String(letters)} letters left`,
  },
  /** km from home, on the way there. */
  far: (km: string) => `${km} km from home`,
  toni: 'Toni',
  /** The first seconds of the picture that the whole town sees. */
  contact: 'Contact.',
  stands: 'Engine off.',
  pulled: 'They pull the handle. The upper half carries them back up.',
  joined: 'Three again.',
  /** They have missed each other over the Moon. */
  again: {
    half: 'They miss each other. One more round.',
    badly: 'They miss each other twice. It costs half a day.',
  },
  /** The one above calls, and nobody answers. */
  quiet: ['Hello? I am right above you.', 'I will come round again.', 'I will come round again.'],
  shore: 'Nobody goes home for a long time.',
  back: 'Somewhere down there it is night, and everybody is awake.',
  beach: 'The whole town is on the beach.',
  beachTurned: 'The whole town is on the beach. All three are home.',
  down: 'And there they are.',

  fates: {
    proud: 'Proud',
    fine: 'Well',
    scared: 'Shaken, and at home for some weeks',
    hurt: 'Hurt, and will be well again',
    retired: 'Will not fly again',
    lost: 'Did not come back',
  } satisfies Record<Fate, string>,

  /** On the wall in the office. */
  wall: {
    photo: 'The first people on the Moon',
    stone: 'A stone from the Moon',
    stoneAbout: 'You may touch it. Everybody does.',
    stayed: (name: string) => `${name} took none of these photos and flew them home`,
    said: (name: string) => `${name}, on the last rung`,
  },
  /** The last page of the chapter. */
  end: {
    title: 'From an empty field to the Moon',
    text: (agency: string, first: string, second: string, stayed: string) =>
      `${first} and ${second} walked on it. ${stayed} waited above. And all of ${agency} looked up.`,
    days: (days: string) => [days, 'days since the empty field'] as const,
    rockets: (count: number) => [String(count), 'of your rockets reached orbit'] as const,
    people: (count: number) =>
      [String(count), count === 1 ? 'person was in space' : 'people were in space'] as const,
    lost: (names: string) => `We think of ${names}.`,
    far: ['384 400 km', 'is the furthest that anybody of yours has been'] as const,
    button: 'Go on',
    next: {
      label: 'Chapter 4',
      title: 'Mars',
      text: 'It takes three days to the Moon. The next one takes seven months. Nobody has gone yet.',
      soon: 'Still to come',
      stay: 'Back to the land',
    },
  },
  /** For the paper on the next morning. */
  paper: {
    walked: (first: string) => `${first} walks on the Moon`,
    turned: 'They turned back, and they are home',
    alone: 'The Moon keeps two',
  },
} as const;

/** One line under the picture on the wall. */
export const memoryWords = ({ first, words }: MoonMemory): string => `“${wordsOf(first, words)}”`;
