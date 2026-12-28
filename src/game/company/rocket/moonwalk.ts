import type { Call, Situation } from '../../../data/company/astronauts.ts';
import { CAPSULE, CREW_ODDS, DANGER } from '../../../data/company/capsules.ts';
import {
  DOCK_PRICES,
  DOWN_PRICES,
  LIFT_PRICES,
  LONGS,
  MOONSHIP,
  MOON_DANGER,
  MOON_DAYS,
  MOON_ODDS,
  MOON_PRICES,
  MOON_SHIELD,
  MOON_WARNINGS,
  type MoonErrand,
  type MoonPrice,
  type MoonWarning,
  SNAGS,
  SURE,
  type Snag,
  WALKS,
} from '../../../data/company/moonwalk.ts';
import { Descent, climb, inOrbit } from '../../../sim/moon/descent.ts';
import { massAfter, moonWay } from '../../../sim/moon/way.ts';
import { type HomeFlight, enterAir } from '../../../sim/reentry.ts';
import {
  type Astronaut,
  type CallEnd,
  type Fate,
  areFriends,
  bondOf,
  cameBack,
  changeBond,
  cheer,
  corpsOf,
  isMortal,
  strengthsOf,
} from '../astronauts/crew.ts';
import { type Reaction, fateOf, reactionOf, tryCall } from '../astronauts/react.ts';
import { schedule } from '../engine.ts';
import type { Company } from '../state.ts';
import {
  type CapsuleDesign,
  STEERING,
  type Steered,
  CUTS,
  TRAINED,
  capsuleMass,
  capsuleOf,
  capsuleWeights,
  crewHome,
  dangerOf,
  fallingCapsule,
} from './capsule.ts';
import type { Dice } from './faults.ts';
import {
  type MoonAsk,
  type MoonEnd,
  type MoonFlight,
  type MoonPlan,
  type MoonQuestion,
  type MoonSite,
  MOON_CRAFTS,
  flyMoon,
  planMoon,
} from './moon.ts';

/**
 * People land on the Moon. Three go there, two go down, and one stays above. All dice are thrown when
 * the plan is made, at the click on the launch button; after that everything follows from the plan
 * and from what the player says. The landing itself is the one of `moon.ts`, with the lander for two.
 *
 * The rule about danger: a landing that goes wrong without a word before it is broken off in the last
 * moment, because the upper half can fly at any time. Only somebody who heard the warning and went on
 * can lose people. Coming home without a landing is never their failure.
 */

/** Somebody on board, with everything they would do. */
export interface MoonRider {
  readonly person: string;
  readonly pilot: number;
  readonly hands: number;
  readonly science: number;
  readonly nerve: number;
  readonly dock: Reaction;
  /** The small thing that is wrong with the engine that brings them up again. */
  readonly lift: Reaction;
  readonly down: Reaction;
  readonly luck: number;
}

export interface MoonwalkPlan {
  readonly design: CapsuleDesign;
  readonly crew: readonly MoonRider[];
  /** Who gets on with whom, -1 to 1: both names with a line between them. */
  readonly bonds: Readonly<Record<string, number>>;
  /** What was said aloud before the launch. The player went on. */
  readonly warned: readonly MoonWarning[];
  readonly mortal: boolean;
  readonly moon: MoonPlan;
  /** Where the robot stands that was there before them. */
  readonly robot: MoonSite | null;
  readonly snag: Snag;
  /** Share of the shield that holds, and whether the first parachute stays tied up. */
  readonly shield: number;
  readonly tied: boolean;
  /** m/s low over the sea. */
  readonly wind: number;
  /** One for each time that somebody has to do something well. */
  readonly tries: {
    readonly dock: number;
    readonly land: number;
    readonly errand: number;
    readonly lift: number;
    readonly meet: number;
    readonly down: number;
  };
}

/**
 * What the player says, one after the other. Plain text: `ines:hand` for somebody's idea, a name for
 * a person, `say:1` for one of the proposals, `own:` and then the words that the player wrote.
 */
export type MoonwalkChoice = string;
export type MoonwalkAsk =
  'dock' | 'go' | 'stays' | MoonAsk | 'first' | 'words' | 'errand' | 'lift' | 'down';

/** What the last seconds, the fuel or the ground say against an answer. Somebody says it aloud. */
export type MoonAlarm = 'alarm' | 'map' | 'lean' | 'fuel' | 'engine' | 'drift';

export interface MoonwalkOption {
  readonly key: MoonwalkChoice;
  readonly person?: string;
  readonly call?: Call;
  /** 0 to 1 */
  readonly exact?: number;
  /** Seconds of hovering that would be left on the ground. Only while they land. */
  readonly left?: number | null;
  /** km too far on if the engine is weak. */
  readonly misses?: number;
  readonly warns?: MoonAlarm;
  /** What it costs even if it works. */
  readonly price?: MoonPrice;
}
/** What the answers so far have cost. */
export interface MoonToll {
  /** Seconds of hovering that the landing has less. */
  readonly fuel: number;
  /** Nights without sleep, and mistakes that somebody thinks about. */
  readonly tired: number;
  /** Days of air that went on top of the plan. */
  readonly days: number;
}
export interface MoonwalkQuestion {
  readonly ask: MoonwalkAsk;
  readonly options: readonly MoonwalkOption[];
  /** What happens if nobody says anything. */
  readonly crew: MoonwalkChoice;
  /** Who speaks, or null for Toni. */
  readonly by: string | null;
  /** This one knows it, and does not only guess. */
  readonly sure: boolean;
  /** Seconds to decide, or null where nobody hurries. */
  readonly time: number | null;
  /** 0 to 1 */
  readonly stress: number;
  readonly situation?: Situation;
  /** Everything about a call on the way down. */
  readonly moon?: MoonQuestion;
  readonly toll: MoonToll;
  /** Days of air that would be left at home if nothing else takes longer. */
  readonly air: number;
}

export type MoonwalkStory =
  /** They walked there and are home. */
  | 'walked'
  /** Turned back over the Moon, or before they ever left the Earth. */
  | 'turned'
  | 'near'
  /** Two did not come back up, or nobody came home. */
  | 'alone'
  | 'lost';
export type HomeStoryOf = 'soft' | 'spare' | 'steep' | 'hole' | 'burnt' | 'fell' | 'air';

export interface MoonwalkFate {
  readonly person: string;
  readonly fate: Fate;
}
export interface MoonwalkEnd {
  readonly outcome: 'success' | 'partial' | 'lost';
  readonly story: MoonwalkStory;
  readonly choices: readonly MoonwalkChoice[];
  readonly people: readonly MoonwalkFate[];
  readonly stays: string | null;
  /** Who stood on it first, and the words. Null if nobody did. */
  readonly first: string | null;
  readonly words: string | null;
  readonly landing: MoonEnd | null;
  readonly errand: { readonly key: MoonErrand; readonly end: CallEnd } | null;
  /** M that come on top of the pay. */
  readonly bonus: number;
  readonly home: HomeStoryOf;
  /** g, share of the shield, m/s. */
  readonly push: number;
  readonly worn: number;
  readonly touchdown: number;
}

/** The part of a flight that begins after the climb, as a report keeps it. */
export interface MoonwalkPhase {
  readonly kind: 'moonwalk';
  readonly plan: MoonwalkPlan;
  readonly choices: readonly MoonwalkChoice[];
  readonly end: MoonwalkEnd | null;
}

/** The first landing with people, for the wall and for the end of the chapter. */
export interface MoonMemory {
  readonly day: number;
  readonly first: string;
  readonly second: string;
  readonly stayed: string;
  readonly words: string;
  readonly site: MoonSite | null;
  readonly errand: MoonErrand | null;
}

const within = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

/* What it weighs. */

const grows = (push: number, isp: number) => 1 / massAfter(1, push, isp);
/** Everything that has to be brought into an orbit round the Earth, kg. */
export function moonshipWeights(design: CapsuleDesign) {
  const { engine, isp, tug, spare, payload } = MOONSHIP;
  const { leaving, arriving } = moonWay();
  const { escape } = capsuleWeights(design);
  const { dry, propellant } = MOON_CRAFTS.crew.lander;
  const lander = dry + propellant;
  // Without the escape rocket, which stays behind on the way up.
  const empty = capsuleMass(design) - escape + engine;
  // The ship brakes both of them at the Moon, and pushes only itself back home.
  const ship =
    (empty * grows(arriving * spare.back, isp) + lander) * grows(arriving * spare.there, isp) -
    lander;
  // Both stages are filled until each rocket carries as much as it can.
  const [first, second] = [payload - ship - escape - tug.dry, payload - lander - tug.dry];
  const all = ship + lander + 2 * tug.dry + first + second;
  const speed = (mass: number, burnt: number) =>
    tug.isp * 9.80665 * Math.log(mass / Math.max(1, mass - burnt));
  const push = speed(all, first) + speed(all - first - tug.dry, second);
  return {
    lander,
    ship,
    /** kg of propellant in each of the two stages. */
    tugs: [first, second] as const,
    /** m/s that the two stages can do together, and that the way needs. */
    push,
    needs: leaving * spare.there,
  };
}

/* The shield, and what is said before the launch. */

/** The way home of this ship: from the Moon at 11 km/s, or from an orbit round the Earth. */
export function wayHome(
  { design, shield, wind, tied }: Pick<MoonwalkPlan, 'design' | 'shield' | 'wind' | 'tied'>,
  steered: Steered,
  far: boolean,
  record = false,
): HomeFlight {
  if (!far) return crewHome(design, steered, { shield, wind, tied, record });
  const capsule = fallingCapsule(design, STEERING[steered].lift);
  const { strongest, speed, angle } = MOON_SHIELD;
  return enterAir(
    { ...capsule, shield: { ...capsule.shield, strongest } },
    { speed, angle, latitude: 37 },
    {
      shield,
      wind,
      record,
      ...(tied && (design.spare ? { held: Infinity, cut: CUTS } : { held: Infinity })),
    },
  );
}
const HOW = ['well', 'half', 'badly'] as const;
const eaten = new Map<string, number>();
/** Share of a whole shield that the worst way home takes. */
function mostEaten(design: CapsuleDesign): number {
  const key = JSON.stringify(design);
  let most = eaten.get(key);
  if (most === undefined) {
    const whole = { design, shield: 1, wind: 0, tied: false };
    most = Math.max(
      ...HOW.flatMap((how) => [true, false].map((far) => wayHome(whole, how, far).worn)),
    );
    eaten.set(key, most);
  }
  return most;
}
/** Days that everything takes if every call goes badly. */
const longest = () =>
  2 * moonWay().days + MOON_DAYS.walk + 2 * MOON_DAYS.badly + 3 * MOON_PRICES.days;

/** Who goes, and in what. The corps and the capsule of the agency, or of a test. */
export interface MoonwalkLaunch {
  readonly design: CapsuleDesign;
  readonly crew: readonly Astronaut[];
  /** A capsule like this has flown before, with anybody or with the dummy. */
  readonly tried: boolean;
  readonly robot: MoonSite | null;
  readonly bonds: Readonly<Record<string, number>>;
  readonly mortal: boolean;
}

/**
 * Everything that somebody says aloud before the launch. Whatever the calculation could kill anybody
 * with on the way home is on this list.
 */
export function moonWarnings({ design, crew, tried, robot }: MoonwalkLaunch): MoonWarning[] {
  const { least } = CREW_ODDS.flaw[tried ? 'tried' : 'untried'];
  const yes: Readonly<Record<MoonWarning, boolean>> = {
    'no-robot': robot === null,
    'thin-shield': mostEaten(design) / least >= 1,
    'no-spare': !design.spare,
    'little-air': longest() > design.air,
    tired: crew.some(({ tired }) => tired > 0.6),
    untrained: crew.every(({ drilled, tests }) => tests === 0 && !drilled.moon),
  };
  return MOON_WARNINGS.filter((key) => yes[key]);
}

const packed = (share: number): number => {
  const [least, most] = MOON_PRICES.luggage;
  return least + (most - least) * share;
};
/** Everything that is hidden, in one go. Always the same number of dice. */
export function planMoonwalk(launch: MoonwalkLaunch, dice: Dice): MoonwalkPlan {
  const { design, crew, tried, robot, bonds, mortal } = launch;
  if (crew.length !== 3 || design.seats !== 3) throw new Error('Three people fly to the Moon.');
  const flaw = CREW_ODDS.flaw[tried ? 'tried' : 'untried'];
  const [flawed, deep, tied, wind, snag] = [dice(), dice(), dice(), dice(), dice()];
  const tries = {
    dock: dice(),
    land: dice(),
    errand: dice(),
    lift: dice(),
    meet: dice(),
    down: dice(),
  };
  const holds =
    flawed < flaw.chance ? flaw.least + (flaw.most - flaw.least) * deep : 0.95 + 0.05 * deep;
  return {
    design,
    bonds,
    robot,
    mortal,
    warned: moonWarnings(launch),
    // With the switch off nothing happens that nobody could live through.
    shield: mortal ? holds : Math.max(holds, Math.min(1, mostEaten(design) / 1.15)),
    tied: tied < CREW_ODDS.tied[tried ? 'tried' : 'untried'],
    wind: Math.round((wind * 2 - 1) * 60) / 10 + 0,
    snag: SNAGS[Math.floor(snag * SNAGS.length)] ?? 'switch',
    tries,
    // Suits, tools, a flag and a second day of air: two people need what the robot had in its tank.
    moon: { ...planMoon(dice, 'crew'), spilt: packed((tries.errand * 97) % 1) * HOVER_KG },
    crew: crew.map((one) => ({
      person: one.person,
      pilot: one.skills.pilot,
      hands: one.skills.hands,
      science: one.skills.science,
      nerve: one.skills.nerve,
      dock: reactionOf(one, 'dock', dice),
      lift: reactionOf(one, 'engine', dice),
      down: reactionOf(one, 'return', dice),
      luck: dice(),
    })),
  };
}

/** The plan for a launch of this agency with these people. */
export function moonwalkOf(
  company: Company,
  people: readonly string[],
  dice: Dice,
  capsule?: CapsuleDesign,
): MoonwalkPlan {
  return planMoonwalk(moonLaunchOf(company, people, capsule), dice);
}
export function moonLaunchOf(
  company: Company,
  people: readonly string[],
  /** The one on the rocket. On the drawing board there may be another one by now. */
  capsule?: CapsuleDesign,
): MoonwalkLaunch {
  const state = capsuleOf(company);
  const corps = corpsOf(company);
  const stands = company.hangar?.moon?.findLast(({ site }) => site !== null);
  return {
    design: { ...(capsule ?? state.design), seats: 3 },
    crew: people.flatMap((person) => corps.crew.find((one) => one.person === person) ?? []),
    tried: state.dummy.includes(3) || corps.crew.some(({ flights }) => flights > 0),
    robot: stands?.site ?? null,
    bonds: { ...corps.bonds },
    mortal: isMortal(company),
  };
}

/* What the player is asked. */

const longsFor = ({ person }: MoonRider) => LONGS[person] ?? 0.5;
/** How well two get on, and how they work together: a little more exact, or a little less. */
const together = ({ bonds }: MoonwalkPlan, a: MoonRider, b: MoonRider): number =>
  areFriends({ bonds }, a.person, b.person)
    ? 0.05
    : bondOf({ bonds }, a.person, b.person) < -0.3
      ? -0.05
      : 0;

/** The chance that somebody with this practice does it well, so far away from everybody. */
const oddsOf = (exact: number, skill: number, more: number): number =>
  within(
    MOON_ODDS.least +
      MOON_ODDS.share * exact +
      MOON_ODDS.more * Math.max(0, skill - MOON_ODDS.from) +
      more,
    0.1,
    MOON_ODDS.most,
  );

/** What everybody on board would do. Nobody has the same idea twice, and the best comes first. */
function ideas(
  riders: readonly MoonRider[],
  which: 'dock' | 'lift' | 'down',
  more: number,
  { snag, moon }: MoonwalkPlan,
): readonly MoonwalkOption[] {
  const all = riders.flatMap((one) =>
    one[which].calls.map(({ call, exact }) => ({
      key: `${one.person}:${call}`,
      person: one.person,
      call,
      exact,
      skill: which === 'down' ? one.nerve : one.pilot,
    })),
  );
  const taken: (typeof all)[number][] = [];
  for (const one of all.toSorted((a, b) => b.exact - a.exact))
    if (!taken.some(({ person, call }) => person === one.person || call === one.call))
      taken.push(one);
  // Two people have three ideas between them.
  if (taken.length < 3 && riders.length < 3) {
    const next = all.find(({ call }) => !taken.some((one) => one.call === call));
    if (next) taken.push(next);
  }
  const prices = { dock: DOCK_PRICES, lift: LIFT_PRICES[snag], down: DOWN_PRICES }[which];
  return taken.map(({ exact, skill, ...one }) => {
    // A flight that began before its fuel was counted pays in another way.
    const known = which !== 'dock' || moon.spilt !== undefined;
    const price = prices[one.call] === 'fuel' && !known ? 'stress' : prices[one.call];
    const calm = price === 'time' ? MOON_PRICES.calm : 0;
    return { ...one, price, exact: oddsOf(exact, skill, more + calm) };
  });
}

/** kg that a second of hovering takes, with the tank as empty as it is just before the ground. */
const HOVER_KG = 1.85;
/** The plan of the landing with those two on board. What they have trained makes them sure. */
export function landingPlan(
  { moon }: MoonwalkPlan,
  pair: readonly MoonRider[],
  /** Seconds of hovering that are gone already. */
  spilt = 0,
): {
  readonly moon: MoonPlan;
  readonly sure: Readonly<Record<'pilot' | 'hands' | 'science', MoonRider | null>>;
} {
  const best = (skill: 'pilot' | 'hands' | 'science', gift: string) => {
    const one = pair.toSorted((a, b) => b[skill] - a[skill])[0];
    const gifted = pair.find(({ person }) =>
      strengthsOf(person).some(({ offers }) => offers === gift),
    );
    return gifted ?? (one && one[skill] >= SURE ? one : null);
  };
  const sure = {
    pilot: best('pilot', 'hand'),
    hands: best('hands', 'ear'),
    science: best('science', 'head'),
  };
  const most = Math.max(0, ...pair.map(({ pilot }) => pilot));
  const spots = sure.pilot
    ? (Object.fromEntries(
        Object.entries(moon.spots).map(([site, all]) => [
          site,
          all.map((spot) => ({
            ...spot,
            seen: { ...spot.seen, stone: Math.max(spot.seen.stone, spot.stone) },
          })),
        ]),
      ) as unknown as MoonPlan['spots'])
    : moon.spots;
  return {
    sure,
    moon: {
      ...moon,
      ...(spilt > 0 && { spilt: (moon.spilt ?? 0) + spilt * HOVER_KG }),
      spots,
      engine: {
        ...moon.engine,
        looks: sure.hands ? (moon.engine.strength < 0.9 ? 'weak' : 'strong') : moon.engine.looks,
      },
      alarm: {
        ...moon.alarm,
        looks: sure.science ? (moon.alarm.stops ? 'again' : 'once') : moon.alarm.looks,
      },
      drifts: sure.pilot ? (moon.drift > 0.5 ? 'aside' : 'still') : moon.drifts,
      drift: moon.drift * (1 - 0.06 * most),
    },
  };
}

/** Too little to look around once more, s. */
const LOW_FUEL = 12;
/** What speaks against an answer on the way down. */
function warnsOf(question: MoonQuestion, key: string, left: number | null): MoonAlarm | undefined {
  const { ask, alarm, map, leans, most, drifts, engine } = question;
  if (key === 'abort' || key === 'home') return undefined;
  if (ask === 'alarm' && key === 'go' && alarm === 'again') return 'alarm';
  if (ask === 'radar' && key === 'trust' && map > 300) return 'map';
  if (ask === 'spot' && key === 'take' && leans > most) return 'lean';
  if (ask === 'brake' && key === 'late' && engine === 'weak') return 'engine';
  if (ask === 'dust' && key === 'down' && drifts === 'aside') return 'drift';
  return left !== null && left < LOW_FUEL ? 'fuel' : undefined;
}
/** Which words before it were about such an end. */
const MEANT: Readonly<Record<string, readonly MoonAlarm[]>> = {
  lies: ['lean', 'drift', 'fuel'],
  tilted: ['lean', 'drift'],
  hard: ['fuel', 'drift', 'engine', 'map'],
  crashed: ['alarm', 'map', 'engine', 'fuel', 'drift'],
  empty: ['fuel', 'engine', 'alarm', 'map'],
};
const SPEAKS: Readonly<Partial<Record<MoonAsk, 'pilot' | 'hands' | 'science'>>> = {
  brake: 'hands',
  alarm: 'science',
  radar: 'pilot',
  spot: 'pilot',
  dust: 'pilot',
};

/** Just before the ground they pull the handle, and the upper half flies back up. */
function brokenOff(flight: MoonFlight): MoonFlight {
  const { upper } = MOON_CRAFTS.crew;
  if (!upper) return flight;
  for (let i = flight.path.length - 1; i >= 0; i--) {
    const at = flight.path[i];
    if (!at || at.h < 9) continue;
    const up = new Descent(upper, { h: at.h, vx: at.vx, vh: at.vh });
    [up.t, up.x] = [at.t, at.x];
    if (!inOrbit(climb(up))) continue;
    const parts = flight.parts
      .filter(({ from }) => from < at.t)
      .map((part) => ({ ...part, to: Math.min(part.to, at.t) }));
    return {
      ...flight,
      path: [...flight.path.slice(0, i), ...up.path],
      parts: [...parts, { key: 'climb', from: at.t, to: up.t }],
      next: null,
      end: flight.end && {
        ...flight.end,
        outcome: 'partial',
        story: 'aborted',
        site: null,
        worth: 0,
        fall: 0,
        side: 0,
        tilt: 0,
        miss: 0,
        returns: true,
      },
    };
  }
  return flight;
}

/** How the landing went, with what the two did about it. */
export interface Landing {
  /** The film shows this one. */
  readonly flight: MoonFlight;
  /** They pulled the handle by themselves. */
  readonly pulled: boolean;
  /** It went wrong after a warning. */
  readonly ignored: boolean;
  /** They will not come back up. */
  readonly gone: boolean;
}

const ERRANDS = Object.keys(WALKS) as MoonErrand[];
/** What can be done where they stand. */
const errandsAt = (plan: MoonwalkPlan, site: MoonSite | null): MoonErrand[] =>
  ERRANDS.filter((key) => {
    if (key === 'call') return true;
    if (key === 'robot') return site !== null && site === plan.robot;
    return WALKS[key].site === (site ?? 'plain');
  });

/** The longest first words that fit into history, in letters. */
export const LONGEST_WORDS = 90;
/** Words that somebody typed, without anything that could not be spoken. */
export const cleanWords = (words: string): string =>
  words
    .replaceAll(/[\p{C}<>]/gu, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim()
    .slice(0, LONGEST_WORDS)
    .trim();
/** How many proposals there are. */
export const PROPOSALS = 3;
const isWords = (choice: string) =>
  /^say:[0-2]$/.test(choice) ||
  (choice.startsWith('own:') &&
    choice.length > 4 &&
    cleanWords(choice.slice(4)) === choice.slice(4));

/** Everything that has happened so far. */
export interface MoonwalkState {
  readonly plan: MoonwalkPlan;
  readonly dock: CallEnd | null;
  /** They have left the orbit round the Earth, or turned round there. */
  readonly went: boolean | null;
  readonly stays: MoonRider | null;
  readonly pair: readonly MoonRider[];
  /** The landing as far as it is decided, and how many answers belong to it. */
  readonly flight: MoonFlight | null;
  readonly said: readonly string[];
  /** They looked down on it and went home. */
  readonly looked: boolean;
  readonly landing: Landing | null;
  readonly first: MoonRider | null;
  readonly words: string | null;
  readonly errand: { readonly key: MoonErrand; readonly end: CallEnd } | null;
  readonly lift: CallEnd | null;
  readonly meet: CallEnd | null;
  readonly down: CallEnd | null;
  readonly toll: MoonToll;
  /** Who went outside for it and slipped, or did it with their last nerve and missed. */
  readonly shaken: readonly string[];
  readonly next: MoonwalkQuestion | null;
}

/** Each call looks ahead to the ground, so what is flown once is kept until another crew flies. */
let landings: { plan: MoonwalkPlan; all: Map<string, MoonFlight> } | null = null;
function flown(
  plan: MoonwalkPlan,
  stays: string,
  moon: MoonPlan,
  said: readonly string[],
): MoonFlight {
  if (landings?.plan !== plan) landings = { plan, all: new Map() };
  const key = [stays, moon.spilt ?? 0, ...said].join(' ');
  let flight = landings.all.get(key);
  if (!flight) landings.all.set(key, (flight = flyMoon(moon, said)));
  return flight;
}

class Run {
  readonly plan: MoonwalkPlan;
  readonly choices: readonly MoonwalkChoice[];
  at = 0;
  state: MoonwalkState;

  constructor(plan: MoonwalkPlan, choices: readonly MoonwalkChoice[]) {
    this.plan = plan;
    this.choices = choices;
    this.state = {
      plan,
      dock: null,
      went: null,
      stays: null,
      pair: [],
      flight: null,
      said: [],
      looked: false,
      landing: null,
      first: null,
      words: null,
      errand: null,
      lift: null,
      meet: null,
      down: null,
      toll: { fuel: 0, tired: 0, days: 0 },
      shaken: [],
      next: null,
    };
  }
  #put(more: Partial<MoonwalkState>): void {
    this.state = { ...this.state, ...more };
  }

  #costs({ fuel = 0, tired = 0, days = 0 }: Partial<MoonToll>): void {
    const { toll } = this.state;
    this.#put({
      toll: {
        fuel: toll.fuel + fuel,
        tired: Math.max(0, toll.tired + tired),
        days: toll.days + days,
      },
    });
  }

  /** The answer, or null when the player has to give one now. */
  #ask(asks: Omit<MoonwalkQuestion, 'toll' | 'air'>): string | null {
    const question = { ...asks, toll: this.state.toll, air: moonAir(this.state) };
    const said = this.choices[this.at];
    if (said === undefined) {
      this.#put({ next: question });
      return null;
    }
    this.at++;
    if (question.ask === 'words' && isWords(said)) return said;
    return question.options.some(({ key }) => key === said) ? said : question.crew;
  }
  /** Somebody does something, and the dice say how well. */
  #try(
    ask: 'dock' | 'lift' | 'down',
    situation: Situation,
    riders: readonly MoonRider[],
    more: number,
    time: number,
  ): CallEnd | null {
    const { toll } = this.state;
    const options = ideas(riders, ask, more - toll.tired * MOON_PRICES.tired, this.plan);
    const first = riders
      .map((one) => `${one.person}:${one[ask].first}`)
      .find((key) => options.some((one) => one.key === key));
    const crew = first ?? options[0]?.key ?? '';
    const said = this.#ask({
      ask,
      options,
      crew,
      by: crew.split(':')[0] ?? null,
      sure: false,
      time,
      stress: Math.max(0, ...riders.map((one) => one[ask].stress)),
      situation,
    });
    if (said === null) return null;
    const { exact = 0.5, price, person } = options.find(({ key }) => key === said) ?? {};
    const tried = tryCall(exact, () => this.plan.tries[ask]);
    // Whoever steers home quickly has no second look.
    const end = ask === 'down' && price === 'risk' && tried === 'half' ? 'badly' : tried;
    const { days, fuel } = MOON_PRICES;
    const twice = price === 'risk' ? 2 : 1;
    const missed = ask === 'down' || end === 'well' ? 0 : MOON_DAYS[end];
    this.#costs({
      days: (price === 'time' ? days : 0) + missed * twice,
      tired: (price === 'stress' ? 1 : 0) + (end === 'badly' ? twice : 0),
      ...(ask === 'dock' &&
        this.plan.moon.spilt !== undefined && {
          fuel: (price === 'fuel' ? fuel.hand : 0) + (end === 'well' ? 0 : fuel[end] * twice),
        }),
    });
    const slips =
      (price === 'outside' && end === 'badly') ||
      (ask === 'down' && price === 'stress' && end !== 'well');
    if (slips && person !== undefined) this.#put({ shaken: [...this.state.shaken, person] });
    if (ask === 'lift') this.#thin = price === 'fuel';
    return end;
  }
  /** They flew up with little fuel. */
  #thin = false;
  #calm(ask: MoonwalkAsk, keys: readonly string[], crew: string, by: string | null = null) {
    const options = keys.map((key): MoonwalkOption => {
      const person = this.plan.crew.find((one) => one.person === key)?.person;
      return person === undefined ? { key } : { key, person };
    });
    return this.#ask({ ask, options, crew, by, sure: false, time: null, stress: 0 });
  }

  play(): this {
    const { plan } = this;
    const { crew } = plan;
    const dock = this.#try('dock', 'dock', crew, 0, 26);
    if (!dock) return this;
    this.#put({ dock });
    const go = this.#calm('go', ['go', 'home'], 'go');
    if (!go) return this;
    this.#put({ went: go === 'go' });
    if (go === 'home') return this.#home(crew);
    // Whoever minds least stays, if nobody says anything.
    const least = crew.toSorted((a, b) => longsFor(a) - longsFor(b))[0];
    const stays = this.#calm(
      'stays',
      crew.map(({ person }) => person),
      least?.person ?? '',
    );
    if (!stays) return this;
    const above = crew.find(({ person }) => person === stays) ?? crew[0];
    if (!above) return this;
    const pair = crew.filter((one) => one !== above).toSorted((a, b) => b.pilot - a.pilot);
    this.#put({ stays: above, pair });
    if (!this.#land(pair)) return this;
    const { landing } = this.state;
    // From far away it is a long walk, and a craft that leans is hard to start.
    const story = landing?.flight.end?.story;
    if (story === 'far' || story === 'tilted') this.#costs({ tired: 1, days: MOON_PRICES.days });
    if (!landing || landing.pulled || landing.gone || landing.flight.end?.story === 'aborted')
      return landing?.gone ? this.#home([above]) : this.#back(crew, above);
    if (!this.#walk(pair)) return this;
    return this.#back(crew, above);
  }

  #land(pair: readonly MoonRider[]): boolean {
    const { plan } = this;
    const { moon, sure } = landingPlan(plan, pair, this.state.toll.fuel);
    const said: string[] = [];
    const words: MoonAlarm[] = [];
    const who = this.state.stays?.person ?? '';
    let flight = flown(plan, who, moon, said);
    while (flight.next) {
      const question = flight.next;
      this.#put({ flight, said: [...said] });
      const skill = SPEAKS[question.ask];
      const knows = skill ? sure[skill] : null;
      const speaker = knows ?? (skill ? pair.toSorted((a, b) => b[skill] - a[skill])[0] : pair[0]);
      const options = question.options.map(({ key, left, misses }): MoonwalkOption => {
        const warns = warnsOf(question, key, left);
        return {
          key,
          left,
          ...(misses !== undefined && { misses }),
          ...(warns !== undefined && { warns }),
        };
      });
      // Until the engine starts, everybody can still go home.
      const calm = question.ask === 'site' || question.ask === 'brake';
      const nerve = Math.max(0, ...pair.map((one) => one.nerve));
      const answer = this.#ask({
        ask: question.ask,
        options: question.ask === 'site' ? [...options, { key: 'home' }] : options,
        // Nobody lets themselves fall into something that they have just warned about.
        crew: options.some(({ key, warns }) => key === question.crew && warns)
          ? (options.find(({ warns }) => !warns)?.key ?? question.crew)
          : question.ask === 'brake' && question.engine === 'weak'
            ? 'early'
            : question.crew,
        by: speaker?.person ?? null,
        sure: knows !== null,
        time: calm
          ? 40
          : Math.max(8, Math.round(12 + 0.8 * nerve - MOON_PRICES.hurry * this.state.toll.tired)),
        stress: calm ? 0 : within(0.9 - 0.08 * nerve, 0, 1),
        moon: question,
      });
      if (answer === null) return false;
      if (answer === 'home') {
        this.#put({ looked: true, flight: null });
        return true;
      }
      const warned = options.find(({ key }) => key === answer)?.warns;
      if (warned) words.push(warned);
      said.push(answer);
      flight = flown(plan, who, moon, said);
    }
    this.#put({ flight, said: [...said], landing: this.#comes(flight, words, pair) });
    return true;
  }

  /** Whoever could not fly up again from where it ends does not let it end there. */
  #comes(flight: MoonFlight, words: readonly MoonAlarm[], pair: readonly MoonRider[]): Landing {
    const { end } = flight;
    if (!end || end.returns) return { flight, pulled: false, ignored: false, gone: false };
    const ignored = (MEANT[end.story] ?? []).some((one) => words.includes(one));
    const { mortal, tries } = this.plan;
    const pilot = pair[0];
    const fate = fateOf(
      { danger: MOON_DANGER, warned: ignored, escape: true, spare: false },
      { skills: { nerve: pilot?.nerve ?? 5 } },
      mortal,
      () => tries.land,
    );
    if (fate === 'lost') return { flight, pulled: false, ignored, gone: true };
    return { flight: brokenOff(flight), pulled: true, ignored, gone: false };
  }

  #walk(pair: readonly MoonRider[]): boolean {
    const { plan } = this;
    const { tries } = plan;
    const [pilot, other] = pair;
    if (!pilot || !other) return true;
    // The one who has landed it has their hands full, so the other one is nearer to the door.
    const who = this.#calm('first', [other.person, pilot.person], other.person);
    if (!who) return false;
    const first = who === pilot.person ? pilot : other;
    this.#put({ first });
    const words = this.#ask({
      ask: 'words',
      options: Array.from({ length: PROPOSALS }, (_, i) => ({ key: `say:${String(i)}` })),
      crew: 'say:0',
      by: first.person,
      sure: false,
      time: null,
      stress: 0,
    });
    if (words === null) return false;
    this.#put({ words });
    const { site = null } = this.state.landing?.flight.end ?? {};
    const keys = errandsAt(plan, site);
    const chance = (key: MoonErrand): number => {
      const { skill } = WALKS[key];
      if (skill === null) return 1;
      const most = Math.max(...pair.map((one) => one[skill]));
      const tired = this.state.toll.tired * MOON_PRICES.tired;
      return within(
        0.33 + 0.055 * most + together(plan, pilot, other) - tired,
        0.1,
        MOON_ODDS.most,
      );
    };
    const said = this.#ask({
      ask: 'errand',
      options: keys.map((key) => ({ key, ...(key !== 'call' && { exact: chance(key) }) })),
      crew: 'call',
      by: null,
      sure: false,
      time: null,
      stress: 0,
    });
    if (said === null) return false;
    const key = said as MoonErrand;
    const end = tryCall(chance(key), () => tries.errand);
    this.#put({ errand: { key, end } });
    // A voice from home is worth a night of sleep. A walk that was for nothing takes one.
    this.#costs({
      tired: key === 'call' ? -1 : end === 'badly' ? 1 : 0,
      days: key === 'far' ? MOON_PRICES.days : 0,
    });
    const lift = this.#try('lift', 'engine', pair, together(plan, pilot, other), 24);
    if (!lift) return false;
    this.#put({ lift });
    return true;
  }

  /** The two find the third again, and all three fly home. */
  #back(crew: readonly MoonRider[], above: MoonRider): this {
    if (!this.state.looked) {
      const thin = this.#thin ? -MOON_PRICES.thin : 0;
      const best = oddsOf(above.dock.calls[0]?.exact ?? 0.5, above.pilot, thin);
      const meet = tryCall(best, () => this.plan.tries.meet);
      this.#put({ meet });
      if (meet !== 'well') this.#costs({ days: MOON_DAYS[meet] / 2 });
      if (meet === 'badly') this.#costs({ tired: 1 });
    }
    return this.#home(crew);
  }
  #home(crew: readonly MoonRider[]): this {
    const { windows } = this.plan.design;
    const down = this.#try('down', 'return', crew, CAPSULE.view * (windows - 1), 22);
    if (down) this.#put({ down });
    return this;
  }
}

let kept: { plan: MoonwalkPlan; choices: string; state: MoonwalkState } | null = null;
/** Everything that has happened after these answers. */
export function flyMoonwalk(plan: MoonwalkPlan, choices: readonly MoonwalkChoice[]): MoonwalkState {
  const said = JSON.stringify(choices);
  if (kept?.plan === plan && kept.choices === said) return kept.state;
  const { state } = new Run(plan, choices).play();
  kept = { plan, choices: said, state };
  return state;
}
/** The next question for the player, or null when there is none any more. */
export const moonwalkChoices = (
  plan: MoonwalkPlan,
  soFar: readonly MoonwalkChoice[] = [],
): MoonwalkQuestion | null => flyMoonwalk(plan, soFar).next;
/** Whether an answer fits the question. The words may be the player's own. */
export const isMoonwalkAnswer = (question: MoonwalkQuestion, choice: unknown): choice is string =>
  typeof choice === 'string' &&
  (question.options.some(({ key }) => key === choice) ||
    (question.ask === 'words' && isWords(choice)));

/** Days of air that are left at the end. Below zero there is none. */
export function moonAir({
  plan,
  went,
  toll,
}: Pick<MoonwalkState, 'plan' | 'went' | 'toll'>): number {
  const needs = went !== false ? 2 * moonWay().days + MOON_DAYS.walk : 1;
  const left = plan.design.air - needs - toll.days;
  // Without a word before the start, or with the switch off, somebody always finds one more bottle.
  return plan.mortal && plan.warned.includes('little-air') ? left : Math.max(0, left);
}

/** m/s that the capsule takes at the water. */
const SOFT = 10;
const GONE = 1.2;
/** What comes of it. A question without an answer goes the way that the crew would take. */
export function endMoonwalk(plan: MoonwalkPlan, choices: readonly MoonwalkChoice[]): MoonwalkEnd {
  const said = [...choices];
  let state = flyMoonwalk(plan, said);
  while (state.next) {
    said.push(state.next.crew);
    state = flyMoonwalk(plan, said);
  }
  const { stays, first, words, errand, landing, down, went, lift } = state;
  const flight = wayHome(plan, down ?? 'well', went ?? false);
  const { strongestPush: push, worn, touchdown } = flight;
  let [home, danger]: [HomeStoryOf, number] = [plan.tied ? 'spare' : 'soft', 0];
  if (moonAir(state) < 0) [home, danger] = ['air', 1];
  else if (worn >= GONE) [home, danger] = ['burnt', 1];
  else if (touchdown > SOFT) [home, danger] = ['fell', 1];
  else if (worn >= 1) [home, danger] = ['hole', DANGER.hole];
  else if (push > TRAINED) [home, danger] = ['steep', dangerOf(push)];
  const about: Readonly<Partial<Record<HomeStoryOf, MoonWarning>>> = {
    hole: 'thin-shield',
    burnt: 'thin-shield',
    fell: 'no-spare',
    air: 'little-air',
  };
  const word = about[home];
  const warned = word !== undefined && plan.warned.includes(word);
  const people = plan.crew.map(({ person, luck, nerve }): MoonwalkFate => {
    const below = person !== stays?.person;
    if (landing?.gone && below) return { person, fate: 'lost' };
    if (home === 'burnt' && warned && plan.mortal) return { person, fate: 'lost' };
    const fate = fateOf(
      { danger, warned, escape: false, spare: false },
      { skills: { nerve } },
      plan.mortal,
      () => luck,
    );
    if (fate === 'lost' || fate === 'retired' || fate === 'hurt') return { person, fate };
    // Whoever pulled the handle after a warning needs some weeks. Everybody else comes home proud.
    if (landing?.ignored && below) return { person, fate: 'scared' };
    if (landing?.gone) return { person, fate: 'scared' };
    if (fate === 'scared' || state.shaken.includes(person)) return { person, fate: 'scared' };
    return { person, fate: first && lift !== null ? 'proud' : 'fine' };
  });
  const lost = people.filter(({ fate }) => fate === 'lost').length;
  const walked = first !== null;
  const story: MoonwalkStory = landing?.gone
    ? lost === 3
      ? 'lost'
      : 'alone'
    : lost > 0
      ? 'lost'
      : walked
        ? 'walked'
        : went
          ? 'turned'
          : 'near';
  const gift = errand ? WALKS[errand.key].gift : 0;
  return {
    outcome: lost > 0 ? 'lost' : walked ? 'success' : 'partial',
    story,
    choices: said,
    people,
    stays: stays?.person ?? null,
    first: first?.person ?? null,
    words,
    landing: landing?.flight.end ?? null,
    errand,
    bonus: errand?.end === 'well' ? gift : errand?.end === 'half' ? gift / 2 : 0,
    home,
    push,
    worn,
    touchdown,
  };
}

/** Days until somebody at home has written to the agency. */
const LETTER = 3;
/** How the three feel afterwards, and what stays on the wall. Money is booked elsewhere. */
export function bookMoonwalk(company: Company, plan: MoonwalkPlan, end: MoonwalkEnd): void {
  const corps = corpsOf(company);
  for (const { person, fate } of end.people)
    cameBack(company, person, fate, end.story === 'alone' ? 'moon' : end.home);
  const home = plan.crew.filter(({ person }) => corps.crew.some((one) => one.person === person));
  // Nobody has been so far away together before.
  for (const [i, a] of home.entries())
    for (const b of home.slice(i + 1)) changeBond(corps, a.person, b.person, 0.2);
  const stayed = plan.crew.find(({ person }) => person === end.stays);
  const one = corps.crew.find(({ person }) => person === end.stays);
  // The one who had to stay needs a while to be happy for the others.
  if (one && stayed && end.first !== null) cheer(one, longsFor(stayed) > 0.6 ? -0.2 : 0.1);
  if (end.story !== 'walked' || end.first === null || company.moonwalk) return;
  const second = plan.crew.find(({ person }) => person !== end.first && person !== end.stays);
  company.moonwalk = {
    day: company.day,
    first: end.first,
    second: second?.person ?? '',
    stayed: end.stays ?? '',
    words: end.words ?? '',
    site: end.landing?.site ?? null,
    errand: end.errand?.key ?? null,
  };
  schedule(company, company.day + LETTER, 'moon-letter');
}
/** Whether what is saved about it can be shown. */
export const isMoonMemory = (value: unknown): value is MoonMemory => {
  if (typeof value !== 'object' || value === null) return false;
  const { day, first, second, stayed, words } = value as Partial<Record<keyof MoonMemory, unknown>>;
  return (
    typeof day === 'number' &&
    [first, second, stayed].every((one) => typeof one === 'string' && one in LONGS) &&
    typeof words === 'string' &&
    isWords(words)
  );
};
