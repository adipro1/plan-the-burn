import {
  type BufferAttribute,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
  Vector3,
} from 'three';
import type { Yard } from '../../moon/craft.ts';
import { CLOTH_RINGS, crumple } from './cloth.ts';
import type { Corner, Shape } from '../../rocket/Shape.ts';
import { smooth } from '../voyage/Reel.ts';

/**
 * A small lander that is folded up like a parcel, with its bags around it. The ground under it is at
 * y = 0 when it lies open. Lengths in m, for the scout; the parcel of the small rover is larger.
 */
export interface Parcel {
  readonly object: Group;
  /** Radius of the whole ball while the bags are full, and how large it is compared to the scout. */
  readonly ball: number;
  readonly large: number;
  /** Opens the three petals, 0 to 1. */
  petals(share: number): void;
  /** What was inside comes up, 0 to 1. The rover rolls off its petal at the end of it. */
  rise(share: number, time: number): void;
}

/** Side of the base, and from its middle to a side. */
const SIDE = 1.35;
const INNER = SIDE / (2 * Math.sqrt(3));
const OUTER = SIDE / Math.sqrt(3);
const THICK = 0.05;
/** So far a petal turns from flat on the ground to closed, rad. */
const CLOSED = Math.PI - Math.acos(1 / 3);
const FULL = Math.PI * 2;

const down = (outline: readonly Corner[]): Corner[] => outline.toReversed();

/** A flat three-sided plate with one corner towards +z. */
function triangle(
  s: Shape,
  look: Parameters<Shape['lathe']>[0],
  r: number,
  y: number,
  high: number,
) {
  s.lathe(
    look,
    [
      [0, y],
      [r, y],
      [r, y + high],
      [0, y + high],
    ],
    { sides: 3, bevel: 0.004 },
  );
}

function petal(yard: Yard): Group {
  const group = new Group();
  group.add(
    yard.make((s) => {
      s.at(0, 0, INNER, () => {
        triangle(s, 'white', OUTER * 0.985, 0, THICK * 0.6);
        triangle(s, 'dark', OUTER * 0.93, THICK * 0.6, 0.012);
        s.lathe('accent', [
          [0, -0.006],
          [0.17, -0.006],
          [0.17, 0.002],
        ]);
      });
      // Cells, row by row, as far as the three sides leave room.
      const long = SIDE * 0.866;
      const cell = 0.118;
      for (let z = 0.13; z < long - 0.16; z += cell) {
        const wide = (SIDE * (long - z - cell / 2 - 0.05)) / long / 2 - 0.05;
        const count = Math.floor((wide * 2) / cell);
        for (let i = 0; i < count; i++)
          s.box(
            'blue',
            [(i - (count - 1) / 2) * cell, THICK * 0.6 + 0.017, z],
            [cell - 0.012, 0.01, cell - 0.012],
            0.002,
          );
      }
      for (const x of [-0.42, 0.42])
        s.bar('dull', [x - 0.09, 0.02, 0], [x + 0.09, 0.02, 0], 0.028, 14);
    }, 0.01),
  );
  return group;
}

/** The scout: a mast with little cups that turn in the wind, and a camera with two eyes. */
function weather(yard: Yard) {
  const object = new Group();
  object.add(
    yard.make((s) => {
      s.box('foil', [0, 0.1, -0.02], [0.46, 0.16, 0.36], 0.025);
      s.box('white', [0.02, 0.19, -0.04], [0.3, 0.03, 0.26], 0.006);
      s.box('accent', [0, 0.12, 0.162], [0.3, 0.035, 0.008], 0.002);
      s.bar('silver', [-0.24, 0.02, 0.16], [-0.24, 0.17, 0.16], 0.055, 20);
      s.bar('dark', [0.24, 0.02, 0.14], [0.24, 0.13, 0.14], 0.045, 18);
      s.pipe(
        'copper',
        [
          [-0.2, 0.06, 0.2],
          [0, 0.05, 0.24],
          [0.2, 0.06, 0.2],
        ],
        0.008,
      );
    }, 0.008),
  );
  const parts = [0.034, 0.026, 0.019].map((r) => {
    const one = yard.make((s) => {
      s.bar('white', [0, 0, 0], [0, 0.56, 0], r, 16);
      s.bar('dull', [0, 0.53, 0], [0, 0.57, 0], r * 1.35, 16);
    }, 0.006);
    one.position.set(-0.05, 0.2, -0.05);
    object.add(one);
    return one;
  });
  const cups = yard.make((s) => {
    s.bar('dark', [0, 0, 0], [0, 0.07, 0], 0.012, 12);
    s.ring(3, 0, 0.06, () => {
      s.bar('dull', [0, 0, 0], [0, 0, 0.13], 0.006, 8);
      s.at(0, 0, 0.15, () => {
        s.put(new Matrix4().makeRotationZ(Math.PI / 2), () => {
          s.lathe('accent', [
            [0.012, -0.034],
            [0.036, -0.012],
            [0.042, 0.02],
            [0.038, 0.02],
            [0, -0.024],
          ]);
        });
      });
    });
  }, 0.005);
  object.add(cups);
  const eyes = new Group();
  eyes.add(eyesOf(yard, 0.8));
  object.add(eyes);
  return {
    object,
    rise(share: number, time: number) {
      // One piece slides out of the other.
      const up = [smooth(0, 0.34, share), smooth(0.22, 0.6, share), smooth(0.45, 0.85, share)];
      const [a = 0, b = 0, c = 0] = up;
      const [first, second, third] = parts;
      first?.position.setY(0.2 - 0.5 * (1 - a));
      const top = 0.2 - 0.5 * (1 - a);
      second?.position.setY(top + 0.5 * b);
      third?.position.setY(top + 0.5 * b + 0.5 * c);
      const end = top + 0.5 * b + 0.5 * c + 0.57;
      cups.position.set(-0.05, end, -0.05);
      cups.rotation.y = time * 5.5 * smooth(0.7, 1, share);
      eyes.position.set(0.12, 0.2 + 0.32 * smooth(0.3, 0.7, share), 0.05);
      eyes.rotation.y = 0.75 * Math.sin(time * 0.9) * smooth(0.6, 0.8, share) + 0.4;
      for (const one of [cups, eyes, ...parts]) one.visible = share > 0.01;
    },
  };
}

/** Two eyes on a stalk that look towards +z. */
function eyesOf(yard: Yard, large: number): Group {
  return yard.make((s) => {
    s.scaled(large, () => {
      s.bar('dull', [0, -0.34, 0], [0, 0, 0], 0.016, 14);
      s.box('white', [0, 0.035, 0], [0.24, 0.1, 0.09], 0.022);
      for (const x of [-0.062, 0.062]) {
        s.bar('dark', [x, 0.04, 0.03], [x, 0.04, 0.066], 0.044, 26);
        s.bar('glass', [x, 0.04, 0.05], [x, 0.04, 0.07], 0.034, 24);
        s.bar('bright', [x + 0.012, 0.052, 0.068], [x + 0.012, 0.052, 0.0715], 0.007, 12);
      }
    });
  }, 0.005);
}

/** A rover not larger than a dog, with six wheels and a flat roof of cells. It drives towards +z. */
function littleRover(yard: Yard) {
  const object = new Group();
  const car = new Group();
  car.add(
    yard.make((s) => {
      s.box('white', [0, 0.17, 0], [0.34, 0.12, 0.5], 0.02);
      s.box('foil', [0, 0.17, 0.02], [0.35, 0.05, 0.44], 0.012);
      s.box('dark', [0, 0.25, -0.01], [0.48, 0.018, 0.62], 0.005);
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 5; j++)
          s.box('blue', [-0.174 + i * 0.116, 0.262, -0.25 + j * 0.12], [0.106, 0.008, 0.11], 0.002);
      s.box('accent', [0, 0.18, 0.252], [0.24, 0.05, 0.008], 0.002);
      s.bar('dull', [0.19, 0.25, -0.26], [0.19, 0.58, -0.26], 0.007, 8);
      for (const x of [-0.215, 0.215]) {
        s.bar('dull', [x, 0.17, 0.06], [x, 0.09, 0.2], 0.014, 10);
        s.bar('dull', [x, 0.17, 0.06], [x, 0.12, -0.1], 0.014, 10);
        s.bar('dull', [x, 0.12, -0.1], [x, 0.09, 0], 0.014, 10);
        s.bar('dull', [x, 0.12, -0.1], [x, 0.09, -0.2], 0.014, 10);
      }
    }, 0.007),
  );
  const wheel = yard.make((s) => {
    s.put(new Matrix4().makeRotationZ(Math.PI / 2), () => {
      s.lathe(
        'dull',
        [
          [0.02, -0.038],
          [0.074, -0.038],
          [0.078, 0],
          [0.074, 0.038],
          [0.02, 0.038],
        ],
        { sides: 28, bevel: 0.003 },
      );
      s.ring(14, 0.078, 0, () => {
        s.box('bright', [0, 0, 0.002], [0.006, 0.07, 0.01], 0.001);
      });
    });
  }, 0.006);
  const wheels: Object3D[] = [];
  for (const x of [-0.262, 0.262])
    for (const z of [-0.2, 0, 0.2]) {
      const one = wheel.clone();
      one.position.set(x, 0.08, z);
      car.add(one);
      wheels.push(one);
    }
  const stalk = new Group();
  stalk.position.set(0, 0.26, 0.24);
  const head = eyesOf(yard, 1);
  head.position.y = 0.34;
  stalk.add(head);
  car.add(stalk);
  object.add(car);
  return {
    object,
    rise(share: number, time: number) {
      // Its head pops up, it looks left and right, and then it goes.
      const up = smooth(0.04, 0.2, share);
      const pop = up + 0.12 * Math.sin(Math.PI * up) * (1 - up);
      stalk.rotation.x = -(1 - pop) * 1.62;
      const looks = smooth(0.2, 0.3, share) * (1 - smooth(0.6, 0.68, share));
      head.rotation.y =
        looks * 1.05 * Math.sin((share - 0.2) * 17) + 0.12 * Math.sin(time * 1.3) * (1 - looks);
      head.rotation.x = -0.1 + 0.18 * Math.sin(smooth(0.6, 0.72, share) * Math.PI);
      const gone = 0.62 * smooth(0.7, 1, share);
      car.position.set(0, 0, gone);
      for (const one of wheels) one.rotation.x = gone / 0.078;
    },
  };
}

export function buildParcel(yard: Yard, rover: boolean): Parcel {
  const object = new Group();
  const large = rover ? 1.42 : 1;
  const frame = new Group();
  frame.scale.setScalar(large);
  frame.position.y = 0.1 * large;
  frame.add(
    yard.make((s) => {
      s.turned(Math.PI, () => {
        triangle(s, 'white', OUTER, 0, THICK * 0.7);
        triangle(s, 'dull', OUTER * 0.92, THICK * 0.7, 0.014);
      });
    }, 0.01),
  );
  const petals = [0, 1, 2].map((i) => {
    const hinge = new Group();
    hinge.rotation.y = (i / 3) * FULL;
    const one = petal(yard);
    one.position.z = INNER;
    hinge.add(one);
    frame.add(hinge);
    return one;
  });
  const inside = rover ? littleRover(yard) : weather(yard);
  inside.object.position.y = THICK * 0.7 + 0.014;
  if (rover) inside.object.scale.setScalar(1.15);
  frame.add(inside.object);
  object.add(frame);
  return {
    object,
    ball: 1.75 * large,
    large,
    petals: (share) => {
      petals.forEach((one, i) => {
        // One after the other, and each lands with a little bounce.
        const s = smooth(i * 0.16, 0.66 + i * 0.16, share);
        const after = Math.max(0, share - 0.66 - i * 0.16);
        const nods =
          0.05 * Math.exp(-after * 16) * Math.abs(Math.sin(after * 40)) * (s >= 1 ? 1 : 0);
        one.rotation.x = -CLOSED * (1 - s) - nods;
      });
      inside.object.visible = share > 0.02;
      // The closed petals leave no room for a whole rover. It is folded until they are out of its way.
      if (rover) inside.object.scale.setScalar(1.15 * (0.5 + 0.5 * smooth(0.12, 0.5, share)));
    },
    rise: (share, time) => inside.rise(share, time),
  };
}

/** The four sides of the parcel: the first looks down, the others are those of the petals. */
const SIDES = [
  new Vector3(0, -1, 0),
  ...[0, 1, 2].map((i) => {
    const a = (i / 3) * FULL;
    const flat = Math.sqrt(8) / 3;
    return new Vector3(Math.sin(a) * flat, 1 / 3, Math.cos(a) * flat);
  }),
];
/** On every side three balls in the corners and three between them. */
const EACH = 6;
const COUNT = SIDES.length * EACH;
const AWAY = new Vector3();
const [ACROSS, UPWARDS] = [new Vector3(), new Vector3()];
const [PLACE, FLAT_PLACE, SIZE] = [new Vector3(), new Vector3(), new Vector3()];
const [TURN, LEAN] = [new Quaternion(), new Euler()];
const MATRIX = new Matrix4();

/** Bags like bunches of grapes, one bunch on each side. */
export class Bags {
  readonly mesh: InstancedMesh;
  /** What lies around it when the air is out: one crumpled cloth. */
  readonly cloth: Group;
  readonly #ball: number;
  readonly #place: BufferAttribute;
  /** The cloth before it was laid on any ground. */
  #flat: Float32Array | null = null;

  constructor(yard: Yard, { ball, large }: Pick<Parcel, 'ball' | 'large'>) {
    this.#ball = ball;
    this.cloth = yard.make((s) => {
      s.lathe('lining', CLOTH_RINGS, { sides: 150, bevel: 0, soft: true });
    }, 0.5);
    const [sheet] = this.cloth.children;
    if (!(sheet instanceof Mesh)) throw new Error('A cloth without a shape.');
    crumple((sheet as Mesh).geometry, large);
    this.#place = (sheet as Mesh).geometry.getAttribute('position') as BufferAttribute;
    this.cloth.visible = false;
    const lobe = yard.make((s) => {
      s.lathe(
        'lining',
        Array.from({ length: 13 }, (_, i): Corner => {
          const a = (i / 12) * Math.PI - Math.PI / 2;
          return [Math.max(0, Math.cos(a)), Math.sin(a)];
        }),
        { sides: 22, bevel: 0 },
      );
      // A seam around each, in the colour of the agency.
      s.lathe(
        'accent',
        [
          [0.997, -0.035],
          [1.012, 0],
          [0.997, 0.035],
        ],
        { sides: 30, bevel: 0 },
      );
    }, 0.05);
    const [one] = lobe.children;
    if (!(one instanceof Mesh)) throw new Error('A bag without a shape.');
    const { geometry, material } = one as Mesh;
    this.mesh = new InstancedMesh(geometry, material, COUNT);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  /** Lays the cloth on the ground as it is there. `heightAt` counts from the middle of the cloth. */
  settle(heightAt: (x: number, z: number) => number): void {
    this.#flat ??= Float32Array.from(this.#place.array);
    for (let i = 0; i < this.#place.count; i++) {
      const [x = 0, y = 0, z = 0] = [
        this.#flat[i * 3],
        this.#flat[i * 3 + 1],
        this.#flat[i * 3 + 2],
      ];
      this.#place.setY(i, y + heightAt(x, z) + 0.02);
    }
    this.#place.needsUpdate = true;
  }
  /**
   * `full` is how much air each of the four sides holds, 0 to 1, `flat` how far the empty cloth has
   * sunk to the ground, and `shakes` how much it wobbles.
   */
  set(full: readonly number[], flat: number, shakes: number, time: number, rests: boolean): void {
    const R = this.#ball;
    let low = 0;
    SIDES.forEach((side, k) => {
      const air = full[k] ?? 0;
      AWAY.copy(side);
      ACROSS.set(0, 1, 0).cross(AWAY);
      if (ACROSS.lengthSq() < 0.01) ACROSS.set(1, 0, 0);
      ACROSS.normalize();
      UPWARDS.crossVectors(AWAY, ACROSS);
      for (let i = 0; i < EACH; i++) {
        const corner = i % 2 === 0;
        const a = (i / EACH) * FULL + (k === 0 ? Math.PI / 6 : Math.PI / 2);
        const out = (corner ? 0.5 : 0.36) * R * (0.4 + 0.6 * air);
        PLACE.copy(AWAY)
          .multiplyScalar(R * (0.2 + 0.32 * air))
          .addScaledVector(ACROSS, Math.cos(a) * out)
          .addScaledVector(UPWARDS, Math.sin(a) * out);
        const n = k * EACH + i;
        const wobble = 1 + shakes * 0.16 * Math.sin(time * 24 + n * 1.7);
        const r = R * (corner ? 0.4 : 0.43) * (0.32 + 0.68 * air) * wobble;
        // Without air the cloth is a heap of folds that lies around the base.
        const turn = Math.atan2(PLACE.x, PLACE.z) + (k === 0 ? 0.4 : 0);
        const lies = R * (k === 0 ? 0.36 + 0.1 * (i % 3) : 0.5 + 0.13 * (n % 4));
        FLAT_PLACE.set(Math.sin(turn) * lies, -R + 0.05 + 0.014 * (n % 5), Math.cos(turn) * lies);
        PLACE.lerp(FLAT_PLACE, flat);
        // At the end they sink into the cloth.
        PLACE.y -= 0.26 * R * smooth(0.55, 0.86, flat);
        const limp = 1 - air;
        SIZE.set(
          r * (1 + flat * 0.6 + 0.1 * limp * Math.sin(n * 3.1)),
          r + (0.2 * R - r) * flat,
          r * (1 + flat * 0.45 + 0.14 * limp * Math.sin(n * 2.3)),
        );
        // The last air leaves them, and only the cloth is left.
        SIZE.multiplyScalar(1 - smooth(0.7, 1, flat));
        TURN.setFromEuler(LEAN.set(n * 1.3 * (1 - flat), n * 2.1, n * 0.7 * (1 - flat)));
        low = Math.min(low, PLACE.y - SIZE.y);
        this.mesh.setMatrixAt(n, MATRIX.compose(PLACE, TURN, SIZE));
      }
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = flat < 0.995;
    this.cloth.visible = flat > 0.45;
    // It comes out from below them while they sink, and settles.
    const lies = smooth(0.45, 1, flat);
    const swells = 1 + 0.9 * (1 - lies) + 0.25 * shakes * Math.sin(time * 9);
    this.cloth.scale.set(0.62 + 0.38 * lies, swells, 0.62 + 0.38 * lies);
    this.cloth.position.y = -R;
    // Half empty, it still rests on the ground.
    this.mesh.position.y = rests ? Math.min(0, -R * 1.04 - low) : 0;
  }
}

/** The shell with the parachute in its lid. Its lower rim is at 0. */
export function buildShell(yard: Yard, wide: number): Group {
  return yard.make((s) => {
    s.scaled(wide, () => {
      s.lathe(
        'lining',
        [
          [0.99, 0],
          [1, 0.03],
          [0.9, 0.62],
          [0.45, 0.98],
          [0.38, 1.02],
          [0.36, 1.2],
          [0, 1.24],
        ],
        { sides: 64 },
      );
      s.lathe(
        'foil',
        down([
          [0.96, 0],
          [0.86, 0.6],
          [0.42, 0.93],
          [0, 0.96],
        ]),
        { sides: 40 },
      );
      s.lathe('accent', [
        [0.968, 0.24],
        [0.951, 0.34],
        [0.945, 0.34],
      ]);
    });
  }, 0.02);
}
