import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  Color,
  CylinderGeometry,
  LatheGeometry,
  Matrix4,
  Mesh,
  SphereGeometry,
  Vector2,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BuildingKind } from '../../game/company/state.ts';
import { partsMaterial } from './Buildings.ts';

/**
 * Plain models for the rough game: the buildings that have no finished model yet, and the
 * scaffold that stands where something is being built. x points right, z to the front.
 */
type Spot = readonly [x: number, y: number, z: number];
interface Look {
  readonly color: number;
  readonly rough: number;
  readonly metal?: number;
}
const LOOKS = {
  concrete: { color: 0xa8a49a, rough: 0.9 },
  white: { color: 0xdcdad3, rough: 0.6 },
  sheet: { color: 0x8c9499, rough: 0.45, metal: 0.5 },
  dark: { color: 0x3a4046, rough: 0.6 },
  blue: { color: 0x2f5272, rough: 0.55 },
  sand: { color: 0xb9a67f, rough: 0.65 },
  roof: { color: 0x7d8083, rough: 0.85 },
  glass: { color: 0x10181e, rough: 0.05 },
  room: { color: 0xc9b38a, rough: 0.3 },
  hedge: { color: 0x33471f, rough: 0.95 },
  steel: { color: 0x9aa0a4, rough: 0.4, metal: 0.8 },
  yellow: { color: 0xd19a1c, rough: 0.55 },
  wood: { color: 0x9a7448, rough: 0.85 },
} as const satisfies Record<string, Look>;
type LookName = keyof typeof LOOKS;

class Kit {
  readonly #parts: BufferGeometry[] = [];

  /** Adds a shape with everything that the material for small parts reads from the corners. */
  add(shape: BufferGeometry, look: LookName, open = 1, lamp = 0): this {
    const { color, rough, metal = 0 }: Look = LOOKS[look];
    const plain = shape.index ? shape.toNonIndexed() : shape;
    const count = plain.getAttribute('position').count;
    const paint = new Color(color);
    const colors = new Float32Array(count * 3);
    const light = new Float32Array(count * 3);
    const surface = new Float32Array(count * 2);
    const roots = [paint.r, paint.g, paint.b].map(Math.sqrt);
    for (let i = 0; i < count; i++) {
      colors.set(roots, i * 3);
      light.set([Math.sqrt(open), lamp, 0], i * 3);
      surface.set([rough, metal], i * 2);
    }
    plain.setAttribute('color', new BufferAttribute(colors, 3));
    plain.setAttribute('color_1', new BufferAttribute(light, 3));
    plain.setAttribute('uv', new BufferAttribute(surface, 2));
    this.#parts.push(plain);
    return this;
  }

  /** A box that stands on `y`. */
  box([x, y, z]: Spot, [w, h, d]: Spot, look: LookName, open = 1, lamp = 0): this {
    return this.add(new BoxGeometry(w, h, d).translate(x, y + h / 2, z), look, open, lamp);
  }

  tube([x, y, z]: Spot, r: number, h: number, look: LookName, lying = false): this {
    const shape = new CylinderGeometry(r, r, h, 20);
    if (lying) shape.rotateZ(Math.PI / 2).translate(x, y, z);
    else shape.translate(x, y + h / 2, z);
    return this.add(shape, look);
  }

  /** A dish that looks up into the sky at an angle. */
  dish([x, y, z]: Spot, r: number): this {
    const bowl = Array.from(
      { length: 9 },
      (_, i) => new Vector2((r * i) / 8, 0.22 * r * (i / 8) ** 2),
    );
    const rim = bowl.toReversed().map((p) => new Vector2(p.x, p.y - 0.06));
    const tilt = new Matrix4().makeRotationX(0.7).setPosition(x, y, z);
    this.add(new LatheGeometry([...bowl, ...rim], 32).applyMatrix4(tilt), 'white');
    this.add(
      new CylinderGeometry(0.05 * r, 0.03 * r, 0.6 * r, 8)
        .translate(0, 0.35 * r, 0)
        .applyMatrix4(tilt),
      'steel',
    );
    return this;
  }

  /** Standing ribs, so that a wall of sheet metal does not look like cardboard. */
  ribs(from: number, to: number, y: number, z: number, h: number, look: LookName): this {
    for (let x = from; x <= to; x += 0.8) this.box([x, y, z], [0.16, h, 0.12], look);
    return this;
  }

  /** A band of windows with posts between them. Behind some of them the light is on at night. */
  windows(from: number, to: number, y: number, z: number, h: number): this {
    this.box([(from + to) / 2, y, z], [to - from, h, 0.12], 'glass');
    this.box([(from + to) / 2, y - 0.12, z], [to - from + 0.3, 0.12, 0.3], 'dark');
    const wide = (to - from) / Math.round((to - from) / 1.8);
    for (let x = from, i = 0; x <= to + 0.01; x += wide, i++) {
      this.box([x, y, z], [0.1, h, 0.2], 'dark');
      const lit = (i * 7 + Math.round(y)) % 5 > 1 && x + wide <= to + 0.01;
      if (lit) this.box([x + wide / 2, y + 0.1, z], [wide - 0.2, h - 0.2, 0.14], 'room', 0.02, 0.2);
    }
    return this;
  }

  /** A low roof with its ridge along x. */
  gable(y: number, w: number, d: number, h: number, look: LookName): this {
    const slope = Math.hypot(d / 2, h) + 0.5;
    const angle = Math.atan2(h, d / 2);
    for (const side of [-1, 1]) {
      const sheet = new BoxGeometry(w + 0.8, 0.18, slope)
        .rotateX(side * angle)
        .translate(0, y + h / 2, (side * d) / 4);
      this.add(sheet, look);
    }
    return this.add(
      new CylinderGeometry(0.02, 1, 1, 4)
        .rotateY(Math.PI / 4)
        .scale(w / 1.42, h, d / 1.42)
        .translate(0, y + h / 2, 0),
      look,
    );
  }

  slab(w: number, d: number): this {
    return this.box([0, -0.6, 0], [w, 0.66, d], 'concrete');
  }

  mesh(name: string): Mesh {
    const shape = mergeGeometries(this.#parts);
    const mesh = new Mesh(shape, material());
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

let shared: ReturnType<typeof partsMaterial> | null = null;
const material = () => (shared ??= partsMaterial());

const MODELS: Readonly<Partial<Record<BuildingKind, () => Kit>>> = {
  lab: () => {
    const kit = new Kit().slab(36, 24);
    // Two floors with white panels on a dark foot, and joints between the panels.
    kit.box([-1, 0, -2], [28, 0.6, 13], 'dark').box([-1, 0.6, -2], [28, 7.4, 13], 'white');
    for (let x = -15; x <= 13; x += 2.8) kit.box([x, 0.6, 4.52], [0.06, 7.4, 0.06], 'sheet');
    for (let z = -8.5; z <= 4.5; z += 2.6)
      for (const x of [-15, 13]) kit.box([x, 0.6, z], [0.08, 7.4, 0.06], 'sheet');
    kit.box([-1, 8, -2], [28.8, 0.5, 13.8], 'dark').box([-1, 8.5, -2], [27.6, 0.25, 12.6], 'sheet');
    kit.windows(-14, 4.4, 1.3, 4.55, 2.1).windows(-14, 4.4, 5, 4.55, 1.9);
    // The stairs in the blue tower, with the door and a roof over it.
    kit.box([9, 0, 4.4], [7, 9.8, 4.6], 'blue').box([9, 9.8, 4.4], [7.4, 0.35, 5], 'dark');
    kit.windows(6.4, 11.6, 4, 6.75, 4.6);
    kit
      .box([9, 0.1, 6.72], [3.4, 2.7, 0.12], 'glass')
      .box([9, 0.1, 6.76], [0.1, 2.7, 0.14], 'dark');
    kit.box([9, 0.2, 6.75], [2.9, 2.4, 0.1], 'room', 0.02, 0.32);
    kit.box([9, 3, 7.9], [5, 0.22, 2.6], 'dark');
    for (const x of [6.8, 11.2]) kit.tube([x, 0, 8.9], 0.07, 3, 'steel');
    // What a lab needs on its roof: air, and a lot of it.
    for (const x of [-12, -9.6, -7.2]) kit.tube([x, 8.7, -4], 0.45, 2.3, 'steel');
    for (const x of [-12, -9.6, -7.2]) kit.tube([x, 11, -4], 0.62, 0.25, 'dark');
    kit.box([-1, 8.7, -5], [6, 1.7, 3], 'sheet').box([-1, 10.4, -5], [5, 0.16, 2.2], 'dark');
    kit.tube([-4.6, 9.3, -4.6], 0.32, 6, 'steel', true).box([6, 8.7, -6], [2.4, 1.2, 2.4], 'sheet');
    for (const z of [-7.8, 3.8]) kit.box([-1, 9.5, z], [27, 0.06, 0.06], 'steel');
    for (let x = -14.4; x <= 12.6; x += 3)
      for (const z of [-7.8, 3.8]) kit.box([x, 8.6, z], [0.06, 0.95, 0.06], 'steel');
    // Gas tanks behind a low wall, a hedge and somewhere to lock a bicycle.
    kit.box([15.6, 0, -4], [0.25, 1.6, 7], 'concrete');
    for (const z of [-6, -3.6]) kit.tube([14.3, 0.4, z], 0.8, 4.2, 'white');
    kit.box([-9.5, 0, 6.6], [10, 0.9, 1], 'hedge').box([1, 0, 6.6], [6, 0.9, 1], 'hedge');
    for (const x of [14, 15, 16]) kit.box([x, 0.06, 8.4], [0.06, 0.8, 1], 'steel');
    return kit.box([-3.8, 0.06, 8.6], [2, 0.45, 0.5], 'wood');
  },
  tests: () => {
    const kit = new Kit().slab(40, 26);
    kit.box([-7, 0, -3], [16, 14, 15], 'sheet').box([-7, 14, -3], [16.6, 0.6, 15.6], 'dark');
    kit.ribs(-14.6, 0.6, 0.4, 4.56, 13.4, 'sheet').box([-7, 0, 4.7], [8, 9, 0.3], 'blue');
    kit.box([8, 0, -5], [14, 5, 11], 'white').box([8, 5, -5], [14.4, 0.5, 11.4], 'dark');
    kit.windows(2.6, 13.6, 1.6, 0.55, 1.7);
    // The vessel that all air is pumped out of.
    kit.tube([9.5, 3.1, 6.4], 2.4, 9, 'white', true);
    for (const x of [6.5, 12.5]) kit.box([x, 0, 6.4], [0.8, 1.4, 3.6], 'dark');
    for (const x of [5, 14])
      kit.add(new SphereGeometry(2.4, 20, 12).scale(0.35, 1, 1).translate(x, 3.1, 6.4), 'white');
    return kit;
  },
  warehouse: () => {
    const kit = new Kit().slab(38, 28);
    kit.box([0, 0, -3], [30, 6.4, 18], 'sand').ribs(-14.6, 14.6, 0.3, 6.05, 6, 'sand');
    kit.gable(6.4, 30, 18, 1.9, 'roof');
    for (const x of [-9, 0, 9]) {
      kit.box([x, 0.3, 6.2], [4.6, 4.4, 0.25], 'white').box([x, 4.7, 6.7], [5.2, 0.2, 1.4], 'dark');
      for (let y = 1; y < 4.5; y += 0.7) kit.box([x, y, 6.36], [4.6, 0.06, 0.06], 'sheet');
    }
    for (const [x, z] of [
      [-14, 9.4],
      [-12.4, 9.6],
      [13.5, 9.2],
    ] as const)
      kit.box([x, 0.1, z], [1.3, 1.2, 1.1], 'wood').box([x, 1.35, z], [1.1, 0.9, 1], 'wood');
    return kit;
  },
  control: () => {
    const kit = new Kit().slab(34, 24);
    kit.box([0, 0, -2], [24, 4.6, 14], 'concrete').box([1.5, 4.6, -2], [27, 4.4, 15.5], 'white');
    kit.box([1.5, 9, -2], [27.6, 0.6, 16.1], 'dark');
    kit.windows(-11, 14, 5.4, 5.8, 2.7).windows(-10, 3, 0.8, 5.05, 2.6);
    kit.box([8, 0, 5.2], [4, 3, 0.3], 'blue').tube([-6, 9.6, -4], 0.35, 1.6, 'steel');
    kit.dish([-6, 11.4, -4], 2.9);
    kit.tube([9, 9.6, -5], 0.1, 6, 'steel').tube([11, 9.6, -5], 0.07, 4.4, 'steel');
    return kit;
  },
  station: () => {
    const kit = new Kit().slab(34, 26);
    kit
      .tube([4, 0, -2], 2.6, 4, 'concrete')
      .tube([4, 4, -2], 1.5, 4.6, 'white')
      .dish([4, 9.4, -2.6], 8.4);
    return kit
      .box([-10, 0, 3], [8, 3.4, 6], 'white')
      .box([-10, 3.4, 3], [8.5, 0.4, 6.5], 'dark')
      .windows(-13, -8.4, 1.1, 6.05, 1.3);
  },
};

/** How many pictures of growth a building site has. */
export const STAGES = 5;

/** Steel frame, floors and a crane. More of it stands with every stage, from 1 to STAGES. */
function site(stage: number): Kit {
  const kit = new Kit().slab(34, 24);
  const [w, d, floor] = [22, 14, 3];
  const floors = Math.max(1, Math.min(3, stage));
  for (let level = 0; level < floors; level++) {
    const y = level * floor;
    for (let x = 0; x <= 4; x++)
      for (let z = 0; z <= 2; z++)
        kit.box([(x / 4 - 0.5) * w, y, (z / 2 - 0.5) * d - 2], [0.3, floor, 0.3], 'steel');
    for (let z = 0; z <= 2; z++)
      kit.box([0, y + floor - 0.3, (z / 2 - 0.5) * d - 2], [w, 0.3, 0.2], 'steel');
    for (let x = 0; x <= 4; x++)
      kit.box([(x / 4 - 0.5) * w, y + floor - 0.3, -2], [0.2, 0.3, d], 'steel');
    if (level + 1 < stage) kit.box([0, y + floor, -2], [w + 0.4, 0.22, d + 0.4], 'concrete', 0.8);
  }
  // Walls follow once the frame stands.
  if (stage > 3) kit.box([0, 0.2, -2], [w - 0.2, floor * 1.9, d - 0.2], 'concrete', 0.7);
  if (stage > 4) kit.windows(-10, 10, 1, 5.05, 1.6).windows(-10, 10, 4, 5.05, 1.6);
  // The crane.
  const [cx, cz, high] = [15, -6, 21];
  for (const [x, z] of [
    [-0.6, -0.6],
    [0.6, -0.6],
    [-0.6, 0.6],
    [0.6, 0.6],
  ] as const)
    kit.box([cx + x, 0, cz + z], [0.16, high, 0.16], 'yellow');
  for (let y = 1; y < high; y += 1.6) kit.box([cx, y, cz], [1.3, 0.1, 1.3], 'yellow');
  kit
    .box([cx - 8, high, cz], [28, 0.5, 0.6], 'yellow')
    .box([cx + 6, high - 1.2, cz], [2.4, 1.6, 1.3], 'concrete');
  kit
    .box([cx, high - 2, cz + 1], [1.3, 1.8, 1.3], 'white')
    .box([cx - 12, 9, cz], [0.05, high - 9, 0.05], 'dark');
  // What lies around.
  for (const [x, z] of [
    [-14, 8],
    [-11.6, 8.4],
    [12, 8],
  ] as const)
    kit.box([x, 0.06, z], [1.9, 0.9, 1.1], 'wood');
  kit.box([4, 0.06, 9], [7, 0.4, 0.8], 'steel');
  return kit;
}

const made = new Map<string, Mesh>();
function once(name: string, make: () => Kit): Mesh {
  let mesh = made.get(name);
  if (!mesh) made.set(name, (mesh = make().mesh(name)));
  // Copies share the shape and the material.
  return mesh.clone();
}

export const buildingSite = (stage: number): Mesh =>
  once(`site ${String(stage)}`, () => site(stage));

/** Null for buildings that have a finished model. */
export function plainBuilding(kind: BuildingKind): Mesh | null {
  const make = MODELS[kind];
  return make ? once(kind, make) : null;
}
