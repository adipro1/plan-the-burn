import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  type Object3D,
  Raycaster,
  Vector2,
  Vector3,
} from 'three';
import { HOME, LAND, PLOTS, PLOT_SIZE } from '../../data/land.ts';
import type { BuildingKind } from '../../game/company/state.ts';
import { buildingSite, plainBuilding } from './PlainBuildings.ts';

/** What stands on a plot now. `stage` counts the pictures of a building site, 0 when it is done. */
export interface PlotView {
  readonly plot: number;
  readonly kind: BuildingKind | null;
  readonly level: number;
  readonly stage: number;
}

/** So far off that nobody sees it, m. */
const AWAY = 100000;

/** Where the ground shader draws the floors of the hall and the office, m, and whether at all. */
export const floors = {
  hallShift: { value: new Vector2(AWAY, 0) },
  officeShift: { value: new Vector2(AWAY, 0) },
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
  readonly #heights = new Map<number, number>();
  readonly #ground: Object3D;
  #shown = '';

  constructor(buildings: { hall: Object3D; office: Object3D; yard: Object3D }, ground: Object3D) {
    this.#ground = ground;
    this.#homes = { hall: new Group(), office: new Group() };
    for (const kind of ['hall', 'office'] as const) {
      const [x, z] = PLOTS[HOME[kind]] ?? [0, 0];
      this.#homes[kind].add(buildings[kind], cutOut(buildings.yard, x, z));
      this.group.add(this.#homes[kind]);
    }
    this.group.add(buildings.yard, this.#plain);
  }

  /** Returns whether anything has changed, because then the shadows have to be drawn again. */
  show(plots: readonly PlotView[]): boolean {
    const wanted = JSON.stringify(plots);
    if (wanted === this.#shown) return false;
    this.#shown = wanted;
    this.#plain.clear();
    this.#homes.hall.visible = this.#homes.office.visible = false;
    floors.hallShift.value.set(AWAY, 0);
    floors.officeShift.value.set(AWAY, 0);
    for (const { plot, kind, level, stage } of plots) {
      const place = PLOTS[plot];
      if (!kind || !place) continue;
      const y = this.height(plot);
      if (level > 0 && (kind === 'hall' || kind === 'office')) {
        const home = this.#homes[kind];
        // A second one of these gets the plain model until there are more finished ones.
        if (!home.visible) {
          const [dx, dz] = shiftTo(kind, plot);
          home.visible = true;
          home.position.set(dx, y - LAND.level, dz);
          floors[`${kind}Shift`].value.set(dx, dz);
          continue;
        }
      }
      const model =
        level === 0
          ? buildingSite(Math.max(1, stage))
          : (plainBuilding(kind) ?? plainBuilding(kind === 'hall' ? 'warehouse' : 'lab'));
      if (!model) continue;
      model.position.set(place[0], y, place[1]);
      // Every level is clearly bigger.
      if (level > 1) model.scale.setScalar(1 + 0.16 * (level - 1));
      this.#plain.add(model);
    }
    return true;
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
