/** Everything that leads through chapter 3, but for the astronauts themselves. */
export const chapterThreeText = {
  /** On the page after the end of chapter 2, and on Toni's card for whoever played on. */
  offer: {
    text: 'Your station has a window. Somebody should look out of it.',
    begin: 'Begin chapter 3',
    later: 'Not yet',
    title: 'The postman wants a word',
    about: 'He says it does not fit into the letter box any more.',
    ready: 'Ready when you are',
  },
  opening: {
    label: 'How chapter 3 begins',
    next: 'Go on',
    skip: 'Skip',
    talk: ['I only wrote one small advertisement.', 'It said: people wanted, must like windows.'],
    openTalk: ['4000 letters.', 'I have read them all. Nine I read twice.'],
    /** What can be read on the envelopes and the pages on top. */
    letters: {
      stamp: 'By return, please',
      to: ['To the people', 'with the rocket'],
      lines: [
        ['I can hold my breath', 'for four minutes.'],
        ['My mother says yes.', 'I am fifty-one.'],
        ['Is there a window seat?'],
        ['I am not afraid of', 'anything but geese.'],
        ['Please take my brother.'],
      ],
      advert: ['People wanted', 'for a rocket.', 'Must like windows.'],
    },
    line: 'You choose three of them. They will trust you with everything they have.',
    begin: 'Read the first nine',
  },
  /** What the guide says. */
  steps: {
    letters: {
      text: 'Nine letters are on the table',
      about: 'Behind each of them somebody is looking at the telephone.',
      button: 'Read the letters',
    },
    centre: {
      text: 'They need somewhere to practise',
      about: 'A centrifuge, a pool, and a simulator that lies to them.',
      button: 'See the training centre',
    },
    train: {
      text: 'The training centre is open',
      about: 'Your three are still on the sofa. Decide who trains what.',
      button: 'Plan the week',
    },
    test: {
      text: 'Time for a first test',
      about: 'Nothing in the simulator is real, apart from the sweat.',
      button: 'To the simulator',
    },
    cause: {
      text: 'Find out what happened',
      about: 'Nobody flies until we know why.',
      button: 'Go on',
    },
    place: {
      text: 'Your rockets need a place to land',
      about: 'They have legs now. The sheep would rather not be the landing field.',
      button: 'See the landing places',
    },
  },
  rocket: {
    comeback: {
      text: 'This time, bring half of it back',
      about: 'The station wants food. On the way, let the first stage try to land on its legs.',
    },
    moon: {
      text: 'The Moon is waiting',
      about:
        'The robot is packed. One flight, one landing, and nobody has done it in a field before.',
    },
    crew: {
      text: 'Before anybody sits in it',
      about: 'The next flight makes the capsule safe enough for a person.',
    },
  },
  /** Everything of the chapter has been done. */
  done: 'There is a robot on the Moon, and it is yours. It would like some company.',
  /** Its name on the land. */
  centre: 'Training centre',
  savings: { text: 'A place to practise', about: 'Your crew trains on the stairs for now.' },
  centreKeep: (keep: string) => `Training centre, and ${keep} to live on`,
  ideas: {
    'landing-legs': 'You throw away most of every rocket. With legs it could walk home.',
    'landing-engine': 'The Moon has no air for a parachute. Somebody has to brake.',
    'landing-radar': 'The last metres are the ones that count, so measure them.',
    'better-antenna': 'The Moon is far. It starts with a better antenna.',
    'folding-solar-panels': 'More power for more radio.',
    'relay-satellites': 'First learn to talk around corners, then to the Moon.',
    'large-dish': 'The Moon answers very quietly. You need a bigger ear.',
  } as Readonly<Record<string, string>>,
  jobs: {
    groceries: {
      name: 'Groceries for up there',
      client: 'Everybody who gets hungry',
      text: 'Noodles, socks and 40 litres of soup for the station. 1.2 tons, please do not shake.',
    },
    'moon-robot': {
      name: 'A robot on the Moon',
      client: 'The university, on tiptoe',
      text: 'A lander with a small rover inside. The better the place where it stands, the more they pay.',
    },
  } as Readonly<Record<string, { name: string; client: string; text: string }>>,
  goals: {
    crew: 'Your first astronauts',
    'first-human': 'First human in space',
    'rocket-lands': 'A rocket that lands',
    'moon-robot': 'A robot on the Moon',
    'moon-landing': 'People on the Moon',
  },
  waits: {
    centre: 'The training centre is being built',
    place: 'The landing place is being built',
    ready: (day: string) => `Ready on ${day}`,
  },
  /** Places where a first stage can stand. */
  places: {
    heading: 'Where rockets come home',
    field: {
      name: 'Landing field',
      text: 'A round plate beside the pad. The ground stays still, but the way back costs propellant.',
    },
    ship: {
      name: 'Landing ship',
      text: 'It waits out at sea, where a stage comes down anyway. More payload, more waves.',
    },
    buy: 'Build it',
    ready: 'Ready',
    until: (days: number) => (days === 1 ? 'Ready tomorrow' : `Ready in ${String(days)} days`),
    news: {
      field: ['The landing field is ready', 'It is round, flat, and nobody has hit it yet.'],
      ship: ['The landing ship is ready', 'The captain has asked for a helmet.'],
    },
  },
  /** In the workshop. */
  back: {
    name: 'First stage comes back',
    needs: 'It needs a place to land first.',
    toPlaces: 'See the places',
    cannot: 'Not with this rocket and this payload.',
    kept: (tons: string) => `Keeps ${tons} of propellant for the way home`,
    left: (most: string) => `Carries up to ${most}`,
    less: (most: string, thrown: string) => `Carries ${most} instead of ${thrown}`,
    thinks: 'Working it out',
    to: {
      field: 'Lands on our coast, or on the ship',
      only: 'Lands on our coast',
      ship: 'Lands on the ship',
    },
    stage: 'First stage',
    fresh: 'New',
    use: { new: 'Build a new one', check: 'Take the black one', overhaul: 'Take it apart first' },
    saves: (money: string) => `${money} less`,
  },
  moon: {
    wall: 'First photo from the Moon',
    farName: 'From home',
    far: '384 400 km',
    farAbout: 'Your voice needs 1.3 s to get there',
    day: (day: string) => `Sent on ${day}`,
  },
  refusals: {
    'place-there': 'You have that one already.',
    'no-such-stage': 'No used stage fits this rocket.',
    'rocket-cannot-come-back': 'This rocket cannot bring its first stage back.',
  } as Readonly<Record<string, string>>,
} as const;
