import { EUROPA_JOB_OF, type Half, halfOfJob, HALVES, TIRED } from '../../data/company/europa.ts';
import {
  ageOfMina,
  canDrawShip,
  europaAsks,
  letterOpen,
  nextCall,
  roverSees,
  startDay,
  tourOf,
  wayOf,
} from '../../game/company/europa/agency.ts';
import {
  flyWay,
  roundsOf,
  type WayQuestion,
  type WayState,
} from '../../game/company/europa/voyage.ts';
import { type ShipDesign, weighShip } from '../../game/company/europa/ship.ts';
import type { Europa, LetterKey } from '../../game/company/europa/state.ts';
import {
  type Dive,
  flyTour,
  isPlace,
  type Place,
  planTour,
  type TourState,
} from '../../game/company/europa/tour.ts';
import { driversOf, roverOf } from '../../game/company/mars/agency.ts';
import { needOf } from '../../game/company/mars/way.ts';
import { rocketJobBoard } from '../../game/company/rocket/agency.ts';
import { hangarOf } from '../../game/company/rocket/hangar.ts';
import type { Company } from '../../game/company/state.ts';
import { AFTER_MARS, EUROPA_JOBS } from '../../data/company/europa.ts';

/** `idea`: the lab has to find out something. `busy`: the hall builds something else. */
export type HalfState = 'idea' | 'open' | 'busy' | 'rocket' | 'pad' | 'up';
export interface HalfView {
  readonly half: Half;
  readonly state: HalfState;
  /** For `idea`: its key for `technologyText`, and the day on which it is known if somebody works on it. */
  readonly idea?: {
    readonly key: string;
    readonly readyOn: number | null;
    readonly scientists: number;
  };
}

/** Everything that the room of the ship shows, worked out from the saved game. */
export interface EuropaView {
  readonly europa: Europa;
  readonly day: number;
  readonly agency: string;
  readonly buildings: number;
  /** The good day that is next, or the one on which it left. */
  readonly start: number;
  /** The next day on which the ship calls, or null while nobody knows it. */
  readonly next: number | null;
  readonly draws: boolean;
  readonly halves: readonly HalfView[];
  readonly way: WayState | null;
  readonly tour: TourState | null;
  /** What the ship asks now on its way. `stutter` is asked in the film. */
  readonly asks: WayQuestion | 'go' | null;
  /** No day passes before something here has its answer. */
  readonly waits: boolean;
  readonly letter: LetterKey | null;
  readonly age: number;
  readonly rover: { readonly name: string; readonly sees: boolean };
  /** Who goes out to the wing. */
  readonly walker: string | null;
}

function halfView(company: Company, half: Half): HalfView {
  const job = EUROPA_JOB_OF[half];
  if (company.europa?.up[half] !== undefined) return { half, state: 'up' };
  const { rocket } = hangarOf(company);
  if (halfOfJob(rocket?.job ?? null) === half)
    return { half, state: rocket?.stage === 'building' ? 'rocket' : 'pad' };
  const need = needOf(company, job);
  if (need)
    return {
      half,
      state: 'idea',
      idea: { key: need.idea, readyOn: need.readyOn, scientists: need.scientists },
    };
  const open = rocketJobBoard(company).some(({ key, state }) => key === job && state === 'open');
  return { half, state: open && !rocket ? 'open' : 'busy' };
}

export function europaView(company: Company): EuropaView | null {
  const { europa, day } = company;
  if (!europa) return null;
  // A ship that is still here after the good day has lost that fuel already.
  const late = Math.max(0, day - startDay(company));
  const way =
    europa.stage === 'ready' && europa.plan
      ? flyWay(europa.plan, europa.choices, late)
      : wayOf(company);
  const { call } = europa;
  return {
    europa,
    day,
    agency: company.name,
    buildings: company.buildings.length,
    start: europa.left ?? startDay(company),
    next: nextCall(company),
    draws: canDrawShip(company),
    halves: HALVES.toReversed().map((half) => halfView(company, half)),
    way,
    tour: tourOf(company),
    asks: call === 'go' ? 'go' : call !== null && way?.next?.ask === call ? way.next : null,
    waits: europaAsks(company),
    letter: letterOpen(company),
    age: ageOfMina(company),
    rover: { name: roverOf(company)?.name ?? '', sees: roverSees(company) },
    walker: driversOf(company)[0] ?? null,
  };
}

/** The day on the calendar of `src/sim/europa/way.ts`, for a start on any good day. */
export const wayDay = (start: number, day: number): number => day - start + AFTER_MARS;

/** What the drawing promises: dives with this fuel, and dives that the electronics stand in a row. */
export function promises(design: ShipDesign): { readonly fuel: number; readonly lasts: number } {
  // A tour with average dice says what one dive does to them.
  const plan = planTour(() => 0.5, design, { rounds: 9, health: 1 });
  const first = plan.all[0]?.offers[0];
  const after = flyTour(plan, first ? [first] : []).health;
  return {
    fuel: Math.floor(roundsOf(design)),
    lasts: Math.floor((1 - TIRED) / Math.max(0.01, 1 - after)),
  };
}

/** How many dots stand for its dives. Braking close to Jupiter can leave more than it began with. */
export const dotsOf = (design: ShipDesign, rounds: number): number =>
  Math.floor(Math.max(roundsOf(design), rounds) + 1e-6);

/** kg, M and days of both halves together. */
export function billOfShip(design: ShipDesign) {
  const { mass, cost, days } = weighShip(design);
  const { ship, tank } = EUROPA_JOB_OF;
  const [a, b] = [EUROPA_JOBS[ship], EUROPA_JOBS[tank]];
  return {
    // The lightest drawing is in the weight of the job already.
    mass: (a?.payload ?? 0) + (b?.payload ?? 0) + mass - 200,
    price: (a?.gear?.price ?? 0) + (b?.gear?.price ?? 0) + cost,
    // The hall builds one after the other.
    days: (a?.gear?.days ?? 0) + (b?.gear?.days ?? 0) + days,
  };
}

/** Everything that the film of a dive needs to know from before it, so that it can begin again. */
export interface DiveShot {
  readonly number: number;
  readonly place: Place;
  readonly low: boolean;
  readonly health: number;
  readonly risk: number;
}
/** The dive that waits for an answer in the middle of it. */
export function openDive({ tour }: Europa): DiveShot | null {
  if (!tour) return null;
  const now = flyTour(tour.plan, tour.moves);
  if (now.next?.ask !== 'trouble') return null;
  return shotOf(flyTour(tour.plan, tour.moves.slice(0, -1)), tour.moves.at(-1));
}
export function shotOf(
  { dives, next, health }: TourState,
  place: string | undefined,
): DiveShot | null {
  if (next?.ask !== 'where' || !isPlace(place)) return null;
  return { number: dives.length + 1, place, low: next.low, health, risk: next.risk };
}

/** What became of the finds of each dive. */
export interface Fate {
  /** Points that melted away on it, from what was on board before. */
  readonly melted: number;
  /** The whole memory failed after it. */
  readonly failed: boolean;
  /** Its own finds are at home. */
  safe: boolean;
}
export function fatesOf(dives: readonly Dive[]): readonly Fate[] {
  const fates: Fate[] = [];
  let aboard = 0;
  let waiting: Fate[] = [];
  for (const { trouble, answer, well, found, lost, week } of dives) {
    const melted = trouble === 'hot' && answer === 'brave' && !well ? aboard / 2 : 0;
    const failed = lost > melted + 0.01;
    const fate: Fate = { melted, failed, safe: false };
    fates.push(fate);
    aboard = failed ? 0 : aboard - melted + found;
    waiting = failed ? [] : [...waiting, fate];
    if (week !== 'send') continue;
    for (const one of waiting) one.safe = true;
    [aboard, waiting] = [0, []];
  }
  return fates;
}
