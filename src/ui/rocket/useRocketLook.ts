import { useEffect, useMemo, useRef, useState } from 'react';
import { designChance, taskOf } from '../../game/company/rocket/agency.ts';
import type { RocketTask } from '../../game/company/rocket/agency.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { glanceAtRocket, repairRocket } from '../../game/company/rocket/workshop.ts';
import type { RocketLook } from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { rocketText as text } from '../../text/rocket.ts';
import { GOOD_CHANCE, POOR_CHANCE } from '../workshop/pieces.tsx';

/** ms of work before the page may draw and listen again. */
const SLICE = 6;
/** ms after the last click. Whoever clicks fast does not wait for answers in between. */
const QUIET = 160;

/** Runs a long calculation in small pieces. Gives back how to stop it. */
export function runSlowly<T>(
  steps: Generator<undefined, T>,
  done: (value: T) => void,
  wait = 0,
): () => void {
  let timer = setTimeout(go, wait);
  function go() {
    const start = performance.now();
    while (performance.now() - start < SLICE) {
      const step = steps.next();
      if (step.done) {
        done(step.value);
        return;
      }
    }
    timer = setTimeout(go, 0);
  }
  return () => clearTimeout(timer);
}

type Repair = Pick<RocketLook, 'fix' | 'look' | 'at'> & {
  /** It has looked everywhere. Until then nobody says that there is no way. */
  readonly sure: boolean;
};
const NONE: Repair = { fix: null, look: null, at: 0, sure: false };

/** What is wrong at once, and what helps a moment later. */
export function useRocketLook(
  company: Company,
  plan: RocketPlan,
  job: string | null,
): { readonly look: RocketLook; readonly sure: boolean; readonly task: RocketTask } {
  const task = useMemo(() => taskOf(company, job), [company, job]);
  const near = useRef<number | undefined>(undefined);
  const glance = useMemo(
    () => glanceAtRocket(company, plan, task, near.current),
    [company, plan, task],
  );
  useEffect(() => {
    if (glance.flight?.delivered) near.current = glance.lean;
  }, [glance]);
  const [found, setFound] = useState<{
    readonly of: typeof glance;
    readonly repair: Repair;
  } | null>(null);
  useEffect(
    () =>
      runSlowly(
        repairRocket(company, plan, task, glance),
        (repair) => setFound({ of: glance, repair: { ...repair, sure: true } }),
        QUIET,
      ),
    [company, plan, task, glance],
  );
  const { sure, ...repair } = found?.of === glance ? found.repair : NONE;
  return { look: { ...glance, ...repair }, sure, task };
}

const whole = (value: number) => String(Math.round(value * 100));

/** The estimate flies every kind of failure once, so it comes a moment after the click. */
export function useChance(
  company: Company,
  plan: RocketPlan,
  job: string | null,
  { flight }: RocketLook,
) {
  const [range, setRange] = useState<readonly [number, number] | null>(null);
  const flies = flight?.delivered ?? false;
  useEffect(() => {
    const timer = setTimeout(
      () => setRange(flies ? designChance(company, plan, job) : [0, 0]),
      flies ? QUIET : 0,
    );
    return () => clearTimeout(timer);
  }, [company, plan, job, flies]);
  if (!range) return null;
  const [low, high] = range;
  const middle = (low + high) / 2;
  const { gauges } = text;
  return {
    text:
      high === 0
        ? gauges.none
        : low > 0.99
          ? gauges.certain
          : gauges.between(whole(low), `${whole(high)} %`),
    state: middle < POOR_CHANCE ? 'bad' : middle < GOOD_CHANCE ? 'open' : 'good',
  };
}
