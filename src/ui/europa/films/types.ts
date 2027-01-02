import type { ComponentType } from 'react';
import type { ShipDesign } from '../../../game/company/europa/ship.ts';
import type {
  Dive,
  LastDive,
  LastHand,
  LastWords,
  Place,
  TourQuestion,
} from '../../../game/company/europa/tour.ts';
import type { WayAnswer, WayQuestion } from '../../../game/company/europa/voyage.ts';

/**
 * The films of chapter 5, as the room of the ship uses them. The rules decide everything before a
 * film begins or while it waits for an answer; a film only shows it, and never throws dice.
 */
interface Film {
  readonly design: ShipDesign;
  /** The film is over, or the player has skipped it. */
  readonly onDone: () => void;
}

/** The halves meet at the station, and one of the two solar wings jams. Ends with the jammed wing. */
export type MeetProps = Film;
/** An astronaut goes out to the wing, or the engines shake it. */
export interface WingProps extends Film {
  readonly answer: 'walk' | 'shake';
  readonly well: boolean;
  /** Key of the astronaut who goes out (src/data/company/astronauts.ts), or null. */
  readonly walker: string | null;
}
/** Everybody lets go. The large tank pushes the ship out of the orbit of the Earth, and falls away. */
export type LeaveProps = Film;
export interface MarsPassProps extends Film {
  /** Closer than planned, for the photo of the rover. */
  readonly near: boolean;
  /** The old rover films the ship as a moving star. Otherwise only the ship looks down. */
  readonly roverSees: boolean;
  readonly rover: string;
}
export interface HomeProps extends Film {
  /** What the player has told Mina: 0 all lights on, 1 off and on again like a wink. Null: no answer. */
  readonly lights: 0 | 1 | null;
  /** It was steered back onto its line, or it came in a little wrong. */
  readonly well: boolean;
  /** Name of the agency. */
  readonly agency: string;
  /** Numbers of the buildings on the land, so that the town looks like the player's. */
  readonly buildings: number;
}
export interface BrakeProps extends Film {
  readonly near: boolean;
  /** The engine coughs: the film waits with this question. Null as soon as it has its answer. */
  readonly question: WayQuestion | null;
  /** What came of it, once answered. */
  readonly answer: WayAnswer | null;
  readonly onAnswer: (key: string) => void;
}
export interface DiveProps extends Film {
  /** From 1. */
  readonly number: number;
  readonly place: Place;
  readonly low: boolean;
  /** 0 to 1, before the dive. */
  readonly health: number;
  /** Chance from 0 to 1 that the memory fails on it. */
  readonly risk: number;
  /** Something happens on the way down. Null if it does not, or as soon as it has its answer. */
  readonly question: Extract<TourQuestion, { ask: 'trouble' }> | null;
  /** What came of it. Null as long as the question is open. */
  readonly dive: Dive | null;
  readonly onAnswer: (key: 'brave' | 'safe') => void;
}
export interface LastDiveProps extends Film {
  readonly last: LastDive;
  readonly health: number;
}
/** The ship falls towards Ganymede, somebody presses the last button, and the signal stops. */
export interface GoodbyeProps extends Film {
  readonly words: LastWords;
  readonly hand: LastHand;
  readonly age: number;
}

/** All of them, loaded only when one is shown. */
export interface EuropaFilms {
  readonly Meet: ComponentType<MeetProps>;
  readonly Wing: ComponentType<WingProps>;
  readonly Leave: ComponentType<LeaveProps>;
  readonly MarsPass: ComponentType<MarsPassProps>;
  readonly Home: ComponentType<HomeProps>;
  readonly Brake: ComponentType<BrakeProps>;
  readonly Dive: ComponentType<DiveProps>;
  readonly LastDive: ComponentType<LastDiveProps>;
  readonly Goodbye: ComponentType<GoodbyeProps>;
}
