/**
 * Things that can be bought once and that change how the game plays. None of them is needed, and
 * nobody can afford all of them early.
 */
export interface Extra {
  /** M, paid once. */
  readonly price: number;
  /** Flights after which it is on offer. */
  readonly flights: number;
}

export const EXTRAS_FOR_SALE = {
  /** Teams get tired more slowly. */
  coffee: { price: 0.6, flights: 1 },
  /** Second-hand parts are looked at before they are sent. */
  scrapyard: { price: 0.7, flights: 2 },
  /** People pay to watch every launch. */
  lookout: { price: 0.9, flights: 2 },
  /** Fewer hidden faults in everything that is built. */
  tent: { price: 1.4, flights: 2 },
  /** After a loss, one of the three suspects can be ruled out, and the crew guesses better. */
  telescope: { price: 1, flights: 3 },
  /** More time to decide in flight, and better odds. */
  simulator: { price: 1.6, flights: 3 },
  /** Lost bets cost half, and half successes bring at least half the pay. */
  lawyer: { price: 1, flights: 3 },
  /** A place on every shared rocket: one a week instead of one in two weeks. */
  seat: { price: 1.3, flights: 4 },
  /** Toni in bronze. New jobs pay a little more for as long as it stands. */
  statue: { price: 2.2, flights: 5 },
} as const satisfies Readonly<Record<string, Extra>>;
export type ExtraKey = keyof typeof EXTRAS_FOR_SALE;

/** What they do, in one place. */
export const EFFECTS = {
  coffee: { strain: 0.6 },
  scrapyard: { faults: 0.65 },
  /** M for each launch that people have seen. */
  lookout: { tickets: 0.13 },
  tent: { faults: 0.78 },
  telescope: { guess: 0.6 },
  simulator: { seconds: 4, chance: 0.06 },
  lawyer: { penalty: 0.5, partial: 0.5 },
  seat: { every: 7, load: 2 },
  statue: { fame: 0.06 },
} as const;
