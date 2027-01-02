import type { Corps } from './astronauts/crew.ts';
import type { CapsuleState } from './rocket/capsule.ts';
import type { MoonMemory } from './rocket/moonwalk.ts';
import type { Ending } from '../../data/company/troubles.ts';
import type { Chapter } from '../../data/company/technologies.ts';
import type { Europa } from './europa/state.ts';
import type { Mars } from './mars/state.ts';
import type { Orbital } from './orbital/state.ts';
import type { Hangar } from './rocket/hangar.ts';

/**
 * The whole agency as plain data. It can be saved as text at any moment, and the same state with
 * the same actions always gives the same result. Money is in millions of credits (M), time in
 * days since the start, mass in kg.
 */
export type Difficulty = 'easy' | 'normal' | 'hard';

export type BuildingKind =
  'office' | 'hall' | 'lab' | 'tests' | 'warehouse' | 'control' | 'station' | 'pad';
export type Level = 1 | 2 | 3;

export interface Building {
  readonly id: number;
  readonly kind: BuildingKind;
  readonly plot: number;
  /** The level that can be used now. 0 while the first one is being built. */
  level: 0 | Level;
  /** Set while builders are at work: the level they build and the day they finish. */
  works: { readonly level: Level; readonly ready: number } | null;
}

export type TeamName = 'engineering' | 'assembly' | 'research' | 'operations';
export interface Leader {
  /** Key of the person in the list of leaders. */
  readonly person: string;
  /** Grows with every mission, from 0 to 1. */
  experience: number;
}
export interface Team {
  leader: Leader | null;
  /** People besides the leader. */
  size: number;
  /** 0 fresh, 1 worn out. Too much work at once makes it rise. */
  tired: number;
}

export type Supplier = 'surplus' | 'budget' | 'standard' | 'premium';
export interface StockItem {
  readonly id: number;
  readonly part: string;
  readonly supplier: Supplier;
  /** What was paid for it. */
  readonly paid: number;
  /** Day of delivery. It can be used from then on. */
  readonly arrives: number;
  delivered: boolean;
  /** The spacecraft it is kept for or built into. */
  craft: number | null;
}

export interface Design {
  readonly id: number;
  name: string;
  readonly body: string;
  /** What sits in each spot of the body. Empty spots are left out. */
  readonly parts: Readonly<Record<string, string>>;
  /** Successful flights of exactly this design. */
  flown: number;
}

/** What stands in the workshop for a job and is not ordered yet. */
export interface Draft {
  readonly body: string;
  readonly parts: Readonly<Record<string, string>>;
  /** Who delivers what, by spot, and `body` for the body. Whatever is not named is standard. */
  readonly suppliers: Readonly<Record<string, Supplier>>;
}

export interface Fault {
  /** Key in the list of faults. */
  readonly kind: string;
  /** The part that has it. */
  readonly part: string;
  /** Chance that it shows in flight. */
  readonly chance: number;
  found: boolean;
}
export type TestKind = 'shaking' | 'vacuum' | 'firing';
/** `hard` goes beyond what a launch does. It finds more, but can break a part that was fine. */
export type TestStrength = 'normal' | 'hard';
/** What a test showed, for the screen on which the player watches it. */
export interface TestResult {
  readonly test: TestKind;
  readonly strength: TestStrength;
  readonly found: readonly { readonly kind: string; readonly part: string }[];
  /** A good part that was too weak for a hard test. */
  readonly broke: string | null;
  /** M that the new parts have cost, and which parts are new. Older saves have neither. */
  readonly bill?: number;
  readonly replaced?: readonly string[];
}
/** A fault that a craft could have. This is what the player's estimate is made of. */
export interface Risk {
  readonly kind: string;
  readonly part: string;
  readonly test: TestKind;
  /** Chance that the finished craft has this fault. */
  readonly likely: number;
  /** Chance that it then shows in flight. */
  readonly chance: number;
}
/** All the dice of one flight, thrown before lift-off. The player's answer is added when it is given. */
export interface FlightPlan {
  /** The hidden fault that shows. */
  readonly fault: Fault | null;
  /** Key in the list of troubles, or null for a quiet flight. */
  readonly trouble: string | null;
  /** The real chance of every answer, and what the crew says. */
  readonly options: readonly {
    readonly key: string;
    readonly chance: number;
    readonly says: number;
  }[];
  readonly dice: number;
  choice: string | null;
  /** What the readings say this time, as a number in the list of signs. Older saves have none. */
  readonly sign?: number;
  /** The part that the trouble is about, and who delivered it. */
  readonly part?: string;
  readonly supplier?: Supplier;
}
export interface Craft {
  readonly id: number;
  readonly design: number;
  readonly contract: number | null;
  stage: 'parts' | 'assembly' | 'ready' | 'testing' | 'waiting' | 'flying' | 'gone';
  /** Day on which the present stage ends, where that is known. */
  until: number | null;
  /** What could be wrong, as it was on the day the team finished. Later changes do not count. */
  risks: Risk[];
  /** The player does not see faults that are not found. */
  faults: Fault[];
  tests: TestKind[];
  /** The tests that were done harder than needed. Older saves have none. */
  hard?: TestKind[];
  lastTest?: TestResult;
  insured: boolean;
  /** Everything spent on it so far, M. */
  cost: number;
  /** Factor on hidden faults from what the crew did while it was made. Missing means 1. */
  care?: number;
  /** The crew painted it pink for a sweet company. */
  pink?: boolean;
  /** Which satellite of a job that needs several this is. */
  leg?: number;
  /** Known from the launch day on. */
  flight?: FlightPlan;
}

export interface Contract {
  readonly id: number;
  /** Key in the list of missions. */
  readonly mission: string;
  readonly client: string;
  readonly pay: number;
  /** Days from signing to the deadline. */
  readonly days: number;
  /** Set when signed. */
  deadline: number | null;
  /** Day on which an offer disappears. */
  readonly offeredUntil: number;
  stage: 'offered' | 'signed' | 'done' | 'failed' | 'gone';
  /** Paid so far, M. */
  paid: number;
  /** Wishes of this client, by their names in the list of twists. Older saves have none. */
  readonly twists?: readonly string[];
  /** M that a loss costs, where the stakes are high. */
  readonly penalty?: number;
  /** The client has agreed to a later date once. There is no second time. */
  extended?: boolean;
  /** A part of the pay came early, because the money was gone. There is no second time. */
  asked?: boolean;
}

export interface ResearchProject {
  readonly technology: string;
  /** Work done and needed, in scientist days. */
  done: number;
  readonly needed: number;
}

/** A satellite in orbit that works for the player. */
export interface Satellite {
  readonly id: number;
  readonly mission: string;
  readonly design: number;
  /** M a month. */
  readonly income: number;
  /** Day on which it stops working. */
  readonly until: number;
}

export type Outcome = 'success' | 'partial' | 'lost';
export interface FlightReport {
  readonly craft: number;
  readonly day: number;
  readonly outcome: Outcome;
  /** What it flew for. Older saves do not say. */
  readonly mission?: string;
  /** Every part of it was second-hand. */
  readonly scrap?: boolean;
  /** It was lost, and nobody had tested it. The clients have heard of that. */
  readonly untested?: boolean;
  /** The fault that decided it, if one did. */
  readonly fault: Fault | null;
  /** The test that would have found it. */
  readonly test: TestKind | null;
  readonly pay: number;
  /** What happened on the way and what was done about it. Older saves do not have these. */
  readonly trouble?: string;
  readonly choice?: string;
  readonly ending?: Ending;
  /** What was broken: a fault of the satellite, or something on the rocket. */
  readonly cause?: string;
  /** Something was really wrong, and the answer saved the flight. */
  readonly saved?: boolean;
  /** It flew on the player's own rocket: the rocket brought it there, or was lost with it. */
  readonly own?: 'arrived' | 'rocket-lost';
  /** Nobody asked the player: the crew gave the answer. */
  readonly alone?: true;
  /** Which satellite of a job that needs several this was, and whether it was the one missing. */
  readonly leg?: number;
  readonly last?: true;
  /** The part that it was about, and who delivered it. */
  readonly part?: string;
  readonly supplier?: Supplier;
  /** Whether the player found the cause of a loss. */
  readonly solved?: 'right' | 'wrong' | 'skipped';
}

/** Something the player should hear about. `stop` ends fast-forward. */
export interface Notice {
  readonly id: number;
  readonly day: number;
  /** Key of the text, with the values that it needs. */
  readonly kind: string;
  readonly values: Readonly<Record<string, string | number>>;
  readonly stop: boolean;
}

/** One entry of the calendar. */
export interface Appointment {
  readonly id: number;
  readonly day: number;
  /** Names the handler, such as `month` or `delivery`. */
  readonly type: string;
  /** The thing that it is about: a building, a craft, a contract. */
  readonly about: number;
}

export type MoneyKind =
  | 'crew'
  | 'contract'
  | 'satellite'
  | 'sale'
  | 'rescue'
  | 'insurance'
  | 'parts'
  | 'launch'
  | 'tests'
  | 'salaries'
  | 'upkeep'
  | 'research'
  | 'building'
  | 'land'
  | 'operations'
  | 'extras'
  | 'goals'
  | 'rockets'
  | 'tax';
export interface Booking {
  readonly day: number;
  readonly kind: MoneyKind;
  /** Income is positive. */
  readonly amount: number;
}

/** A scene in which two people of the crew want different things. */
export interface Moment {
  readonly id: number;
  /** Key in the list of moments. */
  readonly key: string;
  readonly day: number;
  /** Who argues for the first and for the second choice: `toni` or a key of the list of leaders. */
  readonly people: readonly [string, string];
}
/** A choice that has been made, with the end that the dice have given it. */
export interface MomentEnd extends Moment {
  readonly choice: 0 | 1;
  /** Which of its possible ends. */
  readonly end: number;
}
/** Everything about the people that is not a number of a team. */
export interface CrewState {
  /** Day from which on something can happen again. */
  next: number;
  /** Waits for an answer. Time stands still until then. */
  moment: Moment | null;
  /** Something that has just turned out and that the player has not closed yet. */
  told: MomentEnd | null;
  /** Choices whose end is not known yet. */
  open: MomentEnd[];
  /** The day of each moment that has been, by key. */
  met: Record<string, number>;
  /** What people say about the agency: each entry changes the pay of new jobs for a year. */
  fame: { readonly day: number; readonly by: number }[];
  /** Day of the last crazy contract. */
  lastBet: number;
}

export interface Company {
  readonly version: 1;
  readonly name: string;
  readonly difficulty: Difficulty;
  /** Days since the start. */
  day: number;
  /** State of the dice. */
  dice: number;
  nextId: number;
  money: number;
  /** All bookings of the last 24 months, oldest first. */
  bookings: Booking[];
  /** How many plots belong to the player. `ownPlots` says which. */
  plots: number;
  buildings: Building[];
  teams: Record<TeamName, Team>;
  /** People who could be hired as leaders now. */
  applicants: string[];
  stock: StockItem[];
  designs: Design[];
  crafts: Craft[];
  contracts: Contract[];
  technologies: string[];
  research: ResearchProject[];
  satellites: Satellite[];
  reports: FlightReport[];
  /** Missions that were flown with success, by key, in order. */
  achieved: string[];
  /** Set while the money is gone and the player has to choose a rescue. */
  rescue: boolean;
  calendar: Appointment[];
  notices: Notice[];
  /** Things that make life easier, bought once. Older saves have none. */
  extras?: string[];
  /** M that Toni's aunt still gets back. */
  aunt?: number;
  /** Goals of the agency that have been reached, in order. */
  goals?: string[];
  /** What Toni has explained already. Missing in older saves. Read it with `tipsOf`. */
  tips?: string[];
  /** Unfinished satellites by the number of their contract. Older saves have none. */
  drafts?: Record<string, Draft>;
  /** Missing in saves from before the crew had opinions. Read it with `crewOf`. */
  crew?: CrewState;
  /** There was a lab once. It was sold, but what it stood for is still done. */
  hadLab?: boolean;
  /** Time skips that are left. Older saves have none, which means all of them. */
  skips?: number;
  /** The chapter that the player has begun. Missing means the first one. Read it with `chapterOf`. */
  chapter?: Chapter;
  /** Everything about rockets of its own. Missing before chapter 2. Read it with `hangarOf`. */
  hangar?: Hangar;
  /** The people who fly. Missing before chapter 3. */
  astronauts?: Corps;
  /** Whether astronauts can die. Missing means yes. */
  mortal?: boolean;
  /** The crew capsule on the drawing board, and its tests without people. Missing means none. */
  capsule?: CapsuleState;
  /** The own station with people in it. Missing until somebody lives there. */
  orbital?: Orbital;
  /** The first people on the Moon, and what was said there. Missing until then. */
  moonwalk?: MoonMemory;
  /** People from the city who lend money for the pad of the Moon rocket: the day of the last answer. */
  investors?: { readonly day: number; readonly owed: number };
  /** Everything on its way to Mars, and everything there. Missing before chapter 4. */
  mars?: Mars;
  /** The ship to Europa. Missing before chapter 5. */
  europa?: Europa;
}
