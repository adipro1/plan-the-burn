import { Group, PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import { PLOTS } from '../../../data/land.ts';
import { useLand } from '../../../state/landStore.ts';
import '../../../ui/styles.css';
import { LandStage, type Room } from '../LandStage.ts';
import { exposureAt } from '../light.ts';
import { outdoor } from '../outdoor.ts';
import type { Screen } from '../Screen.ts';
import { TrainingCentre } from './TrainingCentre.ts';

/**
 * The training centre on an empty plot of the land. The address says what is seen: `step` (0 is
 * finished, 1 to 3 the building site), `hour`, `turn`, `level`, `far`, `x`, `y`, `z` for the place
 * it looks at, and `rest=1` when nobody trains.
 */
const asked = new URLSearchParams(location.search);
const number = (key: string, otherwise: number) => Number(asked.get(key) ?? otherwise);
const see = {
  far: number('far', 78),
  turn: number('turn', 0.25),
  level: number('level', 0.38),
  look: new Vector3(number('x', 0), number('y', 3), number('z', -3)),
  hour: number('hour', 10),
};

const canvas = document.querySelector('canvas');
if (canvas) {
  const stage = new LandStage(canvas);
  await stage.load();
  await stage.whole();
  const { world } = stage;
  // Without the marks that empty land has while the player chooses.
  stage.showPlots([]);
  if (world.placing) world.placing.group.visible = false;
  const centre = new TrainingCentre();
  const place = new Group();
  const plot = number('plot', 0);
  const [x, z] = PLOTS[plot] ?? [0, 0];
  place.position.set(x, world.plotHeight(plot), z);
  place.add(centre.group);
  world.land.add(place);
  centre.show(number('step', 0));
  centre.spinning = centre.flying = !asked.has('rest');
  centre.move(6);
  const camera = new PerspectiveCamera(34, 1, 1, 700000);
  const middle = new Vector3();
  let clock = 0;
  const room: Room = {
    on: true,
    // The address and the console choose it here.
    setHour: () => undefined,
    turn: (by) => (see.turn += by),
    draw(gl: WebGLRenderer, screen: Screen, seconds, width, height) {
      clock += seconds;
      centre.move(seconds);
      middle.copy(see.look).add(place.position);
      const flat = Math.cos(see.level) * see.far;
      camera.position
        .set(Math.sin(see.turn) * flat, Math.sin(see.level) * see.far, Math.cos(see.turn) * flat)
        .add(middle);
      camera.lookAt(middle);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      world.setHour(see.hour);
      world.setShadowPlace(middle, 42);
      if (centre.changed) {
        centre.changed = false;
        world.shadowsNow();
      }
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
  Object.assign(window, { lab: { stage, centre, see, room, ready: true } });
}
