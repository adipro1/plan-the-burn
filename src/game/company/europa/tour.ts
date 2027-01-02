import { ENOUGH, PROOF, ROUND_DAYS, TIRED } from '../../../data/company/europa.ts';
import type { Dice } from '../rocket/faults.ts';
import { ARMOUR, type ShipDesign, type ShipTool } from './ship.ts';

/**
 * The dives past Europa. What the ship finds lies in its memory, and only counts at home. Between
 * two dives there is time for one thing: send, rest or aim. Everything hidden is thrown at the
 * start, so the tour is a function of its plan and the moves of the player.
 */

export type PlaceKind = 'crack' | 'broken' | 'plain';
/** Real places on Europa, with their latitude and longitude to the east, degrees. */
export const PLACES = {
  rhadamanthys: { kind: 'crack', at: [18, 160] },
  agenor: { kind: 'crack', at: [-43, 150] },
  minos: { kind: 'crack', at: [45, 165] },
  conamara: { kind: 'broken', at: [9, 87] },
  thera: { kind: 'broken', at: [-47, 179] },
  tara: { kind: 'broken', at: [-10, -75] },
  annwn: { kind: 'plain', at: [20, 40] },
  falga: { kind: 'plain', at: [30, 150] },
  dyfed: { kind: 'plain', at: [10, 110] },
} as const satisfies Record<
  string,
  { readonly kind: PlaceKind; readonly at: readonly [north: number, east: number] }
>;
export type Place = keyof typeof PLACES;
export const PLACE_KEYS = Object.keys(PLACES) as Place[];
export const isPlace = (key: unknown): key is Place =>
  typeof key === 'string' && Object.hasOwn(PLACES, key);

export type Trouble = 'blind' | 'off' | 'hot' | 'restart';
/** One round of Jupiter, as it is hidden. */
interface Round {
  /** One of each kind is on the way. */
  readonly offers: readonly Place[];
  /** 0 to 1: how much the radiation does, and how good the pictures get. */
  readonly dose: number;
  readonly luck: number;
  /** The memory fails if this is under the risk that was shown. */
  readonly memory: number;
  readonly trouble: Trouble | null;
  readonly bad: boolean;
  readonly seems: 'bad' | 'fine';
}
export interface TourPlan {
  readonly design: ShipDesign;
  readonly health: number;
  /** Whole rounds that the fuel is good for. */
  readonly rounds: number;
  readonly all: readonly Round[];
  /** km of ice at each place, and whether it looks thin from above without an eye for heat. */
  readonly ice: Readonly<Record<Place, number>>;
  readonly looks: Readonly<Record<Place, boolean>>;
}

/** More than any ship can have. */
const MOST = 16;
const HONEST = 0.85;
const TROUBLE = 0.5;
const KINDS: readonly PlaceKind[] = ['crack', 'broken', 'plain'];
const TROUBLES: readonly Trouble[] = ['blind', 'off', 'hot', 'restart'];
/** km. Under it the ice counts as thin. */
export const THIN = 9;

function shuffle<T>(list: readonly T[], dice: Dice): T[] {
  const all = [...list];
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(dice() * (i + 1));
    [all[i], all[j]] = [all[j] as T, all[i] as T];
  }
  return all;
}

export function planTour(
  dice: Dice,
  design: ShipDesign,
  ship: { readonly rounds: number; readonly health: number },
): TourPlan {
  const byKind = KINDS.map((kind) =>
    shuffle(
      PLACE_KEYS.filter((key) => PLACES[key].kind === kind),
      dice,
    ),
  );
  // Every trouble is seen before one comes back.
  let waiting: Trouble[] = [];
  const all = Array.from({ length: MOST }, (_, i): Round => {
    const [dose, luck, memory, comes, bad, honest] = [
      dice(),
      dice(),
      dice(),
      dice() < TROUBLE,
      dice() < 0.5,
      dice() < HONEST,
    ];
    if (waiting.length === 0) waiting = shuffle(TROUBLES, dice);
    // The first dive is calm, the second one never is.
    const trouble = i === 0 || (i > 1 && !comes) ? null : (waiting.pop() ?? null);
    const seems = bad === honest ? 'bad' : 'fine';
    // The ways cross, so that no two rounds offer the same three.
    const offers = byKind.map((list, k) => list[(i + k * Math.floor(i / 3)) % list.length]);
    return { offers: offers as Place[], dose, luck, memory, trouble, bad, seems };
  });
  const ice = {} as Record<Place, number>;
  const looks = {} as Record<Place, boolean>;
  const thin = new Set(byKind.map((list) => list[Math.floor(dice() * list.length)]));
  for (const key of PLACE_KEYS) {
    const isThin = thin.has(key);
    ice[key] = Math.round((isThin ? 4 + 4 * dice() : 13 + 12 * dice()) * 10) / 10;
    looks[key] = isThin === dice() < 0.72;
  }
  return { design, health: ship.health, rounds: Math.floor(ship.rounds + 1e-6), all, ice, looks };
}

/** Points of proof of a dive at the usual height and of a low one, without tools. */
export const FINDS = { high: [7.5, 11], low: [12.5, 18.5] } as const;
/** What a tool adds, where it is good at something. */
const HELPS = { camera: 0.4, heat: 0.4, compass: 0.15, dust: 0.5 } as const;
/** A place that has been seen still tells something. */
const SEEN = 0.5;
/** Share of the health that a dive costs, with middle armour, and what a rest gives back. */
const DOSE = [0.08, 0.14] as const;
export const REST = 0.15;
/** How the chance that the memory fails grows with what is broken. */
const FAILS = 0.6;
export const riskAt = (health: number): number => FAILS * (1 - Math.max(0, health)) ** 2;

/** What each answer to a trouble does: share of the finds, health, rounds. */
interface Effect {
  readonly finds?: number;
  readonly health?: number;
  readonly rounds?: number;
  /** Half of what lies in the memory is gone. */
  readonly melts?: true;
}
/** `brave` may go well or badly, `safe` is the same either way. */
export const TROUBLE_EFFECTS: Readonly<
  Record<Trouble, { readonly safe: Effect; readonly fine: Effect; readonly bad: Effect }>
> = {
  blind: { safe: { finds: 0.65 }, fine: {}, bad: { finds: 0.25 } },
  off: { safe: { rounds: 1 }, fine: { finds: 1.35 }, bad: { finds: 0.8, health: 0.13 } },
  hot: { safe: { finds: 0.55 }, fine: {}, bad: { melts: true } },
  restart: { safe: { finds: 0.75, health: 0.04 }, fine: {}, bad: { finds: 0.1 } },
};
export type Week = 'send' | 'rest' | 'aim';

export interface PlaceOffer {
  readonly place: Place;
  /** Points of proof that it may bring, with the tools on board. */
  readonly finds: readonly [least: number, most: number];
  readonly seen: boolean;
  /** Tools on board that are good there. */
  readonly tools: readonly ShipTool[];
}
export type TourQuestion =
  | {
      readonly ask: 'where';
      readonly offers: readonly PlaceOffer[];
      readonly low: boolean;
      /** Chance that the memory fails on this dive, 0 to 1. */
      readonly risk: number;
      /** There is enough at home for the last dive. */
      readonly enough: boolean;
    }
  | {
      readonly ask: 'trouble';
      readonly trouble: Trouble;
      readonly place: Place;
      readonly seems: 'bad' | 'fine';
      readonly crew: 'brave' | 'safe';
    }
  | {
      readonly ask: 'week';
      readonly ways: readonly Week[];
      readonly rest: number;
      /** Chance that the memory fails on the next dive, without a rest and with one. */
      readonly risk: number;
      readonly rested: number;
    }
  | { readonly ask: 'thin'; readonly places: readonly ThinPlace[]; readonly why: LastWhy }
  | { readonly ask: 'power'; readonly place: Place; readonly risk: number }
  | { readonly ask: 'words' }
  | { readonly ask: 'button' };
export interface ThinPlace {
  readonly place: Place;
  readonly looks: 'thin' | 'thick';
  /** The eye for heat has measured it, so there is no doubt. */
  readonly sure: boolean;
  /** km of ice, if the eye for heat has measured it. */
  readonly km?: number;
}
/** Why the last dive comes: the player wants it, the fuel is gone, or the ship cannot do more. */
export type LastWhy = 'enough' | 'fuel' | 'tired';
export interface Dive {
  readonly place: Place;
  readonly low: boolean;
  /** Points of proof that it found. */
  readonly found: number;
  readonly trouble: Trouble | null;
  readonly answer: 'brave' | 'safe' | null;
  /** The brave answer went well, or there was nothing to answer. */
  readonly well: boolean;
  /** Points that were lost when the memory failed after it. */
  readonly lost: number;
  readonly health: number;
  /** What came after it, or null as long as nobody has said so. */
  week: Week | null;
}
export type Grade = 'trace' | 'strong' | 'certain';
export const WORDS = ['thanks', 'sleep', 'hello'] as const;
export type LastWords = (typeof WORDS)[number];
/** Who presses the last button. */
export const HANDS = ['mina', 'me'] as const;
export type LastHand = (typeof HANDS)[number];
export interface LastDive {
  readonly place: Place;
  /** km */
  readonly ice: number;
  /** 0 to 1: how sharp the last picture is. */
  readonly sharp: number;
  readonly power: 'all' | 'some';
  /** The power failed in the middle of it. */
  readonly broke: boolean;
  /** Points of proof. */
  readonly found: number;
}
export interface TourEnd {
  readonly grade: Grade;
  readonly proof: number;
  readonly dives: number;
  readonly lost: number;
  readonly last: LastDive;
  readonly words: LastWords;
  readonly hand: LastHand;
}
export interface TourState {
  readonly health: number;
  /** Rounds that are left, after the dive that goes on now. */
  readonly rounds: number;
  /** Points of proof in the memory of the ship, and safe at home. */
  readonly aboard: number;
  readonly home: number;
  readonly dives: readonly Dive[];
  /** The dive that waits for an answer. */
  readonly now: {
    readonly place: Place;
    readonly low: boolean;
    readonly trouble: Trouble | null;
  } | null;
  readonly last: LastDive | null;
  /** Days since the ship got to Jupiter. */
  readonly days: number;
  readonly next: TourQuestion | null;
  readonly end: TourEnd | null;
}

const between = ([low, high]: readonly [number, number], share: number) =>
  low + (high - low) * share;
const toolsFor = (design: ShipDesign, place: Place, low: boolean): ShipTool[] =>
  design.tools.filter((tool) => {
    const { kind } = PLACES[place];
    if (tool === 'camera') return kind === 'crack';
    if (tool === 'heat') return kind === 'broken';
    return tool === 'dust' ? low : true;
  });
/** How much better a dive gets with the tools, and how much worse when the place is known. */
const worthOf = (design: ShipDesign, place: Place, low: boolean, seen: boolean): number =>
  // The radar sees furthest where the ice is smooth.
  (1 + toolsFor(design, place, low).reduce((sum, tool) => sum + HELPS[tool], 0)) *
  (PLACES[place].kind === 'plain' ? 1.12 : 1) *
  (seen ? SEEN : 1);
const gradeOf = (proof: number): Grade =>
  proof >= PROOF.certain ? 'certain' : proof >= PROOF.strong ? 'strong' : 'trace';
/** Under half of its health the ship holds its eyes less still, and the last picture gets worse. */
export const clearAt = (health: number): number => 0.4 + 0.6 * Math.min(1, health / 0.5);
/** Points that the last dive can bring at most. */
export const LAST_WORTH = 32;

/** Three places that the ship knows, with the thinnest ice of all that it has seen among them. */
function lastPlaces({ ice }: TourPlan, dives: readonly Dive[]): Place[] {
  const been = [...new Set(dives.map(({ place }) => place))].toReversed();
  const [thinnest] = been.toSorted((a, b) => ice[a] - ice[b]);
  const three = new Set([...(thinnest ? [thinnest] : []), ...been, ...PLACE_KEYS].slice(0, 3));
  for (const place of PLACE_KEYS) if (three.size < 3) three.add(place);
  return PLACE_KEYS.filter((place) => three.has(place));
}

/** Everything that has happened after these moves, and what the ship asks next. */
export function flyTour(plan: TourPlan, moves: readonly string[]): TourState {
  const { design } = plan;
  const { lets } = ARMOUR[design.armour];
  let { health, rounds } = plan;
  let [aboard, home, days, lostAll, low] = [0, 0, 0, 0, false];
  const dives: Dive[] = [];
  let now: TourState['now'] = null;
  let last: LastDive | null = null;
  const state = (next: TourQuestion | null, end: TourEnd | null = null): TourState => ({
    health,
    rounds,
    aboard,
    home,
    dives,
    now,
    last,
    days,
    next,
    end,
  });
  const queue = [...moves];
  const riskNext = (from: number) => riskAt(from - ((DOSE[0] + DOSE[1]) / 2) * lets);
  let why: LastWhy | null = health <= TIRED ? 'tired' : rounds < 1 ? 'fuel' : null;

  while (!why) {
    const round = plan.all[dives.length % plan.all.length];
    if (!round) break;
    const seen = (place: Place) => dives.some((one) => one.place === place);
    const risk = riskNext(health);
    const enough = home >= ENOUGH;
    const offers = round.offers.map((place): PlaceOffer => {
      const worth = worthOf(design, place, low, seen(place));
      const [least, most] = FINDS[low ? 'low' : 'high'];
      return {
        place,
        finds: [least * worth, most * worth],
        seen: seen(place),
        tools: toolsFor(design, place, low),
      };
    });
    const where = queue.shift();
    if (where === undefined) return state({ ask: 'where', offers, low, risk, enough });
    if (where === 'last' && enough) {
      // Whatever is still on board goes home before the last dive.
      home += aboard;
      aboard = 0;
      why = 'enough';
      break;
    }
    const offer = offers.find(({ place }) => place === where) ?? offers[0];
    if (!offer) break;
    const { place } = offer;
    const { trouble } = round;
    let effect: Effect = {};
    let answer: Dive['answer'] = null;
    if (trouble) {
      now = { place, low, trouble };
      const said = queue.shift();
      // Only what was on board before can melt, so with little there it is right to go on.
      const melts = trouble !== 'hot' || (HONEST * aboard) / 2 > offer.finds[0] * 0.45;
      const crew = round.seems === 'bad' && melts ? 'safe' : 'brave';
      if (said === undefined)
        return state({ ask: 'trouble', trouble, place, seems: round.seems, crew });
      answer = said === 'brave' || said === 'safe' ? said : crew;
      const all = TROUBLE_EFFECTS[trouble];
      effect = answer === 'safe' ? all.safe : round.bad ? all.bad : all.fine;
    }
    now = null;
    rounds = Math.max(0, rounds - 1 - (effect.rounds ?? 0));
    health -= between(DOSE, round.dose) * lets + (effect.health ?? 0);
    const found = between(offer.finds, round.luck) * (effect.finds ?? 1);
    let lost = 0;
    // What is in the memory is in danger together with what was just found.
    if (effect.melts) {
      lost = aboard / 2;
      aboard -= lost;
    }
    aboard += found;
    if (health <= 0 || round.memory < risk) {
      lost += aboard;
      aboard = 0;
    }
    health = Math.max(0, health);
    lostAll += lost;
    const wasLow = low;
    low = false;
    const well = answer !== 'brave' || !round.bad;
    const dive: Dive = {
      place,
      low: wasLow,
      found,
      trouble,
      answer,
      well,
      lost,
      health,
      week: null,
    };
    dives.push(dive);
    if (health <= TIRED && aboard === 0) {
      why = 'tired';
      break;
    }
    const ends = rounds < 1 || health <= TIRED;
    const ways: Week[] = ends ? ['send'] : aboard > 0 ? ['send', 'rest', 'aim'] : ['rest', 'aim'];
    // Nothing is left to send, and nothing to fly with.
    if (ends && aboard === 0) {
      why = 'fuel';
      break;
    }
    const said = queue.shift();
    if (said === undefined) {
      const rest = Math.min(REST, plan.health - health);
      return state({
        ask: 'week',
        ways,
        rest,
        risk: riskNext(health),
        rested: riskNext(health + rest),
      });
    }
    const week = ways.find((way) => way === said) ?? ways[0] ?? 'send';
    dive.week = week;
    days += ROUND_DAYS;
    if (week === 'send') {
      home += aboard;
      aboard = 0;
    } else if (week === 'rest') health = Math.min(plan.health, health + REST);
    else low = true;
    if (ends) why = health <= TIRED ? 'tired' : 'fuel';
  }

  const hot = design.tools.includes('heat');
  const places = lastPlaces(plan, dives).map((place): ThinPlace => ({
    place,
    looks: (hot ? plan.ice[place] < THIN : plan.looks[place]) ? 'thin' : 'thick',
    sure: hot,
    ...(hot && { km: plan.ice[place] }),
  }));
  const chosen = queue.shift();
  if (chosen === undefined) return state({ ask: 'thin', places, why: why ?? 'enough' });
  const place = (places.find((one) => one.place === chosen) ?? places[0])?.place ?? 'conamara';
  const risk = Math.min(0.9, 0.08 + 0.75 * (1 - health));
  const power = queue.shift();
  if (power === undefined) return state({ ask: 'power', place, risk });
  const all = power === 'all';
  const fate = plan.all[MOST - 1]?.memory ?? 0.5;
  const broke = all && fate < risk;
  const thin = plan.ice[place] < THIN;
  // Thin ice and all the power give the sharpest picture. Water can be seen in every one.
  const sharp = (thin ? 1 : 0.55) * (broke ? 0.35 : all ? 1 : 0.7) * clearAt(health);
  const found = LAST_WORTH * sharp;
  last = { place, ice: plan.ice[place], sharp, power: all ? 'all' : 'some', broke, found };
  const words = queue.shift();
  if (words === undefined) return state({ ask: 'words' });
  const hand = queue.shift();
  if (hand === undefined) return state({ ask: 'button' });
  const proof = home + found;
  return state(null, {
    grade: gradeOf(proof),
    proof,
    dives: dives.length,
    lost: lostAll,
    last,
    words: WORDS.find((one) => one === words) ?? 'thanks',
    hand: hand === 'me' ? 'me' : 'mina',
  });
}

/** The answers that a question takes. */
export function answersTo(question: TourQuestion): readonly string[] {
  switch (question.ask) {
    case 'where':
      return [...question.offers.map(({ place }) => place), ...(question.enough ? ['last'] : [])];
    case 'trouble':
      return ['brave', 'safe'];
    case 'week':
      return question.ways;
    case 'thin':
      return question.places.map(({ place }) => place);
    case 'power':
      return ['all', 'some'];
    case 'words':
      return WORDS;
    case 'button':
      return HANDS;
  }
}
