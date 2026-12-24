/** What the levels of buildings bring. The numbers come from the data of the buildings. */
const numbers = ['no', 'one', 'two', 'three'] as const;

export const levelText = {
  names: {
    weight: 'Heaviest spacecraft',
    crafts: 'On the bench',
    building: 'Building speed',
    people: 'Desks',
    strain: 'People get tired',
    pay: 'Pay of new jobs',
    projects: 'Projects at once',
    research: 'Research speed',
    machines: 'Machines',
    testPrice: 'Price of a test',
    testDays: 'Time for a test',
    parts: 'Room for parts',
    partsPrice: 'Price of parts',
    partsDays: 'Delivery',
    missions: 'Missions at once',
    seconds: 'Time to answer in flight',
    chance: 'Trouble ends well',
    upkeep: 'Costs a month',
  },
  crafts: (n: number) =>
    n === 1 ? 'One satellite' : `${n === 2 ? 'Two' : 'Three'} satellites at once`,
  usual: 'As usual',
  faster: (share: string) => `${share} faster`,
  slower: (share: string) => `${share} slower`,
  more: (share: string) => `${share} more`,
  cheaper: (share: string) => `${share} cheaper`,
  shorter: (share: string) => `${share} shorter`,
  sooner: (share: string) => `${share} sooner`,
  oftener: (share: string) => `${share} more often`,
  seconds: (n: number) => `${String(n)} seconds more`,
  thousands: (n: number) => `${String(n)} K`,
  machines: ['', 'Shaking', 'Shaking and heat', 'All, engines too'],

  enlarge: 'Enlarge',
  /** On other screens, beside their name. */
  tag: (level: number) => `Level ${String(level)}`,
  tagLabel: (building: string, level: number, possible: boolean) =>
    `${building}, level ${String(level)}${possible ? ', enlarge' : ''}`,
  buy: (price: string) => `Enlarge for ${price}`,
  terms: (days: number) => `Takes ${String(days)} days`,
  meanwhile: 'The old part stays open',
  short: (amount: string) => `You are ${amount} short.`,
  wins: (count: number) =>
    `The builders want to see ${numbers[count] ?? String(count)} good flights`,
  haveWins: (n: number) =>
    n === 0 ? 'There was none yet' : `They have seen ${numbers[n] ?? String(n)}`,
  chapter: (n: number) => `Chapter ${String(n)}`,
  chapterText: (n: number) => `The big cranes come in chapter ${String(n)}.`,
  highest: 'It does not get any bigger than this.',
  opens: (days: number) => (days === 1 ? 'Ready tomorrow' : `Ready in ${String(days)} days`),
  yours: 'Your buildings',
  fresh: 'Build something new',
  second: 'Build a second one',
  noRoom: 'These need a free plot',
} as const;
