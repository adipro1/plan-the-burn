import {
  BufferAttribute,
  BufferGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  type MeshLambertMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DriveFind } from '../../../game/company/mars/drive.ts';
import { createRandom } from '../../../sim/rng.ts';
import { hills } from '../../moon/heights.ts';
import { type DriveLook, type Stuff, findSurface } from './look.ts';

/**
 * What the rover comes across. All of it was laid down, rounded or dried by water. Stones stand on
 * y = 0 around their middle, and look their best from -x. Lengths in m.
 */
interface Plate {
  /** Half its length and width, and how thick it is. */
  readonly long: number;
  readonly wide: number;
  readonly high: number;
  /** Where its lower side begins, and how far it is moved. */
  readonly y: number;
  readonly x?: number;
  readonly z?: number;
  readonly turn?: number;
  readonly seed: number;
  /** Height of the top at a place. */
  readonly top?: (x: number, z: number) => number;
  /** How rough the outline is, 0 to 1. */
  readonly rough?: number;
}
const FULL = Math.PI * 2;

/** One broken plate of stone: a crooked outline, sides with an edge, and a top that may have waves. */
function plate({
  long,
  wide,
  high,
  y,
  x = 0,
  z = 0,
  turn = 0,
  seed,
  top,
  rough = 1,
}: Plate): BufferGeometry[] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  // Waves need more corners than a plain top.
  const AROUND = top ? 230 : 84;
  const edge = Array.from({ length: AROUND }, (_, i) => {
    const a = (i / AROUND) * FULL;
    const [u, v] = [Math.cos(a), Math.sin(a)];
    // Broken stone has straight sides and corners.
    const square = 1 / (Math.abs(u) ** 3.2 + Math.abs(v) ** 3.2) ** (1 / 3.2);
    const jag =
      0.15 * hills(u * 1.6 + seed, v * 1.6, seed) +
      0.075 * hills(u * 4.6, v * 4.6 + seed, seed + 1) +
      0.034 * hills(u * 13, v * 13, seed + 2);
    const r = square * (0.9 + rough * jag);
    return [u * r * long, v * r * wide] as const;
  });
  const put = (px: number, py: number, pz: number): readonly [number, number, number] => [
    x + px * c + pz * s,
    y + py,
    z - px * s + pz * c,
  ];
  const height = (px: number, pz: number) =>
    high + (top?.(px, pz) ?? 0) + (top ? 0.004 : 0.012) * hills(px * 6, pz * 6, seed + 3);
  // The top, in rings from the middle, smooth.
  const rings = top ? 90 : 9;
  const place: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rings; j++)
    for (const [ex, ez] of edge) {
      const share = j / rings;
      const [px, pz] = [ex * share * 0.985, ez * share * 0.985];
      const worn = j === rings ? -0.12 * Math.min(0.12, high) : 0;
      // Towards the edge the waves are worn off.
      const waves = -(top?.(px, pz) ?? 0) * 0.75 * share ** 9;
      place.push(...put(px, height(px, pz) + waves + worn, pz));
    }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < AROUND; i++) {
      const next = (i + 1) % AROUND;
      const [a, b] = [j * AROUND + i, j * AROUND + next];
      index.push(a, b, a + AROUND, b, b + AROUND, a + AROUND);
    }
  const roof = new BufferGeometry();
  roof.setAttribute('position', new BufferAttribute(Float32Array.from(place), 3));
  roof.setIndex(index);
  roof.computeVertexNormals();
  // The sides. Each step has an edge above and below, and is worn round from left to right.
  const rows = [
    [1.0, 0],
    [1.02, 0.35],
    [1.012, 0.8],
    [0.985, 1],
  ] as const;
  const at = (i: number, j: number) => {
    const [ex, ez] = edge[i % AROUND] ?? [0, 0];
    const [grows, up] = rows[j] ?? [1, 0];
    const bite = 1 + 0.03 * hills((i % AROUND) * 0.7, j * 1.9, seed + 5) * (j === 3 ? 0 : 1);
    const [px, pz] = [ex * grows * bite, ez * grows * bite];
    const roofed =
      height(ex * 0.985, ez * 0.985) -
      0.75 * (top?.(ex * 0.985, ez * 0.985) ?? 0) -
      0.12 * Math.min(0.12, high);
    return put(px, up === 1 ? roofed : high * up, pz);
  };
  const walls = rows.slice(1).map((_, j) => {
    const wall: number[] = [];
    const faces: number[] = [];
    for (let i = 0; i < AROUND; i++) {
      wall.push(...at(i, j), ...at(i, j + 1));
      const [a, b] = [i * 2, ((i + 1) % AROUND) * 2];
      faces.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const side = new BufferGeometry();
    side.setAttribute('position', new BufferAttribute(Float32Array.from(wall), 3));
    side.setIndex(faces);
    side.computeVertexNormals();
    const loose = side.toNonIndexed();
    side.dispose();
    return loose;
  });
  const flat = roof.toNonIndexed();
  roof.dispose();
  return [flat, ...walls];
}

function stone(plates: readonly Plate[], material: MeshLambertMaterial): Mesh {
  const parts = plates.flatMap(plate);
  const shape = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  const mesh = new Mesh(shape, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Round stones. Only running water makes them round. */
function pebbles(
  material: MeshLambertMaterial,
  count: number,
  spread: (
    i: number,
    dice: () => number,
  ) => readonly [x: number, y: number, z: number, size: number],
  seed: number,
): InstancedMesh {
  const mesh = new InstancedMesh(new IcosahedronGeometry(1, 2), material, count);
  const dice = createRandom(seed);
  const [at, size, axis] = [new Vector3(), new Vector3(), new Vector3()];
  const turn = new Quaternion();
  const move = new Matrix4();
  for (let i = 0; i < count; i++) {
    const [x, y, z, wide] = spread(i, dice);
    axis.set(dice() - 0.5, 0.6 + dice(), dice() - 0.5).normalize();
    turn.setFromAxisAngle(axis, dice() * FULL);
    size.set(
      wide * (0.9 + 0.35 * dice()),
      wide * (0.5 + 0.25 * dice()),
      wide * (0.7 + 0.3 * dice()),
    );
    mesh.setMatrixAt(i, move.compose(at.set(x, y, z), turn, size));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Everything that a camera can meet, made once when it is first needed. */
export class Finds {
  readonly group = new Group();
  readonly #look: DriveLook;
  readonly #made = new Map<DriveFind, Group>();
  readonly #materials = new Map<Stuff, MeshLambertMaterial>();

  constructor(look: DriveLook) {
    this.#look = look;
  }

  #of(stuff: Stuff): MeshLambertMaterial {
    let material = this.#materials.get(stuff);
    if (!material) this.#materials.set(stuff, (material = findSurface(this.#look, stuff)));
    return material;
  }

  /** The thing itself, or null for what is painted in the air. */
  get(find: DriveFind): Group | null {
    if (find === 'devil' || find === 'shield') return null;
    let group = this.#made.get(find);
    if (!group) {
      group = new Group();
      group.add(...this.#make(find));
      this.#made.set(find, group);
      this.group.add(group);
    }
    return group;
  }
  hide(): void {
    for (const one of this.#made.values()) one.visible = false;
  }

  #make(find: Exclude<DriveFind, 'devil' | 'shield'>) {
    switch (find) {
      case 'pebbles':
        return [
          // They lie as the last flood left them, some still baked into the old bed.
          stone(
            [
              { long: 0.72, wide: 0.5, high: 0.1, y: -0.035, seed: 3 },
              {
                long: 0.4,
                wide: 0.34,
                high: 0.09,
                y: -0.03,
                x: 0.95,
                z: -0.42,
                turn: 0.7,
                seed: 8,
              },
            ],
            this.#of('river'),
          ),
          pebbles(
            this.#of('pebble'),
            230,
            (i, dice) => {
              const [a, r] = [dice() * FULL, 0.1 + 1.25 * dice() ** 0.7];
              const [x, z] = [Math.cos(a) * r * 1.1, Math.sin(a) * r];
              const on = Math.abs(x) < 0.6 && Math.abs(z) < 0.4;
              const size = 0.014 + 0.05 * dice() ** 2.6 + (i < 9 ? 0.03 : 0);
              return [x, (on ? 0.066 : 0) + size * 0.22, z, size];
            },
            5,
          ),
        ];
      case 'layers':
        return [
          stone(
            [
              ...Array.from({ length: 11 }, (_, i): Plate => {
                const share = i / 10;
                return {
                  long: 1.15 - 0.52 * share ** 1.4 + 0.07 * ((i * 0.618) % 1),
                  wide: 0.82 - 0.34 * share ** 1.3 + 0.08 * ((i * 0.755) % 1),
                  high: 0.032 + 0.03 * ((i * 0.57) % 1),
                  y: -0.06 + i * 0.052,
                  x: 0.1 * share + 0.05 * ((i * 0.37) % 1),
                  z: 0.06 * ((i * 0.81) % 1),
                  turn: 0.05 * Math.sin(i * 2.1),
                  seed: 20 + (i % 3),
                };
              }),
              // Pieces that broke off and slid down.
              {
                long: 0.34,
                wide: 0.24,
                high: 0.05,
                y: -0.01,
                x: -1.28,
                z: 0.42,
                turn: 0.5,
                seed: 41,
              },
              {
                long: 0.22,
                wide: 0.16,
                high: 0.04,
                y: -0.01,
                x: -1.12,
                z: -0.62,
                turn: 1.3,
                seed: 44,
              },
              { long: 0.13, wide: 0.1, high: 0.035, y: 0, x: -1.55, z: -0.1, turn: 0.2, seed: 47 },
            ],
            this.#of('layers'),
          ),
        ];
      case 'clay':
        return [
          stone(
            [
              { long: 1.9, wide: 1.25, high: 0.09, y: -0.045, seed: 51, rough: 1.5 },
              {
                long: 0.8,
                wide: 0.55,
                high: 0.07,
                y: -0.03,
                x: -1.75,
                z: 1.0,
                turn: 0.6,
                seed: 55,
              },
              {
                long: 0.45,
                wide: 0.36,
                high: 0.07,
                y: -0.03,
                x: -1.65,
                z: -1.0,
                turn: 1.9,
                seed: 58,
              },
            ],
            this.#of('clay'),
          ),
        ];
      case 'salt':
        return [
          stone(
            [
              { long: 0.95, wide: 0.62, high: 0.17, y: -0.05, seed: 61 },
              {
                long: 0.62,
                wide: 0.42,
                high: 0.13,
                y: 0.1,
                x: 0.22,
                z: -0.06,
                turn: 0.3,
                seed: 64,
              },
              {
                long: 0.4,
                wide: 0.3,
                high: 0.13,
                y: -0.04,
                x: -0.95,
                z: 0.72,
                turn: 1.1,
                seed: 66,
              },
              {
                long: 0.24,
                wide: 0.2,
                high: 0.1,
                y: -0.03,
                x: -0.9,
                z: -0.66,
                turn: 0.4,
                seed: 69,
              },
            ],
            this.#of('salt'),
          ),
        ];
      case 'ripples': {
        return [
          stone(
            [
              { long: 1.45, wide: 1.0, high: 0.13, y: -0.06, seed: 71, top: waves },
              {
                long: 0.42,
                wide: 0.33,
                high: 0.09,
                y: -0.03,
                x: -1.42,
                z: 0.86,
                turn: 0.5,
                seed: 76,
                top: waves,
              },
            ],
            this.#of('layers'),
          ),
        ];
      }
      case 'water-stone': {
        const lean = 0.17;
        const parts = [
          stone(
            [
              { long: 0.98, wide: 0.72, high: 0.12, y: 0.0, seed: 81 },
              { long: 0.94, wide: 0.7, high: 0.1, y: 0.115, x: 0.02, seed: 81 },
              { long: 0.87, wide: 0.66, high: 0.13, y: 0.21, x: 0.05, z: 0.01, seed: 82 },
            ],
            this.#of('river'),
          ),
          pebbles(
            this.#of('pebble'),
            108,
            (i, dice) => {
              const size = 0.011 + 0.034 * dice() ** 2;
              if (i < 74) {
                // Half baked into the upper side, but not where the drill goes in.
                const [a, r] = [dice() * FULL, 0.24 + 0.46 * dice() ** 0.6];
                return [
                  0.05 + Math.cos(a) * r * 1.15,
                  0.338 + size * 0.05,
                  Math.sin(a) * r * 0.86,
                  size,
                ];
              }
              // The others stick out of its broken front, in the band between the fine layers.
              const v = dice() * 2 - 1;
              const high = 0.1 + 0.16 * dice();
              return [-0.79 - 0.05 * (1 - Math.abs(v)) + 0.05 * dice(), high, v * 0.5, size * 0.8];
            },
            9,
          ),
        ];
        const slab = new Group();
        slab.add(...parts);
        slab.rotation.z = lean;
        slab.position.y = -0.03;
        const bits = pebbles(
          this.#of('pebble'),
          70,
          (_, dice) => {
            const [a, r] = [dice() * FULL, 1.02 + 0.6 * dice()];
            const size = 0.012 + 0.03 * dice() ** 2;
            return [Math.cos(a) * r - 0.1, size * 0.2, Math.sin(a) * r * 0.85, size];
          },
          14,
        );
        return [slab, bits];
      }
    }
  }

  dispose(): void {
    this.group.traverse((one) => {
      if (!(one instanceof Mesh)) return;
      (one as Mesh).geometry.dispose();
      if (one instanceof InstancedMesh) one.dispose();
    });
    for (const one of this.#materials.values()) one.dispose();
  }
}

/** Small waves at the edge of a lake, turned to stone. */
const waves = (x: number, z: number) => {
  // Across the line of sight they would hide each other. So they run away from the eye.
  const p = (z + 0.38 * x + 0.045 * hills(x * 1.6, z * 1.1, 72)) * 27;
  const crest = 1 - Math.abs(Math.sin(p / 2));
  return 0.052 * crest ** 1.15 * (0.8 + 0.3 * hills(x * 2, z * 2, 73));
};
