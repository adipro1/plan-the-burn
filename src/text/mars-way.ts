/** Everything that leads through chapter 4 on the land: what Toni says, the jobs, the waits and the news. */
export const marsWayText = {
  /** On the page after the end of chapter 3, and on Toni's card for whoever played on. */
  offer: {
    text: 'That red dot is there again. It is bigger than last week.',
    begin: 'Begin chapter 4',
    later: 'Not yet',
    title: 'Somebody has marked a day in the calendar',
    about: 'With a red pen. It was not me. I only bought the pen.',
    ready: 'Ready when you are',
  },
  /** What the guide says for a rocket. */
  rocket: {
    orbiter: {
      text: 'A camera for Mars',
      about: 'It goes round and round and takes pictures. We would like to know where we land.',
    },
    weather: {
      text: 'A weather station for Mars',
      about: 'It bounces down in airbags and measures the wind. The next one will thank it.',
    },
    asteroid: {
      text: 'The planets take their time. An asteroid does not',
      about: 'A year there and back, and five seconds on the ground. Somebody pays for the dust.',
    },
    rover: {
      text: 'The rover wants to go',
      about: 'It is drawn, it has a name, and the window is coming. Build its rocket.',
    },
  },
  scouts: {
    text: 'Two scouts want to go first',
    about: 'One takes pictures from above, one feels the wind below. There may be time for both.',
  },
  /** What there is to do in the Mars room. */
  steps: {
    draw: {
      text: 'Draw your rover',
      about: 'Four wheels or six, big or small. It has to live with your choice for years.',
      button: 'To the drawing board',
    },
    yard: {
      text: 'The hermit wants to talk',
      about: 'You may have the ground behind his house. A rover has to practise somewhere.',
      button: 'See his offer',
    },
    driver: {
      text: 'The red yard is ready',
      about: 'There is a twin of your rover in it, and nobody at the wheel yet.',
      button: 'Choose a driver',
    },
    drive: {
      text: 'Your rover stands on Mars',
      about: 'It has looked around once, and now it is looking at us.',
      button: 'To the Mars room',
    },
    order: {
      text: 'The rover waits for its order',
      about: 'One order a day. The picture comes the next morning.',
      button: 'To the rover',
    },
    letter: {
      text: 'A letter with a fish on it',
      about: 'From a child. There is a question in it, and no stamp.',
      button: 'Read it',
    },
    names: {
      text: 'People send you their names',
      about: 'They would like to fly along the next time. A name weighs nothing.',
      button: 'See the names',
    },
  },
  waits: {
    window: 'The rocket waits for the planets',
    /** Without a rocket that waits. */
    opens: 'Waiting for the way to Mars',
    planets: 'The planets are not there yet',
    voyage: (name: string) => `${name} is on the way`,
    yard: 'The red yard is being built',
    picture: 'The rover is driving',
  },
  days: {
    window: (day: string) => `The window opens on ${day}`,
    planets: (day: string) => `Begin to build on ${day}`,
    voyage: (day: string) => `Calls on ${day}`,
    yard: (day: string) => `Ready on ${day}`,
    picture: (day: string) => `Picture on ${day}`,
  },
  ideas: {
    'planet-flybys': 'The Earth can throw things, if you fall past it at the right place.',
    'deep-space-link': 'From Mars a whisper arrives. You need a very good ear.',
    'heat-shield': 'Mars has just enough air to burn up in.',
    'folding-rover-bay': 'A rover that fits into its box, and gets out again.',
    'rover-laboratory': 'A large rover should know what it is looking at.',
    'weather-radar': 'It sees through clouds. Later it will look into stones.',
  } as Readonly<Record<string, string>>,
  jobs: {
    'mars-orbiter': {
      name: 'Eyes over Mars',
      client: 'The map makers',
      text: 'A camera that circles Mars for years. They have maps with white places on them.',
    },
    'mars-lander': {
      name: 'Wind and weather on Mars',
      client: 'The weather office',
      text: 'A small station on airbags. They want to say tomorrow’s weather on two planets.',
    },
    asteroid: {
      name: 'Dust from an asteroid',
      client: 'The museum of old things',
      text: 'Touch it for five seconds and bring home a spoon of dust. It is older than the Earth.',
    },
    'mars-small-rover': {
      name: 'A small rover for Mars',
      client: 'Eleven universities',
      text: 'It bounces down, unfolds and drives. They all agree on it, which has never happened.',
    },
    'mars-rover': {
      name: 'A large rover for Mars',
      client: 'Eleven universities',
      text: 'Nearly a ton on six wheels, let down on ropes. Nobody could look away.',
    },
  } as Readonly<Record<string, { name: string; client: string; text: string }>>,
  /** On the drawing board of the rocket: what it is for, and what stands under the nose. */
  about: {
    'mars-orbiter': 'A camera that goes to Mars',
    'mars-lander': 'A weather station in airbags',
    asteroid: 'A craft for five seconds of dust',
    'mars-small-rover': 'Your small rover, in airbags',
    'mars-rover': 'Your large rover, with its crane',
  } as Readonly<Record<string, string>>,
  cargo: {
    'mars-orbiter': 'Orbiter',
    'mars-lander': 'Weather station',
    asteroid: 'Asteroid craft',
    'mars-small-rover': 'Small rover',
    'mars-rover': 'Large rover',
  } as Readonly<Record<string, string>>,
  /** On the card of an agency that has done all of it. */
  done: {
    way: 'Your craft are out there. The planets do the rest.',
    over: 'The water on Mars is long gone. Somewhere else it may still be there.',
  },
  notices: {
    window: (until: string) => ({
      title: 'The way to Mars is open',
      text: `Until ${until} something can leave. After the best day it costs more fuel every day.`,
    }),
    call: (name: string) => ({ title: `${name} is calling`, text: 'It wants to know what to do.' }),
    there: (name: string) => ({ title: `${name} has arrived`, text: 'Now it needs you.' }),
    yard: {
      title: 'The red yard is ready',
      text: 'The hermit has already moved his chair to the fence.',
    },
    letter: { title: 'A letter with a fish on it', text: 'From a child who has a question.' },
    names: {
      title: 'The postman has a new bag',
      text: 'There are only names in it. They all want to fly along the next time.',
    },
    picture: { title: 'A picture from Mars', text: '' },
    dust: (grams: string) => ({
      title: 'The box with the dust is home',
      text: `${grams} g, older than the Earth. It came down in the desert, right beside a very calm camel.`,
    }),
    stored: (name: string) => ({
      title: 'The window has closed',
      text: `${name} is asleep in the shed now. The hall is free, and it flies the next time.`,
    }),
    fetched: (name: string) => ({
      title: `${name} is back in the hall`,
      text: 'The planets are right again. It only has to go to the pad.',
    }),
  },
  refusals: {
    'mars-window-closed': 'The planets are not in the right place yet. The rocket can wait.',
    'mars-too-early':
      'It would stand in the hall for far too long. Build it closer to the next window.',
    'rover-gone': 'This rover is not on the drawing board any more.',
    'rover-name': 'It needs a name first.',
    'rover-no-tool': 'It needs at least one tool.',
    'rover-too-many': 'There is no room for so many tools.',
    'rover-twice': 'It has that tool already.',
    'yard-too-early': 'The hermit wants to see something of yours fly to Mars first.',
    'yard-there': 'The yard is yours already.',
    'yard-not-ready': 'The yard is not ready yet.',
    'no-rover-there': 'There is no rover of yours on Mars yet.',
    'rover-on-its-way': 'It is still driving. The picture comes first.',
    'name-missing': 'Write a name first.',
  } as Readonly<Record<string, string>>,
} as const;
