import { FAULTS } from '../../data/company/faults.ts';
import { findMission } from '../../data/company/missions.ts';
import { PARTS } from '../../data/company/parts.ts';
import { settle } from './contracts.ts';
import { findDesign, sameDesign } from './design.ts';
import { book, newId, roll, schedule, tell } from './engine.ts';
import type { Change, Handlers } from './engine.ts';
import { controlRoom, levelOf } from './land.ts';
import { relieve } from './money.ts';
import { learn } from './people.ts';
import { useData as shareData } from './research.ts';
import { cents } from './shop.ts';
import type { Company, Craft, Design, Fault, Outcome } from './state.ts';
import { findCraft, nameOf } from './workshop.ts';

/** M for a place on another company's rocket. */
export const LAUNCH_PRICE = 0.8;
/** M for one flight directed from a rented control room. */
export const RENTED_CONTROL = 0.2;
/** Share of the craft's cost that insurance takes, and the share it pays back after a loss. */
export const INSURANCE = { price: 0.12, pays: 0.6 } as const;

/** The shared rocket flies every two weeks, and a craft has to be there some days before. */
const ROCKET_EVERY = 14;
const DAYS_TO_LOAD = 5;
/** What a satellite that works only in part still earns. */
const PARTIAL_INCOME = 0.5;
/** A lost craft has sent some data before the end, so even a failure helps research a little. */
const LOST_DATA = 0.4;

/** Day of the next shared rocket that a craft can still catch. */
export const nextRocket = (company: Company): number =>
  Math.ceil((company.day + DAYS_TO_LOAD) / ROCKET_EVERY) * ROCKET_EVERY;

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
  const insured = craft.cost + LAUNCH_PRICE + control;
  return {
    day: nextRocket(company),
    launch: LAUNCH_PRICE,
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
    if (company.money < offer.launch + offer.control + insurance) return 'not-enough-money';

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
    // Key calls come in here later: the craft then stays in the stage `flying`, time stops for a
    // decision, and `land` runs with the answer. The dice below stay the same.
    land(company, craft, decidingFault(company, craft));
  },
};

/**
 * Throws the dice for every fault that nobody has found. A fault that ends the mission counts
 * more than one that only harms it.
 */
function decidingFault(company: Company, craft: Craft): Fault | null {
  const shown = craft.faults.filter((fault) => !fault.found && roll(company) < fault.chance);
  return shown.find((fault) => FAULTS[fault.kind]?.severity === 'lost') ?? shown[0] ?? null;
}

/** Everything that follows from the result of a flight. */
function land(company: Company, craft: Craft, fault: Fault | null): void {
  const outcome: Outcome = fault === null ? 'success' : (FAULTS[fault.kind]?.severity ?? 'lost');
  const mission = company.contracts.find((one) => one.id === craft.contract)?.mission;
  const design = findDesign(company, craft.design);
  craft.stage = 'gone';
  craft.until = null;

  const pay = craft.contract === null ? 0 : settle(company, craft.contract, outcome);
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
  learn(company, outcome);
  company.stock = company.stock.filter((item) => item.craft !== craft.id);

  const test = fault ? (FAULTS[fault.kind]?.test ?? null) : null;
  // The report also makes this fault rarer in later crafts: the workshop counts the reports.
  company.reports.push({ craft: craft.id, day: company.day, outcome, fault, test, pay });
  const cause = fault && test ? { fault: fault.kind, part: fault.part, test } : {};
  const values = { craft: craft.id, design: nameOf(company, craft), pay, ...cause };
  tell(company, `flight-${outcome}`, values, true);
}

/** A flight proves a design under every name it was saved with. */
function proveDesign(company: Company, flown: Design): void {
  for (const design of company.designs) if (sameDesign(design, flown)) design.flown += 1;
}

/** Some missions leave a satellite that goes on earning money for the player. */
function addSatellite(company: Company, design: Design, mission: string, outcome: Outcome): void {
  const { ownIncome, lifeDays } = findMission(mission);
  if (ownIncome === null) return;
  // Better instruments and antennas send data that sells for more.
  const quality = Object.values(design.parts).reduce(
    (product, key) => product * (PARTS[key]?.earns ?? 1),
    1,
  );
  company.satellites.push({
    id: newId(company),
    mission,
    design: design.id,
    income: cents(ownIncome * quality * (outcome === 'partial' ? PARTIAL_INCOME : 1)),
    until: company.day + lifeDays,
  });
}
