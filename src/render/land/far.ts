import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Color,
  type InterleavedBufferAttribute,
  Mesh,
  MeshLambertMaterial,
  type MeshStandardMaterial,
  type Object3D,
  type Texture,
  Vector3,
} from 'three';
import { type Steps, finish } from './Ahead.ts';
import { makeOutdoor } from './outdoor.ts';

/** Reads the colours of a picture at a small size, to paint corners with them. */
function reader(picture: Texture): ((u: number, v: number, to: Color) => Color) | null {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const page = canvas.getContext('2d', { willReadFrequently: true });
  if (!page) return null;
  page.drawImage(picture.image as CanvasImageSource, 0, 0, size, size);
  const { data } = page.getImageData(0, 0, size, size);
  const at = (x: number) => Math.min(size - 1, Math.max(0, Math.floor((x - Math.floor(x)) * size)));
  return (u, v, to) => {
    const i = (at(v) * size + at(u)) * 4;
    return to
      .setRGB((data[i] ?? 0) / 255, (data[i + 1] ?? 0) / 255, (data[i + 2] ?? 0) / 255)
      .convertSRGBToLinear();
  };
}

/**
 * One light copy of many models, for looking at them from kilometres away. All corners within one
 * cell of a grid, m, become one, and what has no area left goes away. A launch pad of 250 000
 * triangles in 80 pieces becomes one piece of a few thousand, and nobody can tell from there.
 */
export function farCopy(models: readonly Object3D[], cell: number): Mesh {
  const places: number[] = [];
  const colors: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const known = new Map<string, number>();
  const triangles = new Set<string>();
  const [a, b, c, side, up] = [0, 0, 0, 0, 0].map(() => new Vector3()) as [
    Vector3,
    Vector3,
    Vector3,
    Vector3,
    Vector3,
  ];
  const corners = [a, b, c] as const;
  const color = new Color();
  const add = (mesh: Mesh) => {
    const { geometry } = mesh;
    const material = mesh.material as MeshStandardMaterial;
    const place = geometry.getAttribute('position');
    const paint = geometry.getAttribute('color');
    const uv = geometry.getAttribute('uv');
    const read = material.map && uv ? reader(material.map) : null;
    const list = geometry.index;
    // Behind the full version there may be simpler ones.
    const count = done.get(geometry)?.[0]?.count ?? (list ? list.count : place.count);
    for (let i = 0; i < count; i += 3) {
      const three = [0, 1, 2].map((k) => (list ? list.getX(i + k) : i + k));
      corners.forEach((corner, k) => {
        corner.fromBufferAttribute(place, three[k] ?? 0).applyMatrix4(mesh.matrixWorld);
        for (const axis of ['x', 'y', 'z'] as const)
          corner[axis] = Math.round(corner[axis] / cell) * cell;
      });
      side.subVectors(b, a).cross(up.subVectors(c, a));
      if (side.lengthSq() < 1e-6) continue;
      side.normalize();
      // Which of the six sides of a box it faces most, so that edges stay edges.
      const [x, y, z] = [Math.abs(side.x), Math.abs(side.y), Math.abs(side.z)];
      const faces =
        x > y && x > z ? Math.sign(side.x) : y > z ? 2 * Math.sign(side.y) : 3 * Math.sign(side.z);
      const ids = corners.map((corner, k) => {
        const key = `${corner.x.toFixed(1)} ${corner.y.toFixed(1)} ${corner.z.toFixed(1)} ${String(faces)}`;
        const old = known.get(key);
        if (old !== undefined) {
          for (const [n, value] of side.toArray().entries()) normals[old * 3 + n]! += value;
          return old;
        }
        const id = places.length / 3;
        known.set(key, id);
        places.push(corner.x, corner.y, corner.z);
        normals.push(side.x, side.y, side.z);
        const own = three[k] ?? 0;
        if (read) read(uv?.getX(own) ?? 0, uv?.getY(own) ?? 0, color);
        else color.setRGB(1, 1, 1);
        color.multiply(material.color);
        if (paint && material.vertexColors)
          color.setRGB(
            color.r * paint.getX(own),
            color.g * paint.getY(own),
            color.b * paint.getZ(own),
          );
        colors.push(color.r, color.g, color.b);
        return id;
      });
      const name = ids.toSorted((m, n) => m - n).join(' ');
      if (triangles.has(name)) continue;
      triangles.add(name);
      index.push(...ids);
    }
  };
  const visit = (part: Object3D) => {
    if (!part.visible) return;
    if (part instanceof Mesh && !(part.material as MeshStandardMaterial).transparent) add(part);
    part.children.forEach(visit);
  };
  for (const model of models) {
    model.updateWorldMatrix(true, true);
    visit(model);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normals), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  geometry.setIndex(index);
  geometry.normalizeNormals();
  return new Mesh(geometry, makeOutdoor(new MeshLambertMaterial({ vertexColors: true })));
}

/** Three numbers for each corner. Files pack them in other ways, and reading those is slow. */
function flat(list: BufferAttribute | InterleavedBufferAttribute): ArrayLike<number> {
  if (list instanceof BufferAttribute && list.itemSize === 3 && list.array instanceof Float32Array)
    return list.array;
  const out = new Float32Array(list.count * 3);
  for (let i = 0; i < list.count; i++) {
    out[i * 3] = list.getX(i);
    out[i * 3 + 1] = list.getY(i);
    out[i * 3 + 2] = list.getZ(i);
  }
  return out;
}

/** Sizes of the grids for models seen from further and further away, m. */
const CELLS = [0.06, 0.15, 0.3] as const;

/**
 * A simpler version of a shape made from the same corners: all within one cell of a grid that
 * face the same way and have the same colour become one. Screws and cups vanish, walls stay.
 */
function* simpler(
  geometry: BufferGeometry,
  list: ArrayLike<number>,
  cell: number,
  apart = false,
): Steps<number[]> {
  const place = flat(geometry.getAttribute('position'));
  const colors = geometry.getAttribute('color') as BufferAttribute | undefined;
  const paint = colors && flat(colors);
  // Limbs and paint of a person must not be mixed up, or the arms would stick to the body.
  const limbs = apart ? geometry.getAttribute('uv') : null;
  geometry.computeBoundingBox();
  const { min } = geometry.boundingBox ?? new Box3();
  const known = new Map<number, number>();
  const seen = new Set<number>();
  const out: number[] = [];
  const cells = [0, 0, 0];
  const ids = [0, 0, 0];
  for (let i = 0; i < list.length; i += 3) {
    if (i % AT_ONCE === 0) yield;
    let [ux, uy, uz, vx, vy, vz] = [0, 0, 0, 0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const corner = list[i + k] ?? 0;
      const x = Math.round(((place[corner * 3] ?? 0) - min.x) / cell);
      const y = Math.round(((place[corner * 3 + 1] ?? 0) - min.y) / cell);
      const z = Math.round(((place[corner * 3 + 2] ?? 0) - min.z) / cell);
      cells[k] = (x * 4096 + y) * 4096 + z;
      if (k === 0) [ux, uy, uz, vx, vy, vz] = [x, y, z, x, y, z];
      else if (k === 1) [ux, uy, uz] = [x - ux, y - uy, z - uz];
      else [vx, vy, vz] = [x - vx, y - vy, z - vz];
    }
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const [ax, ay, az] = [Math.abs(nx), Math.abs(ny), Math.abs(nz)];
    if (ax + ay + az === 0) continue;
    // Which of the six sides of a box it faces most, so that edges stay edges.
    const side =
      ax >= ay && ax >= az ? (nx > 0 ? 0 : 1) : ay >= az ? (ny > 0 ? 2 : 3) : nz > 0 ? 4 : 5;
    for (let k = 0; k < 3; k++) {
      const corner = list[i + k] ?? 0;
      const tone = limbs
        ? Math.round(limbs.getX(corner)) * 16 + Math.round(limbs.getY(corner))
        : paint
          ? Math.floor((paint[corner * 3] ?? 0) * 5.99) * 36 +
            Math.floor((paint[corner * 3 + 1] ?? 0) * 5.99) * 6 +
            Math.floor((paint[corner * 3 + 2] ?? 0) * 5.99)
          : 0;
      const key = ((cells[k] ?? 0) * 6 + side) * 256 + Math.min(255, Math.max(0, tone));
      let id = known.get(key);
      if (id === undefined) known.set(key, (id = corner));
      ids[k] = id;
    }
    const [a = 0, b = 0, c = 0] = ids;
    if (a === b || b === c || a === c) continue;
    const least = Math.min(a, b, c);
    const most = Math.max(a, b, c);
    const name = (least * 262144 + (a + b + c - least - most)) * 262144 + most;
    if (seen.has(name) && place.length < 393216) continue;
    seen.add(name);
    out.push(a, b, c);
  }
  return out;
}

export interface Level {
  readonly from: number;
  readonly count: number;
}

/** So many corners are looked at in one step. */
const AT_ONCE = 1200;

/** Puts simpler versions behind the full one in the same list, and tells where each begins. */
export const addLevels = (geometry: BufferGeometry, cells: readonly number[], apart = false) =>
  finish(levelsOf(geometry, cells, apart));

function* levelsOf(
  geometry: BufferGeometry,
  cells: readonly number[],
  apart = false,
): Steps<readonly Level[]> {
  const corners = geometry.getAttribute('position').count;
  const List = corners < 65536 ? Uint16Array : Uint32Array;
  const full = geometry.index?.array ?? new List(corners);
  if (!geometry.index) for (let i = 0; i < corners; i++) full[i] = i;
  const lists: ArrayLike<number>[] = [full];
  for (const cell of cells) lists.push(yield* simpler(geometry, lists.at(-1) ?? full, cell, apart));
  yield;
  const all = new List(lists.reduce((sum, { length }) => sum + length, 0));
  const levels: Level[] = [];
  let from = 0;
  for (const list of lists) {
    all.set(list, from);
    levels.push({ from, count: list.length });
    from += list.length;
  }
  geometry.setIndex(new BufferAttribute(all, 1));
  geometry.setDrawRange(0, full.length);
  return levels;
}

/** Shapes with fewer corners stay as they are. */
const WORTH_IT = 6000;
const done = new WeakMap<BufferGeometry, readonly Level[]>();

/** Shows models with as much detail as the distance allows. */
export class Detail {
  readonly #meshes = new Map<Mesh, { levels: readonly Level[]; radius: number; at: Vector3 }>();

  /** Takes over a mesh that does not move. All levels lie behind each other in one list. */
  add(mesh: Mesh): void {
    if (this.#meshes.has(mesh)) return;
    const geometry = mesh.geometry as BufferGeometry;
    if (!done.has(geometry) && !this.worth(geometry)) return;
    mesh.updateWorldMatrix(true, false);
    // The files pack places into small numbers, and the mesh makes them metres again.
    const scale = mesh.matrixWorld.getMaxScaleOnAxis();
    // Copies of a building share their shape, which must not be worked on twice.
    const levels = finish(this.prepare(geometry, scale));
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const { center, radius } = geometry.boundingSphere ?? { center: new Vector3(), radius: 1 };
    this.#meshes.set(mesh, { levels, radius: radius * scale, at: center.clone() });
  }

  /** Whether a shape is so large that simpler versions of it are worth their memory. */
  worth(geometry: BufferGeometry): boolean {
    return (geometry.index ?? geometry.getAttribute('position')).count >= WORTH_IT;
  }

  /** Works out the levels of a shape before it is needed. */
  *prepare(geometry: BufferGeometry, scale = 1): Steps<readonly Level[]> {
    let levels = done.get(geometry);
    if (!levels) {
      levels = yield* levelsOf(
        geometry,
        CELLS.map((cell) => cell / scale),
      );
      done.set(geometry, levels);
      yield;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      yield;
    }
    return levels;
  }

  remove(mesh: Mesh): void {
    this.#meshes.delete(mesh);
  }

  /** `dot` is the width of a dot of the screen one metre away, m. */
  update(eye: Vector3, dot: number): void {
    for (const [mesh, { levels, radius, at }] of this.#meshes) {
      const far = SPOT.copy(at).applyMatrix4(mesh.matrixWorld).distanceTo(eye) - radius;
      const size = far * dot * 1.15;
      let level = 0;
      while (level < CELLS.length && size > (CELLS[level] ?? 0)) level++;
      const { from, count } = levels[level] ?? { from: 0, count: Infinity };
      const range = mesh.geometry.drawRange;
      if (range.start !== from) mesh.geometry.setDrawRange(from, count);
    }
  }
}

/** The one list of everything on the land that has more detail than a far camera needs. */
export const detail = new Detail();

const SPOT = new Vector3();
