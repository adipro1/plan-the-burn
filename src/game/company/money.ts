import { BUILDINGS } from '../../data/company/buildings.ts';
import { BETS } from '../../data/company/bets.ts';
import { START_MONEY } from '../../data/company/missions.ts';
import {
  borrow,
  MOST_CONTRACTS,
  ordinaryContracts,
  rescueContractOpen,
  restOf,
  takeBet,
  takeRescueContract,
} from './contracts.ts';
import { book, schedule, tell, tenth } from './engine.ts';
import type { Change, Handlers } from './engine.ts';
import { crewOf } from './fame.ts';
import { inUse, saleValue, sellBuilding, upkeep } from './land.ts';
import { salaries } from './people.ts';
import { knows, researchCosts } from './research.ts';
import type { Company, Satellite, TeamName } from './state.ts';

const MONTH = 30;
const KEPT_MONTHS = 24;
/**
 * With less than this, not even the simplest satellite with its launch can be paid, so help is
 * possible before the money is gone. Without it, a player with a little money could be stuck.
 */
export const POOR = 2.2;
/** What a rescue contract leaves in the bank: one small satellite and the months it takes. */
const FRESH_START = 3.5;
/** What Toni's aunt puts into the bank after the debt is paid. */
const AUNT = 2;
/** Share of a bet's pay that comes at once, for an agency that has no choice. */
const DARE = 0.4;
/** Share of what a client still owes that comes at once, and what is lost for it. */
const EARLY = { share: 0.5, costs: 0.1 } as const;
/** M that something has to leave in the bank to be a way out at all. */
const ENOUGH = 0.5;

export const startMoney = START_MONEY;

/** Puts the first month's end into the calendar. Called once at the start. */
export function startMonths(company: Company): void {
  schedule(company, company.day + MONTH, 'month');
}

/** What a month costs, whatever happens, M. */
export const fixedCosts = (company: Company): number =>
  salaries(company) + upkeep(company) + researchCosts(company);

/** What the player's own satellites earn in a month, M. */
export const monthlyIncome = (company: Company): number =>
  company.satellites
    .filter((satellite) => satellite.until > company.day)
    .reduce((sum, satellite) => sum + satellite.income, 0);

/** With money for fewer days than this, somebody should say so. */
export const SHORT = 120;
/** M for the launch of a satellite that is being made. */
const NEXT_LAUNCH = 1;

/**
 * Days until the bank is empty if nothing new comes in, with the launches of the satellites that
 * are being made. Null if that is far away.
 */
export function moneyLasts(company: Company): number | null {
  const monthly = fixedCosts(company) - monthlyIncome(company);
  const making = company.crafts.filter(({ stage }) =>
    ['parts', 'assembly', 'ready', 'testing'].includes(stage),
  ).length;
  if (monthly <= 0) return null;
  const days = Math.floor(((company.money - making * NEXT_LAUNCH) / monthly) * MONTH);
  return days < SHORT ? Math.max(0, days) : null;
}

export interface MonthEnd {
  readonly day: number;
  readonly money: number;
}

/** The money at the coming months' ends if the player does nothing new. Contracts are left out. */
export function forecast(company: Company, months = 6): MonthEnd[] {
  const first = company.calendar.find((entry) => entry.type === 'month')?.day;
  if (first === undefined) return [];
  const costs = fixedCosts(company);
  let money = company.money;
  return Array.from({ length: months }, (_, index) => {
    const day = first + index * MONTH;
    money += company.satellites.reduce((sum, s) => sum + earned(s, day), 0) - costs;
    return { day, money };
  });
}

/** Income of a satellite in the month before a day. Its last month counts only in part. */
const earned = (satellite: Satellite, day: number) =>
  satellite.income * Math.min(1, Math.max(0, (satellite.until - (day - MONTH)) / MONTH));

export const moneyHandlers: Handlers = {
  month(company) {
    schedule(company, company.day + MONTH, 'month');
    for (const satellite of company.satellites)
      book(company, 'satellite', earned(satellite, company.day));
    retireSatellites(company);
    book(company, 'salaries', -salaries(company));
    book(company, 'upkeep', -upkeep(company));
    book(company, 'research', -researchCosts(company));
    const oldest = company.day - KEPT_MONTHS * MONTH;
    company.bookings = company.bookings.filter((booking) => booking.day >= oldest);
    checkMoney(company);
  },
};

function retireSatellites(company: Company): void {
  const old = company.satellites.filter((satellite) => satellite.until <= company.day);
  for (const satellite of old) tell(company, 'satellite-retired', { mission: satellite.mission });
  company.satellites = company.satellites.filter((satellite) => satellite.until > company.day);
}

/** To be called after every cost that the player could not refuse. Time stops if money is gone. */
export function checkMoney(company: Company): void {
  if (company.money >= 0 || company.rescue) return;
  company.rescue = true;
  tell(company, 'money-gone', { missing: -company.money }, true);
}

/** To be called after every income: whoever can pay again needs no rescue. */
export function relieve(company: Company): void {
  if (company.money >= 0) company.rescue = false;
}

export type RescueOption =
  /** `gain` is paid at once. */
  | { readonly kind: 'sell'; readonly building: number; readonly gain: number }
  /** Half of the team leaves, or the leader if nobody else is left. `saves` is M a month. */
  | {
      readonly kind: 'let-go';
      readonly team: TeamName;
      readonly people: number;
      readonly saves: number;
    }
  | { readonly kind: 'contract'; readonly gain: number }
  /** Toni's aunt lends it, and gets a part of every pay until she has it back. */
  | { readonly kind: 'aunt'; readonly gain: number }
  /** A crazy client pays a part of a bet at once. */
  | { readonly kind: 'bet'; readonly gain: number; readonly mission: string }
  /** A client pays a part of a signed job now and less in the end. */
  | {
      readonly kind: 'early';
      readonly gain: number;
      readonly contract: number;
      readonly costs: number;
    };

/**
 * The ways out when money is gone or nearly gone. There is always one that takes nothing away: a
 * second rush job while one is still open, if nobody else can help.
 */
export function rescueOptions(company: Company): RescueOption[] {
  if (!company.rescue && company.money >= POOR) return [];
  const options: RescueOption[] = [];
  for (const building of company.buildings)
    if (!inUse(company, building))
      options.push({ kind: 'sell', building: building.id, gain: saleValue(building) });
  for (const team of Object.keys(company.teams) as TeamName[]) {
    const { size, leader } = company.teams[team];
    if (size === 0 && !leader) continue;
    const smaller = { ...company, teams: { ...company.teams, [team]: { size, leader } } };
    letGo(smaller, team);
    options.push({
      kind: 'let-go',
      team,
      people: size > 0 ? Math.ceil(size / 2) : 1,
      saves: salaries(company) - salaries(smaller),
    });
  }
  const friends = helpers(company);
  if (friends.length === 0 || !rescueContractOpen(company))
    options.push({ kind: 'contract', gain: advance(company) });
  return [...options, ...friends];
}

const round = tenth;

/** Everybody who would give money for something that is still to come. */
function helpers(company: Company): RescueOption[] {
  const list: RescueOption[] = [];
  const debt = Math.max(0, -company.money);
  if (!company.aunt) list.push({ kind: 'aunt', gain: round(AUNT + debt) });

  const taken = new Set(company.contracts.map(({ mission }) => mission));
  const bets = BETS.filter(
    ({ key, technologies }) =>
      !taken.has(key) &&
      company.crew?.met[key] === undefined &&
      technologies.every((one) => knows(company, one)),
  );
  const open = company.contracts.some(
    ({ stage, mission }) => stage === 'signed' && mission.startsWith('bet-'),
  );
  // The same one as long as nothing has flown, so that nobody can look for a better one.
  const bet = bets[company.reports.length % Math.max(1, bets.length)];
  if (bet && !open && company.reports.length > 0 && ordinaryContracts(company) < MOST_CONTRACTS)
    list.push({ kind: 'bet', gain: round(bet.pay * DARE), mission: bet.key });

  const [job] = company.contracts
    .filter(({ stage, asked }) => stage === 'signed' && !asked)
    .map(({ id }) => ({ id, rest: rest(company, id) }))
    .toSorted((a, b) => b.rest - a.rest);
  if (job)
    list.push({
      kind: 'early',
      gain: round(job.rest * EARLY.share),
      contract: job.id,
      costs: round(job.rest * EARLY.costs),
    });
  // What does not even pay the debt is no help.
  return list.filter((one) => 'gain' in one && company.money + one.gain >= ENOUGH);
}

function rest(company: Company, id: number): number {
  const contract = company.contracts.find((one) => one.id === id);
  return contract ? restOf(company, contract) : 0;
}

function letGo(company: Company, name: TeamName): void {
  const team = company.teams[name];
  if (team.size > 0) team.size = Math.floor(team.size / 2);
  else team.leader = null;
}

/** Enough to pay the debt and to build one small satellite, with a hall if there is none. */
function advance(company: Company): number {
  const hall = company.buildings.some((b) => b.kind === 'hall') ? 0 : BUILDINGS.hall[1].cost;
  return Math.ceil((FRESH_START + hall - company.money) * 10 - 1e-6) / 10;
}

export function takeRescue(option: RescueOption): Change {
  return (company) => {
    // The offer is looked up again, so an old or invented one cannot be taken.
    const offer = rescueOptions(company).find((other) => sameChoice(other, option));
    if (!offer) return 'rescue-not-possible';
    switch (offer.kind) {
      case 'sell':
        return sellBuilding(offer.building)(company);
      case 'let-go':
        letGo(company, offer.team);
        // The bank waits for the next month's end, because lower costs help only from then on.
        company.rescue = false;
        return null;
      case 'contract':
        takeRescueContract(company, offer.gain);
        relieve(company);
        return null;
      case 'aunt':
        company.aunt = offer.gain;
        book(company, 'rescue', offer.gain);
        relieve(company);
        return null;
      case 'bet': {
        const crew = crewOf(company);
        crew.met[offer.mission] = company.day;
        crew.lastBet = company.day;
        takeBet(company, offer.mission, offer.gain);
        return null;
      }
      case 'early': {
        const at = company.contracts.findIndex(({ id }) => id === offer.contract);
        const contract = company.contracts[at];
        if (!contract) return 'rescue-not-possible';
        company.contracts[at] = { ...contract, pay: contract.pay - offer.costs, asked: true };
        borrow(company, offer.contract, offer.gain);
        relieve(company);
        return null;
      }
    }
  };
}

function sameChoice(a: RescueOption, b: RescueOption): boolean {
  if (a.kind === 'sell') return b.kind === 'sell' && a.building === b.building;
  if (a.kind === 'let-go') return b.kind === 'let-go' && a.team === b.team;
  return a.kind === b.kind;
}
