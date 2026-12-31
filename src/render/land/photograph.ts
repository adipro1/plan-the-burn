import { ACESFilmicToneMapping, PerspectiveCamera, WebGLRenderer } from 'three';
import { PLOTS } from '../../data/land.ts';
import type { RocketPlan } from '../../game/company/rocket/design.ts';
import { liveryOf } from '../rocket/livery.ts';
import { LaunchView } from './LaunchView.ts';
import { loadOwn } from './own/Own.ts';
import { Screen } from './Screen.ts';
import type { PlotView } from './Site.ts';
import { NOTHING } from './Life.ts';
import { World } from './World.ts';
import { exposureAt, sunAt } from './light.ts';

/** The rockets in the pictures of the pad, one for each level, as most players build them. */
const ROCKETS: Readonly<Record<1 | 2 | 3, RocketPlan>> = {
  1: {
    stages: [{ engine: 'wren', count: 2, width: 'slim', tank: 1.8 }],
    booster: null,
    fins: true,
    nose: 'test-nose',
  },
  2: {
    stages: [
      { engine: 'gannet', count: 2, width: 'wide', tank: 15 },
      { engine: 'petrel', count: 1, width: 'medium', tank: 4 },
    ],
    booster: null,
    fins: false,
    nose: 'large-fairing',
  },
  3: {
    stages: [
      { engine: 'gannet', count: 9, width: 'huge', tank: 24 },
      { engine: 'gannet', count: 1, width: 'wide', tank: 15 },
    ],
    booster: null,
    fins: false,
    nose: 'large-fairing',
  },
};
/** How far the camera stands back for each of them, and how high it looks, m. */
const PAD_VIEWS = { 1: [1, 5.4], 2: [1.7, 16], 3: [2.6, 29] } as const;

type Point = readonly [x: number, y: number, z: number];

/** Takes still pictures of the land. Only `scripts/photograph-buildings.mjs` uses it. */
export class LandPhotos {
  readonly world = new World();
  readonly canvas = document.createElement('canvas');
  readonly gl: WebGLRenderer;
  readonly camera = new PerspectiveCamera(36, 1.6, 2, 700000);
  readonly #screen = new Screen();
  #time = 20;

  constructor() {
    this.gl = new WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      depth: false,
      preserveDrawingBuffer: true,
    });
    this.gl.toneMapping = ACESFilmicToneMapping;
    this.gl.autoClear = false;
  }

  load(): Promise<void> {
    return this.world.load(this.gl);
  }

  /** One picture as a data address. */
  take(
    eye: Point,
    look: Point,
    {
      fov = 36,
      hour = 9,
      time = 20,
      size = [320, 200] as readonly [number, number],
      reach = 60,
      dim = 1,
    },
  ): string {
    const { gl, camera, world } = this;
    this.canvas.width = 0;
    this.#screen.resize(gl, size[0], size[1], 1, 1);
    camera.position.set(...eye);
    camera.lookAt(...look);
    camera.fov = fov;
    camera.aspect = size[0] / size[1];
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const height = sunAt(hour).y;
    gl.toneMappingExposure = exposureAt(height) * dim;
    world.setHour(hour);
    world.setShadowPlace(camera.position.clone().set(...look), reach);
    world.update(gl, time, camera.position);
    this.#screen.begin(gl, false);
    gl.render(world.scene, camera);
    this.#screen.end(gl);
    return this.canvas.toDataURL('image/webp', 0.86);
  }

  /** The agency's own launch pad on the headland, with a rocket on it that needs this level. */
  async pad(size: readonly [number, number], level: 1 | 2 | 3 = 1): Promise<string> {
    const launch = new LaunchView(this.world);
    await launch.load(this.gl, () => Promise.resolve());
    const { pad, needsRoom } = await loadOwn(this.world, launch);
    this.world.showPlots([]);
    this.world.makeRoom(needsRoom);
    pad.show({ level, stage: 0 });
    pad.showRocket({
      plan: ROCKETS[level],
      livery: liveryOf({ name: 'Field' }),
      stage: 'pad',
      share: 1,
    });
    const { x, y, z } = pad.middle;
    const shoot = (time: number) => {
      const [far, up] = PAD_VIEWS[level];
      const eye: Point = [x - 27 * far, y + 13 * far ** 0.8, z + 38 * far];
      this.camera.position.set(...eye);
      pad.update(time, 0.02, this.camera);
      return this.take(eye, [x + 1, y + up, z - 2], {
        size,
        fov: 34,
        hour: 9.6,
        time,
        reach: 60 * far,
      });
    };
    shoot(900);
    const taken = shoot(905);
    pad.show(null);
    pad.showRocket(null);
    this.world.makeRoom(null);
    return taken;
  }

  /** A building alone on one of the first plots. */
  building(view: Omit<PlotView, 'plot'>, size: readonly [number, number]): string {
    const plot = 3;
    const [x, z] = PLOTS[plot] ?? [0, 0];
    // From an empty plot, because a building that grows would raise dust.
    this.world.showPlots([]);
    this.world.showPlots([{ ...view, plot }]);
    this.world.showLife(NOTHING);
    // One picture is thrown away: the shadows only follow a moment later.
    const shoot = (time: number) => {
      const far = [1, 1, 1.24, 1.42][view.level] ?? 1;
      return this.take(
        [x - 27 * far, 24 + 17 * far, z + 43 * far],
        [x + 0.5, 28 + 2.2 * Math.max(0, view.level - 1), z - 2],
        {
          size,
          fov: 38,
          hour: 9.6,
          time,
        },
      );
    };
    const start = (this.#time += 10);
    shoot(start);
    return shoot(start + 5);
  }
}
