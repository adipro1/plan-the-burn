import type { Company } from '../game/company/state.ts';

/** Everything that leads through chapter 5 on the land: what Toni says, the jobs, the waits and the news. */
export const europaLandText = {
  /** On the page after the end of chapter 4, and on Toni's card for whoever played on. */
  offer: {
    text: 'The last chapter. The biggest ship, the longest way, and one question.',
    begin: 'Begin the last chapter',
    later: 'Not yet',
    title: 'I can’t stop looking at that picture',
    about: 'The white one, with the cracks. I think we should go there.',
    ready: 'Ready for the finale',
  },
  rocket: {
    'ship-tank': {
      text: 'Now the tank',
      about: 'Half of your ship is fuel. It waits at your station for the other half.',
    },
    'ship-tools': {
      text: 'Now the ship itself',
      about: 'Eyes, ears and armour. Up there it meets the tank.',
    },
  },
  /** What there is to do in the room of the ship. */
  steps: {
    draw: {
      text: 'Draw your ship',
      about: 'The biggest one of all. It hangs on the wall, and it needs a name.',
      button: 'To the drawing',
    },
    letter: {
      text: 'Mina has written again',
      about: 'No fish on it this time. She is older now, and she has an idea.',
      button: 'Read it',
    },
  },
  waits: {
    joins: 'The two halves are looking for each other',
    ready: 'Your ship waits for its good day',
    way: (name: string) => `${name} is on its way`,
    tour: (name: string) => `${name} flies round Jupiter`,
  },
  days: (day: string) => `Calls on ${day}`,
  ideas: {
    'reliable-electronics': 'Nobody can go there and press a button. It has to work.',
    'long-life-parts': 'Five years on the way, and not one repair shop.',
    'radiation-vault': 'Jupiter breaks everything that thinks. So it thinks in a strong box.',
    'ice-radar': 'The ice is many kilometres thick. This one looks through it.',
  } as Readonly<Record<string, string>>,
  jobs: {
    'europa-tank': {
      name: 'The tank',
      client: 'All the space agencies',
      text: 'Half of the ship to Europa. Everybody pays a little, because everybody wants to know.',
    },
    'europa-ship': {
      name: 'The ship to Europa',
      client: 'All the space agencies',
      text: 'The other half, with the radar and your tools. It meets the tank at your station.',
    },
  } as Readonly<Record<string, { name: string; client: string; text: string }>>,
  about: {
    'europa-tank': 'The fuel half of your ship',
    'europa-ship': 'The thinking half of your ship',
  } as Readonly<Record<string, string>>,
  cargo: { 'europa-tank': 'The tank', 'europa-ship': 'The ship' } as Readonly<
    Record<string, string>
  >,
  /** On the drawing board of the rocket, when it is good enough. */
  says: 'It gets to your station. From there it is only three billion km more.',
  /** On the page after the launch of a half: its name, and what it does while it is alone up there. */
  up: {
    'europa-tank': [
      'The tank is up there',
      'It waits at your station, full to the top. Now it needs somebody to push.',
    ],
    'europa-ship': [
      'The ship is up there',
      'It waits at your station, wide awake. Now it needs its tank, or it stays there.',
    ],
  } as Readonly<Record<string, readonly [string, string]>>,
  /** After the second one, whichever that is. */
  upBoth: 'In three days the two halves meet. Then something huge hangs above your land.',
  /** On Toni's card when the chapter is over. */
  done: 'From here on there is no plan. Only ideas, and a land full of people who have some.',
  notices: {
    call: (name: string) => ({ title: `${name} is calling`, text: 'It wants to know what to do.' }),
    wing: {
      title: 'The two halves have met',
      text: 'They hold on to each other. Only one of the wings does not want to open.',
    },
    go: {
      title: 'Today is the good day',
      text: 'The planets stand right, the tank is full, and everybody has come to the window.',
    },
    brake: (name: string) => ({
      title: `${name} can see Jupiter`,
      text: 'After more than four years it has to brake. Once, and at the right moment.',
    }),
    letter: {
      lights: { title: 'Mina has written again', text: 'She has an idea for the whole town.' },
      help: {
        title: 'Mina has written again',
        text: 'She is nearly grown up, and she asks for a chair.',
      },
    },
    back: (name: string) => ({ title: `${name} is back from its week`, text: 'One more?' }),
    over: 'The signal has stopped',
  },
  refusals: {
    'ship-gone': 'The ship is being built already. It stays as it is drawn.',
    'ship-name': 'It needs a name first.',
    'ship-tools': 'It needs two tools, and it has room for no more.',
    'ship-twice': 'It has that tool already.',
    'no-such-answer': 'That is not possible any more.',
  } as Readonly<Record<string, string>>,
} as const;

/** What everybody waits for while the ship is being joined, waits, or flies. */
export function europaWait({ europa }: Company): string {
  const { waits } = europaLandText;
  const name = europa?.design?.name ?? '';
  if (europa?.stage === 'way') return waits.way(name);
  if (europa?.stage === 'tour') return waits.tour(name);
  return europa?.stage === 'ready' ? waits.ready : waits.joins;
}

/** The notice of a call, by what the ship asks. */
export function europaCall(ask: string, name: string): { title: string; text: string } {
  const { notices } = europaLandText;
  if (ask === 'wing') return notices.wing;
  if (ask === 'go') return notices.go;
  return ask === 'brake' ? notices.brake(name) : notices.call(name);
}
