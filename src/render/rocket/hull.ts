import { Matrix4 } from 'three';
import type { LookName } from './looks.ts';
import type { DecalSheet, DecalShape } from './decals.ts';
import type { Corner, Shape } from './Shape.ts';
import { SHEET } from './Shape.ts';

type Coat = (y: number) => readonly [frost: number, soot: number];
const TURN = Math.PI * 2;
/** Where things run up the side, so that they never meet a fin or a booster. */
const CABLES = 0.42;
const FEED = CABLES + Math.PI;
/** The name looks at the player. */
export const FRONT = 0;

const ramp = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A flat ring that holds two sections together, with bolts all around. */
export function addJoint(s: Shape, r: number, y: number, look: LookName = 'steel', wide = 0.055) {
  s.lathe(
    look,
    [
      [r - 0.004, y - wide / 2],
      [r + 0.016, y - wide / 2],
      [r + 0.016, y - 0.005],
      [r + 0.009, y - 0.002],
      [r + 0.009, y + 0.002],
      [r + 0.016, y + 0.005],
      [r + 0.016, y + wide / 2],
      [r - 0.004, y + wide / 2],
    ],
    { bevel: 0.004 },
  );
  s.bolts(Math.round(r * 26), r + 0.015, y + wide * 0.27, 0.0075, true, 'dull');
  s.bolts(Math.round(r * 26), r + 0.015, y - wide * 0.27, 0.0075, true, 'dull');
}

/** Upright ribs all around: the part between two tanks. */
function addRibs(s: Shape, look: LookName, r: number, from: number, to: number): void {
  const count = Math.round(r * 38);
  if (!s.close) return;
  s.ring(count, r + 0.006, (from + to) / 2, () => {
    s.box(look, [0, 0, 0], [0.026, to - from - 0.05, 0.03], 0.008);
  });
}

/** A cover over the cables that run up the side, with clips that hold it. */
function addCables(
  s: Shape,
  r: number,
  from: number,
  to: number,
  angle: number,
  wide: number,
): void {
  const count = Math.max(1, Math.round((to - from) / SHEET));
  const piece = (to - from) / count;
  s.turned(angle, () => {
    for (let i = 0; i < count; i++) {
      const y = from + (i + 0.5) * piece;
      s.box('paint', [0, y, r + 0.02], [wide, piece - 0.012, 0.075], 0.02);
      if (!s.close) continue;
      s.box('dull', [0, y - piece / 2 + 0.02, r + 0.016], [wide + 0.05, 0.05, 0.09], 0.008);
      for (const x of [-1, 1])
        s.box(
          'dull',
          [x * (wide / 2 + 0.012), y + piece * 0.12, r + 0.006],
          [0.03, 0.045, 0.02],
          0.005,
        );
    }
    for (const [end, way] of [
      [from, -1],
      [to, 1],
    ] as const)
      s.box('trim', [0, end + way * 0.035, r + 0.012], [wide * 0.86, 0.1, 0.062], 0.018);
  });
}

/** A door for hands and tools, with a frame and bolts. */
function addHatch(
  s: Shape,
  r: number,
  angle: number,
  y: number,
  w: number,
  h: number,
  look: LookName,
): void {
  s.turned(angle, () => {
    s.box('dull', [0, y, r + 0.001], [w + 0.05, h + 0.05, 0.012], 0.004);
    s.box(look, [0, y, r + 0.007], [w, h, 0.014], 0.005);
    if (!s.close) return;
    for (const x of [-1, 0, 1])
      for (const v of [-1, 0, 1])
        if (x || v)
          s.bar(
            'bright',
            [(x * w) / 2.35, y + (v * h) / 2.35, r + 0.01],
            [(x * w) / 2.35, y + (v * h) / 2.35, r + 0.019],
            0.007,
            6,
            0.002,
          );
  });
}

/** Four small nozzles in a housing, to turn the stage around its long axis. */
function addThrusters(s: Shape, r: number, angle: number, y: number, size: number): void {
  s.turned(angle, () => {
    s.box('trim', [0, y, r + size * 0.18], [size, size * 1.15, size * 0.5], size * 0.12);
    for (const x of [-1, 1])
      for (const v of [-0.26, 0.26])
        s.put(rotationZ(x * -Math.PI * 0.5, x * size * 0.48, y + v * size, r + size * 0.22), () => {
          s.lathe(
            'smooth',
            [
              [size * 0.05, 0],
              [size * 0.09, size * 0.07],
              [size * 0.12, size * 0.17],
            ],
            { sides: 14 },
          );
          s.lathe(
            'inside',
            [
              [size * 0.11, size * 0.17],
              [size * 0.03, size * 0.02],
              [0, size * 0.02],
            ],
            { sides: 14 },
          );
        });
  });
}

const rotationZ = (turn: number, x: number, y: number, z: number) =>
  new Matrix4().makeRotationZ(turn).setPosition(x, y, z);

/** The plug where the pad fills the tanks. */
function addFilling(s: Shape, r: number, angle: number, y: number): void {
  s.turned(angle, () => {
    s.box('steel', [0, y, r + 0.008], [0.3, 0.36, 0.03], 0.01);
    for (const [x, v, size, look] of [
      [-0.07, 0.08, 0.045, 'blue'],
      [0.075, 0.08, 0.036, 'red'],
      [-0.07, -0.08, 0.03, 'brass'],
      [0.03, -0.09, 0.022, 'dark'],
      [0.1, -0.08, 0.022, 'dark'],
    ] as const) {
      s.bar('dull', [x, y + v, r], [x, y + v, r + 0.05], size, 18);
      s.bar(look, [x, y + v, r + 0.045], [x, y + v, r + 0.062], size * 0.7, 16);
    }
  });
}

export interface TankOptions {
  readonly r: number;
  readonly length: number;
  /** 0 is the first stage, which stands on the pad. */
  readonly level: number;
  readonly stripes: 'none' | 'bands' | 'check' | 'long';
  readonly frost: number;
  readonly soot: number;
  /** How far the skirt hangs down over the engines. */
  readonly skirt: number;
  readonly sheet: DecalSheet;
}

/** The body of a stage from height 0 to its length: skirt, two tanks, the ribs between them, cables. */
export function addTank(s: Shape, d: DecalShape, options: TankOptions): void {
  const { r, length, level, stripes, skirt, sheet } = options;
  const foot = Math.min(length * 0.16, r * 0.55);
  const head = Math.min(length * 0.08, 0.22);
  const top = length - head;
  // The upper tank holds the oxygen, which is far colder and gets the frost.
  const gap = foot + (top - foot) * 0.36;
  const ribs = Math.min(0.34, length * 0.09);
  const cold = { from: gap + ribs, to: top - 0.04 };
  const band = Math.min(0.42, (cold.to - cold.from) * 0.12);
  // Ice would eat the stripes, so it ends below them.
  const ice =
    cold.to -
    (stripes === 'bands' ? band * 2.6 : stripes === 'check' && level === 0 ? band * 2.75 : 0);
  const coat: Coat = (y) => [
    options.frost *
      ramp(cold.from - 0.1, cold.from + 0.25, y) *
      (1 - ramp(ice - 0.35, ice + 0.02, y)),
    options.soot * (1 - ramp(-skirt, length * 0.42, y)) ** 1.6,
  ];
  const wall = (look: LookName, from: number, to: number) => {
    s.lathe(
      look,
      [
        [r, from],
        [r, to],
      ],
      { every: 0.55, coat },
    );
  };
  // Engine bay.
  s.lathe(
    'trim',
    [
      [r - 0.03, 0],
      [r - 0.03, -skirt],
      [r + 0.02, -skirt],
      [r + 0.02, foot],
      [r - 0.002, foot + 0.02],
    ],
    { every: 0.25, coat, bevel: 0.008 },
  );
  for (const y of [-skirt + 0.06, foot * 0.25])
    s.lathe(
      'dull',
      [
        [r + 0.018, y - 0.03],
        [r + 0.034, y - 0.026],
        [r + 0.034, y + 0.026],
        [r + 0.018, y + 0.03],
      ],
      { bevel: 0.005, coat },
    );
  s.bolts(Math.round(r * 30), r + 0.034, -skirt + 0.06, 0.009, true, 'steel');
  // Painted walls, cut where the stripes begin and end.
  const upper = [cold.from, cold.to] as const;
  wall('paint', foot + 0.018, gap);
  if (stripes === 'bands' && length > 1.4) {
    const y = cold.to - band * 0.5;
    wall('paint', upper[0], y - band * 2.05);
    wall('trim', y - band * 2.05, y - band * 1.75);
    wall('paint', y - band * 1.75, y - band * 1.5);
    wall('accent', y - band * 1.5, y - band * 0.1);
    wall('paint', y - band * 0.1, top);
  } else if (stripes === 'check' && level === 0) {
    const y = cold.to - band * 0.3;
    wall('paint', upper[0], y - band * 2.4);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 2; j++)
        s.lathe(
          (i + j) % 2 ? 'trim' : 'paint',
          [
            [r, y - band * 1.2 * (2 - j)],
            [r, y - band * 1.2 * (1 - j)],
          ],
          { every: 0.55, from: (i / 8) * TURN, arc: TURN / 8, coat, bevel: 0 },
        );
    wall('paint', y, top);
  } else if (stripes === 'long') {
    const wide = 0.3;
    for (let i = 0; i < 4; i++) {
      const from = (i / 4) * TURN + Math.PI / 4 - wide / 2;
      s.lathe(
        'accent',
        [
          [r, upper[0]],
          [r, top],
        ],
        { every: 0.55, from, arc: wide, coat: (y) => [0, coat(y)[1]] },
      );
      s.lathe(
        'paint',
        [
          [r, upper[0]],
          [r, top],
        ],
        { every: 0.55, from: from + wide, arc: TURN / 4 - wide, coat },
      );
    }
  } else wall('paint', upper[0], top);
  // Between the tanks.
  s.lathe(
    'trim',
    [
      [r - 0.004, gap],
      [r - 0.004, gap + ribs],
    ],
    { every: 0.15, coat },
  );
  addRibs(s, 'trim', r, gap + 0.02, gap + ribs - 0.02);
  addJoint(s, r, gap);
  addJoint(s, r, gap + ribs);
  // The upper rim, open so that the next section sits in it.
  s.lathe(
    'trim',
    [
      [r + 0.001, top],
      [r + 0.012, top + 0.006],
      [r + 0.012, length - 0.02],
      [r + 0.012, length],
      [r - 0.05, length],
      [r - 0.05, top],
    ],
    { bevel: 0.006 },
  );
  s.bolts(Math.round(r * 24), r + 0.011, top + head * 0.5, 0.009, true, 'dull');
  // The round top of the tank with its manhole and valves.
  const dome: Corner[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2);
    dome.push([Math.cos(a) * (r - 0.05), top + Math.sin(a) * r * 0.38]);
  }
  s.lathe('silver', dome, { sides: 64 });
  const crown = top + r * 0.38;
  s.lathe(
    'steel',
    [
      [r * 0.24, crown - 0.04],
      [r * 0.24, crown + 0.03],
      [r * 0.2, crown + 0.045],
      [0, crown + 0.045],
    ],
    { bevel: 0.006, sides: 32 },
  );
  s.bolts(16, r * 0.215, crown + 0.04, 0.012);
  s.pipe(
    'steel',
    [
      [r * 0.1, crown + 0.03, 0],
      [r * 0.12, crown + 0.1, 0.02],
      [r * 0.4, crown + 0.06, 0.1],
      [r * 0.66, crown - 0.03, 0.12],
      [r * 0.86, top + 0.02, 0.1],
    ],
    0.024,
  );
  // What runs along the outside.
  addCables(s, r, foot * 0.35, top - 0.08, CABLES, 0.13 + r * 0.05);
  if (r > 0.8)
    s.turned(FEED, () => {
      const x = r + 0.05;
      s.pipe(
        'steel',
        [
          [0, cold.from + 0.18, r - 0.05],
          [0, cold.from + 0.12, x],
          [0, cold.from - 0.05, x],
          [0, (foot + gap) / 2, x],
          [0, foot * 0.5, x],
          [0, foot * 0.2, x],
          [0, foot * 0.1, r - 0.04],
        ],
        0.05,
        { sides: 16 },
      );
      for (const y of [gap - 0.25, (foot + gap) / 2, foot + 0.2])
        s.box('dull', [0, y, r + 0.03], [0.17, 0.045, 0.12], 0.01);
    });
  addHatch(s, r, 2.75, foot * 0.64, Math.min(0.32, r * 0.42), Math.min(0.3, foot * 0.46), 'trim');
  addHatch(s, r, 5.1, foot * 0.64, Math.min(0.2, r * 0.3), Math.min(0.2, foot * 0.4), 'dark');
  addHatch(s, r, 2.05, Math.min(gap - 0.35, foot + 0.55), 0.24, 0.34, 'paint');
  if (level === 0) addFilling(s, r, 5.12, foot + 0.35);
  for (const angle of [1.05, 1.05 + Math.PI])
    addThrusters(s, r, angle, top - 0.18, 0.17 + r * 0.06);
  // The name, the badge and the small marks.
  const open = [
    cold.from + 0.15,
    cold.to -
      (stripes === 'bands' ? band * 2.7 : stripes === 'check' && level === 0 ? band * 2.9 : 0.15),
  ] as const;
  const room = open[1] - open[0];
  if (level === 0 && sheet.nameShape && room > 0.6) {
    const wide = Math.min(r * 0.78, room / sheet.nameShape);
    const long = wide * sheet.nameShape;
    const part = (sheet.nameShape * 176) / 1024;
    for (const angle of [FRONT - 0.12, FRONT + Math.PI - 0.12])
      d.wrap('name', () => r, angle, open[1] - long / 2, wide, long, { up: true, part });
  }
  const badge = Math.min(r * 0.72, (gap - foot) * 0.62);
  const key = (['one', 'two', 'three'] as const)[level] ?? 'three';
  for (const angle of [FRONT - 0.12, FRONT + Math.PI - 0.12]) {
    if (level === 0) d.wrap('badge', () => r, angle, (foot + gap) / 2 + 0.03, badge, badge);
    else if (room > 0.3)
      d.wrap(
        'badge',
        () => r,
        angle,
        (open[0] + open[1]) / 2,
        Math.min(r * 0.8, room * 0.8),
        Math.min(r * 0.8, room * 0.8),
      );
  }
  d.wrap(
    key,
    () => r + 0.02,
    -0.62,
    foot * 0.55,
    Math.min(0.2, foot * 0.42),
    Math.min(0.25, foot * 0.52),
  );
  if (s.close) {
    for (const angle of [1.05, 1.05 + Math.PI])
      d.wrap('hazard', () => r + 0.002, angle, top - 0.36 - r * 0.05, 0.36, 0.036);
    d.wrap('plate', () => r, 5.12, foot + 0.68, 0.16, 0.08);
    d.wrap('arrow', () => r, 2.05, Math.min(gap - 0.35, foot + 0.55) + 0.29, 0.06, 0.09);
    if (room > 1.2)
      for (const a of [-0.95, 2.2, 3.9]) d.wrap('marks', () => r, a, open[0] + 0.1, 0.52, 0.113);
  }
}

/** The empty ring between two stages. It hides the upper engine and stays with the lower stage. */
export function addInterstage(
  s: Shape,
  d: DecalShape,
  r: number,
  next: number,
  length: number,
): void {
  const shoulder =
    Math.abs(next - r) > 0.01 ? Math.min(length * 0.62, Math.abs(next - r) * 2.4) : 0;
  const bend = length - shoulder - (shoulder ? 0.12 : 0);
  const skin: Corner[] = shoulder
    ? [
        [r, 0.02],
        [r, bend],
        [next, bend + shoulder],
        [next, length - 0.03],
      ]
    : [
        [r, 0.02],
        [r, length - 0.03],
      ];
  const inside = skin.toReversed().map(([a, y]): Corner => [a - 0.035, y]);
  s.lathe('trim', skin, { every: 0.55, bevel: 0.012 });
  s.lathe('dark', inside, { every: 0.4 });
  addJoint(s, r, 0.02);
  if (shoulder) {
    addJoint(s, r + 0.002, bend - 0.03, 'dull', 0.04);
    addJoint(s, next, bend + shoulder + 0.03, 'dull', 0.04);
  }
  // The gold line is where it breaks apart: a soft metal ring with a charge inside.
  s.lathe(
    'gold',
    [
      [next - 0.03, length - 0.045],
      [next + 0.012, length - 0.045],
      [next + 0.02, length - 0.032],
      [next + 0.02, length - 0.013],
      [next + 0.012, length],
      [next - 0.03, length],
    ],
    { bevel: 0.004 },
  );
  if (s.close) {
    s.ring(Math.round(next * 14), next + 0.012, length - 0.075, () => {
      s.box('steel', [0, 0, 0], [0.045, 0.05, 0.035], 0.006);
      s.bar('bright', [0, -0.03, 0.006], [0, 0.055, 0.006], 0.009, 8);
    });
    // Slots let the hot gas out when the upper engine starts.
    const at = Math.min(bend * 0.5, length * 0.42);
    s.ring(
      Math.round(r * 14),
      r,
      at,
      () => {
        s.box('scorched', [0, 0, 0], [0.09, Math.min(0.32, bend * 0.45), 0.012], 0.03);
        s.box(
          'dull',
          [0, Math.min(0.32, bend * 0.45) / 2 + 0.02, 0.004],
          [0.12, 0.02, 0.02],
          0.004,
        );
      },
      0.2,
    );
    // Springs push the two stages apart.
    s.ring(6, Math.min(r, next) - 0.085, length - 0.2, () => {
      s.bar('steel', [0, -0.2, 0], [0, 0.17, 0], 0.028, 14);
      s.bar('brass', [0, 0.16, 0], [0, 0.2, 0], 0.036, 14);
    });
  }
  d.wrap('hazard', () => next + 0.002, -0.62, length - 0.14, 0.46, 0.046);
  d.wrap('hazard', () => next + 0.002, -0.62 + Math.PI, length - 0.14, 0.46, 0.046);
}
