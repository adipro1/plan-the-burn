/** The strangers who look for a seat on the player's rocket, and everything about their seats. */
export interface StrangerText {
  readonly name: string;
  /** What the satellite is for, in one sentence. */
  readonly about: string;
  /** What this one asks for besides a seat. */
  readonly wants?: string;
}

const STRANGERS: Readonly<Record<string, StrangerText>> = {
  beekeepers: {
    name: 'The beekeepers of the valley',
    about: 'They want to see from up there where it blooms.',
  },
  'cheese-maker': {
    name: 'Rosa, cheese maker',
    about: 'She wants to know how a cheese ripens without weight.',
  },
  'school-club': {
    name: 'The Thursday club',
    about: 'Eleven pupils, one satellite, and glue on everything.',
  },
  'chess-club': {
    name: 'Harbour chess club',
    about: 'A game against the whole world. One move for each orbit.',
  },
  'olive-farmer': {
    name: 'Nikos, olive farmer',
    about: 'Measures how thirsty his trees are. All 312 of them.',
  },
  'tide-watchers': {
    name: 'The tide watchers',
    about: 'They count waves. So far they have done it by hand.',
  },
  'radio-pirates': {
    name: 'Radio Free Lighthouse',
    about: 'Two brothers and a lot of accordion. The licence is on its way.',
  },
  'night-bakers': {
    name: 'The night bakers',
    about: 'A small lamp that blinks when the bread is ready.',
  },
  'lost-dogs': {
    name: 'Lost Dogs Found',
    about: 'Finds dogs by their collars. Cats have refused.',
  },
  'postcard-company': {
    name: 'Sunny Postcards',
    about: 'One new picture of the beach every morning, without clouds if possible.',
  },
  grandmother: {
    name: 'The family of Grandma Olga',
    about: 'Her 23 grandchildren have saved up for a satellite. She only wanted a scarf.',
    wants: 'Your rocket has to be called Grandma Olga.',
  },
  'professor-lind': {
    name: 'Professor Lind',
    about: 'Measures the thinnest air there is.',
    wants: 'Will not ride with Professor Moreau. It is about a dinner in 1998.',
  },
  'professor-moreau': {
    name: 'Professor Moreau',
    about: 'Measures the thinnest air there is, but better than Professor Lind.',
    wants: 'Will not ride with Professor Lind. Ask her about the soup.',
  },
  'insurance-man': {
    name: 'Mr Vogel, insurance',
    about: 'Pays well and trusts nobody.',
    wants: 'Only comes along if your engines were on the test stand.',
  },
};

export const seatsText = {
  title: 'Seats on your rocket',
  /** The flight that is only for strangers, in the list of jobs and in the workshop. */
  ride: {
    name: 'A flight for strangers',
    text: 'No client, only seats. Whoever pays for one comes along.',
  },
  /** News on the land, while the rocket is being built. */
  knocks: (stranger: string): string =>
    `${STRANGERS[stranger]?.name ?? 'Somebody'} would like a seat on your rocket.`,
  /** Above the list, with the kg that still fit. */
  left: (places: number, kg: string) =>
    places === 0
      ? 'Every place is taken.'
      : `${places === 1 ? 'One place' : `${String(places)} places`} and ${kg} left.`,
  nobody: 'Nobody is asking today.',
  take: (pay: string) => `Sell the seat for ${pay}`,
  back: 'Give the money back',
  taken: 'On board',
  /** What a seat does to the chance. */
  chance: (now: string, then: string) => `Chance ${now}, then ${then}`,
  full: 'Not a gap left. The people from the market want to know how you do it.',
  refund: (money: string, seats: number) =>
    `${seats === 1 ? 'A stranger gets' : `${String(seats)} strangers get`} ${money} back.`,
  strangers: STRANGERS,
  /** The name that the rocket gets for a passenger who asks for one. */
  renamed: { grandmother: 'Grandma Olga' } as Readonly<Record<string, string>>,
  refusals: {
    'no-rocket': 'There is no rocket to sell a seat on.',
    'rocket-is-closed': 'The nose is closed. Nobody gets on or off any more.',
    'seat-gone': 'This one has found another way.',
    'seats-taken': 'All places are taken.',
    'seat-too-heavy': 'Too heavy. With this on board you would not get there.',
    'seat-will-not-share': 'These two do not ride together.',
    'seat-wants-firing': 'Fire the engines on the stand first.',
    'rocket-waits-for-satellite': 'Your satellite is not finished yet.',
    'rocket-still-flying': 'Your last flight is not over yet.',
    'nothing-to-answer': 'There is nothing to decide now.',
    'no-such-answer': 'That is not possible now.',
  } as Readonly<Record<string, string>>,
} as const;
