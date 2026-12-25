import {
  CAPSULE,
  CREW_JOBS,
  CREW_ODDS,
  DANGER,
  ESCAPE_TEST,
  HULLS,
  ORBIT_TROUBLES,
  type Seats,
  TAKES_AIR,
  WARNINGS,
  type Warning,
} from '../../../data/company/capsules.ts';
import { type EscapeFlight, PULL, leave } from '../../../sim/escape.ts';
import { type Capsule, type HomeFlight, type WayDown, comeHome } from '../../../sim/reentry.ts';
import { type Change, book, roll } from '../engine.ts';
import type { Company } from '../state.ts';
import type { Astronaut } from '../astronauts/crew.ts';
import { levelOf } from '../land.ts';

/** The crew capsule on the drawing board: what the player chooses, its weight and its danger. */
export interface CapsuleDesign {
  readonly seats: Seats;
  /** Days of air, water and food for everybody. */
  readonly air: number;
  /** mm */
  readonly shield: number;
  /** A rocket on top that pulls it away. */
  readonly escape: boolean;
  /** A second parachute. */
  readonly spare: boolean;
  readonly windows: number;
}
/** What has been tried without people, by the number of seats. Older saves have none of it. */
export interface CapsuleState {
  design: CapsuleDesign;
  dummy: Seats[];
  escape: Seats[];
  /** The last test of the escape rocket, until the player has seen it. */
  test?: EscapeTest;
}

export const FIRST_CAPSULE: CapsuleDesign = {
  seats: 1,
  air: 3,
  shield: 30,
  escape: true,
  spare: true,
  windows: 1,
};
export const capsuleOf = (company: Pick<Company, 'capsule'>): CapsuleState =>
  company.capsule ?? { design: FIRST_CAPSULE, dummy: [], escape: [] };

const within = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

/** Keeps everything inside of what can be built. */
export function fitCapsule({
  seats,
  air,
  shield,
  escape,
  spare,
  windows,
}: CapsuleDesign): CapsuleDesign {
  const { least, most, step } = CAPSULE.shield;
  return {
    seats: seats === 3 ? 3 : 1,
    air: within(Math.round(air), CAPSULE.air.least, CAPSULE.air.most),
    shield: within(Math.round(shield / step) * step, least, most),
    escape,
    spare,
    windows: within(Math.round(windows), 1, CAPSULE.windows.length),
  };
}

/** Days of air beyond the plan that are enough for everything that can take longer. */
const SPARE_AIR = 2;
/** The capsule for a job, or null for one without people: as it was drawn, with the seats that it needs. */
export function capsuleFor(
  company: Pick<Company, 'capsule'>,
  job: string | null,
): CapsuleDesign | null {
  const needs = CREW_JOBS[job ?? ''];
  if (!needs) return null;
  const { design } = capsuleOf(company);
  const air = design.air < needs.days ? needs.days + SPARE_AIR : design.air;
  return fitCapsule({ ...design, seats: needs.seats, air });
}

/** kg of each part that the player chooses. */
export function capsuleWeights({ seats, air, shield, escape, spare, windows }: CapsuleDesign) {
  const hull = HULLS[seats];
  return {
    hull: hull.hull,
    people: CAPSULE.person * seats,
    air: CAPSULE.day * seats * air,
    shield: (hull.shield * CAPSULE.shield.dense * shield) / 1000,
    escape: escape ? hull.escape : 0,
    spare: spare ? hull.spare.mass : 0,
    windows: CAPSULE.window * windows,
  };
}
/** kg on top of the rocket. This is the payload of a flight with people. */
export const capsuleMass = (design: CapsuleDesign): number =>
  Math.round(Object.values(capsuleWeights(design)).reduce((sum, kg) => sum + kg, 0));

/** The capsule as the calculation of the way home wants it. */
export function fallingCapsule(design: CapsuleDesign, lift: number): Capsule {
  const { width, service, cloth, spare } = HULLS[design.seats];
  return {
    mass: capsuleMass(design) - service - capsuleWeights(design).escape,
    width,
    drag: 1.3,
    lift,
    round: width * 1.05,
    shield: { depth: design.shield, takes: 7e9, strongest: 6e5 },
    parachute: cloth,
    spare: design.spare ? spare.cloth : 1,
    opens: 3.2,
    crew: design.seats,
    strongestPush: 8,
  };
}

/** How well somebody steers through the air: tilted it floats longer, and it turns round itself else. */
export const STEERING = {
  well: { lift: 0.27, burn: 120 },
  half: { lift: 0.12, burn: 120 },
  badly: { lift: 0, burn: 220 },
} as const;
export type Steered = keyof typeof STEERING;
/** The orbit that people fly in, km and degrees. */
export const CREW_ORBIT = { altitude: 200, latitude: 37 } as const;
/** Seconds from the bang of the first parachute to the knife, if it stays tied up. */
export const CUTS = 5;

/** The way home of this capsule. */
export function crewHome(
  design: CapsuleDesign,
  steered: Steered,
  way: Pick<WayDown, 'shield' | 'wind' | 'record'> & { readonly tied?: boolean } = {},
): HomeFlight {
  const { lift, burn } = STEERING[steered];
  const { service: mass, thrust } = HULLS[design.seats];
  const { tied = false, ...more } = way;
  return comeHome(fallingCapsule(design, lift), CREW_ORBIT, {
    burn,
    service: { mass, thrust },
    ...more,
    ...(tied && (design.spare ? { held: Infinity, cut: CUTS } : { held: Infinity })),
  });
}

/**
 * Share of a whole shield that each way of steering takes, and the push of the worst of them, g. The
 * heat does not know about flaws.
 */
type ShieldUse = Readonly<Record<Steered | 'push', number>>;
const eaten = new Map<string, ShieldUse>();
export function shieldUse(design: CapsuleDesign): ShieldUse {
  const key = [capsuleMass({ ...design, escape: false }), design.seats, design.shield].join(' ');
  const known = eaten.get(key);
  if (known) return known;
  const { worn: badly, strongestPush: push } = crewHome(design, 'badly');
  const use = {
    well: crewHome(design, 'well').worn,
    half: crewHome(design, 'half').worn,
    badly,
    push,
  };
  eaten.set(key, use);
  return use;
}

/** What is needed to say what could go wrong. */
export interface CrewRisk {
  readonly design: CapsuleDesign;
  /** Days that they stay. */
  readonly days: number;
  /** The dummy has flown in a capsule like this, and its escape rocket was tried. */
  readonly dummy: boolean;
  readonly escape: boolean;
}
export const riskOf = (state: CapsuleState, days: number): CrewRisk => ({
  design: state.design,
  days,
  dummy: state.dummy.includes(state.design.seats),
  escape: state.escape.includes(state.design.seats),
});

const flawOdds = ({ dummy }: CrewRisk) => CREW_ODDS.flaw[dummy ? 'tried' : 'untried'];
/** Days of air that are used if everything takes longer: a day of waiting, and a fire. */
const LONGEST = 1 + CREW_ODDS.costs.badly;

/**
 * Everything that somebody says aloud before the launch. The rule behind it: whatever the calculation
 * could kill anybody with is on this list. So whoever has no warning here comes home alive.
 */
export function warningsOf(risk: CrewRisk, crew: readonly Astronaut[]): Warning[] {
  const { design, days, dummy, escape } = risk;
  const use = shieldUse(design);
  const worst = Math.max(use.well, use.half, use.badly) / flawOdds(risk).least;
  const yes: Readonly<Record<Warning, boolean>> = {
    'no-escape': !design.escape,
    'no-escape-test': design.escape && !escape,
    'no-dummy': !dummy,
    'thin-shield': worst >= 1,
    'no-spare': !design.spare,
    'little-air': days + LONGEST > design.air,
    tired: crew.some(({ tired }) => tired > 0.6),
    untrained: crew.some(({ tests, weeks }) => tests === 0 && !weeks.simulator),
  };
  return WARNINGS.filter((key) => yes[key]);
}

/** The chance that a danger hurts somebody, or worse, as `fateOf` throws it. */
const harms = (danger: number, guard = 1) => Math.min(1, danger * guard * NERVE);
/** Somebody with a steady hand, as most have after their training. */
const NERVE = 1 - 0.03 * 5;
const EXACT = 0.68;
const STEERED = ['well', 'half', 'badly'] as const;
/** So many rockets that break do it low, where only the escape rocket helps. */
const BREAKS_LOW = 0.85;
/** g that everybody has trained for. */
export const TRAINED = 7;
/** What a steep way down does to people. */
export const dangerOf = (push: number) =>
  push > TRAINED ? 0.05 + DANGER.push * (push - TRAINED) : 0;

/**
 * 0 to 1: the chance that somebody of the usual kind comes home unhurt. `rocket` is the chance that
 * the rocket below does what it should. It counts the same odds that a flight throws.
 */
export function chanceHome(risk: CrewRisk, rocket = 0.9): number {
  const { design, days, dummy, escape } = risk;
  const { late: lates, tied: ties, waits, costs } = CREW_ODDS;
  const late = lates[escape ? 'tried' : 'untried'];
  const low = design.escape
    ? late * harms(DANGER.late, 0.4) + (1 - late) * harms(DANGER.escaped, 0.4)
    : harms(DANGER.alone);
  const broken = BREAKS_LOW * low + (1 - BREAKS_LOW) * harms(DANGER.high);
  // A better view makes the hands more exact.
  const exact = EXACT + (CAPSULE.view * (design.windows - 1)) / 2;
  const handled = { well: exact, half: (1 - exact) * 0.4, badly: (1 - exact) * 0.6 };
  const flaw = flawOdds(risk);
  const use = shieldUse(design);
  const below = (share: number) => within((share - flaw.least) / (flaw.most - flaw.least), 0, 1);
  let fire = 0;
  let air = 0;
  for (const how of STEERED) {
    // Above 1.2 it burns, and between the two it has a hole.
    const burnt = below(use[how] / 1.2);
    const hole = below(use[how]) - burnt;
    fire += handled[how] * flaw.chance * (burnt + hole * harms(DANGER.hole));
    for (const [day, chance] of [
      [0, 1 - waits],
      [1, waits],
    ] as const) {
      const left = design.air - days - day;
      const smoky = TAKES_AIR.length / ORBIT_TROUBLES.length;
      const short = left < 0 ? 1 : left < costs[how] ? smoky : 0;
      air += chance * handled[how] * short * harms(1);
    }
  }
  const water = design.spare ? 0 : ties[dummy ? 'tried' : 'untried'] * harms(1);
  const bad = handled.badly;
  const steep = harms(dangerOf(use.push));
  const trouble = bad * harms(DANGER.badly) + (1 - bad) * bad * steep;
  const home = (1 - fire) * (1 - water) * (1 - air) * (1 - trouble);
  return rocket * home + (1 - rocket) * (1 - broken);
}

/** The test on the pad: only the capsule, the rocket on top, and nobody in it. */
export interface EscapeTest {
  readonly design: CapsuleDesign;
  /** It lit a second too late. That is found and mended after the test. */
  readonly late: boolean;
}
export const LATE = 1.1;
export const escapeFlight = ({ design, late }: EscapeTest): EscapeFlight =>
  leave(
    {
      mass: fallingCapsule(design, 0).mass,
      width: HULLS[design.seats].width,
      cloth: HULLS[design.seats].cloth,
    },
    { height: 14, speed: 0, climb: Math.PI / 2 },
    { ...PULL, after: late ? LATE : 0 },
  );

export const saveCapsule =
  (design: CapsuleDesign): Change =>
  (company) => {
    company.capsule = { ...capsuleOf(company), design: fitCapsule(design) };
    return null;
  };

/** Whether the escape rocket of the capsule was never tried, though it has one. */
export function wantsEscapeTest(company: Company, job: string | null = null): boolean {
  const { design, escape } = capsuleOf(company);
  const { seats } = capsuleFor(company, job) ?? design;
  return design.escape && !escape.includes(seats);
}
/** Why it cannot be tried now, or null. */
export function escapeClosed(company: Company): string | null {
  if (!capsuleOf(company).design.escape) return 'no-escape-rocket';
  if (levelOf(company, 'pad') === 0) return 'rocket-no-pad';
  // One that stands there is brought to the side for the afternoon.
  if (company.hangar?.rocket?.stage === 'rolling') return 'pad-not-free';
  return company.money < ESCAPE_TEST.cost ? 'not-enough-money' : null;
}
/** Fires the escape rocket on the pad. The dice are thrown here, and the film shows what they said. */
export const tryEscape =
  (job: string | null = null): Change =>
  (company) => {
    const closed = escapeClosed(company);
    if (closed) return closed;
    const state = capsuleOf(company);
    const design = capsuleFor(company, job) ?? state.design;
    book(company, 'tests', -ESCAPE_TEST.cost);
    // Everybody wants to see it once, and the insurance pays for the seats.
    if (wantsEscapeTest(company, job)) book(company, 'contract', ESCAPE_TEST.pay);
    const late = roll(company) < CREW_ODDS.late.untried;
    company.capsule = {
      ...state,
      escape: [...new Set([...state.escape, design.seats])],
      test: { design, late },
    };
    return null;
  };
/** The player has seen the test. */
export const readEscape = (): Change => (company) => {
  delete company.capsule?.test;
  return null;
};

/** Whether a saved capsule can be used. One that is broken is thrown away, and a new one is drawn. */
export function isCapsule(value: unknown): value is CapsuleState {
  if (typeof value !== 'object' || value === null) return false;
  const { design, dummy, escape, test } = value as Partial<Record<keyof CapsuleState, unknown>>;
  const isTest = (one: unknown) =>
    typeof one === 'object' && one !== null && isDesign((one as EscapeTest).design);
  return (
    isDesign(design) &&
    Array.isArray(dummy) &&
    Array.isArray(escape) &&
    (test === undefined || isTest(test))
  );
}
export function isDesign(value: unknown): value is CapsuleDesign {
  if (typeof value !== 'object' || value === null) return false;
  const now = value as CapsuleDesign;
  const fit = fitCapsule(now);
  return (
    [now.air, now.shield, now.windows].every(Number.isFinite) &&
    typeof now.escape === 'boolean' &&
    typeof now.spare === 'boolean' &&
    (Object.keys(fit) as (keyof CapsuleDesign)[]).every((key) => fit[key] === now[key])
  );
}
