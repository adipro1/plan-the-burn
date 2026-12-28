/**
 * Skipping time is a small gift, not the way to play. All numbers stand here, so that it is easy to
 * change how many are free and what an advertisement gives.
 */
export const SKIPS = {
  /** At the start, and never more than this. */
  most: 3,
  /** For every flight that is over, whatever came of it. */
  perFlight: 1,
  /** For an advertisement that was watched to its end. */
  perAd: 3,
  /** A skip ends when the wait is over or something needs the player, or after so many days. */
  days: 60,
  /** An advertisement is only offered for a wait of at least so many days. */
  worthAd: 25,
  /** Days that a skip goes on after the promised one if what it waits for is late. */
  late: 10,
  /**
   * A skip that something unforeseen ends after so few days, or before this part of what it
   * promised, costs nothing.
   */
  tooShort: 4,
  fair: 1 / 3,
  /** How long the stand-in for an advertisement takes, s. */
  adSeconds: 8,
} as const;
