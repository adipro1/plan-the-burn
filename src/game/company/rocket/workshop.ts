import { BOOSTERS, ENGINES, NOSES, WIDTHS } from '../../../data/company/rockets.ts';
import type { Width } from '../../../data/company/rockets.ts';
import type { RocketFlight } from '../../../sim/rocketAscent.ts';
import { LEAST_LIFT } from '../../../sim/rocketAscent.ts';
import { knows } from '../research.ts';
import type { Company } from '../state.ts';
import { meansOf, problemsOf, rocketJobs, taskOf } from './agency.ts';
import { engineRoom, measureRocket } from './design.ts';
import type { RocketNumbers, RocketPlan, RocketProblem, StagePlan } from './design.ts';
import { hangarOf } from './hangar.ts';
import type { Hangar } from './hangar.ts';
import { previewRocket } from './preview.ts';
import { SAMPLES } from './samples.ts';

/** What the rocket workshop knows about the rocket on the stand. */
export interface RocketLook {
  readonly numbers: RocketNumbers;
  /** The calculated flight, or null for a rocket whose parts cannot work together. */
  readonly flight: RocketFlight | null;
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
}
export type RocketPart = 'nose' | 'tank' | 'engine' | 'fins';

/** These are about the agency, and no change of the rocket is asked for. */
const AROUND = new Set(['not-researched', 'hall-too-small', 'no-pad', 'pad-too-small']);

type Finding = Pick<RocketLook, 'flight' | 'problem' | 'possible' | 'blocked'>;

function find(company: Company, plan: RocketPlan, job: string | null): Finding {
  const problems = problemsOf(company, plan, job);
  const own = problems.find(({ problem }) => !AROUND.has(problem));
  const blocked = problems[0] ?? null;
  const { payload, goal, height } = taskOf(company, job);
  if (own) {
    // Whoever cannot even leave the ground has no use for hearing about the engines.
    const heavy =
      own.problem === 'burns-too-long' && measureRocket(plan, payload).lift < LEAST_LIFT;
    const problem = heavy
      ? { problem: 'too-weak', change: 'more-engines-or-less-tank', stage: 0 }
      : own;
    return { flight: null, problem, possible: false, blocked: problem };
  }
  const { flight, advice } = previewRocket(plan, payload, goal);
  const low: RocketProblem | null =
    flight.highest < height ? { problem: 'too-low', change: 'longer-tank', stage: 0 } : null;
  return {
    flight,
    problem: advice ?? low ?? blocked,
    possible: blocked === null,
    blocked,
  };
}

/** Looks at a rocket for a job, or for a test flight. Quick enough for every click. */
export function lookAtRocket(company: Company, plan: RocketPlan, job: string | null): RocketLook {
  const found = find(company, plan, job);
  const fix = found.problem && fixOf(company, plan, job, found.problem);
  return {
    ...found,
    numbers: measureRocket(plan, taskOf(company, job).payload),
    fix,
    look:
      found.problem && fix && !AROUND.has(found.problem.problem) ? changedPart(plan, fix) : null,
  };
}

/** What is different between a rocket and its repaired twin. */
function changedPart(plan: RocketPlan, fix: RocketPlan): RocketPart {
  if (plan.fins !== fix.fins) return 'fins';
  return plan.stages.some(({ tank }, i) => tank !== fix.stages[i]?.tank) ? 'tank' : 'engine';
}

/** Whether the empty rocket is more than the crane of the present hall can lift. */
export const tooHeavyForHall = (company: Company, plan: RocketPlan): boolean =>
  measureRocket(plan, 0).dryMass > meansOf(company).hall;

const withStage = (plan: RocketPlan, at: number, change: Partial<StagePlan>): RocketPlan => ({
  ...plan,
  stages: plan.stages.map((one, i) => (i === at ? { ...one, ...change } : one)),
});

/** The rockets that a change can mean, the smallest change first. */
function changed(plan: RocketPlan, { change, stage = 0 }: RocketProblem): RocketPlan[] {
  const one = plan.stages[stage];
  if (!one) return [];
  const { lengths } = WIDTHS[one.width];
  const counts = Array.from({ length: engineRoom(one.engine, one.width) }, (_, i) => i + 1);
  const more = () =>
    counts.filter((n) => n > one.count).map((count) => withStage(plan, stage, { count }));
  const shorter = () =>
    lengths
      .filter((tank) => tank < one.tank)
      .toReversed()
      .map((tank) => withStage(plan, stage, { tank }));
  const fewer = () =>
    counts
      .filter((n) => n < one.count)
      .toReversed()
      .map((count) => withStage(plan, stage, { count }));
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
      return lengths
        .filter((tank) => tank > one.tank)
        .map((tank) => withStage(plan, stage, { tank }));
    case 'shorter-tank':
    case 'shorter-rocket':
      return shorter();
    case 'upgrade-hall':
      // A larger hall is for another day. Until then a lighter rocket helps, if it still flies.
      return [
        ...fewer(),
        ...shorter(),
        ...shorter().flatMap((small) =>
          counts
            .filter((n) => n < one.count)
            .toReversed()
            .map((count) => withStage(small, stage, { count })),
        ),
      ];
    default:
      return [];
  }
}

/** The smallest change after which all is well, or at least after which this problem is gone. */
function fixOf(
  company: Company,
  plan: RocketPlan,
  job: string | null,
  problem: RocketProblem,
): RocketPlan | null {
  let better: RocketPlan | null = null;
  for (const one of changed(plan, problem)) {
    const now = find(company, one, job).problem;
    if (now === null) return one;
    if (now.problem !== problem.problem) better ??= one;
  }
  // A rocket that is only too heavy for the hall is not made worse for that.
  return AROUND.has(problem.problem) ? null : better;
}

/** The parts that the agency can use now, and how many it cannot use yet. */
export function rocketParts(company: Company, width: Width) {
  const known = ({ needs }: { needs: string | null }) => needs === null || knows(company, needs);
  const ground = Object.keys(ENGINES).filter((key) => ENGINES[key]?.made === 'ground');
  const engines = ground.filter((key) => {
    const info = ENGINES[key];
    return info !== undefined && known(info) && engineRoom(key, width) > 0;
  });
  const noses = Object.keys(NOSES).filter((key) => {
    const info = NOSES[key];
    return info !== undefined && known(info) && info.fits.includes(width);
  });
  return {
    engines,
    noses,
    lengths: WIDTHS[width].lengths,
    more: {
      engines: ground.length - engines.length,
      noses: Object.keys(NOSES).length - noses.length,
    },
  };
}

/** Another engine under the first stage. As many as before, or as many as fit. */
export const withEngine = (plan: RocketPlan, engine: string): RocketPlan => {
  const one = plan.stages[0];
  if (!one) return plan;
  return withStage(plan, 0, {
    engine,
    count: Math.min(one.count, Math.max(1, engineRoom(engine, one.width))),
  });
};
export const withCount = (plan: RocketPlan, count: number): RocketPlan =>
  withStage(plan, 0, { count });
export const withTank = (plan: RocketPlan, tank: number): RocketPlan =>
  withStage(plan, 0, { tank });

/** An older save may know a part that the rules do not know any more. */
const readable = ({ stages, nose, booster }: RocketPlan): boolean =>
  stages.length > 0 &&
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
      job: draft.job !== null && offers.includes(draft.job) ? draft.job : null,
    };
  const job = offers.find((key) => !jobs[key]) ?? null;
  return { name: freshRocketName(names, used), plan, job };
}

export function freshRocketName(names: readonly string[], used: ReadonlySet<string>): string {
  for (let round = 1; ; round++)
    for (const name of names) {
      const full = round === 1 ? name : `${name} ${String(round)}`;
      if (!used.has(full)) return full;
    }
}
