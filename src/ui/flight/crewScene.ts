import type { CapsuleDesign } from '../../game/company/rocket/capsule.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { CrewScene } from '../../render/land/own/crew/CrewScene.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { useAgency } from '../../state/agencyStore.ts';
import { firstName } from '../../text/astronauts.ts';
import { crewText } from '../../text/crewFlight.ts';
import { homeText } from '../../text/home.ts';

/**
 * The film of a flight with people is made while something else is shown, and used for the whole
 * flight: the morning, the days in orbit and the way home. Another crew or capsule needs another one.
 */
let made: { readonly key: string; readonly scene: Promise<CrewScene> } | null = null;

export function crewScene(
  stage: LandStage,
  design: CapsuleDesign,
  crew: readonly string[],
): Promise<CrewScene> {
  const livery = liveryOf(useAgency.getState().company ?? { name: '' });
  const key = JSON.stringify([design, crew, livery]);
  if (made?.key === key) return made.scene;
  forgetCrew();
  const [first] = crew;
  const words =
    first === undefined
      ? { name: homeText.name, note: homeText.note }
      : { name: firstName(first), note: crewText.note };
  const scene = Promise.all([
    import('../../render/land/own/crew/CrewScene.ts'),
    stage.pad(),
    document.fonts.load("800 76px 'Archivo'"),
  ]).then(([{ CrewScene }, pad]) => {
    if (!pad) throw new Error('There is no launch pad.');
    return stage.furnish((gl, screen) =>
      CrewScene.make(gl, screen, stage.world, stage.launch, pad, { design, crew, livery, words }),
    );
  });
  made = { key, scene };
  scene.catch(() => {
    if (made?.scene === scene) made = null;
  });
  return scene;
}

/** One that is not shown any more makes room for the next. */
export function forgetCrew(): void {
  const { scene } = made ?? {};
  made = null;
  scene?.then((one) => !one.on && one.dispose()).catch(() => undefined);
}
