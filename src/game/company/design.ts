import { BODIES } from '../../data/company/bodies.ts';
import type { BodyInfo } from '../../data/company/bodies.ts';
import { findMission } from '../../data/company/missions.ts';
import type { Cargo } from '../../data/company/missions.ts';
import { PARTS } from '../../data/company/parts.ts';
import type { PartFunction, PartInfo } from '../../data/company/parts.ts';
import { newId } from './engine.ts';
import type { Change, Refusal } from './engine.ts';
import { hallLimit } from './land.ts';
import { knows } from './research.ts';
import { cents, itemInfo } from './shop.ts';
import type { Company, Design } from './state.ts';

/** What a mission asks of a spacecraft. */
export interface Needs {
  /** Beyond radio, battery and panels, which every satellite needs. */
  readonly functions: readonly PartFunction[];
  /** m/s that the craft has to be able to change its speed by. */
  readonly deltaV: number;
  /** km above the ground. */
  readonly altitude: number;
  /** What the client brings along. */
  readonly cargo?: Cargo;
}

/** What the mission of a contract asks for. */
export function needsOf(mission: string): Needs {
  const found = findMission(mission);
  return {
    functions: found.equipment,
    deltaV: found.deltaV ?? 0,
    altitude: found.altitude,
    ...(found.cargo && { cargo: found.cargo }),
  };
}

/** A body and its parts, saved or not. */
export type Plan = Pick<Design, 'body' | 'parts'>;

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
  const numbers = measure(plan, body, needs);
  const problems = [
    ...unknownParts(plan, company),
    ...missingParts(plan, needs),
    ...weightProblems(plan, body, numbers.mass, needs, company),
    ...rangeProblem(plan, needs, company),
    ...powerProblems(plan, numbers, needs, company),
    ...radioProblem(plan, needs),
  ];
  return { ...numbers, problems };
}

type Numbers = Omit<Check, 'problems'>;

function measure(plan: Plan, body: BodyInfo, needs: Needs | null): Numbers {
  const parts = fitted(plan);
  const uses = body.uses + sum(parts, (part) => part.uses) + (needs?.cargo?.uses ?? 0);
  const { sunlit, darkHours } = orbit(needs?.altitude ?? USUAL_ALTITUDE);
  return {
    mass: massOf(plan, needs?.cargo),
    price: cents(body.price + sum(parts, (part) => part.price)),
    deltaV: deltaV(plan, needs?.cargo),
    power: { makes: sum(parts, (part) => part.makes ?? 0) * sunlit, uses },
    battery: {
      has: sum(parts, (part) => part.stores ?? 0) * BATTERY_USE,
      needs: uses * darkHours,
    },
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

function unknownParts(plan: Plan, company: Company): Problem[] {
  const closed = [plan.body, ...Object.values(plan.parts)].some((key) => {
    const needs = itemInfo(key)?.needs ?? null;
    return needs !== null && !knows(company, needs);
  });
  return closed ? [{ problem: 'not-researched', change: 'use-known-parts' }] : [];
}

function missingParts(plan: Plan, needs: Needs | null): Problem[] {
  const wanted = new Set([...EVERY_SATELLITE, ...(needs?.functions ?? [])]);
  // A mission that asks for a change of speed needs something to do it with.
  if (needs && needs.deltaV > 0) wanted.add('engine');
  if (plan.parts['engine'] !== undefined || wanted.has('engine')) wanted.add('tank');
  return [...wanted]
    .filter((wantedFunction) => !has(plan, wantedFunction))
    .map((missing) => ({ problem: `no-${missing}`, change: `add-${missing}` }));
}

function weightProblems(
  plan: Plan,
  body: BodyInfo,
  mass: number,
  needs: Needs | null,
  company: Company,
): Problem[] {
  const problems: Problem[] = [];
  if (mass > body.limit) {
    const fits = (other: Plan) => massOf(other, needs?.cargo) <= (BODIES[other.body]?.limit ?? 0);
    problems.push({
      problem: 'too-heavy',
      change: suggest(
        plan,
        company,
        [
          'small-satellite-light',
          'small-tank',
          'rod-antenna',
          'small-battery',
          'wide-camera',
          'catch-net',
          'fixed-panels',
          'ship-receiver',
        ],
        fits,
        leaveOut(plan, needs) ?? 'remove-part',
      ),
    });
  }
  const hall = hallLimit(company);
  // Before there is a hall, that is the problem, and not its size.
  if (hall > 0 && mass > hall) problems.push({ problem: 'hall-too-small', change: 'upgrade-hall' });
  return problems;
}

function rangeProblem(plan: Plan, needs: Needs | null, company: Company): Problem[] {
  // Without engine or tank, the missing part is the problem to talk about.
  if (
    !needs ||
    deltaV(plan, needs.cargo) >= needs.deltaV ||
    !has(plan, 'engine') ||
    !has(plan, 'tank')
  )
    return [];
  const better = ['large-tank', 'small-thruster', 'star-tracker', 'small-satellite-light'];
  const reaches = (other: Plan) => deltaV(other, needs.cargo) >= needs.deltaV;
  return [
    {
      problem: 'not-enough-fuel-range',
      change: suggest(plan, company, better, reaches, 'save-weight-or-research-engine'),
    },
  ];
}

function powerProblems(
  plan: Plan,
  { power, battery }: Numbers,
  needs: Needs | null,
  company: Company,
): Problem[] {
  const problems: Problem[] = [];
  const otherwise = leaveOut(plan, needs) ?? 'use-less-power';
  const numbers = (other: Plan) => measure(other, BODIES[other.body]!, needs);
  if (has(plan, 'panel') && power.makes < power.uses) {
    const enough = (other: Plan) => numbers(other).power.makes >= numbers(other).power.uses;
    const swaps = ['folding-panel', ...HUNGRY];
    const change = suggest(plan, company, swaps, enough, otherwise);
    // Better panels would help too, but nobody here knows how to build them yet.
    const later = !canUse(company, 'folding-panel') && enough(withItem(plan, 'folding-panel'));
    const or = later && change !== otherwise ? '-or-research-panels' : '';
    problems.push({ problem: 'not-enough-power', change: change + or });
  }
  if (has(plan, 'battery') && battery.has < battery.needs) {
    const enough = (other: Plan) => numbers(other).battery.has >= numbers(other).battery.needs;
    const change = suggest(plan, company, ['large-battery', ...HUNGRY], enough, otherwise);
    problems.push({ problem: 'battery-too-small', change });
  }
  return problems;
}

function radioProblem(plan: Plan, needs: Needs | null): Problem[] {
  const radios = fitted(plan).filter((part) => part.function === 'radio');
  if (!needs || radios.length === 0) return [];
  if (radios.some((radio) => (radio.reach ?? 0) >= needs.altitude)) return [];
  return [{ problem: 'radio-too-weak', change: 'use-strong-antenna' }];
}

/** What needs less power than its rival. */
const HUNGRY = ['rod-antenna', 'wide-camera', 'ship-receiver'];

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
  const works = (from: Plan, left: number, start: number): string | undefined =>
    possible.find((key, at) => {
      if (at < start) return false;
      const next = withItem(from, key);
      return left === 1 ? solves(next) : works(next, left - 1, at + 1) !== undefined;
    });
  for (let count = 1; count <= possible.length; count++) {
    const found = works(plan, count, 0);
    if (found !== undefined) return `use-${found}`;
  }
  return otherwise;
}

/** A part that the job would work without, as the last thing that can help. */
function leaveOut(plan: Plan, needs: Needs | null): string | undefined {
  const extras = (['computer', 'guidance', 'cover'] as const).filter(
    (one) => has(plan, one) && !needs?.functions.includes(one),
  );
  return extras[0] && `leave-out-${extras[0]}`;
}

/** Whether a part takes the place of another one. Only better steering is worth adding. */
const replaces = (plan: Plan, key: string): boolean => {
  const part = PARTS[key];
  return !part || part.function === 'guidance' || has(plan, part.function);
};

/** The parts and bodies that solve a problem, so that the workshop can point at them. */
export function helpers(change: string): string[] {
  const [, verb = '', what = ''] = /^(use|add)-(.+?)(?:-or-research-panels)?$/.exec(change) ?? [];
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

const fitted = (plan: Plan): PartInfo[] =>
  Object.values(plan.parts).flatMap((key) => PARTS[key] ?? []);

const has = (plan: Plan, wanted: PartFunction): boolean =>
  fitted(plan).some((part) => part.function === wanted);

const sum = <T>(list: readonly T[], value: (one: T) => number): number =>
  list.reduce((total, one) => total + value(one), 0);
