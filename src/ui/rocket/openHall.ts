import { engineRoom } from '../../game/company/rocket/design.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import {
  drawingOf,
  rocketParts,
  withCount,
  withEngine,
  withTank,
} from '../../game/company/rocket/workshop.ts';
import type { Company } from '../../game/company/state.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import { designOf } from '../../render/rocket/fromPlan.ts';
import { RocketHall } from '../../render/rocket/hall/RocketHall.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { rocketText as text } from '../../text/rocket.ts';

interface OpenHall {
  readonly stage: LandStage;
  readonly hall: RocketHall;
}
let known: { readonly stage: LandStage; readonly hall: Promise<OpenHall> } | null = null;

/** Every part that can be chosen, so that no click has to wait for a new shape. */
function everything(company: Company): RocketPlan[] {
  const { plan } = drawingOf(company, text.names);
  // Larger rockets have so many parts that they are made while the player looks at the cards.
  if (plan.stages.length > 1) return [plan];
  const width = plan.stages[0]?.width ?? 'slim';
  const { engines, noses, lengths } = rocketParts(company, width);
  return [
    plan,
    { ...plan, fins: !plan.fins },
    ...engines.flatMap((engine) =>
      Array.from({ length: engineRoom(engine, width) }, (_, i) =>
        withCount(withEngine(plan, engine), i + 1),
      ),
    ),
    ...lengths.map((tank) => withTank(plan, tank)),
    ...noses.map((nose) => ({ ...plan, nose })),
  ];
}

/**
 * Opens the rocket hall. It is loaded once and then stays. Calling this early, while the player
 * still looks at the land, means that the door opens at once later.
 */
export function openHall(company: Company): Promise<OpenHall> {
  const stage = LandStage.now;
  if (!stage) return Promise.reject(new Error('There is no land yet.'));
  if (known?.stage === stage) return known.hall;
  const livery = liveryOf(company);
  const designs = everything(company).map((plan) => designOf(plan, livery));
  const hall = stage.furnish(async (gl, screen) => {
    const made = await RocketHall.load(gl, screen, designs);
    stage.lend(made);
    return { stage, hall: made };
  });
  known = { stage, hall };
  // A failed try must not stay in the way of the next one.
  hall.catch(() => {
    known = null;
  });
  return hall;
}
