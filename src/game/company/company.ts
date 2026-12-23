import { FIRST_PLOTS } from '../../data/company/buildings.ts';
import { contractHandlers, startContracts } from './contracts.ts';
import { advance } from './engine.ts';
import type { Handlers } from './engine.ts';
import { flightHandlers } from './flight.ts';
import { landHandlers } from './land.ts';
import { moneyHandlers, startMoney, startMonths } from './money.ts';
import { peopleHandlers, startPeople } from './people.ts';
import { researchHandlers } from './research.ts';
import { shopHandlers } from './shop.ts';
import type { Company, Difficulty, Team } from './state.ts';
import { workshopHandlers } from './workshop.ts';

/** Everything that can happen in the calendar. */
export const handlers: Handlers = {
  ...landHandlers,
  ...moneyHandlers,
  ...contractHandlers,
  ...peopleHandlers,
  ...researchHandlers,
  ...shopHandlers,
  ...workshopHandlers,
  ...flightHandlers,
};

const team = (): Team => ({ leader: null, size: 0, tired: 0 });

/** A new agency on its first morning: empty land, some money and one job on the table. */
export function startCompany(name: string, difficulty: Difficulty, seed: number): Company {
  const company: Company = {
    version: 1,
    name: name.trim(),
    difficulty,
    day: 0,
    // The dice count in whole numbers of 32 bits.
    dice: seed | 0,
    nextId: 1,
    money: startMoney[difficulty],
    bookings: [],
    plots: FIRST_PLOTS,
    buildings: [],
    teams: { engineering: team(), assembly: team(), research: team(), operations: team() },
    applicants: [],
    stock: [],
    designs: [],
    crafts: [],
    contracts: [],
    technologies: [],
    research: [],
    satellites: [],
    reports: [],
    achieved: [],
    rescue: false,
    calendar: [],
    notices: [],
  };
  startMonths(company);
  startContracts(company);
  startPeople(company);
  return company;
}

/** Lets time pass up to a day, or until something needs the player. */
export const play = (company: Company, until: number): Company => advance(company, until, handlers);
