import { createRandom } from '../../../sim/rng.ts';

/** The plan of a small town on a coast, in m. +z is out to sea, and the land lies behind it. */

/** Where the sea begins. A bay with the harbour, and a cape with the launch pad. */
export const coast = (x: number): number =>
  150 +
  46 * Math.sin(x / 210 + 0.6) +
  15 * Math.sin(x / 71) +
  120 * Math.exp(-(((x - 560) / 190) ** 2));
/** The same in the shader that paints the ground. */
export const COAST = /* glsl */ `
  float coast(float x) {
    float cape = (x - 560.0) / 190.0;
    return 150.0 + 46.0 * sin(x / 210.0 + 0.6) + 15.0 * sin(x / 71.0) + 120.0 * exp(-cape * cape);
  }`;
/** Streets along the coast, in m from the sea, and those that lead inland, one every so many m. */
export const ALONG = [26, 92, 158, 228, 304, 388, 480] as const;
export const ACROSS = 104;
/** How wide the town is at a distance from the sea. */
export const ends = (v: number): readonly [number, number] => [
  -560 + v * 0.42 + 62 * Math.sin(v / 47),
  372 - v * 0.4 + 44 * Math.sin(v / 61 + 2),
];
export const ENDS = /* glsl */ `
  vec2 ends(float v) {
    return vec2(-560.0 + v * 0.42 + 62.0 * sin(v / 47.0), 372.0 - v * 0.4 + 44.0 * sin(v / 61.0 + 2.0));
  }`;

/** Quarters of the town. They switch their lights one after the other, from the harbour outwards. */
export const GROUPS = 9;
const groupAt = (x: number, v: number): number => {
  const far = Math.hypot((x + 90) / 1.35, v - 60) / 84;
  return Math.min(GROUPS - 2, Math.max(0, Math.floor(far + 0.4 * Math.sin(x / 90))));
};
/** The base is the last one. */
const BASE = GROUPS - 1;

export interface Block {
  readonly x: number;
  readonly z: number;
  readonly turn: number;
  /** Long, high and wide, m. */
  readonly size: readonly [number, number, number];
  readonly group: number;
  /** 0 a house, 1 a hall with large windows, 2 something white without windows. */
  readonly kind: 0 | 1 | 2;
  /** m over the ground at which it begins. */
  readonly up?: number;
}
export interface Lamp {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly group: number;
  /** Radius of the light on the ground, m. */
  readonly wide: number;
  readonly power: number;
  /** 0 warm, 1 white, 2 a red one that blinks. */
  readonly color: 0 | 1 | 2;
}
export interface TownPlan {
  readonly gables: readonly Block[];
  readonly boxes: readonly Block[];
  readonly rounds: readonly Block[];
  readonly trees: readonly (readonly [x: number, z: number, high: number])[];
  readonly lamps: readonly Lamp[];
}

/** `buildings`: what stands on the land of the player. The base gets as many halls. */
export function planTown(buildings: number): TownPlan {
  const dice = createRandom(2031);
  const gables: Block[] = [];
  const boxes: Block[] = [];
  const rounds: Block[] = [];
  const trees: [number, number, number][] = [];
  const lamps: Lamp[] = [];
  const lean = (x: number) => -Math.atan((coast(x + 4) - coast(x - 4)) / 8);

  for (const v of ALONG) {
    const [from, to] = ends(v);
    for (let x = from + 10; x < to; x += (v < 200 ? 25 : 34) + 5 * dice())
      lamps.push({
        x,
        y: 6.5,
        z: coast(x) - v - 4.5,
        group: groupAt(x, v),
        wide: 25,
        power: 0.65 + 0.45 * dice(),
        color: 0,
      });
    const houses = v < 200 ? 0.93 : 0.95 - (v - 200) / 620;
    for (const side of [-1, 1])
      for (let x = from; x < to;) {
        const centre = Math.hypot(x + 90, v - 90) < 190;
        const long = centre ? 13 + 10 * dice() : 9.5 + 6 * dice();
        const at = v + side * (15 + 2 * dice());
        const gap = Math.abs(((((x + long / 2) % ACROSS) + ACROSS * 1.5) % ACROSS) - ACROSS / 2);
        x += long + (centre ? 1.6 : 5 + 7 * dice());
        const middle = x - long / 2;
        // No house on a street, in the sea, or in the park in the middle.
        if (gap < 6 + long / 2 || at < 16 || dice() > houses) continue;
        if (Math.hypot(middle + 250, at - 190) < 46) continue;
        gables.push({
          x: middle,
          z: coast(middle) - at,
          turn: lean(middle),
          size: [long, centre ? 8 + 6 * dice() : 5.4 + 2.2 * dice(), 9 + 3.5 * dice()],
          group: groupAt(middle, at),
          kind: 0,
        });
      }
  }
  // The streets inland have their lamps further apart.
  for (let x = -6 * ACROSS; x < 400; x += ACROSS)
    for (let v = 58; v < 500; v += 34) {
      const [from, to] = ends(v);
      if (x < from || x > to) continue;
      lamps.push({
        x: x + 4.5,
        y: 6.5,
        z: coast(x) - v,
        group: groupAt(x, v),
        wide: 17,
        power: 0.6,
        color: 0,
      });
    }
  // Farms and villages behind the town, each with a lamp or two in the yard.
  for (let i = 0; i < 46; i++) {
    const x = -900 + 1700 * dice();
    const v = 560 + 480 * dice() ** 1.3;
    const z = coast(x) - v;
    const turn = 3 * dice();
    gables.push({ x, z, turn, size: [15, 7, 10], group: GROUPS - 2, kind: 0 });
    if (dice() < 0.6)
      gables.push({
        x: x + 17,
        z: z + 6,
        turn: turn + 1.5,
        size: [20, 8, 11],
        group: GROUPS - 2,
        kind: 0,
      });
    lamps.push({ x: x + 6, y: 6, z: z + 11, group: GROUPS - 2, wide: 20, power: 0.8, color: 0 });
  }
  // A church with its tower, and the lamps along the two piers of the harbour.
  const church = { x: -74, z: coast(-74) - 125, turn: lean(-74), group: 0 };
  gables.push({ ...church, size: [30, 15, 13], kind: 0 });
  boxes.push({ ...church, x: church.x - 18, size: [8, 31, 8], kind: 2 });
  lamps.push({
    x: church.x - 18,
    y: 10,
    z: church.z + 12,
    group: 0,
    wide: 26,
    power: 1.6,
    color: 0,
  });
  for (const [x, long] of [
    [-170, 92],
    [10, 74],
  ] as const) {
    boxes.push({ x, z: coast(x) + long / 2 - 8, turn: 0, size: [7, 2.4, long], group: 0, kind: 2 });
    for (let z = 8; z < long; z += 21)
      lamps.push({ x, y: 6, z: coast(x) + z - 8, group: 0, wide: 15, power: 0.85, color: 0 });
  }
  rounds.push({ x: 10, z: coast(10) + 70, turn: 0, size: [6, 21, 6], group: 0, kind: 2 });
  lamps.push({ x: 10, y: 22.5, z: coast(10) + 70, group: 0, wide: 30, power: 1.5, color: 1 });
  // Boats at anchor, each with its lamp.
  for (let i = 0; i < 9; i++) {
    const x = -150 + i * 17 + 7 * dice();
    const z = coast(x) + 16 + 40 * dice();
    gables.push({ x, z, turn: 1 + dice(), size: [8, 2.2, 2.8], group: 0, kind: 2 });
    lamps.push({ x, y: 4.5, z, group: 0, wide: 7, power: 0.5, color: 1 });
  }

  planBase(buildings, { boxes, rounds, lamps });

  for (let i = 0; i < 1500; i++) {
    const x = -1100 + 2200 * dice();
    const v = 12 + 850 * dice() ** 0.8;
    const [from, to] = ends(v);
    const town = x > from - 12 && x < to + 12 && v < 505;
    const park = Math.hypot(x + 250, v - 190) < 42;
    // In the town they stand in gardens, and outside in woods.
    const wood = Math.sin(x / 92 + 1.4) * Math.sin(v / 74 + x / 260) > 0.24;
    if (x > 420 && x < 730 && v < 330) continue;
    if (!park && !(town ? dice() < 0.34 : wood)) continue;
    const near = ALONG.some((street) => Math.abs(street - v) < 7);
    if (town && !park && (near || ALONG.some((street) => Math.abs(Math.abs(street - v) - 15) < 9)))
      continue;
    trees.push([x, coast(x) - v, 7 + 6 * dice()]);
  }
  return { gables, boxes, rounds, trees, lamps };
}

/** The player's own base on the cape: halls, tanks, and a rocket in its light. */
function planBase(
  buildings: number,
  { boxes, rounds, lamps }: { boxes: Block[]; rounds: Block[]; lamps: Lamp[] },
): void {
  const light = (x: number, z: number, wide: number, power: number, y = 11) =>
    lamps.push({ x, y, z, group: BASE, wide, power, color: 1 });
  for (let i = 0; i < Math.min(14, Math.max(2, buildings)); i++) {
    const x = 452 + (i % 5) * 52;
    const row = Math.floor(i / 5);
    const z = 118 - row * 62;
    const size = (
      [
        [34, 17, 24],
        [26, 10, 20],
        [38, 12, 18],
        [22, 21, 22],
        [30, 9, 26],
      ] as const
    )[(i * 3) % 5] ?? [30, 12, 20];
    boxes.push({ x, z, turn: 0, size, group: BASE, kind: 1 });
    light(x, z + size[2] / 2 + 9, 27, 0.9);
  }
  // The pad at the tip of the cape.
  const [x, z] = [575, 214];
  rounds.push({ x, z, turn: 0, size: [62, 1.6, 62], group: BASE, kind: 2 });
  rounds.push({ x, z, turn: 0, size: [6.4, 46, 6.4], group: BASE, kind: 2, up: 4 });
  rounds.push({ x, z, turn: 0, size: [4.4, 9, 4.4], group: BASE, kind: 2, up: 50 });
  boxes.push({ x: x - 9, z, turn: 0, size: [5, 62, 5], group: BASE, kind: 2 });
  boxes.push({ x: x - 5, z, turn: 0, size: [7, 1.6, 2], group: BASE, kind: 2, up: 40 });
  for (const [i, tank] of [500, 517, 534].entries()) {
    rounds.push({ x: tank, z: 176, turn: 0, size: [12, 11 + i, 12], group: BASE, kind: 2 });
  }
  light(517, 190, 24, 0.9);
  for (const a of [0.5, 2.1, 3.7, 5.3])
    light(x + 27 * Math.cos(a), z + 27 * Math.sin(a), 34, 1.5, 8);
  lamps.push({ x: x - 9, y: 64, z, group: -1, wide: 0, power: 1.6, color: 2 });
}
