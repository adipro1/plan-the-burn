import { Matrix4 } from 'three';
import type { LookName } from './looks.ts';
import type { Corner, Shape, Spot } from './Shape.ts';
import { TUBES } from './surface.ts';

export type EngineKey = 'small' | 'kerosene' | 'methane' | 'main' | 'vacuum';

/** Size of each engine, m. The top of its mount is at height 0, and it hangs down from there. */
export const ENGINES: Readonly<Record<EngineKey, { height: number; exit: number }>> = {
  small: { height: 0.66, exit: 0.155 },
  kerosene: { height: 1.08, exit: 0.235 },
  methane: { height: 1.42, exit: 0.335 },
  main: { height: 2.35, exit: 0.58 },
  vacuum: { height: 2.2, exit: 0.5 },
};

interface BellOptions {
  readonly throat: number;
  readonly exit: number;
  readonly from: number;
  readonly to: number;
  readonly look: LookName;
  /** Number of cooling tubes; 0 is a smooth bell. */
  readonly tubes?: number;
  readonly hoops?: readonly number[];
  readonly start?: number;
  readonly heat?: 'copper' | 'blue' | 'none';
}

type Rgb = readonly [number, number, number];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** The bell's radius at a share of its length: steep below the throat and almost straight at the end. */
function bellRadius(throat: number, exit: number, length: number, start: number) {
  const [m0, m1] = [Math.tan(start), Math.tan(0.13)];
  const y1 = Math.min(
    length * 0.8,
    Math.max(0.05 * length, (exit - m1 * length - throat) / (m0 - m1)),
  );
  const r1 = throat + m0 * y1;
  // The height is a curve as well, so the share is found again from the height.
  return (share: number) => {
    const y = share * length;
    const a = length - 2 * y1;
    const t =
      Math.abs(a) < 1e-6 ? y / (2 * y1) : (-y1 + Math.sqrt(Math.max(0, y1 * y1 + a * y))) / a;
    return (1 - t) ** 2 * throat + 2 * t * (1 - t) * r1 + t * t * exit;
  };
}

/** Metal that has been hot: straw, violet and blue bands above, plain metal below. */
function heated(kind: 'copper' | 'blue' | 'none', share: number): Rgb | undefined {
  if (kind === 'none') return undefined;
  const stops: readonly (readonly [number, Rgb])[] =
    kind === 'copper'
      ? [
          [0, [0.42, 0.2, 0.11]],
          [0.14, [0.55, 0.27, 0.13]],
          [0.3, [0.5, 0.33, 0.2]],
          [0.55, [0.42, 0.36, 0.31]],
          [1, [0.4, 0.38, 0.36]],
        ]
      : [
          [0, [0.3, 0.29, 0.29]],
          [0.1, [0.42, 0.3, 0.15]],
          [0.2, [0.32, 0.14, 0.18]],
          [0.31, [0.1, 0.12, 0.33]],
          [0.43, [0.16, 0.24, 0.34]],
          [0.6, [0.17, 0.165, 0.17]],
          [1, [0.11, 0.105, 0.105]],
        ];
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = [stops[i - 1], stops[i]];
    if (a && b && share <= b[0]) return mix(a[1], b[1], (share - a[0]) / (b[0] - a[0]));
  }
  return stops.at(-1)?.[1];
}

function bell(s: Shape, options: BellOptions): (share: number) => number {
  const {
    throat,
    exit,
    from,
    to,
    look,
    tubes = 0,
    hoops = [],
    start = 0.62,
    heat = 'none',
  } = options;
  const length = from - to;
  const radius = bellRadius(throat, exit, length, start);
  const rows = Math.round(6 + 7 * s.quality);
  const outside: Corner[] = [];
  const inside: Corner[] = [];
  const wall = 0.012 + exit * 0.022;
  for (let i = 0; i <= rows; i++) {
    const share = (i / rows) ** 1.25;
    const r = radius(share);
    outside.unshift([r, from - share * length]);
    inside.push([r - wall, from - share * length]);
  }
  const sides = Math.round(38 + exit * 44);
  const around = tubes ? tubes / TUBES : Math.max(2, Math.round(exit * 8));
  s.lathe(look, outside, {
    sides,
    around,
    tint: heat === 'none' ? undefined : (y) => heated(heat, (from - y) / length) ?? [0, 0, 0],
  });
  s.lathe('inside', inside, {
    sides: Math.round(sides * 0.7),
    around: tubes ? around : 6,
    coat: (y) => [0, 0.25 + 0.5 * Math.max(0, 1 - ((from - y) / length) * 1.6)],
  });
  // The dark end of the throat.
  s.lathe(
    'scorched',
    [
      [throat, from + 0.01],
      [0, from + 0.012],
    ]
      .map(([r = 0, y = 0]): Corner => [r, y])
      .reverse(),
    { sides: 20 },
  );
  // The rim: tubes end in a ring that gathers the fuel.
  const lip = 0.011 + exit * 0.028;
  s.lathe(
    look === 'bell' ? 'copper' : 'dull',
    [
      [exit - wall, to + lip * 0.6],
      [exit - wall, to - lip * 0.2],
      [exit + lip * 0.4, to - lip * 0.2],
      [exit + lip * 0.8, to + lip * 0.4],
      [exit + lip * 0.8, to + lip * 1.1],
      [exit - 0.002, to + lip * 1.9],
    ],
    { sides, bevel: 0.004 },
  );
  for (const share of hoops) {
    const r = radius(share);
    const y = from - share * length;
    const [h, d] = [0.008 + exit * 0.014, 0.007 + exit * 0.016];
    s.lathe(
      'dull',
      [
        [r - 0.004, y - h],
        [r + d + 0.002, y - h * 0.8],
        [r + d - 0.002, y + h * 0.8],
        [r - 0.008, y + h],
      ],
      { sides, bevel: 0.003 },
    );
  }
  return radius;
}

/** A hollow ring that hands out fuel, with short pipes to the bell. */
function collector(s: Shape, look: LookName, r: number, y: number, thick: number, arc = 1): void {
  const steps = s.close ? 9 : 6;
  const outline: Corner[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    outline.push([r + Math.cos(a) * thick, y + Math.sin(a) * thick]);
  }
  s.lathe(look, outline, {
    closed: true,
    soft: true,
    sides: 44,
    ...(arc < 1 ? { arc: arc * Math.PI * 2 } : {}),
  });
}

/** The joint that lets the engine swing, and the beam that carries its push. */
function gimbal(s: Shape, size: number, dome: number): void {
  s.lathe(
    'dull',
    [
      [0, -size * 0.3],
      [size * 0.95, -size * 0.3],
      [size * 1.15, -size * 0.12],
      [size * 1.15, 0],
      [0, 0],
    ],
    { sides: 28, bevel: size * 0.05 },
  );
  s.bolts(8, size * 0.92, 0.001, size * 0.09);
  s.box('steel', [0, -size * 0.55, 0], [size * 1.1, size * 0.62, size * 0.42], size * 0.06);
  s.box('steel', [0, -size * 0.9, 0], [size * 0.42, size * 0.62, size * 1.1], size * 0.06);
  for (const x of [-1, 1]) {
    s.bar(
      'bright',
      [x * size * 0.52, -size * 0.6, 0],
      [x * size * 0.68, -size * 0.6, 0],
      size * 0.17,
      14,
    );
    s.bar(
      'bright',
      [0, -size * 0.92, x * size * 0.52],
      [0, -size * 0.92, x * size * 0.68],
      size * 0.17,
      14,
    );
  }
  s.lathe(
    'steel',
    [
      [size * 0.75, dome],
      [size * 0.5, -size * 1.18],
      [0, -size * 1.12],
    ],
    { sides: 24, bevel: size * 0.05 },
  );
}

/** A piston that swings the engine. */
function actuator(s: Shape, from: Spot, to: Spot, r: number): void {
  const at = (t: number): Spot => [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
    from[2] + (to[2] - from[2]) * t,
  ];
  s.bar('dull', at(0), at(0.09), r * 0.5, 10);
  s.bar('white', at(0.1), at(0.56), r, 18, r * 0.2);
  s.bar('dark', at(0.54), at(0.6), r * 1.12, 18, r * 0.12);
  s.bar('dark', at(0.07), at(0.12), r * 1.12, 18, r * 0.12);
  s.bar('bright', at(0.58), at(1), r * 0.45, 12);
  // The foot that holds its upper end.
  s.box('dull', [from[0], from[1] / 2, from[2]], [r * 1.1, Math.abs(from[1]), r * 1.3], r * 0.15);
  for (const end of [from, to])
    s.bar(
      'dull',
      [end[0] - r * 0.9, end[1], end[2]],
      [end[0] + r * 0.9, end[1], end[2]],
      r * 0.75,
      14,
    );
}

/** The box that watches over the engine, with its plugs and a cable. */
function brain(s: Shape, angle: number, r: number, y: number, size: Spot): void {
  s.turned(angle, () => {
    const z = r + size[2] / 2;
    s.box('trim', [0, y, z], size, 0.006);
    s.box('dull', [0, y - size[1] * 0.5 - 0.006, z], [size[0] * 1.12, 0.012, size[2] * 0.9], 0.003);
    if (!s.close) return;
    for (let i = 0; i < 4; i++)
      s.box(
        'dark',
        [0, y + size[1] * (0.32 - i * 0.12), z + size[2] / 2],
        [size[0] * 0.78, size[1] * 0.045, 0.01],
        0.002,
      );
    for (const x of [-0.28, 0, 0.28])
      s.bar(
        x === 0 ? 'brass' : 'dull',
        [size[0] * x, y + size[1] / 2, z],
        [size[0] * x, y + size[1] / 2 + 0.022, z],
        size[0] * 0.11,
        10,
        0.002,
      );
  });
}

/** A turbine pump: a motor on top, the housing of the wheel, and its snail with an outlet. */
function pump(s: Shape, at: Spot, size: number, look: LookName, turn = 0): void {
  s.at(...at, () => {
    s.turned(turn, () => {
      s.lathe(
        look,
        [
          [0, -1.5],
          [0.34, -1.5],
          [0.42, -1.38],
          [0.42, -1.1],
          [0.62, -1.02],
          [0.66, -0.72],
          [0.5, -0.52],
          [0.46, -0.1],
          [0.56, -0.04],
          [0.56, 0.1],
          [0.42, 0.18],
          [0.4, 0.62],
          [0.52, 0.68],
          [0.52, 0.78],
          [0.3, 0.94],
          [0.3, 1.2],
          [0, 1.2],
        ].map(([r = 0, y = 0]): Corner => [r * size, y * size]),
        { sides: 20, bevel: size * 0.03 },
      );
      // The snail grows on its way round to the outlet.
      const rounds: Spot[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = Math.PI * 0.8 + (i / 12) * Math.PI * 1.8;
        const r = size * (0.56 + 0.012 * i);
        rounds.push([Math.sin(a) * r, -size * 0.86, Math.cos(a) * r]);
      }
      s.pipe(look, rounds, size * 0.2, { sides: 9, steps: 2 });
      s.bolts(12, size * 0.5, size * 0.1, size * 0.035);
      s.bolts(10, size * 0.46, size * 0.78, size * 0.035);
    });
  });
}

/** The chamber above the bell: a narrow throat, the round chamber and the plate that sprays the fuel. */
function chamber(
  s: Shape,
  look: LookName,
  {
    throat,
    r,
    from,
    to,
    flange,
  }: { throat: number; r: number; from: number; to: number; flange: number },
): void {
  const h = to - from;
  s.lathe(
    look,
    [
      [throat * 1.04, from - 0.012],
      [throat * 1.02, from],
      [throat * 1.12, from + h * 0.1],
      [r * 0.82, from + h * 0.3],
      [r * 0.97, from + h * 0.42],
      [r, from + h * 0.52],
      [r, to - flange],
    ],
    { sides: 28, around: 4 },
  );
  s.lathe(
    'steel',
    [
      [r, to - flange],
      [r * 1.24, to - flange],
      [r * 1.24, to - flange * 0.55],
      [r * 1.2, to - flange * 0.5],
      [r * 1.24, to - flange * 0.45],
      [r * 1.24, to],
      [r * 0.98, to],
      [r * 0.86, to + r * 0.34],
      [r * 0.5, to + r * 0.58],
      [0, to + r * 0.6],
    ],
    { sides: 28, bevel: 0.004 },
  );
  s.bolts(14, r * 1.13, to, r * 0.065);
}

/** The simplest engine: pressure alone pushes the fuel in. A dark bell that slowly burns away. */
function small(s: Shape): void {
  gimbal(s, 0.05, -0.11);
  chamber(s, 'dull', { throat: 0.034, r: 0.062, from: -0.31, to: -0.125, flange: 0.022 });
  const radius = bell(s, {
    throat: 0.036,
    exit: 0.155,
    from: -0.315,
    to: -0.655,
    look: 'smooth',
    heat: 'blue',
    hoops: [0.62],
    start: 0.6,
  });
  // Two valves on short pipes, one for each tank.
  for (const side of [1, -1]) {
    const look = side > 0 ? 'copper' : 'steel';
    s.pipe(
      look,
      [
        [side * 0.15, -0.02, 0.01],
        [side * 0.15, -0.075, 0.01],
        [side * 0.125, -0.13, 0.01],
        [side * 0.06, -0.145, 0],
      ],
      0.014,
    );
    s.bar('brass', [side * 0.15, -0.105, 0.01], [side * 0.15, -0.045, 0.01], 0.024, 16);
    s.bar('dark', [side * 0.15, -0.075, -0.045], [side * 0.15, -0.075, 0.05], 0.021, 16);
    s.bar(
      side > 0 ? 'red' : 'blue',
      [side * 0.15, -0.075, 0.05],
      [side * 0.15, -0.075, 0.085],
      0.025,
      16,
    );
    s.flange('steel', [side * 0.15, -0.024, 0.01], [0, 1, 0], 0.028, 6, 0.012);
    s.pipe(
      'rubber',
      [
        [side * 0.15, -0.075, 0.085],
        [side * 0.12, -0.05, 0.1],
        [side * 0.05, -0.04, 0.08],
        [0.02 * side, -0.02, 0.05],
      ],
      0.0045,
      { sides: 6 },
    );
  }
  actuator(s, [0.1, -0.03, -0.11], [0.035, -0.27, -0.06], 0.017);
  actuator(s, [-0.1, -0.03, -0.11], [-0.035, -0.27, -0.06], 0.017);
  // The pressure sensor's thin line runs along the bell to the ring.
  s.pipe(
    'bright',
    [
      [0.045, -0.2, 0.045],
      [0.07, -0.27, 0.06],
      [0.045, -0.34, 0.055],
      [radius(0.35) * 0.72 + 0.012, -0.43, radius(0.35) * 0.72 + 0.012],
    ],
    0.0045,
    { sides: 6 },
  );
}

/** The workhorse of the first rocket: a cooled copper bell, one pump, and an exhaust beside it. */
function kerosene(s: Shape): void {
  gimbal(s, 0.075, -0.15);
  chamber(s, 'copper', { throat: 0.058, r: 0.1, from: -0.5, to: -0.2, flange: 0.034 });
  const radius = bell(s, {
    throat: 0.06,
    exit: 0.235,
    from: -0.505,
    to: -1.07,
    look: 'bell',
    tubes: 96,
    heat: 'copper',
    hoops: [0.36, 0.62, 0.84],
  });
  collector(s, 'copper', 0.078, -0.485, 0.018);
  pump(s, [0.215, -0.3, 0.05], 0.125, 'dull', 0.8);
  // Oxygen from above through the pump into the dome, fuel down to the ring at the rim.
  s.pipe(
    'steel',
    [
      [0.215, 0.0, 0.05],
      [0.215, -0.08, 0.05],
      [0.215, -0.16, 0.05],
    ],
    0.036,
    { bellows: [0.2, 0.75] },
  );
  s.flange('steel', [0.215, -0.005, 0.05], [0, 1, 0], 0.058, 10, 0.018);
  s.flange('steel', [0.215, -0.155, 0.05], [0, 1, 0], 0.052, 10, 0.016);
  s.pipe(
    'steel',
    [
      [0.165, -0.41, 0.11],
      [0.12, -0.34, 0.16],
      [0.05, -0.24, 0.16],
      [0.0, -0.165, 0.11],
      [0, -0.16, 0.03],
    ],
    0.024,
    { bellows: [0.3, 0.5] },
  );
  s.flange('steel', [0.055, -0.245, 0.16], [-0.6, 0.7, 0], 0.038, 8, 0.014);
  s.pipe(
    'copper',
    [
      [0.27, -0.4, 0.0],
      [0.3, -0.5, -0.02],
      [0.285, -0.7, -0.03],
      [0.275, -0.92, -0.03],
      [0.25, -1.03, -0.02],
      [0.228, -1.045, 0],
    ],
    0.019,
  );
  s.flange('dull', [0.297, -0.56, -0.025], [-0.05, -1, 0], 0.032, 8, 0.014);
  // The pump's own burner and the exhaust that leaves next to the bell.
  s.pipe(
    'dark',
    [
      [0.215, -0.49, 0.05],
      [0.215, -0.56, 0.07],
      [0.235, -0.68, 0.13],
      [0.24, -0.86, 0.17],
      [0.245, -0.99, 0.185],
    ],
    0.036,
    { sides: 16 },
  );
  s.lathe(
    'dark',
    [
      [0.03, -0.985],
      [0.046, -0.985],
      [0.036, -0.93],
    ],
    { sides: 4 },
  );
  s.at(0.245, 0, 0.185, () => {
    s.lathe(
      'dull',
      [
        [0.034, -1.0],
        [0.05, -1.0],
        [0.05, -0.98],
        [0.037, -0.955],
      ],
      { sides: 22, bevel: 0.003 },
    );
    s.lathe(
      'scorched',
      [
        [0, -0.985],
        [0.036, -0.99],
      ]
        .map(([r = 0, y = 0]): Corner => [r, y])
        .reverse(),
      { sides: 18 },
    );
  });
  s.bar('steel', [-0.07, -0.3, -0.13], [-0.07, -0.18, -0.13], 0.03, 16);
  s.pipe(
    'steel',
    [
      [-0.07, -0.3, -0.13],
      [-0.06, -0.37, -0.12],
      [0.02, -0.4, -0.115],
      [0.12, -0.36, -0.08],
      [0.18, -0.33, -0.03],
    ],
    0.011,
    { sides: 8 },
  );
  s.pipe(
    'copper',
    [
      [-0.075, -0.18, -0.13],
      [-0.1, -0.14, -0.1],
      [-0.08, -0.13, -0.04],
    ],
    0.011,
    { sides: 8 },
  );
  actuator(s, [-0.2, -0.04, 0.09], [-0.07, -0.53, 0.05], 0.027);
  actuator(s, [-0.05, -0.04, -0.21], [-0.03, -0.53, -0.08], 0.027);
  brain(s, -2.05, 0.125, -0.32, [0.1, 0.13, 0.055]);
  s.pipe(
    'rubber',
    [
      [-0.155, -0.24, -0.08],
      [-0.18, -0.16, -0.06],
      [-0.15, -0.09, 0.0],
      [-0.09, -0.03, 0.03],
    ],
    0.008,
    { sides: 7 },
  );
  s.pipe(
    'rubber',
    [
      [-0.15, -0.24, -0.09],
      [-0.12, -0.2, 0.05],
      [0.0, -0.21, 0.13],
      [0.12, -0.17, 0.14],
      [0.19, -0.2, 0.12],
    ],
    0.006,
    { sides: 6 },
  );
  s.pipe(
    'bright',
    [
      [-0.085, -0.36, 0.03],
      [-0.12, -0.5, 0.04],
      [-0.11, -0.64, 0.04],
      [-radius(0.4) - 0.01, -0.74, 0.02],
      [-radius(0.62) - 0.02, -0.86, 0.01],
    ],
    0.0055,
    { sides: 6 },
  );
}

/** Two pumps and thick hot pipes wrapped close around a slim silver bell. */
function methane(s: Shape): void {
  gimbal(s, 0.1, -0.19);
  chamber(s, 'steel', { throat: 0.082, r: 0.128, from: -0.66, to: -0.29, flange: 0.044 });
  const radius = bell(s, {
    throat: 0.085,
    exit: 0.335,
    from: -0.665,
    to: -1.405,
    look: 'smooth',
    tubes: 0,
    heat: 'blue',
    hoops: [0.24, 0.27],
  });
  const at = 0.24;
  collector(s, 'steel', 0.115, -0.655, 0.027);
  collector(s, 'steel', radius(at) + 0.02, -0.665 - at * 0.74, 0.019);
  for (const [side, size, look] of [
    [1, 0.165, 'steel'],
    [-1, 0.14, 'dull'],
  ] as const) {
    const x = side * 0.27;
    pump(s, [x, -0.4, 0], size, look, side > 0 ? 0.4 : 3.4);
    s.pipe(
      side > 0 ? 'white' : 'steel',
      [
        [x, 0, 0],
        [x, -0.1, 0],
        [x, -0.24, 0],
      ],
      0.05,
      { sides: 16, bellows: [0.3, 0.72] },
    );
    s.flange('steel', [x, -0.008, 0], [0, 1, 0], 0.078, 12, 0.022);
    s.flange('steel', [x, -0.226, 0], [0, 1, 0], 0.07, 12, 0.02);
    // The hot gas crosses over into the dome.
    s.pipe(
      'silver',
      [
        [x, -0.36, 0],
        [x * 0.92, -0.3, side * 0.15],
        [x * 0.5, -0.235, side * 0.17],
        [x * 0.1, -0.215, side * 0.09],
        [0, -0.22, 0],
      ],
      0.044,
      { sides: 16 },
    );
    s.pipe(
      'steel',
      [
        [x + side * 0.03, -0.58, side * -0.02],
        [x + side * 0.05, -0.68, side * -0.03],
        [x * 0.85, -0.79, side * -0.03],
        [side * radius(at), -0.665 - at * 0.74, 0],
      ],
      0.026,
    );
    s.flange(
      'dull',
      [x + side * 0.048, -0.665, side * -0.03],
      [-side * 0.1, -1, 0],
      0.043,
      10,
      0.016,
    );
  }
  actuator(s, [0.12, -0.05, 0.27], [0.05, -0.7, 0.11], 0.036);
  actuator(s, [-0.12, -0.05, 0.27], [-0.05, -0.7, 0.11], 0.036);
  brain(s, Math.PI, 0.17, -0.42, [0.17, 0.2, 0.075]);
  brain(s, Math.PI * 0.8, 0.16, -0.6, [0.08, 0.1, 0.05]);
  for (const [x, y] of [
    [-0.05, 0],
    [0, 0.02],
    [0.05, 0.04],
  ] as const)
    s.pipe(
      x === 0 ? 'copper' : 'rubber',
      [
        [x, -0.31, -0.21],
        [x * 1.4, -0.24 + y, -0.21],
        [x * 2.4, -0.14 + y, -0.16],
        [x * 2.6, -0.03, -0.14],
      ],
      0.0085,
      { sides: 7 },
    );
  s.pipe(
    'bright',
    [
      [0.07, -0.46, 0.07],
      [0.13, -0.58, 0.13],
      [0.1, -0.7, 0.13],
      [0.13, -0.86, 0.15],
    ],
    0.0075,
    { sides: 7 },
  );
  s.pipe(
    'bright',
    [
      [-0.07, -0.44, 0.07],
      [-0.14, -0.56, 0.1],
      [-0.12, -0.74, 0.1],
      [-0.15, -0.88, 0.12],
    ],
    0.0075,
    { sides: 7 },
  );
}

/** The big one: a wide tubed bell with steel bands, and pumps as large as the small engine. */
function main(s: Shape): void {
  gimbal(s, 0.165, -0.32);
  chamber(s, 'steel', { throat: 0.145, r: 0.225, from: -1.08, to: -0.46, flange: 0.07 });
  const radius = bell(s, {
    throat: 0.15,
    exit: 0.58,
    from: -1.09,
    to: -2.32,
    look: 'bell',
    tubes: 168,
    heat: 'copper',
    hoops: [0.3, 0.44, 0.58, 0.72, 0.86],
    start: 0.68,
  });
  collector(s, 'dull', 0.21, -1.06, 0.045);
  // The turbine's gas goes into a large ring around the bell and cools its lower half.
  const at = 0.19;
  const y = -1.09 - at * 1.23;
  collector(s, 'dark', radius(at) + 0.065, y, 0.06);
  s.ring(14, radius(at) + 0.03, y - 0.05, () => {
    s.box('dull', [0, 0, 0], [0.018, 0.11, 0.07], 0.004);
  });
  pump(s, [0.44, -0.66, 0.02], 0.25, 'steel', 0.5);
  pump(s, [-0.4, -0.6, 0.12], 0.2, 'dull', 2.8);
  for (const [x, z, bottom, look] of [
    [0.44, 0.02, -0.42, 'white'],
    [-0.4, 0.12, -0.4, 'steel'],
  ] as const) {
    s.pipe(
      look,
      [
        [x, 0, z],
        [x, -0.18, z],
        [x, bottom, z],
      ],
      0.082,
      { sides: 20, bellows: [0.25, 0.7] },
    );
    s.flange('steel', [x, -0.012, z], [0, 1, 0], 0.125, 16, 0.034);
    s.flange('steel', [x, bottom + 0.02, z], [0, 1, 0], 0.112, 16, 0.03);
  }
  s.pipe(
    'steel',
    [
      [0.36, -0.88, 0.16],
      [0.28, -0.74, 0.32],
      [0.15, -0.52, 0.34],
      [0.04, -0.37, 0.24],
      [0, -0.36, 0.05],
    ],
    0.062,
    { sides: 18, bellows: [0.28, 0.42] },
  );
  s.flange('steel', [0.2, -0.6, 0.345], [-0.6, 0.8, 0.05], 0.094, 12, 0.03);
  s.pipe(
    'steel',
    [
      [-0.33, -0.78, 0.24],
      [-0.27, -0.92, 0.3],
      [-0.16, -1.03, 0.25],
      [-0.06, -1.06, 0.2],
    ],
    0.05,
    { sides: 16 },
  );
  s.flange('steel', [-0.265, -0.93, 0.3], [0.5, -0.7, -0.2], 0.076, 12, 0.026);
  s.pipe(
    'dark',
    [
      [0.44, -1.03, 0.02],
      [0.45, -1.14, 0.0],
      [0.42, -1.25, -0.04],
      [0.34, y, -0.08],
    ],
    0.075,
    { sides: 18 },
  );
  s.flange('dull', [0.448, -1.1, 0.01], [0.02, -1, 0], 0.112, 14, 0.03);
  // Fuel runs down in three pipes to the ring at the rim, and back up in the tubes.
  for (const turn of [2.5, 4.4, 5.9])
    s.turned(turn, () => {
      const out = (share: number) => radius(share) + 0.05;
      s.pipe(
        'copper',
        [
          [0, -1.03, 0.24],
          [0, -1.11, 0.35],
          [0, y - 0.14, radius(at) + 0.14],
          ...[0.4, 0.6, 0.8].map((t): Spot => [0, -1.09 - t * 1.23, out(t)]),
          [0, -2.25, 0.63],
          [0, -2.295, 0.59],
        ],
        0.03,
        { sides: 12, steps: 5 },
      );
      for (const t of [0.44, 0.72])
        s.box('dull', [0, -1.09 - t * 1.23, out(t)], [0.1, 0.03, 0.085], 0.006);
    });
  actuator(s, [0.22, -0.1, -0.44], [0.09, -1.02, -0.2], 0.06);
  actuator(s, [-0.22, -0.1, -0.44], [-0.09, -1.02, -0.2], 0.06);
  brain(s, 3.9, 0.27, -0.7, [0.24, 0.3, 0.11]);
  s.bar('white', [0.02, -0.74, 0.32], [0.02, -0.96, 0.3], 0.06, 20, 0.02);
  for (const [i, x] of [-0.09, -0.045, 0, 0.045].entries())
    s.pipe(
      i % 2 ? 'rubber' : 'copper',
      [
        [-0.22 + x, -0.52, -0.23],
        [-0.2 + x, -0.42, -0.22],
        [-0.14 + x, -0.3, -0.24],
        [-0.1 + x, -0.12, -0.2],
        [-0.1 + x, -0.01, -0.2],
      ],
      0.013,
      { sides: 8 },
    );
  s.pipe(
    'bright',
    [
      [0.14, -0.78, 0.14],
      [0.24, -0.94, 0.22],
      [0.2, -1.12, 0.26],
      [0.26, y - 0.04, 0.3],
    ],
    0.012,
    { sides: 8 },
  );
  s.pipe(
    'bright',
    [
      [-0.2, -0.62, -0.1],
      [-0.3, -0.8, -0.1],
      [-0.3, -1.0, -0.06],
      [-0.24, -1.05, -0.02],
    ],
    0.014,
    { sides: 8 },
  );
}

/** For space alone: a small heart and a very long, thin bell that glowed blue in its tests. */
function vacuum(s: Shape): void {
  gimbal(s, 0.08, -0.16);
  chamber(s, 'copper', { throat: 0.052, r: 0.094, from: -0.5, to: -0.215, flange: 0.034 });
  const seam = -0.86;
  const throat = 0.054;
  const radius = bellRadius(throat, 0.5, 1.68, 0.56);
  // The upper part is cooled by fuel, the long lower part only by its own glow.
  const rows: Corner[] = [];
  for (let i = 0; i <= 10; i++) {
    const h = seam + ((-0.505 - seam) * i) / 10;
    rows.push([radius((-0.505 - h) / 1.68) + 0.006, h]);
  }
  s.lathe('bell', rows, {
    sides: 56,
    around: 9,
    tint: (h) => heated('copper', (-0.505 - h) / 0.5) ?? [0, 0, 0],
  });
  bell(s, {
    throat,
    exit: 0.5,
    from: -0.505,
    to: -2.185,
    look: 'smooth',
    heat: 'blue',
    hoops: [0.55, 0.78],
    start: 0.56,
  });
  const wide = radius((-0.505 - seam) / 1.68);
  s.lathe(
    'steel',
    [
      [wide, seam - 0.02],
      [wide + 0.036, seam - 0.02],
      [wide + 0.036, seam - 0.002],
      [wide + 0.03, seam],
      [wide + 0.036, seam + 0.002],
      [wide + 0.036, seam + 0.02],
      [wide - 0.006, seam + 0.022],
    ],
    { sides: 56, bevel: 0.003 },
  );
  s.bolts(24, wide + 0.022, seam + 0.02, 0.008);
  collector(s, 'copper', wide + 0.012, seam + 0.048, 0.02);
  collector(s, 'copper', 0.075, -0.485, 0.017);
  pump(s, [0.2, -0.32, -0.02], 0.115, 'steel', 0.6);
  pump(s, [-0.19, -0.3, 0.04], 0.095, 'dull', 3.0);
  s.pipe(
    'white',
    [
      [0.2, 0, -0.02],
      [0.2, -0.1, -0.02],
      [0.2, -0.2, -0.02],
    ],
    0.034,
    { sides: 14, bellows: [0.2, 0.75] },
  );
  s.pipe(
    'steel',
    [
      [-0.19, 0, 0.04],
      [-0.19, -0.1, 0.04],
      [-0.19, -0.2, 0.04],
    ],
    0.03,
    { sides: 14, bellows: [0.2, 0.75] },
  );
  s.flange('steel', [0.2, -0.006, -0.02], [0, 1, 0], 0.054, 10, 0.016);
  s.flange('steel', [-0.19, -0.006, 0.04], [0, 1, 0], 0.05, 10, 0.016);
  s.pipe(
    'steel',
    [
      [0.16, -0.42, 0.06],
      [0.12, -0.34, 0.13],
      [0.05, -0.23, 0.13],
      [0, -0.18, 0.07],
      [0, -0.18, 0],
    ],
    0.022,
  );
  s.pipe(
    'copper',
    [
      [-0.16, -0.38, 0.1],
      [-0.16, -0.5, 0.14],
      [-0.15, -0.65, 0.17],
      [-0.13, seam + 0.05, 0.19],
    ],
    0.018,
  );
  s.flange('dull', [-0.161, -0.52, 0.143], [0, -1, 0.2], 0.031, 8, 0.012);
  s.pipe(
    'copper',
    [
      [0.075, -0.49, 0],
      [0.14, -0.55, -0.04],
      [0.2, -0.66, -0.07],
      [0.215, seam + 0.05, -0.08],
    ],
    0.016,
  );
  // Two round bottles of helium start the pumps again in space.
  for (const [x, z] of [
    [0.13, -0.17],
    [-0.12, -0.18],
  ] as const) {
    s.at(x, -0.32, z, () => {
      const ball: Corner[] = [];
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12 - 0.5) * Math.PI;
        ball.push([Math.max(0, Math.cos(a) * 0.075), Math.sin(a) * 0.075]);
      }
      s.lathe('gold', ball, { sides: 28 });
      s.lathe(
        'dull',
        [
          [0.074, -0.008],
          [0.08, -0.008],
          [0.08, 0.008],
          [0.074, 0.008],
        ],
        { sides: 28, bevel: 0.002 },
      );
      s.bar('steel', [0, 0.07, 0], [0, 0.1, 0], 0.013, 10);
    });
    s.pipe(
      'bright',
      [
        [x, -0.22, z],
        [x * 0.8, -0.17, z * 0.8],
        [x * 0.3, -0.15, z * 0.5],
      ],
      0.006,
      { sides: 7 },
    );
  }
  actuator(s, [0.09, -0.04, 0.2], [0.05, -0.53, 0.07], 0.025);
  actuator(s, [-0.09, -0.04, 0.2], [-0.05, -0.53, 0.07], 0.025);
}

const MAKE: Readonly<Record<EngineKey, (s: Shape) => void>> = {
  small,
  kerosene,
  methane,
  main,
  vacuum,
};

/** Adds an engine that hangs from the current place. */
export function addEngine(s: Shape, key: EngineKey): void {
  MAKE[key](s);
}

/** Where the engines of a stage stand, and how much smaller they must be to fit side by side. */
export function placesOf(count: number, room: number, exit: number) {
  const many = Math.max(1, Math.min(9, Math.round(count)));
  const middle = many === 1 || many >= 7 ? 1 : 0;
  const around = many - middle;
  if (around === 0) return { places: [[0, 0] as const], scale: Math.min(1, room / exit) };
  const gap = Math.sin(Math.PI / around);
  // Neighbours in the ring may not touch, nor the ring the engine in the middle.
  const most = Math.min((room * gap) / (1 + gap), middle ? room / 3 : Infinity) * 0.97;
  const scale = Math.min(1, most / exit);
  const wide = exit * scale;
  const r = Math.min(
    room - wide,
    Math.max((wide * 1.16) / gap, middle ? wide * 2.2 : 0, room * 0.62),
  );
  const places = Array.from({ length: around }, (_, i) => {
    const turn = ((i + (around === 4 ? 0.5 : 0)) / around) * Math.PI * 2;
    return [Math.sin(turn) * r, Math.cos(turn) * r] as const;
  });
  return { places: middle ? [[0, 0] as const, ...places] : places, scale };
}

/** The plate that a cluster of engines hangs from: beams, a skin of heat blanket and a rim. */
export function addThrustPlate(
  s: Shape,
  r: number,
  places: readonly (readonly [number, number])[],
  hole: number,
): void {
  s.lathe(
    'dull',
    [
      [r, -0.05],
      [r, 0],
      [0, 0],
    ],
    { bevel: 0.008 },
  );
  s.lathe(
    'blanket',
    [
      [0, -0.05],
      [r * 0.985, -0.05],
    ],
    { every: 0.25 },
  );
  s.lathe(
    'steel',
    [
      [r * 0.95, -0.05],
      [r * 0.95, -0.075],
      [r, -0.075],
      [r, -0.05],
    ],
    { bevel: 0.004 },
  );
  s.bolts(Math.round(r * 40), r * 0.975, -0.092, 0.012);
  for (const [x, z] of places) {
    const angle = Math.atan2(x, z);
    const far = Math.hypot(x, z);
    s.at(x, 0, z, () => {
      s.lathe(
        'steel',
        [
          [hole, -0.05],
          [hole, -0.085],
          [hole * 1.18, -0.085],
          [hole * 1.18, -0.05],
        ],
        { bevel: 0.004, sides: 32 },
      );
      s.lathe(
        'dark',
        [
          [0, -0.06],
          [hole * 1.02, -0.06],
        ],
        { sides: 24 },
      );
    });
    if (far > 0.01)
      s.turned(angle, () => {
        s.box(
          'steel',
          [0, -0.07, (far + hole * 1.18 + r) / 2],
          [0.05, 0.05, Math.max(0.02, r - far - hole * 1.18)],
          0.006,
        );
      });
  }
}

/** The end of a solid booster: a short thick nozzle under a round bottom. */
export function addSolidNozzle(s: Shape, r: number): void {
  s.lathe(
    'trim',
    [
      [r * 0.5, -r * 0.42],
      [r * 0.82, -r * 0.24],
      [r * 0.95, 0],
    ],
    { every: r * 0.1 },
  );
  s.lathe(
    'steel',
    [
      [r * 0.46, -r * 0.47],
      [r * 0.56, -r * 0.47],
      [r * 0.56, -r * 0.38],
      [r * 0.46, -r * 0.36],
    ],
    { bevel: 0.005 },
  );
  s.bolts(14, r * 0.52, -r * 0.37, r * 0.03);
  bell(s, {
    throat: r * 0.36,
    exit: r * 0.68,
    from: -r * 0.46,
    to: -r * 1.45,
    look: 'carbon',
    hoops: [0.3],
    start: 0.4,
  });
  s.put(new Matrix4(), () => {
    s.ring(
      2,
      r * 0.62,
      -r * 0.55,
      () => {
        s.bar('white', [0, r * 0.28, 0], [0, -r * 0.35, -r * 0.08], r * 0.06, 14);
      },
      Math.PI / 4,
    );
  });
}
