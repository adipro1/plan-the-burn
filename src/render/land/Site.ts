import {
  BufferAttribute,
  BufferGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  type Object3D,
  PlaneGeometry,
  Raycaster,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { HOME, LAND, PLOTS, PLOT_SIZE } from '../../data/land.ts';
import type { BuildingKind } from '../../game/company/state.ts';
import { cloth } from './Buildings.ts';
import { Kit, kitMaterial } from './Kit.ts';
import { detail } from './far.ts';
import type { Life } from '../../game/company/life.ts';
import {
  buildingSite,
  chimneyOf,
  extension,
  type MovingPart,
  movingPart,
  plainBuilding,
  siteJib,
  worksOf,
} from './PlainBuildings.ts';

/** What stands on a plot now. `stage` counts the pictures of a building site, 0 when it is done. */
export interface PlotView {
  readonly plot: number;
  readonly kind: BuildingKind | null;
  readonly level: number;
  readonly stage: number;
  /** The builders make a finished building larger. */
  readonly larger?: boolean;
  /** How far they are with it: the number of a picture, from 1 to `WORK_STEPS`. */
  readonly step?: number;
}

/** The plot that the next neighbour could sell. `ready` once they would. */
export interface SaleView {
  readonly plot: number;
  readonly ready: boolean;
}

/** So far off that nobody sees it, m. */
const AWAY = 100000;

/** Where the ground shader draws the floors of the hall and the office, m, and whether at all. */
export const floors = {
  hallShift: { value: new Vector2(AWAY, 0) },
  officeShift: { value: new Vector2(AWAY, 0) },
  /** Which of the first four plots are empty: 1 for a field, 0 for a yard, 2 for a neighbour's. */
  freePlots: { value: new Vector4(1, 1, 1, 1) },
};

const shiftTo = (kind: keyof typeof HOME, plot: number): readonly [number, number] => {
  const [x, z] = PLOTS[plot] ?? [0, 0];
  const [homeX, homeZ] = PLOTS[HOME[kind]] ?? [0, 0];
  return [x - homeX, z - homeZ];
};

/** Everything that the player has built, each on its plot. */
export class Site {
  readonly group = new Group();
  /** The finished models with the things that belong around them. */
  readonly #homes: Record<keyof typeof HOME, Group>;
  readonly #plain = new Group();
  readonly #more: Record<keyof typeof HOME, Group>;
  /** Doors and machines, with how far each has come, from 0 to 1. */
  #moving: { part: MovingPart; plot: number; share: number }[] = [];
  #cranes: { jib: Mesh; plot: number }[] = [];
  /** By plot: the new part of a building that has just been finished, and since when, s. */
  #fresh = new Map<number, { part: Object3D; since: number }>();
  /** The plot whose building has grown with the last change, or null. */
  finished: PlotView | null = null;
  #before: readonly PlotView[] = [];
  /** Where steam can come out, and from which building, m. */
  chimneys: { kind: BuildingKind; at: Vector3 }[] = [];
  readonly #heights = new Map<number, number>();
  readonly #ground: Object3D;
  #shown = '';

  constructor(buildings: { hall: Object3D; office: Object3D; yard: Object3D }, ground: Object3D) {
    this.#ground = ground;
    this.#homes = { hall: new Group(), office: new Group() };
    this.#more = { hall: new Group(), office: new Group() };
    for (const kind of ['hall', 'office'] as const) {
      const [x, z] = PLOTS[HOME[kind]] ?? [0, 0];
      this.#homes[kind].add(buildings[kind], cutOut(buildings.yard, x, z));
      this.#more[kind].position.set(x, LAND.level, z);
      this.#homes[kind].add(this.#more[kind]);
      this.group.add(this.#homes[kind]);
    }
    for (const mesh of [this.#stakes, this.#flags]) {
      mesh.count = 0;
      mesh.visible = false;
      // They stand all over the land.
      mesh.frustumCulled = false;
    }
    this.#stakes.castShadow = this.#stakes.receiveShadow = this.#flags.receiveShadow = true;
    this.group.add(buildings.yard, this.#plain, this.#stakes, this.#flags);
  }

  /** Stakes at the corners and a flag at the gate tell which empty land is the player's. */
  readonly #stakes = new InstancedMesh(claimStakes().shape(), kitMaterial(), PLOTS.length);
  readonly #flags = new InstancedMesh(claimFlag(), cloth(), PLOTS.length);
  #marked: readonly number[] = [];

  #mark(plots: readonly number[]): void {
    this.#marked = plots;
    this.#stakes.count = this.#flags.count = plots.length;
    this.#stakes.visible = this.#flags.visible = plots.length > 0;
    for (const plot of plots) this.#raise(plot, 1);
  }

  /** How far the pole and its flag are up, from 0 to 1. */
  #raise(plot: number, share: number): void {
    const i = this.#marked.indexOf(plot);
    if (i < 0) return;
    const [x, z] = PLOTS[plot] ?? [0, 0];
    const y = this.height(plot);
    const pole = Math.min(1, share * 2);
    // It shoots up a little too far and comes back.
    const up = pole + 0.5 * Math.sin(pole * Math.PI) * pole;
    const flag = Math.max(0, share * 2 - 1);
    SIZE.set(1, Math.max(0.001, up), 1);
    this.#stakes.setMatrixAt(i, AT.makeScale(SIZE.x, SIZE.y, SIZE.z).setPosition(x, y, z));
    AT.makeScale(1, 1, 1).setPosition(x, y - (1 - flag) * (FLAG_HIGH - 2.6), z);
    if (flag === 0) AT.makeScale(0.001, 0.001, 0.001).setPosition(x, y - 5, z);
    this.#flags.setMatrixAt(i, AT);
    this.#stakes.instanceMatrix.needsUpdate = this.#flags.instanceMatrix.needsUpdate = true;
  }

  /** A neighbour's meadow becomes a plot of the player: how far it is mown and its flag is up. */
  claim(plot: number, mown: number, flag: number): void {
    if (!this.#marked.includes(plot)) return;
    if (plot < 4) floors.freePlots.value.setComponent(plot, 2 - mown);
    this.#raise(plot, flag);
  }

  /** What comes next belongs to another game: nothing in it has just been finished. */
  forget(): void {
    this.#before = [];
    this.#shown = '';
    this.finished = null;
    for (const { part } of this.#fresh.values()) part.scale.setScalar(1);
    this.#fresh.clear();
  }

  /** Returns whether anything has changed, because then the shadows have to be drawn again. */
  show(plots: readonly PlotView[]): boolean {
    const wanted = JSON.stringify(plots);
    if (wanted === this.#shown) return false;
    this.#shown = wanted;
    this.finished =
      plots.find(
        ({ plot, kind, level }) =>
          level > 0 &&
          this.#before.some((old) => old.plot === plot && old.kind === kind && old.level < level),
      ) ?? null;
    this.#before = plots;
    // Whatever is still landing stands in full size, and goes on if it is there afterwards too.
    const landing = this.#fresh;
    for (const { part } of landing.values()) part.scale.setScalar(1);
    this.#fresh = new Map();
    const lands = (plot: number, part: Object3D) => {
      const since = this.finished?.plot === plot ? Number.NaN : landing.get(plot)?.since;
      if (since !== undefined) this.#fresh.set(plot, { part, since });
    };
    const moved = this.#moving;
    for (const old of this.#plain.children) if (old instanceof Mesh) detail.remove(old);
    this.#plain.clear();
    this.#moving = [];
    this.#cranes = [];
    this.chimneys = [];
    this.#homes.hall.visible = this.#homes.office.visible = false;
    floors.hallShift.value.set(AWAY, 0);
    floors.officeShift.value.set(AWAY, 0);
    floors.freePlots.value.fromArray(
      [0, 1, 2, 3].map((k) => {
        const own = plots.find(({ plot }) => plot === k);
        return own ? (own.kind ? 0 : 1) : 2;
      }),
    );
    this.#mark(plots.filter(({ kind }) => kind === null).map(({ plot }) => plot));
    for (const { plot, kind, level, stage, larger, step } of plots) {
      const place = PLOTS[plot];
      if (!kind || !place) continue;
      const y = this.height(plot);
      if (larger && level > 0) {
        const { site, jib } = worksOf(kind, level, step);
        site.position.set(place[0], y, place[1]);
        if (jib) site.add(jib);
        if (jib) this.#cranes.push({ jib, plot });
        this.#plain.add(site);
        detail.add(site);
      }
      const chimney = level > 0 ? chimneyOf(kind, level) : null;
      if (chimney) {
        const [cx, cy, cz] = chimney;
        this.chimneys.push({ kind, at: new Vector3(place[0] + cx, y + cy, place[1] + cz) });
      }
      if (level > 0 && (kind === 'hall' || kind === 'office')) {
        const home = this.#homes[kind];
        // A second one of these gets the plain model until there are more finished ones.
        if (!home.visible) {
          const [dx, dz] = shiftTo(kind, plot);
          home.visible = true;
          home.position.set(dx, y - LAND.level, dz);
          floors[`${kind}Shift`].value.set(dx, dz);
          this.#more[kind].clear();
          const more = extension(kind, level);
          if (more) this.#more[kind].add(more);
          lands(plot, more ?? home);
          continue;
        }
      }
      const model =
        level === 0
          ? buildingSite(Math.max(1, stage))
          : (plainBuilding(kind, level) ??
            plainBuilding(kind === 'hall' ? 'warehouse' : 'lab', level));
      if (!model) continue;
      model.position.set(place[0], y, place[1]);
      const crane = level > 0 ? null : siteJib(stage);
      if (crane) {
        model.add(crane);
        this.#cranes.push({ jib: crane, plot });
      }
      const part = level > 0 ? movingPart(kind) : null;
      if (part) {
        model.add(part.mesh);
        const share = moved.find((one) => one.plot === plot)?.share ?? 0;
        this.#moving.push({ part, plot, share });
      }
      this.#plain.add(model);
      detail.add(model);
      if (level > 0) lands(plot, model);
    }
    return true;
  }

  /** Doors open and machines run while somebody works.  */
  update(time: number, seconds: number, work: Life['work']): void {
    // Cranes swing to and fro with long rests, each at its own time.
    for (const { jib, plot: i } of this.#cranes)
      jib.rotation.y =
        -0.5 + (i % 3) + 1.5 * Math.sin(time * 0.19 + i * 2 + 0.6 * Math.sin(time * 0.31));
    this.#settle(time);
    for (const one of this.#moving) {
      const { mesh, rest, kind } = one.part;
      const wanted = kind === 'door' ? work.warehouse : work.tests;
      one.share += ((wanted ? 1 : 0) - one.share) * Math.min(1, seconds * 1.4);
      if (kind === 'door') mesh.scale.y = 1 - 0.86 * one.share;
      else {
        // Thumps with a rest between them, as tests really go: a few seconds of shaking each.
        const run = one.share * Math.max(0, Math.sin(time * 0.9)) ** 0.5 * 0.05;
        mesh.position.set(
          rest[0] + run * Math.sin(time * 61),
          rest[1] + run * Math.abs(Math.sin(time * 47)),
          rest[2] + run * Math.sin(time * 53),
        );
      }
    }
  }

  /** What is new lands with a little weight: down, up again, and still. */
  #settle(time: number): void {
    if (this.#fresh.size === 0) return;
    for (const [plot, fresh] of this.#fresh) {
      if (Number.isNaN(fresh.since)) fresh.since = time;
      const t = time - fresh.since;
      const { scale } = fresh.part;
      if (t < 0 || t > 1.5) {
        scale.setScalar(1);
        this.#fresh.delete(plot);
        this.settled = true;
        continue;
      }
      const bend = 0.16 * Math.exp(-3.6 * t) * Math.cos(t * 13);
      scale.set(1 + bend * 0.35, 1 - bend, 1 + bend * 0.35);
    }
  }
  /** A new building stands still, so its shadow can be drawn as it is. */
  settled = false;

  /** The finished model of the hall or the office, wherever it is now. */
  home(kind: keyof typeof HOME): Group {
    return this.#homes[kind];
  }

  /** Whether the hall or the office stands where its paths and its people are. */
  atHome(kind: keyof typeof HOME): boolean {
    const { visible, position } = this.#homes[kind];
    return visible && position.x === 0 && position.z === 0;
  }

  /** The height of a plot. The land beside the first four is not quite level. */
  height(plot: number): number {
    if (plot < 4) return LAND.level;
    const known = this.#heights.get(plot);
    if (known !== undefined) return known;
    const [x, z] = PLOTS[plot] ?? [0, 0];
    const ray = new Raycaster(new Vector3(x, 400, z), new Vector3(0, -1, 0));
    const y = ray.intersectObject(this.#ground)[0]?.point.y ?? LAND.level;
    this.#heights.set(plot, y);
    return y;
  }
}

const SIZE = new Vector3();
const AT = new Matrix4();
const FLAG_HIGH = 7.4;
/** The foot of the flag pole, around the middle of a plot, m. Before that the board stood there. */
const POLE = [6, PLOT_SIZE[1] / 2 - 2.4] as const;

/** A pole at the gate, and four stakes with a ribbon where the corners of the plot are. */
function claimStakes(): Kit {
  const kit = new Kit();
  const [px, pz] = POLE;
  kit
    .tube([px, 0, pz], 0.1, FLAG_HIGH, 'white', { top: 0.06, sides: 8 })
    .ball([px, FLAG_HIGH + 0.08, pz], 0.16, 'foil', { sides: 8 })
    .tube([px, 0, pz], 0.42, 0.22, 'stone', { sides: 10 });
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const [x, z] = [a * (PLOT_SIZE[0] / 2 - 3.4), b * (PLOT_SIZE[1] / 2 - 3.4)];
    kit
      .box([x, -0.4, z], [0.2, 1.8, 0.2], 'wood')
      .box([x, 1.12, z], [0.24, 0.3, 0.24], 'yellow')
      .beam([x, 0.95, z], [x - a * 1.5, 0.02, z], 0.05, 'yellow', 4)
      .beam([x, 0.95, z], [x, 0.02, z - b * 1.5], 0.05, 'yellow', 4);
  }
  return kit;
}

function claimFlag(): PlaneGeometry {
  const shape = new PlaneGeometry(3.3, 2, 14, 6).translate(
    POLE[0] + 1.74,
    FLAG_HIGH - 1.15,
    POLE[1],
  );
  const uv = shape.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.48);
  return shape;
}

/** Takes everything that stands on a plot out of the merged yard, and returns it as a group. */
function cutOut(yard: Object3D, x: number, z: number): Group {
  const group = new Group();
  yard.updateMatrixWorld(true);
  const at = new Vector3();
  const meshes: Mesh[] = [];
  yard.traverse((part) => {
    if (part instanceof Mesh) meshes.push(part);
  });
  for (const mesh of meshes) {
    const shape = mesh.geometry as BufferGeometry;
    const place = shape.getAttribute('position');
    const index = shape.index?.array ?? Array.from({ length: place.count }, (_, i) => i);
    const inside: number[] = [];
    const outside: number[] = [];
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i] ?? 0, index[i + 1] ?? 0, index[i + 2] ?? 0];
      at.set(0, 0, 0);
      for (const corner of corners) {
        at.x += place.getX(corner) / 3;
        at.y += place.getY(corner) / 3;
        at.z += place.getZ(corner) / 3;
      }
      at.applyMatrix4(mesh.matrixWorld);
      const here = Math.abs(at.x - x) < PLOT_SIZE[0] / 2 && Math.abs(at.z - z) < PLOT_SIZE[1] / 2;
      (here ? inside : outside).push(...corners);
    }
    if (inside.length === 0) continue;
    const piece = new Mesh(withCorners(shape, inside), mesh.material);
    piece.castShadow = mesh.castShadow;
    piece.receiveShadow = mesh.receiveShadow;
    piece.renderOrder = mesh.renderOrder;
    mesh.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
    group.add(piece);
    mesh.geometry = withCorners(shape, outside);
  }
  return group;
}

/** The same corners with fewer triangles. */
function withCorners(shape: BufferGeometry, corners: readonly number[]): BufferGeometry {
  const part = new BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes))
    part.setAttribute(name, attribute);
  part.setIndex(new BufferAttribute(new Uint32Array(corners), 1));
  part.boundingSphere = shape.boundingSphere?.clone() ?? null;
  if (!part.boundingSphere) part.computeBoundingSphere();
  return part;
}
