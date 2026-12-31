import type { MarsKind } from '../data/company/mars.ts';
import type { DriveFind } from '../game/company/mars/drive.ts';
import type { RoverTool } from '../game/company/mars/rover.ts';
import type { MarsNews } from '../game/company/mars/state.ts';
import type { VoyageAsk } from '../game/company/mars/voyage.ts';
import { marsEndText, marsTitle } from './mars.ts';

/** The Mars room: the map of the planets, and everything that is decided in front of it. */

const days = (count: number) => (count === 1 ? '1 day' : `${String(count)} days`);
const inDays = (count: number) =>
  count <= 0 ? 'today' : count === 1 ? 'tomorrow' : `in ${days(count)}`;
const tens = (share: number) => `${String(Math.round(share * 100))} %`;

type Words = readonly [name: string, price: string];

const kinds: Readonly<Record<MarsKind, { name: string; about: string; good: string }>> = {
  orbiter: {
    name: 'Orbiter',
    about: 'Circles Mars and photographs the ground.',
    good: 'Better photos of the landing places, and faster mail later.',
  },
  lander: {
    name: 'Weather station',
    about: 'Bounces down on airbags and feels the weather.',
    good: 'You know the air and the wind before the rover comes.',
  },
  asteroid: {
    name: 'Asteroid visit',
    about: 'A year out and back, for a touch of five seconds.',
    good: 'It pays well, and the team learns to steer from far away.',
  },
  'small-rover': {
    name: 'Rover, small',
    about: 'Comes down on airbags, like the weather station.',
    good: 'Light and cheap. Room for one tool.',
  },
  rover: {
    name: 'Rover, large',
    about: 'Too heavy for airbags. A crane lets it down.',
    good: 'Room for two tools, and it climbs over more.',
  },
};

const asks: Readonly<
  Record<
    VoyageAsk,
    {
      says: (name: string) => string;
      about: string;
      signs: Readonly<Record<string, string>>;
      choices: Readonly<Record<string, Words>>;
    }
  >
> = {
  swing: {
    says: (name) => `${name} swings past the Earth. How low?`,
    about: 'The Earth bends its way and pushes it, for free. The lower, the more.',
    signs: {
      sure: 'It flies exactly on its line today.',
      unsure: 'It steers a little crooked today. An error of 200 km is possible.',
    },
    choices: {
      low: ['Low', 'The strongest push. Small errors cost the most'],
      middle: ['Middle', 'A good push, and some room for errors'],
      high: ['High', 'Safe, but the engine has to do the rest'],
    },
  },
  storm: {
    says: (name) => `A storm from the Sun is coming at ${name}.`,
    about: 'Radiation breaks electronics. Asleep they take less of it.',
    signs: {
      weak: 'The Sun watchers think it is a weak one.',
      strong: 'The Sun watchers say it is a strong one.',
    },
    choices: {
      sleep: ['Put it to sleep', 'Nobody steers for a week. It drifts'],
      awake: ['Stay awake', 'It measures the storm for the Sun watchers'],
    },
  },
  course: {
    says: (name) => `${name} is not quite on course.`,
    about: 'Each dot is where it may arrive. The ring is where it should.',
    signs: {
      steady: 'It flies calmly. The first measurement should hold.',
      drifts: 'Something seems to leak and push it. Slowly, but all the time.',
    },
    choices: {
      now: ['Correct now', 'Cheap. If the guess was wrong, once more at the end'],
      wait: ['Measure again first', 'Then we know it well. Turning late costs more'],
    },
  },
};

/** What an idea is good for, after "the lab is learning". */
const learn: Readonly<Record<string, string>> = {
  'planet-flybys': 'how to swing past a planet',
  'deep-space-link': 'how to hear a whisper from far away',
  'heat-shield': 'how to get through the air of Mars',
  'folding-rover-bay': 'how to fold a rover into its box',
  'rover-laboratory': 'how to put a laboratory on wheels',
  'weather-radar': 'how to see through clouds',
};

const finds: Readonly<Record<DriveFind, Words>> = {
  pebbles: ['Round pebbles', 'Only water rolls stones until they are round.'],
  layers: ['Layers', 'Mud that settled, year after year, like pages.'],
  clay: ['Clay', 'It needs water, and time.'],
  salt: ['A white crust', 'Salt, left behind when a pool dried up.'],
  ripples: ['Ripples in stone', 'Small waves once ran over this ground.'],
  'water-stone': ['The stone', 'Grown in water. There is no other way to make it.'],
  devil: ['A dust devil', 'It came by, looked at us, and went on.'],
  shield: ['Our own heat shield', 'It landed too. Harder.'],
};

const tools: Readonly<Record<RoverTool, Words>> = {
  drill: ['Drill', 'Looks inside a stone'],
  lamp: ['Laser', 'Tells from far away what a stone is made of'],
  radar: ['Ground radar', 'Sees soft sand and layers below the wheels'],
  camera: ['Better camera', 'Finds good places early'],
  air: ['Weather mast', 'Smells dust storms before they come'],
};

/** In the middle of a sentence. */
const toolWords: Readonly<Record<RoverTool, string>> = {
  drill: 'drill',
  lamp: 'laser',
  radar: 'radar',
  camera: 'better camera',
  air: 'weather mast',
};

function told(news: MarsNews): { title: string; text: string } {
  switch (news.kind) {
    case 'orbit':
      return {
        title: `${news.name} circles Mars`,
        text: 'It brakes, it stays, and it sends its first picture. From now on we have eyes up there.',
      };
    case 'lost-way':
      return {
        title: `${news.name} does not answer`,
        text: 'We called for nine days. It flies on without us, once around the Sun every two years.',
      };
    case 'landing':
      return { title: marsTitle(news.end), text: marsEndText(news.end) };
    case 'bounce': {
      const { story, bounces, fall } = news.end;
      const jumps = bounces === 1 ? 'once' : bounces === 2 ? 'twice' : `${String(bounces)} times`;
      const words: Readonly<Record<typeof story, Words>> = {
        soft: [`${news.name} is down`, `It jumped ${jumps}, rolled out, and opened like a flower.`],
        tilted: [
          `${news.name} is down, a little crooked`,
          `It jumped ${jumps} and stopped on a slope. It works, with its head to one side.`,
        ],
        stuck: [
          `${news.name} is down, between stones`,
          `It jumped ${jumps} and rolled into a corner. It works, but it sees only half of the sky.`,
        ],
        torn: [
          `${news.name} is lost`,
          'A sharp stone cut the airbags. After that nothing was soft.',
        ],
        hard: [
          `${news.name} is lost`,
          `It came down at ${String(Math.round(fall))} m/s. The airbags could not hold that.`,
        ],
      };
      const [title, text] = words[story];
      return { title, text };
    }
    case 'touch': {
      const { story, grams } = news.end;
      const weight = `${String(Math.round(grams))} g`;
      const words: Readonly<Record<typeof story, Words>> = {
        full: [
          'The jar is full',
          `${weight} of dust, older than the Earth. The museum is speechless.`,
        ],
        little: ['A little dust', `Only ${weight}. But older than anything else in the house.`],
        empty: ['The jar is empty', 'It touched, it left, and nothing stuck. Asteroids are rude.'],
        sank: ['It sank in', 'The ground was as soft as flour. The craft stayed there.'],
      };
      const [title, text] = words[story];
      return { title, text };
    }
  }
}

export const marsRoomText = {
  title: 'Mars room',
  close: 'To the land',
  back: 'Back',
  money: 'Money',
  pause: 'Pause',
  speeds: { 2: 'Normal speed', 5: 'Fast' } as Readonly<Record<2 | 5, string>>,
  waits: 'Something at home needs you.',
  toLand: 'Go and see',

  map: {
    label: 'The Sun, the Earth, Mars, and everything that is on its way',
    sun: 'Sun',
    earth: 'Earth',
    mars: 'Mars',
    leaves: (count: number) =>
      count < 1 ? 'Best day: now' : `Best day ${inDays(Math.round(count))}`,
    arrives: (count: number) => `Mars, ${String(Math.round(count))} days later`,
  },
  ribbon: {
    label: 'The calendar of the planets',
    /** The next flag, by its name. */
    flag: (name: string, count: number) => `${name} ${inDays(count)}`,
    today: 'Today',
    best: 'Best day',
    window: 'Time to go',
    opens: (count: number) => `The way opens ${inDays(count)}`,
    open: (count: number) => `The way is open, ${days(count)} left`,
    lands: (name: string) => `${name} arrives`,
    yard: 'Yard ready',
  },

  kinds,
  learn: (idea: string, name: string): string => learn[idea] ?? name.toLowerCase(),
  send: {
    button: 'Send something',
    title: 'What goes ahead?',
    about: 'One of them, or both, each on a rocket of your own.',
    laterTitle: 'What flies next?',
    laterAbout: 'Mars comes close only every 26 months. In between there is other work.',
    build: 'Build its rocket',
    lab: 'To the lab',
    learns: (idea: string) => `The lab must learn first: ${idea}`,
    learning: (idea: string, day: string) => `The lab is learning ${idea}. Ready on ${day}`,
    scientists: (count: number) =>
      count === 1 ? 'It needs one more scientist' : `It needs ${String(count)} more scientists`,
    pay: (all: string) => `Clients pay ${all}`,
    recommended: 'Toni would begin here',
    state: {
      open: '',
      way: 'On its way',
      there: 'It is there',
      rocket: 'Its rocket is in the hall',
      hall: 'The hall is busy with another rocket',
      research: 'The lab has to find out something first',
      closed: 'Not yet',
      shed: 'Its rocket waits in the shed for the next window',
      early: 'Too early. It would stand in the hall for a year',
    },
    late: (count: number) => `If it leaves ${inDays(count)}, it is in time.`,
  },

  craft: {
    title: 'On the way',
    at: 'At Mars',
    fuel: 'Fuel',
    health: 'Health',
    loop: (count: number) => `Waits near the Earth. Swings by ${inDays(count)}`,
    way: (count: number) => `Mars ${inDays(count)}`,
    asteroid: (count: number) => `Asteroid ${inDays(count)}`,
    there: 'It is there',
    calls: 'It calls',
    orbit: 'Circles Mars',
    ground: 'Stands on Mars',
  },

  ask: {
    ...asks,
    who: 'Mission control',
    choice: (ask: VoyageAsk, key: string): Words => asks[ask].choices[key] ?? [key, ''],
    fuel: (share: number) =>
      share < 0.005 ? 'Costs no fuel' : `Costs ${percent(share)} of its fuel`,
    fuelBetween: (low: number, high: number) =>
      `Costs ${String(Math.round(low * 100))} to ${percent(high)} of its fuel`,
    pays: (amount: string) => `Pays ${amount} if it comes through`,
    height: (km: number) => `${thin(km)} km high`,
    gives: (speed: number) => `+${speed.toFixed(2)} km/s for free`,
    dose: (low: number, high: number) => `${tens(low)} to ${tens(high)}`,
    radiation: 'Radiation',
    had: 'So far',
    limit: 'Too much',
    honest: 'Mars is minutes away by radio. The craft waits for your answer.',
    drawing: { to: 'to Mars', from: 'from its loop', target: 'Here' },
  },
  answered: {
    fine: 'Good',
    lost: (name: string) => `${name} does not answer any more.`,
    swing: (name: string, fuel: number, hurt: boolean, health: number) =>
      health > 0.02
        ? `${name} went too low and touched the air. It is ${percent(health)} worse for it, and it still smells of toast.`
        : fuel < 0.03
          ? `${name} went past like a stone from a sling. Hardly any fuel used.`
          : hurt
            ? `${name} missed its line and has to steer hard. That cost ${percent(fuel)} of its fuel.`
            : `${name} is on its way. The rest of the push cost ${percent(fuel)} of its fuel.`,
    storm: (name: string, fuel: number, health: number) =>
      health < 0.03
        ? `The storm is over and ${name} is as good as new.${fuel > 0.02 ? ` Steering back cost ${percent(fuel)} of its fuel.` : ''}`
        : `${name} is awake, with ${percent(health)} less in good order. It says some odd things, but it says them.`,
    pays: (amount: string) => `The Sun watchers pay ${amount} for its numbers.`,
    course: (name: string, fuel: number) =>
      fuel < 0.05
        ? `${name} flies right at the ring. A small push was enough.`
        : `${name} is back on course. It cost ${percent(fuel)} of its fuel.`,
  },

  arrive: {
    title: (name: string) => `${name} is at Mars.`,
    about: {
      orbiter: 'The engine must brake now, or it flies past.',
      lander: 'It falls, it bounces, and then we listen.',
      asteroid: 'It hangs over a pile of old stones. Five seconds are enough.',
      'small-rover': 'Seven minutes down, and then on airbags.',
      rover: 'Seven minutes from the edge of the air to the ground.',
    } satisfies Record<MarsKind, string>,
    asteroidTitle: (name: string) => `${name} is at the asteroid.`,
    watch: {
      orbiter: 'Watch it brake',
      lander: 'Bring it down',
      asteroid: 'Go down and touch it',
      'small-rover': 'Bring it down',
      rover: 'Start the landing',
    } satisfies Record<MarsKind, string>,
    loading: 'Waiting for the signal',
  },
  told: {
    told,
    fine: 'Good',
    health: 'Health',
    finds: 'Worth driving to',
    pays: (amount: string) => `The clients pay ${amount}`,
    again: 'The twin in the yard can fly in the next window, for less money.',
  },

  bench: {
    button: 'Draw the rover',
    change: 'Change the rover',
    title: 'The rover',
    size: 'Size',
    sizes: {
      small: ['Small', 'Lands on airbags. One tool'],
      large: ['Large', 'Needs the crane. Two tools'],
    },
    wheels: 'Wheels',
    wheelKinds: {
      soft: ['Woven wire', 'Good in sand. Stones wear them down'],
      hard: ['Hard metal', 'Laughs at stones. Digs itself into sand'],
    },
    power: 'Power',
    powers: {
      sun: ['Sunlight', 'Cheap and light. Dust makes it tired'],
      nuclear: ['Warm battery', 'Works day and night. Heavy and expensive'],
    },
    tools: 'Tools',
    toolKinds: tools,
    toolWords,
    room: (left: number) => (left === 0 ? 'No room left' : `Room for ${String(left)} more`),
    name: 'Its name',
    nameHint: 'Every rover needs one',
    ideas: ['Biscuit', 'Little Toe', 'Marigold', 'Patience', 'Bumble', 'Second Wind'],
    another: 'Another name',
    mass: 'Weight',
    price: 'Price',
    build: 'Days',
    done: 'Use this rover',
  },

  yard: {
    button: 'The yard',
    title: 'A piece of Mars behind the hermit’s house',
    offer:
      'He sells the ground, red sand and all. Somebody can learn to drive there with a twin of the rover.',
    order: (price: string) => `Buy it for ${price}`,
    wait: (count: number) => `The yard is ready ${inDays(count)}.`,
    steps: ['The hermit moves his chairs', 'Red sand arrives', 'The stones are laid out'],
    who: 'Who learns to drive?',
    whoAbout: 'One of the astronauts. The longer they practise, the better.',
    take: (name: string) => `${name} drives`,
    drives: (name: string) => `${name} practises with the twin`,
    practice: 'Practice',
    nobody: 'There is nobody free now. Astronauts who are flying cannot practise.',
    level: (share: number) =>
      share < 0.2
        ? 'has met the first stone'
        : share < 0.5
          ? 'gets around most stones'
          : share < 0.85
            ? 'parks it between two flower pots'
            : 'could do it asleep',
  },

  drive: {
    button: 'To the rover',
    begin: 'Begin the drive',
    beginTitle: (name: string) => `${name} stands at the old river`,
    beginAbout: 'Five stops lie along it. One order a day, and the picture comes the next morning.',
    river: 'The old river',
    stops: ['The landing', 'The bend', 'The bank', 'The basin', 'The stone'],
    order: 'Today’s order',
    says: {
      way: 'Which way?',
      sand: 'The wheels turn, and it does not move.',
      storm: 'The sky is getting darker. A dust storm.',
      wheel: 'One wheel does not turn any more.',
      drill: 'There it is. Do we look inside?',
    } as Readonly<Record<string, string>>,
    signs: {
      stones: 'The short way looks full of sharp stones.',
      sand: 'The long way round looks soft. Deep sand, maybe.',
      calm: 'The ground looks friendly today.',
      shallow: 'It is not in very deep.',
      deep: 'It is in up to the axles.',
      thin: 'It looks thin. The Sun is still there.',
      thick: 'It looks thick. The Sun is a pale coin.',
      stone: 'On the picture there is a stone between the spokes.',
      motor: 'We see nothing. The motor says nothing.',
      soft: 'It looks soft, like old mud.',
      hard: 'It looks as hard as a kerb.',
    } as Readonly<Record<string, string>>,
    dust: { yes: 'The weather mast smells dust.', no: 'The weather mast says: no dust.' },
    winter: (count: number) =>
      count > 0 ? `Winter ${inDays(count)}` : 'It is winter. No time for detours.',
    ways: {
      way: {
        short: ['The short way', 'Straight over the stones'],
        round: ['The long way round', 'Through the sand, slow'],
        look: ['Past the odd thing', 'Something lies over there'],
        sleep: ['Let the dust pass first', 'Then the long way round, with a clear view'],
      },
      sand: {
        slow: ['Slowly, back and forth', 'Always works'],
        push: ['Full power', 'Out at once, or deeper in'],
      },
      storm: {
        sleep: ['Sleep until it is over', 'Safe. Costs days'],
        drive: ['Drive on through it', 'We would see nothing'],
      },
      wheel: {
        shake: ['Shake the wheel', 'A stone would fall out'],
        drag: ['Drag it along', 'It scratches a long line. Slower from now on'],
      },
      drill: {
        deep: ['Drill deep', 'The inside has never seen the Sun'],
        scratch: ['Only scratch it', 'Nothing can break'],
        wheel: ['Drive over a corner', 'A wheel is a kind of hammer'],
        stare: ['Look for three days', 'Every tool, every light'],
      },
    } as Readonly<Record<string, Readonly<Record<string, Words>>>>,
    way: (ask: string, key: string): Words => wayWords(ask, key),
    metres: (m: number) => (m <= 0 ? 'Stays here' : `${thin(m)} m`),
    days,
    battery: 'Battery',
    wear: 'Wheels',
    chance: (share: number) => (share < 0.03 ? 'This cannot go well' : `${inTen(share)} goes well`),
    sure: 'Always works',
    worst: (count: number) => `If not: ${days(count)}`,
    loads: (count: number) => `Charges for ${days(count)} first`,
    sees: (tool: string, has: boolean) =>
      has ? `The ${tool} will see it` : `Without a ${tool}, 3 in 10 that we see it`,
    waiting: 'Waiting for the picture',
    waitingAbout: (minutes: number) =>
      `The order takes ${String(minutes)} minutes to Mars. Tomorrow we will know.`,
    arrives: (count: number) => `The picture comes ${inDays(count)}.`,
    picture: 'The picture is here',
    next: 'Next order',
    watch: 'See it again',
    nothing: 'Sand, stones, and our own tracks.',
    trouble: {
      sand: 'It got stuck in soft sand.',
      storm: 'Dust everywhere. It sat still and waited.',
      wheel: 'A wheel has given up.',
    } as Readonly<Record<string, string>>,
    album: 'Album',
    /** In the frame, until the camera is done. */
    coming: 'One moment',
    albumOf: (count: number) => `Album, ${String(count)}`,
    albumTitle: 'What it has seen',
    day: (count: number) => `Day ${String(count)}`,
    finds,
    endTitle: 'Water flowed here',
    learned: [
      'Water was here.',
      'Water was here, for a very long time.',
      'Water was here for a very long time. Something could have lived in it.',
    ],
    end: (metres: number, count: number, name: string) =>
      `${name} drove ${thin(metres)} m in ${days(count)}. The river is long gone.`,
  },

  letter: {
    button: 'A letter for you',
    /** After the answer. */
    old: 'The fish letter',
    from: 'Mina, 7',
    /** Written by hand, so only small letters, points and question marks. */
    lines: [
      'hello mars people',
      'do fish live up there?',
      'if yes what do they',
      'eat? i can send bread',
      'mina 7',
    ],
    label: 'A letter from a child, with a drawing of a fish in a helmet',
    answers: [
      [
        'Not on Mars. We are still looking',
        '“Keep the bread. We will write when we find somebody hungry.”',
      ],
      ['Come and help us look', '“You need good eyes, and to be 7 or older. You are.”'],
    ] as const,
    thanks: [
      'Mina has put your answer over her bed. The bread is in the freezer.',
      'Mina has drawn a map of where to look. It is mostly sea.',
    ] as const,
    fine: 'Pin it on the wall',
    later: 'Later',
  },

  names: {
    button: 'The metal plate',
    title: 'The first name on the plate',
    about: 'One day this plate flies to another world. People send their names. Yours comes first.',
    field: 'Your name',
    stays: 'It stays on this computer. Nobody else sees it.',
    engrave: 'Engrave it',
    others: ['Toni', 'Mina, 7', 'the hermit', 'everybody from the bakery', 'a dog called Admiral'],
    more: 'and many more every day',
    done: 'It shines a little. Everybody wants to touch it.',
    fine: 'Good',
    plate: 'We were here, and we were curious',
  },

  toni: {
    letter: 'Somebody wrote to us. With crayons. I have read it four times.',
    names: 'There is an empty metal plate here. It needs a first name.',
    first: 'That red dot is Mars. Let us send somebody ahead to have a look.',
    /** What the lab has to find out before anything can leave. */
    learns: (what: string) => `First our lab has to learn ${what}.`,
    learning: (what: string, day: string) => `The lab is learning ${what}. Ready on ${day}.`,
    window: (count: number) =>
      `The planets line up ${inDays(count)}. A rocket built now is in time.`,
    open: (count: number) =>
      `The way to Mars is open for ${days(count)} more. After that we wait two years.`,
    closed: (count: number) => `Mars is too far away now. The next chance comes ${inDays(count)}.`,
    way: (name: string, count: number) =>
      `${name} is out there, alone, and well. Mars ${inDays(count)}.`,
    asteroid: (name: string) => `${name} is on its round trip. A year for five seconds. I like it.`,
    draw: 'While they fly, we can draw the rover. Small or large?',
    yard: 'The hermit has red sand behind his house. I had never asked him why.',
    driver: 'The yard is ready. Somebody has to learn to drive.',
    drive: (name: string, first: boolean) =>
      `${name} waits for its ${first ? 'first' : 'next'} order.`,
    end: 'Water was here. I have to sit down for a moment.',
  },
} as const;

const wayWords = (ask: string, key: string): Words => {
  const all = marsRoomText.drive.ways[ask];
  return all?.[key] ?? [key, ''];
};
const inTen = (share: number): string =>
  `${String(Math.min(9, Math.max(1, Math.round(share * 10))))} in 10`;
function percent(share: number): string {
  return `${String(Math.max(1, Math.round(share * 100)))} %`;
}
function thin(value: number): string {
  return String(Math.round(value)).replace(/\B(?=(\d{3})+$)/g, '\u202f');
}
