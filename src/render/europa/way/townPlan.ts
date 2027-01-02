import { createRandom } from '../../../sim/rng.ts';

/** The plan of a small town on a coast, in m. +z is out to sea, and hills lie behind it. */

/** The middle of the cape with the base of the player. */
export const CAPE = 430;
/** How high its ground lies over the sea. */
export const FLOOR = 4;
/** Where the sea begins: a bay with the harbour, and the cape. */
export const coast = (x: number): number =>
  150 +
  46 * Math.sin(x / 210 + 0.6) +
  15 * Math.sin(x / 71) -
  42 * Math.exp(-(((x + 60) / 130) ** 2)) +
  120 * Math.exp(-(((x - CAPE) / 170) ** 2));
/** The same in a shader. */
export const COAST = /* glsl */ `
  float coast(float x) {
    float bay = (x + 60.0) / 130.0, cape = (x - ${CAPE.toFixed(1)}) / 170.0;
    return 150.0 + 46.0 * sin(x / 210.0 + 0.6) + 15.0 * sin(x / 71.0) - 42.0 * exp(-bay * bay) + 120.0 * exp(-cape * cape);
  }`;
/** z of a place `v` m inland. Further up, the land forgets the shape of the coast. */
export const inland = (x: number, v: number): number =>
  150 + (coast(x) - 150) * Math.exp(-Math.max(0, v) / 260) - v;

const soft = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
/** How high the land is. The town climbs a slope, and behind it stand hills. */
export function rise(x: number, z: number): number {
  const d = coast(x) - z;
  if (d < 0) return Math.max(-12, d * 0.9);
  const quay = 2.6 * soft(0, 5, d);
  const slope =
    soft(25, 540, d) * (58 + 30 * Math.sin(x / 190 + 1.2)) +
    9 * soft(60, 200, d) * Math.sin(x / 83) * Math.sin(d / 67);
  const hills =
    soft(450, 1500, d) * (120 + 62 * Math.sin(x / 410 + 0.4) + 34 * Math.sin(x / 173 + d / 600)) +
    soft(1500, 3600, d) * (170 + 110 * Math.sin(x / 780 + 2) + 46 * Math.sin(x / 290));
  const flat =
    Math.exp(-(Math.max(0, Math.abs(x - CAPE) - 130) ** 2) / 3200) * (1 - soft(290, 430, d));
  const base = FLOOR * soft(0, 9, d);
  return (quay + slope + hills) * (1 - flat) + base * flat;
}

export interface Block {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  /** Long, high and wide, m. */
  readonly size: readonly [number, number, number];
  /** When its light is switched. */
  readonly at: number;
  /** 0 a house, 1 something white without windows, 2 a boat. */
  readonly kind: 0 | 1 | 2;
}
export interface Lamp {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** When it is switched: 0 first, 1 the last one in the town, more for the base. */
  readonly at: number;
  /** Radius of the light on the ground, m. */
  readonly wide: number;
  readonly power: number;
  /** 0 warm, 1 white, 2 a red one that blinks, 3 the window of Mina. */
  readonly color: 0 | 1 | 2 | 3;
  /** It throws a path of light over the water. */
  readonly wet?: boolean;
}
/** A street as places in m. */
export interface Street {
  readonly way: readonly (readonly [x: number, z: number])[];
  readonly wide: number;
  /** m of gardens on both sides. */
  readonly green: number;
}
export interface TownPlan {
  readonly gables: readonly Block[];
  readonly boxes: readonly Block[];
  readonly rounds: readonly Block[];
  readonly cones: readonly Block[];
  readonly trees: readonly (readonly [x: number, z: number, high: number])[];
  readonly lamps: readonly Lamp[];
  readonly streets: readonly Street[];
}

/** When the base is switched, and the first hall of the player, last of all. */
export const BASE_AT = 1.14;
export const HALL_AT = 1.5;
/** Mina lives up the hill. Her window is the first one. */
const MINA = { x: -142, v: 196 } as const;

/** Streets along the slope: m inland, from where to where, and how much they wind. */
const ALONG = [
  [24, -520, 322, 0, 1],
  [70, -396, 226, 5, 90],
  [113, -474, 262, 9, 77],
  [162, -330, 196, 13, 104],
  [214, -424, 236, 15, 88],
  [278, -300, 128, 21, 97],
  [345, -226, 204, 24, 83],
  [425, -148, 88, 26, 71],
] as const;
/** Lanes up the slope: where at the harbour, how much they lean, and from which to which street. */
const UP = [
  [-455, 0.3, 24, 214],
  [-352, 0.34, 24, 300],
  [-262, 0.2, 24, 345],
  [-186, 0.16, 70, 425],
  [-104, -0.05, 24, 278],
  [-22, -0.12, 24, 425],
  [66, 0.08, 24, 345],
  [132, -0.2, 70, 300],
  [214, -0.16, 24, 214],
] as const;
const PARK = { x: -236, v: 138, r: 34 } as const;

/** x of a lane `v` m inland. */
const upAt = ([x, leans]: readonly [number, number, number, number], v: number) =>
  x + leans * (v - 24) + (v / 24) * Math.sin(v / 58 + x);
const ground = (x: number, z: number, more = 0) => rise(x, z) + more;
/** 1 in the old middle of the town, and less further out. */
const centre = (x: number, v: number) => Math.exp(-(((x + 90) / 190) ** 2) - ((v - 60) / 120) ** 2);

export function planTown(): TownPlan {
  const dice = createRandom(2031);
  const gables: Block[] = [];
  const boxes: Block[] = [];
  const rounds: Block[] = [];
  const cones: Block[] = [];
  const trees: [number, number, number][] = [];
  const lamps: Lamp[] = [];
  const streets: Street[] = [];
  const along = (i: number, x: number): number => {
    const [v, , , winds, long] = ALONG[i] ?? ALONG[0];
    return v + winds * Math.sin(x / long + i * 1.9);
  };
  // The wave of light starts at Mina's and runs along every street, a little late in some.
  const late = ALONG.map(() => dice());
  const when = (x: number, v: number, street = 3): number =>
    Math.min(
      0.96,
      0.05 +
        0.44 * (Math.abs(x - MINA.x) / 400) +
        0.3 * (Math.abs(v - MINA.v) / 230) +
        0.2 * (late[street] ?? 0),
    );
  const lamp = (
    x: number,
    z: number,
    high: number,
    at: number,
    wide: number,
    power: number,
    color: Lamp['color'] = 0,
    wet = false,
  ) => lamps.push({ x, y: ground(x, z, high), z, at, wide, power, color, wet });

  ALONG.forEach(([, from, to], i) => {
    const way: [number, number][] = [];
    for (let x = from; x <= to; x += 9) way.push([x, inland(x, along(i, x))]);
    streets.push({ way, wide: i ? 5.4 : 8, green: i < 4 ? 27 : 24 });
    for (let x = from + 8 * dice(); x < to; x += (i ? 27 : 23) + 9 * dice()) {
      const v = along(i, x) + 4;
      lamp(
        x,
        inland(x, v),
        6.5,
        when(x, v, i),
        21 + 7 * dice(),
        0.45 + 0.65 * dice(),
        0,
        i === 0 && x < 300,
      );
    }
  });
  for (const lane of UP) {
    const [, , from, to] = lane;
    const way: [number, number][] = [];
    for (let v = from; v <= to; v += 9) way.push([upAt(lane, v), inland(upAt(lane, v), v)]);
    streets.push({ way, wide: 4, green: 15 });
    for (let v = from + 24; v < to; v += 34 + 14 * dice()) {
      const x = upAt(lane, v) + 3.5;
      lamp(x, inland(x, v), 6, when(x, v, 3), 15, 0.5);
    }
  }
  // The coast road to the gate of the base, and one that climbs away over the hills.
  const gate: [number, number][] = [];
  for (let x = 318; x <= 372; x += 9) gate.push([x, inland(x, 24 + (x - 318) * 0.55)]);
  streets.push({ way: gate, wide: 7, green: 0 });
  const away: [number, number][] = [];
  for (let v = 420; v < 1180; v += 12)
    away.push([-40 + 74 * Math.sin(v / 62) + 0.3 * (v - 420), 150 - v]);
  streets.push({ way: away, wide: 5, green: 0 });
  away.forEach(([x, z], i) => {
    if (i % 5 === 2) lamp(x + 4, z, 6, 0.9 + 0.001 * i, 15, 0.5);
  });

  /** Puts up a house if nothing else stands there. */
  const house = (x: number, v: number, turn: number, size: Block['size'], street: number) => {
    const z = inland(x, v);
    if (Math.hypot(x - PARK.x, v - PARK.v) < PARK.r + 8 || v < 15) return;
    const need = size[0] / 2;
    for (const [i, [, from, to]] of ALONG.entries())
      if (x > from - 8 && x < to + 8 && Math.abs(along(i, x) - v) < 9.5) return;
    for (const lane of UP)
      if (v > lane[2] - 8 && v < lane[3] + 8 && Math.abs(upAt(lane, v) - x) < 3 + need) return;
    if (gables.some((one) => Math.hypot(one.x - x, one.z - z) < (one.size[0] + size[0]) / 2 + 0.6))
      return;
    gables.push({
      x,
      y: ground(x, z, -1.2),
      z,
      turn,
      size,
      at: when(x, v, street) + 0.05 * dice(),
      kind: 0,
    });
  };
  ALONG.forEach(([, from, to], i) => {
    for (const side of [-1, 1])
      for (let x = from; x < to;) {
        const old = centre(x, along(i, x));
        const long = 8.5 + 5 * dice() + 6 * old * dice();
        x += long + 0.8 + (1 - old) * 11 * dice();
        // Here and there a gap: a garden, a yard, a field that was never built on.
        const empty = 0.1 + 0.45 * (1 - old) * (0.5 + 0.5 * Math.sin(x / 47 + i * 2.1 + side));
        if (dice() < empty) continue;
        const middle = x - long / 2;
        const v = along(i, middle) + side * (13.5 + 4 * dice() * (1.3 - old));
        const turn = -Math.atan((inland(middle + 4, v) - inland(middle - 4, v)) / 8);
        house(
          middle,
          v,
          turn + (1 - old) * 0.3 * (dice() - 0.5),
          [long, 6.4 + 2.2 * dice() + old * 6 * dice(), 8.5 + 3 * dice()],
          i,
        );
      }
  });
  for (const lane of UP)
    for (const side of [-1, 1])
      for (let v = lane[2] + 20; v < lane[3]; v += 13 + 9 * dice()) {
        const size = [9 + 4 * dice(), 6.6 + 2.5 * dice(), 8.5] as const;
        house(upAt(lane, v) + side * (11 + 2 * dice()), v, Math.PI / 2 + 0.2 * dice(), size, 3);
      }
  // The window of Mina looks out to sea, under the roof.
  const hers = { x: MINA.x, z: inland(MINA.x, MINA.v) };
  for (const one of gables.filter(({ x, z }) => Math.hypot(x - hers.x, z - hers.z) < 13))
    gables.splice(gables.indexOf(one), 1);
  const y = ground(hers.x, hers.z, -1.2);
  gables.push({ ...hers, y, turn: 0.1, size: [12, 10, 10], at: 0.04, kind: 0 });
  lamps.push({ ...hers, y: y + 6.6, z: hers.z + 5.4, at: 0, wide: 0, power: 1, color: 3 });

  // Villages and farms in the hills, each with a lamp or two in the yard.
  for (const [x0, v0, count] of [
    [-720, 420, 8],
    [-560, 860, 6],
    [-330, 690, 4],
    [60, 800, 7],
    [330, 620, 5],
    [700, 700, 8],
    [980, 420, 5],
    [-960, 760, 5],
    [560, 1060, 5],
    [-120, 1180, 4],
  ] as const)
    for (let i = 0; i < count; i++) {
      const x = x0 + 120 * (dice() - 0.5);
      const z = 150 - v0 + 80 * (dice() - 0.5);
      const at = 0.84 + 0.16 * dice();
      gables.push({
        x,
        y: ground(x, z, -1.2),
        z,
        turn: 3 * dice(),
        size: [14, 8, 10],
        at,
        kind: 0,
      });
      if (dice() < 0.75) lamp(x + 8, z + 9, 6, at, 19, 0.75);
    }

  // The church with its tower.
  const church = { x: -66, z: inland(-66, 92) };
  const tower = { ...church, y: ground(church.x, church.z, -1), turn: 0.08, at: 0.3 };
  for (const one of gables.filter(({ x, z }) => Math.hypot(x - church.x + 5, z - church.z) < 25))
    gables.splice(gables.indexOf(one), 1);
  gables.push({ ...tower, size: [27, 14, 12], kind: 0 });
  boxes.push({ ...tower, x: church.x - 16, size: [7, 27, 7], kind: 1 });
  cones.push({ ...tower, x: church.x - 16, y: tower.y + 27, size: [9, 14, 9], kind: 1 });
  lamp(church.x - 16, church.z + 10, 8, 0.3, 22, 1.5);

  planHarbour(dice, { boxes, rounds, cones, lamps, gables }, when);

  for (let i = 0; i < 2600; i++) {
    const x = -1000 + 2000 * dice();
    const v = 14 + 900 * dice() ** 0.8;
    const z = inland(x, v);
    if (Math.abs(x - CAPE) < 185 && v < 420) {
      if (v < 330 || dice() < 0.5) continue;
    }
    const park = Math.hypot(x - PARK.x, v - PARK.v) < PARK.r;
    const wood = Math.sin(x / 92 + 1.4) * Math.sin(v / 74 + x / 260) > 0.2;
    const town = x > -520 && x < 300 && v < 450;
    if (!park && !(town ? dice() < 0.4 : wood)) continue;
    if (streets.some(({ way, wide }) => way.some(([a, b]) => Math.hypot(a - x, b - z) < wide + 3)))
      continue;
    if (town && gables.some((one) => Math.hypot(one.x - x, one.z - z) < 8)) continue;
    trees.push([x, z, 6 + 6 * dice()]);
  }
  return { gables, boxes, rounds, cones, trees, lamps, streets };
}

/** Two moles hold the sea off, and boats lie between them. */
function planHarbour(
  dice: () => number,
  {
    boxes,
    rounds,
    cones,
    lamps,
    gables,
  }: Record<'boxes' | 'rounds' | 'cones' | 'gables', Block[]> & {
    lamps: Lamp[];
  },
  when: (x: number, v: number, street?: number) => number,
): void {
  const mole = (points: readonly (readonly [number, number])[], wide: number, apart: number) => {
    let next = apart * 0.6;
    for (const [i, [x, z]] of points.entries()) {
      const end = points[i + 1];
      if (!end) break;
      const [dx, dz] = [end[0] - x, end[1] - z];
      const long = Math.hypot(dx, dz);
      boxes.push({
        x: x + dx / 2,
        y: -2,
        z: z + dz / 2,
        turn: Math.atan2(dx, dz),
        size: [wide, 4.2, long + wide * 0.5],
        at: 0.4,
        kind: 1,
      });
      for (; next < long; next += apart) {
        const at = next / long;
        const [a, b] = [x + dx * at, z + dz * at];
        lamps.push({
          x: a,
          y: 7,
          z: b,
          at: when(a, -60, 0),
          wide: 13,
          power: 0.7,
          color: 0,
          wet: true,
        });
      }
      next -= long;
    }
  };
  const west = coast(-176);
  const east = coast(74);
  mole(
    [
      [-176, west - 6],
      [-168, west + 46],
      [-138, west + 82],
      [-92, west + 102],
    ],
    7,
    30,
  );
  mole(
    [
      [74, east - 6],
      [62, east + 34],
      [22, east + 62],
      [-28, east + 74],
    ],
    7,
    30,
  );
  // Small piers inside.
  for (const x of [-128, -84, -38, 6])
    mole(
      [
        [x, coast(x) - 4],
        [x + 2, coast(x) + 30],
      ],
      3,
      25,
    );
  const light = { x: -28, z: east + 74 };
  rounds.push({ ...light, y: 0, turn: 0, size: [5.4, 20, 5.4], at: 0.7, kind: 1 });
  cones.push({ ...light, y: 20, turn: 0, size: [6.4, 3.4, 6.4], at: 0.7, kind: 1 });
  lamps.push({ ...light, y: 19, at: 0.7, wide: 26, power: 1.2, color: 0, wet: true });
  const boat = (x: number, z: number, long: number, lit: boolean, at: number) => {
    gables.push({
      x,
      y: -0.4,
      z,
      turn: 1.2 + 0.7 * dice(),
      size: [long, 0.32 * long, 0.34 * long],
      at,
      kind: 2,
    });
    if (lit)
      lamps.push({
        x,
        y: 0.55 * long,
        z,
        at,
        wide: 8,
        power: 0.55,
        color: dice() < 0.6 ? 0 : 1,
        wet: true,
      });
  };
  for (const pier of [-128, -84, -38, 6])
    for (let i = 0; i < 6; i++) {
      const x = pier + 2 + (i % 2 ? 7 : -7) + 1.5 * dice();
      boat(
        x,
        coast(pier) + 7 + Math.floor(i / 2) * 10,
        7 + 3 * dice(),
        i % 3 === 0,
        when(x, -30, 0),
      );
    }
  // A few are still out at sea.
  for (const [x, z] of [
    [-330, 268],
    [-236, 372],
    [150, 342],
    [-40, 430],
    [500, 384],
  ] as const)
    boat(x, z, 10, true, when(x, -200, 1));
}
