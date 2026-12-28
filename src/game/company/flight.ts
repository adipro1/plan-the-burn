import { EFFECTS } from '../../data/company/extras.ts';
import { SKIPS } from '../../data/company/skips.ts';
import { FAULTS } from '../../data/company/faults.ts';
import { findMission } from '../../data/company/missions.ts';
import { PARTS } from '../../data/company/parts.ts';
import { borrow, clientLends, settle } from './contracts.ts';
import { findDesign, sameDesign } from './design.ts';
import type { Plan } from './design.ts';
import { book, newId, schedule, tell } from './engine.ts';
import type { Change, Handlers } from './engine.ts';
import { owns } from './extras.ts';
import { addFame } from './fame.ts';
import { IDLE, crewChoice, endOf, planFlight } from './flightPlan.ts';
import { earnSkips } from './skips.ts';
import { controlRoom, levelOf } from './land.ts';
import { checkMoney, relieve } from './money.ts';
import { learn } from './people.ts';
import { chapterOf, hangarOf } from './rocket/hangar.ts';
import { unload } from './rocket/seats.ts';
import { checkGoals } from './records.ts';
import { knows, useData as shareData } from './research.ts';
import { cents } from './shop.ts';
import type { Company, Craft, Design, FlightPlan, FlightReport, Outcome } from './state.ts';
import { callMayor } from './tax.ts';
import { findCraft, nameOf, readyDay } from './workshop.ts';

/** M for a place on another company's rocket. */
export const LAUNCH_PRICE = 0.8;
/** What the same place costs from chapter 2 on. It is the reason to build a rocket. */
export const LATER_LAUNCH_PRICE = 1;
/** And once the agency has reached orbit alone. The other company calls it the price for rivals. */
export const RIVAL_LAUNCH_PRICE = 1.5;
export const launchPrice = (company: Company): number =>
  chapterOf(company) < 2
    ? LAUNCH_PRICE
    : hangarOf(company).orbits > 0
      ? RIVAL_LAUNCH_PRICE
      : LATER_LAUNCH_PRICE;
/** M for one flight directed from a rented control room. */
export const RENTED_CONTROL = 0.2;
/** Share of the craft's cost that insurance takes, and the share it pays back after a loss. */
export const INSURANCE = { price: 0.08, pays: 0.6 } as const;

/** The shared rocket flies every two weeks, and a craft has to be there some days before. */
const ROCKET_EVERY = 14;
const DAYS_TO_LOAD = 5;
/** What a satellite that works only in part still earns. */
const PARTIAL_INCOME = 0.5;
/** A lost craft has sent some data before the end, so even a failure helps research a little. */
const LOST_DATA = 0.4;
/** Everybody heard that nobody in mission control said a word. */
export const SILENCE_FAME = -0.05;

/** What technologies of chapter 2 do for satellites that the player keeps, as factors. */
export const BETTER_SATELLITES = [
  { knows: 'relay-satellites', income: 1.25, life: 1 },
  { knows: 'sun-tracking-panels', income: 1.25, life: 1 },
  { knows: 'long-life-parts', income: 1, life: 1.5 },
] as const;

/** Everybody also heard when nobody had tested what was lost. */
export const UNTESTED_FAME = -0.1;

/** Day of the next shared rocket that a craft can still catch. */
export function nextRocket(company: Pick<Company, 'day' | 'extras'>): number {
  const [every, load] = owns(company, 'seat')
    ? [EFFECTS.seat.every, EFFECTS.seat.load]
    : [ROCKET_EVERY, DAYS_TO_LOAD];
  return Math.ceil((company.day + load) / every) * every;
}

/** Day on which a satellite that is ordered today flies, without a test and without bad luck. */
export function flightDay(
  company: Company,
  plan: Plan,
  deliveryDays: number,
  deadline: number | null,
): number {
  const day = readyDay(company, plan, deliveryDays, deadline);
  return nextRocket({ ...company, day });
}

export interface LaunchOffer {
  readonly day: number;
  readonly launch: number;
  /** 0 with a mission control of your own. */
  readonly control: number;
  /** Only paid if the player wants it. */
  readonly insurance: number;
  /** What the insurance would pay after a loss. */
  readonly payout: number;
}

export function launchOffer(company: Company, craft: Craft): LaunchOffer {
  const control = levelOf(company, 'control') === 0 ? RENTED_CONTROL : 0;
  const seat = launchPrice(company);
  const insured = craft.cost + seat + control;
  return {
    day: nextRocket(company),
    launch: seat,
    control,
    insurance: cents(insured * INSURANCE.price),
    payout: cents(insured * INSURANCE.pays),
  };
}

/** Sends a finished craft to the next shared rocket. */
export function launch(craftId: number, { insured }: { readonly insured: boolean }): Change {
  return (company) => {
    const craft = findCraft(company, craftId);
    if (!craft) return 'unknown-craft';
    if (craft.stage !== 'ready') return 'craft-not-ready';
    if (craft.contract === null) return 'craft-needs-contract';
    const contract = company.contracts.find((one) => one.id === craft.contract);
    if (contract?.stage !== 'signed') return 'contract-not-signed';
    const flying = company.crafts.filter((c) => c.stage === 'waiting' || c.stage === 'flying');
    if (flying.length >= controlRoom(company)) return 'control-is-busy';
    const offer = launchOffer(company, craft);
    const insurance = insured ? offer.insurance : 0;
    const lent = clientLends(
      company,
      craft.contract,
      offer.launch + offer.control + insurance,
      'launch',
    );
    if (lent === null) return 'not-enough-money';
    borrow(company, craft.contract, lent);

    // Plan B: it leaves the own rocket that it was meant for.
    unload(company, craft.id);
    book(company, 'launch', -offer.launch);
    book(company, 'operations', -offer.control);
    book(company, 'insurance', -insurance);
    craft.cost = cents(craft.cost + offer.launch + offer.control);
    craft.insured = insured;
    craft.stage = 'waiting';
    craft.until = offer.day;
    schedule(company, offer.day, 'flight', craft.id);
    return null;
  };
}

export const flightHandlers: Handlers = {
  flight(company, about) {
    const craft = findCraft(company, about);
    if (craft?.stage !== 'waiting') return;
    // The dice may have been thrown on the evening before, and the player may have answered.
    const plan = craft.flight ?? planFlight(company, craft);
    land(company, craft, plan, plan.choice);
  },
};

/**
 * The end of a satellite that flew on the player's own rocket. Its hidden faults and its troubles in
 * space are the usual ones, and the crew answers them alone, because the player looks after the
 * rocket. If the rocket does not get there, nothing about the satellite matters any more.
 */
export function landOwn(company: Company, craftId: number, arrived: boolean): void {
  const craft = findCraft(company, craftId);
  if (!craft) return;
  const plan = arrived ? planFlight(company, craft, true) : { ...NOTHING_HAPPENED };
  land(company, craft, plan, null, arrived ? 'arrived' : 'rocket-lost');
}
const NOTHING_HAPPENED: FlightPlan = {
  fault: null,
  trouble: null,
  options: [],
  dice: 0,
  choice: null,
};

/** Everything that follows from the result of a flight. */
function land(
  company: Company,
  craft: Craft,
  plan: FlightPlan,
  choice: string | null,
  own?: 'arrived' | 'rocket-lost',
): void {
  const answer = choice ?? crewChoice(plan);
  const end = endOf(plan, answer);
  const { fault, cause: broken, saved, money } = end;
  const lost = own === 'rocket-lost';
  const outcome: Outcome = lost ? 'lost' : end.outcome;
  const ending = lost ? 'silence' : end.ending;
  const mission = company.contracts.find((one) => one.id === craft.contract)?.mission;
  const design = findDesign(company, craft.design);
  craft.stage = 'gone';
  craft.until = null;

  const pay = craft.contract === null ? 0 : settle(company, craft.contract, outcome, craft.leg);
  if (outcome === 'lost' && craft.insured) {
    book(company, 'insurance', cents(craft.cost * INSURANCE.pays));
    relieve(company);
  }
  if (outcome === 'success' && design) proveDesign(company, design);
  if (mission !== undefined) {
    if (outcome === 'lost') shareData(company, mission, LOST_DATA);
    else shareData(company, mission);
    if (outcome !== 'lost' && design) addSatellite(company, design, mission, outcome);
  }
  // Overtime is paid even with the last money, so that no answer is ever closed.
  if (money > 0) book(company, 'operations', -Math.min(money, Math.max(0, company.money)));
  if (plan.trouble !== null && answer === IDLE) addFame(company, SILENCE_FAME);
  const untested =
    outcome === 'lost' && !lost && craft.tests.length === 0 && company.reports.length > 0;
  if (untested) addFame(company, UNTESTED_FAME);
  if (owns(company, 'lookout')) book(company, 'extras', EFFECTS.lookout.tickets);
  learn(company, outcome);
  earnSkips(company, SKIPS.perFlight);
  const items = company.stock.filter((item) => item.craft === craft.id);
  // Older satellites of the milestone do not know their place, but its end is always the end.
  const done =
    craft.leg !== undefined &&
    mission !== undefined &&
    company.contracts.some(({ id, stage }) => id === craft.contract && stage === 'done');
  const scrap = items.length > 0 && items.every(({ supplier }) => supplier === 'surplus');
  company.stock = company.stock.filter((item) => item.craft !== craft.id);

  const test = fault ? (FAULTS[fault.kind]?.test ?? null) : null;
  // The report also makes this fault rarer in later crafts: the workshop counts the reports.
  const story: Partial<FlightReport> = {
    ending,
    ...(plan.trouble !== null && { trouble: plan.trouble, choice: answer }),
    ...(broken !== null && { cause: broken }),
    ...(saved && { saved }),
    ...(plan.trouble !== null && choice === null && { alone: true }),
    ...(own && { own }),
    ...(craft.leg !== undefined && { leg: craft.leg }),
    ...(done && { last: true }),
    ...(mission !== undefined && { mission }),
    ...(scrap && { scrap }),
    ...(untested && { untested }),
    ...(plan.part !== undefined && { part: plan.part }),
    ...(plan.supplier !== undefined && { supplier: plan.supplier }),
  };
  company.reports.push({ craft: craft.id, day: company.day, outcome, fault, test, pay, ...story });
  const cause = fault && test ? { fault: fault.kind, part: fault.part, test } : {};
  const values = { craft: craft.id, design: nameOf(company, craft), pay, ...cause };
  tell(company, `flight-${outcome}`, values, true);
  checkGoals(company);
  callMayor(company);
  checkMoney(company);
}

/** A flight proves a design under every name it was saved with. */
function proveDesign(company: Company, flown: Design): void {
  for (const design of company.designs) if (sameDesign(design, flown)) design.flown += 1;
}

/** Some missions leave a satellite that goes on earning money for the player. */
function addSatellite(company: Company, design: Design, mission: string, outcome: Outcome): void {
  const { ownIncome, lifeDays } = findMission(mission);
  if (ownIncome === null) return;
  // What the lab learned in chapter 2 makes every later satellite better.
  const better = BETTER_SATELLITES.filter(({ knows: one }) => knows(company, one));
  const gain = better.reduce((product, { income }) => product * income, 1);
  const life = better.reduce((product, one) => product * one.life, 1);
  // Better instruments and antennas send data that sells for more.
  const quality = Object.values(design.parts).reduce(
    (product, key) => product * (PARTS[key]?.earns ?? 1),
    1,
  );
  company.satellites.push({
    id: newId(company),
    mission,
    design: design.id,
    income: cents(ownIncome * quality * gain * (outcome === 'partial' ? PARTIAL_INCOME : 1)),
    until: company.day + Math.round(lifeDays * life),
  });
}
