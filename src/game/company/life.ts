import type { Company, FlightReport } from './state.ts';

/**
 * What the land shows of the agency's story. Everything here follows from the company, so it
 * needs no place in the save: the same company always looks the same.
 */
export const GROWTH = [
  'camp',
  'wall',
  'coffee',
  'garden',
  'dish',
  'rocket',
  'solar',
  'playground',
  'helipad',
  'dome',
  'blimp',
  'ring',
] as const;
export type Growth = (typeof GROWTH)[number];

export interface Life {
  /** Flights that did what they should, and flights that were lost. */
  readonly wins: number;
  readonly losses: number;
  /** Things that stand on the land by now, in the order in which they came. */
  readonly grown: readonly Growth[];
  /** What the next success brings, or null when everything is there. */
  readonly next: Growth | null;
  /** The missions of all finished jobs, the newest last. */
  readonly patches: readonly string[];
  /** Everybody who works here. */
  readonly crew: number;
  readonly cars: number;
  readonly bicycles: number;
  /** People who come to see a launch. */
  readonly guests: number;
  /** The remains of the first lost rocket are on show. */
  readonly wreck: boolean;
  /** Where people are at work right now. */
  readonly work: {
    /** Parts for a satellite are on their way. */
    readonly parts: boolean;
    readonly hall: boolean;
    readonly tests: boolean;
    readonly lab: boolean;
    readonly warehouse: boolean;
  };
  /** 0 when the money is nearly gone, 1 when nobody has to worry. */
  readonly mood: number;
}

export const MOST_GUESTS = 400;
const MOST_CARS = 9;
const MOST_BICYCLES = 8;
/** Friends and family who come to the very first launch. */
const FIRST_GUESTS = 14;
/** M in the bank from which on everybody sleeps well. */
const PLENTY = 6;
/** Days in which a delivery still lies in the open door of the warehouse. */
const UNPACKING = 4;

const count = (reports: readonly FlightReport[], outcome: FlightReport['outcome']) =>
  reports.filter((report) => report.outcome === outcome).length;

export function lifeOf(company: Company): Life {
  const { reports, contracts, satellites, crafts, stock, day, money } = company;
  const wins = count(reports, 'success');
  const losses = count(reports, 'lost');
  const half = count(reports, 'partial');
  const crew = Object.values(company.teams).reduce(
    (sum, team) => sum + team.size + (team.leader ? 1 : 0),
    0,
  );
  const bicycles = Math.min(MOST_BICYCLES, Math.ceil(crew / 3));
  const working = satellites.filter(({ until }) => until > day).length;
  return {
    wins,
    losses,
    grown: GROWTH.slice(0, 1 + wins),
    next: GROWTH[1 + wins] ?? null,
    patches: contracts.filter(({ stage }) => stage === 'done').map(({ mission }) => mission),
    crew,
    cars: Math.min(MOST_CARS, Math.ceil(crew / 4)),
    bicycles,
    // Fame grows faster and faster at first. A loss makes people curious too, but only a little.
    guests: Math.min(
      MOST_GUESTS,
      Math.round(FIRST_GUESTS + 13 * wins ** 1.35 + 6 * half + 5 * losses + 9 * working),
    ),
    wreck: losses > 0,
    work: {
      parts: crafts.some(({ stage }) => stage === 'parts'),
      hall: crafts.some(({ stage }) => stage === 'assembly'),
      tests: crafts.some(({ stage }) => stage === 'testing'),
      lab: company.research.length > 0,
      warehouse: stock.some(({ arrives }) => arrives <= day + 1 && arrives > day - UNPACKING),
    },
    mood: company.rescue ? 0 : Math.min(1, Math.max(0, money / PLENTY)),
  };
}
