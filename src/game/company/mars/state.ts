import type { MarsKind } from '../../../data/company/mars.ts';
import type { MarsChoice, MarsEnd, MarsPlan, MarsSite } from '../rocket/mars.ts';
import type { BounceEnd, BouncePlan } from './bounce.ts';
import type { DriveEnd, DrivePlan } from './drive.ts';
import type { BuiltRocket } from '../rocket/hangar.ts';
import type { TouchEnd, TouchPlan } from './asteroid.ts';
import type { RoverDesign } from './rover.ts';
import type { VoyageCall, VoyagePlan } from './voyage.ts';

/** A craft on its way through the solar system. */
export interface Voyage {
  readonly id: number;
  readonly kind: MarsKind;
  readonly name: string;
  /** The day it left the Earth, and the one of its swing past it on the way out. */
  readonly left: number;
  readonly swings: number;
  /** The day it gets there. */
  readonly arrives: number;
  /** All that is hidden, thrown at the start. */
  readonly plan: VoyagePlan;
  /** Answers so far, in the order of the calls. */
  choices: string[];
  /** The craft waits for an answer now. No day passes until there is one. */
  call: VoyageCall | null;
  /** 1 is a full tank, and as good as new. Follows from plan and choices. */
  fuel: number;
  health: number;
  /**
   * `there`: it has arrived, and the player has not yet brought it down or seen it brake. `over`: what
   * came of it lies in `told`. It stays in the list until that is read, so that a film can end.
   */
  stage: 'loop' | 'way' | 'there' | 'over';
  /** What comes down, with what the player has said so far. Set when it has arrived. */
  landing?:
    | { readonly by: 'crane'; readonly plan: MarsPlan; readonly choices: readonly MarsChoice[] }
    | { readonly by: 'bounce'; readonly plan: BouncePlan; readonly choices: readonly string[] }
    | { readonly by: 'touch'; readonly plan: TouchPlan; readonly choices: readonly string[] };
}

/** What stands on Mars or goes round it. Chapter 5 meets them again, so they are kept for good. */
export interface OnMars {
  readonly kind: Exclude<MarsKind, 'asteroid'>;
  readonly name: string;
  /** The day it arrived. */
  readonly day: number;
  /** Null for the orbiter. */
  readonly site: MarsSite | null;
  /** 0 to 1. */
  health: number;
}

export interface Drive {
  readonly plan: DrivePlan;
  /** One order a day. */
  choices: string[];
  /** The day on which the picture of the last order arrives, or null when it is there. */
  until: number | null;
  /** The picture of the last order has arrived, and nobody has looked at it yet. */
  unseen?: true;
  /** Set when the last picture has been seen. */
  end: DriveEnd | null;
}

export interface Mars {
  /** The day on which the chapter began. */
  readonly since: number;
  /** The best day of the first window. The others follow from it. */
  readonly first: number;
  voyages: Voyage[];
  /** The day on which the first craft swung past the Earth to Mars. */
  swung?: number;
  /** Finished rockets that missed their window. They wait in a shed for the next one. */
  kept?: BuiltRocket[];
  onMars: OnMars[];
  /** The rover on the drawing board. Missing until somebody has drawn one. */
  rover?: RoverDesign;
  /** The day on which the yard is ready, or null if nobody has ordered it. */
  yard: number | null;
  /** Who drives, and how much they have practised in the yard, 0 to 1. */
  driver: { readonly person: string; practice: number } | null;
  /** The day on which somebody drove the twin for the first time. */
  drove?: number;
  drive: Drive | null;
  /** What came of the last arrival or voyage, until the player has read it. */
  told: MarsNews | null;
  /** Landings and visits that are over, the last ones. */
  past: MarsNews[];
  /** The child who asks whether fish live up there, and what the player has answered. */
  letter?: { readonly day: number; answer: 0 | 1 | null };
  /** The names that fly to Europa one day. The first one is the player's. */
  names?: { first: string | null; readonly since: number };
  /** The picture of the white, cracked moon is on the wall: the day. */
  question?: number;
}

export type MarsNews =
  | { readonly kind: 'orbit'; readonly name: string; readonly day: number; readonly health: number }
  | {
      readonly kind: 'lost-way';
      readonly name: string;
      readonly day: number;
      readonly of: MarsKind;
    }
  | {
      readonly kind: 'landing';
      readonly name: string;
      readonly day: number;
      readonly of: 'rover';
      readonly end: MarsEnd;
    }
  | {
      readonly kind: 'bounce';
      readonly name: string;
      readonly day: number;
      readonly of: 'lander' | 'small-rover';
      readonly end: BounceEnd;
    }
  | {
      readonly kind: 'touch';
      readonly name: string;
      readonly day: number;
      readonly of: 'asteroid';
      readonly end: TouchEnd;
      readonly pay: number;
    };
