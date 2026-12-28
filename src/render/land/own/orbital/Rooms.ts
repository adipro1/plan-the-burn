import {
  type BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Color,
  Group,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  type MeshBasicMaterial,
  type MeshStandardMaterial,
  PlaneGeometry,
  type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ModuleKey } from '../../../../data/company/orbital.ts';
import { Build } from '../meet/kit.ts';
import { type Cell, cellOf, drawSheet, roomMaterial, shiningMaterial } from './indoors.ts';
import { CANS, CUT, KNOTS, type RoomKey } from './layout.ts';

/**
 * The rooms as they are seen when the front of the station is taken away: walls, bags, beds, plants
 * and everything that somebody has stuck to a wall. All of it is two meshes.
 */
const CREAM = 0xefe8d8;
const EDGE = 0xd9cdb4;
const WALL = [0xe9ebe8, 0xdfe3e2, 0xf1f1ec, 0xd9dfe2] as const;
const DARK = 0x2b3440;
const BLUE = 0x2f6fb3;
const RED = 0xc8412f;
const AMBER = 0xf2a81d;
const GREEN = 0x4f9a4a;
const STEEL = 0x9aa4b0;
const WOOD = 0xc08a55;

class Interior {
  readonly walls = new Build();
  readonly #shapes: BufferGeometry[] = [];
  readonly #stack: Matrix4[] = [new Matrix4()];

  box(
    size: readonly [number, number, number],
    at: readonly [number, number, number],
    color: number,
  ) {
    this.walls.box('craft paint', size, at, color);
  }
  put(move: Matrix4, make: () => void): void {
    this.#stack.push((this.#stack.at(-1) ?? new Matrix4()).clone().multiply(move));
    this.walls.put(move, make);
    this.#stack.pop();
  }
  /** A picture that looks to the front. `light` is how much it shines. */
  picture(
    key: Cell,
    wide: number,
    high: number,
    at: readonly [number, number, number],
    { light = 1, turn = 0, tilt = 0, color = 0xffffff } = {},
  ): void {
    const shape = new PlaneGeometry(wide, high);
    const uv = shape.getAttribute('uv');
    const [u0, v0, u1, v1] = cellOf(key);
    const inset = key === 'plain' ? 0.4 : 0.004;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        u0 + (u1 - u0) * (inset + uv.getX(i) * (1 - 2 * inset)),
        v0 + (v1 - v0) * (inset + uv.getY(i) * (1 - 2 * inset)),
      );
    shape
      .rotateZ(turn)
      .rotateX(tilt)
      .translate(...at);
    const top = this.#stack.at(-1);
    if (top) shape.applyMatrix4(top);
    const { r, g, b } = new Color(color).multiplyScalar(light);
    const colors = Array.from({ length: uv.count }, () => [r, g, b]).flat();
    shape.setAttribute('color', new Float32BufferAttribute(colors, 3));
    this.#shapes.push(shape.toNonIndexed());
  }
  /** A lamp under the ceiling: seen from below and from the front. */
  lamp(long: number, at: readonly [number, number, number], color = 0xfff4dc): void {
    this.box([long + 0.05, 0.05, 0.13], [at[0], at[1] + 0.03, at[2]], 0xf4f4ef);
    this.picture('plain', long, 0.05, [at[0], at[1], at[2] + 0.072], { light: 1.25, color });
    this.picture('plain', long, 0.12, [at[0], at[1] - 0.004, at[2]], {
      light: 1.25,
      color,
      tilt: Math.PI / 2,
    });
  }
  done(matte: MeshStandardMaterial, shining: MeshBasicMaterial): Group {
    const group = this.walls.done({ material: () => matte });
    for (const one of group.children) one.castShadow = one.receiveShadow = false;
    if (this.#shapes.length) group.add(new Mesh(mergeGeometries(this.#shapes), shining));
    return group;
  }
}

interface CellInfo {
  readonly from: number;
  readonly to: number;
  /** Half its height, how deep it goes, and half the height of the hull where it is cut. */
  readonly half: number;
  readonly deep: number;
  readonly hull: number;
  /** Half the height of the openings at its ends. 0: closed. */
  readonly ends: readonly [number, number];
  /** Openings through the ceiling and the floor, from and to. */
  readonly up?: readonly [number, number];
  readonly down?: readonly [number, number];
  readonly floor?: number;
  readonly wall?: readonly number[];
  readonly panels?: number;
}
/** One room along x: floor, ceiling, back and ends, and the cut through its hull. */
function addCell(room: Interior, info: CellInfo): void {
  const { from, to, half, deep, hull, ends, up, down, floor = 0x9fb0bd, wall = WALL } = info;
  const long = to - from;
  const middle = (from + to) / 2;
  const [near, far] = [CUT, -deep];
  const z = (near + far) / 2;
  const bevel = 0.17;
  const span = (
    gap: readonly [number, number] | undefined,
    add: (a: number, b: number) => void,
  ) => {
    if (!gap) return add(from, to);
    if (gap[0] > from + 0.02) add(from, gap[0]);
    if (gap[1] < to - 0.02) add(gap[1], to);
  };
  for (const [gap, side, color] of [
    [up, 1, 0xf3f3ee],
    [down, -1, floor],
  ] as const)
    span(gap, (a, b) => {
      room.box([b - a, 0.03, near - far], [(a + b) / 2, side * (half + 0.015), z], color);
      // The slope between it and the back.
      room.put(
        new Matrix4()
          .makeTranslation((a + b) / 2, side * (half - bevel / 2), far + bevel / 2)
          .multiply(new Matrix4().makeRotationX((side * Math.PI) / 4)),
        () => room.box([b - a, 0.02, bevel * 1.5], [0, 0, 0], side > 0 ? 0xe2e6e8 : 0xb9c4cc),
      );
      // The cut: foam between two thin skins.
      const [low, high] = [half, hull];
      const y = side * ((low + high) / 2);
      room.box([b - a, high - low, 0.03], [(a + b) / 2, y, near - 0.015], CREAM);
      for (const [at, thick] of [
        [low + 0.012, 0.024],
        [high - 0.016, 0.032],
      ] as const)
        room.box([b - a, thick, 0.045], [(a + b) / 2, side * at, near - 0.012], EDGE);
    });
  // The back in panels, each a little different.
  const count = info.panels ?? Math.max(1, Math.round(long / 0.62));
  const each = long / count;
  const high = half - bevel;
  for (let i = 0; i < count; i++)
    for (const [k, y] of [high / 2, -high / 2].entries())
      room.box(
        [each - 0.022, high - 0.02, 0.05],
        [from + (i + 0.5) * each, y, far],
        wall[(i * 2 + k * 3) % wall.length] ?? CREAM,
      );
  room.box([long, 2 * half, 0.02], [middle, 0, far - 0.03], 0x6d7884);
  for (const [i, x] of [from, to].entries()) {
    const open = ends[i] ?? 0;
    const side = i === 0 ? 1 : -1;
    if (open < half) {
      const tall = half - open;
      for (const y of open > 0 ? [open + tall / 2, -open - tall / 2] : [0]) {
        const h = open > 0 ? tall : 2 * half;
        room.box([0.04, h, near - far], [x + side * 0.02, y, z], 0xd3dadd);
      }
      // The ring around the opening.
      if (open > 0) {
        for (const y of [open, -open]) room.box([0.07, 0.04, near - far], [x, y, z], BLUE);
        room.box([0.05, 2 * open, 0.05], [x, 0, far + 0.2], BLUE);
      }
    }
    const [low, top] = [open, hull];
    for (const y of [1, -1])
      room.box(
        [0.13, top - low, 0.03],
        [x - side * 0.065, (y * (low + top)) / 2, near - 0.015],
        CREAM,
      );
    if (open === 0) room.box([0.13, 0.02, 0.031], [x - side * 0.065, 0, near - 0.014], CREAM);
  }
}

const turned = (x: number, y: number, z: number, about: number) =>
  new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationZ(about));

/** Blue handles to hold on to, on the back or on a slope. */
function handle(
  room: Interior,
  x: number,
  y: number,
  z: number,
  long = 0.34,
  upright = false,
): void {
  const [a, b] = [x - long / 2, x + long / 2];
  if (upright) {
    room.walls.bar(
      'craft paint',
      [x, y - long / 2, z + 0.06],
      [x, y + long / 2, z + 0.06],
      0.014,
      0.014,
      BLUE,
      7,
    );
    return;
  }
  room.walls.bar('craft paint', [a, y, z + 0.06], [b, y, z + 0.06], 0.014, 0.014, BLUE, 7);
  for (const at of [a, b]) room.box([0.025, 0.03, 0.07], [at, y, z + 0.03], BLUE);
}
function laptop(room: Interior, x: number, y: number, z: number, key: Cell, turn = 0): void {
  room.put(turned(x, y, z, turn), () => {
    room.box([0.4, 0.27, 0.018], [0, 0.14, 0], DARK);
    room.picture(key, 0.36, 0.225, [0, 0.14, 0.0105], { light: 1.15 });
    room.box([0.4, 0.018, 0.25], [0, 0, 0.12], 0x39434f);
    room.box([0.32, 0.006, 0.13], [0, 0.012, 0.1], 0x15191f);
    room.box([0.03, 0.03, 0.3], [0, -0.03, -0.06], STEEL);
  });
}
/** A soft white bag with two belts. */
function bag(
  room: Interior,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color = 0xe6e2d6,
): void {
  room.box([w, h, 0.3], [x, y, z], color);
  room.box([w * 0.92, h + 0.03, 0.26], [x, y, z], color);
  for (const at of [-0.27, 0.27]) room.box([0.035, h + 0.036, 0.312], [x + at * w, y, z], BLUE);
  room.box([w * 0.3, h * 0.26, 0.012], [x, y + h * 0.12, z + 0.153], 0xffffff);
}
function photo(
  room: Interior,
  key: Cell,
  x: number,
  y: number,
  z: number,
  turn: number,
  size = 0.2,
): void {
  room.picture('plain', size * 1.12, size * 0.94, [x, y, z], { turn, light: 0.72 });
  room.picture(key, size, size * 0.8, [x, y, z + 0.003], { turn, light: 0.72 });
}

function addLab(room: Interior): void {
  const { from, to, r } = CANS.lab;
  const half = 0.85;
  const deep = 0.62;
  addCell(room, {
    from: from + 0.22,
    to: to - 0.16,
    half,
    deep,
    hull: Math.sqrt(r * r - CUT * CUT),
    ends: [0.4, 0.42],
  });
  const z = -deep + 0.03;
  room.lamp(0.95, [-0.95, half - 0.04, -0.2]);
  room.lamp(0.95, [0.65, half - 0.04, -0.2]);
  // A bench with a box for dangerous things: a window, two black gloves, and blue light.
  room.box([0.72, 0.52, 0.24], [-1.0, -0.06, z + 0.12], 0xd7dde2);
  room.picture('plain', 0.6, 0.36, [-1.0, -0.02, z + 0.246], { light: 0.95, color: 0x6fc4ff });
  for (const x of [-1.15, -0.85]) {
    room.walls.bar(
      'craft paint',
      [x, -0.08, z + 0.25],
      [x, -0.12, z + 0.36],
      0.06,
      0.05,
      0x22272f,
      12,
    );
  }
  for (let i = 0; i < 4; i++)
    room.box(
      [0.05, 0.1 + 0.04 * (i % 3), 0.05],
      [-1.2 + i * 0.13, -0.12, z + 0.25],
      [RED, AMBER, GREEN, BLUE][i] ?? RED,
    );
  room.picture('leds', 0.52, 0.24, [-0.28, 0.36, z + 0.03], { light: 1.0 });
  room.box([0.6, 0.3, 0.03], [-0.28, 0.36, z + 0.01], DARK);
  laptop(room, -0.3, -0.12, z + 0.2, 'graph', 0.03);
  laptop(room, 0.36, 0.08, z + 0.22, 'map', -0.05);
  room.box([0.52, 0.42, 0.2], [0.98, 0.3, z + 0.1], 0xc9d2d9);
  room.picture('list', 0.4, 0.26, [0.98, 0.33, z + 0.206], { light: 1.1 });
  for (let i = 0; i < 3; i++)
    room.box(
      [0.15, 0.17, 0.12],
      [0.8 + i * 0.18, -0.24, z + 0.08],
      [0xf0efe8, AMBER, 0xf0efe8][i] ?? CREAM,
    );
  handle(room, -0.3, 0.12, z);
  handle(room, 0.4, 0.5, z);
  handle(room, 0.95, -0.02, z);
  // Cables that nobody has ever put away.
  room.walls.bar(
    'craft paint',
    [-0.1, 0.24, z + 0.05],
    [0.25, 0.1, z + 0.12],
    0.012,
    0.012,
    AMBER,
    6,
  );
  room.walls.bar(
    'craft paint',
    [0.25, 0.1, z + 0.12],
    [0.8, 0.12, z + 0.07],
    0.012,
    0.012,
    AMBER,
    6,
  );
  bag(room, -1.15, -0.66, -0.25, 0.5, 0.26);
  bag(room, 0.95, -0.68, -0.3, 0.42, 0.22, 0xd9a441);
  photo(room, 'rocket', 0.36, -0.42, z + 0.03, 0.08);
}

function addLiving(room: Interior): void {
  const { from, to, r } = CANS.living;
  const half = 1.0;
  const deep = 0.76;
  addCell(room, {
    from: from + 0.22,
    to: to - 0.18,
    half,
    deep,
    hull: Math.sqrt(r * r - CUT * CUT),
    ends: [0.42, 0.42],
    wall: [0xf1ece0, 0xe7e3d8, 0xf4f0e6, 0xe2e0d8],
    floor: 0x8fa3b3,
  });
  const z = -deep + 0.03;
  for (const x of [4.35, 5.55, 6.75]) room.lamp(0.85, [x, half - 0.04, -0.25], 0xffe6b8);
  // Three cabins to sleep in, side by side, each with its own colour.
  for (const [i, color] of [0x35548a, 0x7a3f52, 0x3c6b57].entries()) {
    const x = 3.83 + i * 0.54;
    room.box([0.5, 1.42, 0.05], [x, -0.02, z + 0.02], 0x202a38);
    for (const side of [-0.25, 0.25])
      room.box([0.03, 1.46, 0.36], [x + side, -0.02, z + 0.16], 0xe8e2d2);
    room.box([0.5, 0.03, 0.36], [x, 0.73, z + 0.16], 0xe8e2d2);
    room.box([0.36, 1.02, 0.1], [x, -0.16, z + 0.08], color);
    room.box([0.27, 0.15, 0.1], [x, 0.44, z + 0.08], 0xf4f1e8);
    room.box([0.38, 0.045, 0.115], [x, -0.02, z + 0.085], AMBER);
    room.box([0.38, 0.045, 0.115], [x, -0.42, z + 0.085], AMBER);
    room.picture('plain', 0.12, 0.04, [x, 0.63, z + 0.06], { light: 1.2, color: 0xffd9a0 });
    photo(
      room,
      (['dog', 'beach', 'family'] as const)[i] ?? 'dog',
      x + 0.06,
      0.6 - 0.02,
      z + 0.05,
      0.1 * (i - 1),
      0.12,
    );
  }
  // The window, with a rim that everybody leans on.
  room.walls.add(
    'craft paint',
    new CylinderGeometry(0.3, 0.33, 0.07, 28).rotateX(Math.PI / 2).translate(5.72, 0.24, z + 0.02),
    0x3a4654,
  );
  const pane = new CylinderGeometry(0.24, 0.24, 0.02, 24).rotateX(Math.PI / 2);
  room.walls.add('craft paint', pane.translate(5.72, 0.24, z + 0.055), 0x0a1a30);
  room.picture('window', 0.33, 0.33, [5.72, 0.24, z + 0.07], { light: 1.05 });
  // The table: dinner in tins and tubes, held by magnets and hope.
  room.box([0.98, 0.04, 0.5], [5.95, -0.42, -0.3], WOOD);
  room.box([0.98, 0.012, 0.03], [5.95, -0.395, -0.06], AMBER);
  room.walls.bar('craft paint', [5.95, -0.44, -0.4], [5.95, -0.98, -0.45], 0.035, 0.05, STEEL, 12);
  for (const [i, color] of [RED, 0xf4f1e8, GREEN, AMBER, 0xf4f1e8].entries())
    room.walls.bar(
      'craft paint',
      [5.6 + i * 0.17, -0.4, -0.25 - (i % 2) * 0.14],
      [5.6 + i * 0.17, -0.31 + (i % 3) * 0.02, -0.25 - (i % 2) * 0.14],
      0.045,
      0.045,
      color,
      14,
    );
  // The kitchen: drawers in four colours, so that everybody finds the coffee.
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 4; k++) {
      const [x, y] = [6.72 + i * 0.27, 0.47 - k * 0.225];
      room.box(
        [0.25, 0.205, 0.17],
        [x, y, z + 0.085],
        [0xf4f1e8, 0xe08a3a, 0x7fb0c9, 0xf4f1e8, 0xc9584a, 0xf4f1e8, 0x86ab6b][
          (i * 3 + k * 2) % 7
        ] ?? CREAM,
      );
      room.box([0.09, 0.022, 0.02], [x, y - 0.05, z + 0.178], 0x4a5360);
    }
  room.box([0.8, 0.05, 0.36], [6.99, -0.44, z + 0.18], 0xd5dadd);
  room.picture('list', 0.2, 0.13, [6.72, 0.67, z + 0.06], { light: 0.9 });
  photo(room, 'family', 6.28, 0.5, z + 0.04, -0.06, 0.24);
  photo(room, 'rocket', 6.24, 0.2, z + 0.04, 0.1, 0.18);
  photo(room, 'beach', 5.3, 0.62, z + 0.04, 0.06, 0.2);
  photo(room, 'calendar', 5.25, 0.08, z + 0.04, -0.03, 0.2);
  // A bicycle without wheels, for legs that would forget what they are for.
  room.box([0.42, 0.1, 0.26], [5.0, -0.94, -0.3], 0x4a5563);
  room.walls.bar('craft paint', [4.95, -0.9, -0.3], [4.86, -0.36, -0.3], 0.025, 0.025, RED, 10);
  room.walls.bar('craft paint', [5.1, -0.9, -0.3], [5.2, -0.3, -0.3], 0.022, 0.022, RED, 10);
  room.box([0.2, 0.05, 0.13], [4.85, -0.34, -0.3], DARK);
  room.walls.bar('craft paint', [5.2, -0.3, -0.42], [5.2, -0.3, -0.18], 0.018, 0.018, DARK, 8);
  handle(room, 5.3, -0.2, z, 0.4);
  handle(room, 6.3, -0.12, z, 0.3);
  // Small lights on a string. Somebody has brought them, nobody asked.
  for (let i = 0; i < 17; i++) {
    const x = 3.75 + i * 0.225;
    const sag = 0.07 * Math.sin(((i % 4) / 4) * Math.PI);
    room.picture('plain', 0.035, 0.05, [x, half - 0.17 - sag, z + 0.2], {
      light: 1.3,
      color: [0xffd56a, 0xff8a6a, 0x8adfff, 0xa8f0a0][i % 4] ?? 0xffffff,
    });
    if (i > 0)
      room.walls.bar(
        'craft paint',
        [x - 0.225, half - 0.14, z + 0.195],
        [x, half - 0.14, z + 0.195],
        0.005,
        0.005,
        0x3a4048,
        4,
      );
  }
}

/** One plant that grows to the side, with leaves like small balls and now and then a tomato. */
function plant(room: Interior, x: number, y: number, z: number, way: number, seed: number): void {
  const size = 0.7 + 0.4 * Math.abs(Math.sin(seed * 3.7));
  const greens = [0x3f8f3c, 0x5aae48, 0x7cc257, 0x2f7a3a] as const;
  room.walls.bar(
    'craft paint',
    [x, y, z],
    [x + way * 0.2 * size, y + 0.03, z],
    0.01,
    0.006,
    0x5a8a3a,
    5,
  );
  for (let i = 0; i < 6; i++) {
    const [a, b] = [Math.sin(seed * 2.3 + i * 2.1), Math.cos(seed * 1.9 + i * 1.7)];
    const leaf = new IcosahedronGeometry(0.052 * size * (1 + 0.4 * b), 0).scale(1.2, 0.55, 1);
    room.walls.add(
      'craft paint',
      leaf.rotateZ(a).translate(x + way * (0.06 + 0.035 * i) * size, y + a * 0.055, z + b * 0.05),
      greens[(i + seed) % 4],
    );
  }
  if (seed % 3 === 0)
    room.walls.add(
      'craft paint',
      new IcosahedronGeometry(0.036, 1).translate(x + way * 0.17, y - 0.045, z + 0.04),
      RED,
    );
}
function addGreenhouse(room: Interior): void {
  const { at, from, to, r } = CANS.greenhouse;
  const [x] = at;
  const half = 0.9;
  room.put(turned(x, 0, 0, Math.PI / 2), () =>
    addCell(room, {
      from: from + 0.18,
      to: to - 0.12,
      half,
      deep: 0.66,
      hull: Math.sqrt(r * r - CUT * CUT),
      ends: [0.42, 0],
      wall: [0xe9e6f0, 0xdedbe8, 0xf0ecf4],
      floor: 0xf0eef2,
    }),
  );
  for (const [i, y] of [1.95, 2.42, 2.89, 3.36, 3.83].entries())
    for (const side of [-1, 1]) {
      const wall = x + side * half;
      room.box([0.1, 0.13, 0.66], [wall - side * 0.06, y - 0.1, -0.2], 0xf4f2ee);
      room.box([0.02, 0.05, 0.6], [wall - side * 0.12, y - 0.07, -0.2], 0x5d4030);
      room.picture('plain', 0.3, 0.035, [wall - side * 0.17, y + 0.2, 0.08], {
        light: 1.3,
        color: 0xff7ad8,
      });
      room.box([0.32, 0.03, 0.5], [wall - side * 0.17, y + 0.222, -0.18], 0xdfe0e8);
      for (const [k, z] of [-0.42, -0.2, 0.02].entries())
        plant(room, wall - side * 0.12, y - 0.05, z, -side, i * 3 + k + (side > 0 ? 5 : 0));
    }
  room.picture('plain', 0.9, 0.05, [x, 4.28, -0.3], { light: 1.2, color: 0xffc2ee });
  photo(room, 'calendar', x - 0.18, 3.62, -0.6, 0.05, 0.2);
  room.walls.bar(
    'craft paint',
    [x + 0.2, 2.2, -0.6],
    [x + 0.2, 3.9, -0.6],
    0.018,
    0.018,
    0x7fb0c9,
    8,
  );
  handle(room, x - 0.1, 2.7, -0.62, 0.34);
}

function addCupola(room: Interior): void {
  const [x] = CANS.cupola.at;
  room.put(turned(x, 0, 0, -Math.PI / 2), () =>
    addCell(room, {
      from: 1.1,
      to: 1.62,
      half: 0.62,
      deep: 0.52,
      hull: 0.8,
      ends: [0.42, 0.56],
      wall: [0xdfe6ea],
      floor: 0xdfe6ea,
      panels: 1,
    }),
  );
  // A cushion around the rim, worn in two places by elbows.
  for (const side of [-1, 1]) room.box([0.14, 0.09, 0.6], [x + side * 0.56, -1.6, -0.15], 0x35548a);
  room.box([1.0, 0.09, 0.12], [x, -1.6, -0.48], 0x35548a);
}

function addDock(room: Interior): void {
  const { from, to, r } = CANS.dock;
  const half = 0.82;
  const deep = 0.6;
  addCell(room, {
    from: from + 0.2,
    to: to - 0.2,
    half,
    deep,
    hull: Math.sqrt(r * r - CUT * CUT),
    ends: [0.42, 0.36],
    wall: [0xe4e7e6, 0xd5dbdd],
  });
  const z = -deep + 0.03;
  room.lamp(0.7, [10.95, half - 0.04, -0.2]);
  room.lamp(0.55, [11.85, half - 0.04, -0.2]);
  bag(room, 10.68, -0.66, -0.25, 0.46, 0.3);
  bag(room, 10.72, -0.36, -0.33, 0.38, 0.24, 0xd9d4c6);
  bag(room, 11.22, -0.66, -0.25, 0.5, 0.26, 0xe0b354);
  bag(room, 11.8, -0.68, -0.3, 0.44, 0.24);
  // Two more beds, for guests, with a curtain that does not quite close.
  for (const [i, color] of [0x8a5a9e, 0x3f8f86].entries()) {
    const y = 0.42 - i * 0.36;
    room.box([1.06, 0.3, 0.05], [11.62, y, z + 0.03], 0x202a38);
    room.box([0.96, 0.24, 0.12], [11.62, y, z + 0.08], color);
    room.box([0.16, 0.18, 0.11], [12.02, y, z + 0.09], 0xf4f1e8);
    room.box([0.04, 0.25, 0.13], [11.4, y, z + 0.085], AMBER);
  }
  photo(room, 'rocket', 10.65, 0.38, z + 0.04, -0.07, 0.24);
  handle(room, 11.0, 0.1, z, 0.36, true);
}

/** Everything that is seen when the front is off. */
export class Rooms {
  readonly object = new Group();
  readonly #sheet: Texture;
  readonly matte: MeshStandardMaterial;
  readonly shining: MeshBasicMaterial;

  constructor(modules: readonly ModuleKey[]) {
    const sheet = drawSheet();
    this.#sheet = sheet;
    this.matte = roomMaterial();
    this.shining = shiningMaterial(sheet);
    const room = new Interior();
    const has = (key: RoomKey) => key === 'lab' || modules.includes(key);
    addLab(room);
    const [first, second] = KNOTS;
    const lives = has('living');
    // The short ways between the rooms.
    addCell(room, {
      from: 1.67,
      to: lives ? 3.39 : 2.9,
      half: 0.42,
      deep: 0.42,
      hull: Math.min(0.6, first.r),
      ends: [0.42, lives ? 0.42 : 0],
      wall: [0xd5dce0],
      panels: 3,
    });
    if (lives) {
      addLiving(room);
      const [low, high] = [second.x - 0.42, second.x + 0.42];
      addCell(room, {
        from: 7.65,
        to: has('dock') ? 10.22 : 9.6,
        half: 0.42,
        deep: 0.5,
        hull: 0.62,
        ends: [0.42, has('dock') ? 0.42 : 0],
        ...(has('greenhouse') && { up: [low, high] as const }),
        ...(has('cupola') && { down: [low, high] as const }),
        wall: [0xd5dce0, 0xe3e7e8],
        panels: 4,
      });
      handle(room, 8.1, 0.2, -0.46);
      handle(room, 9.4, 0.2, -0.46);
    }
    if (has('greenhouse')) {
      // Up through the neck.
      room.put(turned(second.x, 0, 0, Math.PI / 2), () =>
        addCell(room, {
          from: 0.42,
          to: 1.62,
          half: 0.42,
          deep: 0.42,
          hull: 0.62,
          ends: [0.42, 0.42],
          wall: [0xdedbe8],
          floor: 0xdfe3ea,
          panels: 2,
        }),
      );
      addGreenhouse(room);
    }
    if (has('cupola')) {
      room.put(turned(second.x, 0, 0, -Math.PI / 2), () =>
        addCell(room, {
          from: 0.42,
          to: 1.12,
          half: 0.42,
          deep: 0.42,
          hull: 0.62,
          ends: [0.42, 0.42],
          wall: [0xdfe6ea],
          floor: 0xdfe6ea,
          panels: 1,
        }),
      );
      addCupola(room);
    }
    if (has('dock')) addDock(room);
    this.object.add(room.done(this.matte, this.shining));
  }
  dispose(): void {
    this.#sheet.dispose();
    this.matte.dispose();
    this.shining.dispose();
  }
}
