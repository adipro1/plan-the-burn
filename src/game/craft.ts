import {
  CATALOGUE,
  type Design,
  ENGINES,
  FRAMES,
  GUIDANCE,
  POWER,
  SLOTS,
  type Slot,
  TANKS,
} from '../data/parts.ts';
import type { Mission } from '../data/missions.ts';
import type { ResearchId } from '../data/research.ts';
import { type Craft, burnDuration, rocketDeltaV } from '../sim/burn.ts';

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

export function costOf(design: Design): number {
  return SLOTS.reduce((sum, slot) => sum + partOf(design, slot).cost, 0);
}

function partOf(design: Design, slot: Slot) {
  return (CATALOGUE[slot] as Record<string, { cost: number; needs?: ResearchId }>)[
    design[slot]
  ] as { cost: number; needs?: ResearchId };
}

/** The first research that a design still needs, or null when every part is open. */
export function missingResearch(
  design: Design,
  research: readonly ResearchId[],
): ResearchId | null {
  for (const slot of SLOTS) {
    const { needs } = partOf(design, slot);
    if (needs && !research.includes(needs)) return needs;
  }
  return null;
}

/** What a craft can do on a mission, as the workshop shows it. */
export interface Performance {
  /** Everything together with full tanks, kg. */
  readonly loadedMass: number;
  readonly maxLoadedMass: number;
  /** m/s */
  readonly deltaV: number;
  readonly need: number;
  readonly cost: number;
  readonly cap: number;
  /** How long the engine burns for the typical need, s. */
  readonly burnTime: number;
  /** s */
  readonly endurance: number;
  /** Everything that keeps this craft on the ground. */
  readonly problems: readonly ('too-heavy' | 'too-expensive' | 'too-weak')[];
}

export function performance(mission: Mission, design: Design, cap: number): Performance {
  const craft = assemble(design, mission.payload);
  const loadedMass = craft.dryMass + craft.propellant;
  const { maxLoadedMass } = FRAMES[design.frame];
  const deltaV = rocketDeltaV(craft.isp, loadedMass, craft.dryMass);
  const cost = costOf(design);
  const problems: Performance['problems'][number][] = [];
  if (loadedMass > maxLoadedMass) problems.push('too-heavy');
  if (cost > cap) problems.push('too-expensive');
  if (deltaV < mission.need) problems.push('too-weak');
  return {
    loadedMass,
    maxLoadedMass,
    deltaV,
    need: mission.need,
    cost,
    cap,
    burnTime: burnDuration(craft, craft.propellant, mission.need),
    endurance: POWER[design.power].endurance,
    problems,
  };
}

/** Too little Δv may still be tried. A frame that breaks or a bill nobody pays cannot. */
export function canFly({ problems }: Performance): boolean {
  return !problems.includes('too-heavy') && !problems.includes('too-expensive');
}

/** Every craft that can be built with some research. */
export function* designs(research: readonly ResearchId[]): Generator<Design> {
  const open = <S extends Slot>(slot: S) =>
    Object.entries(CATALOGUE[slot] as Record<string, { needs?: ResearchId }>)
      .filter(([, { needs }]) => !needs || research.includes(needs))
      .map(([id]) => id as Design[S]);
  for (const frame of open('frame'))
    for (const engine of open('engine'))
      for (const tank of open('tank'))
        for (const guidance of open('guidance'))
          for (const power of open('power')) yield { frame, engine, tank, guidance, power };
}

/**
 * One change that makes a craft fit, for the advice in the workshop: the cheapest single swap
 * after which nothing is wrong any more. It looks at open parts first, then at research.
 */
export function betterDesign(
  mission: Mission,
  design: Design,
  cap: number,
  research: readonly ResearchId[],
): { slot: Slot; part: string } | null {
  let best: { slot: Slot; part: string; cost: number } | null = null;
  for (const slot of SLOTS) {
    for (const [part, { needs }] of Object.entries(
      CATALOGUE[slot] as Record<string, { needs?: ResearchId }>,
    )) {
      if (part === design[slot] || (needs && !research.includes(needs))) continue;
      const changed = performance(mission, { ...design, [slot]: part }, cap);
      if (changed.problems.length === 0 && (!best || changed.cost < best.cost))
        best = { slot, part, cost: changed.cost };
    }
  }
  return best && { slot: best.slot, part: best.part };
}
