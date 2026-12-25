import { Group, Matrix4, Mesh, type MeshStandardMaterial } from 'three';
import type { GuestKey } from '../../../../data/company/orbital.ts';
import { DWELLERS, VISITORS, addHead, ball, paint } from '../../../people/heads.ts';
import { LOOKS, type Look, type LookName, looksOf } from '../../../rocket/looks.ts';
import { shadeOf } from '../../../rocket/shade.ts';
import { type Corner, Shape } from '../../../rocket/Shape.ts';
import { weld } from './weld.ts';

/** People who live up there, without helmets: a face, a haircut, coloured socks and no weight. */
export type Pose =
  | 'float'
  | 'work'
  | 'eat'
  | 'sleep'
  | 'down'
  | 'garden'
  | 'argue'
  | 'sing'
  | 'curl'
  | 'swim'
  | 'wave'
  | 'read'
  | 'hold';
export type Feels = 'happy' | 'flat' | 'sad' | 'open';

/** The bends of all joints, rad: arms and legs as [forwards, outwards], left first. */
interface Bends {
  readonly arms: readonly (readonly [number, number])[];
  readonly fores: readonly number[];
  readonly thighs: readonly (readonly [number, number])[];
  readonly shins: readonly number[];
  readonly chest: number;
  readonly head: readonly [number, number];
}
const both = <T>(one: T): readonly T[] => [one, one];
const BENDS: Readonly<Record<Pose, Bends>> = {
  float: {
    arms: both([0.55, 0.5]),
    fores: both(0.85),
    thighs: [
      [0.75, 0.12],
      [0.45, 0.16],
    ],
    shins: [1.05, 0.75],
    chest: 0.08,
    head: [0.05, 0],
  },
  work: {
    arms: both([0.95, 0.16]),
    fores: both(0.75),
    thighs: both([0.95, 0.12]),
    shins: both(1.25),
    chest: 0.14,
    head: [0.16, 0],
  },
  eat: {
    arms: [
      [0.75, 0.12],
      [1.15, 0.2],
    ],
    fores: [1.0, 1.65],
    thighs: both([1.15, 0.16]),
    shins: both(1.35),
    chest: 0.05,
    head: [0.04, 0],
  },
  sleep: {
    arms: both([1.05, 0.12]),
    fores: both(0.7),
    thighs: both([0.25, 0.04]),
    shins: both(0.4),
    chest: 0.04,
    head: [0.26, 0.1],
  },
  down: {
    arms: both([2.2, 0.55]),
    fores: both(0.5),
    thighs: both([0.2, 0.14]),
    shins: both(0.75),
    chest: -0.1,
    head: [-0.42, 0],
  },
  garden: {
    arms: [
      [1.75, 0.18],
      [1.35, 0.1],
    ],
    fores: [0.55, 0.85],
    thighs: [
      [0.55, 0.12],
      [0.25, 0.12],
    ],
    shins: both(0.85),
    chest: -0.04,
    head: [-0.12, 0],
  },
  argue: {
    arms: [
      [1.05, 0.6],
      [1.35, 0.35],
    ],
    fores: [0.9, 0.5],
    thighs: [
      [0.6, 0.2],
      [0.3, 0.2],
    ],
    shins: both(0.7),
    chest: 0.14,
    head: [0, 0],
  },
  sing: {
    arms: both([1.0, 1.15]),
    fores: both(0.35),
    thighs: [
      [0.35, 0.1],
      [0.1, 0.1],
    ],
    shins: both(0.4),
    chest: -0.18,
    head: [-0.24, 0],
  },
  curl: {
    arms: both([1.0, 0.25]),
    fores: both(1.35),
    thighs: both([1.95, 0.12]),
    shins: both(2.0),
    chest: 0.42,
    head: [0.4, 0],
  },
  swim: {
    arms: [
      [2.75, 0.2],
      [2.4, 0.3],
    ],
    fores: [0.2, 0.55],
    thighs: [
      [0.05, 0.06],
      [-0.1, 0.06],
    ],
    shins: both(0.3),
    chest: -0.1,
    head: [-0.62, 0],
  },
  wave: {
    arms: [
      [0.5, 0.45],
      [0.35, 2.3],
    ],
    fores: [0.85, 0.35],
    thighs: both([0.5, 0.16]),
    shins: both(0.9),
    chest: 0,
    head: [0, 0],
  },
  read: {
    arms: both([0.8, 0.2]),
    fores: both(1.25),
    thighs: both([1.0, 0.1]),
    shins: both(1.15),
    chest: 0.1,
    head: [0.3, 0],
  },
  hold: {
    arms: [
      [1.1, 0.42],
      [1.1, 0.42],
    ],
    fores: [0.62, 0.62],
    thighs: both([0.6, 0.12]),
    shins: both(1.0),
    chest: 0.06,
    head: [0.1, 0],
  },
};

const limb = (long: number, top: number, low: number): Corner[] => [
  [0, -long - low * 0.7],
  [low * 0.75, -long - low * 0.35],
  [low, -long],
  [(top + low) / 2 + 0.004, -long / 2],
  [top, -top * 0.2],
  [top * 0.8, top * 0.5],
  [0, top * 0.8],
];
/** A mouth that bends up or down. */
const lips = (bend: number) => (s: Shape) =>
  s.pipe(
    'crust',
    [-1, -0.5, 0, 0.5, 1].map(
      (x) => [x * 0.042, 0.085 - bend * (1 - x * x), 0.143 - 0.014 * x * x] as const,
    ),
    0.0072,
    { sides: 7 },
  );

/** Somebody at one place of the station, in one pose. */
export class Dweller {
  readonly object = new Group();
  readonly key: string;
  readonly #hips = new Group();
  readonly #chest = new Group();
  readonly #head = new Group();
  readonly #arms: Group[] = [];
  readonly #fores: Group[] = [];
  readonly #thighs: Group[] = [];
  readonly #shins: Group[] = [];
  readonly #mouths: Record<Feels, Group>;
  readonly #lids = new Group();
  readonly #bag = new Group();
  readonly #phase: number;
  #pose: Pose = 'float';
  #settled = false;
  feels: Feels = 'happy';
  /** Which way the face looks: rad to the right. */
  looks = 0;

  constructor(surface: MeshStandardMaterial, key: string, number: number) {
    this.key = key;
    this.#phase = number * 2.1 + 0.4;
    const who = DWELLERS[key] ?? VISITORS[key as GuestKey];
    if (!who) throw new Error(`Nobody has drawn ${key}.`);
    const suit = who.suit ?? 0x2f6fb3;
    const looks: Record<LookName, Look> = {
      ...looksOf({ hull: 'white', accent: 0xffb71b, stripes: 'none', name: '' }),
      ...LOOKS,
      paint: paint(suit, 0.8, 0.25),
      accent: paint(who.trim ?? 0xffb71b, 0.7),
      trim: paint(who.socks, 0.9),
      cream: paint(who.skin, 0.62),
      bark: paint(who.hair, 0.8),
      dark: paint(0x17181c, 0.3),
      white: paint(0xf7f5ef, 0.35),
      crust: paint(0x8f3b30, 0.6),
      blue: paint(0x24508a, 0.85, 0.5),
      green: paint(who.glasses ?? 0x15161a, 0.35),
    };
    const cook = (parent: Group, add: (s: Shape) => void) => {
      const shape = new Shape(looks, 0.7);
      add(shape);
      const mesh = new Mesh(
        shape.finish((p, n, i) => shadeOf(p, n, i, 0.012, 0.16)),
        surface,
      );
      parent.add(mesh);
    };
    this.object.add(this.#hips);
    this.#hips.add(this.#chest);
    this.#chest.position.y = 0.08;
    this.#chest.add(this.#head);
    this.#head.position.y = 0.44;
    cook(this.#hips, (s) => {
      s.put(new Matrix4().makeScale(1.12, 1, 0.86), () =>
        s.lathe(
          'paint',
          [
            [0, -0.13],
            [0.1, -0.11],
            [0.145, -0.02],
            [0.14, 0.07],
            [0.12, 0.13],
            [0, 0.14],
          ],
          { sides: 26, soft: true },
        ),
      );
      s.put(new Matrix4().makeScale(1.12, 1, 0.86), () =>
        s.lathe(
          'accent',
          [
            [0.136, 0.055],
            [0.147, 0.06],
            [0.145, 0.085],
            [0.133, 0.09],
          ],
          { sides: 26 },
        ),
      );
    });
    cook(this.#chest, (s) => {
      s.put(new Matrix4().makeScale(1.2, 1, 0.82), () =>
        s.lathe(
          'paint',
          [
            [0, -0.03],
            [0.12, 0],
            [0.15, 0.12],
            [0.168, 0.26],
            [0.14, 0.36],
            [0.07, 0.405],
            [0, 0.41],
          ],
          { sides: 28, soft: true },
        ),
      );
      s.lathe(
        'accent',
        [
          [0.06, 0.385],
          [0.082, 0.39],
          [0.08, 0.42],
          [0.062, 0.425],
        ],
        { sides: 22 },
      );
      s.bar('cream', [0, 0.38, 0], [0, 0.48, 0.004], 0.052, 16);
      s.bar('accent', [0, 0.02, 0.122], [0, 0.36, 0.118], 0.0065, 8);
      for (const x of [-1, 1]) s.box('accent', [x * 0.1, 0.315, 0.106], [0.07, 0.02, 0.02], 0.004);
      s.box('dark', [-0.085, 0.25, 0.132], [0.07, 0.03, 0.01], 0.003);
      s.put(new Matrix4().makeRotationX(Math.PI / 2 - 0.06).setPosition(0.085, 0.25, 0.128), () =>
        s.lathe(
          'white',
          [
            [0.034, 0],
            [0.034, 0.01],
            [0, 0.012],
          ],
          { sides: 18 },
        ),
      );
    });
    for (const side of [-1, 1]) {
      const arm = new Group();
      arm.position.set(side * 0.195, 0.31, 0);
      this.#chest.add(arm);
      cook(arm, (s) => {
        s.lathe('paint', limb(0.27, 0.072, 0.052), { sides: 20, soft: true });
        s.lathe(
          'accent',
          [
            [0.064, -0.15],
            [0.07, -0.148],
            [0.069, -0.125],
            [0.066, -0.123],
          ],
          { sides: 20 },
        );
      });
      const fore = new Group();
      fore.position.y = -0.27;
      arm.add(fore);
      cook(fore, (s) => {
        s.lathe('paint', limb(0.16, 0.054, 0.046), { sides: 18, soft: true });
        s.lathe('cream', limb(0.24, 0.036, 0.03), { sides: 14, soft: true });
        // A hand like a mitten, with a thumb.
        s.put(new Matrix4().makeScale(0.75, 1.25, 1).setPosition(0, -0.292, 0), () =>
          s.lathe('cream', ball(0.046), { sides: 16, soft: true }),
        );
        s.bar('cream', [-side * 0.02, -0.27, 0.02], [-side * 0.035, -0.31, 0.05], 0.014, 10, 0.006);
      });
      const thigh = new Group();
      thigh.position.set(side * 0.085, -0.06, 0);
      this.#hips.add(thigh);
      cook(thigh, (s) => {
        s.lathe('paint', limb(0.34, 0.092, 0.07), { sides: 20, soft: true });
        s.box('accent', [side * 0.07, -0.16, 0.012], [0.03, 0.1, 0.075], 0.008);
      });
      const shin = new Group();
      shin.position.y = -0.34;
      thigh.add(shin);
      cook(shin, (s) => {
        s.lathe('paint', limb(0.27, 0.071, 0.054), { sides: 18, soft: true });
        // Nobody wears shoes in a house without a floor.
        s.lathe('trim', limb(0.33, 0.05, 0.045), { sides: 16, soft: true });
        s.put(new Matrix4().makeScale(0.8, 0.72, 1.75).setPosition(0, -0.365, 0.05), () =>
          s.lathe('trim', ball(0.056), { sides: 18, soft: true }),
        );
      });
      this.#arms.push(arm);
      this.#fores.push(fore);
      this.#thighs.push(thigh);
      this.#shins.push(shin);
    }
    cook(this.#head, (s) => addHead(s, who));
    const mouth = (add: (s: Shape) => void): Group => {
      const group = new Group();
      this.#head.add(group);
      cook(group, add);
      return group;
    };
    this.#mouths = {
      happy: mouth(lips(0.026)),
      flat: mouth(lips(0.002)),
      sad: mouth(lips(-0.02)),
      open: mouth((s) =>
        s.put(new Matrix4().makeScale(1, 1.15, 0.4).setPosition(0, 0.076, 0.139), () =>
          s.lathe('crust', ball(0.03), { sides: 16, soft: true }),
        ),
      ),
    };
    this.#head.add(this.#lids);
    cook(this.#lids, (s) => {
      for (const x of [-1, 1])
        s.put(new Matrix4().makeScale(1, 1.1, 0.5).setPosition(x * 0.056, 0.178, 0.14), () =>
          s.lathe('cream', ball(0.036), { sides: 14, soft: true }),
        );
      for (const x of [-1, 1])
        s.pipe(
          'dark',
          [
            [x * 0.056 - 0.026, 0.172, 0.155],
            [x * 0.056, 0.163, 0.161],
            [x * 0.056 + 0.026, 0.172, 0.155],
          ],
          0.004,
          { sides: 6 },
        );
    });
    this.#hips.add(this.#bag);
    cook(this.#bag, (s) => {
      s.put(new Matrix4().makeScale(1.18, 1, 0.86), () =>
        s.lathe(
          'blue',
          [
            [0, -0.98],
            [0.12, -0.96],
            [0.16, -0.8],
            [0.205, -0.35],
            [0.235, 0.05],
            [0.225, 0.3],
            [0.2, 0.33],
          ],
          { sides: 26, soft: true, every: 0.08 },
        ),
      );
      s.bar('accent', [0, -0.75, 0.15], [0, 0.28, 0.196], 0.008, 8);
    });
    this.#show();
    weld(this.object);
  }

  pose(to: Pose): void {
    this.#pose = to;
  }
  /** It is there at once, for the first picture. */
  settle(): void {
    this.#settled = false;
  }
  #show(): void {
    const sleeps = this.#pose === 'sleep';
    for (const [key, group] of Object.entries(this.#mouths))
      group.scale.setScalar(key === (sleeps ? 'flat' : this.feels) ? 1 : 0);
    this.#bag.scale.setScalar(sleeps ? 1 : 0);
  }

  update(seconds: number, clock: number): void {
    const t = clock + this.#phase;
    const bends = BENDS[this.#pose];
    const k = this.#settled ? 1 - Math.exp(-seconds * 3.4) : 1;
    this.#settled = true;
    const to = (group: Group | undefined, x: number, y: number, z: number) => {
      if (!group) return;
      const { rotation } = group;
      rotation.set(
        rotation.x + (x - rotation.x) * k,
        rotation.y + (y - rotation.y) * k,
        rotation.z + (z - rotation.z) * k,
      );
    };
    const pose = this.#pose;
    const drift = pose === 'sleep' ? 0.35 : 1;
    for (const i of [0, 1]) {
      const side = i === 0 ? -1 : 1;
      const [ahead, out] = bends.arms[i] ?? [0, 0];
      let [fore, more, wide] = [bends.fores[i] ?? 0, 0.05 * Math.sin(t * 0.8 + i * 1.7) * drift, 0];
      if (pose === 'work')
        fore += 0.09 * Math.sin(t * (6.5 + i) + i) * (Math.sin(t * 0.5) > -0.3 ? 1 : 0);
      if (pose === 'eat' && i === 1) fore += 0.55 * Math.max(0, Math.sin(t * 1.1)) - 0.25;
      if (pose === 'garden') more += 0.16 * Math.sin(t * 1.3 + i * 2.4);
      if (pose === 'argue')
        more += 0.3 * Math.sin(t * 3.4 + i * 1.8) * Math.max(0, Math.sin(t * 0.9));
      if (pose === 'sing') wide = 0.16 * Math.sin(t * 1.2);
      if (pose === 'wave' && i === 1) wide = 0.28 * Math.sin(t * 5.2);
      if (pose === 'hold' && i === 1) fore += 0.2 * Math.sin(t * 7.5);
      if (pose === 'curl') more += 0.02 * Math.sin(t * 19);
      to(this.#arms[i], -(ahead + more), 0, side * (out + wide));
      to(
        this.#fores[i],
        -fore,
        0,
        pose === 'curl' ? -side * 0.55 : pose === 'work' ? -side * 0.18 : 0,
      );
      const [hip, spread] = bends.thighs[i] ?? [0, 0];
      const kick =
        pose === 'swim'
          ? 0.2 * Math.sin(t * 3.2 + i * Math.PI)
          : 0.06 * Math.sin(t * 0.6 + i * 2) * drift;
      to(this.#thighs[i], -(hip + kick), 0, side * spread);
      to(this.#shins[i], (bends.shins[i] ?? 0) + kick * 0.7, 0, 0);
    }
    to(this.#chest, bends.chest + 0.02 * Math.sin(t * 1.4), 0, 0.02 * Math.sin(t * 0.7));
    const [nod, turn] = bends.head;
    const beat = pose === 'argue' ? 0.07 * Math.sin(t * 4.1) : 0.04 * Math.sin(t * 0.53);
    to(
      this.#head,
      nod + beat,
      turn + this.looks + 0.12 * Math.sin(t * 0.37) * drift,
      0.03 * Math.sin(t * 0.61),
    );
    this.#show();
    // Everybody blinks, and whoever sleeps has the eyes closed.
    const blinks = (t * 0.29) % 1 < 0.035;
    this.#lids.scale.setScalar(pose === 'sleep' || blinks ? 1 : 0);
  }
}
