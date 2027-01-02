import { answerInvestors } from '../src/game/company/moonway.ts';
import { buyPlace } from '../src/game/company/rocket/again.ts';
import { BUILDINGS, HEADLAND, OPENS, PLOT_ORDER } from '../src/data/company/buildings.ts';
import { EXTRAS_FOR_SALE } from '../src/data/company/extras.ts';
import type { ExtraKey } from '../src/data/company/extras.ts';
import { PARTS } from '../src/data/company/parts.ts';
import { SKIPS } from '../src/data/company/skips.ts';
import { TECHNOLOGIES } from '../src/data/company/technologies.ts';
import { chaptersOf } from '../src/game/company/chapters.ts';
import { flyNext, handlers, nextFlight, play, startCompany } from '../src/game/company/company.ts';
import {
  canExtend,
  extend,
  handBack,
  legOf,
  openOffers,
  sign,
} from '../src/game/company/contracts.ts';
import { choose, closeMoment } from '../src/game/company/crew.ts';
import { check, helpers, needsFor, saveDesign } from '../src/game/company/design.ts';
import {
  choicesFor,
  draftOf,
  keepDraft,
  withPart,
  withSupplier,
} from '../src/game/company/draft.ts';
import { tryEscape } from '../src/game/company/rocket/capsule.ts';
import { act } from '../src/game/company/engine.ts';
import type { Change } from '../src/game/company/engine.ts';
import { buyExtra } from '../src/game/company/extras.ts';
import { launch, launchOffer } from '../src/game/company/flight.ts';
import {
  answerTrouble,
  IDLE,
  openCase,
  prepareFlight,
  solveCase,
} from '../src/game/company/flightPlan.ts';
import {
  applicantsFor,
  areasOf,
  FIRST_ROCKET_JOB,
  hireFirstTeam,
  lessonOf,
  nextStep,
} from '../src/game/company/guide.ts';
import {
  buyPlot,
  landForSale,
  officeRoom,
  ownPlots,
  placeBuilding,
  sellBuilding,
  upgrade,
} from '../src/game/company/land.ts';
import { lifeOf } from '../src/game/company/life.ts';
import { forecast, takeRescue } from '../src/game/company/money.ts';
import {
  dismissLeader,
  headcount,
  hireLeader,
  people,
  setTeamSize,
  TEAMS,
} from '../src/game/company/people.ts';
import { openGoals, recordsOf } from '../src/game/company/records.ts';
import { rankedRescues } from '../src/game/company/rescue.ts';
import { canStart, startResearch, stopResearch } from '../src/game/company/research.ts';
import {
  answerPhase,
  buildRocket,
  designChance,
  fireEngines,
  launchRocket,
  openPhase,
  problemsOf,
  rollOut,
  taskOf,
} from '../src/game/company/rocket/agency.ts';
import { chosenJobs } from '../src/game/company/way.ts';
import { priceOfRocket } from '../src/game/company/rocket/design.ts';
import { homeChoices } from '../src/game/company/rocket/home.ts';
import type { HomeChoice } from '../src/game/company/rocket/home.ts';
import { meetChoices } from '../src/game/company/rocket/meet.ts';
import { SAMPLES } from '../src/game/company/rocket/samples.ts';
import { readSave, writeSave } from '../src/game/company/save.ts';
import { order, sellPart, SUPPLIERS } from '../src/game/company/shop.ts';
import { giveSkips, skipsOf, takeSkip } from '../src/game/company/skips.ts';
import type {
  BuildingKind,
  Company,
  Difficulty,
  Supplier,
  TeamName,
} from '../src/game/company/state.ts';
import {
  assignCraft,
  runTest,
  startCraft,
  successRange,
  testOffer,
} from '../src/game/company/workshop.ts';

/** Dice of their own, so that the player never touches those of the game. */
export function diceOf(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KINDS = Object.keys(BUILDINGS) as BuildingKind[];
const WHO = Object.keys(SUPPLIERS) as Supplier[];
const TESTS = ['shaking', 'vacuum', 'firing'] as const;
const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

/** What a player could press today, one thing of every screen, whether it is allowed or not. */
function somethingToDo(company: Company, dice: () => number): Change | null {
  const pick = <T>(all: readonly T[]): T | undefined => all[Math.floor(dice() * all.length)];
  const some = <T>(all: readonly T[], change: (one: T) => Change): Change | null => {
    const one = pick(all);
    return one === undefined ? null : change(one);
  };
  const team = pick(TEAMS)!;
  const signed = company.contracts.filter(({ stage }) => stage === 'signed');
  const crafts = company.crafts.filter(({ stage }) => stage !== 'gone');
  const actions: readonly (readonly [weight: number, () => Change | null])[] = [
    [4, () => some(openOffers(company), ({ id }) => sign(id))],
    [0.2, () => some(company.contracts, ({ id }) => handBack(id))],
    [1, () => some(company.contracts, ({ id }) => extend(id))],
    [
      1.5,
      () =>
        placeBuilding(
          pick(KINDS.filter((kind) => (OPENS[kind] ?? 1) < 2 || dice() < 0.1))!,
          // Now and then on land that still belongs to a neighbour.
          pick(dice() < 0.1 ? PLOT_ORDER : ownPlots(company))!,
        ),
    ],
    [0.6, () => some(company.buildings, ({ id }) => upgrade(id))],
    [0.05, () => some(company.buildings, ({ id }) => sellBuilding(id))],
    [0.6, () => buyPlot()],
    [0.3, () => (dice() < 0.8 ? takeSkip() : giveSkips(SKIPS.perAd))],
    [2, () => some(company.applicants, (person) => hireLeader(team, person))],
    [2, () => some(company.applicants, hireFirstTeam)],
    [0.1, () => dismissLeader(team)],
    [1.5, () => setTeamSize(team, Math.floor(dice() * 6))],
    [1, () => some(Object.keys(TECHNOLOGIES), startResearch)],
    [0.1, () => some(company.research, ({ technology }) => stopResearch(technology))],
    [0.5, () => some(Object.keys(PARTS), (part) => order(part, pick(WHO)!))],
    [0.4, () => some(company.stock, ({ id }) => sellPart(id))],
    [0.5, () => some(Object.keys(EXTRAS_FOR_SALE), (key) => buyExtra(key as ExtraKey))],
    [6, () => some(signed, ({ id }) => workInTheWorkshop(id, dice))],
    [6, () => some(signed, ({ id }) => buildWhatStandsThere(id))],
    [1, () => some(crafts, (craft) => some(signed, ({ id }) => assignCraft(craft.id, id))!)],
    [
      2,
      () => some(crafts, ({ id }) => runTest(id, pick(TESTS)!, dice() < 0.5 ? 'hard' : 'normal')),
    ],
    [4, () => some(crafts, ({ id }) => launch(id, { insured: dice() < 0.5 }))],
  ];
  let left = dice() * actions.reduce((sum, [weight]) => sum + weight, 0);
  return (actions.find(([weight]) => (left -= weight) < 0) ?? actions[0]!)[1]();
}

/** What the game suggests, as somebody would do it who believes every word. */
function whatTheGameSays(company: Company, dice: () => number): Change | null {
  const step = nextStep(company);
  const leader = (team: TeamName): Change | null => {
    const person = applicantsFor(company, team)[0];
    if (person && !company.teams[team].leader) return hireLeader(team, person);
    return setTeamSize(team, company.teams[team].size + 1);
  };
  switch (step.kind) {
    case 'land':
      return buyPlot();
    case 'enlarge':
      return upgrade(step.id);
    case 'build': {
      const free = ownPlots(company).find(
        (plot) => !company.buildings.some((one) => one.plot === plot),
      );
      return free === undefined ? buyPlot() : placeBuilding(step.building, free);
    }
    case 'investors':
      return answerInvestors(true);
    case 'sign':
    case 'free': {
      const offers = openOffers(company);
      const offer = offers[Math.floor(dice() * offers.length)];
      return offer ? sign(offer.id) : null;
    }
    case 'hire-builders':
      return leader(people(company, 'engineering') === 0 ? 'engineering' : 'assembly');
    case 'hire-scientists':
      return leader('research');
    case 'research':
      return (
        Object.keys(TECHNOLOGIES)
          .filter((key) => canStart(company, key) === null)
          .map(startResearch)[0] ?? null
      );
    case 'design':
      return dice() < 0.5
        ? workInTheWorkshop(step.contract, dice)
        : buildWhatStandsThere(step.contract);
    case 'finish':
      return launch(step.craft, { insured: false });
    case 'pad':
      return placeBuilding('pad', HEADLAND);
    case 'place':
      return buyPlace('field');
    // Chapters 3 to 5 have scripts of their own.
    case 'astronauts':
    case 'mars':
    case 'europa':
      return null;
    case 'rocket': {
      const small = step.why === 'first';
      const job = small ? null : (step.job ?? FIRST_ROCKET_JOB);
      return rocketThatFits(company, job, dice);
    }
    case 'choose': {
      const jobs = chosenJobs(company);
      const job = jobs[Math.floor(dice() * jobs.length)];
      return job === undefined ? null : rocketThatFits(company, job, dice);
    }
    case 'fire':
      return fireEngines('normal');
    case 'roll-out':
      return rollOut();
    case 'escape':
      return tryEscape(step.job);
    case 'launch':
      return launchRocket();
    case 'wait':
      return null;
  }
}

/** One of the drawings that can do the job, the cheapest first. */
function rocketThatFits(company: Company, job: string | null, dice: () => number): Change | null {
  const { goal, payload } = taskOf(company, job);
  const plans = SAMPLES.map(({ plan }) => plan)
    .filter((plan) => problemsOf(company, plan, job).length === 0)
    .filter((plan) => job === null || designChance(company, plan, job)[1] > 0)
    .toSorted((a, b) => priceOfRocket(a).total - priceOfRocket(b).total);
  const plan = plans[dice() < 0.7 ? 0 : Math.min(1, plans.length - 1)];
  if (!plan) throw new Error(`No drawing for ${String(job)}: ${goal}, ${String(payload)} kg`);
  return buildRocket('Lark', plan, job);
}

/** Follows the advice until all is well, puts in something else, or takes something out. */
const workInTheWorkshop =
  (id: number, dice: () => number): Change =>
  (company) => {
    const contract = company.contracts.find((one) => one.id === id)!;
    const needs = needsFor(contract, legOf(company, contract));
    let draft = draftOf(company, contract);
    for (let i = 0; i < 12; i++) {
      const choices = choicesFor(company, needs, draft);
      const [problem] = check(draft, needs, company).problems;
      if (!problem) break;
      if (problem.change === 'cheaper-suppliers' || problem.change === 'new-parts') {
        const who = problem.change === 'new-parts' ? 'budget' : 'surplus';
        for (const spot of ['body', ...Object.keys(draft.parts)])
          draft = withSupplier(draft, spot, who);
        continue;
      }
      const advised = choices.filter(({ key }) => helpers(problem.change).includes(key));
      const list = advised.length > 0 && dice() < 0.9 ? advised : choices;
      const choice = list[Math.floor(dice() * list.length)];
      if (!choice) break;
      draft = withPart(draft, choice.spot, dice() < 0.03 ? null : choice.key);
      if (dice() < 0.2)
        draft = withSupplier(draft, choice.spot, WHO[Math.floor(dice() * WHO.length)]!);
    }
    return keepDraft(id, draft)(company);
  };

/** The gold button of the workshop. */
const buildWhatStandsThere =
  (id: number): Change =>
  (company) => {
    const contract = company.contracts.find((one) => one.id === id)!;
    const { body, parts, suppliers } = draftOf(company, contract);
    const why = saveDesign(`Design ${String(id)}`, body, parts)(company);
    if (why) return why;
    const from = Object.fromEntries(
      ['body', ...Object.keys(parts)].map((spot) => [spot, suppliers[spot] ?? 'standard'] as const),
    );
    return startCraft(company.designs.at(-1)!.id, id, from)(company);
  };

/** Everything that is wrong with the numbers of an agency, in words. */
export function troublesOf(company: Company): string[] {
  const found: string[] = [];
  const need = (fine: boolean, what: string) => {
    if (!fine) found.push(what);
  };
  const look = (value: unknown, path: string) => {
    if (typeof value === 'number') need(Number.isFinite(value), `${path} is ${String(value)}`);
    else if (value === undefined) found.push(`${path} is undefined`);
    else if (typeof value === 'object' && value !== null)
      for (const [key, inner] of Object.entries(value)) look(inner, `${path}.${key}`);
  };
  look(company, 'company');
  const { day, crafts, stock, contracts, calendar } = company;
  need(skipsOf(company) >= 0 && skipsOf(company) <= SKIPS.most, 'an odd number of skips');
  const built = company.buildings.map(({ plot }) => plot);
  need(new Set(built).size === built.length, 'two buildings in one place');
  need(
    company.buildings.every(({ kind, plot }) =>
      kind === 'pad' ? plot === HEADLAND : ownPlots(company).includes(plot),
    ),
    'a building on the land of somebody else',
  );
  for (const team of TEAMS) {
    const { size, tired } = company.teams[team];
    need(Number.isInteger(size) && size >= 0, `${team} has ${String(size)} people`);
    need(tired >= 0 && tired <= 1, `${team} is tired by ${String(tired)}`);
  }
  need(headcount(company) >= 0, 'fewer than no people');
  for (const [at, entry] of calendar.entries()) {
    need(entry.type in handlers, `nobody handles ${entry.type}`);
    need(entry.day >= day, `${entry.type} was due on day ${String(entry.day)}`);
    need(at === 0 || calendar[at - 1]!.day <= entry.day, 'the calendar is out of order');
  }
  for (const type of ['month', 'week', 'offers', 'applicants'])
    need(calendar.filter((one) => one.type === type).length === 1, `not one ${type}`);
  const ids = [company.buildings, stock, company.designs, crafts, contracts, company.notices]
    .flat()
    .map(({ id }) => id);
  need(new Set(ids).size === ids.length, 'two things have the same number');
  need(Math.max(0, ...ids) < company.nextId, 'a number will be given twice');
  for (const craft of crafts) {
    need(
      company.designs.some(({ id }) => id === craft.design),
      'a satellite without a design',
    );
    const named = craft.contract === null || contracts.some(({ id }) => id === craft.contract);
    need(named || craft.stage === 'gone', 'a satellite for a job that is gone');
    // Whatever is being made has a day in the calendar on which it goes on.
    const next = { assembly: 'assembly', testing: 'test', waiting: 'flight' }[
      craft.stage as string
    ];
    if (next)
      need(
        calendar.some(({ type, about }) => type.startsWith(next) && about === craft.id),
        `a satellite is ${craft.stage} for ever`,
      );
    if (craft.stage === 'parts')
      need(
        stock.some((one) => one.craft === craft.id && !one.delivered) ||
          calendar.some(({ type }) => type === 'hall-check') ||
          crafts.some(({ stage }) => stage === 'assembly'),
        'a satellite waits for parts that never come',
      );
    need((craft.until ?? day) >= day, `${craft.stage} should have ended`);
  }
  for (const item of stock) {
    need(item.paid >= 0, 'a part with a price below 0');
    need(item.delivered || item.arrives >= day, 'a part that never arrives');
    need(
      item.craft === null || crafts.some(({ id, stage }) => id === item.craft && stage !== 'gone'),
      'a part for a satellite that is gone',
    );
  }
  for (const { pay, paid, stage, mission } of contracts) {
    need(pay > 0 && paid >= 0, `${mission} pays ${String(pay)}`);
    need(paid <= pay + 1e-6, `${mission} (${stage}) has paid ${String(paid)} of ${String(pay)}`);
  }
  // Whoever has flown once always has something to do.
  need(
    company.reports.length === 0 ||
      contracts.some(({ stage }) => stage === 'signed' || stage === 'offered'),
    'there is no job',
  );
  if (company.rescue) need(rankedRescues(company).best.length > 0, 'no way out of the debts');
  return found;
}

/** Everything that the screens read. It only has to come back without an error. */
function lookAround(company: Company): unknown {
  return [
    nextStep(company),
    lessonOf(company),
    areasOf(company),
    forecast(company),
    lifeOf(company),
    recordsOf(company),
    openGoals(company),
    rankedRescues(company),
    officeRoom(company),
    landForSale(company),
    chaptersOf(company),
    company.crafts.map((craft) =>
      craft.stage === 'gone'
        ? null
        : [
            launchOffer(company, craft),
            successRange(company, craft),
            TESTS.map((test) => testOffer(company, craft, test)),
          ],
    ),
    company.contracts
      .filter(({ stage }) => stage === 'signed' || stage === 'offered')
      .map((contract) => [draftOf(company, contract), canExtend(company, contract)]),
  ];
}

export interface RandomGame {
  readonly company: Company;
  /** What went wrong first, with the day, or null. */
  readonly problem: string | null;
  /** Every reason that a refused action gave. */
  readonly refusals: ReadonlySet<string>;
}

/**
 * Plays with random choices, but only with what the screens offer. After every step the agency is
 * checked, and now and then it is saved and read again, as if the page had been closed.
 */
export function playAtRandom(
  seed: number,
  days: number,
  from: Company = startCompany('Dice', DIFFICULTIES[seed % 3]!, seed * 104_729),
): RandomGame {
  const dice = diceOf(seed * 7919);
  // Some players press a lot, some let time pass.
  const busy = 0.3 + 2 * dice();
  // Some believe the suggestions, some do what they like.
  const trusts = 1.3 * dice();
  let company = from;
  const until = from.day + days;
  const refusals = new Set<string>();
  let last = 'start';
  const attempt = (name: string, change: Change | null): boolean => {
    if (!change) return false;
    last = name;
    const result = act(company, change);
    if (result.ok) company = result.company;
    else refusals.add(result.why);
    return result.ok;
  };
  const step = () => {
    if (company.rescue) {
      const { best, others } = rankedRescues(company);
      const all = [...best, ...others];
      attempt('rescue', takeRescue(all[Math.floor(dice() * all.length)]!));
      return;
    }
    // On the way home and beside another craft anything can be answered.
    for (let i = 0; i < 20 && openPhase(company); i++) {
      const { phase } = openPhase(company)!;
      if (!phase) break;
      const question = phase.kind === 'home' && homeChoices(phase.plan, phase.choice);
      const said = question && question.options[Math.floor(dice() * question.options.length)]!.key;
      const list = phase.kind === 'meet' ? meetChoices(phase.plan, phase.choices) : [];
      const answer = question ? { [question.ask]: said } : list[Math.floor(dice() * list.length)];
      if (answer === undefined || !attempt('answer', answerPhase(answer as HomeChoice)))
        throw new Error('Nothing can be answered.');
    }
    if (company.crew?.told) attempt('told', closeMoment);
    if (company.crew?.moment) {
      const first = dice() < 0.5 ? 0 : 1;
      if (!attempt('moment', choose(first)) && !attempt('moment', choose(first ? 0 : 1)))
        throw new Error(`Nothing can be chosen in ${company.crew.moment.key}.`);
    }
    for (let i = dice() * busy; i > 0; i--)
      attempt(
        'action',
        dice() < trusts ? whatTheGameSays(company, dice) : somethingToDo(company, dice),
      );
    if (company.rescue) return;
    const flight = nextFlight(company);
    if (flight && company.day + 1 >= flight.day) fly(flight.craft, flight.day);
    else {
      last = 'a day';
      company = play(company, company.day + 1);
    }
  };
  const fly = (craft: number, day: number) => {
    attempt('dice', prepareFlight(craft));
    const plan = company.crafts.find(({ id }) => id === craft)?.flight;
    if (plan?.trouble) {
      const keys = [...plan.options.map(({ key }) => key), IDLE];
      attempt('answer', answerTrouble(craft, keys[Math.floor(dice() * keys.length)]!));
    }
    last = 'flight';
    const after = flyNext(company);
    company = after ?? play(company, day);
    if (!after) return;
    const cause = openCase(company, craft);
    if (cause !== null)
      attempt('case', solveCase(craft, [null, 'battery', 'rocket', 'body'][seed % 4]!));
  };
  let solvent = company.day;
  const problem = (): string | null => {
    const [first] = troublesOf(company);
    if (first !== undefined) return first;
    // After people were let go the bank waits, but only until the end of the month.
    if (company.money >= 0 || company.rescue) solvent = company.day;
    if (company.day > solvent + 31) return 'debts that nobody asks about';
    if (dice() < 0.2) lookAround(company);
    if (dice() > 0.05) return null;
    const text = writeSave({ company, seen: company.nextId });
    const read = readSave(text);
    if (!read) return 'the save cannot be read';
    if (writeSave(read) !== text) return 'the save changes when it is read';
    // Whoever goes on with the save has exactly the same week.
    const week = company.day + 7;
    if (JSON.stringify(play(read.company, week)) !== JSON.stringify(play(company, week)))
      return 'the save goes on in another way';
    company = read.company;
    return null;
  };
  const report = (what: string): RandomGame => ({
    company,
    refusals,
    problem: `Game ${String(seed)}, day ${String(company.day)}, after ${last}: ${what}`,
  });
  while (company.day < until) {
    try {
      step();
      const what = problem();
      if (what !== null) return report(what);
    } catch (error) {
      return report(error instanceof Error ? (error.stack ?? error.message) : String(error));
    }
  }
  return { company, refusals, problem: null };
}
