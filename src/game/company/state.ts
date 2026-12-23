import type { Ending } from '../../data/company/troubles.ts';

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

export type Supplier = 'budget' | 'standard' | 'premium';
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
  insured: boolean;
  /** Everything spent on it so far, M. */
  cost: number;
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
  | 'operations';
export interface Booking {
  readonly day: number;
  readonly kind: MoneyKind;
  /** Income is positive. */
  readonly amount: number;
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
  /** Plots that belong to the player. */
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
}
