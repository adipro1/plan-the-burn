/** Everything that is said and printed about a flight: trouble, headlines, causes, results. */

/** The name of an answer, its price, and what is heard when it works and when it does not. */
type Answer = readonly [name: string, price: string, good: string, bad: string];
interface TroubleText {
  readonly says: string;
  readonly choices: Readonly<Record<string, Answer>>;
  /** What is heard if nobody has decided. */
  readonly idle: readonly [good: string, bad: string];
}

const troubles: Readonly<Record<string, TroubleText>> = {
  'engine-pressure': {
    says: 'Engine five is losing pressure!',
    choices: {
      shut: [
        'Shut engine five down',
        'The other eight have to do it. If it is too late, it blows up.',
        'Eight engines are enough. It climbs.',
        'Too late.',
      ],
      push: [
        'Push on',
        'Costs nothing. If it goes wrong, it blows up.',
        'It coughs, but it holds.',
        'It does not hold.',
      ],
      throttle: [
        'Throttle all of them back',
        'Safer, but a rough ride. The satellite will be damaged.',
        'It climbs slowly and shakes like an old bus.',
        'Too late.',
      ],
    },
    idle: ['It coughs, but it holds. Lucky.', 'Nobody said anything. Now it is too late.'],
  },
  shaking: {
    says: 'The whole rocket is shaking. More than it should!',
    choices: {
      soften: [
        'Ease off for a moment',
        'Eats into the spare fuel. If a strut goes first, it breaks up.',
        'Smooth again. That was close.',
        'A strut has gone.',
      ],
      push: [
        'Push through',
        'It is over sooner, one way or the other.',
        'Through! It is calm on the other side.',
        'A strut has gone.',
      ],
      crawl: [
        'Creep through it',
        'Safest for the rocket. The satellite gets shaken to bits, a few of them.',
        'The rocket is fine. Something in the satellite is not.',
        'A strut has gone.',
      ],
    },
    idle: ['It stops by itself. Breathe.', 'It did not stop by itself.'],
  },
  'stuck-shell': {
    says: 'One half of the shell does not let go!',
    choices: {
      fire: [
        'Fire the bolts again',
        'If only one of them works, the shell hits the satellite.',
        'Gone. Goodbye, shell.',
        'It let go on one side only. That was our satellite.',
      ],
      swing: [
        'Swing it off',
        'Turns the whole stage. If it is too hard, the shell comes back at us.',
        'It slides off like snow from a roof.',
        'It came back at us.',
      ],
    },
    idle: ['It has changed its mind and lets go.', 'It scraped along the whole satellite.'],
  },
  'rough-engine': {
    says: 'The upper engine is running rough. I do not like that sound.',
    choices: {
      restart: [
        'Stop it and start again',
        'Clears the fuel line. A hard start can burst it.',
        'It purrs.',
        'A hard start. It burst.',
      ],
      push: [
        'Let it run',
        'Three more minutes like this. If it gives up, it bursts.',
        'It grumbles all the way, but it gets there.',
        'It gave up.',
      ],
      gentle: [
        'Run it gently',
        'It will hold. But the satellite sits next to the heat for longer.',
        'It holds. The satellite got warmer than it likes.',
        'It gave up.',
      ],
    },
    idle: ['It has calmed down. I have not.', 'It gave up.'],
  },
  gauge: {
    says: 'Engine seven reads 4000 degrees. Or its gauge is drunk.',
    choices: {
      trust: [
        'Trust the other gauges',
        'All the others look fine. If they lie, we have a problem.',
        'It was the gauge. Eight others agree.',
        'It was not the gauge.',
      ],
      shut: [
        'Shut engine seven down',
        'Rougher on the satellite, and maybe for nothing.',
        'Down it goes. It was the gauge, by the way.',
        'It was the gauge. And the jolt has hurt the satellite.',
      ],
    },
    idle: ['Back to normal. It was the gauge.', ''],
  },
  blackout: {
    says: 'We have lost the picture. Nothing. Not a number.',
    choices: {
      wait: [
        'Sit tight',
        'It may only be the hot gas behind the rocket. Or not.',
        'There it is again. It was only the hot gas.',
        '',
      ],
      switch: [
        'Switch to the spare antenna',
        'Takes power from the satellite in the middle of the climb.',
        'The spare one works. So did the first one, it turns out.',
        'We are back, but the satellite did not like the jolt.',
      ],
    },
    idle: ['There it is again. It was only the hot gas.', ''],
  },
  slosh: {
    says: 'The fuel is sloshing. We swing like a soup bowl.',
    choices: {
      let: [
        'Let it swing',
        'Mostly it dies down by itself. Mostly.',
        'It has died down. Good nerves.',
        '',
      ],
      steer: [
        'Steer against it',
        'Quicker. If the rhythm is wrong, it rattles the satellite.',
        'Caught it. Nicely done.',
        'Wrong rhythm. That rattled the satellite.',
      ],
    },
    idle: ['It has died down by itself.', ''],
  },
  'late-call': {
    says: 'It should have called by now.',
    choices: {
      wait: [
        'Give it a moment',
        'It may only be looking for us. Or it is dead already.',
        'There it is! It was only looking the wrong way.',
        '',
      ],
      restart: [
        'Restart it',
        'Wakes up whatever sleeps. It can also forget half of what it knows.',
        'It is awake, and a little grumpy.',
        'It is awake, but it has forgotten a few things.',
      ],
    },
    idle: ['There it is! It was only looking the wrong way.', ''],
  },
  'no-answer': {
    says: 'It does not answer. I call and call.',
    choices: {
      restart: [
        'The risky restart',
        'Everything off, everything on. It may never come back on.',
        'It is back! It is really back!',
        'It went off. It did not come on.',
      ],
      orbit: [
        'Try again next time round',
        'Its battery has to last. At best, half of it will work.',
        'A whisper. Half of it is alive.',
        'It comes round. It says nothing.',
      ],
    },
    idle: ['It has called! Do not ask me why.', 'Still nothing.'],
  },
  'hot-radio': {
    says: 'The radio is getting hot. Very hot.',
    choices: {
      shade: [
        'Turn it into its own shadow',
        'It cannot talk to us while it turns. If it is too slow, the radio melts.',
        'It is cooling down. Somebody buy this satellite a hat.',
        'It has gone quiet in the middle of a word.',
      ],
      whisper: [
        'Let it whisper',
        'Less power, less heat. We only get a part of the data.',
        'It whispers. That will have to do.',
        'It has gone quiet in the middle of a word.',
      ],
    },
    idle: ['It has cooled down by itself. Phew.', 'It has gone quiet in the middle of a word.'],
  },
  'stuck-wing': {
    says: 'One wing is stuck. It only gets half its power.',
    choices: {
      sun: [
        'Warm the hinge in the Sun',
        'Harmless. If it stays stuck, half the power has to do.',
        'It moves! It is open!',
        'Warm, but stuck. It will have to live with one wing.',
      ],
      spin: [
        'Spin it loose',
        'The risky fix. If it spins too hard, it never stops.',
        'Off it swings! Both wings are out!',
        'The wing is out. But now nothing stops the spin.',
      ],
      leave: [
        'Fly with one wing',
        'Certain, and only half as good.',
        'One wing it is.',
        'One wing it is.',
      ],
    },
    idle: ['It has opened by itself!', 'It stays stuck. One wing will have to do.'],
  },
  spinning: {
    says: 'It is turning. It does not know which way is up.',
    choices: {
      magnets: [
        'Brake with the magnets',
        'Slow and safe. It may never stop completely.',
        'Slower. Slower. It stands still!',
        'Slower, but it still turns. We hear it half the time.',
      ],
      kick: [
        'One kick the other way',
        'The risky fix. With the wrong kick it spins twice as fast.',
        'It stands still. What a kick!',
        'Wrong way. It spins twice as fast.',
      ],
    },
    idle: ['It has found its feet by itself.', 'It keeps turning. We hear it half the time.'],
  },
  blurry: {
    says: 'The first photo is a grey smear.',
    choices: {
      bake: [
        'Bake the lens in the Sun',
        'Harmless. Drives out fog, if it is fog.',
        'Clear as glass. I can see the harbour!',
        'It is a warm smear now.',
      ],
      refocus: [
        'Turn the focus blindly',
        'Harmless. Works if the lens has moved, and if we are lucky.',
        'Sharp! Do not touch anything!',
        'It is a different smear now.',
      ],
      art: [
        'Sell it as art',
        'Certain. The client pays half.',
        'Somebody has already asked for a print.',
        'Somebody has already asked for a print.',
      ],
    },
    idle: ['It has cleared up by itself.', 'It stays a smear.'],
  },
  cold: {
    says: 'The battery is freezing. Each night it gets weaker.',
    choices: {
      sun: [
        'Turn its back to the Sun',
        'Harmless. Warms it, if it is not too late.',
        'It is thawing. So am I.',
        'Too late. It will sleep through the nights.',
      ],
      heater: [
        'Heat it with its own power',
        'Costs power now to have some later. Maybe.',
        'It works. It is cosy in there.',
        'The heater ate more than it gave. It will sleep at night.',
      ],
    },
    idle: ['It has made it through the night.', 'It will sleep through the nights.'],
  },
  rattle: {
    says: 'Something in there is loose. It hears itself rattle.',
    choices: {
      shake: [
        'Give it a good shake',
        'Harmless. It may fall back into place.',
        'Click. It is back in place!',
        'It rattles in a different key now.',
      ],
      leave: [
        'Leave it alone',
        'Certain, and only half as good.',
        'It rattles, but it works.',
        'It rattles, but it works.',
      ],
    },
    idle: ['It has stopped by itself.', 'It rattles, but it works.'],
  },
  'cold-engine': {
    says: 'Its own engine does not start!',
    choices: {
      warm: [
        'Warm it up and try again',
        'Uses the last of the battery. If it fails, it stays dark.',
        'It burns! Up it goes!',
        'The battery is empty. The engine is not even warm.',
      ],
      drift: [
        'Work from where it is',
        'The wrong orbit. The client pays for half, if it works there at all.',
        'Too low, but it works.',
        'Too low. It hears nothing down there, and we do not hear it.',
      ],
    },
    idle: ['It has started by itself!', 'It drifts, and nobody hears it.'],
  },
};

export const troubleText = (key: string): TroubleText | undefined => troubles[key];

/** What the crew says after an answer. */
export function verdictText(trouble: string, answer: string, good: boolean): string {
  const text = troubles[trouble];
  const pair = text?.choices[answer];
  return (pair ? pair[good ? 2 : 3] : text?.idle[good ? 0 : 1]) ?? '';
}

/** How people call the satellite of a job. Small jobs are named after what they do. */
const satellites: Readonly<Record<string, string>> = {
  'university-radio': 'radio satellite',
  'weather-camera': 'weather satellite',
  'ship-tracking': 'ship finder',
  'space-junk': 'junk catcher',
  'earth-photos': 'Earth satellite',
  'rescue-job': 'rush job',
  message: 'radio satellite',
  experiment: 'flying experiment',
  load: 'very heavy box',
  photo: 'photo satellite',
  signal: 'listening satellite',
  ring: 'flying ring',
  pizza: 'space pizza',
  piano: 'grand piano',
  goldfish: 'goldfish memorial',
  disco: 'disco ball',
  cheese: 'space cheese',
  gnome: 'travelling gnome',
  statue: 'marble head',
};
export function satelliteName(mission: string): string {
  const [, job = ''] = mission.split('-');
  return satellites[mission] ?? satellites[job] ?? 'satellite';
}

export type NewsKind = 'first' | 'lost' | 'quiet' | 'saved' | 'cargo';
type News = readonly [headline: string, line: string];
/** `NAME` is the agency, `THING` the satellite. */
const news: Readonly<Record<NewsKind, readonly News[]>> = {
  first: [
    [
      'Field reaches space',
      'NAME, until last week a meadow with ambitions, now has a satellite. The cows were not asked.',
    ],
  ],
  lost: [
    ['Fireworks early this year', 'NAME calls it a launch. The harbour gives it nine out of ten.'],
    [
      'It went up. All of it',
      'NAME lost its THING over the bay. Nobody was near. Everybody saw it.',
    ],
    [
      'Rocket comes back in pieces',
      '“Technically it all came down again,” says NAME. Fishermen are asked to look up.',
    ],
    [
      'Sky briefly renovated',
      'The THING of NAME did not reach its orbit. It did reach the front page.',
    ],
    ['Loud, bright, short', 'NAME promises that the next one will be quieter and last longer.'],
  ],
  quiet: [
    ['It is up there. It is not talking', 'The THING of NAME flies perfectly and says nothing.'],
    [
      'Satellite ghosts its owner',
      'NAME has called it all night. Friends advise giving it some space.',
    ],
    [
      'Most expensive silence in town',
      'A new object circles the Earth. It belongs to NAME and does nothing at all.',
    ],
    ['Hello? Hello?', 'NAME waits for a sign from its THING. The phone line stays open.'],
  ],
  saved: [
    ['Saved by eight seconds', 'NAME keeps its nerve, and its THING.'],
    [
      'Nothing happened, but only just',
      'In mission control somebody has chewed through a pencil. The THING of NAME works.',
    ],
    ['Phew', 'NAME describes the flight as “fine”. Its hands were still shaking.'],
    [
      'Disaster cancelled',
      'The THING of NAME was in trouble and then it was not. The harbour wants its money back.',
    ],
  ],
  cargo: [
    [
      'Box flies into space',
      'It weighs more than a piano, and NAME will not say what is in it. It is not a piano.',
    ],
    [
      'Science leaves the building',
      'An experiment now circles the Earth. NAME only did the driving.',
    ],
    [
      'Heaviest parcel in history delivered',
      'NAME has put a box in orbit. Nobody was at home, so it left a note.',
    ],
  ],
};

/** A crazy contract always makes the front page: once for the triumph, once for the disaster. */
const betNews: Readonly<Record<string, readonly [won: News, lost: News]>> = {
  ring: [
    ['She said yes', 'She had to use a telescope. NAME was not invited to the wedding.'],
    ['He should have used a waiter', 'The ring is gone. NAME is sure that she likes earrings too.'],
  ],
  pizza: [
    [
      'Pizza delivered in 90 minutes, again and again',
      'NAME has put a pizza in orbit. Tipping is difficult.',
    ],
    ['Pizza will be late', 'NAME lost it on the way up. The customer gets his money back, hot.'],
  ],
  piano: [
    ['Grand piano reaches top of the charts', 'And goes on climbing. NAME did not dent it once.'],
    [
      'Last chord heard for miles',
      'The piano fell for four minutes. Critics call it his best work.',
    ],
  ],
  goldfish: [
    ['Bubbles among the stars', 'A nation weeps. NAME has carried him with great care.'],
    ['Bubbles buried at sea after all', 'It is what a fish would have wanted, says NAME.'],
  ],
  disco: [
    [
      'Harbour dances until sunrise',
      'A disco ball crosses the sky every night. NAME takes requests.',
    ],
    ['Four thousand mirrors, one accident', 'NAME reckons with 28 000 years of bad luck.'],
  ],
  cheese: [
    ['The moon may be, this one is', 'Real cheese now circles the Earth. NAME has kept the rind.'],
    ['Fondue over the bay', 'NAME apologises. The gulls do not.'],
  ],
  gnome: [
    [
      'Gnome sees everything',
      'He sent a picture and no greeting. NAME says he is always like that.',
    ],
    ['Garden in mourning', 'The gnome of the gnome society is in many places now, says NAME.'],
  ],
  statue: [
    [
      'Billionaire finally above everybody',
      'His head weighs more than his satellite, NAME confirms.',
    ],
    ['Billionaire loses his head', 'NAME expects a letter. It has already bought a lawyer.'],
  ],
};

/** The front page for a flight. `turn` picks one, so that they come one after another. */
export function newsText(kind: NewsKind, turn: number, name: string, mission: string): News {
  const list = news[kind];
  const bet = mission.startsWith('bet-') ? betNews[mission.slice(4)] : undefined;
  const own = bet?.[kind === 'lost' || kind === 'quiet' ? 1 : 0];
  const [head = '', line = ''] = own ?? list[turn % list.length] ?? [];
  const fill = (text: string) =>
    text.replaceAll('NAME', name).replaceAll('THING', satelliteName(mission));
  return [fill(head), fill(line)];
}

export const flightText = {
  asks: {
    timer: 'Time left to decide',
    says: (name: string, share: string) => `${name} says ${share}`,
    sure: 'Certain',
  },
  replay: 'Replay',
  skipReplay: 'Enough',
  noSignal: 'No signal',
  /** What is said when the rocket is gone. */
  gone: {
    fireball: 'We have lost it.',
    breakup: 'It has broken up.',
    burst: 'The engine has burst. There is no sound up here.',
  },
  sound: 'And there is the sound.',
  tumble: 'It tumbles. It will never find us.',
  launch: {
    text: (mission: string) => `Your ${satelliteName(mission)} is on the rocket.`,
  },
  paper: {
    name: 'The Harbour Post',
    motto: 'All the news, and the tides',
    price: 'Free today',
    photo: 'Photo: our reader on the beach',
    none: 'Our photographer overslept.',
    close: 'Read enough',
    /** Small stories beside the big one. */
    others: [
      ['Gull steals sandwich', 'It was the mayor’s. The mayor is taking it well.'],
      ['Harbour cat turns twelve', 'There will be fish. There is always fish.'],
      ['Tide to come in again', 'And, experts say, to go out after that.'],
      ['Lost: one umbrella', 'Blue, last seen travelling east at some speed.'],
      ['Choir seeks tenor', 'Must be able to sing louder than a rocket.'],
      ['Ferry on time', 'Passengers were not prepared for this. Many missed it.'],
    ] as readonly (readonly [string, string])[],
  },
  result: {
    titles: {
      success: (mission: string) => `Your ${satelliteName(mission)} works`,
      first: 'Your first satellite is calling',
      partial: (mission: string) => `Your ${satelliteName(mission)} half works`,
      lost: (mission: string) => `Your ${satelliteName(mission)} is lost`,
    },
    orbit: (km: string, speed: string, round: string) =>
      `It flies ${km} up at ${speed} and goes round the Earth once every ${round}.`,
    saved: 'That was close. You made the right call.',
    pay: 'Paid for this flight',
    none: 'No pay this time. What you got when you signed stays yours.',
    insurance: 'The insurance pays',
    own: (amount: string) => `It stays yours and earns ${amount} a month.`,
    stands: 'It cannot be repaired up there. The client pays a part.',
    learned: {
      right: 'You found out why. That fault gets much rarer, and clients forgive you sooner.',
      wrong: 'Now you know why. That fault gets rarer.',
      skipped: 'Your crew has learned from it. New clients will pay a little less for a while.',
    },
    again: 'The job is still yours. You can try again.',
    home: 'Back to your land',
    goOn: 'Go on',
    /** What helps the next time, with a button that goes there. */
    cures: {
      shaking: 'Shake the next one first',
      build: 'Build a test centre',
      enlarge: 'Enlarge the test centre',
      vacuum: 'Heat and freeze the next one',
      firing: 'Fire the next engine first',
      crew: 'Find people for mission control',
    },
  },
  hunt: {
    title: 'What broke it?',
    text: 'One of these three. The clues are on the table.',
    skip: 'Let the crew find out',
    goOn: 'So that was it',
    strip: 'Last data from the flight',
    shook: 'Shaking',
    clock: { from: 'Lift-off', end: 'Silence', loud: 'Loss' },
    photo: 'Last picture',
    right: 'You got it.',
    wrong: 'Good guess, but no.',
    note: 'Logbook',
    parts: {
      battery: 'Battery',
      cargo: 'The cargo',
      radio: 'Radio',
      computer: 'Computer',
      panels: 'Solar panels',
      steering: 'Steering',
      tank: 'Tank',
      valve: 'Fuel valve',
      nozzle: 'Engine nozzle',
      pipe: 'Fuel pipe',
      fins: 'Fins',
      strut: 'Strut',
      bolt: 'Shell bolt',
      injector: 'Injector',
    } as Readonly<Record<string, string>>,
    /**
     * `reading` names the second line of the data. `witness` says what somebody saw, `note` is a
     * line of the logbook that rules one suspect out, and `truth` is told at the end.
     */
    cases: {
      'loose-cable': {
        reading: 'Voltage in the satellite',
        witness:
          'Everything went off at once. Radio, computer, lamps. As if somebody pulled a plug.',
        note: 'Computer and radio had been checked twice. They were fine, and hungry.',
        truth: 'The shaking worked the battery cable loose. Without power nothing else can work.',
      },
      'loose-plug': {
        reading: 'Strength of the radio',
        witness: 'The lamp on its side still blinks, says the telescope. So somebody is at home.',
        note: 'Power is fine. The wings are open. It simply does not say a word.',
        truth:
          'The shaking pulled the plug out of the radio. The rest works. It just cannot tell us.',
      },
      'hot-radio': {
        reading: 'Temperature of the radio',
        witness: 'It talked, and talked, and got slower. Then it stopped in the middle of a word.',
        note: 'Nothing moved during the ride up. The trouble began in full sunlight.',
        truth:
          'The radio cooked itself. Without air nothing blows the heat away, so it has to be led away.',
      },
      'computer-crash': {
        reading: 'Temperature inside',
        witness: 'It answered every question with the number seven. Then it stopped counting.',
        note: 'The radio was loud and clear to the end. What it said made no sense.',
        truth: 'The computer got too hot and crashed. The radio only repeated what it was told.',
      },
      'stuck-panel': {
        reading: 'Charge of the battery',
        witness: 'It looked like a bird with one wing, says the telescope.',
        note: 'Computer awake to the end. The battery was full at lift-off, and empty a day later.',
        truth: 'One solar panel never opened. The battery had to give more than came in.',
      },
      'lost-direction': {
        reading: 'Strength of the radio',
        witness: 'It gets loud, then quiet, then loud again. Like somebody on a merry-go-round.',
        note: 'Wings open, power fine. The signal comes and goes every few seconds.',
        truth: 'It did not know which way was up, so its antenna swept past us like a lighthouse.',
      },
      'broken-cargo': {
        reading: 'Noise in the cargo box',
        witness: 'The satellite is fine! It is just that something inside it goes clink.',
        note: 'Power fine, wings open. The client phoned to ask how it sounds. We did not say.',
        truth: 'The cargo broke while the rocket shook. It was never made for a ride like that.',
      },
      'spoiled-cargo': {
        reading: 'Temperature in the cargo box',
        witness: 'All the lamps are green. The smell would tell another story.',
        note: 'Radio and battery passed every check. It is minus sixty in the shade up there.',
        truth: 'The cargo froze in the shadow of the Earth. Everything around it works perfectly.',
      },
      'frozen-valve': {
        reading: 'Temperature at the engine',
        witness: 'We told it to burn. It said yes. Then nothing came out.',
        note: 'The tank was full, and it still is. The nozzle looks as good as new.',
        truth: 'The fuel valve froze shut. The fuel was there, it just could not get out.',
      },
      'cracked-nozzle': {
        reading: 'Push of the engine',
        witness: 'It burned! For two seconds. And it burned to the side.',
        note: 'Fuel came through the valve just as it should. The tank held.',
        truth: 'The nozzle cracked in the heat of the first burn. The flame went out sideways.',
      },
      'leaking-tank': {
        reading: 'Fuel in the tank',
        witness: 'It wears a little cloud, says the telescope. It should not wear a cloud.',
        note: 'The engine was never told to burn. Valve and nozzle had nothing to do.',
        truth:
          'The tank got a crack during the ride. The fuel was gone before the engine needed it.',
      },
      'cracked-pipe': {
        reading: 'Pressure in engine five',
        witness: 'I saw a thin white line on its side. Then I saw a lot of orange.',
        note: 'It flew dead straight until the end. The computer did all it was told.',
        truth:
          'A fuel pipe had a crack. The pump sucked in air, and fuel met fire in the wrong place.',
      },
      'loose-strut': {
        reading: 'Sideways push on the hull',
        witness: 'It wobbled, like a table with one short leg. And then the leg came off.',
        note: 'All nine engines had full pressure. The computer tried to steer against it.',
        truth: 'One strut inside was loose. Where the air pushes hardest, it gave way.',
      },
      'dead-bolt': {
        reading: 'Push on the shell',
        witness: 'One half flew off as it should. The other half stayed, and then it swung round.',
        note: 'The computer gave the order twice. The engine was already running and fine.',
        truth: 'One bolt of the shell did not fire. The half that hung on hit the satellite.',
      },
      'bad-injector': {
        reading: 'Pressure in the engine',
        witness: 'No sound, of course. It just flickered, and then there was a second Sun.',
        note: 'It happened far above the air, where fins do nothing. The shell was long gone.',
        truth:
          'The injector sprayed the fuel unevenly. The flame began to swing until the engine burst.',
      },
    } as Readonly<
      Record<string, { reading: string; witness: string; note: string; truth: string }>
    >,
  },
  chapter: {
    title: 'There it is. All of it.',
    text: (name: string) => `Taken by three satellites of ${name}. You began with an empty field.`,
    caption: 'The Earth, our first picture of it',
    days: (n: number) => [String(n), 'days'] as const,
    flights: (n: number) => [String(n), n === 1 ? 'launch' : 'launches'] as const,
    lost: (n: number) => [String(n), 'lost'] as const,
    jobs: (n: number) => [String(n), n === 1 ? 'job done' : 'jobs done'] as const,
    next: 'Chapter 2 is not built yet. Your agency goes on as long as you like.',
    button: 'Hang it on the wall',
  },
} as const;
