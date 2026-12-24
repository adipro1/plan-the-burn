import { BODIES, BUILT_IN } from '../../data/company/bodies.ts';
import { PERKS } from '../../data/company/buildings.ts';
import { EFFECTS } from '../../data/company/extras.ts';
import { FAULTS } from '../../data/company/faults.ts';
import type { FaultInfo } from '../../data/company/faults.ts';
import { findMission } from '../../data/company/missions.ts';
import { PARTS } from '../../data/company/parts.ts';
import type { PartFunction } from '../../data/company/parts.ts';
import { findDesign, needsFor, sameDesign, works } from './design.ts';
import type { Plan } from './design.ts';
import { borrow, clientLends, legOf, progress, rethinkOffers } from './contracts.ts';
import { book, newId, roll, schedule, tell } from './engine.ts';
import type { Change, Handlers, Refusal } from './engine.ts';
import { owns } from './extras.ts';
import { savedMore, spoiledBy } from './flightPlan.ts';
import { benches, levelOf, perk } from './land.ts';
import { careful, strength } from './people.ts';
import { scientistsBusy } from './research.ts';
import { buy, cannotBuy, cents, priceOf, supplierOf, SUPPLIERS } from './shop.ts';
import type { Suppliers } from './shop.ts';
import type {
  Company,
  Craft,
  Difficulty,
  Level,
  Risk,
  StockItem,
  Supplier,
  TeamName,
  TestKind,
  TestStrength,
} from './state.ts';

export interface TestInfo {
  /** Level of the test centre that has the equipment. */
  readonly level: 1 | 2 | 3;
  readonly days: number;
}
export const TESTS: Readonly<Record<TestKind, TestInfo>> = {
  shaking: { level: 1, days: 7 },
  vacuum: { level: 2, days: 14 },
  firing: { level: 3, days: 21 },
};
/** Share of the craft's price that a test costs, and what the rented shaking test costs instead. */
const TEST_PRICE = 0.05;
const RENTED = { price: 0.1, moreDays: 7 } as const;
/** Chance that a test finds a fault of its kind. */
export const FINDS = 0.65;
/** A test beyond what a launch does: what it finds, and what it may cost. */
export const HARD = {
  finds: 0.85,
  /** Chance that it breaks a part that was fine. */
  breaks: 0.2,
  /** The same for each second-hand part on board. */
  junk: 0.08,
  /** Days and share of the normal price for a new one. */
  days: 5,
  price: 0.5,
  /** M that new parts cost at the most after one test, whatever has come loose. */
  most: 0.6,
} as const;

/** Factor on hidden faults for a design that has flown. */
const PROVEN = 0.5;
/** A cover keeps heat and cold away, so the faults that a vacuum test looks for are rarer. */
const COVERED = 0.5;
/** After a failure everybody looks out for that fault. Each one makes it rarer, down to a limit. */
const LESSON = { each: 0.6, least: 0.2 } as const;
/** SPEC: more reliable parts when easy, less reliable ones when hard. */
const PARTS_QUALITY: Readonly<Record<Difficulty, number>> = { easy: 0.7, normal: 1, hard: 1.3 };
/** How far off the estimate of hidden faults may be, both ways. */
const DOUBT = 0.4;
/** Share of the hidden faults that a sensible crew still turns into a success, by how bad they are. */
export const ON_THE_WAY = { lost: 0.24, partial: 0.4 } as const;

/** Working days of a solid small team for each part, and for preparing a design that is new. */
const DAYS_PER_PART = 1;
const DAYS_NEW_DESIGN = 4;
/** Even without a team the work goes on slowly, so that nobody gets stuck. */
const LEAST_STRENGTH = 0.3;

/** People that one craft keeps busy. */
const CREW = {
  planning: 2,
  assembly: 4,
  testing: 2,
  flying: 2,
  satellite: 0.5,
} as const;

/**
 * Starts a craft. It takes fitting parts from the store and orders the missing ones. Assembly
 * begins by itself when everything is there and the hall is free.
 */
export function startCraft(
  designId: number,
  contractId: number | null,
  suppliers: Suppliers = 'standard',
): Change {
  return (company) => {
    const design = findDesign(company, designId);
    if (!design) return 'unknown-design';
    if (levelOf(company, 'hall') === 0) return 'no-hall';
    const why = unfit(company, { ...design, suppliers }, contractId);
    if (why) return why;
    const contract = company.contracts.find((one) => one.id === contractId);
    const place =
      contract && findMission(contract.mission).legs ? { leg: legOf(company, contract) } : {};

    const wanted = [['body', design.body], ...Object.entries(design.parts)] as const;
    const taken: StockItem[] = [];
    const missing: { key: string; supplier: Supplier }[] = [];
    for (const [spot, key] of wanted) {
      const item = looseItem(company, key, taken);
      if (item) taken.push(item);
      else missing.push({ key, supplier: supplierOf(suppliers, spot) });
    }
    const closed = missing
      .map(({ key }) => cannotBuy(company, key))
      .find((reason) => reason !== null);
    if (closed) return closed;
    const price = missing.reduce(
      (sum, { key, supplier }) => sum + priceOf(key, supplier, company),
      0,
    );
    const lent = clientLends(company, contractId, price, 'parts');
    if (lent === null) return 'not-enough-money';
    borrow(company, contractId, lent);

    const id = newId(company);
    for (const item of taken) item.craft = id;
    const items = [
      ...taken,
      ...missing.map(({ key, supplier }) => buy(company, key, supplier, id)),
    ];
    company.crafts.push({
      id,
      design: designId,
      contract: contractId,
      stage: 'parts',
      until: null,
      risks: [],
      faults: [],
      tests: [],
      insured: false,
      ...place,
      cost: cents(items.reduce((sum, item) => sum + item.paid, 0)),
    });
    partsArrived(company, id);
    rethinkOffers(company);
    return null;
  };
}

/** Gives a craft that was built without a contract something to do. */
export function assignCraft(craftId: number, contractId: number): Change {
  return (company) => {
    const at = company.crafts.findIndex((craft) => craft.id === craftId);
    const craft = company.crafts[at];
    if (!craft || craft.stage === 'gone') return 'unknown-craft';
    if (craft.contract !== null) return 'craft-has-contract';
    if (craft.stage === 'waiting' || craft.stage === 'flying') return 'craft-not-ready';
    const design = findDesign(company, craft.design);
    if (!design) return 'unknown-design';
    const items = company.stock.filter((item) => item.craft === craftId);
    const from = (key: string) => items.find((item) => item.part === key)?.supplier ?? 'standard';
    const spots = Object.entries({ body: design.body, ...design.parts });
    const suppliers = Object.fromEntries(spots.map(([spot, key]) => [spot, from(key)]));
    const why = unfit(company, { ...design, suppliers }, contractId);
    if (why) return why;
    const contract = company.contracts.find((one) => one.id === contractId);
    const place = contract && findMission(contract.mission).legs;
    company.crafts[at] = {
      ...craft,
      contract: contractId,
      ...(place && { leg: legOf(company, contract) }),
    };
    return null;
  };
}

/** Why a design cannot be built for a contract. */
function unfit(company: Company, design: Plan, contractId: number | null): Refusal | null {
  if (contractId === null) return works(design, null, company) ? null : 'design-has-problems';
  const contract = company.contracts.find((one) => one.id === contractId);
  if (contract?.stage !== 'signed') return 'contract-not-signed';
  // A contract over several satellites can have several crafts at work, but no more than it needs.
  const { done, needed } = progress(company, findMission(contract.mission));
  const working = company.crafts.filter((c) => c.contract === contractId && c.stage !== 'gone');
  if (working.length >= needed - done) return 'contract-has-craft';
  return works(design, needsFor(contract, legOf(company, contract)), company)
    ? null
    : 'design-has-problems';
}

/** A free part of this kind. What is already here goes first, then what arrives soonest. */
function looseItem(company: Company, part: string, taken: readonly StockItem[]) {
  return company.stock
    .filter((item) => item.part === part && item.craft === null && !taken.includes(item))
    .toSorted((a, b) => Number(b.delivered) - Number(a.delivered) || a.arrives - b.arrives)[0];
}

/** Called whenever a part for a craft arrives or is delayed. */
export function partsArrived(company: Company, craftId: number): void {
  const craft = findCraft(company, craftId);
  if (craft?.stage !== 'parts') return;
  if (hasAllParts(company, craft)) return beginAssembly(company);
  craft.until = Math.max(
    ...itemsOf(company, craft).map((item) => (item.delivered ? company.day : item.arrives)),
  );
}

/** Day by which a craft should have flown. */
const dueOf = (company: Company, craft: Craft): number =>
  company.contracts.find((one) => one.id === craft.contract)?.deadline ?? Infinity;

/** Whoever came first goes first if both have the same day, or none. */
const sooner = (a: number, b: number): number => (a === b ? 0 : a < b ? -1 : 1);

/** Starts the craft with the nearest deadline that has all its parts, as long as a hall is free. */
function beginAssembly(company: Company): void {
  const ready = company.crafts
    .filter((c) => c.stage === 'parts' && hasAllParts(company, c))
    .toSorted((a, b) => sooner(dueOf(company, a), dueOf(company, b)));
  const places = benches(company);
  const busy = company.crafts.filter((craft) => craft.stage === 'assembly').length;
  const free = Math.max(0, places - busy);
  for (const craft of ready.slice(0, free)) {
    craft.stage = 'assembly';
    craft.until = company.day + assemblyDays(company, craft);
    schedule(company, craft.until, 'assembly', craft.id);
    tell(company, 'assembly-started', { craft: craft.id, design: nameOf(company, craft) });
  }
  const waiting = ready.slice(free);
  for (const craft of waiting) craft.until = null;
  // A hall can also become free because a new one is finished, so we look again every day.
  if (waiting.length > 0 && !company.calendar.some((entry) => entry.type === 'hall-check'))
    schedule(company, company.day + 1, 'hall-check');
}

/** Whole days that the team needs for a craft if it starts now. */
export function assemblyDays(company: Company, craft: Craft): number {
  const design = findDesign(company, craft.design);
  return design ? buildDays(company, design) : 1;
}

/** The same for a plan that nobody has ordered yet. */
export function buildDays(company: Company, design: Plan): number {
  const flown = company.designs.some((one) => one.flown > 0 && sameDesign(one, design));
  const work = (BODIES[design.body]?.work ?? 0) + Object.keys(design.parts).length * DAYS_PER_PART;
  const news = flown ? 0 : DAYS_NEW_DESIGN;
  const bench = perk(company, 'hall')?.pace ?? 1;
  return Math.ceil(
    work / (pace(company, 'assembly') * bench) + news / pace(company, 'engineering'),
  );
}

/** A satellite that wants to get onto the bench. `id` is null for one that nobody has ordered yet. */
interface Queued {
  readonly id: number | null;
  /** Day on which its parts are there. */
  readonly from: number;
  readonly due: number;
  /** Days on the bench. */
  readonly days: number;
}

/**
 * Days on which the satellites come out of the hall, if nothing is delayed. What is on the benches
 * already keeps them busy, the nearest deadline goes first, and the benches of a larger hall count
 * from the day on which the builders have finished it.
 */
export function hallPlan(company: Company, more?: Queued): Map<number | null, number> {
  const { day, crafts, buildings } = company;
  const out = new Map<number | null, number>();
  const halls = Array.from({ length: Math.max(1, benches(company)) }, () => day);
  crafts
    .filter(({ stage }) => stage === 'assembly')
    .forEach(({ id, until }, i) => {
      out.set(id, until ?? day);
      halls[i % halls.length] = Math.max(day, until ?? day);
    });
  for (const { kind, level, works: larger } of buildings)
    if (kind === 'hall' && larger && level > 0) {
      const now = PERKS.hall[level as Level].crafts;
      for (let i = now; i < PERKS.hall[larger.level].crafts; i++) halls.push(larger.ready);
    }
  let queue: Queued[] = [
    ...crafts
      .filter(({ stage }) => stage === 'parts')
      .map((craft) => ({
        id: craft.id,
        from: craft.until ?? day,
        due: dueOf(company, craft),
        days: assemblyDays(company, craft),
      })),
    ...(more ? [more] : []),
  ];
  while (queue.length > 0) {
    const free = halls.indexOf(Math.min(...halls));
    const now = Math.max(halls[free] ?? day, Math.min(...queue.map(({ from }) => from)));
    const [next] = queue.filter(({ from }) => from <= now).toSorted((a, b) => sooner(a.due, b.due));
    if (!next) break;
    halls[free] = now + next.days;
    out.set(next.id, now + next.days);
    queue = queue.filter((one) => one !== next);
  }
  return out;
}

/** Day on which a satellite that is ordered today comes out of the hall, if nothing is delayed. */
export function readyDay(
  company: Company,
  plan: Plan,
  deliveryDays: number,
  deadline: number | null,
): number {
  const own = {
    id: null,
    from: company.day + deliveryDays,
    due: deadline ?? Infinity,
    days: buildDays(company, plan),
  };
  return hallPlan(company, own).get(null) ?? company.day;
}

const pace = (company: Company, team: TeamName) =>
  Math.max(LEAST_STRENGTH, strength(company, team));

/** What a test would cost for a craft, how long it takes, and whether it is rented. */
export function testOffer(
  company: Company,
  craft: Craft,
  test: TestKind,
): { readonly price: number; readonly days: number; readonly rented: boolean } | Refusal {
  const { level, days } = TESTS[test];
  const items = itemsOf(company, craft);
  if (test === 'firing' && !items.some((item) => PARTS[item.part]?.function === 'engine'))
    return 'nothing-to-fire';
  const worth = items.reduce((sum, item) => sum + item.paid, 0);
  const owned = levelOf(company, 'tests');
  const better = perk(company, 'tests');
  if (better && owned >= level)
    return {
      price: cents(worth * TEST_PRICE * better.price),
      days: Math.ceil(days * better.days),
      rented: false,
    };
  // Another company has a shaking table to rent. The bigger machines have to be your own.
  if (test !== 'shaking') return 'test-centre-too-small';
  return { price: cents(worth * RENTED.price), days: days + RENTED.moreDays, rented: true };
}

/**
 * Tests a craft. What the test shows is known at once, and the days that it costs are for setting
 * up and for repairs. Another test can follow while the craft is still on the bench.
 */
export function runTest(craftId: number, test: TestKind, how: TestStrength = 'normal'): Change {
  return (company) => {
    const craft = findCraft(company, craftId);
    if (!craft) return 'unknown-craft';
    if (craft.stage !== 'ready' && craft.stage !== 'testing') return 'craft-not-ready';
    if (craft.tests.includes(test)) return 'already-tested';
    const offer = testOffer(company, craft, test);
    if (typeof offer === 'string') return offer;
    if (company.money < offer.price) return 'not-enough-money';
    book(company, 'tests', -offer.price);
    craft.cost = cents(craft.cost + offer.price);
    const broke = shake(company, craft, test, how);
    craft.until =
      Math.max(company.day, craft.stage === 'testing' ? (craft.until ?? 0) : 0) +
      offer.days +
      (broke === null ? 0 : HARD.days);
    craft.stage = 'testing';
    schedule(company, craft.until, `test-${test}`, craft.id);
    return null;
  };
}

export const workshopHandlers: Handlers = {
  assembly(company, about) {
    const craft = findCraft(company, about);
    if (craft?.stage !== 'assembly') return;
    craft.risks = risksOf(company, craft);
    craft.faults = craft.risks
      .filter((risk) => roll(company) < risk.likely)
      .map(({ kind, part, chance }) => ({ kind, part, chance, found: false }));
    craft.stage = 'ready';
    craft.until = null;
    tell(company, 'craft-ready', { craft: craft.id, design: nameOf(company, craft) }, true);
    beginAssembly(company);
  },
  'hall-check': beginAssembly,
  'test-shaking': (company, about) => endTest(company, about, 'shaking'),
  'test-vacuum': (company, about) => endTest(company, about, 'vacuum'),
  'test-firing': (company, about) => endTest(company, about, 'firing'),
};

/** Throws the dice of a test. Returns the good part that broke, if one did. */
function shake(company: Company, craft: Craft, test: TestKind, how: TestStrength): string | null {
  craft.tests.push(test);
  if (how === 'hard') craft.hard = [...(craft.hard ?? []), test];
  const found: { kind: string; part: string }[] = [];
  const before = company.money;
  const items = itemsOf(company, craft);
  const replaced = new Set<string>();
  const left = () => HARD.most - (before - company.money);
  for (const fault of craft.faults) {
    if (fault.found || FAULTS[fault.kind]?.test !== test || roll(company) >= finds(craft, test))
      continue;
    fault.found = true;
    found.push({ kind: fault.kind, part: fault.part });
    // Nobody repairs junk. A new one is bought at half price, as far as there is money. One new
    // part is enough, however many things were wrong with the old one.
    if (
      !replaced.has(fault.part) &&
      items.find(({ part }) => part === fault.part)?.supplier === 'surplus'
    ) {
      replace(company, craft, fault.part, left());
      replaced.add(fault.part);
    }
  }
  const broke =
    how === 'hard' && roll(company) < breaks(company, craft)
      ? breakOne(
          company,
          craft,
          found.map(({ part }) => part),
          left(),
        )
      : null;
  if (broke !== null) replaced.add(broke);
  const bill = cents(before - company.money);
  craft.lastTest = { test, strength: how, found, broke, bill, replaced: [...replaced] };
  return broke;
}

/** Old parts do not like to be shaken harder than they have to be. */
export const breaks = (company: Company, craft: Craft): number =>
  Math.min(
    0.7,
    HARD.breaks +
      HARD.junk * itemsOf(company, craft).filter(({ supplier }) => supplier === 'surplus').length,
  );

/** A part that was fine did not stand the test. A new one costs a little. */
function breakOne(
  company: Company,
  craft: Craft,
  spared: readonly string[],
  most: number,
): string | null {
  const parts = itemsOf(company, craft)
    .map((item) => item.part)
    .filter((part) => PARTS[part] !== undefined && !spared.includes(part));
  const broke = parts[Math.floor(roll(company) * parts.length)];
  if (broke === undefined) return null;
  replace(company, craft, broke, most);
  return broke;
}

/** M for a new part after a test. */
const newOne = (part: string): number => cents(priceOf(part, 'standard') * HARD.price);

/** M that a test can cost on top of its price at the most, for new parts. The player is told before. */
export function testRisk(
  company: Company,
  craft: Craft,
  test: TestKind,
  how: TestStrength,
): number {
  const items = itemsOf(company, craft);
  const functions = new Set(items.map(({ part }) => PARTS[part]?.function));
  const old = items.filter(
    ({ part, supplier }) =>
      supplier === 'surplus' &&
      sources(part, functions).some(({ place, faults }) =>
        Object.values(FAULTS).some((one) => faults > 0 && one.in === place && one.test === test),
      ),
  );
  const good = items.filter((item) => PARTS[item.part] !== undefined && !old.includes(item));
  const sum = old.reduce((all, { part }) => all + newOne(part), 0);
  const dearest = how === 'hard' ? Math.max(0, ...good.map(({ part }) => newOne(part))) : 0;
  return cents(Math.min(HARD.most, sum + dearest));
}

/** The spare part is on credit if the last money went into the test, so nobody gets stuck here. */
function replace(company: Company, craft: Craft, part: string, most: number): void {
  const price = Math.max(0, Math.min(company.money, most, newOne(part)));
  book(company, 'tests', -price);
  craft.cost = cents(craft.cost + price);
}

/** Chance that a test of this craft has found a fault of its kind. */
const finds = (craft: Craft, test: TestKind): number =>
  craft.hard?.includes(test) ? HARD.finds : FINDS;

/** The team has repaired what the test has found, so a found fault no longer matters in flight. */
function endTest(company: Company, about: number, test: TestKind): void {
  const craft = findCraft(company, about);
  if (craft?.stage !== 'testing') return;
  // In saves from before the test bench, the dice were still to be thrown.
  if (!craft.tests.includes(test)) shake(company, craft, test, 'normal');
  if (craft.until !== null && craft.until > company.day) return;
  const found = craft.lastTest?.found.length ?? 0;
  craft.stage = 'ready';
  craft.until = null;
  const values = { craft: craft.id, design: nameOf(company, craft), test, found };
  tell(company, 'test-done', values, true);
}

/**
 * Every fault that a craft built today could have. The list is kept with the finished craft, and
 * the dice and the estimate for the player both use it, so the estimate stays honest.
 */
function risksOf(company: Company, craft: Craft): Risk[] {
  const design = findDesign(company, craft.design);
  if (!design || isFirst(company, craft)) return [];
  const items = itemsOf(company, craft);
  const functions = new Set(items.map((item) => PARTS[item.part]?.function));
  const covered = functions.has('cover');
  const everywhere =
    careful(company) *
    (1 + 0.4 * company.teams.assembly.tired) *
    (craft.care ?? 1) *
    (design.flown > 0 ? PROVEN : 1) *
    PARTS_QUALITY[company.difficulty] *
    (owns(company, 'tent') ? EFFECTS.tent.faults : 1);
  const junk = owns(company, 'scrapyard') ? EFFECTS.scrapyard.faults : 1;

  const inside = items.flatMap((item) =>
    sources(item.part, functions).flatMap(({ place, faults }) =>
      Object.entries(FAULTS)
        .filter(([, fault]) => fault.in === place)
        .flatMap(([kind, fault]) => {
          const factor =
            everywhere *
            SUPPLIERS[item.supplier].faults *
            (item.supplier === 'surplus' ? junk : 1) *
            lesson(company, kind) *
            (covered && fault.test === 'vacuum' ? COVERED : 1);
          const likely = Math.min(0.95, faults * fault.share * factor);
          if (likely === 0) return [];
          return { kind, part: item.part, test: fault.test, likely, chance: fault.chance };
        }),
    ),
  );
  return [...inside, ...cargoRisks(company, craft, covered)];
}

/** What a delicate thing from a client can suffer, however good the satellite is. */
function cargoRisks(company: Company, craft: Craft, covered: boolean): Risk[] {
  const contract = company.contracts.find((one) => one.id === craft.contract);
  const delicate = contract ? findMission(contract.mission).delicate : undefined;
  const fault = delicate && FAULTS[delicate.fault];
  if (!delicate || !fault) return [];
  const { fault: kind, likely } = delicate;
  const kept = covered && fault.test === 'vacuum' ? COVERED : 1;
  return [{ kind, part: 'cargo', test: fault.test, likely: likely * kept, chance: fault.chance }];
}

/** The spaceport checks the very first satellite together with the player, so it cannot fail. */
const isFirst = (company: Company, craft: Craft) =>
  company.reports.length === 0 && company.crafts[0]?.id === craft.id;

/** Where faults can hide in an item. A body also has the simple devices that nothing replaces. */
function sources(
  key: string,
  fitted: ReadonlySet<PartFunction | undefined>,
): { place: FaultInfo['in']; faults: number }[] {
  const part = PARTS[key];
  if (part) return [{ place: part.function, faults: part.faults }];
  const builtIn = Object.entries(BUILT_IN) as [PartFunction, number][];
  return [
    { place: 'body', faults: BODIES[key]?.faults ?? 0 },
    ...builtIn
      .filter(([place]) => !fitted.has(place))
      .map(([place, faults]) => ({ place, faults })),
  ];
}

function lesson(company: Company, kind: string): number {
  // Whoever finds the cause of a loss by thinking remembers it better.
  const times = company.reports
    .filter((report) => report.fault?.kind === kind)
    .reduce((sum, { solved }) => sum + (solved === 'right' ? 2 : solved === 'wrong' ? 1.5 : 1), 0);
  return Math.max(LESSON.least, LESSON.each ** times);
}

/**
 * The chance of full success as a range, from what the player can know: the parts, the suppliers,
 * the team that built it, the design's history and the tests. It never looks at faults that nobody has found.
 */
export function successRange(company: Company, craft: Craft): readonly [low: number, high: number] {
  const repaired = craft.faults.filter((fault) => fault.found);
  const building = craft.stage === 'parts' || craft.stage === 'assembly';
  let safe = 1;
  // How bad the faults are that may be left, on average.
  let bad = 0;
  let grave = 0;
  for (const { kind, part, test, likely, chance } of building
    ? risksOf(company, craft)
    : craft.risks) {
    const at = repaired.findIndex((fault) => fault.kind === kind && fault.part === part);
    if (at >= 0) {
      repaired.splice(at, 1);
      continue;
    }
    // A test that found nothing makes the fault less likely, but does not rule it out.
    const chanceToFind = finds(craft, test);
    const missed = 1 - chanceToFind;
    const left = craft.tests.includes(test)
      ? (likely * missed) / (1 - likely * chanceToFind)
      : likely;
    safe *= 1 - left * chance;
    bad += left * chance;
    if (FAULTS[kind]?.severity === 'lost') grave += left * chance;
  }
  // On the way the crew saves some of the flights that would fail, and the rented rocket spoils a
  // few that would not. Only the first flight is quiet.
  const quiet = company.reports.length === 0;
  const share = bad > 0 ? grave / bad : 0;
  const saved = quiet
    ? 0
    : ON_THE_WAY.lost * share + ON_THE_WAY.partial * (1 - share) + savedMore(company, craft);
  const spoiled = quiet ? 0 : spoiledBy(company, craft);
  const really = (good: number) => good * (1 - spoiled) + (1 - good) * saved;
  // The fewer faults can be left, the closer together the two ends are.
  return [really(safe ** (1 + DOUBT)), really(safe ** (1 - DOUBT))];
}

/** How much work a team has now, in people that it would need to do it without hurry. */
export function workload(company: Company, team: TeamName): number {
  const count = (...stages: Craft['stage'][]) =>
    company.crafts.filter((craft) => stages.includes(craft.stage)).length;
  switch (team) {
    case 'engineering':
      return count('parts', 'assembly') * CREW.planning + count('testing') * CREW.testing;
    case 'assembly':
      return count('assembly') * CREW.assembly;
    case 'research':
      return scientistsBusy(company);
    case 'operations':
      return (
        count('waiting', 'flying') * CREW.flying +
        company.satellites.filter((one) => one.until > company.day).length * CREW.satellite
      );
  }
}

export const findCraft = (company: Company, id: number): Craft | undefined =>
  company.crafts.find((craft) => craft.id === id);

export const nameOf = (company: Company, craft: Craft): string =>
  findDesign(company, craft.design)?.name ?? '';

const itemsOf = (company: Company, craft: Craft): StockItem[] =>
  company.stock.filter((item) => item.craft === craft.id);

const hasAllParts = (company: Company, craft: Craft): boolean =>
  itemsOf(company, craft).every((item) => item.delivered);
