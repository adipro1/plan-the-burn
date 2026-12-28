import { EFFECTS } from '../../data/company/extras.ts';
import { FAULTS } from '../../data/company/faults.ts';
import { findMission } from '../../data/company/missions.ts';
import { PARTS } from '../../data/company/parts.ts';
import { CASES, TROUBLES } from '../../data/company/troubles.ts';
import type { Choice, Ending, Trouble } from '../../data/company/troubles.ts';
import { roll } from './engine.ts';
import type { Change } from './engine.ts';
import { owns } from './extras.ts';
import { perk } from './land.ts';
import { strength } from './people.ts';
import { checkGoals } from './records.ts';
import { SUPPLIERS, itemInfo } from './shop.ts';
import type { Company, Craft, Fault, FlightPlan, Outcome, Supplier } from './state.ts';

/** The answer that is written down when nobody has given one in time. */
export const IDLE = 'idle';

/** Chance that a hidden fault shows early enough for somebody to do something. */
const SEEN_COMING = 0.85;
/** Without a fault of the satellite: trouble with the rented rocket. */
const ROCKET_TROUBLE = 0.15;
/**
 * Chance of trouble that may be nothing: a little always, more with every part that could be bad.
 * Without a test nearly every flight asks a question, and every test makes the next one calmer.
 */
const SCARE = { least: 0.34, each: 0.14, most: 0.78, tested: 0.6 } as const;
/** How far the luck of the day moves a chance, both ways. */
const LUCK = 0.05;
/** What people in mission control, a passed test and a solved case add to a chance. */
const HELP = { crew: 0.1, test: 0.05, solved: 0.05 } as const;
/** Nobody knows a satellite well that has never been tested, so every answer is a worse one. */
const STRANGER = 0.07;
/** How far off the crew's guess may be. People in mission control guess much better. */
const GUESS = { alone: 0.1, better: 0.75 } as const;
/** Nobody promises more than this while something is wrong. */
const MOST = 0.97;

const clamp = (x: number) => Math.min(MOST, Math.max(0.03, x));

/** How good the people in mission control are, 0 to 1. */
const control = (company: Company) => Math.min(1, strength(company, 'operations'));

/** Something on board that trouble can be about. */
interface Suspect {
  readonly part: string;
  readonly supplier: Supplier | undefined;
  readonly place: string;
  /** Average number of faults that such a part brings. */
  readonly weight: number;
}

/** Everything on board, the worse the heavier. */
function onBoard(company: Company, craft: Craft): Suspect[] {
  const items = company.stock
    .filter((item) => item.craft === craft.id)
    .map(({ part, supplier }) => ({
      part,
      supplier,
      place: PARTS[part]?.function ?? 'body',
      weight: (itemInfo(part)?.faults ?? 0.3) * SUPPLIERS[supplier].faults,
    }));
  const mission = company.contracts.find((one) => one.id === craft.contract)?.mission;
  const cargo = mission !== undefined && findMission(mission).delicate !== undefined;
  return cargo
    ? [...items, { part: 'cargo', supplier: undefined, place: 'cargo', weight: 0.8 }]
    : items;
}

/**
 * Throws all the dice of a flight before lift-off, so that a decision can change what happens but
 * loading the game again cannot. The first flight never has any trouble.
 */
export function planFlight(
  company: Company,
  craft: Craft,
  /** It rides on the player's own rocket, so there is no trouble with the rented one. */
  own = false,
): FlightPlan {
  const fault = decidingFault(company, craft);
  const quiet = { fault, trouble: null, options: [], dice: roll(company), choice: null };
  if (company.reports.length === 0) return quiet;
  const board = onBoard(company, craft);
  const picked = pickTrouble(company, craft, fault, board);
  const trouble = own && picked !== null && TROUBLES[picked]?.from === 'rocket' ? null : picked;
  const info = trouble === null ? undefined : TROUBLES[trouble];
  if (trouble === null || !info) return quiet;

  const sign = roll(company) < 0.5 ? 0 : 1;
  const shift = info.signs[sign];
  const skill = control(company);
  const tested = info.helps ?? (fault ? FAULTS[fault.kind]?.test : undefined);
  const cause = info.cause;
  const help =
    (info.from === 'scare' && craft.tests.length === 0 ? -STRANGER : 0) +
    skill * HELP.crew +
    (tested && craft.tests.includes(tested) ? HELP.test : 0) +
    (owns(company, 'simulator') ? EFFECTS.simulator.chance : 0) +
    (perk(company, 'control')?.chance ?? 0) +
    (company.reports.some((one) => one.cause === cause && one.solved === 'right')
      ? HELP.solved
      : 0);
  const eyes = owns(company, 'telescope') ? EFFECTS.telescope.guess : 1;
  const off = GUESS.alone * (1 - GUESS.better * skill) * eyes;
  const options = info.choices.map(({ key, chance }) => {
    // Giving up a part of the result can be certain. Nothing else is.
    if (chance === 1) return { key, chance: 1, says: 1 };
    const really = clamp(chance + (shift[key] ?? 0) + help + (roll(company) * 2 - 1) * LUCK);
    return { key, chance: really, says: round(really + (roll(company) * 2 - 1) * off) };
  });
  const about = fault
    ? { part: fault.part, supplier: board.find(({ part }) => part === fault.part)?.supplier }
    : suspectOf(company, info.parts, board);
  return {
    ...quiet,
    trouble,
    options,
    sign,
    ...(about && { part: about.part, ...(about.supplier && { supplier: about.supplier }) }),
  };
}

/** People guess in steps of five percent. */
const round = (share: number) => Math.min(0.95, Math.max(0.05, Math.round(share * 20) / 20));

/**
 * Throws the dice for every fault that nobody has found. A fault that ends the mission counts
 * more than one that only harms it.
 */
function decidingFault(company: Company, craft: Craft): Fault | null {
  const shown = craft.faults.filter((fault) => !fault.found && roll(company) < fault.chance);
  return shown.find((fault) => FAULTS[fault.kind]?.severity === 'lost') ?? shown[0] ?? null;
}

/** One of several, the heavier ones more often. */
function draw<T>(company: Company, all: readonly T[], weight: (one: T) => number): T | undefined {
  let left = roll(company) * all.reduce((sum, one) => sum + weight(one), 0);
  return all.find((one) => (left -= weight(one)) < 0) ?? all.at(-1);
}

const suspectOf = (company: Company, parts: Trouble['parts'], board: readonly Suspect[]) =>
  parts &&
  draw(
    company,
    board.filter(({ place }) => parts.some((one) => one === place)),
    ({ weight }) => weight,
  );

/** The trouble that this agency has seen least often comes first, so nothing comes back too soon. */
function freshest(company: Company, fitting: readonly string[]): string[] {
  const seen = (key: string) => company.reports.filter(({ trouble }) => trouble === key).length;
  const least = Math.min(...fitting.map(seen));
  const last = company.reports.at(-1)?.trouble;
  return fitting.filter((key) => seen(key) === least && (key !== last || fitting.length === 1));
}

const scareOf = (craft: Craft, board: readonly Suspect[]): number =>
  Math.min(
    SCARE.most,
    (SCARE.least + SCARE.each * board.reduce((sum, { weight }) => sum + weight, 0)) *
      (craft.care ?? 1),
  ) *
  SCARE.tested ** craft.tests.length;

/** Chance that somebody has to decide something on the way. */
export function troubleChance(company: Company, craft: Craft): number {
  if (company.reports.length === 0) return 0;
  return Math.min(1, ROCKET_TROUBLE + scareOf(craft, onBoard(company, craft)));
}

/** The crew takes the better of two answers, so a worse chance costs less than all of it. */
const FELT = 0.72;
/** Share of all trouble with the rocket, and of all scares, that a sensible crew does not solve. */
const UNSOLVED = { rocket: 0.3, scare: 0.12 } as const;
/** What people in mission control, the simulator and passed tests add to a chance on average. */
const helpFor = (company: Company, craft: Craft): number =>
  control(company) * HELP.crew +
  (owns(company, 'simulator') ? EFFECTS.simulator.chance : 0) +
  (perk(company, 'control')?.chance ?? 0) +
  (craft.tests.length > 0 ? HELP.test : 0);
/** Share of the good satellites that trouble on the way still spoils. */
export function spoiledBy(company: Company, craft: Craft): number {
  const help = helpFor(company, craft);
  return (
    ROCKET_TROUBLE * (UNSOLVED.rocket - help) +
    scareOf(craft, onBoard(company, craft)) *
      Math.max(0.03, UNSOLVED.scare - help / 2 + (craft.tests.length === 0 ? STRANGER * FELT : 0))
  );
}
/** What the same people add to the share of bad satellites that still work. */
export const savedMore = (company: Company, craft: Craft): number =>
  SEEN_COMING * helpFor(company, craft);

/** What goes wrong depends on what is on board, who sold it and what was tested. */
function pickTrouble(
  company: Company,
  craft: Craft,
  fault: Fault | null,
  board: readonly Suspect[],
): string | null {
  const keys = Object.keys(TROUBLES);
  if (fault) {
    const fitting = keys.filter((one) => TROUBLES[one]?.faults?.includes(fault.kind));
    if (roll(company) >= SEEN_COMING) return null;
    return draw(company, freshest(company, fitting), () => 1) ?? null;
  }
  const scare = scareOf(craft, board);
  const luck = roll(company);
  if (luck < ROCKET_TROUBLE) {
    const rockets = keys.filter((key) => TROUBLES[key]?.from === 'rocket');
    return draw(company, freshest(company, rockets), () => 1) ?? null;
  }
  if (luck >= ROCKET_TROUBLE + scare) return null;
  // Trouble with a part needs that part on board, and bad parts make it more likely.
  const weightOf = (key: string) => {
    const parts = TROUBLES[key]?.parts;
    if (!parts) return 0.3;
    return board
      .filter(({ place }) => parts.some((one) => one === place))
      .reduce((sum, { weight }) => sum + weight, 0);
  };
  const scares = keys.filter((key) => TROUBLES[key]?.from === 'scare' && weightOf(key) > 0);
  return draw(company, freshest(company, scares), weightOf) ?? null;
}

export const WORTH: Readonly<Record<Outcome, number>> = { success: 1, partial: 0.5, lost: 0 };
/** What 1 M is worth to the crew, as a share of a whole success. */
const PRICE = 0.15;

/** What the crew does if the player leaves it to them: what they think is best. */
export function crewChoice(plan: FlightPlan): string {
  const info = plan.trouble === null ? undefined : TROUBLES[plan.trouble];
  let best = IDLE;
  let most = -1;
  for (const { key, says } of plan.options) {
    const choice = info?.choices.find((one) => one.key === key);
    if (!choice) continue;
    const worth =
      says * WORTH[choice.good] + (1 - says) * WORTH[choice.bad] - (choice.money ?? 0) * PRICE;
    if (worth > most) [best, most] = [key, worth];
  }
  return best;
}

export interface FlightEnd {
  readonly outcome: Outcome;
  readonly ending: Ending;
  /** The fault that decided it, if one did. */
  readonly fault: Fault | null;
  /** What was broken after a loss or a half success: a fault, or something on the rocket. */
  readonly cause: string | null;
  /** The answer worked, although something was really wrong. */
  readonly saved: boolean;
  /** M that the answer cost, whatever came of it. */
  readonly money: number;
}

const ENDINGS: Readonly<Record<Outcome, Ending>> = {
  success: 'signal',
  partial: 'weak',
  lost: 'silence',
};

/** What comes of a flight after an answer. The dice are part of the plan, so it is always the same. */
export function endOf(plan: FlightPlan, answer: string): FlightEnd {
  const { fault, trouble, options, dice } = plan;
  const info = trouble === null ? undefined : TROUBLES[trouble];
  if (!info) {
    const outcome = fault === null ? 'success' : (FAULTS[fault.kind]?.severity ?? 'lost');
    return {
      outcome,
      ending: ENDINGS[outcome],
      fault,
      cause: fault?.kind ?? null,
      saved: false,
      money: 0,
    };
  }
  const chosen: Omit<Choice, 'key'> = info.choices.find((one) => one.key === answer) ?? info.idle;
  const chance = options.find((one) => one.key === answer)?.chance ?? chosen.chance;
  const good = dice < chance;
  const outcome = good ? chosen.good : chosen.bad;
  const ending = outcome === 'lost' ? (chosen.ending ?? 'silence') : ENDINGS[outcome];
  const well = outcome === 'success';
  return {
    outcome,
    ending,
    fault: well ? null : fault,
    cause: well ? null : (fault?.kind ?? info.cause ?? null),
    // Luck is not a rescue.
    saved: well && info.from !== 'scare' && answer !== IDLE,
    money: chosen.money ?? 0,
  };
}

/** Throws the dice of the craft that flies next, if that has not happened yet. */
export function prepareFlight(craftId: number): Change {
  return (company) => {
    const craft = company.crafts.find((one) => one.id === craftId);
    if (craft?.stage !== 'waiting') return 'craft-not-ready';
    craft.flight ??= planFlight(company, craft);
    return null;
  };
}

/** Writes the answer down. The first one counts, also after loading again. */
export function answerTrouble(craftId: number, answer: string): Change {
  return (company) => {
    const craft = company.crafts.find((one) => one.id === craftId);
    if (craft?.stage !== 'waiting' || !craft.flight) return 'craft-not-ready';
    craft.flight.choice ??= answer;
    return null;
  };
}

/** Whether there is something to find out about the last loss. */
export function openCase(company: Company, craftId: number): string | null {
  const report = company.reports.find((one) => one.craft === craftId);
  if (report?.outcome !== 'lost' || report.solved || !report.cause) return null;
  return report.cause in CASES ? report.cause : null;
}

/**
 * The player says which part it was. Whoever is right learns the most from a loss: the fault gets
 * rarer and clients forgive sooner. A wrong guess brings half of that, no guess brings nothing more.
 */
export function solveCase(craftId: number, suspect: string | null): Change {
  return (company) => {
    const cause = openCase(company, craftId);
    const at = company.reports.findIndex((one) => one.craft === craftId);
    const report = company.reports[at];
    if (cause === null || !report) return 'no-case';
    const solved =
      suspect === null ? 'skipped' : CASES[cause]?.guilty === suspect ? 'right' : 'wrong';
    company.reports[at] = { ...report, solved };
    checkGoals(company);
    return null;
  };
}
