import {
  type BufferGeometry,
  BufferAttribute,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Livery } from '../rocket/looks.ts';
import type { Corner, Shape } from '../rocket/Shape.ts';
import { type Feeling, LiveHead } from '../people/LiveHead.ts';
import type { Yard } from './craft.ts';

/** A person in a space suit, made of stiff parts on joints. It looks along +x, its soles at y = 0. */
export interface Astronaut {
  readonly object: Group;
  /** Stands still with its weight on one leg, breathes and looks around. */
  stand(time: number, look?: number): void;
  /** One moment of a walk, in steps: 0 and 1 are the same foot. Returns how high the hips are. */
  walk(steps: number, size?: number): void;
  /** Holds both hands in front of it, 0 to 1, as around a pole at this height over the ground. */
  hold(share: number, high: number): void;
  /** Hands and feet are exactly where they are wanted, as on a ladder. */
  reach(pose: Reach): void;
  /** Lifts one hand to the visor. */
  salute(share: number): void;
  /** Waves with the whole arm. */
  wave(share: number, time: number): void;
  /** Legs that only stand become one piece, which is cheaper. It holds until they have to walk again. */
  firm(on: boolean): void;
  /** Where the helmet is: closed over the head, or under the left arm. Only for those with a face. */
  wear(helmet: 'on' | 'arm'): void;
  /** What the face shows, and where its eyes look: to its left and up, -1 to 1. */
  face(feels: Feeling, time: number, x?: number, y?: number): void;
  /** Turns the head to its left, rad. */
  glance(turn: number): void;
}

/** Where everything is that holds on to something, in the space of the person, m. Left comes first. */
export interface Reach {
  readonly hips: Vector3;
  /** Forwards, rad. */
  readonly lean: number;
  /** Where the head looks: to its left and up, rad. */
  readonly head: readonly [number, number];
  readonly hands: readonly [Vector3, Vector3];
  /** The soles below the ankles, and how far the toes point down, rad. */
  readonly feet: readonly [Vector3, Vector3];
  readonly toes: readonly [number, number];
}

const HIP = 0.98;
const [THIGH, SHIN] = [0.42, 0.42];
const [UPPER, FORE] = [0.31, 0.29];

/** Soft rings of cloth where a suit bends. */
function bellows(s: Shape, from: number, to: number, r: number, folds: number): void {
  const wall: Corner[] = [];
  for (let i = 0; i <= folds * 4; i++) {
    const t = i / (folds * 4);
    wall.push([r * (1 + 0.075 * Math.cos(t * folds * 2 * Math.PI)), from + (to - from) * t]);
  }
  s.lathe('lining', wall, { sides: 26, soft: true });
}
/** A sleeve that hangs down from its joint. Both ends are round. */
const sleeve = (long: number, top: number, low: number): Corner[] => [
  [0, -long - low * 0.4],
  [low * 0.8, -long - low * 0.1],
  [low, -long + low * 0.5],
  [(top + low) / 2, -long / 2],
  [top, -top * 0.3],
  [top * 0.8, top * 0.45],
  [0, top * 0.75],
];

/**
 * `suit` is the thick one for the Moon with its life on the back, or the light one for the way up
 * and down, with a dark window in the helmet.
 */
export function buildAstronaut(
  yard: Yard,
  commander: boolean,
  suit: 'moon' | 'launch' = 'moon',
  /** Whose face is under the helmet. */
  who?: string,
): Astronaut {
  const heavy = suit === 'moon';
  const object = new Group();
  const hips = new Group();
  hips.position.y = HIP;
  object.add(hips);
  const chest = new Group();
  chest.position.y = 0.06;
  hips.add(chest);
  const quality = 0.8;
  hips.add(
    yard.make(
      (s) => {
        s.lathe(
          'lining',
          [
            [0, -0.15],
            [0.12, -0.13],
            [0.185, -0.03],
            [0.19, 0.05],
            [0.175, 0.1],
            [0, 0.12],
          ],
          { sides: 30, soft: true },
        );
      },
      0.012,
      quality,
    ),
  );
  chest.add(
    yard.make(
      (s) => {
        // The hard upper part, a little flatter than round.
        s.put(new Matrix4().makeScale(0.86, 1, 1.12), () => {
          bellows(s, 0, 0.14, 0.17, 3);
          s.lathe(
            'lining',
            [
              [0.165, 0.12],
              [0.2, 0.18],
              [0.215, 0.32],
              [0.2, 0.43],
              [0.15, 0.5],
              [0, 0.52],
            ],
            { sides: 34, soft: true },
          );
          s.lathe(
            'dull',
            [
              [0.177, 0.115],
              [0.19, 0.12],
              [0.19, 0.145],
              [0.177, 0.15],
            ],
            { sides: 34 },
          );
        });
        s.lathe(
          'steel',
          [
            [0.142, 0.485],
            [0.158, 0.49],
            [0.158, 0.52],
            [0.142, 0.525],
          ],
          { sides: 32 },
        );
        if (!heavy) {
          // Belts, a badge, and the tube that will bring air in the seat.
          for (const z of [-1, 1])
            s.pipe(
              'rubber',
              [
                [0.14, 0.47, z * 0.12],
                [0.188, 0.32, z * 0.12],
                [0.165, 0.1, z * 0.13],
              ],
              0.016,
              { sides: 8 },
            );
          s.box('white', [0.194, 0.34, 0.055], [0.012, 0.055, 0.075], 0.003);
          s.bar('dull', [0.17, 0.22, -0.06], [0.205, 0.22, -0.06], 0.026, 16, 0.004);
          return;
        }
        // The box on the chest with its switches, and hoses from there to the back.
        s.box('white', [0.2, 0.3, 0], [0.1, 0.16, 0.25], 0.02);
        s.box('dark', [0.252, 0.325, 0], [0.006, 0.05, 0.17], 0.002);
        for (const z of [-0.07, 0, 0.07])
          s.bar('red', [0.245, 0.26, z], [0.262, 0.26, z], 0.012, 10, 0.003);
        for (const z of [-1, 1]) {
          s.pipe(
            'white',
            [
              [0.2, 0.24, z * 0.11],
              [0.19, 0.12, z * 0.19],
              [0.03, 0.1, z * 0.255],
              [-0.16, 0.17, z * 0.2],
            ],
            0.017,
            { sides: 10, bellows: [0.05, 0.95] },
          );
          s.box('accent', [0.02, 0.43, z * 0.215], [0.12, 0.05, 0.02], 0.006);
        }
        // The life on the back.
        s.box('white', [-0.3, 0.27, 0], [0.24, 0.64, 0.46], 0.04);
        s.box('lining', [-0.3, 0.63, 0], [0.2, 0.12, 0.4], 0.035);
        s.box('dull', [-0.424, 0.3, 0], [0.012, 0.4, 0.3], 0.004);
        s.box('accent', [-0.424, 0.52, 0], [0.014, 0.04, 0.34], 0.004);
        s.bar('dull', [-0.32, 0.68, 0.14], [-0.33, 1.0, 0.14], 0.005, 8);
      },
      0.01,
      quality,
    ),
  );
  const head = new Group();
  head.position.y = 0.52;
  chest.add(head);
  const helmet = new Group();
  head.add(helmet);
  const live = who === undefined ? null : new LiveHead(yard.surface, who, { quality: 0.6 });
  if (live) {
    // It looks along +x here, like the rest of the body.
    live.object.rotation.y = Math.PI / 2;
    live.object.scale.setScalar(0.86);
    live.object.position.y = 0.005;
    live.object.visible = false;
    head.add(live.object);
  }
  helmet.add(
    yard.make(
      (s) => {
        s.lathe(
          'white',
          [
            [0.13, 0],
            [0.155, 0.03],
            [0.168, 0.1],
            [0.166, 0.17],
            [0.14, 0.25],
            [0.085, 0.3],
            [0, 0.318],
          ],
          { sides: 40, soft: true },
        );
        // The gold in front of the face, in a frame. Whoever leads wears a stripe over it.
        s.at(0.036, 0.15, 0, () => {
          s.put(new Matrix4().makeRotationZ(-Math.PI / 2), () => {
            s.lathe(
              heavy ? 'gold' : 'glass',
              [
                [0.133, 0.02],
                [0.128, 0.07],
                [0.1, 0.118],
                [0.055, 0.143],
                [0, 0.15],
              ],
              { sides: 40, soft: true },
            );
            s.lathe(
              'white',
              [
                [0.134, 0.01],
                [0.15, 0.014],
                [0.146, 0.05],
                [0.128, 0.062],
              ],
              { sides: 40 },
            );
          });
        });
        if (commander)
          s.put(new Matrix4().makeRotationX(Math.PI / 2), () => {
            s.at(0, 0, -0.15, () => {
              s.lathe(
                'accent',
                [
                  [0.163, -0.016],
                  [0.171, -0.013],
                  [0.171, 0.013],
                  [0.163, 0.016],
                ],
                { sides: 30, from: 1.95, arc: 2.3 },
              );
            });
          });
        for (const z of [-0.165, 0.165])
          s.bar('dull', [0.03, 0.16, z * 0.9], [0.03, 0.16, z * 1.03], 0.03, 16, 0.004);
      },
      0.01,
      quality,
    ),
  );
  const limb = (
    parent: Object3D,
    x: number,
    y: number,
    z: number,
    add: (s: Shape) => void,
  ): Group => {
    const joint = new Group();
    joint.position.set(x, y, z);
    joint.add(yard.make(add, 0.01, quality));
    parent.add(joint);
    return joint;
  };
  const sides = ([-1, 1] as const).map((side) => {
    const thigh = limb(hips, 0, -0.06, side * 0.115, (s) => {
      s.lathe('lining', sleeve(THIGH, 0.115, 0.092), { sides: 28, soft: true });
      s.box(heavy ? 'white' : 'lining', [0.095, -0.21, 0], [0.04, 0.17, 0.12], 0.014);
      if (commander)
        s.lathe(
          'accent',
          [
            [0.104, -0.33],
            [0.109, -0.327],
            [0.109, -0.3],
            [0.106, -0.297],
          ],
          { sides: 28 },
        );
    });
    const shin = limb(thigh, 0, -THIGH, 0, (s) => {
      bellows(s, -0.1, 0.05, 0.093, 3);
      s.lathe('lining', sleeve(SHIN - 0.06, 0.09, 0.085), { sides: 28, soft: true });
    });
    const foot = limb(shin, 0, -SHIN, 0, (s) => {
      s.lathe(
        'dull',
        [
          [0.088, 0.03],
          [0.098, 0.034],
          [0.098, 0.06],
          [0.088, 0.064],
        ],
        { sides: 26 },
      );
      s.lathe(
        'white',
        [
          [0.09, -0.03],
          [0.094, 0.0],
          [0.088, 0.04],
        ],
        { sides: 26 },
      );
      s.box(heavy ? 'white' : 'dark', [0.045, -0.02, 0], [0.27, 0.09, 0.15], 0.04);
      s.box(heavy ? 'blue' : 'rubber', [0.05, -0.067, 0], [0.31, 0.035, 0.168], 0.012);
      for (let i = 0; i < 7; i++)
        s.box('dark', [-0.075 + i * 0.042, -0.085, 0], [0.016, 0.012, 0.15], 0.002);
    });
    const arm = limb(chest, 0, 0.4, side * 0.235, (s) => {
      s.lathe('lining', sleeve(UPPER, 0.098, 0.074), { sides: 26, soft: true });
      s.lathe(
        'dull',
        [
          [0.092, -0.09],
          [0.1, -0.086],
          [0.1, -0.066],
          [0.093, -0.062],
        ],
        { sides: 26 },
      );
      if (commander)
        s.lathe(
          'accent',
          [
            [0.083, -0.21],
            [0.0885, -0.207],
            [0.0885, -0.18],
            [0.084, -0.177],
          ],
          { sides: 26 },
        );
    });
    const fore = limb(arm, 0, -UPPER, 0, (s) => {
      bellows(s, -0.08, 0.045, 0.074, 3);
      s.lathe('lining', sleeve(FORE - 0.05, 0.072, 0.056), { sides: 24, soft: true });
      s.lathe(
        'steel',
        [
          [0.056, -0.26],
          [0.064, -0.256],
          [0.064, -0.235],
          [0.056, -0.23],
        ],
        { sides: 24 },
      );
      // A glove with a thumb and four fingers that are a little bent.
      s.box('white', [0.008, -0.315, 0], [0.055, 0.1, 0.092], 0.022);
      s.bar('dull', [0.03, -0.3, -side * 0.04], [0.062, -0.35, -side * 0.05], 0.0145, 10, 0.006);
      for (let i = 0; i < 4; i++) {
        const z = -0.034 + i * 0.0225;
        s.pipe(
          'dull',
          [
            [0.006, -0.35, z],
            [0.014, -0.392, z],
            [0.036, -0.42, z],
          ],
          0.0125,
          { sides: 8 },
        );
      }
    });
    return { side, thigh, shin, foot, arm, fore };
  });

  /** The legs reach from the hips to where the soles are. */
  const step = (one: (typeof sides)[number], x: number, up: number, toe: number, high: number) => {
    // The ankle lies a little over the sole.
    const [ax, ay] = [x, up + 0.095 - (high - 0.06)];
    const far = Math.min(THIGH + SHIN - 0.004, Math.hypot(ax, ay));
    const bend = Math.acos((THIGH ** 2 + SHIN ** 2 - far ** 2) / (2 * THIGH * SHIN));
    const first = Math.acos((THIGH ** 2 + far ** 2 - SHIN ** 2) / (2 * THIGH * far));
    const way = Math.atan2(ax, -ay);
    const thigh = way + first;
    one.thigh.rotation.z = thigh;
    one.shin.rotation.z = -(Math.PI - bend);
    one.foot.rotation.z = -thigh + (Math.PI - bend) + toe;
  };
  const rest = (time: number) => {
    const breath = 0.006 * Math.sin(time * 1.5);
    hips.position.set(0, HIP - 0.035, 0);
    hips.rotation.set(0, 0, 0);
    for (const one of sides) one.thigh.rotation.y = one.foot.rotation.y = 0;
    chest.rotation.set(0, 0, -0.07 + breath);
    head.rotation.set(0, 0, 0);
  };
  let carries = false;
  /** The left arm goes around the helmet. */
  const carry = () => {
    const left = sides[0];
    if (!carries || !left) return;
    left.arm.rotation.set(0.62, 0, -0.12);
    left.fore.rotation.set(-0.5, 0, 1.45);
  };
  /** Two bones from a joint to a point. The joint between them goes towards `pole`. */
  const bend = (
    joint: Group,
    lower: Group,
    parent: Quaternion,
    from: Vector3,
    to: Vector3,
    [a, b]: readonly [number, number],
    pole: Vector3,
    way: 1 | -1,
  ) => {
    TO.copy(to).sub(from);
    const far = Math.min(a + b - 0.002, TO.length());
    TO.normalize();
    const angle = Math.acos(Math.min(1, (a * a + far * far - b * b) / (2 * a * far)));
    SIDE.copy(pole).addScaledVector(TO, -pole.dot(TO)).normalize();
    UPPER_WAY.copy(TO).multiplyScalar(Math.cos(angle)).addScaledVector(SIDE, Math.sin(angle));
    SIDE.addScaledVector(UPPER_WAY, -SIDE.dot(UPPER_WAY)).normalize().multiplyScalar(-way);
    UPPER_WAY.negate();
    ACROSS.crossVectors(SIDE, UPPER_WAY);
    joint.quaternion
      .setFromRotationMatrix(BASIS.makeBasis(SIDE, UPPER_WAY, ACROSS))
      .premultiply(BACK.copy(parent).invert());
    const open = Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - far * far) / (2 * a * b))));
    lower.rotation.set(0, 0, way * (Math.PI - open));
  };
  let whole: Mesh | null = null;
  const legs: Mesh[] = [];
  return {
    object,
    wear(where) {
      const arm = where === 'arm' && live !== null;
      carries = arm;
      if (live) live.object.visible = arm;
      (arm ? chest : head).add(helmet);
      if (arm) {
        helmet.position.set(0.09, -0.03, -0.375);
        helmet.rotation.set(0.12, 0.35, -0.2);
        carry();
      } else {
        helmet.position.set(0, 0, 0);
        helmet.rotation.set(0, 0, 0);
      }
    },
    face(feels, time, x = 0, y = 0) {
      if (!live) return;
      live.feels = feels;
      [live.gaze.x, live.gaze.y] = [x, y];
      live.update(time);
    },
    glance(turn) {
      head.rotation.y = turn;
    },
    firm(on) {
      if (on && !whole) {
        this.stand(0);
        object.updateMatrixWorld(true);
        const back = hips.matrixWorld.clone().invert();
        for (const { thigh } of sides)
          thigh.traverse((one) => one instanceof Mesh && legs.push(one));
        for (const one of hips.children) if (one instanceof Mesh) legs.push(one);
        const [first] = legs;
        const shape = mergeGeometries(
          legs.map((one) =>
            (one.geometry as BufferGeometry)
              .clone()
              .applyMatrix4(back.clone().multiply(one.matrixWorld)),
          ),
        );
        if (!first) return;
        whole = new Mesh(shape, first.material);
        [whole.castShadow, whole.receiveShadow] = [first.castShadow, first.receiveShadow];
        whole.layers.mask = first.layers.mask;
        hips.add(whole);
      }
      if (whole) whole.visible = on;
      for (const one of legs) one.visible = !on;
      // The visor, the hoses and the badges are inside of the shadow of the suit anyway.
      object.traverse((one) => {
        if (one instanceof Mesh && one !== whole)
          one.castShadow = !on || one.geometry.attributes.position.count > 700;
      });
    },
    stand(time, look = 0) {
      rest(time);
      hips.rotation.y = 0.06 * Math.sin(time * 0.31);
      head.rotation.y = look + 0.1 * Math.sin(time * 0.43);
      for (const one of sides) {
        step(one, one.side * 0.06, 0, 0, HIP - 0.035);
        one.thigh.rotation.x = -one.side * 0.07;
        one.foot.rotation.x = one.side * 0.07;
        // The suit is stiff with air, so the arms never hang straight down.
        one.arm.rotation.set(-one.side * 0.34, 0, 0.26 + 0.03 * Math.sin(time * 0.9 + one.side));
        one.fore.rotation.set(0, 0, 0.62 + 0.03 * Math.sin(time * 0.7));
      }
    },
    walk(steps, size = 1) {
      const turn = steps * Math.PI * 2;
      rest(0);
      // In a sixth of the weight every step is a slow leap.
      const leap = 0.075 * size * (0.5 - 0.5 * Math.cos(turn * 2));
      const high = HIP - 0.075 * size + leap;
      hips.position.y = high;
      hips.rotation.y = 0.12 * size * Math.sin(turn);
      chest.rotation.set(0, -0.14 * size * Math.sin(turn), -0.17);
      head.rotation.z = 0.12;
      for (const one of sides) {
        const own = turn + (one.side > 0 ? Math.PI : 0);
        const x = 0.36 * size * Math.cos(own);
        const up = Math.max(0, Math.sin(own)) * 0.17 * size + leap * 0.55;
        step(
          one,
          x,
          up,
          -0.34 * size * Math.max(0, Math.sin(own + 0.7)) +
            0.2 * size * Math.max(0, Math.cos(own)) * Math.max(0, Math.sin(own)),
          high,
        );
        one.thigh.rotation.x = -one.side * 0.05;
        one.foot.rotation.x = one.side * 0.05;
        one.arm.rotation.set(-one.side * 0.4, 0, 0.3 - 0.34 * size * Math.cos(own));
        one.fore.rotation.set(0, 0, 0.85 + 0.12 * Math.sin(own));
      }
    },
    hold(share, high) {
      for (const one of sides) {
        const { arm, fore } = one;
        const top = high + (one.side > 0 ? 0.13 : -0.13);
        // From the shoulder to a point in front of the chest.
        const [dx, dy] = [0.43, top - (HIP + 0.43)];
        const far = Math.min(UPPER + FORE + 0.02, Math.hypot(dx, dy));
        const reach = FORE + 0.05;
        const bend = Math.acos(
          Math.max(-1, Math.min(1, (UPPER ** 2 + reach ** 2 - far ** 2) / (2 * UPPER * reach))),
        );
        const first = Math.acos(
          Math.max(-1, Math.min(1, (UPPER ** 2 + far ** 2 - reach ** 2) / (2 * UPPER * far))),
        );
        const way = Math.atan2(dx, -dy);
        const mix = (a: number, b: number) => a + (b - a) * share;
        arm.rotation.set(mix(arm.rotation.x, one.side * 0.36), 0, mix(arm.rotation.z, way - first));
        fore.rotation.set(0, 0, mix(fore.rotation.z, Math.PI - bend));
      }
    },
    reach({ hips: at, lean, head: [turn, up], hands, feet, toes }) {
      hips.position.copy(at);
      hips.rotation.set(0, 0, 0);
      chest.rotation.set(0, 0, -lean);
      head.rotation.set(0, turn, up);
      sides.forEach((one, i) => {
        const [hand, foot] = [hands[i], feet[i]];
        if (!hand || !foot) return;
        FROM.set(0, 0.4, one.side * 0.235)
          .applyQuaternion(chest.quaternion)
          .add(at);
        FROM.y += 0.06;
        POLE.set(-0.35, -0.8, one.side * 0.55);
        bend(one.arm, one.fore, chest.quaternion, FROM, hand, [UPPER, GRIP], POLE, 1);
        FROM.set(0, -0.06, one.side * 0.115).add(at);
        GOAL.copy(foot);
        GOAL.y += 0.095;
        POLE.set(1, 0, one.side * 0.12);
        bend(one.thigh, one.shin, hips.quaternion, FROM, GOAL, [THIGH, SHIN], POLE, -1);
        one.foot.quaternion
          .copy(one.thigh.quaternion)
          .multiply(one.shin.quaternion)
          .invert()
          .multiply(BACK.setFromAxisAngle(ACROSS.set(0, 0, 1), -(toes[i] ?? 0)));
      });
    },
    salute(share) {
      const right = sides[1];
      if (!right) return;
      const { arm, fore } = right;
      arm.rotation.x += (-1.15 - arm.rotation.x) * share;
      arm.rotation.z += (0.75 - arm.rotation.z) * share;
      fore.rotation.z += (2.25 - fore.rotation.z) * share;
      fore.rotation.x += (0.55 - fore.rotation.x) * share;
    },
    wave(share, time) {
      const right = sides[1];
      if (!right) return;
      const { arm, fore } = right;
      arm.rotation.x += (-2.35 - arm.rotation.x) * share;
      arm.rotation.z += (0.12 - arm.rotation.z) * share;
      fore.rotation.z += (0.25 - fore.rotation.z) * share;
      fore.rotation.x += (-0.25 + 0.42 * Math.sin(time * 6.2) - fore.rotation.x) * share;
    },
  };
}

/** From the elbow to what the fingers hold, m. */
const GRIP = 0.355;
const TO = new Vector3();
const SIDE = new Vector3();
const UPPER_WAY = new Vector3();
const ACROSS = new Vector3();
const FROM = new Vector3();
const GOAL = new Vector3();
const POLE = new Vector3();
const BASIS = new Matrix4();
const BACK = new Quaternion();

/** The flag of the agency. A rod along its top holds it open, because no wind will. */
export interface Flag {
  readonly object: Group;
  /** How far the cloth still swings, m, and when. */
  swing(size: number, time: number): void;
}
const CLOTH = { wide: 1.15, high: 0.74, top: 1.98 } as const;

export function buildFlag(yard: Yard, livery: Livery): Flag {
  const object = new Group();
  object.add(
    yard.make((s) => {
      s.bar('bright', [0, -0.3, 0], [0, CLOTH.top + 0.03, 0], 0.0125, 12);
      s.bar('bright', [0, CLOTH.top, 0], [CLOTH.wide + 0.03, CLOTH.top, 0], 0.009, 10);
      s.lathe(
        'gold',
        [
          [0, CLOTH.top + 0.02],
          [0.02, CLOTH.top + 0.035],
          [0.02, CLOTH.top + 0.055],
          [0, CLOTH.top + 0.07],
        ],
        { sides: 14, soft: true },
      );
    }),
  );
  const [across, along] = [26, 14];
  const shape = new PlaneGeometry(CLOTH.wide, CLOTH.high, across, along).translate(
    CLOTH.wide / 2,
    CLOTH.top - CLOTH.high / 2,
    0,
  );
  const map = paintFlag(livery);
  const cloth = new Mesh(
    shape,
    new MeshStandardMaterial({
      map,
      roughness: 0.82,
      side: DoubleSide,
      // Thin cloth: against the Sun some of the light comes through.
      emissive: 0xffffff,
      emissiveMap: map,
      emissiveIntensity: 0.4,
    }),
  );
  cloth.castShadow = cloth.receiveShadow = true;
  object.add(cloth);
  const place = shape.getAttribute('position') as BufferAttribute;
  const flat = Float32Array.from(place.array);
  const swing = (size: number, time: number) => {
    for (let i = 0; i < place.count; i++) {
      const [x, y] = [flat[i * 3] ?? 0, flat[i * 3 + 1] ?? 0];
      const [u, v] = [x / CLOTH.wide, (CLOTH.top - y) / CLOTH.high];
      // It was folded for the whole journey, and the folds stay.
      const folds =
        0.021 * Math.sin(u * 19 + v * 1.4) +
        0.013 * Math.sin(u * 8.3 - v * 2.6 + 1) +
        0.009 * Math.sin(v * 12 + u * 3);
      const swings =
        size * v * (Math.sin(time * 2.6 - v * 1.1) + 0.4 * Math.sin(time * 4.1 + u * 3));
      place.setZ(i, folds * (0.35 + 0.65 * v) * Math.min(1, u * 9) + swings * u);
      place.setY(i, y + 0.012 * Math.sin(u * 19) * v);
    }
    place.needsUpdate = true;
    shape.computeVertexNormals();
  };
  swing(0, 0);
  return { object, swing };
}

function paintFlag({ accent, name }: Livery): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1024, 660];
  const page = canvas.getContext('2d');
  if (page) {
    const color = `#${new Color(accent).getHexString()}`;
    page.fillStyle = '#13294a';
    page.fillRect(0, 0, 1024, 660);
    page.fillStyle = color;
    page.fillRect(0, 548, 1024, 44);
    page.fillStyle = '#f4f7fb';
    page.beginPath();
    page.arc(512, 236, 118, 0, Math.PI * 2);
    page.fill();
    page.strokeStyle = color;
    page.lineWidth = 24;
    page.beginPath();
    page.ellipse(512, 236, 262, 80, -0.42, -0.35, Math.PI + 0.35);
    page.stroke();
    page.fillStyle = '#f4f7fb';
    page.textAlign = 'center';
    page.textBaseline = 'middle';
    page.font = "800 92px 'Archivo', system-ui, sans-serif";
    page.fillText(name, 512, 468, 900);
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}
