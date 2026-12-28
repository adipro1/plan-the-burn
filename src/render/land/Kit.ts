import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Mesh,
  Quaternion,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { type Steps, finish } from './Ahead.ts';
import { partsMaterial } from './Buildings.ts';

/**
 * A box of building blocks. Everything that is put together with it becomes one shape with one
 * material, so a whole building costs one draw call. x points right, z to the front.
 */
export type Spot = readonly [x: number, y: number, z: number];
interface Look {
  readonly color: number;
  readonly rough: number;
  readonly metal?: number;
}
const LOOKS = {
  concrete: { color: 0xa8a49a, rough: 0.9 },
  stone: { color: 0x8d8a83, rough: 0.92 },
  gravel: { color: 0x8a8172, rough: 0.98 },
  asphalt: { color: 0x4a4b4d, rough: 0.95 },
  white: { color: 0xdcdad3, rough: 0.6 },
  gloss: { color: 0xe9e7e0, rough: 0.3 },
  sheet: { color: 0x8c9499, rough: 0.45, metal: 0.5 },
  dark: { color: 0x3a4046, rough: 0.6 },
  black: { color: 0x15181b, rough: 0.7 },
  blue: { color: 0x2f5272, rough: 0.55 },
  navy: { color: 0x1c3350, rough: 0.55 },
  sky: { color: 0x4d9fd0, rough: 0.5 },
  sand: { color: 0xb9a67f, rough: 0.65 },
  cream: { color: 0xe6d9b8, rough: 0.6 },
  roof: { color: 0x7d8083, rough: 0.85 },
  glass: { color: 0x10181e, rough: 0.05 },
  /** A room behind glass: dark and shiny by day. Its lamp makes it warm in the evening. */
  room: { color: 0x534d41, rough: 0.07 },
  cell: { color: 0x0b1634, rough: 0.12, metal: 0.2 },
  hedge: { color: 0x33471f, rough: 0.95 },
  leaf: { color: 0x4b6b2a, rough: 0.95 },
  grass: { color: 0x56762f, rough: 0.98 },
  steel: { color: 0x9aa0a4, rough: 0.4, metal: 0.8 },
  chrome: { color: 0xc9ced2, rough: 0.2, metal: 0.95 },
  foil: { color: 0xd8941a, rough: 0.28, metal: 0.85 },
  yellow: { color: 0xe0a51f, rough: 0.55 },
  orange: { color: 0xc9561f, rough: 0.6 },
  red: { color: 0xb23428, rough: 0.55 },
  green: { color: 0x3f8f5f, rough: 0.6 },
  net: { color: 0x54806b, rough: 0.95 },
  lavender: { color: 0x7f6cae, rough: 0.95 },
  petal: { color: 0xb87a9c, rough: 0.95 },
  pink: { color: 0xc9628c, rough: 0.8 },
  violet: { color: 0x7a55a8, rough: 0.8 },
  wood: { color: 0x9a7448, rough: 0.85 },
  plank: { color: 0x6f4f31, rough: 0.85 },
  soot: { color: 0x241f1b, rough: 0.98 },
  /** A roughness above 1.5 marks what shines by itself. */
  screen: { color: 0x4aa8e0, rough: 2 },
  lamp: { color: 0xffe2a8, rough: 2 },
} as const satisfies Record<string, Look>;
export type LookName = keyof typeof LOOKS;

/** How much sky a surface sees, from 0 to 1, and how much lamp light falls on it. */
interface Light {
  readonly open?: number;
  readonly lamp?: number;
}

/** Everything standing on the ground is a little darker down there, up to this height, m. */
const FOOT = 1.6;
const UP = new Vector3(0, 1, 0);

/** All that is needed of a shape, three numbers for each corner. */
interface Corners {
  readonly place: ArrayLike<number>;
  readonly normal: ArrayLike<number>;
  readonly index: ArrayLike<number> | null;
}
const cornersOf = (shape: BufferGeometry): Corners => ({
  place: shape.getAttribute('position').array,
  normal: shape.getAttribute('normal').array,
  index: shape.index?.array ?? null,
});

/** Most blocks are plain boxes, so all of them are copies of this one. */
const BOX = cornersOf(new BoxGeometry(1, 1, 1));
function boxOf(x: number, y: number, z: number, w: number, h: number, d: number): Corners {
  const place = new Float32Array(BOX.place);
  for (let i = 0; i < place.length; i += 3) {
    place[i] = (place[i] ?? 0) * w + x;
    place[i + 1] = (place[i + 1] ?? 0) * h + y;
    place[i + 2] = (place[i + 2] ?? 0) * d + z;
  }
  return { ...BOX, place };
}

/** One block that waits to be made: its shape, its look and where it goes. */
interface Block {
  readonly shape: BufferGeometry | (() => BufferGeometry | Corners);
  readonly look: Look;
  readonly open: number;
  readonly lamp: number;
  readonly at: Matrix4;
  readonly floor: number;
  readonly size: number;
}

/** What the material for small parts reads from each corner, and how many numbers that takes. */
const LISTS = [
  ['position', 3],
  ['normal', 3],
  ['color', 3],
  ['color_1', 3],
  ['uv', 2],
] as const;
type Lists = Record<(typeof LISTS)[number][0], Float32Array<ArrayBuffer>>;
const listsFor = (corners: number) =>
  Object.fromEntries(LISTS.map(([name, n]) => [name, new Float32Array(corners * n)])) as Lists;
/** About so many corners are made in one step. That takes less than half a millisecond. */
const CORNERS_AT_ONCE = 1500;

export class Kit {
  /** Nothing is worked out before the whole is needed, so a kit costs little until then. */
  readonly #blocks: Block[] = [];
  #at = new Matrix4();
  #floor = 0;
  #size = 1;

  /** Everything after this is placed around a new middle, turned and scaled. */
  at(x: number, z: number, turn = 0, size = 1, y = 0): this {
    this.#at = new Matrix4().compose(
      new Vector3(x, y, z),
      new Quaternion().setFromAxisAngle(UP, turn),
      new Vector3(size, size, size),
    );
    this.#floor = y;
    this.#size = size;
    return this;
  }

  /** Adds a shape, or a function that makes it later. */
  add(
    shape: BufferGeometry | (() => BufferGeometry | Corners),
    look: LookName,
    { open = 1, lamp = 0 }: Light = {},
  ): this {
    this.#blocks.push({
      shape,
      look: LOOKS[look],
      open,
      lamp: look === 'room' ? lamp * 1.9 : lamp,
      at: this.#at,
      floor: this.#floor,
      size: this.#size,
    });
    return this;
  }

  /** A box that stands on `y`. */
  box([x, y, z]: Spot, [w, h, d]: Spot, look: LookName, light?: Light): this {
    return this.add(() => boxOf(x, y + h / 2, z, w, h, d), look, light);
  }

  /** A box that is turned around its own middle: `turn` around the upright, `lean` to the front. */
  tilted([x, y, z]: Spot, [w, h, d]: Spot, look: LookName, lean: number, turn = 0): this {
    return this.add(
      () => new BoxGeometry(w, h, d).rotateX(lean).rotateY(turn).translate(x, y, z),
      look,
    );
  }

  tube(
    [x, y, z]: Spot,
    r: number,
    h: number,
    look: LookName,
    { lying, top = r, sides = 18 }: { lying?: 'x' | 'z'; top?: number; sides?: number } = {},
  ): this {
    return this.add(() => {
      const shape = new CylinderGeometry(top, r, h, sides);
      if (lying === 'x') return shape.rotateZ(Math.PI / 2).translate(x, y, z);
      if (lying === 'z') return shape.rotateX(Math.PI / 2).translate(x, y, z);
      return shape.translate(x, y + h / 2, z);
    }, look);
  }

  cone([x, y, z]: Spot, r: number, h: number, look: LookName, sides = 16): this {
    return this.add(() => new ConeGeometry(r, h, sides).translate(x, y + h / 2, z), look);
  }

  ball([x, y, z]: Spot, r: number, look: LookName, { flat = 1, long = 1, sides = 16 } = {}): this {
    return this.add(
      () =>
        new SphereGeometry(r, sides, Math.ceil(sides * 0.6))
          .scale(long, flat, 1)
          .translate(x, y, z),
      look,
    );
  }

  /** The upper half of a ball. */
  dome([x, y, z]: Spot, r: number, look: LookName, sides = 24): this {
    return this.add(
      () => new SphereGeometry(r, sides, 9, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z),
      look,
    );
  }

  /** A turned shape from pairs of radius and height. */
  lathe(
    [x, y, z]: Spot,
    profile: readonly (readonly [number, number])[],
    look: LookName,
    sides = 20,
  ): this {
    const points = profile.map(([r, h]) => new Vector2(r, h));
    return this.add(() => new LatheGeometry(points, sides).translate(x, y, z), look);
  }

  /** A straight bar from one place to another. */
  beam(from: Spot, to: Spot, wide: number, look: LookName, sides = 6): this {
    return this.add(() => {
      const a = new Vector3(...from);
      const b = new Vector3(...to);
      const way = b.clone().sub(a);
      const shape = new CylinderGeometry(wide / 2, wide / 2, way.length(), sides, 1, sides < 5);
      shape.applyQuaternion(new Quaternion().setFromUnitVectors(UP, way.clone().normalize()));
      const middle = a.add(b).multiplyScalar(0.5);
      return shape.translate(middle.x, middle.y, middle.z);
    }, look);
  }

  /** A pipe along several places, with round knees. */
  pipe(points: readonly Spot[], r: number, look: LookName): this {
    points.forEach((point, i) => {
      const next = points[i + 1];
      if (next) this.beam(point, next, r * 2, look, 10);
      if (i > 0 && next) this.ball(point, r * 1.12, look, { sides: 8 });
    });
    return this;
  }

  bush([x, y, z]: Spot, r: number, look: LookName = 'hedge'): this {
    return this.add(
      () => new IcosahedronGeometry(r, 1).scale(1, 0.8, 1).translate(x, y + r * 0.55, z),
      look,
      { open: 0.85 },
    );
  }

  /** A soft lump of a row of plants, with few corners, because there are hundreds of them. */
  clump([x, y, z]: Spot, r: number, look: LookName, turn = 0): this {
    const lump = () => {
      const shape = new IcosahedronGeometry(r, 0);
      // Round light, although it is not round.
      shape.setAttribute('normal', shape.getAttribute('position').clone());
      shape.normalizeNormals();
      return shape.rotateY(turn).scale(1.15, 0.85, 1).translate(x, y, z);
    };
    return this.add(lump, look, { open: 0.9 });
  }

  /** A dish that looks up into the sky at an angle. */
  dish([x, y, z]: Spot, r: number, tilt = 0.7, look: LookName = 'white'): this {
    const bowl = Array.from(
      { length: 9 },
      (_, i) => new Vector2((r * i) / 8, 0.22 * r * (i / 8) ** 2),
    );
    const rim = bowl.toReversed().map((p) => new Vector2(p.x, p.y - 0.06));
    const turned = new Matrix4().makeRotationX(tilt).setPosition(x, y, z);
    this.add(() => new LatheGeometry([...bowl, ...rim], 32).applyMatrix4(turned), look);
    const head = new Vector3(0, 0.62 * r, 0).applyMatrix4(turned);
    for (const angle of [0.5, 2.6, 4.7]) {
      const foot = new Vector3(Math.cos(angle) * 0.72 * r, 0.11 * r, Math.sin(angle) * 0.72 * r);
      foot.applyMatrix4(turned);
      this.beam(foot.toArray(), head.toArray(), 0.035 * r, 'steel');
    }
    return this.ball(head.toArray(), 0.075 * r, 'dark', { sides: 8 });
  }

  /** Standing ribs, so that a wall of sheet metal does not look like cardboard. */
  ribs(
    from: number,
    to: number,
    y: number,
    z: number,
    h: number,
    look: LookName,
    step = 0.5,
  ): this {
    for (let x = from; x <= to + 0.01; x += step)
      this.box([x, y, z], [step * 0.36, h, 0.1], look, { open: 0.94 });
    return this;
  }
  /** The same along the side of a building. */
  sideRibs(
    from: number,
    to: number,
    y: number,
    x: number,
    h: number,
    look: LookName,
    step = 0.5,
  ): this {
    for (let z = from; z <= to + 0.01; z += step)
      this.box([x, y, z], [0.1, h, step * 0.36], look, { open: 0.94 });
    return this;
  }

  /** A band of windows with posts between them. Behind some of them the light is on. */
  windows(from: number, to: number, y: number, z: number, h: number, wide_ = 1.8): this {
    this.box([(from + to) / 2, y, z], [to - from, h, 0.12], 'glass');
    this.box([(from + to) / 2, y - 0.12, z + 0.06], [to - from + 0.3, 0.12, 0.34], 'steel');
    this.box([(from + to) / 2, y + h, z + 0.04], [to - from + 0.3, 0.12, 0.3], 'dark');
    const wide = (to - from) / Math.max(1, Math.round((to - from) / wide_));
    for (let x = from, i = 0; x <= to + 0.01; x += wide, i++) {
      this.box([x, y, z + 0.02], [0.1, h, 0.2], 'dark');
      const lit = (i * 7 + Math.round(y)) % 5 > 1 && x + wide <= to + 0.01;
      if (!lit) continue;
      // A blind that is half down here and there makes a room look used.
      const blind = i % 3 === 0 ? h * 0.35 : 0;
      this.box([x + wide / 2, y + 0.06, z], [wide - 0.16, h - 0.12 - blind, 0.14], 'room', {
        open: 0.02,
        lamp: 0.2,
      });
      if (blind)
        this.box([x + wide / 2, y + h - blind, z], [wide - 0.16, blind - 0.06, 0.15], 'cream', {
          open: 0.5,
          lamp: 0.08,
        });
    }
    return this;
  }

  /** A door for people, with a frame, a small window, a handle and a lamp over it. */
  door([x, y, z]: Spot, look: LookName = 'blue'): this {
    return this.box([x, y, z], [1.24, 2.3, 0.14], 'dark')
      .box([x, y, z + 0.03], [1.02, 2.16, 0.14], look)
      .box([x, y + 1.35, z + 0.05], [0.4, 0.55, 0.13], 'glass')
      .box([x + 0.38, y + 1, z + 0.12], [0.06, 0.24, 0.06], 'chrome')
      .box([x, y + 2.5, z + 0.14], [0.5, 0.12, 0.24], 'dark')
      .box([x, y + 2.45, z + 0.16], [0.4, 0.05, 0.16], 'lamp');
  }

  /** A roller door that is closed: slats in a frame, with bumpers at its feet. */
  gate([x, y, z]: Spot, w: number, h: number, look: LookName): this {
    this.box([x, y, z], [w + 0.5, h + 0.35, 0.16], 'dark').box(
      [x, y, z + 0.04],
      [w, h, 0.16],
      look,
    );
    for (let up = y + 0.35; up < y + h - 0.05; up += 0.42)
      this.box([x, up, z + 0.08], [w, 0.045, 0.12], 'dark', { open: 0.6 });
    return this.posts(x, z + 0.55, w + 0.9);
  }

  /** Two yellow and black posts left and right of a door. */
  posts(x: number, z: number, apart: number): this {
    for (const side of [-1, 1])
      for (let k = 0; k < 4; k++)
        this.tube([x + (side * apart) / 2, k * 0.26, z], 0.11, 0.26, k % 2 ? 'black' : 'yellow', {
          sides: 10,
        });
    return this;
  }

  /** A box with a fan in its top, as on every roof. */
  cooler([x, y, z]: Spot, w = 2, d = 1.6, h = 1.1): this {
    this.box([x, y, z], [w, 0.14, d], 'dark').box([x, y + 0.14, z], [w - 0.1, h, d - 0.1], 'sheet');
    for (let up = 0.35; up < h; up += 0.18)
      this.box([x, y + up, z + d / 2 - 0.03], [w - 0.35, 0.05, 0.06], 'dark');
    const r = Math.min(w, d) * 0.36;
    return this.tube([x, y + h + 0.14, z], r, 0.12, 'dark')
      .tube([x, y + h + 0.24, z], r * 0.86, 0.03, 'black')
      .box([x, y + h + 0.26, z], [r * 1.7, 0.03, 0.1], 'steel')
      .box([x, y + h + 0.26, z], [0.1, 0.03, r * 1.7], 'steel');
  }

  /** A rail with posts, along x or along z. */
  rail(from: Spot, to: Spot, look: LookName = 'steel', h = 1): this {
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const steps = Math.max(1, Math.round(long / 1.6));
    const point = (share: number, up: number): Spot => [
      from[0] + (to[0] - from[0]) * share,
      from[1] + (to[1] - from[1]) * share + up,
      from[2] + (to[2] - from[2]) * share,
    ];
    for (let i = 0; i <= steps; i++)
      this.beam(point(i / steps, 0), point(i / steps, h), 0.07, look);
    return this.beam(point(0, h), point(1, h), 0.07, look).beam(
      point(0, h * 0.52),
      point(1, h * 0.52),
      0.05,
      look,
    );
  }

  /** A ladder in a cage, up the side of something that faces the front. */
  ladder([x, y, z]: Spot, h: number, look: LookName = 'yellow'): this {
    for (const side of [-0.22, 0.22]) this.beam([x + side, y, z], [x + side, y + h, z], 0.06, look);
    for (let up = 0.3; up < h; up += 0.36)
      this.beam([x - 0.22, y + up, z], [x + 0.22, y + up, z], 0.04, look, 5);
    return this;
  }

  crate([x, y, z]: Spot, [w, h, d]: Spot): this {
    this.box([x, y, z], [w, h, d], 'wood');
    for (const up of [0.04, h - 0.16])
      this.box([x, y + up, z], [w + 0.07, 0.12, d + 0.07], 'plank');
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      this.box([x + (a * w) / 2, y, z + (b * d) / 2], [0.12, h, 0.12], 'plank');
    return this;
  }

  /** A sea container with ribs, doors at its right end. */
  container([x, y, z]: Spot, look: LookName, long = 6): this {
    this.box([x, y + 0.12, z], [long, 2.4, 2.4], look);
    for (const side of [-1, 1]) {
      for (let k = -long / 2 + 0.3; k < long / 2 - 0.1; k += 0.42)
        this.box([x + k, y + 0.3, z + side * 1.2], [0.18, 2, 0.09], look, { open: 0.85 });
      this.box([x, y, z + side * 1.18], [long + 0.04, 0.2, 0.14], 'dark');
      this.box([x, y + 2.42, z + side * 1.16], [long + 0.04, 0.14, 0.14], look, { open: 0.8 });
    }
    for (const at of [-0.7, -0.2, 0.2, 0.7])
      this.box([x + long / 2 + 0.03, y + 0.3, z + at], [0.06, 2, 0.05], 'steel');
    return this;
  }

  barrel([x, y, z]: Spot, look: LookName): this {
    return this.tube([x, y, z], 0.29, 0.88, look, { sides: 12 }).tube(
      [x, y + 0.42, z],
      0.305,
      0.05,
      look,
      { sides: 12 },
    );
  }

  /** A low roof with its ridge along x. */
  gable(
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    look: LookName,
    wall: LookName,
  ): this {
    const slope = Math.hypot(d / 2, h) + 0.5;
    const angle = Math.atan2(h, d / 2);
    for (const side of [-1, 1]) {
      this.add(
        () =>
          new BoxGeometry(w + 0.9, 0.18, slope)
            .rotateX(side * angle)
            .translate(0, y + h / 2 + 0.05, z + (side * d) / 4),
        look,
      );
      for (let x = -w / 2; x <= w / 2 + 0.01; x += 1.2)
        this.add(
          () =>
            new BoxGeometry(0.1, 0.1, slope)
              .rotateX(side * angle)
              .translate(x, y + h / 2 + 0.17, z + (side * d) / 4),
          look,
        );
    }
    this.box([0, y + h + 0.02, z], [w + 1, 0.18, 0.7], 'dark');
    return this.add(
      () =>
        new CylinderGeometry(0.02, 1, 1, 4)
          .rotateY(Math.PI / 4)
          .scale(w / 1.42, h, d / 1.42)
          .translate(0, y + h / 2, z),
      wall,
    );
  }

  /** The concrete that a building stands on, with joints and a kerb. */
  slab(w: number, d: number): this {
    this.box([0, -0.6, 0], [w, 0.66, d], 'concrete', { open: 1.7 });
    for (let x = -w / 2 + 6; x < w / 2 - 2; x += 6)
      this.box([x, 0.062, 0], [0.07, 0.008, d], 'stone', { open: 1.2 });
    for (let z = -d / 2 + 6; z < d / 2 - 2; z += 6)
      this.box([0, 0.062, z], [w, 0.008, 0.07], 'stone', { open: 1.2 });
    return this;
  }

  get empty(): boolean {
    return this.#blocks.length === 0;
  }
  /** How many blocks there are so far. */
  get blocks(): number {
    return this.#blocks.length;
  }

  /** Everything so far as one shape. The kit is empty afterwards. */
  shape(): BufferGeometry {
    return finish(this.steps());
  }

  /** The same in small steps. `ends` learns after how many corners each block ends. */
  *steps(ends: number[] = []): Steps<BufferGeometry> {
    const chunks: { lists: Lists; corners: number }[] = [];
    let made: { shape: Corners; block: Block; corners: number }[] = [];
    let [waiting, all] = [0, 0];
    const blocks = this.#blocks.splice(0);
    for (const [i, block] of blocks.entries()) {
      const own = typeof block.shape === 'function' ? block.shape() : block.shape;
      const shape = own instanceof BufferGeometry ? cornersOf(own) : own;
      const corners = shape.index?.length ?? shape.place.length / 3;
      made.push({ shape, block, corners });
      waiting += corners;
      ends.push((all += corners));
      if (waiting < CORNERS_AT_ONCE && i < blocks.length - 1) continue;
      yield;
      const lists = listsFor(waiting);
      let from = 0;
      for (const one of made) {
        paint(one.shape, one.block, lists, from);
        from += one.corners;
      }
      chunks.push({ lists, corners: waiting });
      [made, waiting] = [[], 0];
      yield;
    }
    const whole = new BufferGeometry();
    for (const [name, n] of LISTS) {
      const list = new Float32Array(all * n);
      let from = 0;
      for (const { lists, corners } of chunks) {
        list.set(lists[name], from);
        from += corners * n;
      }
      whole.setAttribute(name, new BufferAttribute(list, n));
      yield;
    }
    return whole;
  }

  mesh(name: string): Mesh {
    return standing(this.shape(), name);
  }
}

/** A shape from a kit as something that stands on the land. */
export function standing(shape: BufferGeometry, name: string): Mesh {
  const mesh = new Mesh(shape, kitMaterial());
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Writes the corners of a block, with everything that the material for small parts reads. */
function paint({ place, normal, index }: Corners, block: Block, to: Lists, from: number): void {
  const { look, open, lamp, floor, size } = block;
  const m = block.at.elements;
  const count = index?.length ?? place.length / 3;
  PAINT.set(look.color);
  const [red, green, blue] = [PAINT.r, PAINT.g, PAINT.b].map(Math.sqrt) as [number, number, number];
  const metal = look.metal ?? 0;
  const { position, normal: side, color, color_1: light, uv } = to;
  const [m0 = 0, m1 = 0, m2 = 0, , m4 = 0, m5 = 0, m6 = 0, , m8 = 0, m9 = 0, m10 = 0] = m;
  const [m12 = 0, m13 = 0, m14 = 0] = m.slice(12);
  for (let i = 0; i < count; i++) {
    const own = (index ? (index[i] ?? 0) : i) * 3;
    const [x, y, z] = [place[own] ?? 0, place[own + 1] ?? 0, place[own + 2] ?? 0];
    const [u, v, w] = [normal[own] ?? 0, normal[own + 1] ?? 0, normal[own + 2] ?? 0];
    const p = (from + i) * 3;
    const high = m1 * x + m5 * y + m9 * z + m13;
    position[p] = m0 * x + m4 * y + m8 * z + m12;
    position[p + 1] = high;
    position[p + 2] = m2 * x + m6 * y + m10 * z + m14;
    // Kits are only turned and scaled as a whole, so sides turn along with the corners.
    side[p] = (m0 * u + m4 * v + m8 * w) / size;
    side[p + 1] = (m1 * u + m5 * v + m9 * w) / size;
    side[p + 2] = (m2 * u + m6 * v + m10 * w) / size;
    color[p] = red;
    color[p + 1] = green;
    color[p + 2] = blue;
    const up = Math.min(1, Math.max(0, high - floor) / (FOOT * size));
    light[p] = Math.sqrt(open * (0.58 + 0.42 * up));
    light[p + 1] = lamp;
    const q = (from + i) * 2;
    uv[q] = look.rough;
    uv[q + 1] = metal;
  }
}
const PAINT = new Color();

let shared: ReturnType<typeof partsMaterial> | null = null;
/** One material for everything that is made with a kit. */
export const kitMaterial = () => (shared ??= partsMaterial());

/** Lets go of the shape of a mesh that no other mesh uses. */
export function letGo(mesh: Mesh): void {
  mesh.removeFromParent();
  mesh.geometry.dispose();
}

/** An empty shape has nothing to draw, so it is left out. */
export const meshOf = (kit: Kit, name: string): Mesh | null => (kit.empty ? null : kit.mesh(name));
