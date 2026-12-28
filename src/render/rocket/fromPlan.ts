import { BOOSTERS, ENGINES, NOSES, WIDTHS } from '../../data/company/rockets.ts';
import { type RocketPlan, kitOf } from '../../game/company/rocket/design.ts';
import type { RocketDesign } from './design.ts';
import type { Livery } from './looks.ts';

/** The rocket of the rules as the model builder wants it. The rules decide all sizes. */
export function designOf(plan: RocketPlan, livery: Livery): RocketDesign {
  const nose = NOSES[plan.nose];
  const strap = plan.booster && BOOSTERS[plan.booster.kind];
  return {
    stages: plan.stages.map(({ engine, count, width, tank }) => ({
      diameter: WIDTHS[width].across,
      length: tank,
      engine: ENGINES[engine]?.model ?? 'small',
      count,
      ...(ENGINES[engine] && { nozzle: ENGINES[engine].nozzle, hangs: ENGINES[engine].length }),
    })),
    boosters: plan.booster
      ? {
          count: plan.booster.count,
          ...(strap && { length: strap.length, across: strap.across }),
        }
      : null,
    nose: nose?.opens
      ? { kind: 'fairing', diameter: nose.across, length: nose.length }
      : { kind: 'cone' },
    fins: plan.fins ? 'fixed' : 'none',
    livery,
    ...(plan.back && { legs: kitOf(plan).foot }),
  };
}
