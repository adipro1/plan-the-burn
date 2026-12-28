/** What the levels of buildings bring. The numbers come from the data of the buildings. */
const numbers = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'] as const;
/** At the beginning of a line. */
const big = (n: number) => {
  const word = numbers[n] ?? String(n);
  return `${word.charAt(0).toUpperCase()}${word.slice(1)}`;
};

export const levelText = {
  names: {
    weight: 'Heaviest spacecraft',
    /** From chapter 2 on the same crane lifts the player's own rockets. */
    rockets: 'Heaviest spacecraft or empty rocket',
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

  /** What the hall is for once the player builds rockets, too. */
  hallAbout: 'Its crane lifts satellites and your own rockets. A larger hall lifts bigger rockets.',

  enlarge: 'Enlarge',
  /** In the list of buildings: what the next level brings first, and its price. */
  grow: (win: string, price: string) => `${win}, ${price}`,
  tag: (level: number) => `Level ${String(level)}`,
  /** On other screens, where the level belongs to a building and not to the screen. */
  short: {
    hall: 'Hall',
    office: 'Office',
    lab: 'Lab',
    warehouse: 'Warehouse',
  } as Readonly<Record<string, string>>,
  of: (building: string, level: number) => `${building}, level ${String(level)}`,
  tagLabel: (building: string, level: number, possible: boolean) =>
    `${building}, level ${String(level)}${possible ? ', enlarge' : ''}`,
  buy: (price: string) => `Enlarge for ${price}`,
  terms: (days: number) => `Takes ${String(days)} days`,
  leaves: (left: string) => `Leaves you ${left}`,
  meanwhile: 'The old part stays open',
  tooDear: (amount: string) => `You are ${amount} short.`,
  wins: (count: number) =>
    `The builders want to see ${numbers[count] ?? String(count)} good flights`,
  haveWins: (n: number) =>
    n === 0 ? 'There was none yet' : `They have seen ${numbers[n] ?? String(n)}`,
  chapter: (n: number) => `Chapter ${String(n)}`,
  chapterText: (n: number) => `The big cranes come in chapter ${String(n)}.`,
  highest: 'It does not get any bigger than this.',
  /** For the launch pad, which the larger rockets of this chapter will need. */
  padLater: 'A larger pad for larger rockets comes later in this chapter.',
  opens: (days: number) => (days === 1 ? 'Ready tomorrow' : `Ready in ${String(days)} days`),
  yours: 'Your buildings',
  all: 'All buildings',
  /** What gets better, one thing each. The first one is why anybody would want it. */
  better: {
    crafts: (n: number) => `${big(n)} satellites at once`,
    weight: (kg: string) => `Room for ${kg}`,
    rockets: 'Lifts bigger rockets of your own',
    building: (share: string) => `Building ${share} faster`,
    desks: (n: number) => `Desks for ${String(n)} people`,
    strain: (share: string) => `People tire ${share} slower`,
    pay: (share: string) => `New jobs pay ${share} more`,
    projects: (n: number) => `${big(n)} projects at once`,
    research: (share: string) => `Research ${share} faster`,
    machines: ['', '', 'Tests in heat and cold', 'Tests for engines'],
    testPrice: (share: string) => `Tests ${share} cheaper`,
    testDays: (share: string) => `Tests ${share} shorter`,
    parts: (n: number) => `Room for ${String(n)} parts`,
    partsPrice: (share: string) => `Parts ${share} off`,
    partsDays: (share: string) => `Delivery ${share} sooner`,
    missions: (n: number) => `${big(n)} missions at once`,
    seconds: (n: number) => `${String(n)} more seconds to answer in flight`,
    chance: (share: string) => `Trouble ends well ${share} more often`,
  },
  /** The builders are done. */
  larger: (building: string) => `Your ${building.toLowerCase()} is larger`,
  opened: (building: string) => `Your ${building.toLowerCase()} is open`,
  /** What to do with it, if there is something to do right now. */
  use: {
    hall: 'Build another satellite',
    office: 'See your crew',
    lab: 'Start a second project',
    tests: 'Test your satellite',
    scientists: 'Find scientists',
    desks: 'Make room for more people',
  },
  fresh: 'Build something new',
  second: 'Build a second one',
  noRoom: 'These need a free plot',
} as const;
