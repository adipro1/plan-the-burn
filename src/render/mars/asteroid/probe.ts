import {
  type BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  type Texture,
  Vector3,
} from 'three';
import type { Yard } from '../../moon/craft.ts';
import type { Corner, Shape } from '../../rocket/Shape.ts';
import { Jet } from '../Jet.ts';
import { stoneShape } from './Rubble.ts';

/**
 * The craft that touches an asteroid. The lower end of its arm is at y = 0 and the craft stands over
 * it. Its cells are folded up, so that no gravel hits them. Lengths in m.
 */
export interface Probe {
  readonly object: Group;
  /** The head of the arm, which turns around its joint. */
  readonly head: Group;
  readonly capsule: Group;
  /** How much lies in the head, g, and whether some of it floats out. */
  fill(grams: number, time: number): void;
  fire(power: number, time: number): void;
  dispose(): void;
}

/** Where the arm holds on, the joint of its head, and the capsule on the upper deck. */
export const DECK = 3.5;
export const JOINT = 0.2;
export const CAPSULE = [0.1, DECK + 2.02, 0] as const;
const HEAD = 0.3;
/** g that fill the head to the brim, and how many grains show them. */
const BRIM = 280;
const GRAINS = 420;
const down = (outline: readonly Corner[]): Corner[] => outline.toReversed();

function wing(s: Shape, side: number): void {
  const lean = 0.62;
  const along = (out: number, y = 0): readonly [number, number, number] => [
    0,
    DECK + 1.1 + Math.sin(lean) * out - Math.cos(lean) * y,
    side * (0.95 + Math.cos(lean) * out + Math.sin(lean) * y),
  ];
  s.bar('dull', [0, DECK + 1.1, side * 0.7], along(0.4), 0.05, 14);
  for (let i = 0; i < 2; i++) {
    const [x, y, z] = along(1.2 + i * 1.62);
    s.put(
      new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationX(-side * lean)),
      () => {
        s.box('dark', [0, 0, 0], [1.9, 0.04, 1.55], 0.008);
        for (let a = 0; a < 6; a++)
          for (let b = 0; b < 5; b++)
            s.box('blue', [-0.78 + a * 0.312, 0.026, -0.6 + b * 0.3], [0.29, 0.012, 0.278], 0.002);
      },
    );
  }
}

export function buildProbe(yard: Yard, noise: Texture): Probe {
  const object = new Group();
  object.add(
    yard.make((s) => {
      const middle = DECK + 0.95;
      s.box('foil', [0, middle, 0], [1.75, 1.7, 1.55], 0.05);
      for (const x of [-0.86, 0.86])
        for (const z of [-0.76, 0.76]) s.box('dull', [x, middle, z], [0.07, 1.78, 0.07], 0.01);
      s.box('white', [0, DECK + 0.07, 0], [1.86, 0.07, 1.66], 0.012);
      s.box('white', [0, DECK + 1.84, 0], [1.86, 0.07, 1.66], 0.012);
      for (const z of [-1, 1]) {
        s.box('white', [0.02, middle, z * 0.785], [1.1, 0.95, 0.02], 0.006);
        s.box('accent', [0.02, middle + 0.62, z * 0.79], [1.5, 0.09, 0.016], 0.004);
      }
      // Eyes and a laser look down, and measure how far the ground is.
      for (const [x, z, r] of [
        [0.62, 0.42, 0.13],
        [0.62, 0.02, 0.09],
        [-0.6, 0.45, 0.1],
      ] as const) {
        s.bar('dark', [x, DECK + 0.05, z], [x, DECK - 0.22, z], r, 24);
        s.bar('glass', [x, DECK - 0.215, z], [x, DECK - 0.23, z], r * 0.8, 20);
      }
      // The dish looks to the side, over which the Earth stands.
      s.put(
        new Matrix4()
          .makeTranslation(-0.9, middle + 0.2, 0)
          .multiply(new Matrix4().makeRotationZ(Math.PI / 2)),
        () => {
          const bowl = Array.from({ length: 9 }, (_, i): Corner => {
            const t = (i / 8) * 0.85;
            return [t, 0.05 + (t * t) / 2.4];
          });
          s.lathe('white', down(bowl).concat(bowl.map(([x, y]): Corner => [x, y - 0.03])), {
            sides: 48,
            bevel: 0.003,
          });
          s.bar('foil', [0, 0.05, 0], [0, 0.42, 0], 0.05, 14);
        },
      );
      wing(s, -1);
      wing(s, 1);
      // The arm: shoulder, a long tube with its joint in the middle, and the wrist.
      s.bar('dull', [0, DECK + 0.05, -0.12], [0, DECK + 0.05, 0.12], 0.14, 20);
      s.bar('white', [0, DECK, 0], [0, 1.9, 0], 0.055, 20);
      s.bar('accent', [0, 2.6, 0], [0, 2.72, 0], 0.058, 20);
      s.bar('dull', [0, 1.88, -0.1], [0, 1.88, 0.1], 0.085, 20);
      s.bar('white', [0, 1.88, 0], [0, JOINT + 0.02, 0], 0.045, 20);
      s.bar('dull', [0, JOINT, -0.075], [0, JOINT, 0.075], 0.06, 18);
      for (const x of [-0.62, 0.62])
        for (const z of [-0.6, 0.6])
          s.at(x * 1.1, DECK, z * 1.1, () => {
            s.lathe('bell', [
              [0.08, -0.15],
              [0.05, -0.02],
              [0, 0],
            ]);
          });
    }, 0.013),
  );
  const head = new Group();
  head.position.set(0, JOINT, 0);
  const [r, y] = [HEAD, -JOINT];
  head.add(
    yard.make((s) => {
      s.bar('steel', [0, 0, 0], [0, -0.05, 0], 0.042, 18);
      // A round box that is open below, with a floor of wire in the middle of it.
      s.lathe(
        'silver',
        [
          [r * 0.94, y + 0.005],
          [r, y + 0.012],
          [r, y + 0.1],
          [r * 0.93, y + 0.135],
          [0, y + 0.145],
        ],
        { sides: 72 },
      );
      s.lathe(
        'dark',
        [
          [0, y + 0.1],
          [r * 0.92, y + 0.1],
          [r * 0.94, y + 0.005],
        ],
        { sides: 72 },
      );
      s.lathe(
        'steel',
        [
          [0, y + 0.02],
          [r * 0.36, y + 0.02],
          [r * 0.38, y + 0.1],
        ],
        { sides: 48 },
      );
      s.ring(18, r * 0.66, y + 0.03, () => {
        s.box('steel', [0, 0, 0], [0.012, 0.02, r * 0.5], 0.002);
      });
      s.ring(24, r + 0.004, y + 0.055, () => {
        s.box('dull', [0, 0, 0], [0.022, 0.03, 0.01], 0.002);
      });
      s.lathe(
        'accent',
        [
          [r + 0.002, y + 0.082],
          [r + 0.006, y + 0.088],
          [r + 0.002, y + 0.094],
        ],
        { sides: 72 },
      );
    }, 0.006),
  );
  object.add(head);
  const capsule = new Group();
  capsule.position.set(...CAPSULE);
  capsule.add(
    yard.make((s) => {
      s.lathe('shield', [
        [0, -0.24],
        [0.2, -0.22],
        [0.42, -0.1],
        [0.455, -0.02],
        [0.44, 0.02],
      ]);
      s.lathe('white', [
        [0.445, 0.0],
        [0.44, 0.04],
        [0.2, 0.3],
        [0.12, 0.33],
        [0, 0.335],
      ]);
      s.lathe('accent', [
        [0.33, 0.166],
        [0.29, 0.212],
        [0.285, 0.21],
      ]);
    }, 0.01),
  );
  object.add(capsule);

  const grain: BufferGeometry = stoneShape(0, 31);
  const paint = new MeshLambertMaterial({ color: 0x565350 });
  const grains = new InstancedMesh(grain, paint, GRAINS);
  grains.frustumCulled = false;
  grains.castShadow = grains.receiveShadow = true;
  for (let i = 0; i < GRAINS; i++) grains.setColorAt(i, SHADE.setScalar(0.6 + 0.8 * lot(i, 4)));
  head.add(grains);
  const jets = [-1, 1].flatMap((x) =>
    [-1, 1].map((z) => {
      const jet = new Jet(noise, 0.07, x * 0.4 + z * 0.17, true);
      jet.mesh.position.set(x * 0.68, DECK - 0.15, z * 0.66);
      // They blow past the arm to the outside.
      jet.mesh.rotation.set(-z * 0.4, 0, x * 0.4);
      object.add(jet.mesh);
      return jet;
    }),
  );
  return {
    object,
    head,
    capsule,
    fill: (grams, time) => {
      const share = Math.min(1, grams / BRIM);
      grains.count = grams > 0 ? Math.max(3, Math.round(share * GRAINS)) : 0;
      for (let i = 0; i < grains.count; i++) {
        const [a, b, c] = [lot(i, 1), lot(i, 2), lot(i, 3)];
        const size = 0.006 + 0.017 * c ** 3;
        const out = HEAD * (0.44 + 0.43 * Math.sqrt(b));
        // They lie against the floor of wire, and tremble a little, because nothing holds them.
        const sways = 0.0015 * Math.sin(time * (0.5 + a) + i);
        AT.set(
          Math.cos(a * 6.283) * out + sways,
          y + 0.035 + (1 - lot(i, 5) * share) * 0.05,
          Math.sin(a * 6.283) * out - sways,
        );
        TURN.setFromAxisAngle(AXIS.set(b, a, c).normalize(), i + time * 0.02 * a);
        grains.setMatrixAt(i, PLACE.compose(AT, TURN, SIZE.setScalar(size)));
      }
      grains.instanceMatrix.needsUpdate = true;
    },
    fire: (power, time) => {
      for (const jet of jets) jet.set(power, time, -1e9);
    },
    dispose: () => {
      grains.dispose();
      paint.dispose();
      for (const { mesh } of jets) mesh.material.dispose();
      object.traverse((one) => {
        if (one instanceof Mesh) (one as Mesh).geometry.dispose();
      });
    },
  };
}

/** A number from 0 to 1 that belongs to one grain. */
const lot = (i: number, k: number): number => {
  const x = Math.sin(i * 91.7 + k * 37.3) * 4375.5;
  return x - Math.floor(x);
};
const SHADE = new Color();
const AT = new Vector3();
const AXIS = new Vector3();
const SIZE = new Vector3();
const TURN = new Quaternion();
const PLACE = new Matrix4();
