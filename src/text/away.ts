import type { Stop } from '../game/company/unwatched.ts';

/** What the player reads after coming back from another tab. */
export const awayText = {
  days: (days: number) =>
    days === 1
      ? 'One day passed while you were away.'
      : `${String(days)} days passed while you were away.`,
  why: {
    money: 'The money gets tight, so the clock stopped.',
    deadline: 'A client is waiting, so the clock stopped.',
    year: 'After a whole year the clock stopped.',
  } satisfies Record<Stop, string>,
  /** Before the name of the game, on the tab. */
  turn: 'Your turn!',
} as const;
