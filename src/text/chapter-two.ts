import type { RocketEnd } from '../sim/rocketAscent.ts';

/** The words for a larger building: why it is needed, and what for. */
interface Works {
  readonly orbit: Readonly<Record<string, WorksText>>;
  readonly station: Readonly<Record<string, WorksText>>;
  readonly people: Readonly<Record<string, WorksText>>;
  readonly moon: Readonly<Record<string, WorksText>>;
  readonly button: string;
  readonly keep: (what: string, keep: string) => string;
}
interface WorksText {
  readonly text: string;
  readonly about: string;
  readonly saving: string;
}

/** Everything that leads through chapter 2: the opening, the steps and the jobs. */
export const chapterTwoText = {
  /** On the page after the end of chapter 1, and on Toni's card for whoever played on. */
  offer: {
    text: 'No more rented seats. Toni has found something in the attic.',
    begin: 'Begin chapter 2',
    later: 'Not yet',
    title: 'Come and look at this',
    about: 'A letter from the rocket company, and something from my aunt’s attic.',
    ready: 'Ready when you are',
  },
  opening: {
    label: 'How chapter 2 begins',
    next: 'Go on',
    skip: 'Skip',
    letter: {
      from: ['Shared Rockets', 'The only rocket for miles'],
      hello: 'Dear valued customer,',
      lines: (now: string, before: string) => [
        `a seat now costs ${now}.`,
        `Until today it was ${before}.`,
        'The next rocket is also late.',
        'We thank you for having no choice.',
      ],
      stamp: 'Delayed',
    },
    letterTalk: ['They are right, you know.', 'There is no other rocket. Not yet.'],
    drawing: {
      name: 'Wren',
      tank: 'tank',
      valve: 'valve',
      fire: 'fire',
      courage: ['courage', 'goes here'],
      mass: (kg: number) => `${String(kg)} kg`,
      wide: (cm: number) => `${String(cm)} cm`,
    },
    drawingTalk: [
      'This was in my aunt’s attic.',
      'It is an engine. A tank, a valve and courage. We have two of those.',
    ],
    line: 'First straight up. Then to the edge of space, 100 km above the sheep.',
    begin: 'Let’s build it',
  },
  pad: {
    text: 'The headland is free',
    about: 'Flat, windy, and only gulls for neighbours. Your launch pad belongs there.',
    button: (price: string) => `Build the pad for ${price}`,
    place: 'On the headland by the sea. It takes no plot.',
    /** Under the next job, as long as the money is not there. */
    job: 'Every job brings your launch pad closer.',
    saving: (keep: string) => `Launch pad, and ${keep} to live on`,
    amount: (have: string, needed: string) => `${have} of ${needed}`,
  },
  rocket: {
    first: {
      text: 'Build your first rocket',
      about: 'A small one. It only has to go up.',
      meanwhile: 'The builders are busy on the headland. You could be busy, too.',
    },
    again: { text: 'Build the next one' },
    job: {
      text: 'Somebody wants to go to space',
      about: (pay: string) =>
        `The weather service has 60 kg of instruments and ${pay}. It has to be above 100 km.`,
    },
    orbit: {
      text: 'Now all the way round',
      about:
        'The harbour radio has a beacon that sings. Get it fast enough, and it never comes down.',
    },
    home: {
      text: 'Up, and home again',
      about: 'A capsule with a test dummy inside. Up is the easy part.',
    },
    meet: {
      text: 'Somebody up there needs a hand',
      about: 'It flies at 28,000 km/h, and so will you. Say hello slowly.',
    },
    station: {
      text: 'Your station is waiting',
      about: 'Three tons and a round window. Your largest rocket, and the loudest.',
    },
    pieces: (done: number, all: number) => `${String(done)} of ${String(all)} pieces up there`,
    dock: {
      text: 'Somebody has to go after it',
      about: 'Your station is alone up there. Send a second craft, and let them shake hands.',
    },
    button: 'Open the workshop',
  },
  /** After the end of the chapter: the great jobs that nobody has finished yet. */
  great: {
    'the-eye': {
      text: 'Now open the eye',
      about: 'A telescope in three pieces, and nobody has ever looked through it.',
    },
    'far-watcher': {
      text: 'Ninety times as high',
      about: 'The islands want somebody to stand above them, 36,000 km up, and never leave.',
    },
    'polar-weather': {
      text: 'The poles have weather, too',
      about: 'Nobody up there sees it coming. A radar over both of them would.',
    },
    'lost-satellite': {
      text: 'One is still sinking',
      about: 'The telephone company has not given up on its satellite. Have you?',
    },
    sweeping: {
      text: 'It is untidy up there',
      about: 'You have a station now, and junk flies by. Somebody should sweep.',
    },
  } as Readonly<Record<string, { readonly text: string; readonly about: string }>>,
  /** Several clients call at once. */
  choose: {
    meet: {
      text: 'Two calls before lunch',
      about: 'One satellite wants to be saved. One dead rocket wants to be swept up. You choose.',
    },
    earn: {
      text: 'Big plans need money',
      about: 'Somebody out there would pay for your next flight. Pick the one you like.',
    },
    practise: {
      text: 'Your crew is not ready yet',
      about: 'Nobody flies who has never sat in the simulator. Decide who trains what.',
    },
    more: {
      text: 'People still call',
      about: 'You have a station, and they have a wish. Some of them pay very well.',
    },
    button: 'See who is calling',
    plan: 'Plan the week',
    /** In small print, while everybody waits. */
    beside: 'The hall is free, and people are calling',
  },
  /** A larger building that the next step needs, and the money for it. */
  works: {
    orbit: {
      hall: {
        text: 'Orbit needs a larger hall',
        about: 'A rocket with two stages does not fit through the old door.',
        saving: 'Larger hall',
      },
    },
    station: {
      hall: {
        text: 'Room for something huge',
        about: 'Its rocket weighs as much as two elephants, and that is without the fuel.',
        saving: 'The largest hall',
      },
      pad: {
        text: 'A pad that can take it',
        about: 'Two Gannets would melt the old one. The gulls have been told.',
        saving: 'Stronger launch pad',
      },
    },
    people: {
      hall: {
        text: 'Room for a rocket with seats',
        about: 'Whoever sits on top wants the largest rocket below. It does not fit in here.',
        saving: 'The largest hall',
      },
      pad: {
        text: 'Nobody climbs up a rocket',
        about: 'People need a lift, and a bridge to their hatch. Your pad has a ladder.',
        saving: 'Pad with lift and bridge',
      },
    },
    moon: {
      hall: {
        text: 'Room for the widest rocket of all',
        about: '4.4 metres across. Somebody could live in the first stage.',
        saving: 'The largest hall',
      },
      pad: {
        text: 'A pad for the Moon rocket',
        about: 'It weighs 412 tons when it is full. The old pad would become a hole.',
        saving: 'Launch pad for the Moon',
      },
    },
    button: 'See the building',
    keep: (what: string, keep: string) => `${what}, and ${keep} to live on`,
  } as Works,
  /** What an idea of the lab is good for on the way, for Toni's card. */
  ideas: {
    'light-frame': 'Every kilo that stays on the ground is a present. Start with a lighter frame.',
    'rocket-stages': 'Throw away what is empty, and the rest gets to orbit.',
    'small-thrusters': 'Small ones first. Large engines work the same way, only louder.',
    'rocket-engine': 'Wren is brave, but small. Orbit needs an engine with a pump.',
    'star-tracker': 'To find somebody up there, you first have to know where you are.',
    'precise-burns': 'A gentle push at the right second. That is how two craft meet.',
    'insulating-foil': 'Really large engines get really hot. It starts with a bit of foil.',
    radiators: 'Cooled engines are the last thing between you and a station.',
  } as Readonly<Record<string, string>>,
  /** For the lab, when it needs more people for the next idea. */
  scientists: (n: number, idea: string) => `${String(n)} people could begin with this: ${idea}.`,
  /** The page at the end of the chapter. */
  end: {
    notice: 'Chapter 2 is complete',
    title: 'Two lights, both green.',
    /** One latch holds and the other does not. */
    oneLight: 'One green light. It holds.',
    text: (name: string) =>
      `Up there flies a station of ${name}. You began with one small engine from an attic.`,
    caption: 'Your station, with the second craft at its door',
    orbits: (n: number) => [String(n), n === 1 ? 'rocket in orbit' : 'rockets in orbit'] as const,
    jobs: (n: number) => [String(n), n === 1 ? 'client flown' : 'clients flown'] as const,
    button: 'Sew it on the map',
  },
  /** When the last craft has docked. */
  done: 'Your station is a very fine house. There is only nobody in it.',
  /** On the page of the chapter, when its next step has to wait for the usual work. */
  meanwhile: (what: string) => `Meanwhile: ${what.charAt(0).toLowerCase()}${what.slice(1)}`,
  /** What the last flight has taught, in front of the next rocket. */
  lessons: {
    'no-liftoff': 'The last one was too heavy to leave. More engine, or less tank.',
    'tipped-over': 'The last one tipped over. Fins keep a rocket straight.',
    'broke-up': 'The last one was too fast in thick air. Less push down there.',
    'fell-back': 'The last one turned back too early. More engine and more tank get higher.',
    height: 'The last one was fine, but not high enough. More engine, more tank.',
    exploded: 'An engine gave up. We know why, so the next one is built better.',
    'wrong-orbit': 'The last one missed its orbit. More engine, or less on board.',
    orbit: 'The rocket was fine, and then it went wrong up there. Now we know how.',
  } satisfies Readonly<Record<RocketEnd, string>>,
  /** When a hidden fault has ended it, whatever it looked like from the beach. */
  fault: 'One hidden part gave up. We have found out which, so the next one is built better.',
  rollOut: {
    text: (name: string) => `${name} is finished`,
    about: 'It goes to the pad at walking pace. Everybody will want to walk along.',
    button: 'Bring it to the pad',
  },
  /** The stand beside the pad, for a rocket that is finished. */
  fire: {
    /** As long as nobody has used it. */
    first: 'This time we could ask the engine before we ask the sky.',
    button: 'Fire the engines first',
    harder: 'Fire them once more, harder',
    chance: 'Chance that it works',
    /** The same bar after the firing. */
    after: (chance: string) => `${chance} after a firing`,
    price: (price: string, days: number) => `${price}, ${String(days)} days`,
    more: (price: string, days: number) => `${price} and ${String(days)} days more`,
    risk: (more: string) => `If one blows up: ${more}.`,
    hardTerms: (costs: string, chance: string) => `${costs}, then ${chance}.`,
    hardRisk: (often: number, more: string) =>
      `Even good engines break in ${String(often)} of 100 tries: ${more}.`,
    done: (name: string) => `The engines of ${name} are off the stand`,
    /** What the last firing has shown, for the card of the finished rocket. */
    known: {
      clean: 'The engines ran on the stand, and nothing broke.',
      exploded: 'One engine blew up on the stand and not in the sky. The new one is in.',
      broke: 'We pushed a good engine too hard. The new one is in.',
      found: (what: string) => `The stand found ${what}. Mended.`,
    },
    faults: {
      'cracked-chamber': 'a cracked chamber',
      'worn-pump': 'a worn pump',
      'dirty-injector': 'a dirty injector',
      'thin-seam': 'a thin seam in the tank',
    } as Readonly<Record<string, string>>,
    fault: 'a fault',
  },
  launch: {
    text: (name: string) => `${name} is on the pad`,
    about: (price: string) => `Your rocket, your countdown. The crew at the pad costs ${price}.`,
    button: 'Launch',
  },
  /** For a rocket that nobody has named. */
  nameless: 'Your rocket',
  waits: {
    building: (name: string) => `Your crew is building ${name}`,
    firing: (name: string) => `The engines of ${name} are on the stand`,
    fired: (day: string) => `Done on ${day}`,
    rolling: (name: string) => `${name} is on its way to the pad`,
    built: (day: string) => `Ready on ${day}`,
    there: (day: string) => `On the pad on ${day}`,
  },
  jobs: {
    'weather-balloon': {
      name: 'Weather balloon with ambition',
      client: 'The weather service',
      text: 'Carry 60 kg of instruments above 100 km. Balloons give up long before that.',
    },
    'first-orbit': {
      name: 'A song from orbit',
      client: 'The harbour radio',
      text: 'A beacon of 60 kg that sings all the way around the Earth. The song is not decided yet.',
    },
    'there-and-back': {
      name: 'There and back',
      client: 'The university',
      text: 'A capsule goes up and comes home under a parachute. A test dummy sits inside and is not worried.',
    },
    'polar-weather': {
      name: 'Weather over the poles',
      client: 'The weather service',
      text: 'A radar that crosses both poles on every round. In the end it sees the weather everywhere.',
    },
    'lost-satellite': {
      name: 'The lost satellite',
      client: 'The telephone company',
      text: 'Their satellite is sinking and nobody can reach it. Take it by the hand and push it up again.',
    },
    sweeping: {
      name: 'Sweeping',
      client: 'The office for tidy skies',
      text: 'Catch one piece of space junk and bring it down before it hits somebody.',
    },
    'the-eye': {
      name: 'The eye',
      client: 'The observatory',
      text: 'A telescope that fits into no rocket. It goes up in three pieces, and you put them together.',
    },
    'far-watcher': {
      name: 'The far watcher',
      client: 'The islands',
      text: 'It wants to stand still above one spot, 36,000 km up. You throw it, and it climbs the rest alone.',
    },
    station: {
      name: 'Your own station',
      client: 'Everybody who helped',
      text: 'Three tons, one round window and a lot of paint. It is the largest thing that you have ever sent up.',
    },
    docking: {
      name: 'The last ten metres',
      client: 'Everybody who helped',
      text: 'A second craft goes after the station and docks with it, at walking pace.',
    },
  } as Readonly<Record<string, { name: string; client: string; text: string }>>,
  job: {
    heading: 'For your own rocket',
    build: 'Build a rocket',
    making: 'A rocket is in the making',
    firing: 'Its engines are on the stand',
    done: (n: number) => (n === 1 ? 'Done once' : `Done ${String(n)} times`),
  },
  /** On the wall. */
  patches: {
    'edge-of-space': 'The edge of space',
    'above-stations': 'Higher than the station',
  } as Readonly<Record<string, string>>,
  /** On the card after the flight. */
  fresh: {
    wall: (n: number) => (n === 1 ? 'A new patch for the wall' : 'New patches for the wall'),
    brings: (money: string) => `Admirers send ${money}`,
  },
  photo: {
    station: 'Our station, with the light on',
    first: 'First in space',
    highest: 'Highest so far',
  },
  highest: 'Highest own rocket',
  /** In the lab, once everything is known that the game has a use for. */
  lab: 'You know all there is to know, until somebody wants to go up there in person.',
  /** Everything for the next goal has been found out. */
  /** The same once the station has been docked with. */
  labOver: 'It flies up there now, with the light on. The lab has done its part.',
  labDone: 'The lab has done its part. Now it needs a rocket.',
  /** An idea that can be seen in the lab, but not begun yet. */
  locked: (after: readonly string[]) => `First: ${after.join(' and ')}`,
  refusals: {
    'chapter-not-open': 'This belongs to a later chapter.',
    'chapter-already-open': 'You are in the middle of it already.',
    'rocket-in-hall': 'There is a rocket in the hall already. Launch that one first.',
    'rocket-not-ready': 'The rocket is not finished yet.',
    'rocket-not-on-pad': 'The rocket is not on the pad yet.',
    'rocket-no-pad': 'A rocket needs a launch pad first.',
    'rocket-hall-too-small': 'This rocket is too heavy for your hall.',
    'rocket-pad-too-small': 'This rocket is too heavy for your pad.',
    'rocket-too-weak': 'This rocket is too heavy to leave the ground.',
    'no-stand': 'The stand comes with the launch pad.',
    'first-flight': 'The first rocket flies without it.',
    'fired-enough': 'These engines have shown all they can.',
    'pad-in-use': 'Your rocket needs the pad.',
    'no-such-job': 'Nobody has this job for you.',
  } as Readonly<Record<string, string>>,
} as const;
