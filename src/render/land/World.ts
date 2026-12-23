import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  type InstancedMesh,
  PCFShadowMap,
  Scene,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { loadLandBuildings } from './Buildings.ts';
import { createGround } from './Ground.ts';
import { Movers } from './Movers.ts';
import { createPlants } from './Plants.ts';
import { Sky } from './Sky.ts';
import { daylight, sunAt } from './light.ts';
import { loadData, loadModel, loadPicture } from './load.ts';
import { outdoor } from './outdoor.ts';

/** The island in daylight: ground, sea, plants, buildings, people. Lengths are metres. */
export class World {
  readonly scene = new Scene();
  /** Everything on the ground, which is left out once the rocket has climbed away from it. */
  readonly land = new Group();
  readonly sky = new Sky();
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #ambient = new HemisphereLight(0xffffff, 0x000000, 1);
  readonly #skyColor = new Color();
  #movers: Movers | null = null;
  #grass: InstancedMesh | null = null;
  #tufts = 0;
  #lit = '';
  /** The height of the Sun for which the reflections were made. */
  #mirrored = Number.NaN;
  #hour = 8;
  readonly landMiddle = new Vector3(0, 24, 0);
  readonly #middle = new Vector3(0, 24, 0);
  #reach = 150;
  /** The shadows have to be drawn again. */
  #shadowsOld = true;

  async load(gl: WebGLRenderer): Promise<void> {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    gl.shadowMap.autoUpdate = false;
    const [near, island, grid, list, leaves, detail, buildings, movers] = await Promise.all([
      loadPicture('ground', { color: true }),
      loadPicture('island', { color: true }),
      loadData('ground.bin'),
      loadData('plants.bin'),
      loadPicture('plants', { color: true, flip: true }),
      loadPicture('detail', { repeat: true }),
      loadLandBuildings(),
      loadModel('movers'),
    ]);
    outdoor.detail.value = detail;
    const { land, sea, lights } = createGround({ near, island, grid });
    lights.sunColor.value = this.#sun.color;
    lights.skyColor.value = this.#skyColor;
    this.#movers = new Movers(movers);
    const plants = createPlants(list, leaves);
    this.#grass = plants.at(-1) ?? null;
    this.#tufts = this.#grass?.count ?? 0;
    this.land.add(
      land,
      sea,
      ...plants,
      buildings.hall,
      buildings.office,
      buildings.yard,
      this.#movers.group,
    );
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(3072, 3072);
    this.#sun.shadow.radius = 1.6;
    this.scene.add(this.sky.dome, this.land, this.#sun, this.#sun.target, this.#ambient);
  }

  /** Draws only a share of the grass, for slower graphics chips. */
  setGrass(share: number): void {
    if (this.#grass) this.#grass.count = Math.round(this.#tufts * share);
  }

  /** The hour of the day sets all light. */
  setHour(hour: number): void {
    this.#hour = hour;
  }

  get sunColor(): Color {
    return this.#sun.color;
  }
  get skyColor(): Color {
    return this.#skyColor;
  }

  /** Shadows cover a square around this place. */
  setShadowPlace(middle: Vector3, reach: number): void {
    if (this.#middle.equals(middle) && this.#reach === reach) return;
    this.#middle.copy(middle);
    this.#reach = reach;
    this.#shadowsOld = true;
  }

  openRoads(open: boolean): void {
    if (this.#movers) this.#movers.roadsOpen = open;
  }

  /** Something that throws a shadow has moved. */
  redrawShadows(): void {
    this.#shadowsOld = true;
  }

  /** `eye` is the height of the camera above the sea, m. */
  update(gl: WebGLRenderer, time: number, eye: number): void {
    outdoor.time.value = time;
    if (this.land.visible) this.#movers?.update(time);
    // New shadows and reflections only when the Sun has moved far enough to see it.
    const now = this.#hour.toFixed(2);
    if (now !== this.#lit) {
      this.#lit = now;
      sunAt(this.#hour, outdoor.sun.value);
      const height = outdoor.sun.value.y;
      daylight(height, this.#sun.color, this.#skyColor);
      this.sky.sunColor.copy(this.#sun.color);
      this.#ambient.color.copy(this.#skyColor);
      this.#ambient.groundColor
        .copy(this.#skyColor)
        .multiplyScalar(0.12)
        .add(BOUNCE.copy(this.#sun.color).multiplyScalar(0.1 * Math.max(height, 0)));
      outdoor.lampsOutside.value = Math.min(1, Math.max(0, (0.1 - height) / 0.12));
      outdoor.lampsInside.value = 0.55;
      this.sky.update(gl, eye);
      // Reflections are slow to make and change little from one moment to the next.
      if (!(Math.abs(this.#mirrored - this.#hour) < 0.12)) {
        this.#mirrored = this.#hour;
        this.scene.environment = this.sky.mirror(gl);
      }
      this.#shadowsOld = true;
    }
    this.sky.update(gl, eye);
    if (this.#shadowsOld) {
      this.#shadowsOld = false;
      this.#aimShadows();
      gl.shadowMap.needsUpdate = true;
    }
  }

  #aimShadows(): void {
    const { shadow } = this.#sun;
    const r = this.#reach;
    this.#sun.target.position.copy(this.#middle);
    this.#sun.position.copy(this.#middle).addScaledVector(outdoor.sun.value, r * 2.5);
    this.#sun.target.updateMatrixWorld();
    shadow.camera.left = shadow.camera.bottom = -r;
    shadow.camera.right = shadow.camera.top = r;
    shadow.camera.near = 1;
    shadow.camera.far = r * 5;
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = (r / 3072) * 2.2;
    shadow.bias = -0.0002;
  }
}

const BOUNCE = new Color();
