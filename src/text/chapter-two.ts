import type { RocketEnd } from '../sim/rocketAscent.ts';

/** Everything that leads through the first part of chapter 2: the opening, the steps and the job. */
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
    higher: {
      text: 'Higher than the space station?',
      about: 'It flies 400 km up. The large hall can lift a rocket that gets there.',
      /** After a try that did not get there. */
      tried: (km: string) =>
        `The station flies 400 km up, and you got to ${km}. More tank, more engines.`,
    },
    button: 'Open the workshop',
  },
  /** The bonus after the first job. It needs the larger hall first. */
  dream: {
    title: 'Higher than the space station?',
    text: 'It flies 400 km up. A rocket that gets there needs a larger hall.',
    button: 'See the hall',
    saving: (keep: string) => `Larger hall, and ${keep} to live on`,
  },
  /** When everything has been done that there is for own rockets. */
  done: 'We are still building the next part of this chapter. Until then, your satellites go on.',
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
    'wrong-orbit': 'The last one missed its orbit.',
    orbit: 'The last one did not do its job.',
  } satisfies Readonly<Record<RocketEnd, string>>,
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
    first: 'First in space',
    highest: 'Highest so far',
  },
  highest: 'Highest own rocket',
  /** In the lab, once everything is known that the game has a use for. */
  lab: 'New ideas come with bigger rockets. We are still making those.',
  /** An idea that can be seen in the lab, but not begun yet. */
  locked: (after: readonly string[]) => `Still to come, after ${after.join(' and ')}.`,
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
