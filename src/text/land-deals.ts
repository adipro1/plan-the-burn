import type { PlotNeed } from '../data/company/buildings.ts';

/** The people around the field. Each one sells a plot, when they like what they see. */
export interface NeighbourText {
  readonly name: string;
  /** As in "the shepherd". */
  readonly who: string;
  /** What they say as long as they wait for something. */
  readonly waits: string;
  /** What they say when they would sell. */
  readonly sells: string;
  /** What they say when the land is yours. */
  readonly sold: string;
}

const neighbours: Readonly<Record<string, NeighbourText>> = {
  shepherd: {
    name: 'Benno Krag',
    who: 'the shepherd',
    waits: 'My sheep call one good flight luck. Show them a second one.',
    sells: 'The sheep slept through your launch. They give no better review.',
    sold: 'Done. The sheep have signed as well.',
  },
  beekeeper: {
    name: 'Odile Marsh',
    who: 'the beekeeper',
    waits: 'My bees come home every evening. Can your satellites do that?',
    sells: 'The bees like you. They have checked.',
    sold: 'Done. Sorry about the honey on the contract.',
  },
  teacher: {
    name: 'Dawit Abebe',
    who: 'the teacher',
    waits: 'I taught this whole village to count. Show me that you still learn.',
    sells: 'Good homework. I have nothing to correct, and I did look.',
    sold: 'Full marks. The field is yours.',
  },
  builder: {
    name: 'Greta Holm',
    who: 'the master builder',
    waits: 'Anybody can start a house. I sell to people who go on building.',
    sells: 'Solid work. I knocked on everything while you were out.',
    sold: 'Good ground, this. I would know, I wanted to keep it.',
  },
  gardener: {
    name: 'Pilar Soto',
    who: 'the gardener',
    waits: 'Your noise is fine. It is my roses that have doubts.',
    sells: 'The roses have moved to the other side. Now I have a gap.',
    sold: 'Yours. Water the apple tree, it holds a grudge.',
  },
  fisherman: {
    name: 'Nils Aas',
    who: 'the fisherman',
    waits: 'The fish have no opinion on rockets. I asked them twice.',
    sells: 'I am at sea all day. What would I do with land?',
    sold: 'Done. The shed leaks, but only when it rains.',
  },
  painter: {
    name: 'Wanda Lis',
    who: 'the painter',
    waits: 'I paint your launches. Nobody believes the colours.',
    sells: 'I have painted this meadow from every side. You can have it.',
    sold: 'Yours. Just leave me the light.',
  },
  widow: {
    name: 'Ida Brandt',
    who: 'the widow',
    waits: 'My husband loved the quiet. I have had enough of it.',
    sells: 'Finally something happens here. How loud can you make it?',
    sold: 'Splendid. I have ordered a chair for the balcony.',
  },
  mayor: {
    name: 'Mayor Quint',
    who: 'the mayor',
    waits: 'The tax is one matter, my land is another. I am friendly about both.',
    sells: 'For you, a special price. It is the same as for everybody.',
    sold: 'Congratulations. I happen to have a ribbon with me.',
  },
  hermit: {
    name: 'Sixtus',
    who: 'the hermit',
    waits: 'I moved here for the silence. That was before you.',
    sells: 'Take it. I have found a mountain without a view of you.',
    sold: 'Farewell. Please do not build me a road.',
  },
};
export const neighbourText = (key: string): NeighbourText =>
  neighbours[key] ?? { name: '', who: key, waits: '', sells: '', sold: '' };

const big = (word: string) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`;

export const dealText = {
  /** What the neighbour wants to see. */
  wish: ({ kind, count }: PlotNeed): string => {
    switch (kind) {
      case 'wins':
        return count === 1
          ? 'Wants to see one good flight'
          : `Wants to see ${String(count)} good flights`;
      case 'technologies':
        return `Wants to see ${String(count)} ideas from your lab`;
      case 'upgrades':
        return `Wants to see ${String(count)} buildings enlarged`;
      case 'chapter':
        return `Will talk about it in chapter ${String(count)}`;
    }
  },
  progress: (have: number, count: number) => `${String(have)} of ${String(count)}`,
  asks: (price: string) => `Asks ${price}`,
  short: (amount: string) => `You are ${amount} short.`,
  buy: 'Shake hands and buy',
  /** Whose land it is. */
  of: (who: string) => `${big(who)}’s field`,
  yours: 'The field is yours',
  build: 'Build something here',
  next: (who: string) => `Next door lives ${who}.`,
  last: 'Nobody else lives here. All of it is yours.',
  around: 'Your neighbours',
  /** Somebody who lives further away. */
  later: {
    title: 'Somebody lives here',
    text: (who: string) => `They wait to see how you get on with ${who}.`,
    meet: (who: string) => `Visit ${who}`,
  },
  see: 'See the offer',
  /** One line of news. */
  ready: (who: string) => `${big(who)} would sell the field now`,
} as const;

/** The land of the agency at a glance. */
export const plotText = {
  used: (used: number, own: number) => `${String(used)} of ${String(own)} plots built on,`,
  free: (n: number) => (n === 1 ? 'one is free' : `${String(n)} are free`),
  full: 'no room for another one',
} as const;
