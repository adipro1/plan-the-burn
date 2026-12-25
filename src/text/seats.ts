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
  /** News on the land, while the rocket is being built. */
  knocks: (stranger: string): string =>
    `${STRANGERS[stranger]?.name ?? 'Somebody'} would like a seat on your rocket.`,
  /** In front of the hall. */
  door: {
    wait: (name: string, others: number): string =>
      others === 0 ? `${name} would like a seat.` : `${String(others + 1)} strangers want a seat.`,
    open: 'Let them in',
  },
  /** The screen in which they get on board. */
  free: 'Still free',
  places: (left: number) =>
    left === 0 ? 'No place left' : left === 1 ? '1 place left' : `${String(left)} places left`,
  earned: 'Tickets',
  chance: 'Chance that it arrives',
  /** The load that the rocket is built for. */
  load: { own: 'Your satellite', none: 'Only strangers', job: 'Main load' },
  nobody: {
    more: 'Somebody may still come while your crew is building.',
    none: 'Nobody is asking today.',
    noRoom: 'Your load needs every kilogram. This time nobody fits beside it.',
  },
  /** On the button that lets somebody off again, for those who cannot see the picture. */
  off: (name: string, pay: string) => `${name} gets off and gets ${pay} back`,
  thanks: 'Close the nose',
  /** The drawing board is behind this. */
  board: 'Draw the next rocket',
  back: 'Seats for strangers',
  /** On the drawing board, as soon as something is left. */
  hint: (pay: string) => `Strangers pay about ${pay} for a seat.`,
  full: {
    title: 'Not a gap left',
    /** Something could still go up, but there is no place for it. */
    places: 'Every place is taken',
    stamp: 'Full',
    about: 'The people from the market want to know how you do it.',
  },
  /** What they say when it does not work, and shake their heads. */
  no: {
    'seat-too-heavy': (free: string) => `Only ${free}? Mine will not get any thinner.`,
    'seat-will-not-share': () => 'Beside that person? I would rather walk.',
    'seat-wants-firing': () => 'Were your engines on the stand? No? Then I am waiting right here.',
    'seats-taken': () => 'Every place is taken? I should have got up earlier.',
  } as Readonly<Record<string, (free: string) => string>>,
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
