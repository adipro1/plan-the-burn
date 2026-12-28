/**
 * npm run chapter-one: automatic players go from empty land to the three satellites that
 * photograph Earth, many times, with the same actions that a real player has. It shows whether
 * the money and the time of chapter 1 work out.
 */
import { pathToFileURL } from 'node:url';
import { BUILDINGS } from '../src/data/company/buildings.ts';
import { EXTRAS_FOR_SALE } from '../src/data/company/extras.ts';
import type { ExtraKey } from '../src/data/company/extras.ts';
import { LEADERS } from '../src/data/company/leaders.ts';
import { findMission } from '../src/data/company/missions.ts';
import { PARTS } from '../src/data/company/parts.ts';
import { TECHNOLOGIES } from '../src/data/company/technologies.ts';
import { answers } from '../src/game/company/answers.ts';
import { buyExtra, extrasOnOffer, owns } from '../src/game/company/extras.ts';
import { nextFlight, play, startCompany } from '../src/game/company/company.ts';
import {
  canExtend,
  extend,
  legOf,
  openOffers,
  ordinaryContracts,
  progress,
  sign,
} from '../src/game/company/contracts.ts';
import { choose, closeMoment } from '../src/game/company/crew.ts';
import {
  check,
  findDesign,
  needsFor,
  sameDesign,
  saveDesign,
  works,
} from '../src/game/company/design.ts';
import type { Needs, Plan } from '../src/game/company/design.ts';
import { act } from '../src/game/company/engine.ts';
import type { Change } from '../src/game/company/engine.ts';
import { launch } from '../src/game/company/flight.ts';
import { answerTrouble, prepareFlight } from '../src/game/company/flightPlan.ts';
import {
  buyPlot,
  landForSale,
  levelLocked,
  levelOf,
  officeRoom,
  ownPlots,
  placeBuilding,
  upgrade,
} from '../src/game/company/land.ts';
import { fixedCosts, monthlyIncome, takeRescue } from '../src/game/company/money.ts';
import { rankedRescues } from '../src/game/company/rescue.ts';
import { headcount, hireLeader, setTeamSize, TEAMS } from '../src/game/company/people.ts';
import { canStart, startResearch } from '../src/game/company/research.ts';
import { SUPPLIERS, itemInfo } from '../src/game/company/shop.ts';
import type {
  BuildingKind,
  Company,
  Contract,
  Craft,
  Difficulty,
  Level,
  Supplier,
  TeamName,
  TestKind,
  TestStrength,
} from '../src/game/company/state.ts';
import { runTest, startCraft, testOffer } from '../src/game/company/workshop.ts';

export interface Style {
  /** M that stay in the bank when something can wait. */
  readonly reserve: number;
  readonly supplier: Supplier;
  /** `some`: one test at the most, and none for every third satellite. */
  readonly tests: 'all' | 'new designs' | 'none' | 'some';
  readonly insures: 'always' | 'new designs' | 'never';
  /** Spacecraft at work at the same time. */
  readonly crafts: number;
  /** People that each team should have in the end, without the leader. */
  readonly teams: Readonly<Record<TeamName, number>>;
  /** Trait that a leader of engineering should have. */
  readonly engineer: string;
  /** Buildings besides hall, office and lab, in this order. Land is scarce, so the last ones lose. */
  readonly extras: readonly BuildingKind[];
  /** What is made larger, in this order. */
  readonly larger: readonly BuildingKind[];
  /** Who is right when two people of the crew disagree. */
  readonly listens: 'to the wild one' | 'to the wary one' | 'to both in turn';
  /** Whether crazy contracts are taken. */
  readonly bets: boolean;
  /** M that one fault less is worth to them when they choose parts. */
  readonly safety: number;
  /** What they buy as soon as they can, in this order. */
  readonly wishes: readonly ExtraKey[];
  readonly shakes?: TestStrength;
  /**
   * Plays like a person who sees the game for the first time: looks around for days before every
   * step, takes the job with the nicest picture, builds whatever fits and guesses in flight.
   */
  readonly curious?: true;
}

export const STYLES = {
  careful: {
    reserve: 2.5,
    supplier: 'standard',
    tests: 'all',
    insures: 'always',
    crafts: 1,
    teams: { engineering: 3, assembly: 2, research: 2, operations: 0 },
    engineer: 'careful',
    extras: ['tests', 'control', 'warehouse'],
    larger: ['tests', 'lab', 'office', 'hall', 'control'],
    listens: 'to the wary one',
    bets: false,
    safety: 0.9,
    wishes: ['tent', 'simulator'],
  },
  normal: {
    reserve: 1.5,
    supplier: 'standard',
    tests: 'new designs',
    insures: 'new designs',
    crafts: 2,
    teams: { engineering: 2, assembly: 2, research: 2, operations: 0 },
    engineer: 'tireless',
    extras: ['control', 'tests', 'warehouse'],
    larger: ['control', 'lab', 'hall', 'office', 'tests'],
    listens: 'to both in turn',
    bets: true,
    safety: 0.4,
    wishes: ['coffee', 'telescope', 'statue'],
  },
  hasty: {
    reserve: 0,
    supplier: 'budget',
    tests: 'none',
    insures: 'never',
    crafts: 3,
    teams: { engineering: 1, assembly: 2, research: 2, operations: 1 },
    engineer: 'quick',
    extras: ['control', 'warehouse', 'tests'],
    larger: ['hall', 'warehouse', 'office', 'control', 'lab'],
    listens: 'to the wild one',
    bets: true,
    safety: 0.1,
    wishes: ['lookout', 'seat'],
  },
  // Second-hand parts, and one hard shake that has to find everything.
  junk: {
    reserve: 1,
    supplier: 'surplus',
    tests: 'all',
    insures: 'never',
    crafts: 2,
    teams: { engineering: 2, assembly: 2, research: 2, operations: 0 },
    engineer: 'quick',
    extras: ['control', 'tests', 'warehouse'],
    larger: ['hall', 'control', 'lab', 'tests', 'office'],
    listens: 'to both in turn',
    bets: true,
    safety: 0.2,
    wishes: ['scrapyard', 'lookout'],
    shakes: 'hard',
  },
  curious: {
    reserve: 0.5,
    supplier: 'standard',
    tests: 'some',
    insures: 'new designs',
    crafts: 2,
    teams: { engineering: 3, assembly: 3, research: 3, operations: 1 },
    engineer: 'careful',
    extras: ['tests', 'warehouse', 'control'],
    larger: ['tests', 'office', 'lab', 'hall', 'warehouse'],
    listens: 'to both in turn',
    bets: true,
    safety: 0.3,
    wishes: ['coffee', 'lookout'],
    curious: true,
  },
} as const satisfies Record<string, Style>;

const RESEARCH = [
  'earth-camera',
  'better-antenna',
  'reliable-electronics',
  'insulating-foil',
  'folding-solar-panels',
  'star-tracker',
  'small-thrusters',
  'light-frame',
];
const MILESTONE = 'earth-photos';
/** Whoever is not there after eight years is stuck. */
const LAST_DAY = 2880;

export interface Game {
  readonly firstLaunch: number;
  /** Day of the milestone, or null if it was never reached. */
  readonly milestone: number | null;
  readonly lowestMoney: number;
  readonly rescues: number;
  /** How often somebody was asked for help before the money was gone. */
  readonly helped: number;
  readonly flights: number;
  readonly successes: number;
  readonly lost: number;
  readonly bought: number;
  readonly repeats: number;
  readonly contracts: number;
  readonly technologies: number;
  readonly money: number;
  readonly plots: number;
  /** The buildings at the end, with their levels. */
  readonly buildings: Readonly<Partial<Record<BuildingKind, 0 | Level>>>;
  /** M that came and went for each kind of booking, over the whole game. */
  readonly flows: Readonly<Record<string, number>>;
  /** Money at the end of every quarter. */
  readonly curve: readonly number[];
}

/** One game, from the first day to the milestone. `see` gets the agency after every step. */
export function playGame(
  style: Style,
  difficulty: Difficulty,
  seed: number,
  see?: (company: Company) => void,
): Game {
  let company = startCompany('Test', difficulty, seed);
  let firstLaunch = LAST_DAY;
  let lowestMoney = company.money;
  let rescues = 0;
  let helped = 0;
  const flows: Record<string, number> = {};
  let counted = -1;
  /** Bookings are forgotten after two years, so they are counted on the way. */
  const count = () => {
    for (const { day, kind, amount } of company.bookings)
      if (day > counted && day < company.day) flows[kind] = (flows[kind] ?? 0) + amount;
    counted = company.day - 1;
  };
  const curve: number[] = [];

  /** Does something if the rules allow it. */
  const attempt = (change: Change): boolean => {
    const result = act(company, change);
    if (result.ok) company = result.company;
    return result.ok;
  };

  while (company.day < LAST_DAY && !company.achieved.includes(MILESTONE)) {
    if (company.rescue) {
      rescues += 1;
      const option = rankedRescues(company).best[0];
      if (!option || !attempt(takeRescue(option))) throw new Error('No rescue is possible.');
      continue;
    }
    helped += decide(() => company, style, attempt);
    lowestMoney = Math.min(lowestMoney, company.money);
    if (style.curious) guess(() => company, attempt);
    company = play(company, company.day + 5);
    lowestMoney = Math.min(lowestMoney, company.money);
    if (company.reports.length === 1) firstLaunch = Math.min(firstLaunch, company.day);
    see?.(company);
    count();
    while (company.day >= (curve.length + 1) * 90) curve.push(company.money);
  }

  return {
    firstLaunch,
    milestone: company.achieved.includes(MILESTONE) ? company.day : null,
    lowestMoney,
    rescues,
    helped,
    flows,
    flights: company.reports.length,
    successes: company.reports.filter(({ outcome }) => outcome === 'success').length,
    lost: company.reports.filter(({ outcome }) => outcome === 'lost').length,
    bought: company.extras?.length ?? 0,
    repeats:
      company.reports.flatMap(({ trouble }) => trouble ?? []).length -
      new Set(company.reports.flatMap(({ trouble }) => trouble ?? [])).size,
    contracts: company.contracts.filter(({ stage }) => stage === 'done').length,
    technologies: company.technologies.length,
    money: company.money,
    plots: company.plots,
    buildings: Object.fromEntries(company.buildings.map((one) => [one.kind, one.level])),
    curve,
  };
}

type Attempt = (change: Change) => boolean;
type Now = () => Company;

/** Everything a player does on one day. Every step looks at the company as it is by then. */
export function decide(now: Now, style: Style, attempt: Attempt): number {
  talk(now, style, attempt);
  if (style.curious && now().reports.length > 0 && whim(now(), 1) > 0.2) return 0;
  signJobs(now, style, attempt);
  finishCrafts(now, style, attempt);
  const helped = askForHelp(now, style, attempt);
  startCrafts(now, style, attempt);
  build(now, style, attempt);
  hire(now, style, attempt);
  for (const technology of RESEARCH)
    if (canStart(now(), technology) === null && spare(now(), style) > 0.5)
      attempt(startResearch(technology));
  // Everybody has a favourite, and in the end everybody wants everything.
  const wish = [...style.wishes, ...(style.curious ? [] : extrasOnOffer(now()))].find(
    (key) => !owns(now(), key) && extrasOnOffer(now()).includes(key),
  );
  const enough = style.curious ? 1.5 : 3;
  if (wish && spare(now(), style) > EXTRAS_FOR_SALE[wish].price + enough) attempt(buyExtra(wish));
  return helped;
}

/** A number from 0 to 1 that nobody can explain. It does not touch the dice of the game. */
function whim(company: Pick<Company, 'day' | 'nextId'>, about: number): number {
  const x = Math.sin(company.day * 12.9898 + about * 78.233 + company.nextId * 37.719) * 43758.5453;
  return x - Math.floor(x);
}

/** Watches the coming launch and presses a button without knowing whether it is the right one. */
export function guess(now: Now, attempt: Attempt): void {
  const flight = nextFlight(now());
  if (!flight || flight.day > now().day + 5 || !attempt(prepareFlight(flight.craft))) return;
  const plan = now().crafts.find(({ id }) => id === flight.craft)?.flight;
  if (!plan || plan.trouble === null) return;
  const answer = plan.options[Math.floor(whim(now(), 2) * plan.options.length)];
  if (answer) attempt(answerTrouble(flight.craft, answer.key));
}

/** Answers whatever the crew and the clients ask. */
function talk(now: Now, style: Style, attempt: Attempt): void {
  const { moment, told } = now().crew ?? {};
  if (told) attempt(closeMoment);
  if (moment) {
    const wild =
      style.listens === 'to both in turn'
        ? moment.id % 2 === 0
        : style.listens === 'to the wild one';
    if (!attempt(choose(wild ? 0 : 1))) attempt(choose(wild ? 1 : 0));
  }
  for (const contract of now().contracts)
    if (canExtend(now(), contract)) attempt(extend(contract.id));
}

/** M that can be spent on things that could wait. */
const spare = (company: Company, style: Style) => company.money - style.reserve;

const working = (company: Company) => company.crafts.filter(({ stage }) => stage !== 'gone');

const signed = (company: Company) => company.contracts.filter(({ stage }) => stage === 'signed');

/** Signed contracts that still need a spacecraft. */
function openJobs(company: Company): Contract[] {
  return signed(company).filter((contract) => {
    const { done, needed } = progress(company, findMission(contract.mission));
    return working(company).filter((c) => c.contract === contract.id).length < needed - done;
  });
}

function signJobs(now: Now, style: Style, attempt: Attempt): void {
  const milestone = openOffers(now()).find(({ mission }) => mission === MILESTONE);
  if (milestone) attempt(sign(milestone.id));
  const offers = openOffers(now())
    .filter(({ mission }) => mission !== MILESTONE)
    .toSorted((a, b) => (style.curious ? whim(now(), a.id) - whim(now(), b.id) : b.pay - a.pay));
  for (const offer of offers) {
    // A real player does not sign more than can be built soon.
    if (ordinaryContracts(now()) >= style.crafts) return;
    const bet = findMission(offer.mission).penalty;
    // Nobody pays for a bet before it has worked, so there has to be money for the way.
    if (bet && (!style.bets || now().money < 3 + bet.money)) continue;
    if (planFor(now(), offer.mission, needsFor(offer), style)) attempt(sign(offer.id));
  }
}

/**
 * Without a spacecraft at work and without the money for the next step, a badly paid job is the
 * way out, and then a building that nobody needs.
 */
function askForHelp(now: Now, style: Style, attempt: Attempt): number {
  if (working(now()).some(({ stage }) => stage !== 'ready')) return 0;
  // Whoever is new here goes on until nothing goes any more.
  if (style.curious && now().money > 1.3) return 0;
  const [help] = rankedRescues(now()).best;
  return help && help.kind !== 'let-go' && attempt(takeRescue(help)) ? 1 : 0;
}

const monthsLeft = (company: Company) =>
  company.money / Math.max(0.01, fixedCosts(company) - monthlyIncome(company));

function finishCrafts(now: Now, style: Style, attempt: Attempt): void {
  for (const { id } of now().crafts) {
    const craft = now().crafts.find((one) => one.id === id);
    if (craft?.stage !== 'ready') continue;
    // It waits for the rocket that is built for it.
    if (now().hangar?.rocket?.craft === id) continue;
    if (nextTest(now(), craft, style, attempt)) continue;
    const proven = (findDesign(now(), craft.design)?.flown ?? 0) > 0;
    const insured = style.insures === 'always' || (style.insures === 'new designs' && !proven);
    if (!attempt(launch(id, { insured }))) attempt(launch(id, { insured: false }));
  }
}

function nextTest(company: Company, craft: Craft, style: Style, attempt: Attempt): boolean {
  const proven = (findDesign(company, craft.design)?.flown ?? 0) > 0;
  if (style.tests === 'none' || (style.tests === 'new designs' && proven)) return false;
  if (style.tests === 'some' && (craft.id % 3 === 0 || craft.tests.length > 0)) return false;
  return (['shaking', 'vacuum', 'firing'] as TestKind[]).some(
    (test) =>
      typeof testOffer(company, craft, test) !== 'string' &&
      attempt(runTest(craft.id, test, style.shakes)),
  );
}

/** M that the next satellite for a contract brings. */
function stillPays(company: Company, contract: Contract): number {
  const { done, needed } = progress(company, findMission(contract.mission));
  return (contract.pay - contract.paid) / Math.max(1, needed - done);
}

function startCrafts(now: Now, style: Style, attempt: Attempt): void {
  // The oldest promise comes first, but with little money the job that still brings the most.
  const open = openJobs(now());
  const jobs =
    now().money < 5 ? open.toSorted((a, b) => stillPays(now(), b) - stillPays(now(), a)) : open;
  // Whoever cannot pay for the satellite that they would like builds a plain one.
  const poor: Style = { ...style, safety: 0, supplier: 'budget' };
  for (const contract of jobs)
    for (const way of [style, poor]) {
      if (working(now()).length >= style.crafts) return;
      const needs = needsFor(contract, legOf(now(), contract));
      const plan = planFor(now(), contract.mission, needs, way);
      if (!plan) break;
      const suppliers = supplierFor(now(), needs, plan, way);
      const known = () => now().designs.find((one) => sameDesign(one, plan));
      if (!known())
        attempt(saveDesign(`Design ${now().designs.length + 1}`, plan.body, plan.parts));
      const design = known();
      // Whoever orders without the money for the launch gets stuck with a finished spacecraft.
      const price = check({ ...plan, suppliers }, null, now()).bill;
      const needed = price + (style.reserve > 0 ? 1.3 : 0);
      if (design && now().money >= needed && attempt(startCraft(design.id, contract.id, suppliers)))
        break;
    }
}

/** Whoever cannot do the job with their usual supplier takes another one for this job. */
const supplierFor = (company: Company, needs: Needs, plan: Plan, style: Style): Supplier =>
  ([style.supplier, 'standard', 'budget'] as const).find((suppliers) =>
    works({ ...plan, suppliers }, needs, company),
  ) ?? 'standard';

const favourites = new Map<string, Plan | null>();
/** A design that works for a job: a proven one, or the one that this kind of player likes best. */
function planFor(company: Company, mission: string, needs: Needs, style: Style): Plan | null {
  const lasting = findMission(mission).ownIncome !== null;
  const proven = company.designs.findLast(
    (design) =>
      design.flown > 0 &&
      works({ ...design, suppliers: supplierFor(company, needs, design, style) }, needs, company),
  );
  if (proven) return { body: proven.body, parts: proven.parts };
  const question = JSON.stringify([
    needs,
    company.technologies,
    style.supplier,
    style.safety,
    style.curious && company.designs.length,
  ]);
  const thought = favourites.get(question);
  if (thought !== undefined) return thought;
  let best: Plan | null = null;
  let least = Infinity;
  let looked = 0;
  for (const { body, parts } of answers(company, needs)) {
    const keys = [body, ...Object.values(parts)];
    const sum = (value: (key: string) => number) => keys.reduce((all, key) => all + value(key), 0);
    const covered = parts['cover'] ? 0.7 : 1;
    const cost =
      sum((key) => itemInfo(key)?.price ?? 0) * SUPPLIERS[style.supplier].price +
      sum((key) => itemInfo(key)?.faults ?? 0) * covered * style.safety -
      (lasting ? sum((key) => ((PARTS[key]?.earns ?? 1) - 1) * 2) : 0);
    const felt = style.curious
      ? cost * (0.7 + 0.6 * whim({ day: 0, nextId: company.designs.length }, looked))
      : cost;
    if (felt < least) [best, least] = [{ body, parts }, felt];
    if (++looked > 1500) break;
  }
  favourites.set(question, best);
  return best;
}

function build(now: Now, style: Style, attempt: Attempt): void {
  const has = (kind: BuildingKind) => now().buildings.some((one) => one.kind === kind);
  /** Puts it on free land, or buys land for it from the next neighbour, or waits for one of both. */
  const place = (kind: BuildingKind) => {
    if (has(kind)) return;
    const free = () =>
      ownPlots(now()).find((plot) => !now().buildings.some((one) => one.plot === plot));
    const [offer] = landForSale(now());
    if (
      free() === undefined &&
      offer?.ready &&
      spare(now(), style) > offer.price + BUILDINGS[kind][1].cost + 1.5
    )
      attempt(buyPlot());
    const plot = free();
    if (plot !== undefined) attempt(placeBuilding(kind, plot));
  };
  place('hall');
  if (now().crafts.length > 0 && now().money > 3) place('office');
  if (now().reports.length === 0) return;
  // The story leads to research after the first flight, so nobody has a lab before that.
  if (spare(now(), style) > 1.5 && now().money > 3) place('lab');
  if (!has('lab')) return;
  // A larger building needs no land, so it can come before the next neighbour is ready to sell.
  const large = style.larger
    .map((kind) => now().buildings.find((one) => one.kind === kind && one.level === 1))
    .find((one) => one !== undefined && one.works === null);
  if (
    large &&
    !levelLocked(now(), 2) &&
    now().buildings.every((one) => one.works === null) &&
    spare(now(), style) > BUILDINGS[large.kind][2].cost + 2.5
  )
    attempt(upgrade(large.id));
  const next = style.extras.find((kind) => !has(kind));
  if (next && spare(now(), style) > 2) place(next);
}

function hire(now: Now, style: Style, attempt: Attempt): void {
  const lab = now().buildings.some(({ kind }) => kind === 'lab');
  for (const team of TEAMS) {
    if (team === 'research' && !lab) continue;
    if (team === 'operations' && now().reports.length === 0) continue;
    // The lab comes a little later than the office, and somebody has to have a desk by then.
    if (team === 'operations' && !lab && style.teams.research > 0) continue;
    // Nobody hires more people while the money runs out.
    if (monthsLeft(now()) < (style.curious ? 3 : 6) && now().reports.length > 0) return;
    if (!now().teams[team].leader) {
      const applying = now().applicants.filter((key) => LEADERS[key]?.team === team);
      const best = applying.find((key) => LEADERS[key]?.strength === style.engineer) ?? applying[0];
      if (best) attempt(hireLeader(team, best));
    }
    const room = officeRoom(now()) - headcount(now());
    // In the cabin, both first teams get one helper.
    const wanted = levelOf(now(), 'office') === 0 ? 1 : style.teams[team];
    const { size } = now().teams[team];
    if (size < wanted && room > 0) attempt(setTeamSize(team, size + Math.min(room, wanted - size)));
  }
}

export const middle = (numbers: readonly number[]): number => level(numbers, 0.5);
/** The number that this share of all numbers is below. */
export function level(numbers: readonly number[], share: number): number {
  const sorted = numbers.toSorted((a, b) => a - b);
  return sorted[Math.floor(share * (sorted.length - 1))] ?? 0;
}
export const average = (numbers: readonly number[]): number =>
  numbers.reduce((sum, one) => sum + one, 0) / Math.max(1, numbers.length);

/** Buildings that were made larger. */
export const largerOf = ({ buildings }: Game): number =>
  Object.values(buildings).filter((at) => at > 1).length;

/** Share of the games that end with each building, and with a larger one. */
const builtIn = (all: readonly Game[]): string =>
  (Object.keys(BUILDINGS) as BuildingKind[])
    .map((kind) => {
      const share = (least: number) =>
        Math.round(
          (100 * all.filter(({ buildings }) => (buildings[kind] ?? 0) >= least).length) /
            all.length,
        );
      return `${kind} ${String(share(1))}/${String(share(2))}`;
    })
    .join(', ');

/** Where the money of the middle game came from and went to, M. */
function flowsOf(all: readonly Game[]): string {
  const kinds = new Set(all.flatMap(({ flows }) => Object.keys(flows)));
  return [...kinds]
    .map((kind) => [kind, average(all.map(({ flows }) => flows[kind] ?? 0))] as const)
    .toSorted(([, a], [, b]) => b - a)
    .map(([kind, sum]) => `${kind} ${sum.toFixed(1)}`)
    .join(', ');
}

/** `only` and `at` pick one kind of player and one difficulty. */
function report(games: number, only?: string, at?: string): void {
  console.log(
    'In need: rescues after the money was gone, and help that was asked for before that.',
  );
  console.log(`${games} games each. Days and money are the middle game, with 10 and 90 percent.\n`);
  console.log(
    'style    level   first launch   milestone          lowest money       in need  success  jobs  known  money left        stuck  lost  bought  plots  larger  same trouble',
  );
  const curves: string[] = [];
  const flows: string[] = [];
  const built: string[] = [];
  for (const [name, style] of Object.entries(STYLES))
    for (const difficulty of ['easy', 'normal', 'hard'] as const) {
      if ((only && only !== name) || (at && at !== difficulty)) continue;
      const all = Array.from({ length: games }, (_, i) =>
        playGame(style, difficulty, (i + 1) * 7919),
      );
      const range = (value: (game: Game) => number, digits = 0) => {
        const numbers = all.map(value);
        const [low, mid, high] = [0.1, 0.5, 0.9].map((s) => level(numbers, s).toFixed(digits));
        return `${mid} (${low}-${high})`;
      };
      const mean = (value: (game: Game) => number, digits = 1) =>
        average(all.map(value)).toFixed(digits);
      const flights = all.reduce((sum, game) => sum + game.flights, 0);
      const successes = all.reduce((sum, game) => sum + game.successes, 0);
      console.log(
        name.padEnd(8),
        difficulty.padEnd(7),
        range((game) => game.firstLaunch).padEnd(14),
        range((game) => game.milestone ?? LAST_DAY).padEnd(18),
        range((game) => game.lowestMoney, 1).padEnd(18),
        `${mean((game) => game.rescues)}+${mean((game) => game.helped)}`.padEnd(8),
        `${Math.round((100 * successes) / flights)}%`.padEnd(8),
        mean((game) => game.contracts).padEnd(5),
        mean((game) => game.technologies).padEnd(6),
        range((game) => game.money, 1).padEnd(17),
        String(all.filter(({ milestone }) => milestone === null).length).padEnd(6),
        `${Math.round((100 * all.reduce((sum, game) => sum + game.lost, 0)) / flights)}%`.padEnd(5),
        mean((game) => game.bought).padEnd(7),
        mean((game) => game.plots).padEnd(6),
        mean((game) => largerOf(game)).padEnd(7),
        mean((game) => game.repeats),
      );
      flows.push(`${name.padEnd(8)} ${difficulty.padEnd(7)} ${flowsOf(all)}`);
      built.push(`${name.padEnd(8)} ${difficulty.padEnd(7)} ${builtIn(all)}`);
      const quarters = Array.from({ length: 12 }, (_, quarter) =>
        middle(all.flatMap(({ curve }) => curve[quarter] ?? []))
          .toFixed(1)
          .padStart(6),
      );
      curves.push(`${name.padEnd(8)} ${difficulty.padEnd(7)}${quarters.join('')}`);
    }
  console.log(`\nMoney at the end of each quarter, middle game\n${curves.join('\n')}`);
  console.log(`\nWhere the money came from and went to, average game\n${flows.join('\n')}`);
  console.log(`\nPercent of games with each building / a larger one\n${built.join('\n')}`);
  console.log(
    `\nTechnologies of chapter 1: ${Object.values(TECHNOLOGIES).filter((t) => t.chapter === 1).length}`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  report(Number(process.argv[2] ?? 100), process.argv[3], process.argv[4]);
