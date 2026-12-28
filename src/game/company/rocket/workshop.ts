import {
  BOOSTERS,
  ENGINES,
  NOSES,
  PADS,
  ROCKET_GOALS,
  ROCKET_JOBS,
  SHARED_RIDE,
  WIDTHS,
} from '../../../data/company/rockets.ts';
import type { Width } from '../../../data/company/rockets.ts';
import type { RocketFlight } from '../../../sim/rocketAscent.ts';
import { LEAST_LIFT } from '../../../sim/rocketAscent.ts';
import { stationCalls } from '../orbital/station.ts';
import { knows } from '../research.ts';
import type { Company } from '../state.ts';
import { chosenJobs } from '../way.ts';
import {
  canFlyFor,
  craftJob,
  craftsToCarry,
  jobDone,
  meansOf,
  rocketJobBoard,
  rocketJobs,
  taskOf,
} from './agency.ts';
import type { RocketTask } from './agency.ts';
import {
  MOST_STAGES,
  checkRocket,
  engineRoom,
  measureRocket,
  needsOfRocket,
  thrownAway,
} from './design.ts';
import type { RocketNumbers, RocketPlan, RocketProblem } from './design.ts';
import { chapterOf, hangarOf } from './hangar.ts';
import type { Hangar } from './hangar.ts';
import { previewRocket } from './preview.ts';
import { SAMPLES } from './samples.ts';
import {
  boosterFor,
  enginesFor,
  nosesFor,
  tidy,
  widthFits,
  widthsFor,
  withBoosters,
  withCount,
  withEngine,
  withStage,
  withStageBelow,
  withStageOnTop,
  withTank,
  withWidth,
  withoutStage,
} from './shaping.ts';

export { withBoosters, withCount, withEngine, withTank, withWidth } from './shaping.ts';

/** What the rocket workshop knows about the rocket on the stand. */
export interface RocketLook {
  readonly numbers: RocketNumbers;
  /** The calculated flight, or null for a rocket whose parts cannot work together. */
  readonly flight: RocketFlight | null;
  /** kg that it could carry to the orbit of its task, or 0. */
  readonly carries: number;
  /** The first lean of this flight. The next look finds its own one quicker from here. */
  readonly lean: number | undefined;
  /** The one thing to talk about, the rocket itself before everything around it. */
  readonly problem: RocketProblem | null;
  /** The same rocket after one change that ends this problem, if there is such a change. */
  readonly fix: RocketPlan | null;
  /** The agency can build it today. It may still be a bad idea. */
  readonly possible: boolean;
  /** What makes it impossible to build today. */
  readonly blocked: RocketProblem | null;
  /** The part to look at when there is a problem that the rocket itself can end. */
  readonly look: RocketPart | null;
  /** The stage of that part, counted from 0. */
  readonly at: number;
}
export type RocketPart = 'nose' | 'tank' | 'engine' | 'fins' | 'boosters' | 'stage';

/** These are about the agency, and no change of the rocket is asked for. */
const AROUND = new Set(['not-researched', 'hall-too-small', 'no-pad', 'pad-too-small']);

type Finding = Omit<RocketLook, 'fix' | 'look' | 'at' | 'numbers'>;
const NOWHERE = { flight: null, carries: 0, lean: undefined } as const;

function find(company: Company, plan: RocketPlan, task: RocketTask, near?: number): Finding {
  const { payload, goal, height, capsule } = task;
  const problems = checkRocket(plan, payload, goal, meansOf(company), capsule);
  const own = problems.find(({ problem }) => !AROUND.has(problem));
  const blocked = problems[0] ?? null;
  if (own) {
    // Whoever cannot even leave the ground has no use for hearing about the engines.
    const heavy =
      own.problem === 'burns-too-long' &&
      (own.stage ?? 0) === 0 &&
      measureRocket(plan, payload).lift < LEAST_LIFT;
    const problem = heavy
      ? { problem: 'too-weak', change: 'more-engines-or-less-tank', stage: 0 }
      : own;
    return { ...NOWHERE, problem, possible: false, blocked: problem };
  }
  const { flight, advice, carries, lean } = previewRocket(plan, payload, goal, near);
  const low: RocketProblem | null =
    flight.highest < height ? { problem: 'too-low', change: 'longer-tank', stage: 0 } : null;
  // Once it flies, all that counts for an orbit is how much it can carry there.
  const poor = advice?.problem === 'too-short' && carries > 0;
  return {
    flight,
    carries,
    lean,
    problem: (poor ? { ...advice, problem: 'carries-too-little' } : advice) ?? low ?? blocked,
    possible: blocked === null,
    blocked,
  };
}

/**
 * The rocket without the search for a better one. Quick enough for every click. It looks through all
 * climbs, as the flight itself does. A search near the climb of the rocket before could miss more
 * than half of what this one carries.
 */
export const glanceAtRocket = (
  company: Company,
  plan: RocketPlan,
  task: RocketTask,
): Omit<RocketLook, 'fix' | 'look' | 'at'> => ({
  ...find(company, plan, task),
  numbers: measureRocket(plan, task.payload),
});

type Repair = Pick<RocketLook, 'fix' | 'look' | 'at'>;
/**
 * Looks for the change that helps. It flies many rockets, so it stops after each one, and the screen
 * can go on in between. The last value is the answer.
 */
export function* repairRocket(
  company: Company,
  plan: RocketPlan,
  task: RocketTask,
  { problem, flight, lean }: Pick<RocketLook, 'problem' | 'flight' | 'lean'>,
): Generator<undefined, Repair> {
  if (!problem) return { fix: null, look: null, at: 0 };
  const fix = yield* fixOf(company, plan, task, problem, flight?.margin, lean);
  if (!fix || AROUND.has(problem.problem)) return { fix, look: null, at: 0 };
  return { fix, ...changedPart(plan, fix) };
}

/** Looks at a rocket for a job, or for a test flight, and at once for what would help it. */
export function lookAtRocket(company: Company, plan: RocketPlan, job: string | null): RocketLook {
  const task = taskOf(company, job);
  const glance = glanceAtRocket(company, plan, task);
  const steps = repairRocket(company, plan, task, glance);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return { ...glance, ...step.value };
}

/** What is different between a rocket and its repaired twin. */
export function changedPart(
  plan: RocketPlan,
  fix: RocketPlan,
): { readonly look: RocketPart; readonly at: number } {
  if (plan.stages.length !== fix.stages.length) return { look: 'stage', at: 0 };
  const at = plan.stages.findIndex(
    (one, i) => JSON.stringify(one) !== JSON.stringify(fix.stages[i]),
  );
  const [old, next] = [plan.stages[at], fix.stages[at]];
  if (old && next)
    return { look: old.tank !== next.tank || old.width !== next.width ? 'tank' : 'engine', at };
  if (plan.fins !== fix.fins) return { look: 'fins', at: 0 };
  return { look: plan.nose === fix.nose ? 'boosters' : 'nose', at: 0 };
}

/** Whether the empty rocket is more than the crane of the present hall can lift. */
export const tooHeavyForHall = (company: Company, plan: RocketPlan): boolean =>
  measureRocket(plan, 0).dryMass > meansOf(company).hall;

/** What keeps a rocket out of the hall or off the pad, with the most that they can take, kg. */
export function tooHeavy(
  company: Company,
  plan: RocketPlan,
  payload: number,
): { readonly by: 'hall' | 'pad'; readonly most: number } | null {
  const { hall, pad } = meansOf(company);
  const { mass, dryMass } = measureRocket(plan, payload);
  if (dryMass > hall) return { by: 'hall', most: hall };
  return pad > 0 && mass > PADS[pad as 1 | 2 | 3].holds
    ? { by: 'pad', most: PADS[pad as 1 | 2 | 3].holds }
    : null;
}

/** The rockets that a change can mean, the smallest change first. */
function changed(
  company: Company,
  plan: RocketPlan,
  { goal, payload }: RocketTask,
  { change, stage = 0 }: RocketProblem,
): RocketPlan[] {
  const one = plan.stages[stage];
  if (!one) return [];
  const known = (technology: string) => knows(company, technology);
  const neat = (next: RocketPlan) => tidy(next, goal, payload, known);
  const { lengths } = WIDTHS[one.width];
  const counts = Array.from({ length: engineRoom(one.engine, one.width) }, (_, i) => i + 1);
  const more = () =>
    counts.filter((n) => n > one.count).map((count) => withCount(plan, count, stage));
  const shorter = () =>
    lengths
      .filter((tank) => tank < one.tank)
      .toReversed()
      .map((tank) => withTank(plan, tank, stage));
  const fewer = () =>
    counts
      .filter((n) => n < one.count)
      .toReversed()
      .map((count) => withCount(plan, count, stage));
  const others = () =>
    enginesFor(stage, one.width, one.engine, known)
      .filter((engine) => engine !== one.engine)
      .map((engine) => withEngine(plan, engine, stage));
  const wider = (at: number) =>
    widthsFor(known)
      .filter((width) => WIDTHS[width].across > WIDTHS[plan.stages[at]?.width ?? 'wide'].across)
      .map((width) => neat(withWidth(plan, width, at)));
  const straps = (counted: readonly (0 | 2 | 4)[]) =>
    counted
      .map((count) => withBoosters(plan, count, known))
      .filter((next) => next.booster?.count !== plan.booster?.count);
  switch (change) {
    case 'add-fins':
      return plan.fins ? [] : [{ ...plan, fins: true }];
    // Even as many engines as fit can be too few for a long tank.
    case 'more-engines':
    case 'more-engines-or-less-tank':
      return [...more(), ...shorter()];
    case 'fewer-engines':
      return fewer();
    case 'longer-tank':
      return lengths.filter((tank) => tank > one.tank).map((tank) => withTank(plan, tank, stage));
    case 'shorter-tank':
    case 'shorter-rocket':
      return shorter();
    case 'choose-engine':
    case 'use-ground-engine':
    case 'use-steering-engine':
      return others();
    case 'wider-stage':
      return wider(stage);
    case 'wider-stage-below':
      return wider(stage - 1);
    case 'choose-nose':
    case 'use-fairing':
    case 'larger-nose':
      return nosesFor(plan, goal, known).map((nose) => ({ ...plan, nose }));
    case 'choose-booster':
    case 'other-boosters': {
      const kind = boosterFor(plan, known);
      return [
        ...(kind && plan.booster ? [{ ...plan, booster: { ...plan.booster, kind } }] : []),
        { ...plan, booster: null },
      ];
    }
    case 'add-boosters':
      return straps([2, 4]);
    case 'fewer-boosters':
      return plan.booster ? straps(plan.booster.count === 4 ? [2, 0] : [0]) : [];
    case 'add-stage': {
      const next = withStageOnTop(plan, goal, payload, known);
      return next && known('rocket-stages') ? [next] : [];
    }
    case 'remove-stage':
      return [withoutStage(plan, stage, goal, payload, known)];
    case 'upgrade-hall':
      // A larger hall is for another day. Until then a lighter rocket helps, if it still flies.
      return [
        ...fewer(),
        ...shorter(),
        ...shorter().flatMap((small) =>
          counts
            .filter((n) => n < one.count)
            .toReversed()
            .map((count) => withCount(small, count, stage)),
        ),
      ];
    default:
      return [];
  }
}

/** Everything that one hand can change on a rocket for an orbit. */
function neighbours(company: Company, plan: RocketPlan, task: RocketTask): RocketPlan[] {
  const known = (technology: string) => knows(company, technology);
  const change = (name: string, stage: number) =>
    changed(company, plan, task, { problem: '', change: name, stage });
  return [
    ...plan.stages.flatMap((_, at) => [
      ...change('longer-tank', at).slice(0, 2),
      ...change('more-engines', at),
      ...change('fewer-engines', at).slice(0, 1),
      ...change('use-steering-engine', at),
      ...change('wider-stage', at),
    ]),
    ...change('add-boosters', 0),
    ...change('fewer-boosters', 0),
    ...(plan.stages.length < MOST_STAGES && known('rocket-stages') ? change('add-stage', 0) : []),
  ];
}

/** The smallest change after which all is well, or at least after which this problem is gone. */
function* fixOf(
  company: Company,
  plan: RocketPlan,
  task: RocketTask,
  problem: RocketProblem,
  /** m/s that the rocket has too much, or below zero too little. */
  margin = -Infinity,
  near?: number,
): Generator<undefined, RocketPlan | null> {
  if (problem.change === 'throw-it-away') return readyFor(company, thrownAway(plan), task);
  if (ROCKET_GOALS[task.goal].kind === 'orbit' && !AROUND.has(problem.problem))
    return yield* orbitFixOf(company, plan, task, problem, margin, near);
  let better: RocketPlan | null = null;
  for (const one of changed(company, plan, task, problem)) {
    const now = find(company, one, task, near).problem;
    yield undefined;
    if (now === null) return one;
    if (now.problem !== problem.problem) better ??= one;
  }
  // A rocket that is only too heavy for the hall is not made worse for that.
  return AROUND.has(problem.problem) ? null : better;
}

/** m/s. A smaller gain is no reason to change anything. */
const LEAST_GAIN = 20;

/**
 * On the way to an orbit nearly every change leads to the next problem, so here the gain counts:
 * first the change that the problem asks for, then the cheapest one of all that is enough, and if
 * none is enough the one that brings the rocket furthest.
 */
function* orbitFixOf(
  company: Company,
  plan: RocketPlan,
  task: RocketTask,
  problem: RocketProblem,
  margin: number,
  near: number | undefined,
): Generator<undefined, RocketPlan | null> {
  let better: RocketPlan | null = null;
  // Whoever is far away needs large steps. Many small ones only wear the player out.
  let most = margin + Math.max(LEAST_GAIN, -margin * LEAST_SHARE);
  let freed: RocketPlan | null = null;
  const odd = oddness(company, plan, task);
  const asked = changed(company, plan, task, problem);
  for (const one of asked) {
    const { problem: now, flight } = find(company, one, task, near);
    yield undefined;
    if (now === null) return one;
    if (flight && flight.margin > most) [better, most] = [one, flight.margin];
    // A change that only brings back an earlier problem would lead round in a circle.
    else if (!flight && oddness(company, one, task) < odd) freed ??= one;
  }
  // First the parts have to work together at all. Then it can be made better.
  if (margin === -Infinity && (better ?? freed)) return better ?? freed;
  let price = Infinity;
  for (const one of neighbours(company, plan, task)) {
    const { flight, problem: now, blocked } = find(company, one, task, near);
    yield undefined;
    if (!flight || (blocked && now?.problem === blocked.problem)) continue;
    if (now === null) {
      const cost = measureRocket(one, task.payload).price;
      if (cost < price) [better, price] = [one, cost];
    } else if (price === Infinity && flight.margin > most) [better, most] = [one, flight.margin];
  }
  return better ?? (yield* drawnFixOf(company, plan, task));
}

/** Share of what is missing that one change has to bring. */
const LEAST_SHARE = 0.2;

/** How much of a rocket cannot work together. Being too heavy to leave the ground is the least. */
const oddness = (
  company: Company,
  plan: RocketPlan,
  { payload, goal, capsule }: RocketTask,
): number =>
  checkRocket(plan, payload, goal, meansOf(company), capsule).reduce(
    (sum, { problem }) => sum + (AROUND.has(problem) ? 0 : problem === 'too-weak' ? 1 : 10),
    0,
  );

/**
 * No single change helps a rocket like this. Then a stage from a finished drawing takes the place of
 * one of its own, or, if that is not enough, the whole drawing does. The least change that flies.
 */
function* drawnFixOf(
  company: Company,
  plan: RocketPlan,
  task: RocketTask,
): Generator<undefined, RocketPlan | null> {
  const strong = (yield* drawingsFor(company, task)).filter(
    ({ carries }) => carries >= task.payload,
  );
  const top = plan.stages.length - 1;
  const parts = strong.flatMap(({ plan: drawn }) => {
    const first = drawn.stages[0];
    const last = drawn.stages.at(-1);
    return first && last && top > 0
      ? [withStage(plan, 0, first), withStage(plan, top, last)].map((one) =>
          readyFor(company, one, task),
        )
      : [];
  });
  for (const one of parts) {
    const { problem } = find(company, one, task);
    yield undefined;
    if (problem === null) return one;
  }
  return strong[0]?.plan ?? null;
}

/** The key of the finished drawing that a rocket is, or null for everything else. */
export function drawingLike(
  company: Company,
  plan: RocketPlan,
  task: Pick<RocketTask, 'goal' | 'payload'>,
): string | null {
  const said = JSON.stringify(thrownAway(plan));
  return (
    SAMPLES.find(({ plan: one }) => JSON.stringify(readyFor(company, one, task)) === said)?.key ??
    null
  );
}

/** The parts that the agency can use now for a stage, and how many it cannot use yet. */
export function rocketParts(
  company: Company,
  width: Width,
  { at = 0, now = '' }: { readonly at?: number; readonly now?: string } = {},
) {
  const known = (technology: string) => knows(company, technology);
  const engines = enginesFor(at, width, now, known);
  const made = at === 0 ? 'ground' : 'space';
  const all = Object.values(ENGINES).filter((info) => info.made === made);
  return {
    engines,
    noses: Object.keys(NOSES).filter((key) => {
      const info = NOSES[key];
      return info?.fits.includes(width) && (info.needs === null || known(info.needs));
    }),
    lengths: WIDTHS[width].lengths,
    /** The lab still has to work on these. */
    locked: all.filter(({ needs }) => needs !== null && !known(needs)).length,
  };
}

/** What can still be added to a rocket. Only what the agency knows and what fits is in here. */
export function additions(
  company: Company,
  plan: RocketPlan,
  { goal, payload }: RocketTask,
): { readonly key: 'top' | 'below' | 'boosters' | 'fins'; readonly plan: RocketPlan }[] {
  const known = (technology: string) => knows(company, technology);
  const { hall, pad } = meansOf(company);
  const more = known('rocket-stages');
  const most = { empty: hall, full: pad === 0 ? Infinity : PADS[pad].holds };
  const straps = withBoosters(plan, 2, known);
  const all = [
    { key: 'top', plan: more ? withStageOnTop(plan, goal, payload, known) : null },
    { key: 'below', plan: more ? withStageBelow(plan, goal, payload, known, most) : null },
    { key: 'boosters', plan: plan.booster || !straps.booster ? null : straps },
    // An engine that steers holds the rocket straight by itself.
    {
      key: 'fins',
      plan:
        plan.fins || ENGINES[plan.stages[0]?.engine ?? '']?.steers ? null : { ...plan, fins: true },
    },
  ] as const;
  return all.flatMap(({ key, plan: next }) => (next ? [{ key, plan: next }] : []));
}

export const widthChoices = (company: Company, plan: RocketPlan, at: number) =>
  widthsFor((technology) => knows(company, technology)).map((width) => ({
    width,
    fits: widthFits(plan, at, width),
  }));

/** Another purpose needs another nose, and maybe a larger one. */
export const readyFor = (
  company: Company,
  plan: RocketPlan,
  { goal, payload }: Pick<RocketTask, 'goal' | 'payload'>,
): RocketPlan => tidy(plan, goal, payload, (technology) => knows(company, technology));

export const removeStage = (
  company: Company,
  plan: RocketPlan,
  at: number,
  { goal, payload }: RocketTask,
): RocketPlan => withoutStage(plan, at, goal, payload, (technology) => knows(company, technology));

/** Whether a rocket is made for an orbit at all: it steers, and its nose opens. */
export const madeForOrbit = (plan: RocketPlan): boolean =>
  plan.stages.length > 1 && (NOSES[plan.nose]?.opens ?? false);

export interface RocketDrawingBoard {
  readonly key: string;
  readonly plan: RocketPlan;
  /** kg that it carries to the goal of this flight. */
  readonly carries: number;
  readonly price: number;
  /** Hall and pad can take it today. */
  readonly possible: boolean;
}
const MOST_DRAWINGS = 4;
/**
 * Finished drawings to begin with, the cheapest first: what the agency can build now, and of that
 * what is good for this flight. Each one flies once, so it stops in between like `repairRocket`.
 */
export function* drawingsFor(
  company: Company,
  task: Pick<RocketTask, 'goal' | 'payload'>,
): Generator<undefined, RocketDrawingBoard[]> {
  const known = (technology: string) => knows(company, technology);
  const all: RocketDrawingBoard[] = [];
  for (const { key, plan: sample } of SAMPLES) {
    if (sample.stages.length < 2 || !needsOfRocket(sample).every(known)) continue;
    const plan = readyFor(company, sample, task);
    const { carries, blocked, numbers } = glanceAtRocket(company, plan, {
      height: 0,
      pay: 0,
      ...task,
    });
    yield undefined;
    all.push({ key, plan, carries, price: numbers.price, possible: blocked === null });
  }
  // What is too weak goes first, then what nobody can lift.
  const rank = (one: (typeof all)[number]) =>
    (one.carries >= task.payload ? 0 : 2) + (one.possible ? 0 : 1);
  // Nobody has to look at drawings that cannot do it, as long as others can.
  const strong = all.filter(({ carries }) => carries >= task.payload);
  return (strong.length > 0 ? strong : all)
    .toSorted((a, b) => rank(a) - rank(b))
    .slice(0, MOST_DRAWINGS)
    .toSorted((a, b) => a.price - b.price);
}

/** So much more chance is worth a higher price. */
const WORTH_MORE = 0.04;
/**
 * The drawing that Toni would take, or null: of those that can be built, paid and get there, the one
 * with the best chance. If two are about as good, it is the cheaper one.
 */
export function tipOf(
  drawings: readonly (RocketDrawingBoard & { readonly chance: number })[],
  { payload }: Pick<RocketTask, 'payload'>,
  money: number,
): string | null {
  const good = drawings.filter(
    ({ possible, carries, price }) => possible && carries >= payload && price <= money,
  );
  const best = Math.max(...good.map(({ chance }) => chance));
  return (
    good
      .toSorted((a, b) => a.price - b.price)
      .find(({ chance }) => chance > 0 && chance >= best - WORTH_MORE)?.key ?? null
  );
}

/** A rocket that carries far more than it has to, with so many parts that it seldom gets there. */
export const isTooMuch = (
  plan: RocketPlan,
  carries: number,
  { payload }: Pick<RocketTask, 'payload'>,
): boolean =>
  carries - payload >= Math.max(LEAST_SPARE, payload / 2) &&
  (plan.booster !== null || plan.stages.some(({ count }) => count > 1));
/** kg */
const LEAST_SPARE = 60;

/** An older save may know a part that the rules do not know any more. */
const readable = ({ stages, nose, booster }: RocketPlan): boolean =>
  stages.length > 0 &&
  stages.length <= MOST_STAGES &&
  stages.every(
    ({ engine, width, tank }) => engine in ENGINES && !!WIDTHS[width]?.lengths.includes(tank),
  ) &&
  nose in NOSES &&
  (booster === null || booster.kind in BOOSTERS);

/** The first drawing has no fins. The workshop warns, and one click teaches what they are for. */
function firstDrawing(): RocketPlan {
  const [first] = SAMPLES;
  if (!first) throw new Error('There is no rocket to begin with.');
  return { ...first.plan, fins: false };
}

/**
 * What lies on the drawing board. After a flight the same rocket lies there again under a new name,
 * and it is for the best job that nobody has done yet.
 */
export function drawingOf(
  company: Company,
  names: readonly string[],
): NonNullable<Hangar['draft']> {
  const { draft, reports, rocket, jobs } = hangarOf(company);
  const used = new Set([...reports.map(({ name }) => name), ...(rocket ? [rocket.name] : [])]);
  const offers = rocketJobs(company);
  const plan = draft && readable(draft.plan) ? draft.plan : firstDrawing();
  if (draft && !used.has(draft.name))
    return {
      ...draft,
      plan,
      job: canFlyFor(company, draft.job) ? draft.job : null,
    };
  // Somebody who pays comes before strangers with an empty seat.
  const paid = offers.filter((key) => (ROCKET_JOBS[key]?.pay ?? 0) > 0);
  const job = paid.find((key) => !jobs[key]) ?? null;
  return { name: freshRocketName(names, used), plan, job };
}

/** kg that only one of the finished drawings can lift. */
const HEAVY = 5000;
const isHuge = (plan: RocketPlan) => plan.stages.some(({ width }) => width === 'huge');
/** The drawing for a flight that the player has just asked for, with a name that is still free. */
export const drawingForJob = (
  company: Company,
  names: readonly string[],
  job: string | null,
): NonNullable<Hangar['draft']> => {
  const drawing = { ...drawingOf(company, names), job };
  const { payload, capsule } = taskOf(company, job);
  if (hangarOf(company).draft?.job === job) return drawing;
  const light = payload <= HEAVY;
  const [large] = SAMPLES.filter((one) => one.payload >= payload);
  if (!capsule) {
    // Nothing that has flown so far lifts 14 tons, and nobody has to guess where to begin.
    // The other way round, nobody needs the rocket for the Moon to bring some groceries.
    return large && light === isHuge(drawing.plan) ? { ...drawing, plan: large.plan } : drawing;
  }
  // People go on the rocket that has shown last that it can lift their capsule.
  const proven = hangarOf(company).reports.findLast(
    (one) =>
      one.end === 'orbit' &&
      one.goal === 'low' &&
      one.payload >= payload &&
      !one.plan.back &&
      !(light && isHuge(one.plan)),
  );
  if (proven && readable(proven.plan)) return { ...drawing, plan: proven.plan };
  return large && light === isHuge(drawing.plan) ? { ...drawing, plan: large.plan } : drawing;
};

/** What the next own rocket could be for. Few at a time, the most important one first. */
export interface RocketOffers {
  /** The one that everybody talks about: somebody waits for it, and it has never been done. */
  readonly great: string | null;
  /** The others, own satellites and strangers among them. */
  readonly more: readonly string[];
  /** All the rest, and whoever wants the same once more. */
  readonly later: readonly string[];
  /** What comes after that, with the technologies or the job that it waits for. */
  readonly next: {
    readonly job: string;
    readonly missing: readonly string[];
    readonly after: string | null;
  } | null;
}
/** So many new clients at once. */
const FEW = 3;
export function rocketOffers(company: Company): RocketOffers {
  const board = rocketJobBoard(company);
  const open = board.filter(({ state }) => state === 'open');
  // What Toni speaks of comes first, and what tells a story comes before what only pays.
  const chosen = [...stationCalls(company), ...chosenJobs(company)];
  const first = open
    .filter(({ key, again }) => !again && key !== SHARED_RIDE)
    .toSorted(
      (a, b) =>
        Number(!chosen.includes(a.key)) - Number(!chosen.includes(b.key)) ||
        Number(!ROCKET_JOBS[a.key]?.phase) - Number(!ROCKET_JOBS[b.key]?.phase),
    )
    .map(({ key }) => key);
  const locked = board.find(({ state, again }) => state === 'locked' && !again);
  // Whoever has not been in space yet does not have to know what the station needs.
  const waits = Object.entries(ROCKET_JOBS).find(
    ([key, { after, chapter = 2 }]) =>
      board.length > 0 &&
      chapter <= chapterOf(company) &&
      !board.some((one) => one.key === key) &&
      !jobDone(company, key) &&
      key !== SHARED_RIDE &&
      after.filter((one) => !jobDone(company, one)).length === 1 &&
      after.every((one) => jobDone(company, one) || open.some(({ key: now }) => now === one)),
  );
  const next = locked
    ? { job: locked.key, missing: locked.missing, after: null }
    : waits
      ? {
          job: waits[0],
          missing: [],
          after: waits[1].after.find((one) => !jobDone(company, one)) ?? null,
        }
      : null;
  const crafts =
    knows(company, 'rocket-stages') && knows(company, 'rocket-engine')
      ? craftsToCarry(company).map(({ id }) => craftJob(id))
      : [];
  return {
    great: first[0] ?? null,
    more: [
      ...first.slice(1, FEW),
      ...crafts,
      ...open.flatMap(({ key }) => (key === SHARED_RIDE ? [key] : [])),
    ],
    later: [
      ...first.slice(FEW),
      ...open.flatMap(({ key, again }) => (again && key !== SHARED_RIDE ? [key] : [])),
    ],
    next,
  };
}

export function freshRocketName(names: readonly string[], used: ReadonlySet<string>): string {
  for (let round = 1; ; round++)
    for (const name of names) {
      const full = round === 1 ? name : `${name} ${String(round)}`;
      if (!used.has(full)) return full;
    }
}

export const withBoosterCount = (company: Company, plan: RocketPlan, count: 0 | 2 | 4) =>
  // The kind that is on it stays.
  count > 0 && plan.booster
    ? { ...plan, booster: { ...plan.booster, count: count as 2 | 4 } }
    : withBoosters(plan, count, (technology) => knows(company, technology));

/** Noses for this flight that the agency can use, with the one that is on it. */
export const noseChoices = (
  company: Company,
  plan: RocketPlan,
  { goal }: Pick<RocketTask, 'goal'>,
): string[] => {
  const all = nosesFor(plan, goal, (technology) => knows(company, technology));
  return all.includes(plan.nose) ? all : [plan.nose, ...all];
};
