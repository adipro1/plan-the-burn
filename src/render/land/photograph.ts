import { ACESFilmicToneMapping, PerspectiveCamera, WebGLRenderer } from 'three';
import { PAD, PLOTS } from '../../data/land.ts';
import { LaunchView } from './LaunchView.ts';
import { Screen } from './Screen.ts';
import type { PlotView } from './Site.ts';
import { NOTHING } from './Life.ts';
import { World } from './World.ts';
import { exposureAt, sunAt } from './light.ts';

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

  /** The launch pad with its rocket. */
  async pad(size: readonly [number, number]): Promise<string> {
    const launch = new LaunchView(this.world);
    await launch.load(this.gl);
    const [x, z] = PAD.at;
    launch.rest(this.camera);
    const shoot = (time: number) =>
      this.take([x - 118, PAD.level + 26, z + 172], [x + 4, PAD.level + 25, z], {
        size,
        fov: 23,
        hour: 8.6,
        time,
      });
    shoot(900);
    return shoot(905);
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
