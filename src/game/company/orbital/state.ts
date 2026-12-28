import type { Damage, EventKey, GuestKey, ModuleKey } from '../../../data/company/orbital.ts';
import type { WalkChoice, WalkEnd, WalkPlan } from './spacewalk.ts';

/** Somebody who lives on the station. How they feel is with the other astronauts. */
export interface Resident {
  readonly person: string;
  readonly since: number;
}
export interface StationEvent {
  readonly key: EventKey | 'telescope';
  readonly day: number;
  /** Who it is about, and who else is in it. */
  readonly who: readonly [string, string | null];
}
/** What came of it, until the player has read it. */
export interface EventEnd extends StationEvent {
  readonly choice: 0 | 1;
  readonly well: boolean;
}
/** Somebody is outside, or is going. */
export interface Walk {
  readonly plan: WalkPlan;
  choices: WalkChoice[];
  /** Set as soon as the last answer is given. Its effects count from then on. */
  end: WalkEnd | null;
}
export interface Visit {
  readonly guest: GuestKey;
  /** Two of the astronauts sit beside the guest. */
  readonly crew: readonly [string, string];
  /** Whether the wish before the flight was granted. */
  wish: boolean | null;
  stage: 'signed' | 'up' | 'trouble' | 'told' | 'home';
  answer: { readonly choice: 0 | 1; readonly well: boolean } | null;
  end: VisitEnd | null;
}
export interface VisitEnd {
  readonly guest: GuestKey;
  readonly day: number;
  /** 1 to 5. */
  readonly stars: 1 | 2 | 3 | 4 | 5;
  readonly friend: boolean;
  /** M that came on top of the first part. */
  readonly pay: number;
}
export interface Orbital {
  readonly since: number;
  /** In the order in which they were docked. */
  modules: ModuleKey[];
  /** What the player wants next. The rocket for it is a normal job. */
  next: ModuleKey | null;
  /** It has arrived, and the player has not yet seen how it docks. */
  fresh?: ModuleKey | null;
  residents: Resident[];
  /** kg */
  food: number;
  air: number;
  broken: Damage[];
  /** Toni has said that it runs out. Null after the next supplies. */
  reminded: number | null;
  /** Weeks since the start, for what is paid every four of them. */
  weeks: number;
  event: StationEvent | null;
  told: EventEnd | null;
  /** The day on which each event was last. */
  met: Partial<Record<EventKey | 'telescope', number>>;
  walk: Walk | null;
  walks: number;
  letters: { readonly day: number; readonly guests: readonly GuestKey[] } | null;
  visit: Visit | null;
  past: VisitEnd[];
}
