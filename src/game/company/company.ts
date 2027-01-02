import { FIRST_PLOTS } from '../../data/company/buildings.ts';
import { astronautHandlers } from './astronauts/train.ts';
import { contractHandlers, startContracts } from './contracts.ts';
import { crewHandlers, passCrewWeek } from './crew.ts';
import { advance } from './engine.ts';
import type { Handlers } from './engine.ts';
import { europaHandlers } from './europa/agency.ts';
import { marsHandlers } from './mars/agency.ts';
import { flightHandlers } from './flight.ts';
import { landHandlers } from './land.ts';
import { moneyHandlers, startMoney, startMonths } from './money.ts';
import { orbitalHandlers } from './orbital/station.ts';
import { touristHandlers } from './orbital/tourists.ts';
import { peopleHandlers, startPeople } from './people.ts';
import { researchHandlers } from './research.ts';
import { rocketHandlers } from './rocket/agency.ts';
import { shopHandlers } from './shop.ts';
import type { Company, Difficulty, Team } from './state.ts';
import { taxHandlers } from './tax.ts';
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
  ...rocketHandlers,
  ...astronautHandlers,
  ...orbitalHandlers,
  ...touristHandlers,
  ...marsHandlers,
  ...europaHandlers,
  ...crewHandlers,
  ...taxHandlers,
  week(company, about) {
    peopleHandlers['week']?.(company, about);
    passCrewWeek(company);
  },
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
    tips: [],
  };
  startMonths(company);
  startContracts(company);
  startPeople(company);
  return company;
}

/** Lets time pass up to a day, or until something needs the player. */
export const play = (company: Company, until: number): Company => advance(company, until, handlers);

/** The craft that flies today or on the next day of the calendar that has a launch. */
export function nextFlight(company: Company): { craft: number; day: number } | null {
  const entry = company.calendar.find(({ type }) => type === 'flight');
  return entry ? { craft: entry.about, day: entry.day } : null;
}

/**
 * Lets the launch day pass. The result is only known afterwards, so the game can show the flight
 * first. Null means that something else, such as empty accounts, has to be solved before.
 */
export function flyNext(company: Company): Company | null {
  const flight = nextFlight(company);
  if (!flight) return null;
  let now = company;
  // Other things may stop the clock on the same day.
  for (let i = 0; i < 20 && !now.rescue; i++) {
    now = play(now, flight.day);
    if (now.reports.some((report) => report.craft === flight.craft)) return now;
  }
  return null;
}
