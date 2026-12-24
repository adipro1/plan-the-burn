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
  worthAd: 15,
  /** A skip that something interrupts this soon costs nothing, days. */
  tooShort: 4,
  /** How long the stand-in for an advertisement takes, s. */
  adSeconds: 8,
} as const;
