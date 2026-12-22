import { type Design, ENGINES, FRAMES, GUIDANCE, POWER, TANKS } from '../data/parts.ts';
import type { Craft } from '../sim/burn.ts';

/** Adds up the parts and the payload into what the physics needs. */
export function assemble(design: Design, payload: number): Craft {
  const engine = ENGINES[design.engine];
  const tank = TANKS[design.tank];
  return {
    dryMass:
      payload +
      FRAMES[design.frame].mass +
      engine.mass +
      tank.mass +
      GUIDANCE[design.guidance].mass +
      POWER[design.power].mass,
    propellant: tank.propellant,
    thrust: engine.thrust,
    isp: engine.isp,
  };
}
