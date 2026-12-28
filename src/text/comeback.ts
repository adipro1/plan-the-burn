import type { ComebackCause, ComebackStory } from '../game/company/rocket/comeback.ts';

/** Everything that is said about first stages that come back. */

/** The first call: where to. */
const place = {
  says: 'Ship or land?',
  sign: 'It has let go, and it still has propellant for both.',
  choices: {
    ship: ['Ship', 'It lies where the stage comes down anyway. It rocks.'],
    field: ['Land', 'All the way back to our coast. The ground stays still.'],
  },
  spare: 'Propellant left',
  wind: 'Wind',
  idle: 'No answer means the plan stays.',
} as const;

/** The second call: try it, or give the stage up to save the place. */
const end = {
  says: 'Let it try to land?',
  signs: {
    green: 'All lights are green.',
    fins: 'The fins answer slowly.',
    valve: 'The engine answers late.',
    leg: 'One leg does not report that it is ready.',
    spark: 'There is little left to light the engine with.',
  },
  sea: {
    calm: 'The sea is calm.',
    swell: 'The ship rolls a little.',
    rough: 'The ship rolls a lot.',
  },
  choices: {
    land: {
      title: 'Land it',
      text: (price: string, days: number, at: 'ship' | 'field') =>
        `If it goes wrong, the ${at} needs ${price} and ${String(days)} days.`,
    },
    aside: {
      title: 'Into the water',
      text: (price: string) => `The stage is gone, ${price}. Nothing else is.`,
    },
  },
  wind: 'Wind',
  stands: 'It would fall over',
  idle: 'No answer means land it.',
} as const;

/** What is said to each view. An empty line leaves the picture alone. */
const captions: Readonly<Record<string, string>> = {
  parted: 'The rest flies on. This one turns round.',
  back: 'Engines on. Back the way it came.',
  high: 'The highest point. From here it only falls.',
  entry: 'Braking before the air gets thick.',
  fire: 'The air is hot. The stage goes first with its engines.',
  gone: 'Too fast, and nothing left to brake with.',
  clouds: 'The fins steer.',
  light: 'One engine. One try.',
  home: 'Used once. It smells of campfire.',
};

/** What everybody says when it has come down. */
const story: Readonly<Record<ComebackStory, readonly [title: string, text: string]>> = {
  landed: ['It stands!', 'Black as a chimney, and all in one piece.'],
  grass: ['It stands, on the grass', 'A little beside the field. Nobody had mown there.'],
  hard: ['It stands, a little shorter', 'That was hard. The legs have to be new.'],
  tipped: ['It landed, and then lay down', 'Standing is part of it.'],
  leg: ['Three legs were not enough', 'It came down well. One leg did not lock.'],
  fast: ['Down, much too fast', 'Landing is mostly about slowing down.'],
  dark: ['The engine did not light', 'It had one thing left to do.'],
  dry: ['Out of propellant', 'The tanks were empty a little too early.'],
  missed: ['A perfect landing', 'The ship was over there.'],
  burnt: ['It did not get through the air', 'There was too little left to brake with.'],
  aside: ['Into the water', 'It floats. Nobody had ordered a boat.'],
};

/** Why, for the slow pictures. */
const causes: Readonly<Record<Exclude<ComebackCause, null>, string>> = {
  fins: 'The fins ran out of oil and stood still.',
  valve: 'A valve stuck, so the engine answered too late.',
  leg: 'This leg never locked.',
  spark: 'Nothing left to light the engine with.',
  wind: 'A gust pushed it over at the last moment.',
  sea: 'The ship came up just when it came down.',
  dry: 'The tanks were empty.',
  clumsy: 'The computer steers like a beginner. It is one.',
  call: 'We told it to.',
};

/** What the agency takes with it to the next try. */
const lessons: Readonly<Record<Exclude<ComebackCause, null>, string>> = {
  fins: 'Next time they get more oil.',
  valve: 'Next time the valve gets a heater.',
  leg: 'Next time the leg gets a better lock.',
  spark: 'Next time there is more to light it with.',
  wind: 'The computer has learned from it.',
  sea: 'The computer has learned from it.',
  dry: 'Next time it keeps a little more.',
  clumsy: 'The computer has learned from it.',
  call: 'It has at least practised.',
};

export const comebackText = {
  /** Painted on the ship. */
  ship: 'Somewhere Near Here',
  place,
  end,
  captions,
  story,
  causes,
  lessons,
  /** On the card after the flight. */
  stage: 'First stage',
  again: 'Once more, slowly.',
  timer: 'Seconds left to decide',
  height: 'Height',
  speed: 'Speed',
  left: 'Propellant',
  share: (share: number) => `${String(Math.round(share * 100))} %`,
  skip: 'Skip',
  /** For the workshop: what coming back costs and brings. */
  plan: {
    title: 'First stage comes back',
    text: 'Legs, fins and spare propellant. Less payload, but you keep the stage.',
    thrown: 'Throw it away',
    ship: 'To the ship',
    field: 'To our coast',
    payload: 'Payload',
  },
  used: {
    title: (flights: number) => (flights === 1 ? 'Flown once' : `Flown ${String(flights)} times`),
    check: 'Check it',
    checkText: 'Cheap and quick. The wear stays.',
    overhaul: 'Take it apart',
    overhaulText: 'Dear and slow. Almost like new.',
    old: 'It has earned its place in the garden.',
  },
} as const;
