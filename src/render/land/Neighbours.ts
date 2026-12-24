import {
  Box3,
  type BufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLOT_SIZE } from '../../data/land.ts';
import type { Steps } from './Ahead.ts';
import { Kit, type Spot, kitMaterial } from './Kit.ts';
import { detail } from './far.ts';

/**
 * The land of the neighbours: a fence of wood, and what each of them loves. Everything is placed
 * around the middle of the plot, x to the right and z to the front.
 */
const [WIDE, DEEP] = [PLOT_SIZE[0] - 6, PLOT_SIZE[1] - 5];
const [RIGHT, FRONT] = [WIDE / 2, DEEP / 2];
/** Half the width of the gate in front, m. */
const GATE = 2.1;

/** Where the gate hangs. */
export const HINGE = [-GATE, FRONT] as const;

/** The height of the ground around the middle of the plot, m. */
export type Ground = (x: number, z: number) => number;

/** Things that belong together, and leave together when the land is sold. */
export interface Piece {
  /** Where its corners lie in the list, and how many there are. */
  readonly from: number;
  readonly count: number;
  /** The middle of its foot, m. */
  readonly foot: readonly [x: number, y: number, z: number];
}

class Field {
  readonly kit = new Kit();
  readonly pieces: Piece[] = [];
  readonly #parts: BufferGeometry[] = [];
  #from = 0;
  #count = 0;
  readonly ground: Ground;
  constructor(ground: Ground) {
    this.ground = ground;
  }
  /** Everything after this stands here, on the ground. */
  at(x: number, z: number, turn = 0, size = 1): Kit {
    return this.kit.at(x, z, turn, size, this.ground(x, z));
  }
  /** Puts everything since the last time together, so that no step takes long. */
  gather(): void {
    if (this.kit.empty) return;
    const part = this.kit.shape();
    this.#count += part.getAttribute('position').count;
    this.#parts.push(part);
  }
  /** What has been built since the last piece is a piece of its own. */
  piece(): void {
    this.gather();
    if (this.#count === this.#from) return;
    const box = new Box3();
    for (const part of this.#parts.slice(this.#begun)) {
      part.computeBoundingBox();
      if (part.boundingBox) box.union(part.boundingBox);
    }
    this.#begun = this.#parts.length;
    const { min, max } = box;
    this.pieces.push({
      from: this.#from,
      count: this.#count - this.#from,
      foot: [(min.x + max.x) / 2, Math.max(min.y, -4), (min.z + max.z) / 2],
    });
    this.#from = this.#count;
  }
  #begun = 0;
  shape(): BufferGeometry {
    const shape = mergeGeometries(this.#parts);
    for (const part of this.#parts) part.dispose();
    return shape;
  }
}

function* fence(field: Field): Steps {
  const { kit, ground } = field;
  const run = (from: readonly [number, number], to: readonly [number, number]) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const steps = Math.max(1, Math.round(long / 2.7));
    let last: Spot | null = null;
    for (let i = 0; i <= steps; i++) {
      const [x, z] = [
        from[0] + ((to[0] - from[0]) * i) / steps,
        from[1] + ((to[1] - from[1]) * i) / steps,
      ];
      const y = ground(x, z);
      // Nobody has cut these posts with a machine.
      const lean = Math.sin(i * 7.7 + long) * 0.05;
      kit.beam([x, y - 0.2, z], [x + lean, y + 1.42 + lean, z - lean], 0.2, 'wood', 6);
      if (last)
        for (const up of [0.5, 0.98])
          kit.beam([last[0], last[1] + up, last[2]], [x, y + up + lean * 0.6, z], 0.12, 'wood', 5);
      last = [x, y, z];
    }
  };
  kit.at(0, 0);
  run([-RIGHT, FRONT], [-GATE, FRONT]);
  run([GATE, FRONT], [RIGHT, FRONT]);
  field.gather();
  yield;
  run([-RIGHT, FRONT], [-RIGHT, -FRONT]);
  field.gather();
  yield;
  run([RIGHT, FRONT], [RIGHT, -FRONT]);
  field.gather();
  yield;
  run([-RIGHT, -FRONT], [RIGHT, -FRONT]);
  field.piece();
  // The gate stands open a little.
  field.at(-GATE, FRONT, 0.42);
  for (const up of [0.25, 0.62, 0.99, 1.3])
    kit.box([GATE * 0.95, up, 0], [3.8, 0.13, 0.07], 'cream');
  for (const x of [0.12, 1.95, 3.8]) kit.box([x, 0.2, 0.03], [0.13, 1.28, 0.08], 'cream');
  kit.beam([0.12, 0.3, 0.08], [3.8, 1.3, 0.08], 0.1, 'cream', 4);
}

/** A small house: walls, a steep roof, a door, a window with a lamp behind it, a chimney. */
function hut(
  field: Field,
  x: number,
  z: number,
  turn: number,
  {
    w = 5.4,
    d = 4.2,
    h = 2.6,
    wall = 'cream',
    roof = 'red',
    door = 'green',
  }: {
    w?: number;
    d?: number;
    h?: number;
    wall?: 'cream' | 'wood' | 'plank' | 'stone' | 'gloss' | 'sky';
    roof?: 'red' | 'dark' | 'orange' | 'blue' | 'green';
    door?: 'green' | 'blue' | 'red' | 'white' | 'yellow';
  } = {},
): void {
  field.piece();
  const kit = field.at(x, z, turn);
  kit.box([0, -0.4, 0], [w + 0.3, 0.6, d + 0.3], 'stone').box([0, 0.2, 0], [w, h, d], wall);
  if (wall === 'wood' || wall === 'plank')
    for (let k = -w / 2 + 0.2; k < w / 2; k += 0.42)
      kit.box([k, 0.2, d / 2 + 0.02], [0.06, h, 0.06], 'dark', { open: 0.6 });
  kit.gable(h + 0.2, 0, w, d, 1.7, roof, wall === 'gloss' ? 'cream' : wall);
  kit.door([-w / 4, 0.2, d / 2 + 0.05], door);
  kit.windows(w / 4 - 0.8, w / 4 + 0.8, 1.1, d / 2 + 0.03, 1.1, 0.8);
  for (const side of [-1.15, 1.15])
    kit.box([w / 4 + side, 1.05, d / 2 + 0.08], [0.5, 1.2, 0.08], door);
  kit.box([w / 4, 0.86, d / 2 + 0.3], [1.9, 0.24, 0.36], 'plank');
  for (const [k, look] of [
    [-0.7, 'pink'],
    [-0.25, 'yellow'],
    [0.2, 'red'],
    [0.65, 'pink'],
  ] as const)
    kit.bush([w / 4 + k, 1.02, d / 2 + 0.32], 0.2, look);
  kit
    .box([w / 3.2, h + 0.9, -d / 5], [0.6, 1.9, 0.6], 'stone')
    .box([w / 3.2, h + 2.8, -d / 5], [0.76, 0.16, 0.76], 'dark');
  field.piece();
}

/** A fruit tree, made by hand from a few soft balls so that it stays small beside the real trees. */
function fruit(field: Field, x: number, z: number, look: 'red' | 'yellow' | 'orange'): void {
  field.piece();
  const kit = field.at(x, z, x);
  kit.beam([0, -0.2, 0], [0.1, 2, 0], 0.26, 'plank', 6);
  for (let k = 0; k < 13; k++) {
    // Lumps around the middle, smaller and lighter further up.
    const [a, up] = [k * 2.4, k / 12];
    const out = 0.95 * Math.sqrt(1 - (up * 1.7 - 0.7) ** 2 * 0.9);
    kit.bush(
      [Math.cos(a) * out, 1.35 + up * 1.7, Math.sin(a) * out],
      0.72 - 0.22 * up,
      k % 3 ? 'leaf' : 'hedge',
    );
  }
  for (let k = 0; k < 16; k++) {
    const a = k * 2.4;
    const up = 1.8 + ((k * 0.37) % 1.6);
    const r = 1.5 - Math.abs(up - 2.2) * 0.6;
    kit.ball([Math.cos(a) * r, up, Math.sin(a) * r], 0.13, look, { sides: 6 });
  }
  field.piece();
}

/** Rows of something that grows, on dark earth. */
function* rows(
  field: Field,
  [x, z]: readonly [number, number],
  [w, d]: readonly [number, number],
  looks: readonly (
    | 'leaf'
    | 'green'
    | 'violet'
    | 'yellow'
    | 'red'
    | 'hedge'
    | 'orange'
    | 'pink'
    | 'lavender'
    | 'petal'
  )[],
  { step = 1.15, r = 0.42, apart = 1.5 } = {},
): Steps {
  field.piece();
  const lines = Math.max(1, Math.round(d / apart));
  for (let j = 0; j < lines; j++) {
    const at = z - d / 2 + (j + 0.5) * (d / lines);
    const look = looks[j % looks.length] ?? 'leaf';
    // The earth follows the ground in short pieces.
    for (let k = 0; k < 4; k++)
      field
        .at(x - w / 2 + ((k + 0.5) * w) / 4, at)
        .box([0, -0.12, 0], [w / 4 + 0.1, 0.24, apart * 0.62], 'soot', { open: 1.4 });
    for (let k = -w / 2 + step / 3, i = 0; k < w / 2; k += step * 0.75, i++) {
      const chance = Math.abs(Math.sin(i * 12.99 + j * 78.23) * 43758.5) % 1;
      const grown = r * (0.72 + 0.5 * chance);
      field
        .at(x + k, at + (chance - 0.5) * 0.3)
        .clump([0, grown * 0.55, 0], grown, chance < 0.16 ? 'leaf' : look, chance * 6);
      if (i % 12 === 11) yield;
    }
    // A few rows at a time leave together.
    if (j % 3 === 2) field.piece();
    else field.gather();
    yield;
  }
  field.piece();
}

function trough(field: Field, x: number, z: number, turn: number): void {
  field
    .at(x, z, turn)
    .box([0, 0.2, 0], [2.4, 0.5, 0.8], 'steel')
    .box([0, 0.66, 0], [2.2, 0.05, 0.62], 'sky')
    .box([-0.9, 0, 0], [0.12, 0.3, 0.7], 'dark')
    .box([0.9, 0, 0], [0.12, 0.3, 0.7], 'dark');
}

function bales(field: Field, x: number, z: number): void {
  for (const [a, b, up, turn] of [
    [0, 0, 0, 0.1],
    [1.9, 0.3, 0, -0.15],
    [0.9, 0.1, 1.5, 0.05],
  ] as const) {
    const kit = field.at(x + a, z + b, turn);
    kit.tube([0, 0.78 + up, 0], 0.78, 1.5, 'sand', { lying: 'z', sides: 16 });
    kit.tube([0, 0.78 + up, 0], 0.42, 1.53, 'yellow', { lying: 'z', sides: 12 });
  }
}

type Owner = (field: Field) => Steps;

function* shepherd(field: Field): Steps {
  hut(field, -19.5, -11.5, 0.5, { wall: 'wood', roof: 'dark', door: 'green' });
  yield;
  trough(field, -10.5, -13.4, 0.2);
  bales(field, -13.4, -14.4);
  field.piece();
  yield;
  // A shelter that is open to the front, with straw on its floor.
  const kit = field.at(15, -12.6, -0.12);
  kit
    .box([0, 0, -2], [8, 2.5, 0.14], 'plank')
    .box([0, 0, 0], [7.8, 0.12, 4], 'sand', { open: 0.6 });
  for (const x of [-3.9, 3.9])
    kit.box([x, 0, 0], [0.14, 2.5, 4], 'wood').box([x, 0, 2], [0.24, 2.9, 0.24], 'plank');
  kit.tilted([0, 2.95, 0], [8.8, 0.16, 5.2], 'red', -0.12);
  fruit(field, 22.6, 11, 'red');
  yield;
  fruit(field, -22.5, 9.5, 'red');
  yield;
}

function* beekeeper(field: Field): Steps {
  yield* rows(field, [-12.6, -1.5], [23, 25], ['lavender', 'lavender', 'lavender', 'petal'], {
    step: 0.95,
    r: 0.46,
    apart: 1.9,
  });
  // Hives like small painted houses, each in its own colour so that the bees find home.
  const looks = ['yellow', 'sky', 'gloss', 'orange', 'green', 'pink'] as const;
  for (let k = 0; k < 11; k++) {
    const row = k < 6 ? 0 : 1;
    if (k === 6) field.piece();
    yield;
    const kit = field.at(5.6 + (k - row * 5.5) * 3.1, -6 + row * 6.4, 0.08 * Math.sin(k * 3), 1.25);
    const look = looks[(k * 5) % 6] ?? 'yellow';
    for (const [a, b] of [
      [-0.4, -0.35],
      [0.4, -0.35],
      [-0.4, 0.35],
      [0.4, 0.35],
    ] as const)
      kit.box([a, 0, b], [0.09, 0.4, 0.09], 'plank');
    kit.box([0, 0.38, 0], [1.05, 0.56, 0.9], look).box([0, 0.97, 0], [1.05, 0.5, 0.9], look);
    kit
      .box([0, 0.94, 0], [1.1, 0.04, 0.95], 'dark')
      .box([0, 0.46, 0.46], [0.6, 0.07, 0.05], 'black');
    kit
      .box([0, 0.38, 0.58], [0.9, 0.05, 0.28], 'wood')
      .box([0, 1.47, 0], [1.24, 0.12, 1.1], 'steel');
  }
  hut(field, 18.5, -12.6, -0.35, { wall: 'cream', roof: 'orange', door: 'yellow' });
  yield;
  fruit(field, 6.5, -14.4, 'yellow');
  yield;
  fruit(field, 11, -13.6, 'yellow');
  yield;
  yield* rows(field, [15, 9.4], [15, 4.4], ['yellow', 'orange'], {
    step: 0.9,
    r: 0.34,
    apart: 1.4,
  });
}

function* teacher(field: Field): Steps {
  hut(field, -15, -9.5, 0.3, { w: 7.4, d: 5, h: 2.9, wall: 'gloss', roof: 'red', door: 'blue' });
  yield;
  for (const [x, z] of [
    [8, -12],
    [14, -12.6],
    [20, -11.6],
    [8.6, -5],
    [14.4, -5.6],
    [20.4, -4.8],
    [21, 3],
  ] as const) {
    fruit(field, x, z, x > 15 ? 'yellow' : 'red');
    yield;
  }
  yield* rows(field, [-14, 6], [13, 6], ['leaf', 'orange', 'green', 'red'], {
    step: 0.95,
    r: 0.33,
    apart: 1.5,
  });
  // A swing between two of her trees, and a slate on a stand for lessons outside.
  const kit = field.at(6, 6, 0.4);
  for (const x of [-1.6, 1.6])
    for (const z of [-0.9, 0.9]) kit.beam([x, 0, z], [x, 2.8, 0], 0.14, 'wood');
  kit.beam([-1.8, 2.8, 0], [1.8, 2.8, 0], 0.15, 'wood').box([0, 0.6, 0], [0.9, 0.07, 0.35], 'red');
  for (const x of [-0.4, 0.4]) kit.beam([x, 0.62, 0], [x, 2.8, 0], 0.04, 'cream', 4);
  field.piece();
  yield;
  field
    .at(-5.4, -5, -0.2)
    .box([0, 0.9, 0], [2.4, 1.4, 0.1], 'wood')
    .box([0, 1, 0.04], [2.2, 1.2, 0.08], 'black');
}

function* builder(field: Field): Steps {
  hut(field, -17, -10, 0.2, { w: 8, d: 6, h: 3.3, wall: 'plank', roof: 'dark', door: 'red' });
  yield;
  for (const [x, z, n] of [
    [2, -11, 6],
    [6, -11, 4],
    [2.4, -6.5, 3],
  ] as const) {
    const kit = field.at(x, z);
    for (let k = 0; k < n; k++)
      kit.box([0, 0.1 + k * 0.32, 0], [3.4, 0.26, 1.5], k % 2 ? 'wood' : 'plank');
  }
  field.piece();
  yield;
  field.at(13, -10.5, 0.1).container([0, 0, 0], 'green');
  for (let k = 0; k < 10; k++)
    field
      .at(12 + (k % 4) * 1.5 + (k > 6 ? 0.75 : 0), -3 - Math.floor(k / 4) * 1.4)
      .tube([0, 0.5, 0], 0.62, 1.2, 'concrete', { lying: 'z', sides: 14 });
  field.piece();
  yield;
  field
    .at(-8, 3)
    .cone([0, -0.1, 0], 3.2, 2, 'sand', 18)
    .cone([4.6, -0.1, 1], 2.4, 1.5, 'gravel', 16);
  field.piece();
  yield;
  bales(field, 18, 6);
}

function* gardener(field: Field): Steps {
  hut(field, -20, -12, 0.4, { wall: 'wood', roof: 'green', door: 'yellow' });
  yield;
  yield* rows(
    field,
    [-6, 2],
    [30, 21],
    ['leaf', 'red', 'green', 'orange', 'leaf', 'violet', 'green', 'yellow'],
    { step: 1.2, r: 0.46, apart: 2 },
  );
  // A glasshouse: frames of white, green behind them.
  const kit = field.at(18, -4);
  for (let k = -8; k <= 8; k += 1.6) {
    for (const side of [-1, 1]) {
      kit.beam([side * 3, 0, k], [side * 3, 2, k], 0.1, 'gloss', 4);
      kit.beam([side * 3, 2, k], [0, 3.6, k], 0.1, 'gloss', 4);
    }
    for (const x of [-1.8, 0, 1.8]) kit.bush([x, 0.3, k], 0.75, k % 3.2 ? 'leaf' : 'green');
  }
  for (const [x, y] of [
    [-3, 2],
    [3, 2],
    [0, 3.6],
    [-3, 0.1],
    [3, 0.1],
  ] as const)
    kit.box([x, y, 0], [0.12, 0.12, 16], 'gloss');
}

function* fisherman(field: Field): Steps {
  hut(field, -16, -10, 0.35, { wall: 'sky', roof: 'dark', door: 'white' });
  yield;
  for (const [x, z, turn, look] of [
    [1, -8, 0.3, 'red'],
    [9, -9.5, -0.2, 'blue'],
  ] as const) {
    field.piece();
    yield;
    // A boat with its keel up.
    const kit = field.at(x, z, turn);
    kit.ball([0, 0.2, 0], 1.15, look, { long: 2.7, flat: 0.95, sides: 18 });
    kit.box([0, 1.2, 0], [5.2, 0.16, 0.14], 'wood').box([0, 0.12, 0], [6.4, 0.14, 2.4], 'gloss');
  }
  field.piece();
  yield;
  for (const x of [4, 9, 14, 19]) field.at(x, 3).beam([0, 0, 0], [0, 2.4, 0], 0.14, 'wood');
  field.at(11.5, 3).box([0, 2.2, 0], [15.4, 0.1, 0.1], 'wood');
  for (let k = -7; k < 7; k += 0.6)
    field.at(11.5 + k, 3).box([0, 0.5 + 0.25 * Math.sin(k * 1.4), 0], [0.05, 1.8, 0.05], 'cream');
  field.piece();
  yield;
  for (let k = 0; k < 9; k++)
    field
      .at(-6 + (k % 3) * 1.1, 4 + Math.floor(k / 3) * 1.2)
      .ball([0, 0.35, 0], 0.4, k % 2 ? 'orange' : 'yellow', { sides: 10 });
}

function* painter(field: Field): Steps {
  hut(field, -14, -9, 0.3, { w: 7, d: 5, wall: 'gloss', roof: 'blue', door: 'yellow' });
  yield;
  yield* rows(field, [10, -7], [25, 13], ['yellow', 'red', 'pink', 'violet', 'orange'], {
    step: 0.95,
    r: 0.42,
    apart: 1.6,
  });
  for (const [x, z, look] of [
    [-6, 4, 'sky'],
    [-1, 6, 'red'],
  ] as const) {
    field.piece();
    yield;
    const kit = field.at(x, z, 0.3);
    for (const side of [-0.6, 0.6]) kit.beam([side, 0, 0.2], [side * 0.3, 2.6, 0], 0.09, 'wood');
    kit
      .beam([0, 0, -0.9], [0, 2.4, 0], 0.09, 'wood')
      .tilted([0, 1.6, 0.16], [1.7, 1.3, 0.07], 'gloss', -0.12);
    kit
      .tilted([0, 1.4, 0.21], [1.5, 0.6, 0.05], 'green', -0.12)
      .tilted([0.1, 1.9, 0.16], [1.3, 0.35, 0.05], look, -0.12);
  }
  fruit(field, 20, 9, 'orange');
  yield;
}

function* widow(field: Field): Steps {
  hut(field, -8, -10, 0.1, { w: 9, d: 5.4, h: 3, wall: 'cream', roof: 'red', door: 'green' });
  yield;
  yield* rows(field, [-8, -3.4], [10, 2.6], ['red', 'pink'], { step: 0.85, r: 0.4, apart: 1.3 });
  // The washing dries between two posts.
  for (const x of [6, 18])
    field
      .at(x, -6)
      .beam([0, 0, 0], [0, 2.4, 0], 0.13, 'wood')
      .box([0, 2.3, 0], [0.1, 0.1, 1.2], 'wood');
  field.at(12, -6).box([0, 2.3, 0.4], [12, 0.03, 0.03], 'cream');
  (['gloss', 'sky', 'gloss', 'yellow', 'pink', 'gloss', 'red'] as const).forEach((look, k) => {
    field
      .at(7.4 + k * 1.55, -5.6)
      .box([0, 1.1 + (k % 3) * 0.2, 0], [1.2, 1.2 - (k % 3) * 0.2, 0.05], look);
  });
  for (const [x, z] of [
    [20, 6],
    [-20, 2],
    [-21, -9],
    [14, 8],
  ] as const)
    fruit(field, x, z, 'red');
}

function* mayor(field: Field): Steps {
  hut(field, 0, -9, 0, { w: 12, d: 7, h: 4.2, wall: 'gloss', roof: 'dark', door: 'blue' });
  yield;
  for (const side of [-1, 1]) {
    for (let k = 0; k < 9; k++) field.at(side * 3, 14 - k * 1.8).bush([0, 0, 0], 0.7, 'hedge');
    yield* rows(field, [side * 14, 4], [14, 6], ['red', 'yellow', 'petal'], {
      step: 0.9,
      r: 0.36,
      apart: 1.4,
    });
  }
  field.piece();
  yield;
  // Himself, in stone, a little larger than he is.
  const kit = field.at(14, -9);
  kit
    .box([0, 0, 0], [1.8, 1.8, 1.8], 'stone')
    .tube([0, 1.8, 0], 0.5, 1.7, 'concrete', { top: 0.34 })
    .ball([0, 3.9, 0], 0.4, 'concrete');
  kit.beam([0.35, 3.1, 0], [1.3, 3.9, 0.3], 0.22, 'concrete');
}

function* hermit(field: Field): Steps {
  hut(field, -6, -8, 0.6, { w: 4.6, d: 4, h: 2.3, wall: 'stone', roof: 'green', door: 'red' });
  yield;
  for (let k = 0; k < 30; k++)
    field
      .at(-13 + (k % 10) * 0.52, -10)
      .tube([0, 0.26 + Math.floor(k / 10) * 0.46, 0], 0.25, 1.6, 'wood', { lying: 'z', sides: 8 });
  field.piece();
  yield;
  for (let k = 0; k < 11; k++) {
    // His circle of stones. Nobody has dared to ask.
    const a = (k / 11) * Math.PI * 2;
    field
      .at(11 + Math.cos(a) * 5.4, -1 + Math.sin(a) * 5.4, a)
      .box([0, -0.3, 0], [0.8, 2.2 + Math.sin(k * 5) * 0.5, 0.6], 'stone');
  }
  fruit(field, 1, -13, 'yellow');
  yield;
}

/** In the order in which their land comes up for sale, as in `NEIGHBOURS`. By plot. */
const OWNERS: Readonly<Record<number, Owner>> = {
  0: shepherd,
  3: beekeeper,
  4: teacher,
  5: builder,
  6: gardener,
  7: fisherman,
  8: painter,
  9: widow,
  10: mayor,
  11: hermit,
};

export interface NeighbourLand {
  readonly mesh: Mesh;
  /** The fence comes first, then the gate, then everything behind it. */
  readonly pieces: readonly Piece[];
}

/** The fenced land of the neighbour who owns this plot, in steps of a thousandth of a second or so. */
export function* neighbourLand(plot: number, ground: Ground): Steps<NeighbourLand> {
  const field = new Field(ground);
  yield* fence(field);
  yield;
  field.piece();
  yield;
  yield* (OWNERS[plot] ?? shepherd)(field);
  field.piece();
  yield;
  const mesh = new Mesh(field.shape(), kitMaterial());
  mesh.name = 'neighbour';
  mesh.castShadow = mesh.receiveShadow = true;
  yield;
  yield* detail.prepare(mesh.geometry);
  return { mesh, pieces: field.pieces };
}

/** The board at the gate: small and brown at first, larger and golden once the land is for sale. */
export const SIGN = {
  waits: { at: [5.4, FRONT + 0.7], size: [2.7, 1.35], y: 1.1 },
  ready: { at: [6, FRONT + 0.9], size: [5, 2.5], y: 1.3 },
} as const;

/** The posts and the frame of the board. The words hang in front of it. */
export function signPosts(ready: boolean, ground: Ground): Kit {
  const {
    at: [x, z],
    size: [w, h],
    y,
  } = ready ? SIGN.ready : SIGN.waits;
  const kit = new Kit().at(x, z, 0, 1, ground(x, z));
  const thick = ready ? 0.24 : 0.16;
  for (const side of [-1, 1]) {
    kit.box(
      [side * (w / 2 - 0.3), -0.3, -0.16],
      [thick, y + h + (ready ? 0.75 : 0.4), thick],
      'plank',
    );
    kit.box(
      [side * (w / 2 - 0.3), y + h + (ready ? 0.45 : 0.1), -0.16],
      [thick + 0.1, 0.09, thick + 0.1],
      'dark',
    );
  }
  kit.box([0, y - 0.1, -0.04], [w + 0.2, h + 0.2, 0.1], ready ? 'plank' : 'wood');
  if (!ready) return kit;
  // Lamps over it, so that it can be read in the evening too, and a bunch of flowers.
  for (const side of [-1.5, 0, 1.5])
    kit
      .beam([side, y + h + 0.1, 0], [side, y + h + 0.35, 0.6], 0.06, 'dark', 5)
      .box([side, y + h + 0.26, 0.6], [0.5, 0.1, 0.24], 'dark')
      .box([side, y + h + 0.22, 0.6], [0.4, 0.05, 0.18], 'lamp');
  for (const [k, look] of [
    [-2, 'yellow'],
    [-1.3, 'red'],
    [-0.6, 'yellow'],
    [0.6, 'pink'],
    [1.3, 'yellow'],
    [2, 'red'],
  ] as const)
    kit.bush([k, 0, 0.35], 0.4, 'leaf').bush([k, 0.42, 0.4], 0.24, look);
  return kit;
}

/** Where the neighbour stands, around the middle of the plot, and whether there are sheep. */
export const NEIGHBOUR = { at: [2.9, FRONT + 1.6], turn: -Math.PI / 2 + 0.3, flock: 0 } as const;

/** One sheep that looks along x: a lot of wool, a black face, thin legs. */
function sheep(): Kit {
  const kit = new Kit();
  for (const [x, y, z, r] of [
    [0, 0.86, 0, 0.5],
    [0.36, 0.9, 0.04, 0.42],
    [-0.4, 0.86, -0.03, 0.44],
    [0.02, 1.02, 0.12, 0.4],
    [-0.16, 0.98, -0.16, 0.38],
  ] as const)
    kit.ball([x, y, z], r, 'cream', { sides: 8 });
  kit
    .ball([0.86, 0.94, 0], 0.2, 'black', { long: 1.45, sides: 8 })
    .ball([0.72, 1.12, 0], 0.2, 'cream', { sides: 7 });
  for (const side of [-1, 1]) {
    kit.box([0.76, 1, side * 0.24], [0.1, 0.07, 0.22], 'black');
    for (const x of [-0.38, 0.38]) kit.box([x, 0, side * 0.2], [0.11, 0.52, 0.11], 'black');
  }
  return kit;
}

const FLOCK = 9;

/** How far everybody walks after the gate, m. From near by that is out of the picture. */
const AWAY = 17;
/**
 * The way from a place on the land through the gate and off to the south. `lane` is how far from
 * the middle of the gate, m, and `gone` how much of the way is done, m. Returns what is left of it.
 */
export function wayOut(
  x: number,
  z: number,
  lane: number,
  gone: number,
  to: { x: number; z: number; turn: number },
): number {
  // Straight to the gate, through it, and in a wide bend to where nobody looks.
  const inside = FRONT - 1.4 - z;
  const first = inside > 0 ? Math.hypot(lane - x, inside) : 0;
  const start = inside > 0 ? FRONT - 1.4 : z;
  const second = FRONT + AWAY - start;
  let [ax, az] = [0, 1];
  if (gone < first) {
    [ax, az] = [(lane - x) / first, inside / first];
    to.x = x + ax * gone;
    to.z = z + az * gone;
    // They turn into the gate a little before they are there.
    const near = Math.max(0, 1 - (first - gone) / 2.5);
    ax *= 1 - near;
  } else {
    const s = Math.min(1, (gone - first) / second);
    const from = inside > 0 ? lane : x;
    to.x = from + (lane * 2.4 - 6 - from) * s * s;
    to.z = start + second * s;
    ax = (2 * s * (lane * 2.4 - 6 - from)) / second;
  }
  to.turn = Math.atan2(-az, ax);
  return first + second - gone;
}

/** The sheep. Each grazes for a while, walks a few steps, and grazes again. */
export class Flock {
  readonly mesh: InstancedMesh;
  readonly #ground: Ground;
  readonly #at = new Matrix4();
  readonly #place = new Vector3();
  readonly #turn = new Quaternion();
  readonly #nod = new Quaternion();
  readonly #size = new Vector3();

  /** Where each of them was last, m. They leave from there. */
  readonly #spots = new Float32Array(FLOCK * 2);

  constructor(ground: Ground) {
    this.#ground = ground;
    this.mesh = new InstancedMesh(sheep().shape(), kitMaterial(), FLOCK);
    this.mesh.name = 'sheep';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    // They walk, and shadows are only drawn when something has changed.
    this.mesh.castShadow = false;
  }

  update(time: number): void {
    for (let i = 0; i < FLOCK; i++) {
      // A slow loop around a place of its own. Time runs in steps with soft ends.
      const pace = 14 + (i % 4) * 3;
      const t = time / pace + i * 0.37;
      const whole = Math.floor(t);
      const share = Math.min(1, Math.max(0, (t - whole - 0.62) / 0.38));
      const walked = whole + share * share * (3 - 2 * share);
      const [mx, mz] = [-12 + ((i * 5.3) % 25), -5 + ((i * 7.1) % 15)];
      const [rx, rz] = [3 + (i % 3) * 1.1, 2.1 + (i % 2) * 1.2];
      const a = walked * 1.9 + i;
      const [x, z] = [mx + Math.cos(a) * rx, mz + Math.sin(a) * rz];
      const moving = share > 0 && share < 1;
      const hop = moving ? Math.abs(Math.sin(time * 9 + i)) * 0.07 : 0;
      this.#turn.setFromAxisAngle(UP, Math.atan2(-Math.cos(a) * rz, -Math.sin(a) * rx));
      // With its nose in the grass.
      const down = moving ? 0 : -0.16 - 0.03 * Math.sin(time * 2.4 + i * 2);
      this.#turn.multiply(this.#nod.setFromAxisAngle(ASIDE, down));
      this.#spots[i * 2] = x;
      this.#spots[i * 2 + 1] = z;
      this.#put(i, x, z, hop, 1);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  #put(i: number, x: number, z: number, hop: number, share: number): void {
    const size = (i > 7 ? 0.85 : 1.35) * share;
    this.mesh.setMatrixAt(
      i,
      this.#at.compose(
        this.#place.set(x, this.#ground(x, z) + hop, z),
        this.#turn,
        this.#size.setScalar(size),
      ),
    );
  }

  /** Everybody gallops out through the gate. `since` is how long ago the gate was opened, s. */
  leave(time: number, since: number): void {
    for (let i = 0; i < FLOCK; i++) {
      const t = Math.max(0, since - 0.12 * (i % 4));
      const gone = (9 * t * t) / (t + 0.35);
      const lane = ((i % 3) - 1) * 1.05;
      const left = wayOut(
        this.#spots[i * 2] ?? 0,
        this.#spots[i * 2 + 1] ?? 0,
        lane,
        gone,
        this.#way,
      );
      const { x, z, turn } = this.#way;
      const step = time * 13 + i * 1.7;
      const hop = gone > 0 ? Math.abs(Math.sin(step)) * 0.42 : 0;
      this.#turn.setFromAxisAngle(UP, turn);
      this.#turn.multiply(this.#nod.setFromAxisAngle(ASIDE, gone > 0 ? 0.2 * Math.cos(step) : 0));
      this.#put(i, x, z, hop, Math.max(0.001, Math.min(1, left / 3)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  readonly #way = { x: 0, z: 0, turn: 0 };

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    // The places of the sheep are a list of their own on the graphics chip.
    this.mesh.dispose();
  }
}

const UP = new Vector3(0, 1, 0);
const ASIDE = new Vector3(0, 0, 1);
