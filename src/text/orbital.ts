import type { Damage, EventKey, GuestKey, ModuleKey } from '../data/company/orbital.ts';
import type { AskKey, SectionKey, WalkEnd } from '../game/company/orbital/spacewalk.ts';

/** The own station: what the people up there say, who wants to visit, and work outside. */

type Told = (a: string, b: string) => string;
interface AnswerWords {
  readonly name: string;
  readonly price: string;
  readonly well: Told;
  readonly badly?: Told;
}
interface EventWords {
  readonly says: Told;
  readonly answers: readonly [AnswerWords, AnswerWords];
}

const events: Readonly<Record<EventKey | 'telescope', EventWords>> = {
  hiss: {
    says: () => 'Listen. No, really listen. Something hisses.',
    answers: [
      {
        name: 'Follow a feather',
        price: 'It drifts to where the air goes. Slow, but nobody has to go out.',
        well: (a) => `The feather sat on the hole like a bird. ${a} put a sticker on it. A star.`,
        badly: (a) => `Two hours, one feather, no hole. ${a} says it must be on the outside.`,
      },
      {
        name: 'Look from outside',
        price: 'Somebody puts on the big suit.',
        well: () => 'Suit on.',
      },
    ],
  },
  birthday: {
    says: (a) => `${a} has a birthday tomorrow and is telling nobody. Four times a day.`,
    answers: [
      {
        name: 'Call the whole family',
        price: 'A big dish for an hour, 0.1 M',
        well: (a) => `Eleven relatives and a dog sang for ${a}. The dog was in tune.`,
      },
      {
        name: 'Bake a cake',
        price: 'Something like a cake, 20 kg of supplies',
        well: (a) =>
          `The cake flew away. Everybody caught a piece. ${a} got the one with the candle.`,
      },
    ],
  },
  screwdriver: {
    says: () => 'We had one good screwdriver. It is still in here. Somewhere. Moving.',
    answers: [
      {
        name: 'Everybody looks for it',
        price: 'Half a day of work',
        well: (a, b) =>
          `It was behind ${b}'s ear. It had been there since Tuesday. ${a} is still laughing.`,
      },
      {
        name: 'Work out where the air took it',
        price: 'A pencil. If not: a new one',
        well: (a) =>
          `${a} drew an arrow, opened the third filter, and held out a hand. There it was.`,
        badly: (a) => `By ${a}'s numbers it is now on the Moon. We are sending a new one.`,
      },
    ],
  },
  fire: {
    says: () => 'Fire alarm. I smell nothing. That is what worries me.',
    answers: [
      {
        name: 'Masks on, fans off',
        price: 'By the book. The air has to be cleaned afterwards.',
        well: () =>
          'It was dust on a heater. Everybody looked very serious in their masks. There are photos.',
      },
      {
        name: 'Open the panel at once',
        price: 'Quick. If not: smoke for weeks',
        well: (a) => `${a} had it open in four seconds and blew it out like a candle.`,
        badly: (a) => `The smoke was quicker than ${a}. Everything smells of toast now. For weeks.`,
      },
    ],
  },
  homesick: {
    says: (a) => `${a} has been looking for the same small town in the window all day.`,
    answers: [
      {
        name: 'Send the sounds of home',
        price: 'A tram, rain on a roof, the bakery at six',
        well: (a) => `${a} fell asleep in the rain. It rained for nine hours, on repeat.`,
      },
      {
        name: 'Somebody sits down beside them',
        price: 'Costs one evening',
        well: (a, b) =>
          b
            ? `${b} said nothing for an hour, and then something silly. It helped ${a}.`
            : `Toni talked to ${a} until the night shift began. About soup, mostly.`,
      },
    ],
  },
  quarrel: {
    says: (a, b) => `${a} and ${b} are not talking. They are telling me not to tell each other.`,
    answers: [
      {
        name: 'Give them different shifts',
        price: 'Quiet, for now',
        well: (a, b) => `${a} works by day and ${b} by night. There are sixteen of each every day.`,
      },
      {
        name: 'They have to say it aloud',
        price: 'If not: tape on the wall',
        well: (a, b) => `It was about a spoon. ${a} apologised to ${b}, and then to the spoon.`,
        badly: (a, b) => `${b} now has a line of tape on the wall. ${a} is not to cross it.`,
      },
    ],
  },
  wing: {
    says: () =>
      'Something small has hit the front wing. The last panel hangs like a broken finger.',
    answers: [
      { name: 'Straighten it by hand', price: 'Somebody goes outside', well: () => 'Suit on.' },
      {
        name: 'Leave it',
        price: 'Half of the old power is gone until it is repaired',
        well: () => 'The lamps are a little yellow now. Somebody calls it cosy.',
      },
    ],
  },
  antenna: {
    says: () => 'The big dish has let its head hang. We hear you, but we can send only half.',
    answers: [
      { name: 'Lift it by hand', price: 'Somebody goes outside', well: () => 'Suit on.' },
      {
        name: 'Leave it',
        price: 'Research brings in half until it is repaired',
        well: () => 'The data comes down in small bites. Mira is reading very slowly.',
      },
    ],
  },
  tomatoes: {
    says: () => 'The first tomato is red. We have all been to see it. Twice.',
    answers: [
      {
        name: 'Eat it',
        price: 'With salt, in equal parts',
        well: (a) => `${a} cut it with a ruler. Nobody spoke for a minute. It was that good.`,
      },
      {
        name: 'Send it down for research',
        price: '0.25 M from a university',
        well: () =>
          'It flew home first class in a silver box. They looked after it for a long time.',
      },
    ],
  },
  toilet: {
    says: () => 'It is the toilet. I would rather not say more on an open channel.',
    answers: [
      {
        name: 'Repair it here',
        price: 'If not: everybody smells it',
        well: (a) => `${a} came out after three hours and was applauded. Nobody shook hands.`,
        badly: (a) => `${a} has found out how it works. By now everybody has.`,
      },
      {
        name: 'Send for the expert',
        price: 'Four hours on the phone, 0.15 M, and bags until then',
        well: () => 'It was one small valve. The bags are never to be mentioned again.',
      },
    ],
  },
  guitar: {
    says: (a, b) => `${a} has a guitar up here and knows three songs. ${b} knows them too, by now.`,
    answers: [
      {
        name: 'Let the music play',
        price: 'Not everybody will love it',
        well: (a, b) => `${a} gave a concert for the whole Earth. ${b} listened from the far end.`,
      },
      {
        name: 'Only until ten',
        price: 'Fair, and a little sad',
        well: (a, b) =>
          `${a} now plays without touching the strings. ${b} says it is the best song yet.`,
      },
    ],
  },
  smudge: {
    says: (a) => `There is a nose print on the big window. ${a} has looked at the others' noses.`,
    answers: [
      {
        name: 'Clean it, and stay a while',
        price: 'A cloth and a free evening',
        well: (a) =>
          `${a} cleaned the window for two hours. It took five minutes. The rest was Africa.`,
      },
      {
        name: 'Take a photo of it',
        price: 'The papers love such things',
        well: () => 'A nose, and behind it all of Italy. It is on the front page of eleven papers.',
      },
    ],
  },
  telescope: {
    says: () =>
      'The Eye sees everything twice on one side. A mirror sits crooked. Two hands could turn it.',
    answers: [
      {
        name: 'Fetch it and repair it',
        price: 'Somebody goes outside. The astronomers pay 7 M.',
        well: () => 'Suit on.',
      },
      {
        name: 'Not now',
        price: 'It stays half blind until you do',
        well: () =>
          'The astronomers are very polite about it. They have sent flowers. Half of them.',
      },
    ],
  },
};

interface GuestAnswer {
  readonly name: string;
  /** What it costs if it goes wrong, in three words or four. */
  readonly risk: string;
  readonly well: string;
  readonly badly: string;
}
export interface GuestWords {
  readonly name: string;
  readonly short: string;
  readonly job: string;
  readonly letter: string;
  readonly wish: string;
  /** What it means to grant it. */
  readonly grant: string;
  readonly trouble: string;
  readonly answers: readonly [GuestAnswer, GuestAnswer];
  /** One star or two, three, four or five, and somebody who will call every Sunday. */
  readonly reviews: readonly [string, string, string, string];
}
const guests: Readonly<Record<GuestKey, GuestWords>> = {
  opera: {
    name: 'Carlotta Benedetti',
    short: 'Carlotta',
    job: 'Opera singer, retired four times',
    letter:
      'I have died on stage in 61 cities. I would now like to sing where nobody can leave before the end.',
    wish: 'My costume must come. It has feathers.',
    grant: 'Pack the costume',
    trouble: 'Carlotta sings. It is four in the morning. The feathers are in the air filter.',
    answers: [
      {
        name: 'Ask for one more song',
        risk: 'nobody sleeps tonight',
        well: 'She sang to the sunrise and then slept for eleven hours. So did everybody.',
        badly:
          'One more song has nine verses. The crew knows all of them now, and does not want to.',
      },
      {
        name: 'Ask for silence',
        risk: 'an offended star',
        well: 'She nodded, bowed, and hummed. Humming is allowed.',
        badly: 'She was silent for two days. It was the loudest silence ever heard in orbit.',
      },
    ],
    reviews: [
      'The room was small, the audience left through a hatch.',
      'No curtain, no flowers. The lighting, I admit, was very good.',
      'Sixteen sunrises a day, and I had a song for each.',
      'I have cancelled Milan. These people clapped upside down for me.',
    ],
  },
  buttons: {
    name: 'Sir Alfred Pimm',
    short: 'Sir Alfred',
    job: 'Makes one button in five on Earth',
    letter:
      'I am 71 and afraid of lifts, heights and spoons. My late wife said I should do one brave thing. I owe her that.',
    wish: 'May I bring her photo? And somebody to hold my hand at launch.',
    grant: 'Yes to both',
    trouble:
      'Sir Alfred holds on to a handrail and will not let go. He has been there since Monday.',
    answers: [
      {
        name: 'Loosen his fingers, kindly',
        risk: 'he grabs somebody',
        well: 'One finger a minute, with a story for each. By the thumb he was floating.',
        badly: 'He has let go of the rail. He now holds on to the astronaut.',
      },
      {
        name: 'Bring the window to him',
        risk: 'he looks down',
        well: 'They turned the whole station until he saw England. He let go to wave.',
        badly: 'He saw how far down it is. He has found a second handrail.',
      },
    ],
    reviews: [
      'I would like to recommend the ground.',
      'I was frightened all week, and very politely looked after.',
      'I let go. You may put that on my gravestone.',
      'She would have liked you all. I have sewn my best button onto each of your suits.',
    ],
  },
  critic: {
    name: 'Anton Grau',
    short: 'Anton',
    job: 'Restaurant critic, feared in nine countries',
    letter: 'I have closed forty restaurants. Surprise me. You will not.',
    wish: 'I need a real knife, a real glass and a napkin of cloth.',
    grant: 'Pack a table for one',
    trouble: 'Anton has tried the dinner. He is asking for the cook. There is no cook.',
    answers: [
      {
        name: 'Let him cook',
        risk: 'sauce in the walls',
        well: 'Six bags, one onion, two hours. The crew cried. It was only partly the onion.',
        badly: 'He is a critic, not a cook. The sauce is behind panel seven.',
      },
      {
        name: 'Say it is a local dish',
        risk: 'he sees through it',
        well: 'He wrote down: "Honest. From a tube. With a view." Then he had another.',
        badly: 'He has asked which place it is local to. In detail.',
      },
    ],
    reviews: [
      'The soup came towards me. I did not go towards the soup.',
      'Edible, in the way that a good book is edible.',
      'The best table in the world. The food is there as well.',
      'I came to write a bad review. I am leaving my knife here, for the next meal.',
    ],
  },
  lifts: {
    name: 'Freja Holm',
    short: 'Freja',
    job: 'Owns 80 000 lifts and has never taken the stairs',
    letter:
      'I have a lift business, three records and a broken collarbone. I want to go up. Properly.',
    wish: 'I want the seat next to the door. And I want to know how the door works.',
    grant: 'Give her that seat',
    trouble:
      'Freja has put on a suit. Not hers. She says she only wants to stand outside for a minute.',
    answers: [
      {
        name: 'Lock the hatch',
        risk: 'she never forgives it',
        well: 'She laughed, and gave back the key that nobody had missed.',
        badly: 'She has not said a word since. She is looking at the hatch like a cat at a fish.',
      },
      {
        name: 'Let her stand in the open lock',
        risk: 'twenty minutes outside',
        well: 'Two lines, two astronauts, four minutes. She came back in and was quiet for the first time in her life.',
        badly: 'Four minutes became twenty. Somebody lost a glove and several years.',
      },
    ],
    reviews: [
      'All doors closed. I have built lifts with more adventure.',
      'Good climb. They could trust people more.',
      'I have been to the top floor. There is one above it.',
      'They held the line, and I looked down between my boots. Call me if you need a lift. Or anything.',
    ],
  },
  gnomes: {
    name: 'Horst Kleinschmidt',
    short: 'Horst',
    job: 'Garden gnomes, four million a year',
    letter:
      'My gnomes stand in every country. None has ever stood nowhere. I would bring one along.',
    wish: 'He is called Rüdiger, he weighs three kilos, and he needs a seat belt.',
    grant: 'A belt for Rüdiger',
    trouble: 'Rüdiger is gone. Horst has stopped eating. All 40 lockers are open.',
    answers: [
      {
        name: 'Everybody looks for Rüdiger',
        risk: 'a day for nothing',
        well: 'He was in the greenhouse, between the tomatoes. Where else.',
        badly: 'They found a sock, a spoon and a very old sandwich. Rüdiger is still free.',
      },
      {
        name: 'Say that he is on a walk',
        risk: 'Horst believes it',
        well: 'Horst thought about it, and smiled. He has always wanted that for him.',
        badly: 'Horst now stands at the window and waves. It is hard to watch.',
      },
    ],
    reviews: [
      'We were three when we left. I say no more.',
      'Few plants, no lawn. Rüdiger has seen it, that is what counts.',
      'A gnome above the clouds! The factory cried.',
      'Rüdiger stays up there. He asked for it. Please water the tomatoes.',
    ],
  },
  perfume: {
    name: 'Yuna Seo',
    short: 'Yuna',
    job: 'Perfume maker with a nose worth 30 M',
    letter:
      'They say space smells of burnt metal and raspberries. I will be the first who really knows.',
    wish: 'Nobody may eat garlic for a week before the flight. Nobody.',
    grant: 'No garlic for anybody',
    trouble: 'Yuna has smelled something. She has turned pale, and now she is packing.',
    answers: [
      {
        name: 'Clean the whole station',
        risk: 'a day for nothing',
        well: 'It took all day. It now smells of lemon, and a little of victory.',
        badly: 'They found it. It was the crew.',
      },
      {
        name: 'Let her smell the airlock',
        risk: 'a very short book',
        well: 'Burnt metal, and something sweet. She wrote for six hours and forgot the rest.',
        badly: 'It smelled of glove. She has written "glove" in her book and closed it.',
      },
    ],
    reviews: [
      'Four notes: feet, plastic, soup, regret.',
      'Interesting. I will not wear it.',
      'It is raspberries. I cried a little. It is really raspberries.',
      'The new perfume is named after your station. It smells of leaving home and of friends.',
    ],
  },
  gambler: {
    name: 'Big Ray Dupree',
    short: 'Ray',
    job: 'Eleven casinos and one lucky hat',
    letter:
      'I bet my brother a hotel that I would go. So I am going. What are the odds, by the way?',
    wish: 'The hat flies with me. And I would like to see your real numbers.',
    grant: 'Show him the numbers',
    trouble: 'Ray has won the desserts of the whole crew. Until spring. They are not amused.',
    answers: [
      {
        name: 'Play him for all of it',
        risk: 'the coffee goes too',
        well: 'Cards do not fall when you have no weight. He had not thought of that. We had.',
        badly: 'He has won the coffee as well. And a sleeping bag.',
      },
      {
        name: 'Forbid the game',
        risk: 'he bets on that',
        well: 'He gave everything back and taught them three card tricks.',
        badly: 'Now he bets on when we will forbid the next thing. He is winning.',
      },
    ],
    reviews: [
      'I have seen better odds and better beds.',
      'The house was strict, but the view paid out.',
      'My brother has lost a hotel. Best week of my life.',
      'I have never said this to a house: you play fair. Your friend, Ray. The hat stays with you.',
    ],
  },
  raincoats: {
    name: 'Agnes Thorburn',
    short: 'Agnes',
    job: 'Raincoats, third generation',
    letter: 'I am 78. All my life I have looked at the weather from below. I want to see its back.',
    wish: 'I do not need help. If anybody helps me, I go home.',
    grant: 'Nobody helps Agnes',
    trouble:
      'Agnes has not left the big window for two days. Tomorrow she has to go home. She says no.',
    answers: [
      {
        name: 'Remind her of the timetable',
        risk: 'she reads the contract',
        well: 'She looked at the clock, then at the storm, and said: "Quite right. Tea first."',
        badly: 'She has read the contract. All of it. She knows it better than we do.',
      },
      {
        name: 'Watch one more storm with her',
        risk: 'the ship waits',
        well: 'It went from Cuba to Ireland. She knew every cloud by its first name.',
        badly: 'One storm became four. The ship had to wait, and it is not a taxi.',
      },
    ],
    reviews: [
      'Dry. In every sense.',
      'I was helped twice. Otherwise correct.',
      'So that is what it looks like from behind. Beautifully lined.',
      'I came alone. I have sent six raincoats, in your sizes. I had time to look.',
    ],
  },
};

/** Each question outside: who speaks, and what the answers are called. */
interface AskWords {
  readonly says: string;
  /** `mate` speaks from inside, and everything else comes from the suit. */
  readonly from: 'person' | 'mate';
  readonly answers: Readonly<Record<string, readonly [name: string, price: string]>>;
}
const asks: Readonly<Record<AskKey, AskWords>> = {
  line: {
    says: 'Hatch is open. How do I hold on?',
    from: 'person',
    answers: {
      line: ['The long line', 'It always pulls you back. It may get caught.'],
      hooks: ['Two short hooks', 'One is always closed. Slow and dull.'],
      free: ['By hand', 'Twice as fast. Toni says: please do not.'],
    },
  },
  drift: {
    says: 'I have lost the rail. I am drifting off.',
    from: 'person',
    answers: {
      throw: ['Throw the tool bag', 'It flies away, and you fly back'],
      arm: ['Swing the crane arm round', 'Somebody inside has to hit it'],
    },
  },
  far: {
    says: 'It is further out than in the photos. I can just reach it.',
    from: 'person',
    answers: {
      reach: ['Work with long arms', 'Takes longer, but you stay near'],
      further: ['Climb out to it', 'Works better. The way back gets longer.'],
    },
  },
  bolt: {
    says: 'One bolt does not turn. It is looking at me.',
    from: 'person',
    answers: {
      book: ['Go through the list', 'Slow and sure'],
      hand: ['Feel for the thread', 'Needs good hands'],
      ear: ['Listen through the glove', 'Metal says when it gives'],
      head: ['Work out the angle', 'A minute to think'],
      bold: ['Pull with all you have', 'Quick. Hard on the glove.'],
      help: ['Ask the ground', 'Eleven people have a picture of it'],
    },
  },
  glove: {
    says: 'There is a cut in the glove. A small one. It hisses.',
    from: 'person',
    answers: {
      on: ['Work on', 'Air goes out all the time. Toni says: do not.'],
      tape: ['Put tape around it', 'Seven minutes, and it is almost tight'],
      home: ['Come back in', 'The rest stays undone'],
    },
  },
  sun: {
    says: 'The Sun is going down. Now it gets cold.',
    from: 'mate',
    answers: {
      light: ['Work by lamp', 'Slow, and warm gloves eat the battery'],
      wait: ['Hold on until sunrise', 'Half an hour of stars. It takes air.'],
      home: ['Come back in', 'The rest stays undone'],
    },
  },
  late: {
    says: 'You are close to the reserve. I would come in now.',
    from: 'mate',
    answers: {
      home: ['Call them back', 'The rest stays undone'],
      finish: ['Finish it', 'With the air that is meant for bad luck'],
    },
  },
};

const captions: Readonly<Record<SectionKey, string>> = {
  hatch: 'The hatch opens. There is nothing below it.',
  out: 'Hand over hand along the yellow rails.',
  slip: 'The hand slips.',
  reeled: 'The line gets tight and pulls. Slowly, then all at once.',
  jerk: 'The hook holds.',
  drift: 'One metre. Two. Five.',
  thrown: 'The tools fly off. That is enough to come back.',
  caught: 'The arm is there. A hand closes around it.',
  missed: 'That was not enough.',
  fetched: 'The ship lets go of the station and comes after them. It takes forty minutes.',
  further: 'One more rail. The hull ends here.',
  work: '',
  bolt: 'One bolt does not turn.',
  loose: 'It gives. A quarter turn, and then it is easy.',
  stuck: 'It does not want to. And then, much later, it does.',
  cut: 'Something sharp has gone through the glove.',
  tape: 'Three times around with grey tape.',
  night: 'Hold on, and wait. Below them, cities.',
  done: 'It holds. It really holds.',
  back: 'Back along the rails, the same way.',
  snag: 'The line has caught on something. Back once more.',
  inside: 'The hatch closes. It smells of burnt metal, and of home.',
  thin: 'The air is getting thin. The hatch. The hatch!',
  ask: '',
};

export interface WalkEndWords {
  readonly title: string;
  readonly text: (name: string) => string;
}
const ends: Readonly<Record<WalkEnd['story'], WalkEndWords>> = {
  clean: {
    title: 'As good as new',
    text: (a) => `${a} has left a small thumbprint on it. From the outside.`,
  },
  night: {
    title: 'Repaired in the dark',
    text: (a) => `One lamp, sixteen bolts. ${a} says the stars were in the way.`,
  },
  glove: {
    title: 'Repaired, with tape',
    text: (a) => `The glove goes into a frame. ${a} chooses the wall.`,
  },
  screw: {
    title: 'The bolt gave in',
    text: (a) => `${a} has brought it back in, and talks to it.`,
  },
  drifted: {
    title: 'Back, by a hair',
    text: (a) => `${a} was free for eleven seconds. They were long ones.`,
  },
  fetched: {
    title: 'Picked up like a lost dog',
    text: (a) => `${a} waited forty minutes for the ship and counted 3 continents.`,
  },
  called: {
    title: 'Safe, and still broken',
    text: (a) => `Everybody is in. ${a} looks at the tools for a while.`,
  },
  half: { title: 'Half done', text: (a) => `${a} knows where to go on next time.` },
  late: {
    title: 'Done, with the last of it',
    text: (a) => `${a} came in with an alarm in both ears.`,
  },
  thin: { title: 'Too long outside', text: (a) => `${a} was pulled in through the hatch.` },
};

export const orbitalText = {
  title: 'Your station',
  leave: 'Back to the ground',
  toHall: 'Build its rocket',
  outside: 'From outside',
  inside: 'Look inside',
  back: 'Whole station',
  modules: {
    lab: { name: 'Lab', about: 'Where it began' },
    living: { name: 'Living module', about: 'Three beds, a table, and air that is cleaned' },
    power: { name: 'Solar mast', about: 'Two large wings for everything else' },
    greenhouse: { name: 'Greenhouse', about: 'Salad, and something green to look at' },
    cupola: { name: 'Window dome', about: 'Seven windows. Nobody ever leaves it on time.' },
    dock: { name: 'Second port', about: 'Room for a guest ship, and two more beds' },
  } satisfies Record<ModuleKey | 'lab', { name: string; about: string }>,
  needs: { food: 'Food', air: 'Air', power: 'Power', mood: 'Mood' },
  days: (n: number) =>
    Number.isFinite(n) ? (n > 999 ? 'over 999 days' : `${String(n)} days`) : 'no end',
  powerOf: (makes: number, needs: number) => `needs ${String(needs)}, makes ${String(makes)} kW`,
  moodWord: (mood: number) =>
    mood > 0.72 ? 'cheerful' : mood > 0.5 ? 'fine' : mood > 0.3 ? 'low' : 'very low',
  research: (money: string) => `${money} every four weeks from research`,
  nobody: 'Nobody lives here yet. It hums to itself.',
  grow: 'What comes next?',
  growAbout: 'It flies up with one of your rockets.',
  choose: (name: string) => `Build the ${name.toLowerCase()}`,
  chosen: 'Comes next',
  has: 'In place',
  later: 'Needs the living module first',
  facts: (mass: string, price: string, days: number) => `${mass}, ${price}, ${String(days)} days`,
  gives: {
    beds: (n: number) => `${String(n)} beds`,
    makes: (kw: number) => `${String(kw)} kW more`,
    takes: (kw: number) => `needs ${String(kw)} kW`,
    food: '40 % less food from the ground',
    mood: 'better mood',
    holds: (kg: string) => `${kg} more supplies`,
  },
  low: (days: number, what: 'food' | 'air') =>
    what === 'food'
      ? `There is food for ${String(days)} days. A rocket takes a month.`
      : `There is air for ${String(days)} days. A rocket takes a month.`,
  broken: {
    wing: 'The front wing is bent',
    antenna: 'The big dish hangs down',
    leak: 'Air goes out somewhere',
    telescope: 'The Eye needs two hands',
  } satisfies Record<Damage, string>,
  events,
  odds: (a: string, tens: string) => `${a}: ${tens}`,
  fine: 'Good',
  since: (days: number) =>
    days < 1
      ? 'moved in today'
      : days < 14
        ? `up here for ${String(days)} days`
        : `${String(Math.floor(days / 7))} weeks up here`,
  home: 'Bring home',
  homeAbout: 'In the small ship that waits at the port.',
  close: 'Close',
  repair: 'Send somebody out',
  letters: (n: number) => (n === 1 ? '1 letter' : `${String(n)} letters`),
  waits: (name: string) => `${name} flies up with your next free rocket.`,
  change: 'Something else',
  arrives: (name: string) => `The ${name.toLowerCase()} is coming in`,
  look: (name: string) => `Look into: ${name}`,
  person: (name: string) => `${name}: how are you?`,
  visited: 'They have brought their own food for the week. Yours is safe.',
  empty: 'Bring a crew up, and the lights go on.',

  walk: {
    who: 'Who goes out?',
    about: {
      wing: 'Straighten the last panel of the front wing.',
      antenna: 'Lift the head of the big dish and lock it.',
      leak: 'Find the hole from outside and close it.',
      telescope: 'Turn a mirror in the Eye by a hair.',
    } satisfies Record<Damage, string>,
    hands: 'Hands',
    nerve: 'Nerve',
    go: (name: string) => `${name} goes out`,
    later: 'Not today',
    watches: (name: string) => `${name} watches from inside`,
    alone: 'Nobody would be inside to help',
    site: (metres: number) => `${String(metres)} m from the hatch`,
    air: 'Air',
    battery: 'Battery',
    clock: 'Outside for',
    minutes: (n: number) => `${String(n)} min`,
    done: 'Repaired',
    sun: 'Sunset in',
    rise: 'Sunrise in',
    more: (n: number) => (n === 0 ? 'the quickest' : `${String(n)} min more`),
    back: 'Left at the hatch',
    none: 'not enough',
    odds: (tens: string) => `${tens} that it works`,
    skip: 'Skip ahead',
    silence: 'If you say nothing:',
    asks,
    captions,
    ends,
    end: (minutes: number, air: string) =>
      `${String(minutes)} minutes outside. ${air} of the air was left.`,
    fates: {
      proud: (a: string) => `${a} is very proud.`,
      fine: (a: string) => `${a} is fine.`,
      scared: (a: string) => `${a} is quiet and drinks tea.`,
      hurt: (a: string) => `${a} is hurt and has to go home.`,
      retired: (a: string) => `${a} goes home and will not fly again.`,
      lost: (a: string) => `${a} did not come back.`,
    },
    close: 'Back to the others',
  },

  guests: {
    title: 'They would like to come up',
    about: 'One week above. One guest at a time.',
    pay: (money: string) => `pays ${money}`,
    advance: (money: string) => `${money} now, the rest after the week`,
    seats: 'Who sits beside them?',
    notYet: 'Not yet',
    pick: 'Two of your astronauts',
    peace: ['It will be a long week', 'It could work', 'They will get on'] as const,
    fits: { '1': 'good match', '0': 'all right', '-1': 'hard work' } as Readonly<
      Record<string, string>
    >,
    sign: 'Sign the contract',
    letters: 'Letters',
    back: 'Other letters',
    noBeds: 'Three beds have to be free. Bring somebody home, or fly up a second port.',
    noCrew: 'It takes two rested astronauts on the ground.',
    waits: (name: string) => `${name} waits for a rocket`,
    wish: (name: string) => `${name} has a wish`,
    refuse: 'No, sorry',
    grantCost: (money: string) => `costs ${money}`,
    refuseCost: 'There will be a star less',
    /** What an answer costs if it goes wrong. The review always shows it. */
    risk: (what: string) => `If not: ${what}, and two stars less`,
    here: (name: string) => `${name} is your guest`,
    trouble: 'Trouble above',
    review: 'The review',
    stars: (n: number) => (n === 1 ? '1 star of 5' : `${String(n)} stars of 5`),
    friend: (name: string) => `${name} has become a friend. Something arrives every month.`,
    paid: (money: string) => `${money} on your account`,
    close: 'Pin it to the wall',
    people: guests,
  },

  notices: {
    module: (name: string) => `The ${name.toLowerCase()} is in place`,
    empty: 'Everybody is home. The cupboards were empty.',
    low: 'Toni: the station needs supplies',
    event: (name: string) => `${name} calls from the station`,
    letters: 'Three rich people have written',
    guest: (name: string) => `Trouble with ${name}`,
    review: (name: string) => `${name} has written a review`,
  },
  refusals: {
    'orbital-has-it': 'It is already up there.',
    'orbital-needs-living': 'It needs the living module first.',
    'orbital-outside': 'Somebody is still outside.',
    'orbital-no-beds': 'There are not enough beds up there.',
    'orbital-one-guest': 'One guest at a time is plenty.',
    'orbital-two-seats': 'Two different astronauts have to fly along.',
  } as Readonly<Record<string, string>>,
} as const;
