import { Color, Group, Matrix4, Mesh, type MeshStandardMaterial } from 'three';
import type { GuestKey } from '../../../../data/company/orbital.ts';
import { LOOKS, type Look, type LookName, looksOf } from '../../../rocket/looks.ts';
import { shadeOf } from '../../../rocket/shade.ts';
import { type Corner, Shape } from '../../../rocket/Shape.ts';
import { weld } from './weld.ts';

/** People who live up there, without helmets: a face, a haircut, coloured socks and no weight. */
type Hair =
  | 'short'
  | 'curls'
  | 'bun'
  | 'crest'
  | 'flat'
  | 'buzz'
  | 'plait'
  | 'long'
  | 'tower'
  | 'bald'
  | 'bob'
  | 'hood';
interface Person {
  readonly skin: number;
  readonly hair: number;
  readonly cut: Hair;
  readonly beard?: 'short' | 'long' | 'moustache';
  readonly glasses?: number;
  /** Something on the head that is seen from far away. */
  readonly on?: 'cap' | 'band' | 'headset' | 'pointed' | 'bowler';
  readonly socks: number;
  /** Guests do not wear the blue of the agency. */
  readonly suit?: number;
  readonly trim?: number;
}

/** The colours are those of the portraits. */
export const DWELLERS: Readonly<Record<string, Person>> = {
  ines: { skin: 0xd9a075, hair: 0x3b2a26, cut: 'short', on: 'cap', socks: 0xf4f7fb },
  bogdan: { skin: 0xefc09b, hair: 0xa9a39c, cut: 'short', socks: 0x6f2f33 },
  wanjiru: { skin: 0x6b4129, hair: 0x17100e, cut: 'curls', on: 'band', socks: 0xffcf5a },
  emil: { skin: 0xf3c9a9, hair: 0xd9b06a, cut: 'short', glasses: 0x8a9bb0, socks: 0x3fae6a },
  soledad: { skin: 0xa9683f, hair: 0x1b1413, cut: 'bun', socks: 0xe2502f },
  kenji: { skin: 0xecc096, hair: 0x2a2a30, cut: 'short', socks: 0x8a5a9e },
  priya: { skin: 0x9d6540, hair: 0x241614, cut: 'curls', socks: 0xff8a5a },
  callum: { skin: 0xf4cdb0, hair: 0xc9502a, cut: 'crest', socks: 0xffb71b },
  zofia: { skin: 0xf0c4a4, hair: 0x8c6f5a, cut: 'bun', socks: 0xd8432f },
  obinna: { skin: 0x4f3022, hair: 0x120d0c, cut: 'flat', glasses: 0xffcf5a, socks: 0x43d692 },
  maren: { skin: 0xeebf9e, hair: 0xb7a27c, cut: 'buzz', socks: 0x2a2f3a },
  tariq: {
    skin: 0xc88f63,
    hair: 0x1f1a1b,
    cut: 'short',
    beard: 'short',
    on: 'headset',
    socks: 0xf4f7fb,
  },
  odile: { skin: 0xefcdb6, hair: 0xeceff3, cut: 'plait', socks: 0x5cc0ff },
  davi: { skin: 0x8d5a3a, hair: 0x1a1211, cut: 'short', on: 'band', socks: 0xffcf5a },
} satisfies Readonly<Record<string, Person>>;
export const VISITORS: Readonly<Record<GuestKey, Person>> = {
  opera: {
    skin: 0xf2c6a6,
    hair: 0x8e2f1c,
    cut: 'tower',
    socks: 0xffcf5a,
    suit: 0x6d2a63,
    trim: 0xe8b64a,
  },
  buttons: {
    skin: 0xf0bf98,
    hair: 0xb9b2a8,
    cut: 'bald',
    beard: 'moustache',
    socks: 0xd8432f,
    suit: 0x3d6b4c,
    trim: 0xf0d9a0,
  },
  critic: {
    skin: 0xe9c5a8,
    hair: 0x23201f,
    cut: 'flat',
    glasses: 0x15161a,
    socks: 0xf4f7fb,
    suit: 0x2b2d35,
    trim: 0xf4f7fb,
  },
  lifts: {
    skin: 0xd79c70,
    hair: 0xe3b657,
    cut: 'long',
    socks: 0x2f86c9,
    suit: 0xc8352a,
    trim: 0xf4f7fb,
  },
  gnomes: {
    skin: 0xf3c3a0,
    hair: 0xf2f0ea,
    cut: 'bald',
    beard: 'long',
    on: 'pointed',
    socks: 0xd8432f,
    suit: 0x5b7a3a,
    trim: 0xf0d9a0,
  },
  perfume: {
    skin: 0xf6d5bd,
    hair: 0x141217,
    cut: 'bob',
    socks: 0xf4f7fb,
    suit: 0xe58aa6,
    trim: 0xfbe6ec,
  },
  gambler: {
    skin: 0xc98d62,
    hair: 0x5d5854,
    cut: 'short',
    beard: 'moustache',
    on: 'bowler',
    socks: 0x43a86f,
    suit: 0x7a4a2a,
    trim: 0xffcf5a,
  },
  raincoats: {
    skin: 0xeec49c,
    hair: 0x1b1c26,
    cut: 'hood',
    socks: 0x2f86c9,
    suit: 0xf0b41c,
    trim: 0x2a2f3a,
  },
};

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

const ball = (r: number, y = 0, flat = 1): Corner[] =>
  Array.from({ length: 13 }, (_, i): Corner => {
    const a = (i / 12) * Math.PI - Math.PI / 2;
    return [Math.max(0, Math.cos(a) * r), y + Math.sin(a) * r * flat];
  });
const limb = (long: number, top: number, low: number): Corner[] => [
  [0, -long - low * 0.7],
  [low * 0.75, -long - low * 0.35],
  [low, -long],
  [(top + low) / 2 + 0.004, -long / 2],
  [top, -top * 0.2],
  [top * 0.8, top * 0.5],
  [0, top * 0.8],
];
const HEAD = 0.168;
const paint = (color: number, rough = 0.75, fold = 0): Look => ({
  color: new Color(color),
  rough,
  metal: 0,
  skin: 0,
  fold,
  tubes: 0,
  wear: 0.05,
});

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

function addHead(s: Shape, { cut, beard, glasses, on }: Person): void {
  const y = 0.165;
  s.put(new Matrix4().makeScale(0.9, 1.06, 0.94).setPosition(0, y, 0), () =>
    s.lathe('cream', ball(HEAD), { sides: 30, soft: true }),
  );
  // Cheeks and chin make it less of an egg.
  s.put(new Matrix4().makeScale(1, 0.8, 0.85).setPosition(0, 0.075, 0.035), () =>
    s.lathe('cream', ball(0.108), { sides: 24, soft: true }),
  );
  for (const x of [-1, 1]) {
    s.put(new Matrix4().makeScale(0.45, 1, 0.7).setPosition(x * 0.153, 0.15, -0.004), () =>
      s.lathe('cream', ball(0.038), { sides: 14, soft: true }),
    );
    s.put(new Matrix4().makeScale(1, 1.1, 0.42).setPosition(x * 0.056, 0.178, 0.137), () =>
      s.lathe('white', ball(0.032), { sides: 16, soft: true }),
    );
    s.put(new Matrix4().makeScale(1, 1.1, 0.5).setPosition(x * 0.054, 0.177, 0.148), () =>
      s.lathe('dark', ball(0.0165), { sides: 12, soft: true }),
    );
    s.pipe(
      'bark',
      [
        [x * 0.024, 0.227, 0.147],
        [x * 0.056, 0.237, 0.14],
        [x * 0.092, 0.225, 0.121],
      ],
      0.0082,
      { sides: 7 },
    );
  }
  s.put(new Matrix4().makeScale(0.85, 1.1, 1).setPosition(0, 0.132, 0.158), () =>
    s.lathe('cream', ball(0.024), { sides: 14, soft: true }),
  );
  if (glasses !== undefined)
    for (const x of [-1, 1]) {
      s.put(new Matrix4().makeRotationX(Math.PI / 2).setPosition(x * 0.057, 0.177, 0.158), () =>
        s.lathe(
          'green',
          [
            [0.041, 0],
            [0.049, 0],
            [0.049, 0.009],
            [0.041, 0.009],
          ],
          { sides: 22, closed: true, bevel: 0.002 },
        ),
      );
      s.bar('green', [x * 0.104, 0.18, 0.156], [x * 0.155, 0.175, 0.01], 0.0045, 6);
    }
  if (glasses !== undefined) s.bar('green', [-0.012, 0.18, 0.166], [0.012, 0.18, 0.166], 0.0045, 6);
  /** Hair that covers the skull from this angle over the ears, a little larger than it. */
  const cover = (more: number, low: number, lean: number) =>
    s.put(new Matrix4().makeRotationX(lean).setPosition(0, y, -0.006), () =>
      s.put(new Matrix4().makeScale(0.93, 1.08, 0.98), () =>
        s.lathe(
          'bark',
          Array.from({ length: 11 }, (_, i): Corner => {
            const a = low + ((Math.PI / 2 - low) * i) / 10;
            return [Math.max(0, Math.cos(a) * HEAD * more), Math.sin(a) * HEAD * more];
          }),
          { sides: 28, soft: true },
        ),
      ),
    );
  const lock = (x: number, up: number, z: number, r: number, flat = 1) =>
    s.put(new Matrix4().makeScale(1, flat, 1).setPosition(x, up, z), () =>
      s.lathe('bark', ball(r), { sides: 14, soft: true }),
    );
  switch (cut) {
    case 'short':
      cover(1.07, 0.14, -0.42);
      for (const [x, z] of [
        [-0.07, 0.115],
        [-0.02, 0.13],
        [0.04, 0.125],
        [0.085, 0.1],
      ] as const)
        lock(x, 0.292, z, 0.04, 0.75);
      break;
    case 'buzz':
      cover(1.025, 0.22, -0.4);
      break;
    case 'flat':
      cover(1.05, 0.2, -0.4);
      s.box('bark', [0, 0.335, -0.012], [0.235, 0.075, 0.23], 0.03);
      break;
    case 'bun':
      cover(1.06, 0.1, -0.44);
      lock(0, 0.35, -0.1, 0.072);
      break;
    case 'curls':
      cover(1.08, 0, -0.5);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4;
        const h = 0.05 + 0.95 * (i / 25);
        const r = Math.sqrt(1 - h * h) * 0.185;
        const z = Math.sin(a) * r - 0.03;
        if (z > 0.1 && h < 0.55) continue;
        lock(Math.cos(a) * r, y + 0.02 + h * 0.175, z, 0.058);
      }
      break;
    case 'crest':
      cover(1.02, 0.25, -0.4);
      for (let i = 0; i < 6; i++) {
        const a = 0.5 + i * 0.36;
        lock(0, y + Math.sin(a) * 0.2, Math.cos(a) * 0.17, 0.05, 1.3);
      }
      break;
    case 'plait':
    case 'long': {
      cover(1.07, 0.06, -0.46);
      // Without weight it stands wherever it likes.
      const strands =
        cut === 'plait'
          ? [[0.03, 0.05]]
          : [
              [-0.09, 0],
              [-0.03, 0.05],
              [0.04, 0.02],
              [0.1, -0.02],
            ];
      for (const [i, [x = 0, up = 0]] of strands.entries())
        for (let k = 0; k < 8; k++)
          lock(
            x * (1 + k * 0.17) + 0.02 * Math.sin(k * 1.1 + i),
            0.27 + up + 0.035 * k,
            -0.13 - 0.026 * k + 0.02 * Math.cos(k + i),
            (cut === 'plait' ? 0.046 : 0.05) * (1 - k * 0.07),
          );
      if (cut === 'long') lock(-0.05, 0.3, 0.1, 0.06, 0.6);
      if (cut === 'long') lock(0.05, 0.31, 0.095, 0.06, 0.6);
      break;
    }
    case 'tower':
      cover(1.08, 0.05, -0.46);
      for (let k = 0; k < 4; k++)
        lock(0.012 * k, 0.33 + k * 0.062, -0.03 - k * 0.012, 0.11 - k * 0.019, 0.7);
      for (const x of [-1, 1]) lock(x * 0.14, 0.16, 0.05, 0.034, 1.8);
      break;
    case 'bald':
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.06 + (i / 8) * 0.88);
        lock(Math.cos(a) * 0.15, 0.15 + 0.012 * (i % 2), -Math.sin(a) * 0.15, 0.036, 1.25);
      }
      break;
    case 'bob':
      cover(1.1, -0.35, -0.24);
      for (const x of [-1, 1]) {
        lock(x * 0.135, 0.11, 0.05, 0.062, 1.5);
        lock(x * 0.05, 0.285, 0.125, 0.056, 0.62);
      }
      break;
    case 'hood':
      // The hood of a raincoat, because one never knows.
      s.put(new Matrix4().makeRotationX(-0.95).setPosition(0, y, -0.012), () =>
        s.lathe(
          'paint',
          Array.from({ length: 12 }, (_, i): Corner => {
            const a = -0.12 + ((Math.PI / 2 + 0.12) * i) / 11;
            return [Math.max(0, Math.cos(a) * 0.205), Math.sin(a) * 0.215];
          }),
          { sides: 28, soft: true },
        ),
      );
      lock(-0.05, 0.29, 0.1, 0.055, 0.6);
      lock(0.045, 0.292, 0.1, 0.055, 0.6);
      break;
  }
  if (beard === 'short')
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.08 + (i / 8) * 0.84);
      lock(Math.cos(a) * 0.118, 0.055 - 0.028 * Math.sin(a), 0.03 + Math.sin(a) * 0.082, 0.032);
    }
  if (beard === 'long')
    for (let k = 0; k < 5; k++)
      for (const x of [-1, 0, 1])
        lock(x * (0.075 - k * 0.013), 0.045 - k * 0.045, 0.1 + k * 0.022, 0.052 - k * 0.006);
  if (beard === 'moustache' || beard === 'long')
    for (const x of [-1, 1])
      s.pipe(
        'bark',
        [
          [x * 0.004, 0.108, 0.158],
          [x * 0.035, 0.106, 0.156],
          [x * 0.076, 0.122, 0.138],
        ],
        0.0125,
        { sides: 8 },
      );
  switch (on) {
    case 'cap':
      s.put(new Matrix4().makeRotationX(-0.1).setPosition(0, 0.24, 0), () => {
        s.lathe(
          'dark',
          [
            [0.168, 0],
            [0.172, 0.045],
            [0.165, 0.05],
          ],
          { sides: 28 },
        );
        s.lathe(
          'white',
          [
            [0.17, 0.045],
            [0.195, 0.09],
            [0.15, 0.125],
            [0, 0.135],
          ],
          { sides: 28, soft: true },
        );
        s.put(new Matrix4().makeScale(1, 0.16, 0.6).setPosition(0, 0.006, 0.15), () =>
          s.lathe('dark', ball(0.13), { sides: 20, soft: true }),
        );
      });
      break;
    case 'band':
      s.put(new Matrix4().makeRotationX(-0.2).setPosition(0, 0.235, 0), () =>
        s.lathe(
          'trim',
          [
            [0.16, -0.018],
            [0.176, -0.014],
            [0.174, 0.02],
            [0.158, 0.024],
          ],
          { sides: 30 },
        ),
      );
      break;
    case 'headset':
      s.pipe(
        'dark',
        [
          [-0.17, 0.16, 0],
          [-0.15, 0.31, 0],
          [0, 0.375, 0],
          [0.15, 0.31, 0],
          [0.17, 0.16, 0],
        ],
        0.012,
        { sides: 8 },
      );
      for (const x of [-1, 1])
        s.bar('dark', [x * 0.145, 0.155, 0], [x * 0.185, 0.155, 0], 0.042, 16, 0.01);
      break;
    case 'pointed':
      s.put(new Matrix4().makeRotationX(-0.22).setPosition(0, 0.225, 0), () => {
        s.lathe(
          'red',
          [
            [0.176, 0],
            [0.18, 0.03],
            [0.12, 0.16],
            [0.05, 0.31],
            [0, 0.38],
          ],
          { sides: 28, soft: true },
        );
        s.lathe(
          'white',
          [
            [0.172, -0.012],
            [0.19, -0.006],
            [0.19, 0.03],
            [0.17, 0.036],
          ],
          { sides: 28 },
        );
      });
      break;
    case 'bowler':
      s.put(new Matrix4().makeRotationX(-0.12).setPosition(0, 0.24, 0), () => {
        s.lathe(
          'dark',
          [
            [0.17, 0.004],
            [0.24, 0.014],
            [0.24, 0.026],
            [0.17, 0.02],
          ],
          { sides: 30, closed: true },
        );
        s.lathe(
          'dark',
          [
            [0.17, 0],
            [0.172, 0.07],
            [0.14, 0.13],
            [0.07, 0.155],
            [0, 0.16],
          ],
          { sides: 30, soft: true },
        );
        s.lathe(
          'red',
          [
            [0.171, 0.015],
            [0.177, 0.017],
            [0.177, 0.045],
            [0.171, 0.047],
          ],
          { sides: 30 },
        );
      });
      break;
    case undefined:
      break;
  }
}
