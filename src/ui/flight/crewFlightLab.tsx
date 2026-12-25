import { type CapsuleDesign, FIRST_CAPSULE } from '../../game/company/rocket/capsule.ts';
import { CapsuleRoom } from '../../render/land/own/crew/CapsuleRoom.ts';
import { LandStage } from '../../render/land/LandStage.ts';
import { useLand } from '../../state/landStore.ts';
import '../styles.css';

/**
 * The crew capsule and its flights without the game around them. `view=room` shows the design place.
 */
const asked = new URLSearchParams(location.search);
const number = (key: string, otherwise: number) => Number(asked.get(key) ?? otherwise);
const livery = { hull: 'white', accent: 0xffb71b, stripes: 'bands', name: 'Aurora' } as const;
const design: CapsuleDesign = {
  ...FIRST_CAPSULE,
  seats: number('seats', 1) === 3 ? 3 : 1,
  air: number('air', FIRST_CAPSULE.air),
  shield: number('shield', FIRST_CAPSULE.shield),
  windows: number('windows', FIRST_CAPSULE.windows),
  escape: asked.get('escape') !== 'no',
  spare: asked.get('spare') !== 'no',
};

const canvas = document.querySelector('canvas');
if (canvas) {
  const stage = new LandStage(canvas);
  const lab: Record<string, unknown> = { stage, design };
  Object.assign(window, { lab });
  await stage.load();
  useLand.setState({ loaded: true, dark: false });
  const room = await stage.furnish(async (gl, screen) => {
    const made = await CapsuleRoom.load(gl, screen, livery, design);
    stage.lend(made);
    return made;
  });
  stage.goToWorkshop(true, room);
  Object.assign(lab, { room, ready: true });
}
