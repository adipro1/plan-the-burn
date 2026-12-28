import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { InstancedMesh, Matrix4, Mesh, type Object3D, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LAND } from '../src/data/land.ts';

/** The width of a square of the map, m. */
export const SQUARE = 0.1;
/** The part of the land that the map shows, m. */
const [WEST, EAST, NORTH, SOUTH] = [-90, 90, -80, 90];
/** What stands lower than a kerb can be crossed, and what hangs above the heads is not in the way. */
const [LOW, HIGH] = [0.45, 1.75];
const WIDE = Math.round((EAST - WEST) / SQUARE);
const DEEP = Math.round((SOUTH - NORTH) / SQUARE);

/** Reads a building of the game as Blender has made it, without its pictures. */
export async function readBuilding(name: string): Promise<Object3D> {
  const file = gunzipSync(readFileSync(`public/land/${name}.model`));
  const data = new Uint8Array(file).buffer;
  return (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '')).scene;
}

/** A map of the land that knows where something stands in the way of people and vehicles. */
export class StandingMap {
  readonly cells = new Uint8Array(WIDE * DEEP);

  /** Everything of a model that is as high as a person. `skip` leaves some of its parts out. */
  add(model: Object3D, skip: (name: string) => boolean = () => false, floor = LAND.level): void {
    model.updateMatrixWorld(true);
    model.traverseVisible((part) => {
      if (!(part instanceof Mesh) || skip(part.name)) return;
      const count = part instanceof InstancedMesh ? part.count : 1;
      const at = new Matrix4();
      for (let i = 0; i < count; i++) {
        if (part instanceof InstancedMesh) part.getMatrixAt(i, at);
        this.#mesh(part, at.clone().premultiply(part.matrixWorld), floor);
      }
    });
  }

  #mesh(mesh: Mesh, at: Matrix4, floor: number): void {
    const place = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.index;
    const count = index?.count ?? place.count;
    const corner = (i: number) =>
      new Vector3().fromBufferAttribute(place, index ? index.getX(i) : i).applyMatrix4(at);
    for (let i = 0; i < count; i += 3) {
      let shape = [corner(i), corner(i + 1), corner(i + 2)];
      shape = cut(shape, floor + LOW, 1);
      shape = cut(shape, floor + HIGH, -1);
      for (let k = 2; k < shape.length; k++) this.#fill(shape[0], shape[k - 1], shape[k]);
    }
  }

  #fill(a?: Vector3, b?: Vector3, c?: Vector3): void {
    if (!a || !b || !c) return;
    const long = Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c));
    const steps = Math.max(1, Math.ceil(long / (SQUARE * 0.7)));
    for (let i = 0; i <= steps; i++)
      for (let j = 0; j <= steps - i; j++) {
        const [u, v] = [i / steps, j / steps];
        this.#mark(
          a.x + (b.x - a.x) * u + (c.x - a.x) * v,
          a.z + (b.z - a.z) * u + (c.z - a.z) * v,
        );
      }
  }

  #mark(x: number, z: number): void {
    const i = this.#index(x, z);
    if (i >= 0) this.cells[i] = 1;
  }

  #index(x: number, z: number): number {
    const [i, j] = [Math.floor((x - WEST) / SQUARE), Math.floor((z - NORTH) / SQUARE)];
    return i < 0 || j < 0 || i >= WIDE || j >= DEEP ? -1 : j * WIDE + i;
  }

  /** Whether something stands there. */
  isTaken = (x: number, z: number): boolean => this.cells[this.#index(x, z)] === 1;

  /** Whether something stands within a box around a place, which is turned by `turn`. */
  hits(x: number, z: number, turn: number, long: number, wide: number): boolean {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (let a = -long / 2; a <= long / 2 + 1e-6; a += SQUARE)
      for (let b = -wide / 2; b <= wide / 2 + 1e-6; b += SQUARE)
        if (this.isTaken(x + a * c + b * s, z - a * s + b * c)) return true;
    return false;
  }
}

/** The part of a flat shape above (`side` 1) or below (-1) a height. */
function cut(shape: readonly Vector3[], y: number, side: 1 | -1): Vector3[] {
  const out: Vector3[] = [];
  shape.forEach((here, i) => {
    const next = shape[(i + 1) % shape.length] ?? here;
    const [a, b] = [(here.y - y) * side, (next.y - y) * side];
    if (a >= 0) out.push(here);
    if (a >= 0 !== b >= 0) out.push(here.clone().lerp(next, a / (a - b)));
  });
  return out;
}
export const MAP = { WEST, NORTH, WIDE, DEEP } as const;
