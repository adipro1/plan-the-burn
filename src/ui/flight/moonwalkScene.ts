import type { CapsuleDesign } from '../../game/company/rocket/capsule.ts';
import type { MoonSite } from '../../game/company/rocket/moon.ts';
import type { LandStage } from '../../render/land/LandStage.ts';
import type { MoonScene } from '../../render/moon/MoonScene.ts';
import { liveryOf } from '../../render/rocket/livery.ts';
import { useAgency } from '../../state/agencyStore.ts';

/** The Moon with everything that three people need there. It is made while the rocket climbs. */
let made: { readonly key: string; readonly scene: Promise<MoonScene> } | null = null;

export function moonwalkScene(
  stage: LandStage,
  {
    design,
    robot,
    crew,
  }: {
    readonly design: CapsuleDesign;
    readonly robot: MoonSite | null;
    readonly crew: readonly { readonly person: string }[];
  },
): Promise<MoonScene> {
  const livery = liveryOf(useAgency.getState().company ?? { name: '' });
  const people = crew.map(({ person }) => person);
  const key = JSON.stringify([design, robot, people, livery]);
  if (made?.key === key) return made.scene;
  const scene = Promise.all([
    import('../../render/moon/MoonScene.ts'),
    import('../../render/moon/walk/Finale.ts'),
  ]).then(([{ MoonScene }, { Finale }]) =>
    stage.furnish(async (gl) => {
      const moon = await MoonScene.make(gl, stage.space.noise, livery, 'crew');
      moon.invite(new Finale(design, robot, people));
      return moon;
    }),
  );
  made = { key, scene };
  scene.catch(() => {
    if (made?.scene === scene) made = null;
  });
  return scene;
}
/** The stage has it now, and throws it away when it is over. */
export const letGoOfMoonwalk = (): void => {
  made = null;
};
