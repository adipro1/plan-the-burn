import { BODIES } from '../../data/company/bodies.ts';
import type { BodyInfo } from '../../data/company/bodies.ts';
import { findMission } from '../../data/company/missions.ts';
import type { Cargo } from '../../data/company/missions.ts';
import { PARTS } from '../../data/company/parts.ts';
import type { Gives, PartFunction, PartInfo, Quality } from '../../data/company/parts.ts';
import { findTwist, together } from '../../data/company/twists.ts';
import type { Twist } from '../../data/company/twists.ts';
import { newId } from './engine.ts';
import type { Change, Refusal } from './engine.ts';
import { hallLimit } from './land.ts';
import { knows } from './research.ts';
import { cents, itemInfo, priceOf, supplierOf } from './shop.ts';
import type { Suppliers } from './shop.ts';
import type { Company, Contract, Design } from './state.ts';

/** What a mission asks of a spacecraft. */
export interface Needs extends Twist {
  /** Beyond radio, battery and panels, which every satellite needs. */
  readonly functions: readonly PartFunction[];
  /** m/s that the craft has to be able to change its speed by. */
  readonly deltaV: number;
  /** km above the ground. */
  readonly altitude: number;
  /** What the client brings along. */
  readonly cargo?: Cargo;
}

/** What a mission asks for, with the wishes of its client and the place of one of its satellites. */
export function needsOf(mission: string, twists: readonly string[] = [], leg = 0): Needs {
  const found = findMission(mission);
  const place = found.legs?.[leg];
  return {
    functions: found.equipment,
    deltaV: found.deltaV ?? 0,
    altitude: place?.altitude ?? found.altitude,
    ...(found.cargo && { cargo: found.cargo }),
    ...together(found.twist, place?.twist, ...twists.map(findTwist)),
  };
}

/** What the next satellite for a contract has to do. */
export const needsFor = (
  { mission, twists }: Pick<Contract, 'mission' | 'twists'>,
  leg?: number,
): Needs => needsOf(mission, twists, leg);

/** A body and its parts, saved or not, and who delivers them if that is known. */
export type Plan = Pick<Design, 'body' | 'parts'> & { readonly suppliers?: Suppliers };

export interface Problem {
  readonly problem: string;
  /** The one change that the game suggests. */
  readonly change: string;
}
export interface Check {
  /** kg with full tanks. */
  readonly mass: number;
  /** M at normal prices. */
  readonly price: number;
  /** m/s with everything on board. */
  readonly deltaV: number;
  /** W, averaged over one orbit. */
  readonly power: { readonly makes: number; readonly uses: number };
  /** Wh for the dark part of the orbit. */
  readonly battery: { readonly has: number; readonly needs: number };
  /** Places that the folded parts take in the box. */
  readonly room: number;
  /** M with the prices of whoever delivers. */
  readonly bill: number;
  readonly gives: Required<Gives>;
  readonly problems: readonly Problem[];
}

const EARTH_RADIUS = 6371;
const EARTH_PULL = 398600;
const STANDARD_GRAVITY = 9.80665;
/** Where a satellite goes if no mission says otherwise, km. */
const USUAL_ALTITUDE = 500;
/** A battery lasts for years only if it is never drained further than this. */
const BATTERY_USE = 0.4;
/** Share of the fuel that is lost to steering, with the simple steering and with a star tracker. */
const WASTE = { simple: 0.1, exact: 0.02 } as const;
const LONGEST_NAME = 40;

const EVERY_SATELLITE: readonly PartFunction[] = ['radio', 'battery', 'panel'];

/** Saves a new design. It may still be incomplete. */
export function saveDesign(name: string, body: string, parts: Design['parts']): Change {
  return (company) => {
    const why = badName(name) ?? misfit({ body, parts });
    if (why) return why;
    addDesign(company, name, { body, parts });
    return null;
  };
}

export function copyDesign(id: number, name: string): Change {
  return (company) => {
    const design = findDesign(company, id);
    if (!design) return 'unknown-design';
    const why = badName(name);
    if (why) return why;
    addDesign(company, name, design);
    return null;
  };
}

export function renameDesign(id: number, name: string): Change {
  return (company) => {
    const design = findDesign(company, id);
    if (!design) return 'unknown-design';
    const why = badName(name);
    if (why) return why;
    design.name = name.trim();
    return null;
  };
}

export const findDesign = (company: Company, id: number): Design | undefined =>
  company.designs.find((design) => design.id === id);

/** True for the same body with the same parts in the same spots, whatever the name. */
export function sameDesign(a: Plan, b: Plan): boolean {
  const spots = Object.keys(a.parts);
  return (
    a.body === b.body &&
    spots.length === Object.keys(b.parts).length &&
    spots.every((spot) => a.parts[spot] === b.parts[spot])
  );
}

function addDesign(company: Company, name: string, plan: Plan): void {
  // What has proven itself stays proven under another name.
  const twin = company.designs.find((design) => sameDesign(design, plan));
  company.designs.push({
    id: newId(company),
    name: name.trim(),
    body: plan.body,
    parts: { ...plan.parts },
    flown: twin?.flown ?? 0,
  });
}

function badName(name: string): Refusal | null {
  if (name.trim() === '') return 'name-missing';
  return name.trim().length > LONGEST_NAME ? 'name-too-long' : null;
}

function misfit({ body, parts }: Plan): Refusal | null {
  const info = BODIES[body];
  if (!info) return 'unknown-body';
  for (const [spot, key] of Object.entries(parts)) {
    const place = info.spots[spot];
    if (!place) return 'unknown-spot';
    const part = PARTS[key];
    if (!part) return 'unknown-part';
    if (!place.accepts.includes(part.function)) return 'part-does-not-fit';
  }
  return null;
}

/**
 * Everything that the designer shows about a plan. Without needs, only what every satellite must
 * have is checked. The first problem in the list is the one to solve first.
 */
export function check(plan: Plan, needs: Needs | null, company: Company): Check {
  const body = BODIES[plan.body];
  if (!body) throw new Error(`There is no body ${plan.body}.`);
  const problems = gapsOf(plan, needs, company).map((problem) => ({
    problem,
    change: changeFor(problem, plan, needs, company),
  }));
  return { ...measure(plan, body, needs), problems };
}

/** Whether a plan can do the job. Much quicker than the full check, because it gives no advice. */
export const works = (plan: Plan, needs: Needs | null, company: Company): boolean =>
  gapsOf(plan, needs, company).length === 0;

type Numbers = Omit<Check, 'problems'>;

const none: Required<Gives> = { sharp: 0, signal: 0, warmth: 0, life: 0, hearing: 0 };
/** Helpers that add to what an instrument can do, and are worth nothing without it. */
const HELPS: Readonly<Partial<Record<Quality, PartFunction>>> = {
  sharp: 'camera',
  hearing: 'receiver',
};

function measure(plan: Plan, body: BodyInfo, needs: Needs | null): Numbers {
  const parts = fitted(plan);
  const uses = body.uses + sum(parts, (part) => part.uses) + (needs?.cargo?.uses ?? 0);
  const { sunlit, darkHours } = orbit(needs?.altitude ?? USUAL_ALTITUDE);
  const gives = { ...none };
  for (const part of parts)
    for (const [key, value] of Object.entries(part.gives ?? {}) as [Quality, number][])
      if (!HELPS[key] || has(plan, HELPS[key])) gives[key] += value;
  const { suppliers = 'standard' } = plan;
  return {
    mass: massOf(plan, needs?.cargo),
    price: cents(body.price + sum(parts, (part) => part.price)),
    deltaV: deltaV(plan, needs?.cargo),
    power: { makes: sum(parts, (part) => part.makes ?? 0) * sunlit, uses },
    battery: {
      has: sum(parts, (part) => part.stores ?? 0) * BATTERY_USE,
      needs: uses * Math.max(darkHours, needs?.dark ?? 0),
    },
    room: sum(parts, (part) => part.room),
    bill: cents(
      sum(Object.entries({ body: plan.body, ...plan.parts }), ([spot, key]) =>
        priceOf(key, supplierOf(suppliers, spot)),
      ),
    ),
    gives,
  };
}

/** kg with full tanks and with what the client brings along. */
export function massOf(plan: Plan, cargo?: Cargo): number {
  const dry = (itemInfo(plan.body)?.mass ?? 0) + (cargo?.mass ?? 0);
  return dry + sum(fitted(plan), (part) => part.mass + (part.propellant ?? 0));
}

/** The rocket equation, less the fuel that steering uses up. */
function deltaV(plan: Plan, cargo?: Cargo): number {
  const parts = fitted(plan);
  const engine = parts.find((part) => part.function === 'engine');
  const fuel = sum(parts, (part) => part.propellant ?? 0);
  if (!engine?.isp || fuel === 0) return 0;
  const mass = massOf(plan, cargo);
  const exact = parts.some((part) => part.function === 'guidance');
  const useful = 1 - (exact ? WASTE.exact : WASTE.simple);
  return engine.isp * STANDARD_GRAVITY * Math.log(mass / (mass - fuel)) * useful;
}

/** Share of a low, round orbit in sunlight, and the hours of darkness in each round. */
function orbit(altitude: number): { sunlit: number; darkHours: number } {
  const radius = EARTH_RADIUS + altitude;
  const dark = Math.asin(EARTH_RADIUS / radius) / Math.PI;
  const hours = (2 * Math.PI * Math.sqrt(radius ** 3 / EARTH_PULL)) / 3600;
  return { sunlit: 1 - dark, darkHours: dark * hours };
}

/** What a part really gives on its orbit: W averaged over day and night, and Wh for each night. */
export function usable({ makes = 0, stores = 0 }: PartInfo, altitude: number) {
  return { makes: makes * orbit(altitude).sunlit, stores: stores * BATTERY_USE };
}

/** Everything that is wrong with a plan, by name. The one to solve first is the first. */
function gapsOf(plan: Plan, needs: Needs | null, company: Company): string[] {
  const body = BODIES[plan.body];
  if (!body) return ['unknown-body'];
  const { mass, power, battery, room, bill, gives, deltaV: range } = measure(plan, body, needs);
  const gaps: string[] = [];
  if ([plan.body, ...Object.values(plan.parts)].some((key) => !canUse(company, key)))
    gaps.push('not-researched');
  gaps.push(...missingFunctions(plan, needs).map((missing) => `no-${missing}`));
  if (mass > body.limit) gaps.push('too-heavy');
  const hall = hallLimit(company);
  // Before there is a hall, that is the problem, and not its size.
  if (hall > 0 && mass > hall) gaps.push('hall-too-small');
  // Without engine or tank, the missing part is the problem to talk about.
  if (needs && has(plan, 'engine') && has(plan, 'tank') && range < needs.deltaV)
    gaps.push('not-enough-fuel-range');
  if (has(plan, 'panel') && power.makes < power.uses) gaps.push('not-enough-power');
  if (has(plan, 'battery') && battery.has < battery.needs) gaps.push('battery-too-small');
  const radios = fitted(plan).filter((part) => part.function === 'radio');
  if (needs && radios.length > 0 && !radios.some(({ reach }) => (reach ?? 0) >= needs.altitude))
    gaps.push('radio-too-weak');
  if (!needs) return gaps;
  if (needs.most !== undefined && mass > needs.most) gaps.push('too-heavy-for-seat');
  if (needs.room !== undefined && room > needs.room) gaps.push('too-big');
  if (needs.watts !== undefined && power.uses > needs.watts) gaps.push('too-warm');
  for (const [key, wanted] of Object.entries(needs.asks ?? {}) as [Quality, number][])
    // A missing instrument is one problem and not two.
    if (gives[key] < wanted && has(plan, HELPS[key] ?? 'panel')) gaps.push(`more-${key}`);
  if (needs.still && fitted(plan).some(({ moves }) => moves)) gaps.push('something-moves');
  const from = Object.keys({ body: 0, ...plan.parts });
  if (needs.fresh && from.some((spot) => supplierOf(plan.suppliers ?? {}, spot) === 'surplus'))
    gaps.push('second-hand');
  if (needs.budget !== undefined && bill > needs.budget) gaps.push('over-budget');
  return gaps;
}

function missingFunctions(plan: Plan, needs: Needs | null): PartFunction[] {
  const wanted = new Set([...EVERY_SATELLITE, ...(needs?.functions ?? [])]);
  // A mission that asks for a change of speed needs something to do it with.
  if (needs && needs.deltaV > 0) wanted.add('engine');
  if (plan.parts['engine'] !== undefined || wanted.has('engine')) wanted.add('tank');
  return [...wanted].filter((wantedFunction) => !has(plan, wantedFunction));
}

/** What needs less power than its rival. */
const HUNGRY = ['rod-antenna', 'wide-camera', 'ship-receiver'];
/** What can be swapped in to solve a problem, the first idea first. */
const SWAPS: Readonly<Record<string, readonly string[]>> = {
  'too-heavy': [
    'small-satellite-light',
    'small-tank',
    'rod-antenna',
    'small-battery',
    'wide-camera',
    'catch-net',
    'fixed-panels',
    'ship-receiver',
  ],
  'too-heavy-for-seat': [
    'pouch-battery',
    'spring-antenna',
    'small-battery',
    'fixed-panels',
    'folding-panel',
    'wide-camera',
    'ship-receiver',
    'catch-net',
    'small-tank',
    'reliable-computer',
    'small-satellite-light',
  ],
  'too-big': [
    'pouch-battery',
    'spring-antenna',
    'wide-camera',
    'fixed-panels',
    'ship-receiver',
    'small-battery',
    'reliable-computer',
    'small-tank',
    'catch-net',
  ],
  'too-warm': ['insulating-foil', 'rod-antenna', 'spring-antenna', 'reliable-computer'],
  'something-moves': ['rod-antenna', 'strong-antenna', 'long-panels', 'fixed-panels'],
  'not-enough-fuel-range': [
    'large-tank',
    'small-thruster',
    'star-tracker',
    'small-satellite-light',
  ],
  'not-enough-power': ['long-panels', 'folding-panel', ...HUNGRY],
  'battery-too-small': ['large-battery', 'pouch-battery', ...HUNGRY],
  'radio-too-weak': ['strong-antenna', 'spring-antenna'],
  'more-sharp': ['earth-camera', 'star-tracker'],
  'more-signal': ['spring-antenna', 'strong-antenna'],
  'more-warmth': ['insulating-foil', 'electric-heater', 'large-battery'],
  'more-life': ['reliable-computer', 'twin-computer'],
  'more-hearing': ['double-receiver', 'star-tracker'],
};
/** What to do where no other part helps. */
const OTHERWISE: Readonly<Record<string, string>> = {
  'not-researched': 'use-known-parts',
  'hall-too-small': 'upgrade-hall',
  'not-enough-fuel-range': 'save-weight-or-research-engine',
  'over-budget': 'cheaper-suppliers',
  'second-hand': 'new-parts',
  'something-moves': 'remove-part',
};

/** The one change that solves a problem, if there is one that the player can make today. */
function changeFor(problem: string, plan: Plan, needs: Needs | null, company: Company): string {
  if (problem.startsWith('no-')) return `add-${problem.slice(3)}`;
  const swaps = SWAPS[problem];
  const extra = problem === 'not-enough-fuel-range' ? undefined : leaveOut(plan, needs);
  const otherwise =
    OTHERWISE[problem] ??
    (problem.startsWith('more-') ? 'ask-the-lab' : extra) ??
    (/heavy|big/.test(problem) ? 'remove-part' : 'use-less-power');
  if (!swaps) return otherwise;
  const solves = (other: Plan) => !gapsOf(other, needs, company).includes(problem);
  return suggest(plan, company, swaps, solves, otherwise);
}

const canUse = (company: Company, key: string): boolean => {
  const needs = itemInfo(key)?.needs ?? null;
  return needs === null || knows(company, needs);
};

/**
 * A swap that the player can make today and that really solves the problem. If one is not enough,
 * it is the first of the fewest that solve it together.
 */
function suggest(
  plan: Plan,
  company: Company,
  swaps: readonly string[],
  solves: (plan: Plan) => boolean,
  otherwise: string,
): string {
  const possible = swaps.filter(
    (key) => canUse(company, key) && !sameDesign(withItem(plan, key), plan) && replaces(plan, key),
  );
  const swapped = (from: Plan, left: number, start: number): string | undefined =>
    possible.find((key, at) => {
      if (at < start) return false;
      const next = withItem(from, key);
      return left === 1 ? solves(next) : swapped(next, left - 1, at + 1) !== undefined;
    });
  for (let count = 1; count <= possible.length; count++) {
    const found = swapped(plan, count, 0);
    if (found !== undefined) return `use-${found}`;
  }
  return otherwise;
}

/** A part that the job would work without, as the last thing that can help. */
function leaveOut(plan: Plan, needs: Needs | null): string | undefined {
  const extras = (['computer', 'guidance', 'cover'] as const).filter((one) => {
    if (!has(plan, one) || needs?.functions.includes(one)) return false;
    const parts = Object.entries(plan.parts).filter(([, key]) => PARTS[key]?.function !== one);
    const without = { ...plan, parts: Object.fromEntries(parts) };
    const { gives } = measure(without, BODIES[plan.body]!, needs);
    return Object.entries(needs?.asks ?? {}).every(
      ([key, wanted]) => gives[key as Quality] >= wanted,
    );
  });
  return extras[0] && `leave-out-${extras[0]}`;
}

/** What can be added to any satellite, and not only swapped for another one. */
const ADDED: readonly PartFunction[] = ['guidance', 'cover', 'computer'];
/** Whether a part takes the place of another one, or an empty one that is always there. */
const replaces = (plan: Plan, key: string): boolean => {
  const part = PARTS[key];
  return !part || ADDED.includes(part.function) || has(plan, part.function);
};

/** The parts and bodies that solve a problem, so that the workshop can point at them. */
export function helpers(change: string): string[] {
  const [, verb = '', what = ''] = /^(use|add)-(.+)$/.exec(change) ?? [];
  if (verb === 'use') return itemInfo(what) ? [what] : [];
  return Object.entries(PARTS)
    .filter(([, part]) => part.function === what)
    .map(([key]) => key);
}

/** The plan with another body, or with a part in the spot made for it. */
function withItem(plan: Plan, key: string): Plan {
  const part = PARTS[key];
  if (!part) return { ...plan, body: key };
  const spots = Object.entries(BODIES[plan.body]?.spots ?? {});
  const spot = spots.find(([, { accepts }]) => accepts.includes(part.function))?.[0];
  return spot === undefined ? plan : { ...plan, parts: { ...plan.parts, [spot]: key } };
}

const known = new WeakMap<Plan['parts'], readonly PartInfo[]>();
/** Thousands of plans are compared at a time, and each is looked at many times. */
function fitted({ parts }: Plan): readonly PartInfo[] {
  const list = known.get(parts) ?? Object.values(parts).flatMap((key) => PARTS[key] ?? []);
  known.set(parts, list);
  return list;
}

const has = (plan: Plan, wanted: PartFunction): boolean =>
  fitted(plan).some((part) => part.function === wanted);

const sum = <T>(list: readonly T[], value: (one: T) => number): number =>
  list.reduce((total, one) => total + value(one), 0);
