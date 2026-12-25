import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Path,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, type LookName, type Spot } from '../Kit.ts';
import { mark, roofThings } from '../Walls.ts';
import { mast } from '../Works.ts';

/**
 * The training centre: a round hall of glass for the centrifuge, a tall one for the simulator, a
 * long one for the pool, and a track to run on. Everything is around the middle of its plot, m: x to
 * the east, z to the south, y up from the ground.
 */
export const CENTRE = { wide: 60, deep: 42 } as const;
/** The round hall and the arm in it. */
export const ROUND = {
  x: -18.95,
  z: -6.5,
  r: 10.3,
  foot: 0.9,
  high: 6.6,
  hub: 2.7,
  arm: 7.6,
} as const;
/** The hall of the simulator, its large window, and the joint on which the cabin moves. */
export const TALL = { x: -0.6, z: -10.5, w: 14.6, d: 14, h: 11.6 } as const;
const PANE = { x: 1.2, w: 9.6, y: 0.9, h: 8.6 } as const;
export const CABIN: Spot = [TALL.x + PANE.x, 3.7, TALL.z + 1.2];
/** The hall of the pool, and the water in it. */
const LONG = { x: 18.3, z: -10.5, w: 21.6, d: 14, h: 4.8, rise: 4.6 } as const;
export const WATER = { x: LONG.x, y: 0.5, z: LONG.z + 0.8, w: 17.6, h: 3.3, d: 9.6 } as const;
/** The crane of the builders. */
export const CRANE: Spot = [-9.9, 23, -18.4];
const TRACK = { z: 12.6, half: 19.5, out: 7.6, lane: 1.15, lanes: 3 } as const;

const FRONT = TALL.z + TALL.d / 2;
/** `step` counts the pictures of the building site from 1, and 4 is the finished house. */
export const DONE = 4;

/** All that stands still. */
export function centreKit(step: number): Kit {
  const kit = new Kit();
  ground(kit, step);
  round(kit, step);
  tall(kit, step);
  long(kit, step);
  if (step < DONE) site(kit, step);
  return kit;
}

function ground(kit: Kit, step: number): void {
  kit.at(0, -7.6).slab(CENTRE.wide, 26.8).at(0, 0);
  if (step < 3) return;
  const { z, out, lane, lanes } = TRACK;
  // Flat rings around the meadow, one on the other. The grass of the land grows inside.
  const oval = (r: number, wide: number, y: number, look: LookName) =>
    kit.add(() => ringOf(r, wide).translate(0, y, z), look, { open: look === 'red' ? 0.8 : 1.15 });
  const inner = out - lane * lanes;
  oval(out, out - inner + 0.1, 0.07, 'stone');
  if (step < DONE) return;
  oval(out - 0.12, out - inner - 0.14, 0.085, 'white');
  for (let k = 0; k < lanes; k++) oval(out - 0.22 - k * lane, lane - 0.1, 0.1, 'red');
  kit.box([-9, 0.1, z + (out + inner) / 2], [0.3, 0.015, out - inner - 0.3], 'white');
  // What the trainer needs: bars, a bench, and hurdles beside the lanes.
  for (const x of [-6, -3.6, -1.2]) {
    for (const off of [0, 2.1]) kit.tube([x + off, 0.1, z], 0.06, 2.3, 'steel', { sides: 8 });
    kit.beam([x, 2.35, z], [x + 2.1, 2.35, z], 0.07, 'yellow');
  }
  for (const x of [6, 8.6, 11.2]) {
    kit.box([x, 0.95, z], [0.08, 0.14, 1.3], 'yellow');
    for (const off of [-0.6, 0.6]) kit.box([x, 0.15, z + off], [0.07, 0.85, 0.07], 'steel');
  }
  for (const x of [-24, 14, 23]) {
    kit.box([x, 0.45, 4.2], [2.2, 0.1, 0.55], 'wood');
    for (const off of [-0.8, 0.8]) kit.box([x + off, 0.06, 4.2], [0.12, 0.4, 0.45], 'dark');
  }
  for (const [x, r] of [
    [-28.4, 1],
    [-27, 0.7],
    [9, 0.8],
    [28.4, 1],
    [27.2, 0.75],
  ] as const)
    kit.bush([x, 0, 2.6], r);
}

/** A flat ring with two straight sides, like every running track. `r` is its outer half circle. */
function ringOf(r: number, wide: number): BufferGeometry {
  const { half } = TRACK;
  const edge = (path: Path, out: number) =>
    path
      .moveTo(-half, -out)
      .lineTo(half, -out)
      .absarc(half, 0, out, -Math.PI / 2, Math.PI / 2, false)
      .lineTo(-half, out)
      .absarc(-half, 0, out, Math.PI / 2, Math.PI * 1.5, false);
  const ring = new Shape();
  edge(ring, r);
  const hole = new Path();
  edge(hole, r - wide);
  ring.holes.push(hole);
  return new ShapeGeometry(ring, 20).rotateX(-Math.PI / 2);
}

/** A place on a circle, from the front to the right. */
const onCircle = (r: number, turn: number, y: number): Spot => [
  ROUND.x + Math.sin(turn) * r,
  y,
  ROUND.z + Math.cos(turn) * r,
];

const POSTS = 20;
function round(kit: Kit, step: number): void {
  const { x, z, r, foot, high, hub } = ROUND;
  const turns = Array.from({ length: POSTS }, (_, k) => ((k + 0.5) / POSTS) * Math.PI * 2);
  kit.lathe(
    [x, 0, z],
    [
      [r + 0.3, 0],
      [r + 0.3, foot],
      [r - 0.25, foot],
      [r - 0.25, 0],
    ],
    'concrete',
    40,
  );
  if (step === 1) return;
  for (const turn of turns) {
    const [px, , pz] = onCircle(r, turn, 0);
    kit.add(
      () =>
        new BoxGeometry(0.2, high - foot, 0.4).rotateY(turn).translate(px, (high + foot) / 2, pz),
      'white',
    );
  }
  // The ring that everything hangs from.
  kit.lathe(
    [x, high, z],
    [
      [r - 0.4, 0],
      [r + 0.75, 0],
      [r + 0.75, 0.55],
      [r - 0.4, 0.7],
      [r - 0.4, 0],
    ],
    'white',
    40,
  );
  kit.tube([x, 0.06, z], 1.1, hub - 1, 'dark', { top: 0.85, sides: 20 });
  if (step === 2) return;
  for (const [k, turn] of turns.entries())
    if (k % 2 === 0)
      kit.beam(onCircle(r, turn, high + 0.5), onCircle(1.9, turn, high + 2.3), 0.2, 'white', 4);
  kit.tube([x, high + 2.15, z], 2.1, 0.4, 'white', { sides: 28 });
  if (step < DONE) return;
  // A cap over the motor, with the lamp that turns red while it spins.
  kit.tube([x, high + 2.55, z], 1.5, 0.35, 'dark', { sides: 24, top: 1.2 });
  // The floor: dark blue, with a yellow ring where nobody may stand.
  const disc = (out: number, y: number, look: LookName, lamp: number) =>
    kit.add(() => new CylinderGeometry(out, out, 0.05, 40).translate(x, y, z), look, {
      open: 0.8,
      lamp,
    });
  disc(r - 0.25, 0.1, 'sheet', 0.2);
  disc(r - 0.9, 0.13, 'yellow', 0.2);
  disc(r - 1.2, 0.16, 'navy', 0.26);
  disc(3.2, 0.19, 'sheet', 0.2);
  // Lamps under the ring.
  for (const turn of turns) {
    const [px, , pz] = onCircle(r - 0.55, turn, 0);
    kit.add(
      () => new BoxGeometry(1.5, 0.08, 0.14).rotateY(turn).translate(px, high - 0.12, pz),
      'lamp',
    );
  }
}

function tall(kit: Kit, step: number): void {
  const { x, z, w, d, h } = TALL;
  const [left, right] = [x - w / 2, x + w / 2];
  const back = z - d / 2;
  if (step === 1) {
    kit.box([x, 0, z], [w, 0.5, d], 'dark');
    for (const px of [left + 0.3, x, right - 0.3])
      for (const pz of [back + 0.3, FRONT - 0.3]) starter(kit, px, pz);
    return;
  }
  if (step === 2) {
    steel(kit, [left, right], [back, FRONT], h, 4);
    return;
  }
  const pane = { ...PANE, x: x + PANE.x };
  const from = pane.x - pane.w / 2;
  const to = pane.x + pane.w / 2;
  // Walls around a hall that one can look into.
  kit.box([x, 0, back + 0.2], [w, h, 0.4], 'white', { open: 0.8, lamp: 0.16 });
  for (const side of [left + 0.2, right - 0.2])
    kit.box([side, 0, z - 0.2], [0.4, h, d - 0.4], 'white', { lamp: 0.1 });
  kit.box([(left + from) / 2, 0, FRONT - 0.2], [from - left, h, 0.4], 'blue');
  kit.box([(to + right) / 2, 0, FRONT - 0.2], [right - to, h, 0.4], 'white');
  kit.box([pane.x, 0, FRONT - 0.2], [pane.w, pane.y, 0.4], 'white');
  kit.box([pane.x, pane.y + pane.h, FRONT - 0.2], [pane.w, h - pane.y - pane.h, 0.4], 'white');
  for (const side of [left, right])
    for (let k = back + 2.8; k < FRONT; k += 2.8)
      kit.box([side, 0.5, k], [0.06, h - 0.5, 0.07], 'sheet');
  kit
    .box([x, h, z], [w + 0.7, 0.45, d + 0.7], 'dark')
    .box([x, h + 0.45, z], [w - 0.4, 0.08, d - 0.4], 'roof');
  // The frame of the window.
  for (let k = 0; k <= 4; k++)
    kit.box([from + (k * pane.w) / 4, pane.y, FRONT], [0.14, pane.h, 0.3], 'dark');
  for (const y of [pane.y - 0.1, pane.y + pane.h * 0.84, pane.y + pane.h - 0.04])
    kit.box([pane.x, y, FRONT], [pane.w + 0.3, 0.14, 0.34], 'dark');
  if (step < DONE) return;
  roofThings(kit, h + 0.5, w - 0.6, d - 0.6, x, z);
  // Inside: a dark blue wall with stars, a floor, a ring of yellow, and the six legs.
  const [cx, joint, cz] = CABIN;
  kit.box([x, 0.4, back + 0.42], [w - 0.9, h - 0.8, 0.06], 'navy', { open: 0.5, lamp: 0.2 });
  for (let k = 0; k < 34; k++) {
    const [u, v] = [(k * 0.618) % 1, (k * 0.381 + 0.13) % 1];
    const big = k % 5 === 0 ? 0.13 : 0.07;
    kit.box(
      [x + (u - 0.5) * (w - 1.6), 1.4 + v * (h - 2.4), back + 0.47],
      [big, big, 0.02],
      'lamp',
    );
  }
  kit.box([x, 0.07, z], [w - 0.8, 0.05, d - 0.8], 'sheet', { open: 0.7, lamp: 0.17 });
  kit
    .tube([cx, 0.1, cz], 3.9, 0.05, 'yellow', { sides: 32 })
    .tube([cx, 0.12, cz], 3.6, 0.05, 'dark', { sides: 32 });
  for (let k = 0; k < 6; k++) {
    const pair = Math.floor(k / 2) * ((Math.PI * 2) / 3) + 0.5;
    const low = pair + (k % 2 ? 0.28 : -0.28);
    const up = pair + (k % 2 ? 0.86 : -0.86);
    const foot: Spot = [cx + Math.sin(low) * 3, 0.2, cz + Math.cos(low) * 3];
    const head: Spot = [cx + Math.sin(up) * 1.7, joint - 0.3, cz + Math.cos(up) * 1.7];
    const half = foot.map((v, i) => (v + (head[i] ?? 0)) / 2) as unknown as Spot;
    kit.beam(foot, half, 0.42, 'gloss', 10).beam(half, head, 0.2, 'chrome', 8);
    kit.ball(foot, 0.32, 'dark', { sides: 8 });
  }
  for (const px of [from + 1, pane.x, to - 1])
    kit.box([px, h - 0.5, z + 2.5], [0.4, 0.1, 5], 'lamp');
  // The way in, under the sign of the agency.
  const door = (left + from) / 2;
  kit.door([door, 0.06, FRONT + 0.06], 'sky');
  kit.box([door, 3, FRONT + 1.1], [from - left + 0.3, 0.22, 2.4], 'white');
  for (const off of [-1.1, 1.1])
    kit.tube([door + off, 0.06, FRONT + 2.1], 0.07, 2.95, 'steel', { sides: 8 });
  mark(kit, [door, h - 2.7, FRONT + 0.06], 1.05);
}

/** Bars of steel that stick out of the concrete, for a column that comes later. */
function starter(kit: Kit, x: number, z: number): void {
  kit.box([x, 0, z], [1, 0.9, 1], 'concrete');
  for (const a of [-0.3, 0.3])
    for (const b of [-0.3, 0.3])
      kit.beam([x + a, 0.9, z + b], [x + a, 2.1, z + b], 0.06, 'orange', 4);
}

/** The skeleton of a hall: columns, beams, and crosses in the back wall. */
function steel(
  kit: Kit,
  [left, right]: readonly [number, number],
  [back, front]: readonly [number, number],
  h: number,
  bays: number,
): void {
  kit.box([(left + right) / 2, 0, (back + front) / 2], [right - left, 0.5, front - back], 'dark');
  for (let k = 0; k <= bays; k++) {
    const x = left + 0.2 + (k * (right - left - 0.4)) / bays;
    for (const z of [back + 0.2, front - 0.2]) kit.box([x, 0.5, z], [0.32, h - 0.5, 0.32], 'red');
    kit.box([x, h - 0.4, (back + front) / 2], [0.26, 0.4, front - back], 'red');
    const next = x + (right - left - 0.4) / bays;
    if (k < bays && k % 2 === 0) {
      kit.beam([x, 0.6, back + 0.2], [next, h - 0.4, back + 0.2], 0.12, 'steel', 4);
      kit.beam([next, 0.6, back + 0.2], [x, h - 0.4, back + 0.2], 0.12, 'steel', 4);
    }
  }
  for (const z of [back + 0.2, front - 0.2])
    for (const y of h > 8 ? [h / 2, h - 0.4] : [h - 0.4])
      kit.box([(left + right) / 2, y, z], [right - left, 0.36, 0.26], 'red');
}

const RIBS = 8;
/** The half circle of the roof, flattened. `a` goes from the front to the back. */
const vault = (a: number): readonly [y: number, z: number] => [
  LONG.h + 0.3 + Math.sin(a) * LONG.rise,
  LONG.z + (Math.cos(a) * LONG.d) / 2,
];

function long(kit: Kit, step: number): void {
  const { x, z, w, d, h } = LONG;
  const [left, right] = [x - w / 2, x + w / 2];
  const [back, front] = [z - d / 2, z + d / 2];
  if (step === 1) {
    kit.box([x, 0, z], [w, 0.4, d], 'dark');
    for (let k = 0; k <= 3; k++)
      for (const pz of [back + 0.4, front - 0.4])
        starter(kit, left + 0.4 + (k * (w - 0.8)) / 3, pz);
    return;
  }
  if (step === 2) {
    steel(kit, [left, right], [back, front], h, 6);
    return;
  }
  kit.box([x, 0, back + 0.2], [w, h, 0.4], 'white', { lamp: 0.12 });
  for (const side of [left + 0.2, right - 0.2])
    kit.box([side, 0, z], [0.4, h, d], 'white', { lamp: 0.06 });
  for (let k = back + 2.8; k < front; k += 2.8)
    kit.box([right, 0.4, k], [0.06, h - 0.4, 0.07], 'sheet');
  kit.box([x, 0, front - 0.2], [w, 0.4, 0.4], 'dark');
  for (const pz of [back, front]) kit.box([x, h, pz], [w + 0.5, 0.36, 0.6], 'white');
  for (const side of [left, right]) kit.box([side, h, z], [0.5, 0.36, d], 'white');
  for (let k = 0; k <= RIBS; k++) {
    const px = left + 0.15 + (k * (w - 0.3)) / RIBS;
    kit.box([px, 0.4, front - 0.1], [0.2, h - 0.4, 0.34], 'white');
    for (let i = 0; i < 12; i++) {
      const [ay, az] = vault((i / 12) * Math.PI);
      const [by, bz] = vault(((i + 1) / 12) * Math.PI);
      kit.beam([px, ay, az], [px, by, bz], 0.24, 'white', 4);
    }
  }
  for (const a of [0.55, Math.PI / 2, Math.PI - 0.55]) {
    const [y, pz] = vault(a);
    kit.box([x, y - 0.06, pz], [w, 0.12, 0.14], 'white');
  }
  // The tank stands on the floor, so that one can see into the water from outside.
  const t = WATER;
  const [tl, tr, tf, tb] = [t.x - t.w / 2, t.x + t.w / 2, t.z + t.d / 2, t.z - t.d / 2];
  const wall = { open: 0.9, lamp: 0.14 };
  kit.box([t.x, 0.06, t.z], [t.w + 0.6, t.y - 0.06, t.d + 0.6], 'gloss', wall);
  kit.box([t.x, t.y, tb - 0.15], [t.w + 0.6, t.h + 0.3, 0.3], 'gloss', wall);
  for (const side of [tl - 0.15, tr + 0.15])
    kit.box([side, t.y, t.z], [0.3, t.h + 0.3, t.d + 0.6], 'gloss', wall);
  kit.box([t.x, t.y + t.h + 0.1, tf + 0.1], [t.w + 0.6, 0.2, 0.36], 'gloss', wall);
  for (let k = 1; k < 5; k++)
    kit.box([tl + (k * t.w) / 5, t.y, tf + 0.1], [0.16, t.h, 0.24], 'gloss', wall);
  // The deck behind it, with its rail and the lamps of the hall.
  kit.box([t.x, h - 1.05, (tb + back) / 2], [w - 0.8, 0.16, tb - back - 0.3], 'sheet', wall);
  if (step < DONE) return;
  for (const y of [t.y + 0.012]) kit.box([t.x, y, t.z], [t.w, 0.02, t.d], 'sky', wall);
  mockUp(kit);
  for (const pz of [z - 2.4, z + 2.4])
    for (let k = 0; k < 4; k++)
      kit.box([left + 3.2 + k * 5.1, h + 0.1, pz], [2.6, 0.08, 0.2], 'lamp');
  // A yellow crane over the water puts people in thick suits into it.
  const beam = h + 0.55;
  kit.box([t.x + 5.4, beam, z], [0.4, 0.4, d - 0.6], 'yellow');
  kit.box([t.x + 5.4, beam - 0.4, t.z + 1.4], [0.7, 0.4, 0.8], 'dark');
  kit.beam([t.x + 5.4, t.y + 2.2, t.z + 1.4], [t.x + 5.4, beam - 0.3, t.z + 1.4], 0.05, 'steel', 4);
  diver(kit, [t.x + 5.4, t.y + 0.9, t.z + 1.4]);
  // A ladder into the pool and a cooler outside.
  kit.cooler([right - 5, 0.06, back - 1.6], 2.2, 1.5);
}

/** The pieces of a space station on which they practise under water. */
function mockUp(kit: Kit): void {
  const { x, y, z } = WATER;
  const wet = { open: 1.3, lamp: 0.24 };
  const body = (from: number, to: number, r: number, look: LookName) =>
    kit.add(
      () =>
        new CylinderGeometry(r, r, to - from, 22)
          .rotateZ(Math.PI / 2)
          .translate(x + (from + to) / 2, y + 1.65, z + 0.9),
      look,
      wet,
    );
  body(-6.6, -2.2, 1.12, 'gloss');
  body(-2.2, -1.7, 0.8, 'dark');
  body(-1.7, 1.6, 1.12, 'gloss');
  body(1.6, 2.3, 0.7, 'foil');
  for (const at of [-6.4, -4.4, -2.4, -1.5, 1.4]) body(at - 0.08, at + 0.08, 1.18, 'sheet');
  for (const at of [-5.4, 0])
    kit.add(
      () =>
        new CylinderGeometry(0.36, 0.36, 0.1, 18)
          .rotateX(Math.PI / 2)
          .translate(x + at, y + 1.75, z + 2.02),
      'navy',
      wet,
    );
  for (const side of [-1, 1]) {
    kit.box([x + 0.6, y + 1.6, z + 0.9 + side * 1.9], [0.12, 0.12, 1.6], 'steel');
    kit.box([x - 1.2, y + 1.6 + side * 0.02, z - 2.2 + side * 0.6], [4.4, 0.06, 1], 'cell', wet);
  }
  for (const at of [-5.6, -0.6]) kit.box([x + at, y, z + 0.9], [0.2, 0.7, 1.4], 'yellow');
  diver(kit, [x - 3.4, y + 1.1, z + 2.9], 0.5);
  diver(kit, [x + 3.6, y + 0.4, z + 2.4], -0.7);
}

/** Somebody in a white suit with a golden visor. */
function diver(kit: Kit, [x, y, z]: Spot, lean = 0): void {
  const wet = { open: 1.4, lamp: 0.28 };
  kit.box([x, y + 0.62, z], [0.62, 0.8, 0.42], 'gloss', wet);
  kit.box([x, y + 0.66, z - 0.34], [0.54, 0.78, 0.26], 'sheet', wet);
  kit.ball([x, y + 1.64, z], 0.32, 'gloss', { sides: 12 });
  kit.ball([x, y + 1.64, z + 0.1], 0.26, 'foil', { sides: 12 });
  for (const side of [-1, 1]) {
    kit.beam(
      [x + side * 0.4, y + 1.3, z],
      [x + side * 0.78, y + 0.95 + lean * side * 0.5, z + 0.36],
      0.24,
      'gloss',
      8,
    );
    kit.beam(
      [x + side * 0.17, y + 0.62, z],
      [x + side * 0.22, y - 0.1, z - 0.1 * lean],
      0.27,
      'gloss',
      8,
    );
  }
}

/** Everything that builders leave lying about, less of it from step to step. */
function site(kit: Kit, step: number): void {
  mast(kit, CRANE[0], CRANE[2], CRANE[1]);
  kit.container([-24.5, 0.06, 7.6], 'sky').container([-17.6, 0.06, 7.6], 'orange');
  kit.container([-24.5, 2.66, 7.6], 'white');
  // Beams and boards on the way.
  for (let k = 0; k < 4; k++) kit.box([9 + k * 0.55, 0.1, 8], [0.3, 0.3, 7], 'red');
  if (step < 3) for (let k = 0; k < 3; k++) kit.box([9 + k * 0.6, 0.4, 8], [0.3, 0.3, 6.6], 'red');
  for (const [k, x] of [16, 18.4, 20.8].entries())
    kit.crate([x, 0.06, 7.4], [1.7, 1.2 + (k % 2) * 0.4, 1.7]);
  if (step === 1) {
    kit.ball([-7, -0.5, 9], 3.4, 'sand', { flat: 0.6, sides: 12 });
    kit.ball([-2.6, -0.4, 10], 2.5, 'gravel', { flat: 0.6, sides: 12 });
  }
  if (step < 2) return;
  // Scaffolding in front of the tall hall.
  const [from, to] = [TALL.x - TALL.w / 2 - 0.4, TALL.x + TALL.w / 2 + 0.4];
  const z = FRONT + 0.7;
  const floors = step === 2 ? 3 : 5;
  for (let x = from; x <= to + 0.01; x += (to - from) / 6)
    for (const off of [0, 1.2])
      kit.tube([x, 0.06, z + off], 0.05, floors * 2.2 + 0.9, 'steel', { sides: 6 });
  for (let k = 1; k <= floors; k++) {
    kit.box([(from + to) / 2, k * 2.2, z + 0.6], [to - from, 0.08, 1.2], 'plank');
    kit.beam([from, k * 2.2 + 0.9, z + 1.2], [to, k * 2.2 + 0.9, z + 1.2], 0.05, 'steel', 5);
  }
}

/** The arm of the centrifuge, around its hub: the cabin at one end, its weight at the other. */
export function armKit(): Kit {
  const kit = new Kit();
  const reach = ROUND.arm;
  const light = { lamp: 0.2 };
  kit.tube([0, -0.7, 0], 1.25, 1.5, 'white', { sides: 24, top: 1.05 });
  kit
    .tube([0, 0.8, 0], 0.5, 0.35, 'dark', { sides: 16 })
    .ball([0, 1.3, 0], 0.24, 'red', { sides: 10 });
  for (const side of [-0.55, 0.55]) {
    kit.box([(reach - 1.8) / 2, -0.55, side], [reach - 1.8, 0.2, 0.2], 'white', light);
    kit.box([(reach - 1.8) / 2, 0.35, side * 0.8], [reach - 1.8, 0.2, 0.2], 'white', light);
    for (let x = 1.1, k = 0; x < reach - 2.4; x += 0.95, k++)
      kit.beam(
        [x, k % 2 ? -0.45 : 0.45, side * 0.9],
        [x + 0.95, k % 2 ? 0.45 : -0.45, side * 0.9],
        0.13,
        'yellow',
        4,
      );
  }
  kit.box([-1.9, -0.45, 0], [2.6, 0.7, 0.9], 'white', light);
  kit.box([-3.7, -0.85, 0], [1.5, 1.6, 1.9], 'dark');
  for (const side of [-0.96, 0.96]) kit.box([-3.7, -0.3, side], [1.5, 0.3, 0.04], 'yellow');
  // The cabin for one: round, with a window to each side and a gold band.
  kit.add(
    () =>
      new CylinderGeometry(1.18, 1.18, 2.7, 24).rotateX(Math.PI / 2).translate(reach - 0.3, 0, 0),
    'gloss',
    light,
  );
  for (const side of [-1, 1]) {
    kit.add(
      () =>
        new CylinderGeometry(0.74, 0.74, 0.1, 22)
          .rotateX(Math.PI / 2)
          .translate(reach - 0.3, 0.08, side * 1.36),
      'navy',
      light,
    );
    kit.add(
      () =>
        new CylinderGeometry(1.22, 1.22, 0.16, 24)
          .rotateX(Math.PI / 2)
          .translate(reach - 0.3, 0, side * 0.95),
      'yellow',
      light,
    );
  }
  return kit;
}

/** The cabin of the simulator, around the joint on its legs. */
export function cabinKit(): Kit {
  const kit = new Kit();
  const light = { open: 0.9, lamp: 0.2 };
  kit.at(0, 0, 0, 1.22);
  kit.tube([0, -0.55, 0], 2.1, 0.7, 'dark', { sides: 24 });
  kit.box([0, 0.1, -0.3], [4.4, 2.9, 3.6], 'gloss', light);
  kit.box([0, 0.62, -0.3], [4.46, 0.3, 3.66], 'yellow', light);
  kit.box([0, 3, -0.4], [3.6, 0.35, 2.8], 'sheet', light);
  // Screens in front of the windscreen, in a round hood.
  kit.add(
    () =>
      new CylinderGeometry(2.05, 2.05, 2.1, 24, 1, false, -Math.PI / 2, Math.PI)
        .scale(1, 1, 0.62)
        .translate(0, 2, 1.5),
    'white',
    light,
  );
  kit.add(() => new BoxGeometry(1.5, 0.95, 0.1).translate(0, 2.05, 2.78), 'screen');
  kit.box([2.24, 1.1, -0.9], [0.08, 1.7, 1], 'navy', light);
  mark(kit, [-1.45, 1.25, 1.52], 0.3, 'navy');
  for (const side of [-1.7, 1.7]) kit.ball([side, 3.45, -1.4], 0.14, 'red', { sides: 8 });
  return kit;
}

/** All panes in one shape: around the arm, over the pool, before the water and the simulator. */
export function glassShape(): BufferGeometry {
  const { x, z, r, foot, high } = ROUND;
  const pieces: BufferGeometry[] = [
    new CylinderGeometry(r, r, high - foot, 40, 1, true).translate(x, (high + foot) / 2, z),
    new CylinderGeometry(1.9, r, 1.8, 40, 1, true).translate(x, high + 1.45, z),
    new PlaneGeometry(PANE.w, PANE.h).translate(TALL.x + PANE.x, PANE.y + PANE.h / 2, FRONT - 0.05),
    new PlaneGeometry(LONG.w, LONG.h - 0.4).translate(
      LONG.x,
      0.2 + LONG.h / 2,
      LONG.z + LONG.d / 2 - 0.1,
    ),
    // Lying on its side: from the front over the top to the back.
    new CylinderGeometry(1, 1, LONG.w, 24, 1, true, 0, Math.PI)
      .rotateZ(Math.PI / 2)
      .scale(1, LONG.rise, LONG.d / 2)
      .translate(LONG.x, LONG.h + 0.3, LONG.z),
  ];
  const end = new Shape();
  end.absellipse(0, 0, LONG.d / 2, LONG.rise, 0, Math.PI, false, 0);
  for (const side of [-1, 1])
    pieces.push(
      new ShapeGeometry(end, 16)
        .rotateY((side * Math.PI) / 2)
        .translate(LONG.x + (side * LONG.w) / 2, LONG.h + 0.3, LONG.z),
    );
  const whole = mergeGeometries(
    pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece)),
  );
  for (const piece of pieces) piece.dispose();
  return whole;
}

/** The lanes are of rubber, which does not shine when the Moon stands low. */
export function rubber(shape: BufferGeometry): BufferGeometry {
  const [places, surface] = [shape.getAttribute('position'), shape.getAttribute('uv')];
  for (let i = 0; i < places.count; i++) {
    const y = places.getY(i);
    if (y > 0.06 && y < 0.12 && places.getZ(i) > TRACK.z - TRACK.out - 0.1) surface.setX(i, 1);
  }
  return shape;
}
