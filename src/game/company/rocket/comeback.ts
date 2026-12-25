import {
  COMEBACK_FAULTS,
  COMEBACK_KITS,
  type ComebackFault,
  LANDING_PLACES,
  LEGS,
  REPAIRS,
  REUSE,
} from '../../../data/company/comeback.ts';
import { ENGINES, WIDTHS } from '../../../data/company/rockets.ts';
import type { RocketGoalKey } from '../../../data/company/rockets.ts';
import {
  type ReturnFlight,
  type ReturnLuck,
  type ReturnOrders,
  type ReturnPlace,
  type ReturnStage,
  type ReturnStart,
  type Touchdown,
  flyBack,
  keepFor,
  orderReturn,
  staysUp,
} from '../../../sim/boosterReturn.ts';
import type { RocketBody, RocketFlight, RocketGoal } from '../../../sim/rocketAscent.ts';
import { flyRocket } from '../../../sim/rocketAscent.ts';
import { mostPayload, planLean } from '../../../sim/rocketSearch.ts';
import { type RocketPlan, bodyOf, goalOf, kitOf, tankOf, thrownAway } from './design.ts';
export { kitOf } from './design.ts';
import type { Dice } from './faults.ts';

/**
 * First stages that come back. What is hidden, what the player decides, and what comes of it, in
 * the same form as home.ts and meet.ts: all dice are thrown when the plan is made, and after that
 * the flight is calculated from the plan and the calls.
 */

/** What the agency has learned from trying. Missing means that nobody has tried yet. */
export interface ComebackLessons {
  readonly tries: number;
  readonly landed: number;
  /** Faults that were understood, and so hardly come back. */
  readonly seen: readonly ComebackFault[];
}
export const NO_TRIES: ComebackLessons = { tries: 0, landed: 0, seen: [] };

/** How well the computer has it under control, 0 to 1. */
export const gripAfter = ({ tries }: ComebackLessons): number => 1 - 0.85 * 0.7 ** tries;

export type ComebackSea = 'calm' | 'swell' | 'rough';
export type ComebackSign = 'green' | ComebackFault;

export interface ComebackPlan {
  /** The stage as it let go, and where and how fast that was. */
  readonly stage: ReturnStage;
  readonly start: ReturnStart;
  /** Where it has enough propellant to go. The first one is the plan. */
  readonly places: readonly ReturnPlace[];
  /** m/s along its way, as measured at both places. */
  readonly wind: Readonly<Record<ReturnPlace, number>>;
  readonly sea: ComebackSea;
  /** What Mission Control sees on the way down. It can be wrong. */
  readonly sign: ComebackSign;
  /** What is really there. */
  readonly fault: ComebackFault | null;
  /** How bad it is, 0 to 1. */
  readonly how: number;
  readonly luck: ReturnLuck;
  /** Lean of the deck when it arrives, rad. */
  readonly slope: number;
  /** M that a new stage costs. */
  readonly worth: number;
}

export type ComebackEndCall = 'land' | 'aside';
/** What the player has said so far. Nothing said means what happens by itself. */
export interface ComebackChoice {
  readonly place?: ReturnPlace;
  readonly end?: ComebackEndCall;
}

export type ComebackQuestion =
  | {
      readonly ask: 'place';
      readonly options: readonly {
        readonly key: ReturnPlace;
        /** Share of the propellant that would be left at the landing. */
        readonly spare: number;
        /** m/s, and the most that it could stand there. */
        readonly wind: number;
        readonly stands: number;
      }[];
    }
  | {
      readonly ask: 'end';
      readonly place: ReturnPlace;
      readonly sign: ComebackSign;
      readonly sea: ComebackSea;
      readonly wind: number;
      readonly stands: number;
      /** M at stake: the stage, and mending the place. */
      readonly worth: number;
      readonly repair: number;
      readonly days: number;
    };

export type ComebackStory =
  /** Good ends: in the middle, or on the grass beside the field. */
  | 'landed'
  | 'grass'
  /** It stands, but its legs are crushed. */
  | 'hard'
  /** Bad ones. */
  | 'tipped'
  | 'leg'
  | 'fast'
  | 'dark'
  | 'dry'
  | 'missed'
  | 'burnt'
  /** The player gave it up to save the place. */
  | 'aside';

/** What decided it. `clumsy` is a computer that has not learned enough yet. */
export type ComebackCause = ComebackFault | 'wind' | 'sea' | 'dry' | 'clumsy' | 'call' | null;

export interface ComebackEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  readonly story: ComebackStory;
  readonly cause: ComebackCause;
  readonly choice: ComebackChoice;
  readonly place: ReturnPlace;
  readonly touchdown: Touchdown;
  /** kg */
  readonly left: number;
  /** M and days for the place. 0 when it is whole. */
  readonly repair: { readonly price: number; readonly days: number };
}

/** A stage that stands in the hall and can fly again. */
export interface UsedStage {
  readonly flights: number;
  /** Flights since the last overhaul. */
  readonly since: number;
  /** Its legs were crushed at the last landing. */
  readonly bent?: true;
}

const DEGREE = Math.PI / 180;
/** Lean of the deck and speed with which it comes up, at their worst. */
const SEAS: Readonly<Record<ComebackSea, { readonly slope: number; readonly heave: number }>> = {
  calm: { slope: 0.7 * DEGREE, heave: 0.3 },
  swell: { slope: 2 * DEGREE, heave: 0.9 },
  rough: { slope: 4.5 * DEGREE, heave: 1.9 },
};
/** A sign is right so often. */
const HONEST = 0.88;
/** Chance of a fault on the first try, and what every try makes of it. */
const FAULTY = 0.85;
const LEARNS = 0.8;
/** Of a fault that was understood, so much is left. */
const KNOWN = 0.08;

const tenth = (x: number) => Math.round(x * 10) / 10;
const cents = (amount: number) => Math.round(amount * 100) / 100;

/** M for a new first stage with everything that comes back with it. */
export function priceOfFirst(plan: RocketPlan): number {
  const first = plan.stages[0];
  if (!first) return 0;
  const width = WIDTHS[first.width];
  return cents(
    first.count * (ENGINES[first.engine]?.price ?? 0) +
      width.basePrice +
      tankOf(first).volume * width.tankPrice +
      (plan.stages.length > 1 ? width.joint.price : 0) +
      kitOf(plan).price,
  );
}

/** The rocket with legs and fins, that keeps so many kg of propellant for the way back. */
export function bodyThatReturns(plan: RocketPlan, payload: number, kept: number): RocketBody {
  return bodyOf({ ...plan, back: { kept, places: [] } }, payload);
}

/** Its first stage alone, as it comes back. */
export function stageThatReturns(plan: RocketPlan, kept: number): ReturnStage {
  const first = bodyOf(thrownAway(plan), 0).stages[0];
  if (!first) throw new Error('A rocket needs a stage.');
  const kit = kitOf(plan);
  return {
    mass: first.dryMass + kit.mass,
    propellant: kept,
    engines: first.engines,
    thrust: first.thrust,
    seaThrust: first.seaThrust,
    isp: first.isp,
    leastThrottle: first.leastThrottle,
    length: first.length,
    width: WIDTHS[plan.stages[0]?.width ?? 'slim'].across,
    // Empty tanks weigh little and engines a lot, so it stands well.
    middle: first.length * 0.34,
    foot: kit.foot,
  };
}

/** Where and how fast the first stage lets go. Null if it never does. */
export function startOfReturn(flight: RocketFlight, goal: RocketGoal): ReturnStart | null {
  const parted = flight.events.find(({ kind, stage }) => kind === 'separation' && stage === 1);
  const after =
    parted && flight.samples.find(({ t, stage }) => stage === 1 && t >= parted.t - 1e-6);
  if (!after) return null;
  const { t, x, y, vx, vy } = after;
  return {
    t,
    x,
    y,
    vx,
    vy,
    latitude: goal.latitude,
    ...(goal.polar === true && { polar: true }),
  };
}

export interface ReturningRocket {
  readonly body: RocketBody;
  readonly lean: number;
  /** kg that the first stage keeps. */
  readonly kept: number;
  readonly stage: ReturnStage;
  readonly start: ReturnStart;
  /** m/s left at the goal, or missing. */
  readonly margin: number;
}

/**
 * Works out how much propellant the first stage has to keep to reach this place, and what the climb
 * looks like then. Null if this rocket cannot do it: one stage only, or too weak.
 */
export function rocketThatReturns(
  plan: RocketPlan,
  payload: number,
  goal: RocketGoalKey,
  place: ReturnPlace,
): ReturningRocket | null {
  if (plan.stages.length < 2 || plan.booster) return null;
  const target = goalOf(goal);
  const full = tankOf(
    plan.stages[0] ?? { engine: '', count: 0, width: 'slim', tank: 0 },
  ).propellant;
  // More propellant kept means a slower stage that needs less of it, so the answer lies between.
  let low = 0;
  let high = full * 0.5;
  let kept = full * (place === 'field' ? 0.22 : 0.08);
  let lean: number | undefined;
  let found: ReturningRocket | null = null;
  for (let i = 0; i < 9; i++) {
    const body = bodyThatReturns(plan, payload, kept);
    lean = planLean(body, target, lean).lean;
    const flight = flyRocket(body, target, lean, { record: true });
    const start = startOfReturn(flight, target);
    if (!start) return found;
    const stage = stageThatReturns(plan, kept);
    const needs = keepFor(stage, start, place) ?? Infinity;
    if (needs <= kept) {
      high = kept;
      found = { body, lean, kept, stage, start, margin: flight.margin };
      if (needs > kept * 0.95) return found;
    } else low = kept;
    if (high - low < 0.03 * high) return found;
    const guess = needs < Infinity ? kept + (needs - kept) * 0.55 : 0;
    kept = guess > low && guess < high ? guess : (low + high) / 2;
  }
  return found;
}

/**
 * The same rocket with a first stage that comes back, for this payload and this orbit. With enough
 * propellant for the way to the coast it can still choose the ship on the way down. Without any
 * place that it can reach, `places` is empty.
 */
export function comesBack(
  plan: RocketPlan,
  payload: number,
  goal: RocketGoalKey,
  owned: readonly ReturnPlace[],
): RocketPlan {
  const reach = (place: ReturnPlace): RocketPlan | null => {
    const found = owned.includes(place) ? rocketThatReturns(plan, payload, goal, place) : null;
    if (!found || !(found.margin >= 0)) return null;
    // The ship is on the way, so whatever reaches the coast reaches the ship as well.
    const places = place === 'field' ? owned.toSorted(coastFirst) : [place];
    return { ...plan, back: { kept: Math.ceil(found.kept), places } };
  };
  return reach('field') ?? reach('ship') ?? { ...plan, back: { kept: 0, places: [] } };
}
const coastFirst = (a: ReturnPlace) => (a === 'field' ? -1 : 1);

/** What coming back costs, in kg of payload. 0 where this rocket cannot do it. */
export function payloadsOf(plan: RocketPlan, goal: RocketGoalKey) {
  const target = goalOf(goal);
  const thrown = mostPayload(bodyOf(thrownAway(plan), 0), target);
  const back = (place: ReturnPlace) => {
    let payload = thrown * (place === 'field' ? 0.55 : 0.75);
    for (let i = 0; i < 2; i++) {
      const rocket = rocketThatReturns(plan, payload, goal, place);
      if (!rocket) return 0;
      payload = mostPayload(bodyThatReturns(plan, 0, rocket.kept), target);
    }
    return payload;
  };
  return { thrown, ship: back('ship'), field: back('field') };
}

/** A rocket that was made for coming back: many engines, of which one is weak enough to land on. */
export const COMING_BACK: RocketPlan = {
  stages: [
    { engine: 'gannet', count: 4, width: 'wide', tank: 15 },
    { engine: 'petrel', count: 2, width: 'wide', tank: 6 },
  ],
  booster: null,
  fins: false,
  nose: 'large-fairing',
};

/** A number around 0, mostly within 1, from two dice. */
const swing = (a: number, b: number) => a + b - 1;

/** Everything that is hidden, in one go. Always the same number of dice. */
export function planComeback(
  dice: Dice,
  { stage, start, places, worth }: Pick<ComebackPlan, 'stage' | 'start' | 'places' | 'worth'>,
  lessons: ComebackLessons = NO_TRIES,
): ComebackPlan {
  const [kind, which, honest, how] = [dice(), dice(), dice(), dice()];
  const [w1, w2, w3, high, gust] = [dice(), dice(), dice(), dice(), dice()];
  const [sea, up, slope] = [dice(), dice(), dice()];
  const [l1, l2, b1, b2, d1, d2] = [dice(), dice(), dice(), dice(), dice(), dice()];
  const grip = gripAfter(lessons);
  const clumsy = 1 - grip;
  // Which fault it would be, and whether somebody has already understood it.
  let fault: ComebackFault | null = null;
  let sum = 0;
  for (const [key, share] of Object.entries(COMEBACK_FAULTS) as [ComebackFault, number][]) {
    if (which >= sum && which < sum + share) fault = key;
    sum += share;
  }
  const chance =
    FAULTY * LEARNS ** lessons.tries * (fault !== null && lessons.seen.includes(fault) ? KNOWN : 1);
  if (kind >= chance) fault = null;
  const water: ComebackSea = sea < 0.5 ? 'calm' : sea < 0.82 ? 'swell' : 'rough';
  return {
    stage,
    start,
    places,
    worth,
    wind: {
      field: tenth((w1 < 0.5 ? -1 : 1) * (1 + 12 * w2 ** 1.6)),
      ship: tenth(
        (w1 < 0.5 ? 1 : -1) *
          (2 + 9 * w3 ** 1.4 + (water === 'rough' ? 5 : water === 'swell' ? 2 : 0)),
      ),
    },
    sea: water,
    sign: fault !== null && honest < HONEST ? fault : 'green',
    fault,
    how,
    luck: {
      wind: 0,
      high: swing(high, w3) * 30,
      gust: swing(gust, how) * 4,
      late: Math.abs(swing(l1, l2)) * (0.06 + 0.75 * clumsy),
      dark: fault === 'spark',
      sticky: fault === 'valve' ? 0.9 + 1.4 * how : 0.02 + 0.12 * clumsy,
      stiff: fault === 'fins' ? 4 + 7 * how : 0,
      bias: swing(b1, b2) * (0.12 + 5.5 * clumsy),
      drift: swing(d1, d2) * (2 + 36 * clumsy),
      heave: swing(up, l2) * SEAS[water].heave,
      grip,
      aside: 0,
    },
    slope: (slope * 2 - 1) * SEAS[water].slope,
  };
}

const ordersOf = new WeakMap<ComebackPlan, Map<ReturnPlace, ReturnOrders | null>>();
/** The orders for a place. They are the same every time, so they are worked out once. */
export function ordersFor(plan: ComebackPlan, place: ReturnPlace): ReturnOrders {
  const known = ordersOf.get(plan) ?? new Map<ReturnPlace, ReturnOrders | null>();
  ordersOf.set(plan, known);
  if (!known.has(place)) known.set(place, orderReturn(plan.stage, plan.start, place));
  const orders = known.get(place) ?? orderReturn(plan.stage, plan.start, 'ship');
  if (!orders) throw new Error('A stage always comes down somewhere.');
  return orders;
}

const placeOf = (plan: ComebackPlan, choice: ComebackChoice): ReturnPlace =>
  choice.place ?? plan.places[0] ?? 'ship';
/** m beside the place, where only water or grass is. */
const BESIDE = 60;

/** The flight as it really happens. */
export function flightBack(
  plan: ComebackPlan,
  choice: ComebackChoice,
  record = false,
): ReturnFlight {
  const place = placeOf(plan, choice);
  const luck: ReturnLuck = {
    ...plan.luck,
    wind: plan.wind[place],
    // A gust is a share of the wind that blows anyway.
    gust: plan.luck.gust * (0.3 + Math.abs(plan.wind[place]) / 6),
    heave: place === 'ship' ? plan.luck.heave : 0,
    aside: choice.end === 'aside' ? BESIDE : 0,
  };
  return flyBack(plan.stage, plan.start, ordersFor(plan, place), luck, record);
}

/** m/s of steady wind that the stage would stand at a place, with everything else as it should be. */
export function windItStands(plan: ComebackPlan, place: ReturnPlace): number {
  const orders = ordersFor(plan, place);
  const way = Math.sign(plan.wind[place]) || 1;
  const slope = place === 'ship' ? SEAS[plan.sea].slope : 0;
  const holds = (wind: number) => {
    const { touchdown } = flyBack(plan.stage, plan.start, orders, {
      ...plan.luck,
      wind: wind * way,
      high: 0,
      gust: (0.3 + wind / 6) * 2 * way,
      late: 0,
      dark: false,
      sticky: 0.05,
      stiff: 0,
      bias: 0,
      drift: 0,
      heave: 0,
    });
    return (
      touchdown.sinks < LEGS.breaks &&
      Math.abs(touchdown.miss) < LANDING_PLACES[place].reach &&
      staysUp(plan.stage, touchdown, slope)
    );
  };
  let [low, high] = [2, 26];
  for (let i = 0; i < 5; i++) {
    const middle = (low + high) / 2;
    if (holds(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/** The next call the player has to make, or null when there is none any more. */
export function comebackChoices(
  plan: ComebackPlan,
  soFar: ComebackChoice = {},
): ComebackQuestion | null {
  if (!soFar.place && plan.places.length > 1)
    return {
      ask: 'place',
      options: plan.places.map((key) => {
        const { left } = flyBack(plan.stage, plan.start, ordersFor(plan, key));
        return {
          key,
          spare: left / plan.stage.propellant,
          wind: Math.abs(plan.wind[key]),
          stands: windItStands(plan, key),
        };
      }),
    };
  if (soFar.end || flightBack(plan, soFar).end === 'burnt') return null;
  const place = placeOf(plan, soFar);
  return {
    ask: 'end',
    place,
    sign: plan.sign,
    sea: plan.sea,
    wind: Math.abs(plan.wind[place]),
    stands: windItStands(plan, place),
    worth: plan.worth,
    repair: REPAIRS[place].price,
    days: REPAIRS[place].days,
  };
}

/** What comes of it. */
export function endComeback(plan: ComebackPlan, choice: ComebackChoice): ComebackEnd {
  const place = placeOf(plan, choice);
  const flight = flightBack(plan, choice);
  const { touchdown } = flight;
  const { reach } = LANDING_PLACES[place];
  const story = storyOf();
  const good = story === 'landed' || story === 'grass';
  const hurts = story === 'tipped' || story === 'leg' || HITS.has(story);
  const hits = hurts && Math.abs(touchdown.miss) < reach + 6;
  return {
    outcome: good ? 'success' : story === 'hard' ? 'partial' : 'lost',
    story,
    cause: good ? null : causeOf(),
    choice,
    place,
    touchdown,
    left: flight.left,
    repair: hits ? REPAIRS[place] : { price: 0, days: 0 },
  };

  function storyOf(): ComebackStory {
    if (flight.end === 'burnt') return 'burnt';
    if (choice.end === 'aside') return 'aside';
    const { sinks, miss } = touchdown;
    if (sinks > LEGS.breaks) return plan.luck.dark ? 'dark' : flight.dry ? 'dry' : 'fast';
    if (place === 'ship' && Math.abs(miss) > reach) return 'missed';
    if (plan.fault === 'leg') return 'leg';
    if (!staysUp(plan.stage, touchdown, place === 'ship' ? plan.slope : 0)) return 'tipped';
    if (sinks > LEGS.holds) return 'hard';
    return Math.abs(miss) > reach ? 'grass' : 'landed';
  }
  /** Whatever would have made it a good landing, had it not been there. */
  function causeOf(): ComebackCause {
    if (story === 'aside') return 'call';
    if (flight.dry || story === 'burnt') return 'dry';
    if (story === 'dark') return 'spark';
    if (story === 'leg') return 'leg';
    const without = (change: Partial<ComebackPlan>, still: Partial<ReturnLuck> = {}) => {
      const other = { ...plan, ...change, luck: { ...plan.luck, ...still } };
      ordersOf.set(other, ordersOf.get(plan) ?? new Map<ReturnPlace, ReturnOrders | null>());
      const then = flightBack(other, choice).touchdown;
      return (
        then.sinks <= LEGS.holds &&
        Math.abs(then.miss) <= reach &&
        staysUp(plan.stage, then, place === 'ship' ? other.slope : 0)
      );
    };
    if (plan.fault === 'fins' && without({}, { stiff: 0 })) return 'fins';
    if (plan.fault === 'valve' && without({}, { sticky: 0.05 })) return 'valve';
    if (place === 'ship' && without({ slope: 0 }, { heave: 0 })) return 'sea';
    if (without({ wind: { ship: 0, field: 0 } }, { gust: 0 })) return 'wind';
    return plan.fault === 'fins' || plan.fault === 'valve' ? plan.fault : 'clumsy';
  }
}
const HITS: ReadonlySet<ComebackStory> = new Set(['fast', 'dark', 'dry']);

/** What the agency knows afterwards. Every try teaches, whatever comes of it. */
export function learnFrom(
  lessons: ComebackLessons,
  plan: ComebackPlan,
  { outcome }: ComebackEnd,
): ComebackLessons {
  const { fault } = plan;
  return {
    tries: lessons.tries + 1,
    landed: lessons.landed + (outcome === 'lost' ? 0 : 1),
    seen: fault === null || lessons.seen.includes(fault) ? lessons.seen : [...lessons.seen, fault],
  };
}

/** The stage in the hall after its landing, or null when nothing of it is left. */
export function stageAfter(
  before: UsedStage | null,
  { outcome }: Pick<ComebackEnd, 'outcome'>,
): UsedStage | null {
  if (outcome === 'lost') return null;
  const flights = (before?.flights ?? 0) + 1;
  const since = (before?.since ?? 0) + 1;
  // A hard landing counts twice.
  return outcome === 'partial' ? { flights, since: since + 1, bent: true } : { flights, since };
}

/** M and days until it can fly again. An overhaul makes it nearly new. */
export function readyAgain(plan: RocketPlan, stage: UsedStage, overhaul: boolean) {
  const worth = priceOfFirst(plan);
  const { check, overhaul: large } = REUSE;
  const legs = stage.bent ? kitOf(plan).legs.price : 0;
  const more = Math.max(0, stage.since - 1);
  return overhaul
    ? { price: cents(worth * large.price + legs), days: large.days }
    : {
        price: cents(worth * (check.price + check.more * more) + legs),
        days: check.days + check.longer * more,
      };
}
export const overhauled = ({ flights }: UsedStage): UsedStage => ({ flights, since: 0 });

/** Factor on the hidden faults of a stage that has flown before. The hall takes it as `care`. */
export const riskOfUse = ({ since }: UsedStage): number => 1 + REUSE.risk * since ** 1.5;
export const tooOld = ({ flights }: UsedStage): boolean => flights >= REUSE.most;
