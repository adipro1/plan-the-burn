import { BODIES } from '../../data/company/bodies.ts';
import { findMission } from '../../data/company/missions.ts';
import { PARTS } from '../../data/company/parts.ts';
import type { PartFunction } from '../../data/company/parts.ts';
import { needsOf, works } from './design.ts';
import type { Needs, Plan } from './design.ts';
import { TWISTS } from '../../data/company/twists.ts';
import { roll } from './engine.ts';
import { cannotBuy } from './shop.ts';
import type { Company, Draft } from './state.ts';

/** These make every satellite a little safer, whatever its job is. */
export const EXTRAS: readonly PartFunction[] = ['computer', 'guidance', 'cover'];
const ALWAYS: readonly PartFunction[] = ['radio', 'battery', 'panel'];

/** What a satellite for a job has to have. */
export const wantedFor = (needs: Needs): PartFunction[] => [
  ...new Set([
    ...ALWAYS,
    ...needs.functions,
    ...(needs.deltaV > 0 ? (['engine', 'tank'] as const) : []),
  ]),
];

/** The spot for each kind of part. A second instrument goes into the second place for one. */
export function spotsFor(body: string, wanted: readonly PartFunction[]): Map<PartFunction, string> {
  const free = Object.entries(BODIES[body]?.spots ?? {});
  const found = new Map<PartFunction, string>();
  for (const one of wanted) {
    const at = free.findIndex(([, { accepts }]) => accepts.includes(one));
    const spot = free[at]?.[0];
    if (spot === undefined) continue;
    found.set(one, spot);
    free.splice(at, 1);
  }
  return found;
}

/** Every satellite that does a job with the parts that can be bought today. */
export function* answers(
  company: Company,
  needs: Needs,
  /** Skips whatever is further than this from something that stands there already. */
  near?: { readonly from: Plan; most: number },
): Generator<Plan> {
  const wanted = wantedFor(needs);
  const optional = EXTRAS.filter((one) => !wanted.includes(one));
  const kinds = [...wanted, ...optional];
  const lists = kinds.map((kind): (string | null)[] => [
    ...(optional.includes(kind) ? [null] : []),
    ...Object.keys(PARTS).filter(
      (key) => PARTS[key]?.function === kind && cannotBuy(company, key) === null,
    ),
  ]);
  // Where the money is counted, cheaper deliveries are a part of the answer.
  const suppliers = needs.budget === undefined ? (['standard'] as const) : (['budget'] as const);
  for (const body of Object.keys(BODIES)) {
    if (cannotBuy(company, body) !== null) continue;
    const spots = spotsFor(body, kinds);
    const fill = function* (
      at: number,
      parts: Record<string, string>,
      far: number,
    ): Generator<Plan> {
      if (near && far >= near.most) return;
      const kind = kinds[at];
      if (kind === undefined) {
        const plan: Plan = { body, parts, ...(needs.budget && { suppliers: suppliers[0] }) };
        if (works(plan, needs, company)) yield plan;
        return;
      }
      const spot = spots.get(kind);
      if (spot === undefined) return;
      const now = near?.from.parts[spot];
      for (const key of lists[at] ?? [])
        yield* fill(
          at + 1,
          key === null ? parts : { ...parts, [spot]: key },
          far + (near ? stepOf(now, key ?? undefined) : 0),
        );
    };
    yield* fill(0, {}, near && body !== near.from.body ? 1.2 : 0);
  }
}

/** To take something off is less work than to put something else in. */
const stepOf = (now: string | undefined, then: string | undefined): number =>
  now === then ? 0 : then === undefined ? 0.6 : 1;

const counted = new Map<string, number>();
/**
 * How many really different satellites could do a job today, up to a few. Two that differ only in
 * parts that nobody asked for are the same answer.
 */
export function ways(company: Company, needs: Needs, enough = 3): number {
  const key = JSON.stringify([needs, [...company.technologies].toSorted(), enough]);
  const known = counted.get(key);
  if (known !== undefined) return known;
  const seen = new Set<string>();
  for (const { parts, body } of answers(company, needs)) {
    const kinds = Object.values(parts).filter((one) => {
      const kind = PARTS[one]?.function;
      return kind !== undefined && (!EXTRAS.includes(kind) || needs.functions.includes(kind));
    });
    seen.add([body, ...kinds].join());
    if (seen.size >= enough) break;
  }
  counted.set(key, seen.size);
  return seen.size;
}

/**
 * The smallest change that turns what stands in the workshop into something that works: the parts
 * to put in, or null if no satellite could do this job today.
 */
export function idea(
  company: Company,
  needs: Needs,
  draft: Draft,
): { readonly parts: readonly string[]; readonly cheaper: boolean } | null {
  if (works(draft, needs, company)) return { parts: [], cheaper: false };
  let best: readonly string[] | null = null;
  const near = { from: draft, most: Infinity };
  for (const plan of answers(company, needs, near)) {
    const parts: string[] = [];
    let far = plan.body === draft.body ? 0 : 1.2;
    for (const [spot, key] of Object.entries(plan.parts)) {
      if (draft.parts[spot] !== key) parts.push(key);
      far += stepOf(draft.parts[spot], key);
    }
    for (const spot of Object.keys(draft.parts)) if (plan.parts[spot] === undefined) far += 0.6;
    if (plan.body !== draft.body) parts.push(plan.body);
    if (far < near.most) [near.most, best] = [far, parts];
  }
  return best && { parts: best, cheaper: needs.budget !== undefined && best.length === 0 };
}

/**
 * Wishes for a small job that the satellites of the last flights cannot fulfil as they are, and
 * that have at least two good answers with the parts of today.
 */
export function freshTwists(
  company: Company,
  mission: string,
  names: readonly string[],
  with_: readonly string[] = [],
): string[] {
  const possible = names.filter((name) => {
    const needs = needsOf(mission, [...with_, name]);
    return !with_.includes(name) && ways(company, needs, 2) >= 2;
  });
  const last = company.contracts.flatMap((one) => one.twists ?? []).slice(-8);
  const breaks = possible.filter((name) => !madeEasy(company, mission, [...with_, name]));
  const unused = breaks.filter((name) => !last.includes(name));
  if (unused.length > 0) return unused;
  return breaks.length > 0 ? breaks : possible;
}

/** Whether something that was built lately, or the place to start from, does a job as it is. */
export function madeEasy(company: Company, mission: string, twists?: readonly string[]): boolean {
  const lately = company.crafts
    .slice(-3)
    .flatMap(({ design }) => company.designs.find((one) => one.id === design) ?? []);
  return (findMission(mission).legs ?? [null]).some((_, leg) => {
    const needs = needsOf(mission, twists, leg);
    const start = startingPoint(company, mission, needs);
    return [...lately, ...(start ? [start] : [])].some((plan) => works(plan, needs, company));
  });
}

/** Which wishes of small clients fit to a job of any kind. */
function namesFor(mission: string): string[] {
  const { equipment, cargo } = findMission(mission);
  const [, small = ''] = mission.split('-');
  const job = mission.startsWith('small-')
    ? small
    : equipment.includes('camera')
      ? 'photo'
      : equipment.includes('receiver')
        ? 'signal'
        : cargo
          ? 'load'
          : 'message';
  return Object.keys(TWISTS[job] ?? {}).map((name) => `${job}-${name}`);
}

/** One more wish for a job that the last satellite could do as it is, and none for any other. */
export function extraTwist(
  company: Company,
  mission: string,
  with_: readonly string[] = [],
): string[] {
  if (company.crafts.length === 0 || findMission(mission).legs) return [...with_];
  if (!madeEasy(company, mission, with_)) return [...with_];
  const breaks = (name: string) => !madeEasy(company, mission, [...with_, name]);
  const fresh = freshTwists(company, mission, namesFor(mission), with_).filter(breaks);
  // Where the job is a narrow one already, a wish with a single good answer has to do.
  const names =
    fresh.length > 0
      ? fresh
      : namesFor(mission).filter(
          (name) =>
            !with_.includes(name) &&
            breaks(name) &&
            ways(company, needsOf(mission, [...with_, name]), 1) > 0,
        );
  const name = names[Math.floor(roll(company) * names.length)];
  return name === undefined ? [...with_] : [...with_, name];
}

const kindsOf = (plan: Plan) => Object.values(plan.parts).map((key) => PARTS[key]?.function);

/** The last satellite that did something like this job, without what the job does not need. */
export function startingPoint(company: Company, mission: string, needs: Needs): Plan | null {
  const wanted = [...wantedFor(needs), ...EXTRAS];
  const built = company.crafts
    .flatMap(({ design }) => company.designs.find((one) => one.id === design) ?? [])
    .toReversed();
  if (built.length === 0) return null;
  const special = findMission(mission).equipment.filter((one) => one !== 'radio');
  const best =
    built.find((plan) => special.every((one) => kindsOf(plan).includes(one))) ?? built[0];
  if (!best) return null;
  const spots = spotsFor(best.body, wanted);
  const parts: Record<string, string> = {};
  for (const key of Object.values(best.parts)) {
    const kind = PARTS[key]?.function;
    const spot = kind && spots.get(kind);
    if (spot !== undefined && kind && wanted.includes(kind)) parts[spot] = key;
  }
  return { body: best.body, parts };
}
