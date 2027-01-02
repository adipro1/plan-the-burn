import type { Half } from '../../../data/company/europa.ts';
import type { ShipDesign } from './ship.ts';
import type { TourEnd, TourPlan } from './tour.ts';
import type { ShipPlan, WayAsk } from './voyage.ts';

/** The child from chapter 4 writes twice more. */
export type LetterKey = 'lights' | 'help';
/** `go`: everything is ready, and the day is right. */
export type EuropaCall = WayAsk | 'go';

export interface Europa {
  /** The day on which the chapter began. */
  readonly since: number;
  /** The first good day to leave. The others follow from it. */
  readonly first: number;
  /** The drawing on the wall. Fixed as soon as one of its halves is being built. */
  design?: ShipDesign;
  /** The days on which the halves came up. */
  up: Partial<Record<Half, number>>;
  /**
   * `build`: until both halves are up. `joins`: they meet at the station. `ready`: waits for its day.
   * `way`: between the planets. `tour`: round Jupiter. `over`: the signal has stopped.
   */
  stage: 'build' | 'joins' | 'ready' | 'way' | 'tour' | 'over';
  /** All that is hidden about the way, thrown when the halves have met. */
  plan: ShipPlan | null;
  choices: string[];
  /** The good day on which it left, and the days that it was late. */
  left: number | null;
  late: number;
  /** The ship waits for an answer. No day passes until there is one. */
  call: EuropaCall | null;
  /** What came of the last answer on the way, until the player has seen it. No day passes. */
  told: WayAsk | null;
  tour: {
    readonly plan: TourPlan;
    moves: string[];
    /** The day on which the ship is back from its quiet week, or null if it waits for an answer. */
    until: number | null;
  } | null;
  end: (TourEnd & { readonly day: number }) | null;
  letters: Partial<Record<LetterKey, { readonly day: number; answer: 0 | 1 | null }>>;
}
