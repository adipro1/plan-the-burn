import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  type Object3D,
  Raycaster,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { HOME, LAND, PLOTS, PLOT_SIZE } from '../../data/land.ts';
import type { BuildingKind } from '../../game/company/state.ts';
import { detail } from './far.ts';
import type { Life } from '../../game/company/life.ts';
import {
  buildingSite,
  chimneyOf,
  extension,
  type MovingPart,
  movingPart,
  plainBuilding,
} from './PlainBuildings.ts';

/** What stands on a plot now. `stage` counts the pictures of a building site, 0 when it is done. */
export interface PlotView {
  readonly plot: number;
  readonly kind: BuildingKind | null;
  readonly level: number;
  readonly stage: number;
  /** The builders make a finished building larger. */
  readonly larger?: boolean;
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
  /** Which of the first four plots are empty: 1 for a field, 0 for a yard. */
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
  #moving: { part: MovingPart; share: number }[] = [];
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
    this.group.add(buildings.yard, this.#plain);
  }

  /** Returns whether anything has changed, because then the shadows have to be drawn again. */
  show(plots: readonly PlotView[]): boolean {
    const wanted = JSON.stringify(plots);
    if (wanted === this.#shown) return false;
    this.#shown = wanted;
    for (const old of this.#plain.children) if (old instanceof Mesh) detail.remove(old);
    this.#plain.clear();
    this.#moving = [];
    this.chimneys = [];
    this.#homes.hall.visible = this.#homes.office.visible = false;
    floors.hallShift.value.set(AWAY, 0);
    floors.officeShift.value.set(AWAY, 0);
    floors.freePlots.value.fromArray(
      [0, 1, 2, 3].map((k) => (plots.some(({ plot, kind }) => plot === k && kind) ? 0 : 1)),
    );
    for (const { plot, kind, level, stage } of plots) {
      const place = PLOTS[plot];
      if (!kind || !place) continue;
      const y = this.height(plot);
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
      const part = level > 0 ? movingPart(kind) : null;
      if (part) {
        model.add(part.mesh);
        this.#moving.push({ part, share: 0 });
      }
      this.#plain.add(model);
      detail.add(model);
    }
    return true;
  }

  /** Doors open and machines run while somebody works.  */
  update(time: number, seconds: number, work: Life['work']): void {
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
