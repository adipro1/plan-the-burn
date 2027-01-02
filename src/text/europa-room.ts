import type { EuropaCall, LetterKey } from '../game/company/europa/state.ts';
import type { Armour, ShipTool } from '../game/company/europa/ship.ts';
import type {
  Grade,
  LastHand,
  LastWhy,
  LastWords,
  Place,
  PlaceKind,
  Trouble,
  Week,
} from '../game/company/europa/tour.ts';
import type { WayAsk } from '../game/company/europa/voyage.ts';
import type { Half } from '../data/company/europa.ts';

/** The room of the ship: the drawing on the wall, the long way, and everything at Jupiter. */

type Words = readonly [name: string, about: string];

const days = (count: number) => (count === 1 ? '1 day' : `${String(count)} days`);
const inDays = (count: number) =>
  count <= 0 ? 'today' : count === 1 ? 'tomorrow' : `in ${days(count)}`;
/** As everybody would say it, because "7 proof" is no English. */
const proofs = (points: number) =>
  Math.round(points) === 1 ? '1 point of proof' : `${String(Math.round(points))} points of proof`;
const percent = (share: number) => `${String(Math.round(share * 100))} %`;

/** To the nearest half, because nobody can fly a third of a dive. */
const halves = (dives: number): string => {
  const near = Math.round(Math.abs(dives) * 2) / 2;
  const whole = Math.floor(near);
  return `${whole > 0 ? String(whole) : ''}${near > whole ? '½' : ''}`;
};
const aDive = (dives: number): string =>
  Math.abs(dives) < 0.75
    ? 'half a dive'
    : `${halves(dives)} ${Math.round(Math.abs(dives) * 2) === 2 ? 'dive' : 'dives'}`;
/** To the tenth, for what is too small to be rounded to halves. */
const tenths = (dives: number): string =>
  dives < 0.1 ? 'less than 0.1 dives' : `about ${dives.toFixed(1)} dives`;
/** Less than this nobody notices at the end. */
const NOTHING = 0.25;
const costs = (least: number, most = least): string => {
  if (least < -NOTHING) return `Saves about ${aDive(least)}`;
  if (most < NOTHING) return 'Costs no dive';
  if (most - least < NOTHING) return `Costs about ${aDive(least)}`;
  if (least < NOTHING) return `Costs nothing, or up to ${aDive(most)}`;
  return `Costs ${aDive(least)}, or up to ${aDive(most)}`;
};

const asks: Readonly<
  Record<
    Exclude<EuropaCall, 'stutter'>,
    {
      says: (name: string) => string;
      about: string;
      signs: Readonly<Record<string, string>>;
      choices: Readonly<Record<string, Words>>;
    }
  >
> = {
  wing: {
    says: () => 'One wing is stuck.',
    about: 'The halves hang together. But one solar wing opens only half way.',
    signs: {
      loose: 'It wobbles a little. It may come loose by itself.',
      stuck: 'It does not move at all. A hinge seems to be jammed.',
    },
    choices: {
      walk: ['Send somebody out', 'Hands always work. It takes a day and some fuel'],
      shake: ['Shake it loose', 'Free, if it lets go. If not, something bends'],
    },
  },
  go: {
    says: (name) => `Everything is ready for ${name}.`,
    about: 'Four years and eight months, past Mars and the Earth. Nobody will be on board.',
    signs: {},
    choices: { go: ['Send it off', ''] },
  },
  mars: {
    says: (name) => `${name} flies past Mars.`,
    about: 'Mars bends its way for free. And somebody we know stands down there.',
    signs: {},
    choices: {
      near: ['Go closer', 'A photo of our old rover, for the album. Steering back costs fuel'],
      line: ['Stay on the line', 'Nothing lost. Wave from afar'],
    },
  },
  earth: {
    says: (name) => `${name} comes past home tonight.`,
    about: 'The Earth throws it to Jupiter. A small mistake here gets a large one there.',
    signs: {
      steady: 'It is a little off its line, and stays there.',
      grows: 'It is off its line, and a bit more every day.',
    },
    choices: {
      steer: ['Steer back now', 'A small push, and everybody sleeps well'],
      trust: ['Let it run', 'Free, if the error stays small'],
    },
  },
  cold: {
    says: (name) => `It is getting cold inside ${name}.`,
    about: 'The Sun is only a bright star now. The fuel valve sleeps for more than a year.',
    signs: {
      mild: 'The valve is cool, but well. It may get through.',
      hard: 'There is frost on the valve already.',
    },
    choices: {
      warm: ['Keep it warm', 'A small heater, all the way to Jupiter'],
      sleep: ['Let it sleep', 'If it freezes, the engine will cough'],
    },
  },
  brake: {
    says: () => 'That is Jupiter. Where do we brake?',
    about: 'The closer, the less fuel it takes. But Jupiter’s radiation eats electronics.',
    signs: {},
    choices: {
      near: ['Close to Jupiter', 'Saves a lot of fuel, and hurts'],
      far: ['Farther out', 'Calm, but the engine has to work'],
    },
  },
};

const places: Readonly<Record<Place, string>> = {
  rhadamanthys: 'Rhadamanthys',
  agenor: 'Agenor',
  minos: 'Minos',
  conamara: 'Conamara',
  thera: 'Thera',
  tara: 'Tara',
  annwn: 'Annwn',
  falga: 'Falga',
  dyfed: 'Dyfed',
};
const kinds: Readonly<Record<PlaceKind, Words>> = {
  crack: ['Long crack', 'Longer than most countries'],
  broken: ['Broken ice', 'Like a frozen harbour'],
  plain: ['Smooth ice', 'The radar looks deepest here'],
};
const tools: Readonly<Record<ShipTool, Words>> = {
  camera: ['Camera', 'Good at long cracks'],
  compass: ['Compass', 'Feels salt water, everywhere'],
  heat: ['Heat eye', 'Good at broken ice, and sure about thin ice'],
  dust: ['Dust taster', 'Tastes the ice, on low dives only'],
};
const troubles: Readonly<Record<Trouble, string>> = {
  blind: 'A chip went blind.',
  off: 'It came in off its line.',
  hot: 'The memory got hot.',
  restart: 'The computer started again.',
};

export const europaRoomText = {
  title: 'Europa room',
  close: 'To the land',
  back: 'Back',
  fine: 'Good',
  money: 'Money',
  marsRoom: 'Mars room',
  waits: 'Something at home needs you.',
  toLand: 'Go and see',
  loading: 'Waiting for the signal',
  costs,
  percent,
  inDays,
  health: 'Health',
  who: 'Mission control',
  places,
  kinds,
  tools,
  radar: ['Radar', 'Looks through the ice. Always on board'] as Words,

  wall: {
    label: 'The drawing of the ship on the wall',
    photo: 'Europa. How do we get there?',
    title: 'The ship to Europa',
    change: 'Change the drawing',
    name: 'Its name',
    nameHint: 'Name the ship',
    ideas: ['Long Shot', 'Night Owl', 'Snowdrop', 'Curious Cat', 'Dear Ocean', 'Postcard'],
    another: 'Another name',
    pick: (left: number) =>
      left === 0
        ? 'Both places are taken'
        : left === 1
          ? 'Room for one more tool'
          : 'Put two tools on the ship',
    empty: 'Free place',
    take: (name: string) => `Put it on the ship: ${name}`,
    drop: (name: string) => `Take it off: ${name}`,
    armour: 'Armour around the electronics',
    armours: { 0: 'Thin', 1: 'Medium', 2: 'Thick' } satisfies Record<Armour, string>,
    armourAbout: {
      0: 'Light. Fuel for many dives, and nerves for few.',
      1: 'A bit of everything.',
      2: 'Tough. But it weighs, and that costs fuel.',
    } satisfies Record<Armour, string>,
    lasts: 'Electronics last',
    dives: 'Fuel is enough for',
    count: (dives: number) => `${String(dives)} dives`,
    rest: 'A quiet week repairs a little.',
    mass: 'Weight',
    price: 'Price',
    build: 'Days to build',
    sheet: 'Drawing no. 1',
    done: 'This is our ship',
  },

  build: {
    title: 'Two rockets, one ship',
    halves: {
      tank: ['The tank', 'Pushes it away from home'],
      ship: ['The ship', 'Everything that looks and listens'],
    } satisfies Record<Half, Words>,
    idea: (name: string) => `The lab has to learn: ${name}`,
    learning: (name: string, day: string) => `The lab learns: ${name}. Ready ${day}`,
    scientists: (count: number) =>
      count === 1 ? 'One more scientist is needed' : `${String(count)} more scientists are needed`,
    open: 'Can be built now',
    busy: 'The hall is busy with another rocket',
    rocket: 'Its rocket is being built',
    pad: 'Its rocket is ready',
    up: 'Waits at the station',
    meets: 'They meet',
    day: 'The good day',
    late: (count: number, dives: number) =>
      `${days(count)} ago. Still possible, for ${tenths(dives)}`,
    lab: 'To the lab',
    make: (half: Half) => (half === 'tank' ? 'Build the tank’s rocket' : 'Build the ship’s rocket'),
    land: 'To the rocket',
    way: 'See the way',
    plan: 'To the drawing',
  },

  map: {
    label: 'The Sun, the Earth, Mars, Jupiter, and the ship on its way',
    earth: 'Earth',
    mars: 'Mars',
    jupiter: 'Jupiter',
    docked: 'At our station',
    stops: { mars: 'Mars', earth: 'Home again', cold: 'The cold', jupiter: 'Jupiter' },
    next: (name: string, count: number) => `${name} ${inDays(count)}`,
    /** From the day on which it left. */
    year: (year: number) => `Year ${String(year)}`,
    joins: 'The halves are meeting',
    ready: (count: number) => `It leaves ${inDays(count)}`,
    stay: 'Stay beside it',
    stayAbout: 'The years rush by until it calls.',
    up: 'Get up',
    fuel: 'Dives',
    minutes: (count: number) =>
      count < 1 ? 'Close enough to shout' : `A radio call takes ${String(count)} min`,
    far: (minutes: number) => `Radio ${String(minutes)} min`,
  },
  toni: {
    idea: 'The lab is thinking. Do not ask them how it is going. I did.',
    build: 'Our largest rocket, twice. I have ordered a bigger calendar.',
    half: 'One half is up there and looks lonely.',
    joins: 'They are flying towards each other. Very slowly. Very politely.',
    ready: 'It hangs at the station with its wings open. Now we need the day.',
    way: 'Out there, alone, and well. We listen, somebody always does.',
    far: 'It sleeps. We whisper, although it is very far away.',
  },

  ask: {
    ...asks,
    crew: 'The crew would do this',
    choice: (ask: Exclude<EuropaCall, 'stutter'>, key: string): Words =>
      asks[ask].choices[key] ?? [key, ''],
    health: (least: number, most: number) =>
      most < 0.005
        ? 'No harm'
        : least < 0.005
          ? `No harm, or ${percent(most)} health`
          : `Costs ${percent(most)} health`,
    photo: 'Brings a photo',
    star: 'Our rover films it',
    late: (count: number, dives: number) =>
      count <= 0 ? 'Today is the day.' : `${days(count)} late. That costs ${tenths(dives)}.`,
    drawing: {
      line: 'Our line',
      from: 'from Mars',
      to: 'to Jupiter',
      radiation: 'Radiation',
      valve: 'The valve',
      away: '4 years 8 months',
    },
  },
  told: {
    walk: [
      'The wing is open',
      (who: string) => `${who} pulled, and it moved. There is glove dust on the hinge now.`,
    ] as const,
    shake: {
      well: ['The wing is open', 'It wobbled, it thought about it, and it let go.'],
      bad: ['The wing is open, but bent', 'It let go with a crack. The ship feels that for good.'],
    } satisfies Record<string, Words>,
    near: [
      'There it is',
      (rover: string) => `A small dot with long tracks behind it: ${rover}, from above.`,
    ] as const,
    line: [
      'Past Mars',
      (rover: string) => `On the line, to the kilometre. ${rover} did not even look up.`,
    ] as const,
    seen: [
      'Somebody looked up',
      (rover: string) => `${rover} saw a star that moved. It has sent us the picture.`,
    ] as const,
    steer: ['Right through the middle', 'Home threw it, and it flies. Next stop Jupiter.'] as Words,
    trust: {
      well: ['Good enough', 'A few kilometres off. The Earth did not mind.'],
      bad: ['That was crooked', 'The engine had to put it right. That was fuel for dives.'],
    } satisfies Record<string, Words>,
    warm: ['It sleeps warm', 'One small lamp is on, in the middle of nowhere.'] as Words,
    sleep: ['It sleeps', 'Nobody knows how the valve is. We will hear it at Jupiter.'] as Words,
    stutter: [
      'We are at Jupiter',
      (name: string) => `${name} stays. Ahead of it lies a white moon with brown cracks.`,
    ] as const,
    cost: (dives: number) =>
      dives < -NOTHING
        ? `Saved about ${aDive(dives)}`
        : dives < NOTHING
          ? 'Cost no dive'
          : `Cost about ${aDive(dives)}`,
    hurt: (share: number) => `−${percent(share)} health`,
    pays: (amount: string) => `The newspapers pay ${amount}`,
    /** The fuel never gets less than that, whatever the answer has cost. */
    byHand: (dives: number) =>
      `But ${String(dives)} dives stay. The team flies the last bit by hand, day and night.`,
  },

  tour: {
    label: 'Europa, and three places to dive to',
    dive: 'Dive',
    where: 'Where do we dive?',
    more: 'One more?',
    first: 'Collect proof. Send it home before the memory fails.',
    atStake: (points: number) => `+${String(Math.round(points))} in its memory, not safe yet`,
    nothing: 'Its memory is empty. Nothing to lose but the new finds.',
    low: 'This one goes low. The finds are much better.',
    number: (number: number) => `Dive ${String(number)}`,
    finds: 'May find',
    points: (least: number, most: number) =>
      `+${String(Math.round(least))} to ${String(Math.round(most))}`,
    seen: 'Seen before. Half as much',
    helps: (tool: string) => `${tool} helps`,
    left: 'Dives left',
    lastNow: 'The last dive waits',
    memory: 'In its memory',
    unsafe: 'Not safe yet',
    empty: 'Empty',
    home: 'Proof at home',
    safe: 'Safe',
    of: (points: number) => `of ${String(points)}`,
    marks: { strong: 'Strong signs of an ocean', certain: 'Certain' },
    fails: 'Memory fails on this dive',
    failsNext: 'Memory fails on the next',
    failsWhat: 'If it does, all in it is gone.',
    last: 'The last dive',
    /** `clear`: how sharp the last picture would be now, from 0 to 1. */
    moreAbout: (clear: number) =>
      clear > 0.995
        ? 'Enough for a good ending. More makes it surer, but under half its health the last picture gets worse.'
        : `Enough for a good ending. More makes it surer, but the last picture is down to ${percent(clear)} sharp already.`,
    lastSends: (points: number) => `Send +${String(Math.round(points))} home, then the last dive`,
    away: 'One round of Jupiter',
    dayOf: (day: number, all: number) => `Day ${String(day)} of ${String(all)}`,
    found: (points: number) => `+${proofs(points)}`,
    lost: (points: number) =>
      `The memory failed. ${proofs(points)} ${Math.round(points) === 1 ? 'is' : 'are'} gone`,
    half: (found: number, melted: number) =>
      `The memory got hot. +${proofs(found)}, but ${String(Math.round(melted))} older ones melted`,
    troubles,
    well: 'It went well.',
    bad: 'It went wrong.',
  },
  week: {
    title: 'A quiet week. Time for one thing',
    ends: 'Send it home, then comes the last dive',
    ways: {
      send: ['Send it home', 'What is at home, is safe'],
      rest: ['Recover', 'The electronics calm down a little'],
      aim: ['Aim low', 'The next dive goes much deeper'],
    } satisfies Record<Week, Words>,
    sends: (points: number) => `+${String(Math.round(points))} safe`,
    rests: (share: number) => `+${percent(share)} health`,
    aims: (times: number) => `Finds × ${times.toFixed(1)}`,
    nothing: 'The memory is empty',
    risk: (share: number) => `Memory fails next: ${percent(share)}`,
    sent: (count: number) => `Safe at home after ${String(count)} minutes`,
  },
  last: {
    title: 'The last dive. Where is the ice thinnest?',
    why: {
      enough: 'You want to know it. So do we.',
      fuel: 'The fuel is gone, except for this one.',
      tired: 'The ship cannot take another round.',
    } satisfies Record<LastWhy, string>,
    about: 'Lowest of all. The radar will draw the ice down to the bottom.',
    thin: 'Looks thin',
    thick: 'Looks thick',
    km: (km: number) => `${String(km)} km of ice`,
    sure: 'Measured by the heat eye',
    unsure: 'Only a guess',
    here: 'Here',
    power: 'How much power for the radar?',
    powerAbout: (clear: number) =>
      clear > 0.995
        ? 'The ship holds still. More power draws a sharper picture, if nothing breaks.'
        : `The ship is tired and trembles. At best the picture gets ${percent(clear)} sharp.`,
    powers: {
      all: ['Everything we have', 'The sharpest picture. Or a dark one'],
      some: ['Only some', 'A bit blurred, but it comes'],
    } satisfies Record<'all' | 'some', Words>,
    breaks: (share: number) => `Power fails: ${percent(share)}`,
    certain: 'Nothing breaks',
    words: 'One last message to the ship',
    wordsAbout: 'It falls into Ganymede next, so that it never dirties Europa’s ocean.',
    says: {
      thanks: ['Thank you', 'For everything you have looked at'],
      sleep: ['Sleep well', 'You have been awake for so long'],
      hello: ['Say hello from us', 'Whoever it may be'],
    } satisfies Record<LastWords, Words>,
    button: 'Who presses the last button?',
    buttonAbout: 'After that there is silence. That is how it should be.',
    hands: {
      mina: (age: number): Words => [`Mina, ${String(age)}`, 'She has waited since the fish'],
      me: (): Words => ['I do', 'It was my drawing on the wall'],
    } satisfies Record<LastHand, (age: number) => Words>,
  },

  end: {
    title: (name: string) => `${name} is silent now`,
    about: 'What it found will stay.',
    album: 'What it found',
    button: 'Look at it again',
    dive: (number: number, place: string) => `Dive ${String(number)}, ${place}`,
    low: 'low',
    lost: 'never came home',
    rover: (name: string) => `${name}, from above`,
    still: 'still there',
    proof: (points: number) => `+${String(Math.round(points))}`,
    last: (km: number) => `The last one. ${String(km)} km of ice, and then water`,
    what: 'Nobody can say what this is.',
    grades: {
      trace: 'A trace of an ocean',
      strong: 'Strong signs of an ocean',
      certain: 'There is an ocean',
    } satisfies Record<Grade, string>,
  },

  letter: {
    button: 'A letter from Mina',
    label: (age: number) => `A letter from Mina, who is ${String(age)} now`,
    sign: (age: number) => `mina, ${String(age)}`,
    /** On the drawing, beside an arrow to Europa. */
    here: 'here!',
    later: 'Later',
    fine: 'Pin it on the wall',
    /** Written by hand, so only small letters and a few signs. */
    lines: {
      lights: [
        'hello again! i am the one with the fish.',
        'your ship comes past us in the night.',
        'can it see us? it can if everybody',
        'switches on a light. i asked the whole',
        'town. the baker says yes if you do.',
      ],
      help: [
        'dear mission control,',
        'it is a long way for a ship alone. i know',
        'all the moons by heart, and i can be quiet.',
        'may i come and help you listen?',
        'p.s. i still have the bread.',
      ],
    } satisfies Record<LetterKey, readonly string[]>,
    answers: {
      lights: [
        ['Every light in town', '“As bright as we can. Tell the baker.”'],
        ['Off, and on again', '“Like a wink. It will know that it is us.”'],
      ],
      help: [
        ['Yes, come', '“The chair beside the radio is free.”'],
        ['Yes, and bring the bread', '“It is a long night, and we have cheese.”'],
      ],
    } satisfies Record<LetterKey, readonly [Words, Words]>,
    thanks: {
      lights: [
        'Mina goes from door to door with a list. It is a long list.',
        'The town is practising the wink. The hermit is always too late.',
      ],
      help: [
        'Mina sits beside the radio. She has corrected two of our maps.',
        'Mina sits beside the radio. The bread is older than the ship. Nobody eats it.',
      ],
    } satisfies Record<LetterKey, readonly [string, string]>,
  },
} as const;

export type AskedWay = Exclude<WayAsk, 'stutter'> | 'go';
