/** What sets the fourteen apart: one line of their letter, what they are good at, and one doubt. */
export interface VisitorText {
  /** The line that is seen on the table before anybody opens the letter. */
  readonly line: string;
  /** Their two strengths, each in words that nobody else has. In the order of the rules. */
  readonly gifts: readonly [string, string];
  /** What they are worst at, as the letter lets you guess. */
  readonly doubt: string;
}

export const visitors: Readonly<Record<string, VisitorText>> = {
  ines: {
    line: '40 000 crossings, two scratches. One was a swan.',
    gifts: ['Can park anything', 'Nothing shakes her'],
    doubt: 'Has no patience for formulas',
  },
  bogdan: {
    line: 'In 28 years I was late twice.',
    gifts: ['Never needs a break', 'Checks everything twice'],
    doubt: 'Never got on with computers',
  },
  wanjiru: {
    line: 'I have landed on everything you can land on.',
    gifts: ['Gets calmer when it is loud', 'Acts before you ask'],
    doubt: 'Leaves repairs to others',
  },
  emil: {
    line: '16 years with small tools in dark places.',
    gifts: ['Hands like a watchmaker', 'Calms everybody down'],
    doubt: 'Has never steered anything',
  },
  soledad: {
    line: 'I bring people down from mountains.',
    gifts: ['Walks for nineteen hours', 'Is better when it is real'],
    doubt: 'Walks everywhere. Cannot drive',
  },
  kenji: {
    line: 'Every machine has a note.',
    gifts: ['Hears what is wrong', 'Never hurries a repair'],
    doubt: 'Had one driving lesson, and left',
  },
  priya: {
    line: 'I have stood on nine volcanoes.',
    gifts: ['Does the sums in her head', 'Learns twice as fast'],
    doubt: 'Looks at rocks while driving',
  },
  callum: {
    line: 'I jump over buses on a bicycle.',
    gifts: ['Wide awake in danger', 'The fastest of all'],
    doubt: 'Has never read a manual',
  },
  zofia: {
    line: '60 men under water. Nobody hit anybody.',
    gifts: ['90 days in a tube are nothing', 'Keeps the peace at the table'],
    doubt: 'Was never let near the wheel',
  },
  obinna: {
    line: 'My class voted. It was 30 to 1.',
    gifts: ['Explains it, and solves it', 'Everybody listens to him'],
    doubt: 'Two left hands',
  },
  maren: {
    line: 'I weld pipes at the bottom of the sea.',
    gifts: ['At home under water', 'Needs five seconds, not eight'],
    doubt: 'Hates sums, and says so',
  },
  tariq: {
    line: '400 000 planes, all of them down safely.',
    gifts: ['A voice that calms', 'Confirms what he has confirmed'],
    doubt: 'His cup rattles on the saucer',
  },
  odile: {
    line: 'You will get letters from young people.',
    gifts: ['Does it slowly, and once', 'Four months in one hut'],
    doubt: 'Gave back her driving licence',
  },
  davi: {
    line: 'You wait for 89 minutes. Then you have half a second.',
    gifts: ['Still fresh in the 90th minute', 'Hands before thoughts'],
    doubt: 'Guesses, and says sorry',
  },
};
