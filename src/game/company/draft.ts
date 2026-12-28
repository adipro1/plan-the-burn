import { BODIES } from '../../data/company/bodies.ts';
import { PARTS } from '../../data/company/parts.ts';
import { EXTRAS, spotsFor, startingPoint, wantedFor } from './answers.ts';
import { legOf } from './contracts.ts';
import { needsFor, needsOf, sameDesign, works } from './design.ts';
import type { Needs } from './design.ts';
import type { Change } from './engine.ts';
import { cannotBuy, SUPPLIERS } from './shop.ts';
import type { Company, Contract, Craft, Design, Draft, Supplier } from './state.ts';

const EMPTY: Draft = { body: 'small-satellite', parts: {}, suppliers: {} };

/** Everything in it can be bought and does the job. */
const fits = (company: Company, contract: Contract, design: Design): boolean =>
  works(design, needsFor(contract, legOf(company, contract)), company);

const missionOf = (company: Company, craft: Craft): string | undefined =>
  company.contracts.find((one) => one.id === craft.contract)?.mission;

/**
 * A satellite that can simply be built again for a job: the last one that was made for the same
 * mission, also after a loss, and otherwise one that has flown.
 */
export function builtBefore(company: Company, contract: Contract): Design | null {
  const again = company.crafts
    .filter((craft) => missionOf(company, craft) === contract.mission)
    .map((craft) => company.designs.find((design) => design.id === craft.design));
  const flown = company.designs.filter((design) => design.flown > 0);
  const fitting = [...flown, ...again].filter(
    (design) => design !== undefined && fits(company, contract, design),
  );
  return fitting.at(-1) ?? null;
}

/** What stands in the workshop for a job: where the player stopped, a known design, or a body. */
export function draftOf(company: Company, contract: Contract): Draft {
  const kept = clean(company.drafts?.[String(contract.id)]);
  if (kept) return kept;
  const needs = needsFor(contract, legOf(company, contract));
  // Where the last satellite is not good enough, it is still the place to start from.
  const known = builtBefore(company, contract) ?? startingPoint(company, contract.mission, needs);
  return known ? { body: known.body, parts: { ...known.parts }, suppliers: {} } : EMPTY;
}

/** True while a design that was built before stands there unchanged. */
export const isKnown = (company: Company, contract: Contract, draft: Draft): boolean => {
  const known = builtBefore(company, contract);
  return known !== null && sameDesign(known, draft);
};

/** Remembers the unfinished satellite of a job, so that closing the page never loses it. */
export function keepDraft(contract: number, draft: Draft | null): Change {
  return (company) => {
    // Jobs that are done need no draft any more, so a save does not grow for ever.
    const drafts = Object.fromEntries(
      Object.entries(company.drafts ?? {}).filter(([id]) =>
        company.contracts.some((one) => String(one.id) === id && one.stage === 'signed'),
      ),
    );
    if (draft) drafts[String(contract)] = draft;
    else delete drafts[String(contract)];
    company.drafts = drafts;
    return null;
  };
}

/** A save can be older than the list of parts, so whatever no longer exists is left out. */
function clean(draft: Draft | undefined): Draft | null {
  const spots = draft && BODIES[draft.body]?.spots;
  if (!spots) return null;
  const parts = Object.entries(draft.parts ?? {}).filter(([spot, key]) => {
    const part = PARTS[key];
    return part !== undefined && spots[spot]?.accepts.includes(part.function);
  });
  const suppliers = Object.entries(draft.suppliers ?? {}).filter(([, who]) => who in SUPPLIERS);
  return {
    body: draft.body,
    parts: Object.fromEntries(parts),
    suppliers: Object.fromEntries(suppliers),
  };
}

/** The draft with a part in a spot, or with the spot empty. A new part comes from the usual place. */
export function withPart(draft: Draft, spot: string, key: string | null): Draft {
  const without = <T>(list: Readonly<Record<string, T>>) =>
    Object.fromEntries(Object.entries(list).filter(([at]) => at !== spot));
  if (spot === 'body')
    return key === null ? draft : { ...draft, body: key, suppliers: without(draft.suppliers) };
  return {
    body: draft.body,
    parts: key === null ? without(draft.parts) : { ...without(draft.parts), [spot]: key },
    suppliers: without(draft.suppliers),
  };
}

export const withSupplier = (draft: Draft, spot: string, supplier: Supplier): Draft => ({
  ...draft,
  suppliers: { ...draft.suppliers, [spot]: supplier },
});

/** Everything that the player can choose for a job today, by the spot it belongs to. */
export function choicesFor(company: Company, mission: string | Needs, draft: Draft) {
  const wanted = wantedFor(typeof mission === 'string' ? needsOf(mission) : mission);
  // These make every satellite a little safer, whatever its job is.
  const kinds = [...wanted, ...EXTRAS.filter((one) => !wanted.includes(one))];
  const spots = spotsFor(draft.body, kinds);
  const list = kinds.flatMap((wish) => {
    const spot = spots.get(wish);
    if (spot === undefined) return [];
    return Object.entries(PARTS)
      .filter(([key, part]) => part.function === wish && cannotBuy(company, key) === null)
      .map(([key]) => ({ spot, key, needed: wanted.includes(wish) }));
  });
  const bodies = Object.keys(BODIES).filter((key) => cannotBuy(company, key) === null);
  return bodies.length < 2
    ? list
    : [...list, ...bodies.map((key) => ({ spot: 'body', key, needed: false }))];
}
