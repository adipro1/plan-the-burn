import { FAULTS } from '../../data/company/faults.ts';
import { CASES, TROUBLES } from '../../data/company/troubles.ts';
import type { Choice, Ending } from '../../data/company/troubles.ts';
import { roll } from './engine.ts';
import type { Change } from './engine.ts';
import { strength } from './people.ts';
import type { Company, Craft, Fault, FlightPlan, Outcome } from './state.ts';

/** The answer that is written down when nobody has given one in time. */
export const IDLE = 'idle';

/** Chance that a hidden fault shows early enough for somebody to do something. */
const SEEN_COMING = 0.8;
/** Without a fault of the satellite: trouble with the rented rocket, or only a fright. */
const ROCKET_TROUBLE = 0.32;
const SCARE = 0.42;
/** How far the luck of the day moves a chance, both ways. */
const LUCK = 0.09;
/** What people in mission control, a passed test and a solved case add to a chance. */
const HELP = { crew: 0.05, test: 0.03, solved: 0.04 } as const;
/** How far off the crew's guess may be. People in mission control guess much better. */
const GUESS = { alone: 0.12, better: 0.75 } as const;
/** Nobody promises more than this while something is wrong. */
const MOST = 0.97;

const clamp = (x: number) => Math.min(MOST, Math.max(0.03, x));

/** How good the people in mission control are, 0 to 1. */
const control = (company: Company) => Math.min(1, strength(company, 'operations'));

/**
 * Throws all the dice of a flight before lift-off, so that a decision can change what happens but
 * loading the game again cannot. The first flight never has any trouble.
 */
export function planFlight(company: Company, craft: Craft): FlightPlan {
  const fault = decidingFault(company, craft);
  const quiet = { fault, trouble: null, options: [], dice: roll(company), choice: null };
  if (company.reports.length === 0) return quiet;
  const trouble = pickTrouble(company, fault);
  const info = trouble === null ? undefined : TROUBLES[trouble];
  if (trouble === null || !info) return quiet;

  const skill = control(company);
  const tested = info.helps ?? (fault ? FAULTS[fault.kind]?.test : undefined);
  const cause = info.cause;
  const help =
    skill * HELP.crew +
    (tested && craft.tests.includes(tested) ? HELP.test : 0) +
    (company.reports.some((one) => one.cause === cause && one.solved === 'right')
      ? HELP.solved
      : 0);
  const off = GUESS.alone * (1 - GUESS.better * skill);
  const options = info.choices.map(({ key, chance }) => {
    // Some answers are certain, and a fright is never dangerous for whoever stays calm.
    const certain = chance === 1;
    const really = certain ? 1 : clamp(chance + help + (roll(company) * 2 - 1) * LUCK);
    const says = really + (roll(company) * 2 - 1) * off;
    const shown = certain && info.from === 'scare' ? 0.95 - roll(company) * 0.12 : says;
    return { key, chance: really, says: certain && info.from !== 'scare' ? 1 : round(shown) };
  });
  return { ...quiet, trouble, options };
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

/** Never the same trouble twice in a row. */
function pickTrouble(company: Company, fault: Fault | null): string | null {
  const last = company.reports.at(-1)?.trouble;
  const fresh = Object.keys(TROUBLES).filter((key) => key !== last);
  if (fault) {
    const key = fresh.find((one) => TROUBLES[one]?.faults?.includes(fault.kind));
    return key !== undefined && roll(company) < SEEN_COMING ? key : null;
  }
  const luck = roll(company);
  const from = luck < ROCKET_TROUBLE ? 'rocket' : luck < ROCKET_TROUBLE + SCARE ? 'scare' : null;
  const fitting = fresh.filter((key) => TROUBLES[key]?.from === from);
  return fitting[Math.floor(roll(company) * fitting.length)] ?? null;
}

const WORTH: Readonly<Record<Outcome, number>> = { success: 1, partial: 0.5, lost: 0 };

/** What the crew does if the player leaves it to them: what they think is best. */
export function crewChoice(plan: FlightPlan): string {
  const info = plan.trouble === null ? undefined : TROUBLES[plan.trouble];
  let best = IDLE;
  let most = -1;
  for (const { key, says } of plan.options) {
    const choice = info?.choices.find((one) => one.key === key);
    if (!choice) continue;
    const worth = says * WORTH[choice.good] + (1 - says) * WORTH[choice.bad];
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
    return { outcome, ending: ENDINGS[outcome], fault, cause: fault?.kind ?? null, saved: false };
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
    saved: well && info.from !== 'scare',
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
    return null;
  };
}
