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
  /** After a loss. Nobody makes a joke here. */
  quiet: {
    text: 'It is quiet in the hall',
    about: (day: string) => `Nobody has to do anything now. People fly again from ${day} on.`,
    run: 'Let some days pass',
    cargo: {
      text: 'The station still needs food',
      about: 'Nobody sits in this one. If you like, its first stage can try to land.',
    },
    until: (day: string) => `People fly again from ${day} on. Rockets without people may go.`,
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
    more: {
      text: 'There is a free chair',
      about: 'The postman has kept the other letters. He knew.',
      button: 'Read the letters',
    },
    escape: {
      text: 'Pull it off the pad, once',
      about: (cost: string, pays: string) =>
        `The escape rocket gets people out if everything else goes wrong. Costs ${cost}, and the insurance pays ${pays} for the show.`,
      button: 'Try it',
    },
    /** A finished rocket on its pad that carries people. */
    people: {
      about: (price: string) =>
        `The bridge is out, the lift is up. The crew at the pad costs ${price}.`,
      button: 'Choose who flies',
    },
    dummy: (name: string, price: string) =>
      `${name} is ready. He always is. The crew at the pad costs ${price}.`,
    investors: {
      text: 'Somebody would pay for the big pad',
      about: (lend: string, back: string) =>
        `Three people from the city have seen your robot. They lend ${lend} today. When somebody walks on the Moon, they want ${back} back.`,
      button: 'Shake hands',
      no: 'We save ourselves',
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
    dummy: {
      text: 'Before anybody sits in it',
      about: 'You draw a capsule for people, and somebody goes first who does not mind anything.',
    },
    lander: {
      text: 'First the lander, then the people',
      about: 'One rocket cannot carry it all. The lander goes up alone and waits for its crew.',
    },
    moonwalk: {
      text: 'The lander is up there. It has a ladder',
      about: 'Three people, one more rocket, and the longest walk anybody here has ever planned.',
    },
    human: {
      text: 'It is time',
      about: 'The capsule has been up there and back. Now one of your three.',
    },
  },
  /** Why a flight with a capsule has to be flown once more. */
  onceMore: {
    rocket: 'The rocket gave up, and the capsule did its work. The next rocket is built better.',
    moon: 'They are home, and that was right. Another lander is up there. The Moon is still there, too.',
    capsule: 'The rocket was fine. The capsule was not, and now we know what it needs.',
  },
  /** Everything of the chapter has been done. */
  done: 'Somebody of yours has walked on the Moon. That red light beside it is Mars.',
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
    'dummy-first': {
      name: 'Norman goes first',
      client: 'The office for safe seats',
      text: 'A day in space for a doll with a ticket. Bring him back, and a person may follow.',
    },
    'first-human': {
      name: 'The first of us',
      client: 'Everybody with a television',
      text: 'One person, one day, sixteen sunrises. The whole island will be on the beach.',
    },
    'dummy-three': {
      name: 'Norman and two friends',
      client: 'The office for safe seats',
      text: 'The capsule with three seats has never been anywhere. The other two are sandbags with hats.',
    },
    'week-above': {
      name: 'A week above',
      client: 'Eleven universities',
      text: 'Three people, seven days, forty experiments and one toilet.',
    },
    'escape-test': {
      name: 'Off the pad in one second',
      client: 'The insurance',
      text: 'Fire the escape rocket with nobody in it. They pay, as long as they can watch.',
    },
    'moon-robot': {
      name: 'A robot on the Moon',
      client: 'The university, on tiptoe',
      text: 'A lander with a small rover inside. The better the place where it stands, the more they pay.',
    },
    'module-living': {
      name: 'A room to live in',
      client: 'Your own station',
      text: 'Three beds and a table. The rocket brings it, and it docks by itself.',
    },
    'module-power': {
      name: 'Two large wings',
      client: 'Your own station',
      text: 'Everything up there wants power. This makes a lot of it.',
    },
    'module-greenhouse': {
      name: 'A greenhouse',
      client: 'Your own station',
      text: 'Salad in space. It eats less money than it saves.',
    },
    'module-cupola': {
      name: 'Seven windows',
      client: 'Your own station',
      text: 'A dome to look down from. Nobody will want to come home.',
    },
    'module-dock': {
      name: 'A second port',
      client: 'Your own station',
      text: 'With a place for one more ship, and two more beds.',
    },
    'station-supplies': {
      name: 'Food and air',
      client: 'Your own station',
      text: 'Over a ton of both. Somebody has asked for mustard.',
    },
    'station-crew': {
      name: 'Two who stay',
      client: 'Your own station',
      text: 'They live and work up there until you call them home.',
    },
    'station-guest': {
      name: 'A guest for the station',
      client: 'Somebody very rich',
      text: 'Two of your people bring the guest up and stay for the week.',
    },
    'moon-lander-up': {
      name: 'A lander for two',
      client: 'Everybody who ever looked up',
      text: 'It waits in orbit until its people come. 14 tons, and it has a ladder.',
    },
    'moon-crew': {
      name: 'People on the Moon',
      client: 'Everybody who ever looked up',
      text: 'Three people, nine days. Two of them go all the way down.',
    },
  } as Readonly<Record<string, { name: string; client: string; text: string }>>,
  /** What Toni says about the station above. */
  station: {
    grow: 'Your station has one room. It could have more, and people in it.',
    people: 'There are beds in your station now, and nobody in them.',
    home: 'The Moon needs three, and some of them live up there.',
    go: 'To the station',
    up: {
      module: ['It is on its way to your station', 'The last metres are worth a look.'],
      supplies: ['The groceries have arrived', 'Somebody is looking for the mustard.'],
      crew: ['They have moved in', 'Both of them wanted the bed by the window.'],
      guest: ['Your guest is there', 'A week above has begun.'],
    },
  },
  /** The price in the list of jobs, and what is in the way. */
  escapeJob: { costs: (price: string) => `No rocket needed. Costs ${price}, the insurance pays` },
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
    'astronaut-seats': 'Every seat needs somebody who is well.',
    'rocket-pad-too-weak': 'The builders are still at work on the pad that can carry it.',
    'rocket-needs-bridge':
      'People need a bridge to their hatch. That is the second level of the pad.',
    'no-escape-rocket': 'There is no escape rocket on this capsule.',
    'guest-needs-escape': 'No guest flies without an escape rocket.',
    'pad-not-free': 'The pad has to be free for it.',
    'no-such-stage': 'No used stage fits this rocket.',
    'rocket-cannot-come-back': 'This rocket cannot bring its first stage back.',
  } as Readonly<Record<string, string>>,
} as const;
