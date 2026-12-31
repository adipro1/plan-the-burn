import { PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import { useLand } from '../../../state/landStore.ts';
import { LandStage, type Room } from '../LandStage.ts';
import { exposureAt } from '../light.ts';
import { outdoor } from '../outdoor.ts';
import type { Screen } from '../Screen.ts';

export interface See {
  far: number;
  turn: number;
  level: number;
  look: Vector3;
  hour: number;
  fov: number;
}

/** Any place of the land from anywhere, on the lab page. */
export async function landLab(canvas: HTMLCanvasElement, see: See) {
  const stage = new LandStage(canvas);
  await stage.load();
  const { world } = stage;
  // Without the marks that empty land has while the player chooses.
  stage.showPlots([]);
  if (world.placing) world.placing.group.visible = false;
  const camera = new PerspectiveCamera(see.fov, 1, 1, 700000);
  let clock = 0;
  const room: Room = {
    on: true,
    setHour: () => undefined,
    turn: (by) => (see.turn += by),
    draw(gl: WebGLRenderer, screen: Screen, seconds, width, height) {
      clock += seconds;
      stage.later?.move(seconds, clock);
      if (stage.later?.changed) {
        stage.later.changed = false;
        world.shadowsNow();
      }
      const flat = Math.cos(see.level) * see.far;
      camera.position
        .set(Math.sin(see.turn) * flat, Math.sin(see.level) * see.far, Math.cos(see.turn) * flat)
        .add(see.look);
      camera.lookAt(see.look);
      camera.fov = see.fov;
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      world.setHour(see.hour);
      world.setShadowPlace(see.look, 42);
      world.update(gl, clock, camera.position);
      gl.toneMappingExposure = exposureAt(outdoor.trueSun.value.y);
      screen.begin(gl, false);
      gl.render(world.scene, camera);
      screen.end(gl);
    },
  };
  useLand.setState({ loaded: true, dark: true });
  void stage.host(() => Promise.resolve(room));
  useLand.setState({ dark: false });
  return { stage, see, room };
}
