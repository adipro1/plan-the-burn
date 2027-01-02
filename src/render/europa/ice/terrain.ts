import { BufferAttribute, BufferGeometry } from 'three';
import type { PlaceKind } from '../../../game/company/europa/tour.ts';
import { createRandom } from '../../../sim/rng.ts';

/**
 * What lies on a piece of ice that meets itself at its edges: old ridges under younger ones, plates
 * that have drifted apart, and a few craters. It is drawn once, oldest first, into a picture of
 * heights. Lengths in km, heights in m. x runs along the flight.
 */
export type Terrain = PlaceKind | 'detail' | 'grooves';
type Point = readonly [x: number, y: number];

/** The size of the large piece, and of the small one that fills in what it is too coarse for. */
export const TILE = { x: 256, y: 128 } as const;
export const DETAIL = { x: 24, y: 24 } as const;
export const sizeOf = (kind: Terrain) => (kind === 'detail' ? DETAIL : TILE);

/** 0 a worn hump, 1 a double ridge, 2 a band of new ice, 3 a crack, 4 a groove. */
type Style = 0 | 1 | 2 | 3 | 4;
interface Look {
  readonly style: Style;
  /** km from edge to edge, with its brown rim. */
  readonly wide: number;
  readonly high: number;
  /** 0 to 1: how brown, and how bright against the ice around it. */
  readonly dirt: number;
  readonly bright?: number;
}

class Shape {
  readonly at: number[] = [];
  /** v from -1 to 1 across it, u in km along it, its width, and a number of its own. */
  readonly line: number[] = [];
  readonly look: number[] = [];
  readonly index: number[] = [];
  point(at: Point, line: readonly number[], look: readonly number[]): number {
    this.at.push(...at);
    this.line.push(...line);
    this.look.push(...look);
    return this.at.length / 2 - 1;
  }
  get geometry(): BufferGeometry {
    const shape = new BufferGeometry();
    const put = (name: string, from: readonly number[], size: number) =>
      shape.setAttribute(name, new BufferAttribute(new Float32Array(from), size));
    put('at', this.at, 2);
    put('line', this.line, 4);
    put('look', this.look, 4);
    shape.setIndex(this.index);
    return shape;
  }
}

/** Calls `draw` for every shift in which something of this size still reaches into the piece. */
function wrapped(points: readonly Point[], wide: number, size: Size, draw: Draw): void {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of points) {
    x0 = Math.min(x0, x - wide);
    x1 = Math.max(x1, x + wide);
    y0 = Math.min(y0, y - wide);
    y1 = Math.max(y1, y + wide);
  }
  for (let i = Math.ceil(-x1 / size.x); i <= Math.floor((size.x - x0) / size.x); i++)
    for (let j = Math.ceil(-y1 / size.y); j <= Math.floor((size.y - y0) / size.y); j++)
      draw(i * size.x, j * size.y);
}
type Draw = (dx: number, dy: number) => void;
interface Size {
  readonly x: number;
  readonly y: number;
}

function ribbon(
  shape: Shape,
  points: readonly Point[],
  look: Look,
  seed: number,
  size: Size,
): void {
  const { style, wide, high, dirt, bright = 0 } = look;
  wrapped(points, wide, size, (dx, dy) => {
    let u = 0;
    points.forEach(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)] ?? [x, y];
      const [bx, by] = points[Math.min(points.length - 1, i + 1)] ?? [x, y];
      const long = Math.hypot(bx - ax, by - ay) || 1;
      const [nx, ny] = [(-(by - ay) / long) * wide * 0.5, ((bx - ax) / long) * wide * 0.5];
      if (i > 0) u += Math.hypot(x - ax, y - ay);
      // Its ends run out.
      const end = Math.min(1, Math.min(i, points.length - 1 - i) / 5);
      for (const side of [-1, 1])
        shape.point(
          [x + dx + nx * side * (0.25 + 0.75 * end), y + dy + ny * side * (0.25 + 0.75 * end)],
          [side, u, wide, seed],
          [style, high * end, dirt, bright],
        );
      if (i === 0) return;
      const k = shape.at.length / 2 - 4;
      shape.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    });
  });
}

/** A line that wanders a little. */
function wander(
  dice: () => number,
  from: Point,
  turn: number,
  long: number,
  bend: number,
): Point[] {
  const step = Math.max(0.15, long / 90);
  const points: Point[] = [from];
  let [x, y] = from;
  const [a, b, c] = [dice() * 6.3, dice() * 6.3, dice() - 0.5];
  for (let s = 0; s < long; s += step) {
    const t = s / long;
    const way =
      turn + bend * (Math.sin(t * 5 + a) + 0.5 * Math.sin(t * 13 + b) + 2 * c * (t - 0.5));
    x += Math.cos(way) * step;
    y += Math.sin(way) * step;
    points.push([x, y]);
  }
  return points;
}
/** The chain of bows that the tides of Jupiter draw into the ice. */
function bows(dice: () => number, from: Point, turn: number, count: number): Point[] {
  const points: Point[] = [];
  const side = dice() < 0.5 ? 1 : -1;
  let [x, y] = from;
  for (let i = 0; i < count; i++) {
    const long = 22 + 16 * dice();
    for (let k = 0; k < 16; k++) {
      const s = k / 16;
      const up = side * long * 0.3 * Math.sin(Math.PI * s);
      points.push([
        x + Math.cos(turn) * long * s - Math.sin(turn) * up,
        y + Math.sin(turn) * long * s + Math.cos(turn) * up,
      ]);
    }
    x += Math.cos(turn) * long;
    y += Math.sin(turn) * long;
  }
  return points;
}

/** All lines of a piece, oldest first. */
export function linesOf(kind: Terrain): BufferGeometry {
  const dice = createRandom({ crack: 5, broken: 21, plain: 34, detail: 71, grooves: 9 }[kind]);
  const size = sizeOf(kind);
  const shape = new Shape();
  const some = (low: number, high: number) => low + (high - low) * dice();
  const where = (): Point => [dice() * size.x, dice() * size.y];
  const add = (points: readonly Point[], look: Look) =>
    ribbon(shape, points, look, dice() * 100, size);
  const any = (long: number, bend: number) => wander(dice, where(), dice() * 6.283, long, bend);

  if (kind === 'detail') {
    for (let i = 0; i < 210; i++) {
      const wide = some(0.18, 0.85);
      add(any(some(4, 20), 0.07), {
        style: dice() < 0.45 ? 1 : 0,
        wide,
        high: wide * some(12, 40),
        dirt: some(0, 0.5),
        bright: some(-0.35, 0.35),
      });
    }
    for (let i = 0; i < 46; i++)
      add(any(some(3, 18), 0.09), {
        style: 3,
        wide: some(0.08, 0.24),
        high: some(5, 18),
        dirt: 0.3,
      });
    return shape.geometry;
  }
  if (kind === 'grooves') {
    // Old dark ground, cut by lanes in which all grooves lie side by side.
    for (let i = 0; i < 150; i++)
      add(any(some(20, 70), 0.3), {
        style: 3,
        wide: some(0.6, 1.6),
        high: some(40, 110),
        dirt: 0.8,
      });
    for (let i = 0; i < 13; i++) {
      const turn = some(-0.6, 0.6) + (dice() < 0.3 ? 1.5 : 0);
      add(wander(dice, where(), turn, some(150, 250), 0.07), {
        style: 4,
        wide: some(10, 30),
        high: some(45, 95),
        dirt: some(0.15, 0.4),
        bright: some(-0.1, 0.35),
      });
    }
    return shape.geometry;
  }

  const calm = kind === 'plain';
  for (let i = 0; i < (calm ? 130 : 640); i++) {
    const wide = calm ? some(1, 3.4) : some(0.55, 2.3);
    add(any(some(18, 110), 0.13), {
      style: dice() < 0.4 ? 1 : 0,
      wide,
      high: wide * (calm ? some(6, 15) : some(14, 42)),
      dirt: calm ? some(0, 0.1) : some(0, 0.3),
      bright: some(-0.18, 0.22),
    });
  }
  for (let i = 0; i < (calm ? 1 : 5); i++)
    add(any(some(110, 230), 0.12), {
      style: 2,
      wide: some(5, 11),
      high: calm ? 22 : some(40, 75),
      dirt: calm ? 0.05 : some(0.2, 0.5),
      bright: calm ? 0.1 : some(-0.3, 0),
    });
  for (let i = 0; i < (calm ? 7 : 46); i++) {
    const wide = calm ? some(1.3, 2.6) : some(2, 5);
    add(any(some(70, 240), 0.1), {
      style: 1,
      wide,
      high: calm ? some(28, 55) : some(45, 140),
      dirt: calm ? some(0.15, 0.4) : some(0.35, 0.95),
    });
  }
  for (let i = 0; i < (calm ? 2 : 4); i++)
    add(bows(dice, where(), dice() * 6.283, 6), {
      style: 1,
      wide: calm ? 1.7 : some(2, 3.2),
      high: calm ? 42 : 120,
      dirt: calm ? 0.35 : 0.7,
    });
  for (let i = 0; i < (calm ? 26 : 40); i++)
    add(any(some(15, 120), 0.14), {
      style: 3,
      wide: some(0.35, 0.8),
      high: some(25, 70),
      dirt: calm ? 0.2 : 0.5,
    });
  if (kind === 'crack') {
    // The long one: a smooth lane in the middle, and ridges side by side all the way to the horizon.
    const along = (off: number, sway: number): Point[] =>
      Array.from({ length: 142 }, (_, i): Point => {
        const x = -10 + (i * (size.x + 20)) / 141;
        const t = (x / size.x) * 2 * Math.PI;
        const middle = size.y / 2 + 4.6 * Math.sin(t + 0.4) + 1.3 * Math.sin(3 * t + 2);
        return [
          x,
          middle + off * (1 + 0.16 * Math.sin(2 * t + off)) + sway * Math.sin(4 * t + off),
        ];
      });
    add(along(0, 0), { style: 2, wide: 19, high: 70, dirt: 0.62, bright: -0.15 });
    for (const [off, wide, high, dirt] of [
      [-10.6, 4.4, 150, 0.9],
      [9.9, 4.8, 165, 0.95],
      [-5.6, 3, 95, 0.6],
      [4.7, 3.2, 110, 0.7],
      [-0.3, 5.6, 225, 1],
      [14.6, 2.2, 90, 0.5],
      [-14.9, 2, 80, 0.5],
    ] as const)
      add(along(off, 0.25), { style: 1, wide, high, dirt });
  }
  return shape.geometry;
}

/** The edge of the drifted ice, as the shader sees it too. Below 1 is inside. */
const LAKE = 'pow(abs((p.x-128.0)/116.0),4.0)+pow(abs((p.y-64.0)/53.0),4.0)';
export const LAKE_GLSL = LAKE;
const inLake = ([x, y]: Point) => ((x - 128) / 116) ** 4 + ((y - 64) / 53) ** 4;

/** The part of a field around one point that is nearer to it than to all others. */
function cellOf(middle: Point, others: readonly Point[], reach: number): Point[] {
  let cell: Point[] = [
    [-reach, -reach],
    [reach, -reach],
    [reach, reach],
    [-reach, reach],
  ];
  for (const other of others) {
    const [dx, dy] = [other[0] - middle[0], other[1] - middle[1]];
    const far = dx * dx + dy * dy;
    if (far === 0 || far > 4 * reach * reach) continue;
    const side = ([x, y]: Point) => x * dx + y * dy - far / 2;
    const next: Point[] = [];
    cell.forEach((a, i) => {
      const b = cell[(i + 1) % cell.length] ?? a;
      const [sa, sb] = [side(a), side(b)];
      if (sa <= 0) next.push(a);
      if (sa < 0 !== sb < 0) {
        const t = sa / (sa - sb);
        next.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    });
    cell = next;
  }
  return cell;
}

/**
 * The plates of broken ice. Each is a piece of the old ground that has turned and drifted, so the
 * ridges on it no longer meet. `line`: how far from its edge (0 there), a number of its own, and
 * where the old ground is looked up; `look`: height, how it leans, and its turn.
 */
export function platesOf(): BufferGeometry {
  const dice = createRandom(77);
  const shape = new Shape();
  const middles: Point[] = [];
  const grid = 10.6;
  for (let x = 6; x < TILE.x - 4; x += grid)
    for (let y = 4; y < TILE.y - 2; y += grid)
      middles.push([x + (dice() - 0.5) * 8.4, y + (dice() - 0.5) * 8.4]);
  const plate = (
    middle: Point,
    cell: readonly Point[],
    drift: Point,
    turn: number,
    high: number,
  ) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const seed = dice() * 100;
    const lean: Point = [(dice() - 0.5) * 9, (dice() - 0.5) * 9];
    const put = ([x, y]: Point, edge: number) => {
      const at: Point = [
        middle[0] + drift[0] + x * cos - y * sin,
        middle[1] + drift[1] + x * sin + y * cos,
      ];
      return shape.point(
        at,
        [edge, seed, middle[0] + x, middle[1] + y],
        [high + x * lean[0] + y * lean[1], turn, 0, 0],
      );
    };
    const reach = Math.min(
      ...cell.map(([x, y], i) => {
        const [u, v] = cell[(i + 1) % cell.length] ?? [0, 0];
        return Math.abs(x * v - y * u) / (Math.hypot(u - x, v - y) || 1);
      }),
    );
    const center = put([0, 0], reach);
    const ring = cell.map((one) => put(one, 0));
    ring.forEach((one, i) => shape.index.push(center, one, ring[(i + 1) % ring.length] ?? one));
  };
  for (const middle of middles) {
    const inside = inLake(middle);
    if (inside > 0.9) continue;
    const cell = cellOf(middle, middles, 16);
    if (dice() < 0.66) {
      const small = 0.62 + 0.27 * dice();
      plate(
        middle,
        cell.map(([x, y]): Point => [x * small, y * small]),
        [(dice() - 0.5) * 3.4, (dice() - 0.5) * 3.4],
        (dice() - 0.5) * 0.75,
        85 + 90 * dice(),
      );
    } else
      // Some have fallen to pieces.
      for (let i = 0; i < 9; i++) {
        const spot: Point = [middle[0] + (dice() - 0.5) * 11, middle[1] + (dice() - 0.5) * 11];
        const r = 0.5 + 1.5 * dice() ** 2;
        const many = 4 + Math.floor(dice() * 3);
        const piece = Array.from({ length: many }, (_, k): Point => {
          const a = ((k + 0.5 * dice()) / many) * 6.283;
          return [Math.cos(a) * r, Math.sin(a) * r * 0.8];
        });
        plate(spot, piece, [0, 0], dice() * 3, 50 + 100 * dice());
      }
  }
  return shape.geometry;
}

/** Craters as squares: `line` holds the place in the square and the radius, `look` its height. */
export function cratersOf(kind: Terrain): BufferGeometry {
  const dice = createRandom(kind === 'grooves' ? 15 : 41);
  const size = sizeOf(kind);
  const shape = new Shape();
  const count = { crack: 5, broken: 4, plain: 16, detail: 26, grooves: 130 }[kind];
  for (let i = 0; i < count; i++) {
    const middle: Point = [dice() * size.x, dice() * size.y];
    const r =
      kind === 'detail'
        ? 0.07 + 0.2 * dice() ** 3
        : 0.5 + (kind === 'grooves' ? 7 : 2.4) * dice() ** 4;
    const seed = dice() * 100;
    wrapped([middle], r * 4, size, (dx, dy) => {
      const k = shape.at.length / 2;
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const)
        shape.point(
          [middle[0] + dx + x * r * 4, middle[1] + dy + y * r * 4],
          [x * 4, y * 4, r, seed],
          [r * (kind === 'detail' ? 130 : 105), 0, 0, 0],
        );
      shape.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    });
  }
  return shape.geometry;
}
