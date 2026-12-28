import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { craftMaterial, loadFolds } from '../craftMaterials.ts';
import { loadModel } from '../land/load.ts';

/**
 * The player's satellite, piece by piece. The workshop and the flight both build it from here, so
 * what flies is exactly what was built. Lengths in m, from the middle of its foot; the front looks
 * along x, and the wings go out along z.
 */

/** What is cut out of the finished model. Everything else on it is made here, part by part. */
type Cut = 'body' | 'tracker' | 'rest';

function partAt({ x, y, z }: Vector3): Cut {
  if (y > 1.12 && x < -0.24 && z < -0.2 && Math.abs(x) < 0.55) return 'tracker';
  if (y > 1.14 || (y > 1.1 && Math.abs(x) > 0.6)) return 'rest';
  if (x > 0.565 && y < 0.55 && y > 0.12 && z > -0.5 && z < -0.05) return 'rest';
  return 'body';
}

/** Cuts a mesh into the parts that its triangles belong to. */
function split(mesh: Mesh, partOf: (middle: Vector3) => Cut): Map<Cut, BufferGeometry> {
  mesh.updateWorldMatrix(true, false);
  const shape = (
    mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
  ).applyMatrix4(mesh.matrixWorld);
  // The model packs its colours in bytes. What is made here has them in full.
  const packed = shape.getAttribute('color');
  const colors = new Float32Array(packed.count * 3);
  for (let i = 0; i < packed.count; i++)
    colors.set([packed.getX(i), packed.getY(i), packed.getZ(i)], i * 3);
  shape.setAttribute('color', new BufferAttribute(colors, 3));
  const at = shape.getAttribute('position');
  const lists = new Map<Cut, number[]>();
  const [corner, middle] = [new Vector3(), new Vector3()];
  for (let i = 0; i < at.count; i += 3) {
    middle.set(0, 0, 0);
    for (let k = 0; k < 3; k++)
      middle.addScaledVector(corner.fromBufferAttribute(at, i + k), 1 / 3);
    const name = partOf(middle);
    const list = lists.get(name) ?? [];
    list.push(i, i + 1, i + 2);
    lists.set(name, list);
  }
  return new Map(
    [...lists].map(([name, list]) => [name, shape.clone().setIndex(list).toNonIndexed()]),
  );
}

const paint = (geometry: BufferGeometry, color = 0xffffff): BufferGeometry => {
  const count = geometry.getAttribute('position').count;
  const { r, g, b } = new Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry.index ? geometry.toNonIndexed() : geometry;
};

type Point = readonly [x: number, y: number, z: number];
const box = (size: Point, at: Point, color?: number) =>
  paint(new BoxGeometry(...size).translate(...at), color);
const ball = (r: number, at: Point, color?: number) =>
  paint(new SphereGeometry(r, 24, 16).translate(...at), color);
const UP = new Vector3(0, 1, 0);
/** A round bar from one point to another. */
function bar(from: Point, to: Point, r: number, r2 = r, color?: number, sides = 14) {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const way = b.clone().sub(a);
  const turn = new Matrix4().compose(
    a.clone().add(b).multiplyScalar(0.5),
    new Quaternion().setFromUnitVectors(UP, way.clone().normalize()),
    new Vector3(1, 1, 1),
  );
  return paint(new CylinderGeometry(r2, r, way.length(), sides).applyMatrix4(turn), color);
}
const ring = (r: number, thick: number, at: Point, turn: Point = [0, 0, 0], color?: number) =>
  paint(
    new TorusGeometry(r, thick, 10, 36)
      .rotateX(turn[0])
      .rotateY(turn[1])
      .rotateZ(turn[2])
      .translate(...at),
    color,
  );
const lathe = (points: readonly (readonly [r: number, y: number])[], at: Point) =>
  paint(
    new LatheGeometry(
      points.map(([r, y]) => new Vector2(r, y)),
      40,
    ).translate(...at),
  );

/** An open tube along x, seen from inside and outside. */
const tube = (from: number, to: number, r: number, r2: number, y: number, z: number) =>
  paint(
    new LatheGeometry(
      [
        [r, from],
        [r2, to],
        [r2 - 0.012, to],
        [r - 0.012, from],
      ].map(([radius, at]) => new Vector2(radius, at)),
      44,
    )
      .rotateZ(-Math.PI / 2)
      .translate(0, y, z),
  );

const AMBER = 0xffa51e;
const NAVY = 0x1d3f74;
const GREEN = 0x3fd08c;
const RED = 0xd8432f;

/** The open bay for the battery, in the lower half of the front. */
const BAY = { x: 0.56, y: 0.33, z: 0.29, wide: 0.44, high: 0.44, deep: 0.12 } as const;

/** What pink paint covers when a sweet company pays for it. */
const PAINTED = ['craft paint', 'calm silver foil', 'calm gold foil'] as const;

type Look =
  | 'gold foil'
  | 'silver foil'
  | 'calm silver foil'
  | 'calm pink'
  | 'calm gold foil'
  | 'craft paint'
  | 'carbon'
  | 'steel'
  | 'bell'
  | 'glass'
  | 'solar cells';
type Shapes = Partial<Record<Look, BufferGeometry[]>>;

const { x: bx, y: by, z: bz, wide, high, deep } = BAY;
/** One cell of a battery with its two contacts. */
const cell = (z: number, width: number, height: number): BufferGeometry[] => [
  box([0.1, height, width], [bx + 0.055, by - 0.17 + height / 2, z], NAVY),
  box([0.104, 0.05, width + 0.004], [bx + 0.055, by - 0.17 + height * 0.62, z], AMBER),
  box([0.02, 0.03, 0.025], [bx + 0.07, by - 0.155 + height, z - width / 4], RED),
  box([0.02, 0.03, 0.025], [bx + 0.07, by - 0.155 + height, z + width / 4], 0x9fb0c4),
];
const receiver = (z: number, color: number): Shapes => ({
  'craft paint': [
    box([0.13, 0.3, 0.2], [0.625, 0.78, z]),
    box([0.004, 0.06, 0.14], [0.692, 0.86, z], color),
  ],
  steel: [-0.06, 0.06].map((side) =>
    bar([0.69, 0.74, z + side], [1.3, 0.74 + side, z + side * 3.2], 0.011),
  ),
});
const join = (...lists: Shapes[]): Shapes => {
  const all: Shapes = {};
  for (const list of lists)
    for (const [look, shapes] of Object.entries(list) as [Look, BufferGeometry[]][])
      (all[look] ??= []).push(...shapes);
  return all;
};

/** A white plate that gives off heat, screwed to the foil on the front or the back. */
const cooler = (front: 1 | -1, z: number, y: number, width: number, height: number): Shapes => ({
  'craft paint': [
    box([0.022, height, width], [front * 0.568, y, z], 0xf4f6f8),
    ...Array.from({ length: Math.round(height / 0.055) - 1 }, (_, i) =>
      box(
        [0.004, 0.006, width - 0.07],
        [front * 0.58, y - height / 2 + (i + 1) * 0.055, z],
        0x9aa6b5,
      ),
    ),
  ],
  steel: [
    ...[-1, 1].map((side) =>
      box([0.028, 0.012, width + 0.024], [front * 0.566, y + (side * (height + 0.012)) / 2, z]),
    ),
    ...[-1, 1].map((side) =>
      box([0.028, height, 0.012], [front * 0.566, y, z + (side * (width + 0.012)) / 2]),
    ),
    ...[-1, 1].flatMap((a) =>
      [-1, 1].map((b) => {
        const at = [y + a * (height / 2 - 0.022), z + b * (width / 2 - 0.022)] as const;
        return bar([front * 0.57, ...at], [front * 0.586, ...at], 0.009, 0.009, undefined, 8);
      }),
    ),
  ],
});
/** What is screwed to the foil of every body: cooling plates, and plates that hold the wings. */
const FITTINGS: Shapes = join(cooler(1, -0.23, 0.85, 0.42, 0.33), cooler(-1, 0, 0.86, 0.84, 0.33), {
  steel: [-1, 1].flatMap((side) => [
    box([0.2, 0.24, 0.016], [0, 0.58, side * 0.566]),
    ...[-0.08, 0.08].flatMap((x) =>
      [-0.09, 0.09].map((y) =>
        bar([x, 0.58 + y, side * 0.57], [x, 0.58 + y, side * 0.584], 0.012, 0.012, undefined, 8),
      ),
    ),
  ]),
});

/** A point on the wire of the spring antenna, twelve for every turn. */
const coil = (i: number): [number, number, number] => {
  const turn = (i / 12) * Math.PI * 2;
  const r = 0.15 - i * 0.0008;
  return [Math.cos(turn) * r, 1.26 + i * 0.0105, Math.sin(turn) * r];
};

/** The parts that the model does not have. */
const SHAPES: Readonly<Record<string, () => Shapes>> = {
  'rod-antenna': () => ({
    steel: [-1, 1].flatMap((x) =>
      [-1, 1].map((z) =>
        bar([x * 0.44, 1.18, z * 0.44], [x * 0.78, 1.95, z * 0.6], 0.013, 0.007, undefined, 10),
      ),
    ),
    'craft paint': [-1, 1].flatMap((x) =>
      [-1, 1].flatMap((z) => [
        bar([x * 0.44, 1.12, z * 0.44], [x * 0.46, 1.23, z * 0.45], 0.035, 0.026),
        ball(0.024, [x * 0.785, 1.96, z * 0.602], AMBER),
      ]),
    ),
  }),
  'strong-antenna': () => {
    // The dish leans towards the front, so that everybody sees into it.
    const lean = new Matrix4()
      .makeTranslation(0.04, 1.4, 0)
      .multiply(new Matrix4().makeRotationZ(-0.62));
    const leaning = (shapes: BufferGeometry[]) => shapes.map((shape) => shape.applyMatrix4(lean));
    const bowl = Array.from({ length: 13 }, (_, i) => {
      const r = (i / 12) * 0.5;
      return [r, r * r * 0.72] as const;
    });
    return {
      'craft paint': [
        ...leaning([
          lathe(bowl, [0, 0.02, 0]),
          lathe(
            bowl.toReversed().map(([radius, y]) => [radius, y - 0.012]),
            [0, 0.02, 0],
          ),
          paint(new CylinderGeometry(0.05, 0.035, 0.09, 20).translate(0, 0.44, 0), AMBER),
        ]),
        bar([0, 1.12, 0], [0, 1.2, 0], 0.15, 0.12),
      ],
      steel: [
        ...leaning([
          ring(0.5, 0.012, [0, 0.2, 0], [Math.PI / 2, 0, 0]),
          ...[0, 2.094, 4.189].map((turn) =>
            bar(
              [Math.cos(turn) * 0.42, 0.15, Math.sin(turn) * 0.42],
              [Math.cos(turn) * 0.03, 0.42, Math.sin(turn) * 0.03],
              0.009,
            ),
          ),
        ]),
        bar([0, 1.18, 0], [0.03, 1.41, 0], 0.05),
        ball(0.07, [0.03, 1.39, 0]),
      ],
    };
  },
  'earth-camera': () => ({
    'craft paint': [
      box([0.2, 0.36, 0.36], [0.66, 0.34, -0.29]),
      box([0.004, 0.035, 0.2], [0.762, 0.48, -0.29], AMBER),
      paint(
        new CylinderGeometry(0.152, 0.152, 0.05, 40, 1, true)
          .rotateZ(-Math.PI / 2)
          .translate(1.0, 0.32, -0.29),
        AMBER,
      ),
    ],
    carbon: [
      tube(0.75, 1.09, 0.13, 0.15, 0.32, -0.29),
      paint(
        new CylinderGeometry(0.13, 0.13, 0.02, 40)
          .rotateZ(-Math.PI / 2)
          .translate(0.97, 0.32, -0.29),
      ),
    ],
    steel: [ring(0.15, 0.011, [1.09, 0.32, -0.29], [0, Math.PI / 2, 0])],
    glass: [
      paint(new SphereGeometry(0.128, 32, 16).scale(0.35, 1, 1).translate(0.99, 0.32, -0.29)),
    ],
  }),
  // A coil on its tin, with the lid still hanging on it like the lid of a jack-in-the-box.
  'spring-antenna': () => ({
    steel: Array.from({ length: 72 }, (_, i) =>
      bar(coil(i), coil(i + 1), 0.012, 0.012, undefined, 6),
    ),
    'craft paint': [
      bar([0, 1.1, 0], [0, 1.27, 0], 0.21, 0.21, 0xe9dfc8),
      bar([0, 1.16, 0], [0, 1.2, 0], 0.215, 0.215, AMBER),
      bar([0.27, 1.13, 0], [0.31, 1.45, 0], 0.012),
      bar([0.24, 1.3, 0], [0.265, 1.295, 0], 0.18, 0.18, AMBER),
      ball(0.04, [0.092, 2.04, 0], AMBER),
    ],
  }),
  // Flat silver pouches, side by side like books, with a strap that they strain against.
  'pouch-battery': () => ({
    'calm silver foil': [-0.12, -0.04, 0.04, 0.12].map((z) =>
      paint(
        new SphereGeometry(1, 20, 14)
          .scale(0.055, 0.14, 0.046)
          .translate(bx + 0.065, by - 0.03, bz + z),
      ),
    ),
    'craft paint': [
      box([0.1, 0.03, 0.36], [bx + 0.06, by - 0.175, bz], NAVY),
      box([0.125, 0.03, 0.34], [bx + 0.065, by - 0.03, bz], AMBER),
      ...[-0.12, -0.04, 0.04, 0.12].flatMap((z) => [
        box([0.02, 0.045, 0.014], [bx + 0.065, by + 0.12, bz + z - 0.012], RED),
        box([0.02, 0.045, 0.014], [bx + 0.065, by + 0.12, bz + z + 0.012], 0x9fb0c4),
      ]),
    ],
  }),
  'small-battery': () => ({ 'craft paint': cell(bz, 0.13, 0.2) }),
  'large-battery': () => ({
    'craft paint': [-0.135, 0, 0.135].flatMap((z) => cell(bz + z, 0.125, 0.32)),
  }),
  'wide-camera': () => ({
    'craft paint': [
      box([0.16, 0.24, 0.26], [0.64, 0.34, -0.29]),
      box([0.004, 0.03, 0.1], [0.722, 0.425, -0.35], RED),
    ],
    carbon: [
      tube(0.72, 0.82, 0.095, 0.125, 0.33, -0.29),
      paint(
        new CylinderGeometry(0.09, 0.09, 0.02, 32)
          .rotateZ(-Math.PI / 2)
          .translate(0.725, 0.33, -0.29),
      ),
    ],
    steel: [ring(0.126, 0.012, [0.82, 0.33, -0.29], [0, Math.PI / 2, 0])],
    glass: [
      paint(new SphereGeometry(0.088, 24, 12).scale(0.55, 1, 1).translate(0.745, 0.33, -0.29)),
    ],
  }),
  'ship-receiver': () => receiver(0, AMBER),
  'double-receiver': () => join(receiver(-0.14, GREEN), receiver(0.14, GREEN)),
  'grapple-arm': () => ({
    'craft paint': [
      paint(
        new CylinderGeometry(0.13, 0.15, 0.12, 32).rotateZ(-Math.PI / 2).translate(0.62, 0.82, 0),
      ),
      bar([0.72, 0.84, 0], [1.02, 1.12, 0], 0.045),
      bar([1.02, 1.12, 0], [1.36, 0.8, 0], 0.036),
      bar([0.8, 0.915, 0], [0.88, 0.99, 0], 0.049, 0.049, AMBER),
    ],
    steel: [
      ball(0.07, [0.7, 0.83, 0]),
      ball(0.062, [1.02, 1.12, 0]),
      ball(0.05, [1.36, 0.8, 0]),
      ...[0, 2.094, 4.189].flatMap((turn) => {
        const [y, z] = [Math.cos(turn), Math.sin(turn)];
        return [
          bar([1.38, 0.78, 0], [1.47, 0.72 + y * 0.12, z * 0.12], 0.016),
          bar([1.47, 0.72 + y * 0.12, z * 0.12], [1.6, 0.66 + y * 0.04, z * 0.04], 0.016, 0.006),
        ];
      }),
    ],
  }),
  'catch-net': () => ({
    'craft paint': [
      paint(
        new CylinderGeometry(0.15, 0.15, 0.2, 36).rotateZ(-Math.PI / 2).translate(0.66, 0.82, 0),
      ),
      paint(
        new CylinderGeometry(0.153, 0.153, 0.04, 36).rotateZ(-Math.PI / 2).translate(0.7, 0.82, 0),
        AMBER,
      ),
    ],
    steel: [
      ...Array.from({ length: 12 }, (_, i) => {
        const [y, z] = [Math.cos(i * 0.5236), Math.sin(i * 0.5236)];
        return bar(
          [0.76, 0.82 + y * 0.09, z * 0.09],
          [1.12, 0.82 + y * 0.32, z * 0.32],
          0.006,
          0.006,
          undefined,
          6,
        );
      }),
      ...[0.15, 0.21, 0.265, 0.32].map((r, i) =>
        ring(r, 0.006, [0.85 + i * 0.09, 0.82, 0], [0, Math.PI / 2, 0]),
      ),
    ],
  }),
  'cold-gas-jets': () => ({
    steel: [-1, 1].flatMap((x) =>
      [-1, 1].flatMap((z) => [
        bar([x * 0.4, 0.06, z * 0.4], [x * 0.4, -0.08, z * 0.4], 0.035),
        bar([x * 0.4, -0.06, z * 0.4], [x * 0.4, -0.2, z * 0.4], 0.075, 0.02),
      ]),
    ),
    'craft paint': [
      box([0.86, 0.05, 0.05], [0, -0.03, 0.4], AMBER),
      box([0.86, 0.05, 0.05], [0, -0.03, -0.4], AMBER),
    ],
  }),
  'small-thruster': () => ({
    bell: [
      lathe(
        [
          [0.2, -0.42],
          [0.188, -0.34],
          [0.16, -0.24],
          [0.12, -0.15],
          [0.06, -0.07],
          [0.05, -0.04],
          [0.09, 0],
          [0.1, 0.06],
        ],
        [0, 0, 0],
      ),
      lathe(
        [
          [0.05, -0.05],
          [0.112, -0.16],
          [0.152, -0.25],
          [0.18, -0.34],
          [0.193, -0.42],
        ],
        [0, 0, 0],
      ),
    ],
    steel: [
      ring(0.13, 0.018, [0, -0.17, 0], [Math.PI / 2, 0, 0]),
      bar([0.13, -0.17, 0], [0.24, 0.02, 0], 0.016),
    ],
  }),
  'small-tank': () => ({
    'calm gold foil': [ball(0.17, [-0.74, 0.32, 0])],
    steel: [ring(0.174, 0.014, [-0.74, 0.32, 0]), bar([-0.74, 0.14, 0], [-0.56, 0.1, 0], 0.014)],
  }),
  'large-tank': () => ({
    'calm gold foil': [
      paint(new SphereGeometry(0.21, 28, 16).translate(-0.79, 0.35, -0.24)),
      paint(new SphereGeometry(0.21, 28, 16).translate(-0.79, 0.35, 0.24)),
      paint(
        new CylinderGeometry(0.21, 0.21, 0.48, 32, 1, true)
          .rotateX(Math.PI / 2)
          .translate(-0.79, 0.35, 0),
      ),
    ],
    steel: [-0.18, 0.18].map((z) => ring(0.214, 0.015, [-0.79, 0.35, z])),
  }),
  // Two old computers with a cable between them, so that they can argue.
  'twin-computer': () => ({
    'craft paint': [0.13, 0.43].flatMap((z, i) => [
      box([0.13, 0.3, 0.22], [-0.625, 0.86, z], 0xe9dfc8),
      box([0.004, 0.1, 0.15], [-0.692, 0.925, z], NAVY),
      box([0.008, 0.03, 0.03], [-0.692, 0.79, z - 0.05], i ? AMBER : GREEN),
      box([0.008, 0.018, 0.07], [-0.692, 0.79, z + 0.04], 0x59687f),
    ]),
    steel: [
      bar([-0.64, 1.0, 0.13], [-0.64, 1.07, 0.2], 0.013),
      bar([-0.64, 1.07, 0.2], [-0.64, 1.07, 0.36], 0.013),
      bar([-0.64, 1.07, 0.36], [-0.64, 1.0, 0.43], 0.013),
    ],
  }),
  // The coils of a toaster on a board, on the side that stays free.
  'electric-heater': () => ({
    'craft paint': [
      box([0.05, 0.34, 0.42], [-0.59, 0.78, -0.25], 0x39465c),
      box([0.07, 0.05, 0.44], [-0.6, 0.97, -0.25], AMBER),
      ...[-0.12, -0.04, 0.04, 0.12].map((y) =>
        bar([-0.635, 0.78 + y, -0.42], [-0.635, 0.78 + y, -0.08], 0.02, 0.02, RED),
      ),
    ],
    steel: [-0.42, -0.08].map((z) => box([0.05, 0.31, 0.02], [-0.63, 0.78, z])),
  }),
  'reliable-computer': () => ({
    'craft paint': [
      box([0.12, 0.3, 0.36], [-0.62, 0.86, 0.28], 0x39465c),
      ...Array.from({ length: 7 }, (_, i) =>
        box([0.03, 0.26, 0.018], [-0.695, 0.86, 0.15 + i * 0.043], 0x59687f),
      ),
      box([0.006, 0.025, 0.16], [-0.683, 1.0, 0.28], GREEN),
    ],
  }),
};

/** Parts that are cut from the model. */
const CUTS: Readonly<Record<string, Cut>> = { 'star-tracker': 'tracker' };
const PANELS: Readonly<Record<string, number>> = {
  'fixed-panels': 1,
  'long-panels': 2,
  'folding-panel': 3,
};
/** Wings in one long piece: only the hinge at the satellite opens. */
const STIFF = new Set(['long-panels']);

/** A part as things that can be put into a scene. */
export interface PartModel {
  readonly object: Group;
  /** The hinges of each wing, from the satellite outwards. */
  readonly wings: readonly (readonly Object3D[])[];
}
export interface BodyModel {
  readonly object: Group;
  /** Hides the battery in flight. In the workshop it stands open. */
  readonly door: Object3D;
}

const smooth = (x: number) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};
/** Folded, the panels lie on each other like a letter. `out` says how far each hinge is open. */
export function openWings(
  wings: PartModel['wings'],
  out: (hinge: number, wing: number) => number,
  turned = Math.PI * 0.97,
): void {
  for (const [wing, chain] of wings.entries())
    chain.forEach((hinge, k) => {
      hinge.rotation.x =
        (1 - smooth(out(k, wing))) * (k === 0 ? -Math.PI / 2 : k % 2 === 1 ? turned : -turned);
    });
}

let kit: Promise<SatelliteKit> | null = null;
/** Everything is loaded once, and everybody who shows a satellite shares it. */
export function loadSatellite(): Promise<SatelliteKit> {
  kit ??= Promise.all([loadModel('satellite'), loadFolds()]).then(
    ([model, folds]) => new SatelliteKit(model, folds),
  );
  return kit;
}

export class SatelliteKit {
  readonly folds: Texture;
  readonly #materials = new Map<Look, MeshStandardMaterial>();
  readonly #cuts = new Map<Cut, Shapes>();
  /** One mesh for each material of a part, so that a whole satellite takes few draw calls. */
  readonly #merged = new Map<string, [Look, BufferGeometry][]>();
  /** The patch of the job on the client's crate. */
  readonly #patch = new MeshBasicMaterial({ transparent: true, toneMapped: true, visible: false });

  constructor(model: Object3D, folds: Texture) {
    this.folds = folds;
    model.updateMatrixWorld(true);
    model.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const name = (part.material as { name: string }).name.replace(/\.\d+$/, '');
      const look = (name === 'silver foil' ? 'calm silver foil' : name) as Look;
      for (const [cut, shape] of split(part, partAt)) {
        const shapes = this.#cuts.get(cut) ?? {};
        (shapes[look] ??= []).push(shape);
        this.#cuts.set(cut, shapes);
      }
    });
  }

  material(look: Look): MeshStandardMaterial {
    let found = this.#materials.get(look);
    if (!found) this.#materials.set(look, (found = craftMaterial(look, this.folds)));
    return found;
  }

  #meshes(key: string, shapes: () => Shapes): Mesh[] {
    let merged = this.#merged.get(key);
    if (!merged) {
      merged = (Object.entries(shapes()) as [Look, BufferGeometry[]][]).map(([look, list]) => {
        for (const shape of list)
          for (const name of Object.keys(shape.attributes))
            if (!['position', 'normal', 'color'].includes(name)) shape.deleteAttribute(name);
        for (const shape of list) if (!shape.getAttribute('color')) paint(shape);
        return [look, mergeGeometries(list)];
      });
      this.#merged.set(key, merged);
    }
    return merged.map(([look, shape]) => {
      const mesh = new Mesh(shape, this.material(look));
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }

  /** One part, in its place on the satellite. */
  part(key: string): PartModel {
    const object = new Group();
    const panels = PANELS[key];
    if (panels !== undefined) {
      const wings = this.#addWings(object, panels);
      return { object, wings: STIFF.has(key) ? wings.map((chain) => chain.slice(0, 1)) : wings };
    }
    const cut = CUTS[key];
    const shapes = cut ? () => this.#cuts.get(cut) ?? {} : SHAPES[key];
    if (shapes) object.add(...this.#meshes(key, shapes));
    return { object, wings: [] };
  }

  /**
   * The empty body: gold foil with a white cooling plate on the front and on the back. Insulating
   * foil makes it silver, and the light frame shows its black bones.
   */
  body(key: string, foil: boolean, pink = false): BodyModel {
    const object = new Group();
    const meshes = this.#meshes('body', () => join(this.#cuts.get('body') ?? {}, FITTINGS));
    if (!foil)
      for (const mesh of meshes)
        if (mesh.material === this.material('calm silver foil'))
          mesh.material = this.material('calm gold foil');
    if (pink)
      for (const mesh of meshes)
        if (PAINTED.some((look) => mesh.material === this.material(look)))
          mesh.material = this.material('calm pink');
    const x = bx + deep / 2;
    const bay = this.#meshes('bay', () => ({
      carbon: [box([0.01, high, wide], [bx + 0.006, by, bz], 0x9fb4d0)],
      'craft paint': [
        box([deep, 0.025, wide + 0.05], [x, by + high / 2, bz]),
        box([deep, 0.025, wide + 0.05], [x, by - high / 2, bz]),
        box([deep, high, 0.025], [x, by, bz - wide / 2 - 0.012]),
        box([deep, high, 0.025], [x, by, bz + wide / 2 + 0.012]),
      ],
    }));
    const door = new Group();
    door.add(
      ...this.#meshes('door', () => ({
        'craft paint': [box([0.02, high + 0.025, wide + 0.05], [0, 0, -(wide + 0.05) / 2])],
        steel: [box([0.03, 0.03, 0.09], [0.02, 0, -wide + 0.02])],
      })),
    );
    door.position.set(bx + deep + 0.012, by, bz + wide / 2 + 0.025);
    const emblem = new Mesh(this.#sides, this.#emblem());
    emblem.receiveShadow = true;
    object.add(...meshes, ...bay, door, emblem);
    if (key === 'small-satellite-light')
      object.add(
        ...this.#meshes('light frame', () => {
          const [a, b, c] = [0.575, 0.03, 1.13];
          const corners = [
            [-a, -a],
            [a, -a],
            [a, a],
            [-a, a],
          ] as const;
          return {
            carbon: corners.flatMap(([px, pz], i) => {
              const [qx, qz] = corners[(i + 1) % 4] ?? [0, 0];
              return [
                bar([px, b, pz], [px, c, pz], 0.026),
                bar([px, b, pz], [qx, b, qz], 0.022),
                bar([px, c, pz], [qx, c, qz], 0.022),
              ];
            }),
            'craft paint': corners.flatMap(([px, pz]) => [
              ball(0.036, [px, b, pz], AMBER),
              ball(0.036, [px, c, pz], AMBER),
            ]),
          };
        }),
      );
    return { object, door };
  }

  /** The sign of the agency on both sides: a planet and its golden orbit, as on the flags. */
  readonly #sides = mergeGeometries(
    [0, Math.PI].map((turn) =>
      new PlaneGeometry(0.4, 0.25).translate(0.26, 0.93, 0.574).rotateY(turn),
    ),
  );
  #sign: MeshStandardMaterial | null = null;
  #emblem(): MeshStandardMaterial {
    if (this.#sign) return this.#sign;
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 200;
    const page = canvas.getContext('2d');
    if (page) {
      page.fillStyle = '#13294a';
      page.fillRect(0, 0, 320, 200);
      page.strokeStyle = '#f4f7fb';
      page.lineWidth = 5;
      page.strokeRect(9, 9, 302, 182);
      page.fillStyle = '#f4f7fb';
      page.beginPath();
      page.arc(160, 100, 42, 0, Math.PI * 2);
      page.fill();
      page.strokeStyle = '#ffb71b';
      page.lineWidth = 9;
      page.beginPath();
      // The orbit runs behind the planet and in front of it.
      page.ellipse(160, 100, 98, 32, -0.42, -0.35, Math.PI + 0.35);
      page.stroke();
    }
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 4;
    this.#sign = new MeshStandardMaterial({ map, roughness: 0.45 });
    return this.#sign;
  }

  /** What the client brings along, strapped to the front with the patch of the job on it. */
  cargo(): Group {
    const object = new Group();
    object.add(
      ...this.#meshes('cargo', () => ({
        'craft paint': [
          box([0.3, 0.48, 0.66], [0.72, 0.85, 0], 0xe9dfc8),
          ...[-0.24, 0.24].map((z) => box([0.316, 0.496, 0.045], [0.72, 0.85, z], AMBER)),
        ],
        steel: [-0.24, 0.24].map((z) => box([0.02, 0.07, 0.075], [0.885, 0.95, z])),
      })),
    );
    const patch = new Mesh(new PlaneGeometry(0.34, 0.34), this.#patch);
    patch.rotation.y = Math.PI / 2;
    patch.position.set(0.874, 0.85, 0);
    object.add(patch);
    return object;
  }

  setPatch(picture: Texture): void {
    this.#patch.map?.dispose();
    this.#patch.map = picture;
    this.#patch.visible = true;
    this.#patch.needsUpdate = true;
  }

  /** Two wings with so many panels each. */
  #addWings(object: Group, panels: number): Object3D[][] {
    return [0, Math.PI].map((side) => {
      const root = new Group();
      root.position.set(0, 0.58, 0);
      root.rotation.y = side;
      object.add(root);
      let holder: Object3D = root;
      return Array.from({ length: panels }, (_, k) => {
        const hinge = new Group();
        hinge.position.z = k ? 1.09 : 0.6;
        const shown = this.#meshes('panel', () => ({
          'solar cells': [paint(new BoxGeometry(0.036, 0.93, 0.99).translate(0, 0, 0.55))],
          'craft paint': [paint(new BoxGeometry(0.024, 0.98, 1.04).translate(0, 0, 0.55))],
          steel: [paint(new BoxGeometry(0.035, 0.05, 0.3).translate(0, 0, 0.1))],
        }));
        hinge.add(...shown);
        holder.add(hinge);
        holder = hinge;
        return hinge;
      });
    });
  }
}
