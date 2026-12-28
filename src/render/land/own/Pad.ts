import { CatmullRomCurve3, BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { OWN_PAD, OWN_ROAD } from '../../../data/land.ts';
import { Kit, type LookName, type Spot } from '../Kit.ts';
import { mast } from '../Works.ts';
import { BENCH, standKit, standSite } from './TestStand.ts';

/**
 * The player's own launch pad. All places are around the middle of its slab, m: x to the east, z to
 * the south, y up from the concrete.
 */
export const STAND = { x: 3, z: -3 } as const;

/** What a level of the pad is made for: a rocket of 20 m, or one of 33 m with four boosters. */
export interface PadSize {
  /** The height of the nozzles and of the concrete below them. */
  readonly mount: number;
  readonly deck: number;
  /** Half the width of the trench for the fire, and of the hole above it. */
  readonly trench: number;
  readonly hole: number;
  /** Half the length of the podium. */
  readonly half: number;
  /** The middle of the tower, its height and its width. The arms turn around its edge. */
  readonly tower: { readonly x: number; readonly high: number; readonly wide: number };
  /** Where the legs of the launch table stand. */
  readonly legs: number;
}
const SMALL: PadSize = {
  mount: 3.3,
  deck: 2.3,
  trench: 1.5,
  hole: 1.4,
  half: 5.5,
  tower: { x: STAND.x - 3.2, high: 15, wide: 1.7 },
  legs: 2.05,
};
const LARGE: PadSize = {
  mount: 5,
  deck: 3.7,
  trench: 2.6,
  hole: 2.9,
  half: 8.4,
  tower: { x: STAND.x - 5.7, high: 36, wide: 2.5 },
  legs: 4.3,
};
/** The rocket for the Moon is 54 m high, and its nine engines still fit over the same trench. */
const HIGHEST: PadSize = { ...LARGE, tower: { ...LARGE.tower, high: 62 } };
export const sizeOf = (level: number): PadSize =>
  level >= 3 ? HIGHEST : level >= 2 ? LARGE : SMALL;
/** Where cold oxygen steams out of the tank. */
export const VENT: Spot = [18.6, 4.4, -12];
/** Behind this wall the crew waits. */
export const WALL = { x: -17, z: 10 } as const;
export const SITE_STAGES = 5;
/** The foot of the crane while the pad is built, and its height at every stage. */
const CRANE = { x: -10, z: -11, high: [0, 0, 9, 18, 21, 21] } as const;
export const craneAt = (stage: number): Spot | null => {
  const high = CRANE.high[stage] ?? 0;
  return high > 10 ? [CRANE.x, high, CRANE.z] : null;
};

const [WIDE, DEEP] = OWN_PAD.size;

/** The pad as it stands when it is done. */
export function padKit(level = 1): Kit {
  const kit = new Kit();
  ground(kit);
  const size = sizeOf(level);
  podium(kit, true, size);
  tower(kit, size.tower.high, size);
  if (level >= 2) curtainPipes(kit, size);
  tanks(kit, level);
  if (level >= 3) moonGear(kit, size);
  lights(kit);
  shelter(kit);
  fence(kit);
  standKit(kit);
  return kit;
}

/**
 * A pad that is made larger. The old one stays in use, so everything new is put together beside it
 * and moves to its place on the last day.
 */
/** The picture of a new pad that a step of 1 to 4 is like. */
const alike = (step: number) => [1, 2, 4, 5][Math.min(4, Math.max(1, step)) - 1] ?? 1;
export const growingCrane = (step: number): Spot | null =>
  step < 2 ? null : craneAt(Math.max(3, alike(step)));

export function growingKit(step: number, from = 1): Kit {
  const kit = padKit(from);
  const at = alike(step);
  // Earth from the larger trench, and the bars for its walls.
  for (const [x, z, r] of [
    [-19.4, 3.4, 2.4],
    [-22.6, 5, 1.8],
  ] as const)
    kit.cone([x, 0, z], r, r * 0.7, 'plank', 9);
  for (let k = 0; k < 6; k++)
    kit.tube([20, 0.14 + (k % 2) * 0.2, 5 + k * 0.17], 0.09, 5.4, 'steel', {
      lying: 'x',
      sides: 6,
    });
  kit.crate([13.6, 0, 8.6], [1.4, 1.2, 1.4]).crate([15.4, 0, 8.9], [1.1, 0.9, 1.1]);
  if (at >= 2) {
    mast(kit, CRANE.x, CRANE.z, CRANE.high[Math.max(3, at)] ?? 18);
    // Two blocks of the new podium, with their yellow edge.
    for (const x of [15, 19.6])
      kit
        .box([x, 0, 1.2], [4, 2.2, 2.2], 'concrete')
        .box([x, 1.9, 2.34], [4.05, 0.3, 0.08], 'yellow');
  }
  // The new tower grows in pieces that stand side by side.
  const pieces = [0, 0, 1, 2, 3, 3][at] ?? 0;
  for (let k = 0; k < pieces; k++)
    lattice(kit, [-20 - (k % 2) * 3.4, 0, -5.8 + Math.floor(k / 2) * 3.8], 2.5, k === 0 ? 10 : 7.6);
  if (at >= 4 && from < 2) {
    saddles(kit, 17, -7.9);
    kit.tube([17, 2.2, -7.9], 1.5, 7, 'gloss', { lying: 'x', sides: 24 });
    for (const side of [-1, 1])
      kit.ball([17 + side * 3.5, 2.2, -7.9], 1.5, 'gloss', { sides: 20, long: 0.45 });
  }
  if (at >= 5)
    // Its two arms lie ready.
    for (const z of [12.4, 13.9]) {
      for (const off of [-0.32, 0.32])
        for (const up of [0.2, 0.82]) kit.box([15, up, z + off], [3.4, 0.08, 0.08], 'orange');
      for (let k = 0; k < 5; k++)
        for (const off of [-0.32, 0.32])
          kit.beam(
            [13.4 + k * 0.68, 0.24, z + off],
            [14.08 + k * 0.68, 0.86, z + off],
            0.05,
            'orange',
            4,
          );
    }
  return kit;
}

/** The pad while it is built, in five pictures. */
export function siteKit(stage: number): Kit {
  const kit = new Kit();
  const at = Math.min(SITE_STAGES, Math.max(1, stage));
  if (at === 1) {
    kit.box([0, -0.7, 0], [WIDE, 0.62, DEEP], 'gravel', { open: 1.2 });
    kit.box([STAND.x, -0.3, STAND.z], [22, 0.3, 9], 'plank', { open: 0.7 });
    // Earth from the trench, and the stakes with their ribbon around it.
    for (const [x, z, r] of [
      [-6, 9, 2.9],
      [-2.4, 10.4, 2.1],
      [-9.6, 10.6, 1.9],
    ] as const)
      kit.cone([x, -0.2, z], r, r * 0.72, 'plank', 9);
    for (let x = -9; x <= 15; x += 4)
      for (const z of [STAND.z - 5.4, STAND.z + 5.4])
        kit
          .box([x, -0.2, z], [0.12, 1.3, 0.12], 'wood')
          .box([x + 2, 0.72, z], [4, 0.12, 0.03], 'orange');
  } else ground(kit);
  if (at === 2) cage(kit);
  if (at >= 3) podium(kit, at >= 4, SMALL);
  if (at >= 3) {
    const high = [0, 0, 0, 5, 10, SMALL.tower.high][at] ?? SMALL.tower.high;
    tower(kit, high, SMALL);
    scaffold(kit, high);
  }
  if (at >= 4) for (const z of [-12, -16.6]) saddles(kit, 17, z);
  if (at === 5) tanks(kit, 1);
  standSite(kit, at);
  if (at >= 2) mast(kit, CRANE.x, CRANE.z, CRANE.high[at] ?? 9);
  // What builders need: a cabin, boards, steel, crates.
  kit.at(-20, 13, 0.25).container([0, 0, 0], 'blue').at(0, 0);
  kit.at(-20.6, 7.6, 0.25).container([0, 0, 0], 'orange').at(0, 0);
  for (let k = 0; k < 5; k++)
    kit.box([13, 0.02 + k * 0.2, 12], [3.4, 0.15, 1.3], k % 2 ? 'plank' : 'wood');
  for (let k = 0; k < 7; k++)
    kit.tube([19, 0.16 + (k % 2) * 0.2, 10.6 + k * 0.17], 0.09, 5.4, 'steel', {
      lying: 'x',
      sides: 6,
    });
  kit.crate([10, 0, 15], [1.4, 1.2, 1.4]).crate([12, 0, 15.6], [1.1, 0.9, 1.1]);
  return kit;
}

function ground(kit: Kit): void {
  kit.box([0, -1.6, 0], [WIDE + 5, 1.52, DEEP + 5], 'gravel', { open: 1.3 });
  kit.box([0, -1.2, 0], [WIDE, 1.2, DEEP], 'concrete', { open: 1.55 });
  for (let x = -WIDE / 2 + 6.5; x < WIDE / 2 - 2; x += 6.5)
    kit.box([x, 0.002, 0], [0.09, 0.01, DEEP], 'stone', { open: 1.2 });
  for (let z = -DEEP / 2 + 6.6; z < DEEP / 2 - 2; z += 6.6)
    kit.box([0, 0.002, z], [WIDE, 0.01, 0.09], 'stone', { open: 1.2 });
  // The way of the transporter, with a yellow line to follow.
  kit.box([-1, 0.004, 13], [5.4, 0.016, 14], 'asphalt', { open: 1.3 });
  kit.box([-1, 0.022, 12.4], [0.16, 0.008, 15], 'yellow', { open: 1.3 });
  // A ring of paint around everything that gets hot.
  for (let k = 0; k < 40; k++) {
    if (k % 2) continue;
    const a = (k / 40) * Math.PI * 2;
    kit.at(STAND.x + Math.sin(a) * 13, STAND.z + Math.cos(a) * 13, a);
    kit.box([0, 0.01, 0], [1.9, 0.014, 0.28], 'yellow', { open: 1.3 });
  }
  kit.at(0, 0);
}

/** Steel bars of what will be the podium, before the concrete comes. */
function cage(kit: Kit): void {
  const { x, z } = STAND;
  const { deck } = SMALL;
  for (const side of [-1, 1])
    for (let a = -5; a <= 5; a += 0.8) {
      kit.beam([x + a, 0, z + side * 2.8], [x + a, deck + 0.6, z + side * 2.8], 0.09, 'orange', 4);
      kit.beam([x + a, 0, z + side * 4], [x + a, deck + 0.4, z + side * 4], 0.09, 'orange', 4);
    }
  for (const side of [-4, -2.8, 2.8, 4])
    for (const up of [0.5, 1.2, 1.9])
      kit.beam([x - 5.2, up, z + side], [x + 5.2, up, z + side], 0.07, 'orange', 4);
}

/** A block of concrete with a tunnel through it, in which the fire is turned to both sides. */
function podium(
  kit: Kit,
  covered: boolean,
  { deck, trench, hole, half, tower: { x: at } }: PadSize,
): void {
  const { x, z } = STAND;
  const large = deck > SMALL.deck;
  const deep = large ? 3.4 : 2.6;
  for (const side of [-1, 1]) {
    kit.box([x, 0, z + side * (trench + deep / 2)], [half * 2, deck, deep], 'concrete', {
      open: 1.05,
    });
    // Walls that lead the fire away from everything else.
    const [long, high] = large ? [8, 2] : [7, 1.15];
    for (const end of [-1, 1])
      kit.box(
        [x + end * (half + long / 2), 0, z + side * (trench + 0.35)],
        [long, high, 0.7],
        'concrete',
      );
    kit.box(
      [x, deck - 0.34, z + side * (trench + deep + 0.04)],
      [half * 2 + 0.1, 0.34, 0.1],
      'yellow',
    );
  }
  // The floor of the tunnel is black from fire, and in the middle steel turns the flames.
  kit.box([x, 0.004, z], [half * 2 + (large ? 18 : 17), 0.03, trench * 2], 'soot', { open: 0.8 });
  for (const side of [-1, 1])
    kit.add(() => wedge(x, z, side, trench, large ? 3.1 : 1.9), 'sheet', { open: 0.75 });
  if (!covered) return;
  for (const side of [-1, 1])
    kit.box(
      [x + (side * (half + hole)) / 2, deck - 0.5, z],
      [half - hole, 0.5, trench * 2],
      'concrete',
      { open: 0.9 },
    );
  // A frame of steel around the hole.
  if (large)
    for (const side of [-1, 1])
      kit
        .box([x + side * hole, deck, z], [0.22, 0.16, trench * 2], 'dark')
        .box([x, deck, z + side * (trench - 0.1)], [hole * 2, 0.16, 0.22], 'dark');
  // Stairs up to the deck, and a rail where nobody should fall down.
  const [front, back] = [z + trench + deep - 0.1, z - trench - deep + 0.1];
  const steps = Math.round(deck / 0.32);
  for (let k = 0; k < steps; k++)
    kit.box(
      [x - half - 0.4 - k * 0.42, 0, front - 0.7],
      [0.44, deck - (k + 1) * (deck / (steps + 1)), 1.3],
      'stone',
    );
  const [left, right] = [x - half + 0.1, x + half - 0.1];
  kit.rail([left, deck, front], [right, deck, front], 'yellow');
  kit.rail([right, deck, back], [right, deck, front], 'yellow');
  kit.rail([left, deck, back], [right, deck, back], 'yellow');
  if (!large) return;
  // Bolts and beams that carry the tall tower.
  for (const off of [-1.7, 1.7]) kit.box([at, deck, z + off], [3.8, 0.24, 0.5], 'dark');
}

/** Pipes along the edge of the deck. Their water falls in front of the fire and drowns its noise. */
function curtainPipes(kit: Kit, { deck, trench, half }: PadSize): void {
  const { x, z } = STAND;
  for (const side of [-1, 1]) {
    const front = z + side * (trench + 3.4 + CURTAIN);
    kit.beam([x - half, deck - 0.6, front], [x + half, deck - 0.6, front], 0.24, 'sky', 10);
    for (let k = -4; k <= 4; k++)
      kit.box([x + (k / 4.4) * half, deck - 0.86, front], [0.12, 0.3, 0.12], 'steel');
    kit.beam([x - half, deck - 0.6, front], [x - half, 0.3, front], 0.24, 'sky', 10);
    const mouth = x + side * (half + 0.35);
    kit.beam([mouth, deck - 0.5, z - trench], [mouth, deck - 0.5, z + trench], 0.24, 'sky', 10);
  }
  kit.pipe(
    [
      [x - half, 0.4, z + trench + 3.4 + CURTAIN],
      [-15, 0.4, z + trench + 3.4 + CURTAIN],
      [-15, 0.4, -12.6],
    ],
    0.2,
    'sky',
  );
}
const CURTAIN = 0.3;

/** Four sheets of falling water: along the podium, and across both ends of the trench. */
export function curtainShape({ deck, trench, half }: PadSize): BufferGeometry {
  const { x, z } = STAND;
  const places: number[] = [];
  const spots: number[] = [];
  const sheet = (a: Spot, b: Spot, high: number, wide: number) => {
    const [low, top] = [0.05, high];
    const corners = [
      [a[0], low, a[2], 0, 0],
      [b[0], low, b[2], wide, 0],
      [b[0], top, b[2], wide, 1],
      [a[0], top, a[2], 0, 1],
    ] as const;
    for (const k of [0, 1, 2, 0, 2, 3]) {
      const one = corners[k];
      if (!one) continue;
      places.push(one[0], one[1], one[2]);
      spots.push(one[3], one[4]);
    }
  };
  for (const side of [-1, 1]) {
    const front = z + side * (trench + 3.4 + CURTAIN);
    sheet([x - half, 0, front], [x + half, 0, front], deck - 0.8, half * 2);
    const mouth = x + side * (half + 0.35);
    sheet([mouth, 0, z - trench], [mouth, 0, z + trench], deck - 0.6, trench * 2);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(spots), 2));
  return shape;
}

/** One slope of the flame deflector. */
function wedge(x: number, z: number, side: number, half: number, top: number): BufferGeometry {
  const foot = 0.03;
  const far = x + side * (top + 0.8);
  const shape = new BufferGeometry();
  const [a, b] = [z - half, z + half];
  const corners =
    side > 0
      ? [x, top, a, x, top, b, far, foot, b, x, top, a, far, foot, b, far, foot, a]
      : [x, top, b, x, top, a, far, foot, a, x, top, b, far, foot, a, far, foot, b];
  shape.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3));
  shape.computeVertexNormals();
  return shape;
}

/** The ring that the rocket stands on. It fits the width of every rocket. */
export function tableKit({ deck, mount, legs }: PadSize, wide: number): Kit {
  const kit = new Kit();
  const { x, z } = STAND;
  const top = mount + 0.1;
  const r = Math.max(0.95, wide + 0.14);
  const thick = legs > 3 ? 1.5 : 1;
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    const [sx, sz] = [Math.sin(a), Math.cos(a)];
    const [fx, fz] = [x + sx * legs, z + sz * legs];
    kit.beam(
      [fx, deck, fz],
      [x + sx * (r + 0.07), top, z + sz * (r + 0.07)],
      0.2 * thick,
      'red',
      6,
    );
    const side = (legs + r + 0.2) / 2;
    kit.beam(
      [fx, deck, fz],
      [x + sx * side, top - 0.3 * thick, z + sz * side],
      0.12 * thick,
      'red',
      6,
    );
    kit
      .at(fx, fz, a)
      .box([0, deck, 0], [0.6 * thick, 0.14, 0.6 * thick], 'dark')
      .at(0, 0);
  }
  kit.add(() => ring(x, top - 0.24, z, r + 0.25, r, 0.2), 'dark');
  return kit;
}

function ring(x: number, y: number, z: number, out: number, inside: number, high: number) {
  const places: number[] = [];
  const sides = 24;
  const at = (k: number, r: number, up: number) => {
    const a = (k / sides) * Math.PI * 2;
    return [x + Math.sin(a) * r, y + up, z + Math.cos(a) * r];
  };
  const quad = (a: number[], b: number[], c: number[], d: number[]) =>
    places.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let k = 0; k < sides; k++) {
    quad(at(k, out, 0), at(k + 1, out, 0), at(k + 1, out, high), at(k, out, high));
    quad(at(k + 1, inside, 0), at(k, inside, 0), at(k, inside, high), at(k + 1, inside, high));
    quad(at(k, out, high), at(k + 1, out, high), at(k + 1, inside, high), at(k, inside, high));
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  shape.computeVertexNormals();
  return shape;
}

/** Steel bars, red and white like all high things near the sea. */
function lattice(kit: Kit, [x, foot, z]: Spot, wide: number, high: number): void {
  const r = wide / 2;
  const step = wide * 0.75;
  const look = (y: number): LookName => (Math.floor((y - foot) / (step * 2)) % 2 ? 'gloss' : 'red');
  for (let y = foot, k = 0; y < high - 0.2; y += step, k++) {
    const top = Math.min(high, y + step);
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      kit.box([x + a * r, y, z + b * r], [0.15, top - y, 0.15], look(y));
    const turn = k % 2 ? 1 : -1;
    for (const side of [-r, r]) {
      kit.beam([x - r * turn, y, z + side], [x + r * turn, top, z + side], 0.075, look(y), 4);
      kit.beam([x + side, y, z - r * turn], [x + side, top, z + r * turn], 0.075, look(y), 4);
      kit.box([x, top - 0.08, z + side], [wide, 0.08, 0.08], look(y));
      kit.box([x + side, top - 0.08, z], [0.08, 0.08, wide], look(y));
    }
    // A floor of grating at every third step, with the ladder going through.
    if (k % 3 === 2) {
      kit.box([x, top, z], [wide + 0.7, 0.07, wide + 0.7], 'sheet');
      kit.rail([x - r - 0.3, top, z + r + 0.3], [x + r + 0.3, top, z + r + 0.3], 'yellow', 0.9);
      kit.rail([x - r - 0.3, top, z - r - 0.3], [x - r - 0.3, top, z + r + 0.3], 'yellow', 0.9);
    }
  }
}

/** The tower beside the rocket, with a ladder, pipes and lamps. */
function tower(
  kit: Kit,
  high: number,
  { deck: foot, tower: { x, wide, high: full } }: PadSize,
): void {
  const { z } = STAND;
  const r = wide / 2;
  lattice(kit, [x, foot, z], wide, high);
  kit.ladder([x, foot, z + r - 0.14], high - foot, 'steel');
  // Pipes that carry the fuel up to the arm.
  for (const [k, off] of [-0.36, 0.36].entries())
    kit.beam(
      [x + r + 0.12, 0.4, z + off],
      [x + r + 0.12, high - 1, z + off],
      0.17,
      k ? 'chrome' : 'gloss',
      8,
    );
  if (high < full) return;
  // A rod for the lightning, and the lamp for whoever flies by.
  kit.tube([x, high, z], 0.07, 4, 'steel', { top: 0.03, sides: 6 });
  kit.ball([x + r, high + 0.24, z + r], 0.17, 'red', { sides: 8 });
  kit.tube([x + r, high, z + r], 0.1, 0.14, 'dark', { sides: 6 });
  // Two floodlights that look at the rocket.
  for (const off of [-0.5, 0.5]) {
    kit.box([x + r + 0.25, high - 0.2, z + off], [0.16, 0.42, 0.5], 'dark');
    kit.box([x + r + 0.34, high - 0.16, z + off], [0.03, 0.34, 0.42], 'lamp');
  }
}

function scaffold(kit: Kit, high: number): void {
  const { x } = SMALL.tower;
  const { z } = STAND;
  const r = 1.9;
  for (const [a, b] of [
    [-r, -r],
    [r, -r],
    [-r, r],
    [r, r],
    [0, r],
    [-r, 0],
  ] as const)
    kit.beam([x + a, 0, z + b], [x + a, high + 1.2, z + b], 0.09, 'steel', 4);
  for (let y = 2.1, k = 0; y < high + 0.6; y += 2.1, k++) {
    kit.box([x, y, z + r], [2 * r, 0.09, 0.8], k % 2 ? 'wood' : 'plank');
    kit.box([x - r, y, z], [0.8, 0.09, 2 * r], k % 2 ? 'plank' : 'wood');
    kit.beam([x - r, y + 1, z + r + 0.4], [x + r, y + 1, z + r + 0.4], 0.06, 'steel', 4);
    if (k % 3 !== 1)
      kit.box([x + (k % 2 ? 0.95 : -0.95), y + 0.05, z + r + 0.42], [1.8, 1.95, 0.03], 'net');
    if (k % 3 !== 0) kit.box([x - r - 0.42, y + 0.05, z], [0.03, 1.95, 3.6], 'net');
  }
}

const saddles = (kit: Kit, x: number, z: number) => {
  for (const off of [-2.4, 2.4]) kit.box([x + off, 0, z], [0.7, 1.1, 2.4], 'concrete');
};

/** Cold oxygen in a white tank with ice on it, fuel in a smaller one, and water on legs. */
function tanks(kit: Kit, level: number): void {
  const more = Math.min(1, level - 1);
  for (let n = 0; n <= more; n++) {
    const x = 17;
    const z = -12 + n * 4.1;
    saddles(kit, x, z);
    kit.tube([x, 2.2, z], 1.5, 7, 'gloss', { lying: 'x', sides: 24 });
    for (const side of [-1, 1])
      kit.ball([x + side * 3.5, 2.2, z], 1.5, 'gloss', { sides: 20, long: 0.45 });
    for (const off of [-2.4, 0, 2.4])
      kit.tube([x + off, 2.2, z], 1.53, 0.14, 'steel', { lying: 'x', sides: 24 });
    kit.tube([x + 1.6, 3.6, z], 0.12, 0.8, 'chrome', { sides: 8 });
  }
  kit.box([17 - 1.2, 2.0, -12 + 1.49], [1.9, 0.62, 0.05], 'sky');
  saddles(kit, 17, -16.6);
  kit.tube([17, 1.9, -16.6], 1.1, 6, 'sheet', { lying: 'x', sides: 20 });
  for (const side of [-1, 1])
    kit.ball([17 + side * 3, 1.9, -16.6], 1.1, 'sheet', { sides: 16, long: 0.4 });
  // The pipes run over the concrete to the foot of the tower.
  const { x } = sizeOf(level).tower;
  const { z } = STAND;
  kit.pipe(
    [
      [13.4, 1.4, -12],
      [12.4, 0.35, -12],
      [12.4, 0.35, -9.4],
      [x + 1, 0.35, -9.4],
      [x + 1, 0.35, z - 2.4],
    ],
    0.13,
    'gloss',
  );
  kit.pipe(
    [
      [14, 1.2, -16.6],
      [11.6, 0.3, -16.6],
      [11.6, 0.3, -10],
      [x + 0.3, 0.3, -10],
      [x + 0.3, 0.3, z - 2.4],
    ],
    0.1,
    'yellow',
  );
  // The ball of water that is let into the trench at lift-off.
  const [bx, bz] = [-15, -12.6];
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    kit.beam([bx + a * 2, 0, bz + b * 2], [bx + a * 1.35, 8.2, bz + b * 1.35], 0.26, 'gloss', 8);
    kit.beam([bx + a * 1.9, 1, bz + b * 1.9], [bx - a * 1.5, 6.4, bz + b * 1.5], 0.07, 'steel', 4);
  }
  kit.ball([bx, 9.4, bz], 2.5, 'gloss', { sides: 26 });
  kit.tube([bx, 9.2, bz], 2.53, 0.5, 'sky', { sides: 28 });
  kit.tube([bx, 0, bz], 0.24, 7.2, 'sky', { sides: 10 });
  kit.pipe(
    [
      [bx, 0.4, bz],
      [bx, 0.4, z - (level >= 2 ? 4.6 : 2.4)],
      [STAND.x - (level >= 2 ? 8.2 : 11), 0.4, z - (level >= 2 ? 4.6 : 2.4)],
    ],
    0.2,
    'sky',
  );
}

/** What only the largest pad has: a ball of very cold hydrogen white as snow, and two rods against lightning. */
function moonGear(kit: Kit, { deck, half }: PadSize): void {
  const [x, z] = [15.6, 6.6];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const [sx, sz] = [Math.sin(a) * 2.5, Math.cos(a) * 2.5];
    kit.beam([x + sx, 0, z + sz], [x + sx, 4.2, z + sz], 0.24, 'steel', 6);
  }
  kit.ball([x, 4.4, z], 3, 'gloss', { sides: 30 });
  kit.tube([x, 4.3, z], 3.03, 0.3, 'red', { sides: 32 });
  kit.tube([x, 7.3, z], 0.16, 1, 'chrome', { sides: 8 });
  kit.pipe(
    [
      [x - 1, 1.6, z],
      [x - 1, 0.35, z],
      [STAND.x + half + 0.6, 0.35, z],
      [STAND.x + half + 0.6, 0.35, STAND.z + 5.4],
    ],
    0.16,
    'gloss',
  );
  // Higher than the tower, so that no lightning ever looks for the rocket.
  for (const [mx, mz] of [
    [STAND.x + half - 0.7, STAND.z - 5.4],
    [STAND.x + half - 0.7, STAND.z + 5.4],
  ] as const) {
    kit.tube([mx, deck, mz], 0.26, 34, 'gloss', { top: 0.17, sides: 10 });
    kit.tube([mx, deck + 34, mz], 0.17, 32, 'red', { top: 0.05, sides: 8 });
  }
}

/** Four masts with floodlights that look at the middle. None is where a rocket is raised. */
function lights(kit: Kit): void {
  for (const [x, z] of [
    [-22, -16],
    [22, -17.5],
    [-22.5, 17.4],
    [24, 6.5],
  ] as const) {
    const turn = Math.atan2(STAND.x - x, STAND.z - z);
    kit.at(x, z, turn);
    kit.box([0, 0, 0], [0.9, 0.5, 0.9], 'concrete');
    kit.tube([0, 0.5, 0], 0.16, 9.4, 'steel', { top: 0.09, sides: 8 });
    kit.box([0, 9.6, 0.1], [2.4, 0.14, 0.14], 'dark');
    for (const off of [-0.8, 0, 0.8]) {
      kit.tilted([off, 10, 0.2], [0.66, 0.6, 0.24], 'dark', 0.5);
      kit.tilted([off, 9.93, 0.36], [0.56, 0.5, 0.04], 'lamp', 0.5);
    }
  }
  kit.at(0, 0);
}

/** A thick wall with a slit of glass, sandbags, and the crew behind it with helmets on. */
function shelter(kit: Kit): void {
  const turn = Math.atan2(STAND.x - WALL.x, STAND.z - WALL.z);
  kit.at(WALL.x, WALL.z, turn);
  kit.box([0, 0, 0], [7.4, 1.15, 0.8], 'concrete');
  kit.box([0, 1.65, 0], [7.4, 0.75, 0.8], 'concrete');
  for (const x of [-3.4, -1.1, 1.1, 3.4]) kit.box([x, 1.15, 0], [0.6, 0.5, 0.8], 'concrete');
  kit.box([0, 1.15, 0.1], [7, 0.5, 0.06], 'glass');
  for (const side of [-1, 1]) kit.box([side * 3.5, 0, -1.9], [0.5, 2.4, 3.4], 'concrete');
  kit.box([0, 2.4, -1.5], [7.8, 0.28, 4], 'stone', { open: 1.2 });
  for (let k = 0; k < 9; k++)
    kit.ball([-3.4 + k * 0.85, 0.2, 0.75], 0.45, 'sand', { flat: 0.5, sides: 8 });
  for (let k = 0; k < 8; k++)
    kit.ball([-3 + k * 0.85, 0.55, 0.72], 0.43, 'sand', { flat: 0.5, sides: 8 });
  const crew: readonly (readonly [number, number, LookName, LookName])[] = [
    [-2.3, -1.2, 'orange', 'yellow'],
    [-0.9, -1, 'navy', 'gloss'],
    [0.5, -1.25, 'orange', 'yellow'],
    [1.9, -1.05, 'green', 'gloss'],
  ];
  for (const [x, z, coat, hat] of crew) person(kit, x, z, coat, hat);
  // The horn and the lamp that say when to stay behind the wall.
  kit.tube([3.4, 2.68, -0.2], 0.07, 1.7, 'steel', { sides: 6 });
  kit.ball([3.4, 4.45, -0.2], 0.2, 'red', { sides: 10 });
  kit.at(0, 0);
}

function person(kit: Kit, x: number, z: number, coat: LookName, hat: LookName): void {
  for (const side of [-0.11, 0.11]) kit.box([x + side, 0, z], [0.17, 0.85, 0.2], 'navy');
  kit.box([x, 0.82, z], [0.46, 0.64, 0.27], coat);
  for (const side of [-0.3, 0.3]) kit.box([x + side, 0.84, z + 0.03], [0.13, 0.58, 0.16], coat);
  kit.ball([x, 1.62, z], 0.135, 'sand', { sides: 10 });
  kit.dome([x, 1.66, z], 0.165, hat, 10);
}

function fence(kit: Kit): void {
  const [a, b] = [WIDE / 2 - 0.4, DEEP / 2 - 0.4];
  // Long rockets stick out of it while they are raised.
  const gate: readonly [number, number] = [-4.4, 5.6];
  const run = (from: Spot, to: Spot) => {
    const long = Math.hypot(to[0] - from[0], to[2] - from[2]);
    const steps = Math.max(1, Math.round(long / 3.2));
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      kit.beam(
        [from[0] + (to[0] - from[0]) * s, 0, from[2] + (to[2] - from[2]) * s],
        [from[0] + (to[0] - from[0]) * s, 1.9, from[2] + (to[2] - from[2]) * s],
        0.08,
        'steel',
        4,
      );
    }
    for (const up of [0.25, 0.85, 1.45, 1.86])
      kit.beam([from[0], up, from[2]], [to[0], up, to[2]], 0.035, 'steel', 3);
  };
  run([-a, 0, b], [gate[0], 0, b]);
  run([gate[1], 0, b], [a, 0, b]);
  run([-a, 0, -b], [-a, 0, b]);
  run([a, 0, -b], [a, 0, b]);
  run([-a, 0, -b], [a, 0, -b]);
  for (const x of gate) kit.box([x, 0, b], [0.4, 2.3, 0.4], 'gloss');
  // The gate stands open.
  kit.at(gate[1], b, 1.2).box([1.6, 0.3, 0], [3.2, 0.1, 0.06], 'yellow');
  kit.box([1.6, 1.5, 0], [3.2, 0.1, 0.06], 'yellow');
  for (let k = 0; k < 6; k++) kit.box([0.3 + k * 0.55, 0.3, 0], [0.05, 1.2, 0.05], 'yellow');
  kit.at(0, 0);
}

/** The arm that brings fuel and power to the rocket. It turns around x = 0, z = 0 at its own height. */
export function armKit(): Kit {
  const kit = new Kit();
  const long = 1.86;
  for (const side of [-0.32, 0.32])
    for (const up of [0, 0.62]) kit.box([long / 2, up, side], [long, 0.08, 0.08], 'orange');
  for (let k = 0; k < 4; k++) {
    const x = (k / 4) * long;
    for (const side of [-0.32, 0.32])
      kit.beam(
        [x, k % 2 ? 0.06 : 0.66, side],
        [x + long / 4, k % 2 ? 0.66 : 0.06, side],
        0.05,
        'orange',
        4,
      );
  }
  kit.box([long / 2, 0.06, 0], [long, 0.04, 0.6], 'sheet');
  kit.box([long - 0.06, 0.02, 0], [0.16, 0.66, 0.5], 'dark');
  kit.pipe(
    [
      [0, 0.84, 0.12],
      [long - 0.3, 0.84, 0.12],
      [long + 0.02, 0.46, 0.12],
    ],
    0.06,
    'chrome',
  );
  return kit;
}

/** How a rocket is held while it lies: its length, half the width of its hull, and how far fins or
 * boosters reach below its middle. `free` says where along it nothing but the hull is, 0 to 1. */
export interface Lying {
  readonly long: number;
  readonly wide: number;
  readonly low: number;
  readonly free: number;
}
/** The middle of a lying rocket over the road, m. */
export const lyingHigh = ({ low }: Lying): number => 1.35 + Math.max(0.9, low);

/** A low trailer with a cradle, pulled by a yellow tractor. It drives towards +z. */
export function transporterKit(lying: Lying): Kit {
  const kit = new Kit();
  const { long, free } = lying;
  // The cradle holds the hull a little below its middle.
  const wide = Math.max(0.66, lying.wide * 0.72);
  const under = lyingHigh(lying) - lying.wide - 0.12;
  const bed = Math.max(4.6, long + 0.5);
  kit.box([0, 0.72, 0], [1.7, 0.24, bed], 'dark');
  kit.box([0, 0.96, 0], [1.75, 0.06, bed + 0.05], 'yellow');
  const axles = Math.max(3, Math.round(bed / 1.5));
  for (let k = 0; k < axles; k++)
    for (const side of [-0.78, 0.78])
      kit.tube([side, 0.4, -bed / 2 + 0.6 + (k * (bed - 1.2)) / (axles - 1)], 0.4, 0.34, 'black', {
        lying: 'x',
        sides: 22,
      });
  for (const share of [-0.3, free > 0.3 ? 0.06 : 0.12, 0.34]) {
    const z = share * bed;
    kit.box([0, 0.98, z], [0.5, under - 0.98, 0.3], 'orange');
    // Between boosters there is only room for a post.
    if (share + 0.5 < free) continue;
    kit.box([0, under - 0.3, z], [wide * 2 + 0.18, 0.3, 0.3], 'orange');
    // The arms of the cradle lean outwards, as the round hull above them does.
    for (const side of [-1, 1])
      kit.beam(
        [side * wide, under - 0.15, z],
        [side * (wide + 0.36), under + 0.5, z],
        0.2,
        'orange',
        4,
      );
  }
  const front = bed / 2 + 1.9;
  kit.box([0, 0.62, front - 1.5], [0.3, 0.16, 1.4], 'dark');
  kit.box([0, 0.55, front], [1.7, 0.75, 2.6], 'yellow');
  kit.box([0, 1.3, front - 0.4], [1.5, 1.05, 1.3], 'yellow');
  kit.box([0, 1.55, front + 0.27], [1.36, 0.62, 0.05], 'glass');
  for (const side of [-0.76, 0.76]) kit.box([side, 1.55, front - 0.4], [0.05, 0.62, 1], 'glass');
  kit.box([0, 2.35, front - 0.4], [1.6, 0.08, 1.4], 'gloss');
  kit.ball([0, 2.52, front - 0.4], 0.13, 'orange', { sides: 8 });
  for (const side of [-0.82, 0.82])
    for (const off of [-0.8, 0.85])
      kit.tube([side, 0.52, front + off], 0.52, 0.4, 'black', { lying: 'x', sides: 24 });
  for (const side of [-0.96, 0.96])
    for (const off of [-0.8, 0.85])
      kit.tube([side * 1.07, 0.52, front + off], 0.25, 0.06, 'yellow', { lying: 'x', sides: 16 });
  for (const side of [-0.55, 0.55]) kit.box([side, 0.85, front + 1.31], [0.3, 0.2, 0.04], 'lamp');
  return kit;
}

/**
 * The arm that raises a rocket. It stands upright here, its joint is in the middle of its foot, and
 * the rocket lies against its north side.
 */
export function raiserKit({ long, wide, low, free }: Lying): Kit {
  const kit = new Kit();
  const high = Math.max(3.4, long * 0.74);
  const half = long > 24 ? 0.75 : 0.5;
  for (const side of [-half, half]) {
    kit.beam([side, -0.15, 0.12], [side, high, 0.12], 0.16, 'orange', 4);
    kit.beam([side, 0.1, 0.62], [side, high * 0.8, 0.2], 0.1, 'orange', 4);
  }
  const steps = Math.round(high / 0.8);
  for (let k = 0; k <= steps; k++) {
    const y = (k / steps) * (high - 0.1);
    kit.box([0, y, 0.12], [half * 2, 0.08, 0.08], 'orange');
    if (k < steps) {
      const turn = k % 2 ? 1 : -1;
      kit.beam(
        [-half * turn, y, 0.12],
        [half * turn, y + (high - 0.1) / steps, 0.12],
        0.06,
        'orange',
        4,
      );
    }
  }
  kit.tube([0, 0, 0.1], 0.13, 1.7, 'dark', { lying: 'x', sides: 10 });
  // Two pairs of hands that hold it, lined with rubber.
  const out = low - wide;
  for (const share of [Math.max(free + 0.04, 0.31), 0.69]) {
    const y = share * long;
    kit.box([0, y, -out / 2 - 0.06], [half * 2, 0.26, 0.3 + out], 'yellow');
    kit.box([0, y, -out - 0.06], [wide * 2 + 0.24, 0.26, 0.3], 'yellow');
    for (const side of [-1, 1])
      kit.box(
        [side * (wide + 0.09), y, -out - 0.2 - wide * 0.55],
        [0.12, 0.26, wide * 1.1],
        'yellow',
      );
  }
  return kit;
}
/** One of its two pistons, 1 m long, along +z. */
export function pistonKit(): Kit {
  const kit = new Kit();
  kit.beam([0, 0, 0], [0, 0, 0.45], 0.24, 'dark', 10);
  return kit.beam([0, 0, 0.4], [0, 0, 1], 0.13, 'chrome', 10);
}

/** The boat that waits where the nose comes down. */
export function boatKit(): Kit {
  const kit = new Kit();
  kit.add(() => hull(8.4, 2.9, 1.15), 'orange');
  kit.box([0, 0.72, -0.4], [2.5, 0.1, 6.6], 'sheet');
  kit.box([0, 0.8, 0.9], [1.9, 1.5, 2], 'gloss');
  kit.box([0, 1.55, 1.92], [1.7, 0.6, 0.05], 'glass');
  for (const side of [-0.96, 0.96]) kit.box([side, 1.55, 0.9], [0.05, 0.6, 1.7], 'glass');
  kit.box([0, 2.3, 0.9], [2.1, 0.1, 2.2], 'orange');
  kit.tube([0, 2.4, 0.6], 0.05, 1.7, 'steel', { sides: 6 });
  kit.ball([0, 4.1, 0.6], 0.12, 'lamp', { sides: 8 });
  kit.rail([-1.2, 0.82, -3.6], [1.2, 0.82, -3.6], 'steel', 0.8);
  kit.beam([0.9, 0.8, -2.8], [0.2, 3, -4.3], 0.12, 'yellow');
  person(kit.at(0.3, -2, 0, 1, 0.8), -0.4, 0, 'orange', 'yellow');
  person(kit, 0.5, 0.7, 'navy', 'gloss');
  return kit.at(0, 0);
}

function hull(long: number, wide: number, high: number): BufferGeometry {
  const rows: Spot[][] = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const w = (wide / 2) * Math.sqrt(Math.max(0.0004, 1 - Math.max(0, (s - 0.45) / 0.55) ** 2.4));
    const z = (s - 0.5) * long;
    const up = high * (0.86 + 0.3 * s * s);
    rows.push([
      [-w, up, z],
      [-w * 0.78, -0.4, z * 0.94],
      [w * 0.78, -0.4, z * 0.94],
      [w, up, z],
    ]);
  }
  const places: number[] = [];
  const quad = (a?: Spot, b?: Spot, c?: Spot, d?: Spot) => {
    if (a && b && c && d) places.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  for (let i = 0; i < steps; i++)
    for (let k = 0; k < 3; k++)
      quad(rows[i]?.[k], rows[i]?.[k + 1], rows[i + 1]?.[k + 1], rows[i + 1]?.[k]);
  const [back] = rows;
  quad(back?.[0], back?.[3], back?.[2], back?.[1]);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  shape.computeVertexNormals();
  return shape;
}

const curve = new CatmullRomCurve3(
  OWN_ROAD.map(([x, z]) => new Vector3(x, 0, z)),
  false,
  'centripetal',
);
/** The road is seen from this share of the way on. Before that the land has a road already. */
const ROAD_FROM = 0.055;
const ROAD_WIDE = 5;

/** A point of the way from the hall to the pad, by its share, and the direction there. */
export function roadAt(share: number, place: Vector3, way: Vector3): void {
  curve.getPointAt(Math.min(1, Math.max(0, share)), place);
  curve.getTangentAt(Math.min(1, Math.max(0, share)), way);
}

/** The road lies on the ground, whose height is asked for every few metres. */
export function roadKit(height: (x: number, z: number) => number): Kit {
  const kit = new Kit();
  kit.add(() => strip(height, ROAD_WIDE + 1.6, 0.05, ROAD_FROM, 0.972), 'gravel', { open: 1.25 });
  kit.add(() => strip(height, ROAD_WIDE, 0.1, ROAD_FROM, 0.975), 'asphalt', { open: 1.3 });
  return kit;
}

function strip(
  height: (x: number, z: number) => number,
  wide: number,
  over: number,
  from: number,
  to: number,
): BufferGeometry {
  const steps = 110;
  const across = 4;
  const [place, way] = [new Vector3(), new Vector3()];
  const rows: Spot[][] = [];
  for (let i = 0; i <= steps; i++) {
    roadAt(from + ((to - from) * i) / steps, place, way);
    rows.push(
      Array.from({ length: across + 1 }, (_, k): Spot => {
        const off = (k / across - 0.5) * wide;
        const [x, z] = [place.x - way.z * off, place.z + way.x * off];
        return [x, height(x, z) + over, z];
      }),
    );
  }
  const places: number[] = [];
  for (let i = 0; i < steps; i++)
    for (let k = 0; k < across; k++) {
      const [a, b, c, d] = [rows[i]?.[k], rows[i]?.[k + 1], rows[i + 1]?.[k + 1], rows[i + 1]?.[k]];
      if (a && b && c && d) places.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  shape.computeVertexNormals();
  return shape;
}

/** The whole way, m. */
export const ROAD_LONG = curve.getLength();
const NEAR = Array.from({ length: 90 }, (_, i) => curve.getPointAt(i / 89));
/** Whether plants have to go, because the pad or its road is there. */
export function needsRoom(x: number, z: number, wide: number): boolean {
  const [px, pz] = OWN_PAD.at;
  if (Math.abs(x - px) < WIDE / 2 + 3 + wide && Math.abs(z - pz) < DEEP / 2 + 3 + wide) return true;
  // The stand for the engines, with its bunker and the pipe to the pad.
  const [sx, sz] = [x - px - BENCH.x, z - pz - BENCH.z];
  if (sx > -40 - wide && sx < 11.3 + wide && sz > -10.5 - wide && sz < 18.5 + wide) return true;
  if (sx > 0 && sx < 24 && Math.abs(sz + 12.6) < 1 + wide) return true;
  const far = ROAD_WIDE / 2 + 0.5 + wide;
  return NEAR.some((one) => (one.x - x) ** 2 + (one.z - z) ** 2 < far * far);
}

/** Half of the longest rocket that rolls to the largest pad, m, and how far its wheels are from its middle. */
const [LONGEST, WHEELS] = [29, 19];
/** What such a rocket passes over in the bends, as pairs of its two ends. */
const SWEPT = Array.from({ length: 70 }, (_, i) => {
  const share = 0.05 + (i / 69) * 0.85;
  const [rear, front] = [new Vector3(), new Vector3()];
  curve.getPointAt(Math.max(0, share - WHEELS / ROAD_LONG), rear);
  curve.getPointAt(Math.min(1, share + WHEELS / ROAD_LONG), front);
  const middle = rear.clone().add(front).multiplyScalar(0.5);
  const way = front.sub(rear).normalize();
  return [middle, way] as const;
});
/** The largest rockets do not follow the bends of the road, so the trees beside it have to go too. */
export function needsWideRoom(x: number, z: number, wide: number): boolean {
  if (needsRoom(x, z, wide)) return true;
  // From here everybody watches how it comes past.
  if (x > 44 - wide && x < 104 + wide && z > -79 - wide && z < -58) return true;
  const far = 3 + wide;
  return SWEPT.some(([middle, way]) => {
    const [dx, dz] = [x - middle.x, z - middle.z];
    if (Math.abs(dx * way.x + dz * way.z) > LONGEST + wide) return false;
    return Math.abs(dx * way.z - dz * way.x) < far;
  });
}
