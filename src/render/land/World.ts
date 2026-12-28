import { readGround } from './grid.ts';
import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PCFShadowMap,
  Scene,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { Barrier } from './Barrier.ts';
import { loadLandBuildings } from './Buildings.ts';
import { LAND, PLOTS } from '../../data/land.ts';
import { createGround, groundHeights } from './Ground.ts';
import type { Life } from '../../game/company/life.ts';
import { LifeView, type Workplace, cutCars } from './Life.ts';
import { Bay } from './Bay.ts';
import { seasonOf } from './season.ts';
import { Movers } from './Movers.ts';
import { type Meadow, createPlants } from './Plants.ts';
import { detail } from './far.ts';
import { HallCraft, type HallShown, clearStand } from './HallCraft.ts';
import { Placing } from './Placing.ts';
import { Ahead } from './Ahead.ts';
import { prepareLevel, prepareWorks } from './PlainBuildings.ts';
import { type PlotView, type SaleView, Site } from './Site.ts';
import { Sale } from './Sale.ts';
import { worksPlace } from './Works.ts';
import { upload } from './Upload.ts';
import { Sky } from './Sky.ts';
import { daylight, lightFrom, sunAt } from './light.ts';
import { loadData, loadModel, loadPicture } from './load.ts';
import { addGlow, outdoor } from './outdoor.ts';

/** Things on this layer throw shadows that are drawn again for every picture of the lift-off. */
export const MOVING_LAYER = 1;
/** Half the width of the square with the coarse shadows, m, and the pixels across. */
const WIDE = 150;
const WIDE_PIXELS = 2048;
const FINE_PIXELS = 3072;
/** New shadows and reflections at most this often while the time of day is changing, s. */
const SHADOW_REST = 0.12;
const MIRROR_REST = 0.4;

/** The island in daylight: ground, sea, plants, buildings, people. Lengths are metres. */
export class World {
  readonly scene = new Scene();
  /** Everything on the ground, which is left out once the rocket has climbed away from it. */
  readonly land = new Group();
  readonly sky = new Sky();
  /** The Sun, with the fine shadows around the place that the camera looks at. */
  readonly #sun = new DirectionalLight(0xffffff, 1);
  /** Gives no light. It only holds the coarse shadows of the whole land. */
  readonly #wide = new DirectionalLight(0x000000, 1);
  readonly #ambient = new HemisphereLight(0xffffff, 0x000000, 1);
  readonly #skyColor = new Color();
  #movers: Movers | null = null;
  #site: Site | null = null;
  /** Everything that success brings to the land, and the people who come to see a launch. */
  life: LifeView | null = null;
  #living: Life | null = null;
  #plots: readonly PlotView[] = [];
  /** 1 while the camera stands behind the guests and looks against the light. */
  against = 0;
  #last = 0;
  #meadow: Meadow | null = null;
  #plants: readonly InstancedMesh[] = [];
  /** The height of the ground, m, once it is loaded. */
  heightAt: (x: number, z: number) => number = () => LAND.level;
  #lit = '';
  /** The height of the Sun for which the reflections were made. */
  #mirrored = Number.NaN;
  #hour = 8;
  readonly landMiddle = new Vector3(0, 24, 0);
  readonly #middle = new Vector3(0, 24, 0);
  #reach = 100;
  #moving = false;
  /** The fine or the coarse shadows have to be drawn again. */
  #fineOld = true;
  #wideOld = true;
  #fineLast = false;
  #shadowsAt = -1;
  #mirrorAt = -1;

  async load(gl: WebGLRenderer): Promise<void> {
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    gl.shadowMap.autoUpdate = false;
    const [near, island, grid, list, leaves, leafColors, noise, buildings, movers] =
      await Promise.all([
        loadPicture('ground', { color: true }),
        loadPicture('island', { color: true }),
        loadData('ground.bin').then(readGround),
        loadData('trees.bin'),
        loadPicture('trees'),
        loadPicture('trees-color'),
        loadPicture('detail', { repeat: true }),
        loadLandBuildings(),
        loadModel('movers'),
      ]);
    outdoor.detail.value = noise;
    clearStand(buildings.hall);
    await this.hallCraft.load();
    const { land, sea, lights, ready } = createGround({ near, island, grid });
    await ready;
    lights.sunColor.value = this.#sun.color;
    lights.skyColor.value = this.#skyColor;
    const { shapes, paint } = cutCars(buildings.yard);
    this.#movers = new Movers(
      movers,
      paint ? { shape: shapes[1], paint } : null,
      new Barrier(buildings.yard),
    );
    for (const vehicle of this.#movers.vehicles) detail.add(vehicle);
    const { plants, meadow } = createPlants(list, leaves, leafColors);
    this.#meadow = meadow;
    this.#plants = plants;
    this.#site = new Site(buildings, land);
    this.#site.home('hall').add(this.hallCraft.group);
    this.#site.group.traverse((part) => {
      if (part instanceof Mesh) detail.add(part);
    });
    const height = groundHeights(grid);
    this.heightAt = height;
    this.sale = new Sale(height, this.#ahead);
    this.life = new LifeView({
      height,
      cars: shapes,
      carPaint: paint ?? new MeshBasicMaterial(),
      light: { sun: this.#sun.color, sky: this.#skyColor },
    });
    this.land.add(
      land,
      sea,
      ...plants,
      meadow.group,
      this.#site.group,
      this.#movers.group,
      this.life.group,
      this.sale.group,
      this.bay.group,
    );
    // What hides the most is drawn first. The ground, the sea and the sky then only fill the
    // pixels that are left, so nothing is worked out twice.
    meadow.group.traverse((patch) => (patch.renderOrder = 1.5));
    for (const piece of land.children) piece.renderOrder = 1.8;
    sea.renderOrder = 1.9;
    this.sky.dome.renderOrder = 1.95;
    const site = this.#site;
    this.placing = new Placing(
      (plot) => site.height(plot),
      (kind) => site.home(kind),
    );
    this.land.add(this.placing.group, upload.carrier);
    this.land.traverse(shineOfLamps);
    for (const [light, pixels] of [
      [this.#sun, FINE_PIXELS],
      [this.#wide, WIDE_PIXELS],
    ] as const) {
      light.castShadow = true;
      light.shadow.mapSize.set(pixels, pixels);
      light.shadow.autoUpdate = false;
    }
    this.scene.add(this.sky.dome, this.land, this.#ambient);
    // The order matters: the shaders ask the first light for the fine shadows.
    this.scene.add(this.#sun, this.#sun.target, this.#wide, this.#wide.target);
  }

  /** Draws only a share of the grass, for slower graphics chips. */
  setGrass(share: number): void {
    this.#meadow?.share(share);
  }

  #inside: ((x: number, z: number, wide: number) => boolean) | null = null;
  /** Plants that had to go, with where they stood. */
  #cut: { mesh: InstancedMesh; index: number; at: Matrix4 }[] = [];
  /**
   * Takes away every plant for which `inside` says so. `wide` is how far its leaves reach, m. Null
   * brings all of them back.
   */
  makeRoom(inside: ((x: number, z: number, wide: number) => boolean) | null): void {
    if (inside === this.#inside) return;
    this.#inside = inside;
    for (const { mesh, index, at } of this.#cut) {
      mesh.setMatrixAt(index, at);
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.#cut = [];
    this.#fineOld = this.#wideOld = true;
    if (!inside) return;
    const look = (mesh: InstancedMesh, wide: number) => {
      const list = mesh.instanceMatrix;
      for (let index = 0; index < list.count; index++) {
        const [x, z] = [list.array[index * 16 + 12] ?? 0, list.array[index * 16 + 14] ?? 0];
        if (!inside(x, z, wide)) continue;
        const at = new Matrix4();
        mesh.getMatrixAt(index, at);
        this.#cut.push({ mesh, index, at });
        mesh.setMatrixAt(index, NOWHERE);
        list.needsUpdate = true;
      }
    };
    for (const mesh of this.#plants) look(mesh, 2.4);
    this.#meadow?.group.traverse((patch) => {
      if (patch instanceof InstancedMesh) look(patch, 0.2);
    });
  }

  /** The hour of the day sets all light. */
  setHour(hour: number): void {
    this.#hour = hour;
  }

  /** `veil` is how many thin high clouds there are, and `haze` how thick the air is. */
  setWeather(veil: number, haze: number): void {
    const own = this.sky.dome.material.uniforms['veil'];
    if (own) own.value = veil;
    this.#hazy = haze;
  }
  #hazy = 1;

  get sunColor(): Color {
    return this.#sun.color;
  }
  get skyColor(): Color {
    return this.#skyColor;
  }

  /**
   * The fine shadows cover a square around this place. `moving` draws only the things on the
   * moving layer, which is cheap enough for every picture.
   */
  setShadowPlace(middle: Vector3, reach: number, moving = false): void {
    if (this.#middle.equals(middle) && this.#reach === reach && this.#moving === moving) return;
    this.#middle.copy(middle);
    this.#reach = reach;
    this.#moving = moving;
    this.#fineOld = true;
  }

  /** Another game comes: what it shows is not news. */
  forget(): void {
    if (this.sale?.end()) this.#saleChanged();
    this.#another = true;
    this.#site?.forget();
    this.life?.settleDust();
  }

  #another = true;

  /** Puts the player's buildings on their plots. */
  showPlots(plots: readonly PlotView[]): void {
    const site = this.#site;
    // Whoever wants to build at once does not have to wait for the sheep.
    const { leaving } = this;
    if (leaving && plots.some(({ plot, kind }) => plot === leaving && kind) && this.sale?.end())
      this.#saleChanged();
    if (!site?.show(plots)) return;
    this.#plots = plots;
    for (const { kind, level, stage, larger } of plots)
      if (kind && (larger || stage > 0)) this.#ahead.add(prepareLevel(kind, level + 1));
      else if (kind && level > 0 && level < MOST_LEVELS) this.#ahead.add(prepareWorks(kind, level));
    this.life?.setChimneys(site.chimneys);
    if (this.#living) this.showLife(this.#living);
    const grown = site.finished;
    if (grown?.kind && grown.level > 1) {
      const [x, z] = PLOTS[grown.plot] ?? [0, 0];
      const [wx, wz, w, d] = worksPlace(grown.kind, 1).at;
      this.life?.land([x + wx, site.height(grown.plot), z + wz], [w / 2, d / 2]);
    } else if (grown) {
      const [x, z] = PLOTS[grown.plot] ?? [0, 0];
      this.life?.land([x, site.height(grown.plot), z], [16, 10]);
    }
    // New materials need the glow of the lamps too.
    this.#fineOld = this.#wideOld = true;
    this.#movers?.show(site.atHome('hall'), site.atHome('office'));
  }

  /** Shows how the agency is doing: what has come to the land, and who works where. */
  showLife(life: Life): void {
    // Parts have been ordered, so somebody brings them. In a game that was just opened nobody does.
    if (life.work.parts && this.#living?.work.parts === false && !this.#another)
      this.#movers?.deliver();
    this.#living = life;
    this.life?.show(
      life,
      this.#plots.flatMap(({ kind, plot, level, larger }): Workplace[] =>
        !kind
          ? []
          : level > 0
            ? [{ kind, plot, ...(larger && { works: worksPlace(kind, level).yard }) }]
            : [{ kind: 'site', plot, works: SITE_YARD }],
      ),
    );
  }

  /** The land of the next neighbour, with its fence and its sign. */
  sale: Sale | null = null;
  showSale(view: SaleView | null, now = false): void {
    if (this.sale?.show(view, now)) this.#saleChanged();
  }
  #saleChanged(): void {
    this.life?.setNeighbour(this.sale?.owner ?? null);
    this.#fineOld = this.#wideOld = true;
  }

  /** The plot that a neighbour is leaving, as long as that takes. */
  leaving: number | null = null;
  /** The neighbour at the gate has sold, and leaves with everything. */
  sell(plot: number): void {
    const owner = this.sale?.owner;
    if (!owner || !this.sale?.sell()) return;
    this.leaving = plot;
    this.life?.setNeighbour({ ...owner, act: 'walk' });
  }

  /** Models that will be needed soon, made in quiet moments. */
  readonly #ahead = new Ahead();
  /** Whatever any game can need soon: a first building of every kind, and the first neighbours. */
  prepareFirst(time: number): void {
    for (const kind of KINDS) this.#ahead.add(prepareLevel(kind, 1));
    this.sale?.prepareFirst();
    this.#ahead.run(time);
    upload.all();
    if (this.life) this.life.ahead = this.#ahead;
  }
  /** Goes on with them for about so long, ms. */
  prepare(quiet: number): void {
    // Not while everybody watches the sheep.
    if (this.leaving === null) this.#ahead.run(quiet);
  }

  #leave(time: number): void {
    const { sale } = this;
    if (!sale) return;
    if (sale.update(time)) this.#saleChanged();
    const { leaving: plot } = this;
    if (plot === null) return;
    const farewell = sale.leaving;
    if (!farewell) {
      this.leaving = null;
      this.#site?.claim(plot, 1, 1);
      return;
    }
    this.#site?.claim(plot, farewell.mown, farewell.flag);
    const { x, y, z, turn, size } = farewell.walker;
    const at = sale.group.position;
    this.life?.walkNeighbour(at.x + x, at.y + y, at.z + z, turn, size);
    if (farewell.dust) this.life?.land([at.x, at.y, at.z], [27, 18.5]);
    if (farewell.shadows) this.#fineOld = true;
  }

  readonly bay = new Bay();

  /** The meadows by the day of the game, which begins on the first of March. */
  setSeason(day: number): void {
    seasonOf(day, outdoor.season.value);
  }

  /** The satellite in the hall. */
  readonly hallCraft = new HallCraft();
  showCraft(craft: HallShown | null): void {
    this.hallCraft.show(craft);
    this.land.traverse(shineOfLamps);
  }

  /** The choice of a place for a new building. */
  placing: Placing | null = null;

  /** Height of a plot above the sea, m. */
  plotHeight(plot: number): number {
    return this.#site?.height(plot) ?? this.landMiddle.y;
  }

  /** Whether the people around the hall are drawn. From the pad they are a few dots behind trees. */
  showCrowds(on: boolean): void {
    this.life?.crowds(on);
  }

  /** Without the cars and the blades of grass, for a picture that is close to a few people. */
  bare(on: boolean): void {
    if (this.#movers) this.#movers.group.visible = !on;
    if (this.#meadow) this.#meadow.group.visible = !on;
  }

  openRoads(open: boolean): void {
    if (this.#movers) this.#movers.roadsOpen = open;
  }

  /** The next picture draws all shadows, however short ago that was. */
  shadowsNow(): void {
    this.#fineOld = this.#wideOld = true;
    this.#shadowsAt = -1;
  }

  /** Something that throws a shadow has moved. */
  redrawShadows(): void {
    this.#fineOld = true;
  }

  /** `eye` is where the camera stands, and `dot` how wide a dot of the screen is 1 m away from it. */
  update(gl: WebGLRenderer, time: number, eye: Vector3, dot = 0.0005): void {
    outdoor.time.value = time;
    const seconds = Math.min(0.1, Math.max(0, time - this.#last));
    this.#last = time;
    if (this.land.visible) {
      this.#another = false;
      this.#movers?.update(time, eye, seconds, this.#living?.work.hall ?? false);
      this.bay.update(time);
      if (this.#living) this.#site?.update(time, seconds, this.#living.work);
      upload.update();
      this.#leave(time);
      this.life?.update(time, seconds, this.against);
      if (this.#site?.settled) {
        this.#site.settled = false;
        this.#fineOld = this.#wideOld = true;
      }
      this.#meadow?.update(eye, this.landMiddle.y);
      detail.update(eye, dot);
      this.hallCraft.update(eye);
      if (this.life?.changed) {
        this.life.changed = false;
        this.#fineOld = this.#wideOld = true;
      }
    }
    const now = `${this.#hour.toFixed(2)} ${String(this.#hazy)}`;
    if (now !== this.#lit) {
      this.#lit = now;
      const { trueSun, sun } = outdoor;
      const height = sunAt(this.#hour, trueSun.value).y;
      BEFORE.copy(sun.value);
      lightFrom(trueSun.value, sun.value);
      outdoor.night.value = Math.min(1, Math.max(0, (-0.03 - height) / 0.17));
      const evening = this.#hour > 12;
      // Few get up before the Sun, but many still work after it has set.
      outdoor.windows.value =
        Math.min(1, Math.max(0, (0.16 - height) / 0.2)) *
        (evening ? 0.72 - 0.4 * Math.min(1, Math.max(0, (this.#hour - 20) / 3)) : 0.2);
      outdoor.shade.value =
        0.5 *
        Math.min(1, Math.max(0, (sun.value.y - 0.02) / 0.1)) *
        (height < -0.05 ? 0.6 * outdoor.night.value : 1);
      // Before sunrise mist lies over the fields.
      outdoor.haze.value =
        0.000055 *
        this.#hazy *
        (1 + (evening ? 0.4 : 3.2) * Math.max(0, 1 - Math.abs(height) / 0.2));
      daylight(height, this.#sun.color, this.#skyColor);
      this.sky.sunColor.copy(this.#sun.color);
      this.#ambient.color.copy(this.#skyColor);
      // Grass and pale stone in the Sun send warm light back up.
      this.#ambient.groundColor
        .copy(this.#skyColor)
        .multiplyScalar(0.14)
        .add(
          BOUNCE.copy(this.#sun.color)
            .multiply(GROUND)
            .multiplyScalar(Math.max(outdoor.sun.value.y, 0)),
        );
      outdoor.lampsOutside.value = Math.min(1, Math.max(0, (0.1 - height) / 0.12));
      outdoor.lampsInside.value = 0.55 + 0.5 * outdoor.night.value;
      // The Moon stands still, so its shadows do too.
      if (!BEFORE.equals(sun.value)) this.#fineOld = this.#wideOld = true;
    }
    this.sky.update(gl, eye.y);
    const mirrorOld = !(Math.abs(this.#mirrored - this.#hour) < 0.12);
    // Shadows and reflections take long, so while the Sun moves they take turns and rest between.
    if ((this.#fineOld || this.#wideOld) && this.#rested(time, this.#shadowsAt, SHADOW_REST)) {
      // One of the two at a time, so that no picture has to wait for both.
      const first = this.#shadowsAt < 0;
      const fine = this.#fineOld && (first || !this.#wideOld || !this.#fineLast);
      if (fine) this.#aim(this.#sun, this.#middle, this.#reach, FINE_PIXELS);
      else this.#shadowsAt = time;
      if (!fine || first) this.#aim(this.#wide, this.landMiddle, WIDE, WIDE_PIXELS);
      if (first) this.#shadowsAt = time;
      this.#fineLast = fine;
      if (fine || first) this.#fineOld = false;
      if (!fine || first) this.#wideOld = false;
      gl.shadowMap.needsUpdate = true;
      if (Number.isFinite(this.#mirrored)) return;
    }
    if (mirrorOld && this.#rested(time, this.#mirrorAt, MIRROR_REST)) {
      this.#mirrorAt = time;
      this.#mirrored = this.#hour;
      this.scene.environment = this.sky.mirror(gl);
    }
  }

  #rested(time: number, last: number, rest: number): boolean {
    return last < 0 || time < last || time - last >= rest;
  }

  #aim(light: DirectionalLight, middle: Vector3, r: number, pixels: number): void {
    const { shadow, target } = light;
    target.position.copy(middle);
    light.position.copy(middle).addScaledVector(outdoor.sun.value, r * 2.5);
    target.updateMatrixWorld();
    const { camera } = shadow;
    camera.left = camera.bottom = -r;
    camera.right = camera.top = r;
    camera.near = 1;
    camera.far = r * 5;
    camera.updateProjectionMatrix();
    if (light === this.#sun && this.#moving) camera.layers.set(MOVING_LAYER);
    else camera.layers.set(0);
    // The soft brush reaches two and a half pixels far, so a surface has to stand that far off
    // its own shadow. Less gives stripes, more lets shadows float.
    const pixel = (2 * r) / pixels;
    shadow.normalBias = pixel * 1.9;
    shadow.bias = (-pixel * 1.2) / (r * 5);
    shadow.needsUpdate = true;
  }
}

/** Lamps are brighter than white, so they shine a little into the picture around them. */
function shineOfLamps(part: Object3D): void {
  if (!(part instanceof Mesh)) return;
  const { material } = part;
  if (material instanceof MeshBasicMaterial && material.color.r > 1) addGlow(material);
}

/** How large a building can become. */
const MOST_LEVELS = 3;
const KINDS = ['lab', 'tests', 'hall', 'office', 'warehouse', 'control', 'station'] as const;
/** Where people work in front of a new building, around the middle of its plot, m. */
const SITE_YARD = [1, 10.4] as const;
/** The colour of the land as a whole. */
const GROUND = new Color(0.17, 0.155, 0.115);
const BOUNCE = new Color();
const NOWHERE = new Matrix4().makeScale(0, 0, 0);
const BEFORE = new Vector3();
