import type { RocketGoalKey } from '../../../data/company/rockets.ts';
import type { Chapter } from '../../../data/company/technologies.ts';
import type { RocketEnd, RocketFailure } from '../../../sim/rocketAscent.ts';
import type { Company, TestStrength } from '../state.ts';
import type { ReturnPlace } from '../../../sim/boosterReturn.ts';
import type {
  ComebackChoice,
  ComebackEnd,
  ComebackLessons,
  ComebackPlan,
  UsedStage,
} from './comeback.ts';
import type { RocketPlan, StagePlan } from './design.ts';
import type { CapsuleDesign } from './capsule.ts';
import type { CrewPhase } from './crewFlight.ts';
import type { HomeChoice, HomeEnd, HomePlan } from './home.ts';
import type { MoonwalkPhase } from './moonwalk.ts';
import type { MeetChoice, MeetEnd, MeetPlan } from './meet.ts';
import type { MoonChoice, MoonEnd, MoonPlan, MoonSite, MoonStory } from './moon.ts';
import type { EngineLessons, RocketFault, RocketRisk } from './faults.ts';
import type { StandResult } from './stand.ts';

/** A rocket that is being built, stands ready, or is on its way to the pad. */
export interface BuiltRocket {
  readonly id: number;
  name: string;
  readonly plan: RocketPlan;
  goal: RocketGoalKey;
  /** kg */
  payload: number;
  /** Key in the list of rocket jobs, or null for a test flight. */
  job: string | null;
  stage: 'building' | 'ready' | 'firing' | 'rolling' | 'pad';
  /** Day on which the present stage ends, where that is known. */
  until: number | null;
  risks: RocketRisk[];
  /** The player does not see faults that are not found. */
  faults: RocketFault[];
  /** M so far. */
  cost: number;
  /** Its engines were fired on the stand. Older saves have none. */
  firings?: EngineFiring[];
  /** The player has not closed the card of its last firing yet. */
  unread?: true;
  /** The player's own satellite on board, by its number. `payload` counts it. */
  craft?: number;
  /** Strangers who could ride along. They are asked when the building of a rocket for orbit begins. */
  offers?: SeatOffer[];
  /** Strangers who have heard of it and are on their way. The calendar knows when each one comes. */
  late?: SeatOffer[];
  /** Strangers who have paid. `payload` counts them. */
  seats?: SeatOffer[];
  /** What the rocket was called before a passenger gave it a new name. */
  before?: string;
  /** The crew capsule on its top. It stays as it was when the building began. */
  capsule?: CapsuleDesign;
  /** Who has said good morning. They fly, also after the page was loaded again. */
  crew?: string[];
  /** Its first stage has flown before, and stood in the hall since then. */
  used?: HallStage;
  /** Share of the shaking and vacuum faults that the large test centre has found. */
  checked?: number;
}

/** A stranger with a small satellite. The list of strangers and their texts know the key. */
export interface SeatOffer {
  readonly key: string;
  /** kg */
  readonly mass: number;
  /** M. It is paid at once, and paid back if the rocket does not get there. */
  readonly pay: number;
}

/** One firing on the stand, with what the player has to know about it. */
export interface EngineFiring {
  readonly how: TestStrength;
  readonly end: StandResult['end'];
  /** Seconds after ignition when it was over. */
  readonly at: number;
  /** Keys of the faults that were found and mended. */
  readonly found: readonly string[];
  /** Good engines that did not stand the hard firing. */
  readonly broke: boolean;
  /** M and days, with the mending after an explosion. */
  readonly price: number;
  readonly days: number;
}

/** One flight of an own rocket, with everything that is needed to fly exactly the same one again. */
export interface RocketReport {
  readonly id: number;
  readonly day: number;
  readonly name: string;
  readonly plan: RocketPlan;
  readonly goal: RocketGoalKey;
  readonly payload: number;
  readonly job: string | null;
  readonly lean: number;
  /** The faults that showed. The calculation makes everything else from them. */
  readonly failures: readonly RocketFailure[];
  readonly end: RocketEnd;
  /** km */
  readonly highest: number;
  /** It did what it was sent for. */
  readonly success: boolean;
  /** Higher than any own rocket before. */
  readonly record: boolean;
  /** M that came with this flight. What a client had paid before is in `advance`. */
  readonly pay: number;
  readonly cost: number;
  readonly advance?: number;
  /** How often its engines had been on the stand. Older reports do not know it. */
  readonly fired?: number;
  /** The player's own satellite that was on board. Its own report is in the list of the agency. */
  readonly craft?: number;
  /** The strangers that were on board. */
  readonly seats?: readonly SeatOffer[];
  /** M that they got back after a loss. */
  readonly refund?: number;
  /** M that went back to the people who had lent it for the pad. */
  readonly owed?: number;
  /** No room was left: a small triumph. */
  readonly full?: true;
  /** The crew capsule on its top, in the place of a nose. */
  readonly capsule?: CapsuleDesign;
  /** What the player does after the climb. Until its `end` is known, the job is not over. */
  readonly phase?: RocketPhase;
  /** The way back of its first stage. It is over before anything of `phase` begins. */
  readonly back?: ComingBack;
  /** What its first stage had behind it, if it was not new. */
  readonly used?: UsedStage;
  /** The people on board, by their keys. */
  readonly crew?: string[];
}

export interface ComingBack {
  readonly kind: 'comeback';
  readonly plan: ComebackPlan;
  /** What the player has said so far. */
  readonly choice: ComebackChoice;
  readonly end: ComebackEnd | null;
}

export type RocketPhase =
  | {
      readonly kind: 'home';
      readonly plan: HomePlan;
      /** What the player has said so far. */
      readonly choice: HomeChoice;
      readonly end: HomeEnd | null;
    }
  | {
      readonly kind: 'meet';
      readonly plan: MeetPlan;
      /** What the player has said so far, one call after the other. */
      readonly choices: readonly MeetChoice[];
      readonly end: MeetEnd | null;
    }
  | {
      readonly kind: 'moon';
      readonly plan: MoonPlan;
      readonly choices: readonly MoonChoice[];
      readonly end: MoonEnd | null;
    }
  | CrewPhase
  | MoonwalkPhase;

/** A first stage that has come back and waits in the hall. */
export interface HallStage extends UsedStage {
  readonly id: number;
  readonly stage: StagePlan;
}
/** What stands on the Moon, for the wall in the office. */
export interface MoonVisit {
  readonly day: number;
  readonly story: MoonStory;
  readonly site: MoonSite | null;
  /** Degrees that it leans. */
  readonly tilt: number;
}

export interface Hangar {
  /** The rocket on the drawing board, so that nothing is lost when the workshop is closed. */
  draft: { name: string; plan: RocketPlan; job: string | null } | null;
  /** One at a time. */
  rocket: BuiltRocket | null;
  /** The last ones, oldest first. */
  reports: RocketReport[];
  /** What has been learned about each type of engine. */
  engines: Record<string, EngineLessons>;
  /** Successful flights by rocket: its plan as text. */
  flown: Record<string, number>;
  /** km */
  highest: number;
  /** Own rockets that reached an orbit. */
  orbits: number;
  /** Rocket jobs that have been done, by key. */
  jobs: Record<string, number>;
  /** M that clients have already paid for a job that is not done yet, by key. */
  paid?: Record<string, number>;
  /** Day on which a stranger rode along, by key. */
  rode?: Record<string, number>;
  /** The day on which each place for landing first stages can be used, by its name. */
  places?: Partial<Record<ReturnPlace, number>>;
  /** What has been learned about first stages that come back. */
  lessons?: ComebackLessons;
  /** First stages that can fly again, oldest first. */
  stages?: HallStage[];
  /** Everything that has come down on the Moon in one piece or two. */
  moon?: MoonVisit[];
  /** The flight whose card the player has not closed yet. Older saves know none. */
  unread?: number;
}

/** How a rocket is lost. Every other end is a flight that went where its engines took it. */
export const LOST: readonly RocketEnd[] = ['tipped-over', 'exploded', 'broke-up', 'no-liftoff'];

export const chapterOf = (company: Company): Chapter => company.chapter ?? 1;

/** Whether the money is meant for the launch pad: chapter 2 has begun, and there is none yet. */
export const savesForPad = (company: Company): boolean =>
  chapterOf(company) > 1 && company.buildings.every(({ kind }) => kind !== 'pad');

export const hangarOf = (company: Company): Hangar =>
  company.hangar ?? {
    draft: null,
    rocket: null,
    reports: [],
    engines: {},
    flown: {},
    highest: 0,
    orbits: 0,
    jobs: {},
  };
