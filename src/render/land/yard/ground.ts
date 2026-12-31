import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry } from 'three';
import { soften } from '../../mars/stones.ts';
import { SAND } from './place.ts';

/** The red sand: how high it lies, and the way that the twin drives over it. Middle of the yard: 0. */

type Flat = readonly [x: number, z: number];
/** Stones on the sand: place, size, and how it is turned. */
export const BOULDERS: readonly (readonly [x: number, z: number, r: number, turn: number])[] = [
  [-3.4, 2.2, 1.35, 0.4],
  [-10.6, 0.6, 0.8, 1.9],
  [8.6, -1.4, 1.05, 2.6],
  [-16.6, -7, 1.2, 0.9],
  [15.8, 9.6, 0.7, 4.1],
  [-7.6, 12, 0.5, 5.2],
  [17.4, -6.6, 0.9, 3.3],
  [1.4, -1.6, 0.45, 2.1],
];
/** A ramp of boards, up and down along x. */
export const RAMP = { x: 10.4, z: 5.2, long: 8.4, top: 1.6, high: 0.95, wide: 3.2 } as const;

const soft = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/** m over the edge of the yard. The back is a hill, so that the sand can be seen from the land. */
export function sandAt(x: number, z: number): number {
  const side = soft(SAND.wide / 2, SAND.wide / 2 - 6, Math.abs(x));
  const hill = soft(1, -10.5, z) * soft(-SAND.deep / 2, -SAND.deep / 2 + 3.4, z);
  const waves =
    0.16 * Math.sin(x * 0.55 + 1.3 * Math.sin(z * 0.31)) +
    0.09 * Math.sin(z * 0.9 + x * 0.21) +
    0.05 * Math.sin(x * 1.7 - z * 1.3);
  const crest = 3.7 + 0.8 * Math.sin(x * 0.21 + 0.6);
  return 0.34 + side * hill * crest + waves * (0.25 + 0.75 * side);
}

const rampAt = (x: number, z: number): number => {
  if (Math.abs(z - RAMP.z) > RAMP.wide / 2) return -1;
  const out = Math.abs(x - RAMP.x);
  const half = RAMP.long / 2;
  return out > half ? -1 : 0.4 + RAMP.high * Math.min(1, (half - out) / (half - RAMP.top / 2));
};
/** What a wheel stands on. */
export const floorAt = (x: number, z: number): number => Math.max(sandAt(x, z), rampAt(x, z));

/** The round of the twin, and where it stops to look at a stone. */
const ROUND: readonly Flat[] = [
  [-13.5, 5.4],
  [-6.4, 7.6],
  [0.6, 6],
  [5, 5.2],
  [10.4, 5.2],
  [15.2, 5.2],
  [17.4, 1.6],
  [13.4, -3.4],
  [6.4, -5.6],
  [-1.6, -4.6],
  [-8.8, -3.6],
  [-14.6, -1.4],
];
export const STOPS = [
  { at: 1, stone: 0 },
  { at: 8, stone: 2 },
  { at: 11, stone: 1 },
] as const;
/** m/s, and s in front of a stone. It is quicker than on Mars, or nobody would see it move. */
const PACE = 0.85;
const LOOKS = 7;
const STEPS = 480;

interface Mark {
  readonly x: number;
  readonly z: number;
  /** m from the start. */
  readonly far: number;
}
const between = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 *
  (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
const roundAt = (t: number): Flat => {
  const n = ROUND.length;
  const i = Math.floor(t);
  const four = [-1, 0, 1, 2].map((k) => ROUND[(i + k + n) % n] ?? [0, 0]);
  const along = (axis: 0 | 1) =>
    between(
      four[0]?.[axis] ?? 0,
      four[1]?.[axis] ?? 0,
      four[2]?.[axis] ?? 0,
      four[3]?.[axis] ?? 0,
      t - i,
    );
  return [along(0), along(1)];
};
const MARKS: readonly Mark[] = (() => {
  const list: Mark[] = [];
  let far = 0;
  for (let i = 0; i <= STEPS; i++) {
    const [x, z] = roundAt((i / STEPS) * ROUND.length);
    const last = list.at(-1);
    if (last) far += Math.hypot(x - last.x, z - last.z);
    list.push({ x, z, far });
  }
  return list;
})();
const LONG = MARKS.at(-1)?.far ?? 1;
const HALTS = STOPS.map(({ at, stone }) => ({
  far: MARKS[Math.round((at / ROUND.length) * STEPS)]?.far ?? 0,
  stone,
}));

export interface Moment {
  readonly x: number;
  readonly z: number;
  /** rad from +x towards -z, as `rotation.y` counts. */
  readonly heading: number;
  /** m that the wheels have rolled. */
  readonly rolled: number;
  /** The stone that it looks at, and how much of the look is over, 0 to 1. */
  readonly stone: number | null;
  readonly share: number;
}

/** Where the twin is after so many seconds. */
export function twinAt(seconds: number): Moment {
  const whole = LONG / PACE + HALTS.length * LOOKS;
  const rounds = Math.floor(seconds / whole);
  let left = seconds - rounds * whole;
  let far = 0;
  let stone: number | null = null;
  let share = 0;
  for (const halt of [...HALTS, { far: LONG, stone: null }]) {
    const drive = (halt.far - far) / PACE;
    if (left <= drive) {
      far += left * PACE;
      break;
    }
    far = halt.far;
    left -= drive;
    if (halt.stone === null) break;
    if (left <= LOOKS) {
      [stone, share] = [halt.stone, left / LOOKS];
      break;
    }
    left -= LOOKS;
  }
  const i = Math.max(
    1,
    MARKS.findIndex((mark) => mark.far >= far),
  );
  const [a, b] = [MARKS[i - 1] ?? { x: 0, z: 0, far: 0 }, MARKS[i] ?? { x: 0, z: 0, far: 1 }];
  const s = (far - a.far) / Math.max(1e-6, b.far - a.far);
  const [c, d] = [MARKS[(i + STEPS - 7) % STEPS] ?? a, MARKS[(i + 6) % STEPS] ?? b];
  return {
    x: a.x + (b.x - a.x) * s,
    z: a.z + (b.z - a.z) * s,
    heading: Math.atan2(-(d.z - c.z), d.x - c.x),
    rolled: rounds * LONG + far,
    stone,
    share,
  };
}

/** The same lists of numbers that a `Kit` writes, so that one material draws everything. */
function shapeOf(
  places: number[],
  index: number[],
  colorAt: (x: number, y: number, z: number) => Color,
): BufferGeometry {
  const shape = new BufferGeometry();
  const count = places.length / 3;
  const [colors, light, surface] = [
    new Float32Array(count * 3),
    new Float32Array(count * 3),
    new Float32Array(count * 2),
  ];
  for (let i = 0; i < count; i++) {
    const { r, g, b } = colorAt(places[i * 3] ?? 0, places[i * 3 + 1] ?? 0, places[i * 3 + 2] ?? 0);
    colors.set([Math.sqrt(r), Math.sqrt(g), Math.sqrt(b)], i * 3);
    light.set([1, 0, 0], i * 3);
    surface.set([0.97, 0], i * 2);
  }
  shape.setAttribute('position', new BufferAttribute(Float32Array.from(places), 3));
  shape.setAttribute('color', new BufferAttribute(colors, 3));
  shape.setAttribute('color_1', new BufferAttribute(light, 3));
  shape.setAttribute('uv', new BufferAttribute(surface, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

const RED = new Color(0x824a33);
const PALE = new Color(0xa17557);
const DEEP = new Color(0x64392a);
const MIX = new Color();
/** Large patches of paler and darker sand. */
const sandColor = (x: number, _: number, z: number): Color => {
  const a = 0.5 + 0.5 * Math.sin(x * 0.31 + 2 * Math.sin(z * 0.23));
  const b = 0.5 + 0.5 * Math.sin(z * 0.62 - x * 0.17 + 1.1 * Math.sin(x * 0.4));
  // Small spots, as the wind and many boots leave them.
  const c =
    Math.sin(x * 5.3 + 2.1 * Math.sin(z * 3.1)) * Math.sin(z * 4.7 + 1.7 * Math.sin(x * 2.3));
  return MIX.copy(RED)
    .lerp(PALE, 0.5 * a * b + 0.2 * Math.max(0, c))
    .lerp(DEEP, 0.4 * (1 - a) * (1 - b) + 0.26 * Math.max(0, -c));
};

const CELL = 0.5;
/** The sand up to `to`, from the west: 1 is all of it. */
export function sandShape(to = 1): BufferGeometry {
  const nx = Math.round((SAND.wide * to) / CELL);
  const nz = Math.round(SAND.deep / CELL);
  const places: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const [x, z] = [i * CELL - SAND.wide / 2, j * CELL - SAND.deep / 2];
      // Where it is still being tipped, it runs out in a slope.
      const runs = to < 1 ? soft(nx, nx - 9, i) : 1;
      places.push(x, sandAt(x, z) * runs + 0.02, z);
      if (i === nx || j === nz) continue;
      const k = j * (nx + 1) + i;
      index.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
    }
  return shapeOf(places, index, sandColor);
}

const TRACK = new Color(0x532f22);
/** A heap that has just been tipped, before somebody spreads it. */
export function heapShape(x: number, z: number, high: number): BufferGeometry {
  const [rings, around] = [6, 22];
  const places = [x, high, z];
  const index: number[] = [];
  for (let j = 1; j <= rings; j++)
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const r = (j / rings) * high * 1.5 * (1 + 0.12 * Math.sin(a * 3 + x));
      places.push(x + Math.cos(a) * r, high * (1 - j / rings) ** 0.9 + 0.03, z + Math.sin(a) * r);
      const next = (i + 1) % around;
      const [k, n] = [1 + (j - 1) * around + i, 1 + (j - 1) * around + next];
      if (j === 1) index.push(0, n, k);
      else index.push(k - around, n - around, k, k, n - around, n);
    }
  return shapeOf(places, index, sandColor);
}

const STONE = new Color(0x44302a);
const DUSTY = new Color(0x70452f);
/** All stones on the sand in one shape. Each lies half in it, and has flat sides. */
export function boulderShape(): BufferGeometry {
  const places: number[] = [];
  const add = (x: number, z: number, r: number, turn: number, seed: number) => {
    const ball = new IcosahedronGeometry(r, 2);
    const place = ball.getAttribute('position');
    const y = sandAt(x, z);
    for (let i = 0; i < place.count; i++) {
      const [a, b, c] = [place.getX(i) / r, place.getY(i) / r, place.getZ(i) / r];
      // Cut off by a few planes, as if it had broken.
      let size = 1 + 0.1 * Math.sin(a * 3.1 + seed) + 0.08 * Math.sin(c * 4.3 - seed * 2);
      for (let k = 0; k < 6; k++) {
        const [u, v] = [seed * 1.7 + k * 1.05, Math.sin(seed * 3 + k * 2.4) * 0.8];
        const flat =
          a * Math.cos(u) * Math.cos(v) + b * Math.sin(v) + c * Math.sin(u) * Math.cos(v);
        if (flat > 0.1) size = Math.min(size, 0.78 / flat);
      }
      const [px, pz] = [a * size * r * 1.15, c * size * r * 0.9];
      places.push(
        x + px * Math.cos(turn) - pz * Math.sin(turn),
        y + b * size * r * 0.85 + r * 0.22,
        z + px * Math.sin(turn) + pz * Math.cos(turn),
      );
    }
    ball.dispose();
  };
  BOULDERS.forEach(([x, z, r, turn], i) => {
    add(x, z, r, turn, i + 1);
    add(x + r * 1.5 * Math.cos(turn), z + r * 1.4 * Math.sin(turn), r * 0.36, turn + 1, i + 20);
    add(x - r * 1.2 * Math.sin(turn), z + r * 1.6 * Math.cos(turn), r * 0.22, turn + 2, i + 40);
  });
  const stones = shapeOf(
    places,
    places.filter((_, i) => i % 3 === 0).map((_, i) => i),
    (x, y, z) =>
      MIX.copy(STONE).lerp(DUSTY, Math.min(1, Math.max(0, 1.1 - (y - sandAt(x, z)) * 1.1))),
  );
  return soften(stones, 0.5);
}

/** From one edge of a track to the other: how far out, how dark, and how high over the sand, m. */
const ACROSS = [
  [-0.68, 0, 0.022],
  [-0.4, 1, 0.045],
  [0.4, 1, 0.045],
  [0.68, 0, 0.022],
] as const;
/** What the wheels have left behind on every round: two darker stripes that end softly. */
export function tracksShape(apart: number, wide: number): BufferGeometry {
  const places: number[] = [];
  const dark: number[] = [];
  const index: number[] = [];
  for (const side of [-1, 1]) {
    const start = places.length / 3;
    MARKS.forEach(({ x, z }, i) => {
      const [a, b] = [MARKS[(i + STEPS - 1) % STEPS], MARKS[(i + 1) % STEPS]];
      const [dx, dz] = [(b?.x ?? 0) - (a?.x ?? 0), (b?.z ?? 0) - (a?.z ?? 0)];
      const long = Math.hypot(dx, dz) || 1;
      for (const [edge, deep, high] of ACROSS) {
        const out = side * apart + edge * wide;
        const [px, pz] = [x - (dz / long) * out, z + (dx / long) * out];
        places.push(px, sandAt(px, pz) + high, pz);
        // Every second print is deeper, so that a tread is seen from near by.
        dark.push(deep * (i % 2 === 0 ? 0.8 : 0.6));
      }
      if (i === MARKS.length - 1) return;
      for (let e = 0; e < ACROSS.length - 1; e++) {
        const k = start + i * ACROSS.length + e;
        const n = k + ACROSS.length;
        index.push(k, k + 1, n, k + 1, n + 1, n);
      }
    });
  }
  let corner = 0;
  return shapeOf(places, index, (x, y, z) => sandColor(x, y, z).lerp(TRACK, dark[corner++] ?? 0));
}
