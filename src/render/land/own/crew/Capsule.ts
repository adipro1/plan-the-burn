import { Group, Matrix4 } from 'three';
import { CAPSULE, HULLS } from '../../../../data/company/capsules.ts';
import type { CapsuleDesign } from '../../../../game/company/rocket/capsule.ts';
import type { Yard } from '../../../moon/craft.ts';
import type { DecalShape } from '../../../rocket/decals.ts';
import type { Corner, Shape, Spot } from '../../../rocket/Shape.ts';

/** The measures of a capsule, from the middle of the rim of its shield, m. */
export interface CapsuleSize {
  /** Half its width. */
  readonly r: number;
  /** Where its wall begins and ends, and the top of the can with the parachutes. */
  readonly foot: number;
  readonly neck: number;
  readonly roof: number;
  readonly lid: number;
}
export function sizeOfCapsule(seats: CapsuleDesign['seats']): CapsuleSize {
  const r = HULLS[seats].width / 2;
  // For three it is wider, but nobody is taller in it.
  const high = seats === 1 ? 1.42 : 1.12;
  return { r, foot: 0.13, neck: 0.13 + r * high, roof: r * 0.4, lid: 0.13 + r * high + r * 0.42 };
}
/** Half the width of the wall at a height. */
export const wallOf =
  ({ r, foot, neck, roof }: CapsuleSize) =>
  (y: number) =>
    r - 0.015 + ((roof - r + 0.015) * (y - foot)) / (neck - foot);

/** The part of the wall that can be taken away: its middle, and half its width, rad. */
const DOOR = { at: 0, half: 0.92 } as const;
/** Everything that the wall carries, by its angle. */
const HATCH = Math.PI * 0.75;
const PANES = [-0.5, 0.5, 1.45] as const;
const FULL = Math.PI * 2;

const smut =
  (from: number, to: number, top: number, burnt: boolean) =>
  (y: number): readonly [number, number] => [
    0,
    burnt ? from + (to - from) * Math.min(1, Math.max(0, y / top)) : 0,
  ];

/** A bowl of blocks. `deep` is how thick it is, m, drawn four times as thick as it is. */
function addShield(s: Shape, { r }: CapsuleSize, deep: number, burnt: boolean): void {
  const bowl = 0.2 * r;
  const outside = (a: number) => -bowl + (a / r) ** 2 * bowl * 0.86;
  const under: Corner[] = [];
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * r * 0.965;
    under.push([a, outside(a) - deep]);
  }
  under.push([r * 0.992, -0.045 - deep * 0.5], [r, 0.0], [r, 0.05]);
  s.lathe(burnt ? 'scorched' : 'shield', under, { bevel: 0.02, every: 0.06 });
  if (burnt) return;
  for (const [ring, count] of [
    [0.16, 6],
    [0.38, 12],
    [0.62, 20],
  ] as const) {
    const at = (a: number) => outside(a) - deep - 0.003;
    s.ring(count, 0, 0, () => {
      s.along([0, at(ring * r), ring * r], [0, at((ring + 0.2) * r), (ring + 0.2) * r], (long) => {
        s.box('scorched', [0, long / 2, 0], [0.007, long, 0.006], 0);
      });
    });
  }
}

/** One of the rows of tiles between two heights, over a part of the circle. */
function addWall(s: Shape, size: CapsuleSize, from: number, arc: number, burnt: boolean): void {
  const wall = wallOf(size);
  const { foot, neck } = size;
  const rows = 8;
  const step = (neck - foot) / rows;
  for (let i = 0; i < rows; i++) {
    const [a, b] = [foot + i * step, foot + (i + 1) * step];
    s.lathe(
      i < 2 ? 'trim' : i === rows - 2 ? 'accent' : 'paint',
      [
        [wall(a) - 0.014, a],
        [wall(a), a + 0.004],
        [wall(b), b - 0.004],
        [wall(b) - 0.014, b],
      ],
      { from, arc, bevel: 0.004, around: 5, every: 0.09, coat: smut(1.02, 0.36, neck, burnt) },
    );
    const count = Math.round(wall(a) * 15 * (arc / FULL));
    for (let k = 0; k < count; k++)
      s.turned(from + ((k + (i % 2) * 0.5) / count) * arc, () => {
        s.along([0, a + 0.012, wall(a) - 0.0005], [0, b - 0.012, wall(b) - 0.0005], (long) => {
          s.box('scorched', [0, long / 2, 0], [0.005, long, 0.003], 0);
        });
      });
  }
  // The inside of the wall is lined.
  s.lathe(
    'lining',
    [
      [wall(neck) - 0.06, neck],
      [wall(foot) - 0.06, foot],
    ],
    { from, arc, every: 0.2 },
  );
}

const onWall = (s: Shape, size: CapsuleSize) => {
  const wall = wallOf(size);
  const lean = Math.atan2(size.r - size.roof, size.neck - size.foot);
  return (angle: number, share: number, make: () => void) => {
    const y = size.foot + (size.neck - size.foot) * share;
    s.turned(angle, () => {
      s.along([0, y, wall(y)], [0, y + Math.cos(lean), wall(y) - Math.sin(lean)], make);
    });
  };
};

function addPane(s: Shape, on: ReturnType<typeof onWall>, angle: number, r: number): void {
  on(angle, 0.5, () => {
    const pane = 0.135 * Math.min(1.25, r);
    s.bar('dull', [0, 0, -0.03], [0, 0, 0.02], pane * 1.55, 44, 0.008);
    s.bar('steel', [0, 0, -0.03], [0, 0, 0.032], pane * 1.36, 44, 0.01);
    s.bar('glass', [0, 0, -0.05], [0, 0, 0.037], pane, 40, 0.008);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * FULL;
      const [x, y] = [Math.sin(a) * pane * 1.19, Math.cos(a) * pane * 1.19];
      s.bar('bright', [x, y, 0.026], [x, y, 0.038], 0.008, 8, 0.002);
    }
  });
}

/** Handles, small nozzles, the hatch and the windows that do not sit in the front. */
function addOutside(s: Shape, d: DecalShape, size: CapsuleSize, windows: number, burnt: boolean) {
  const { r, foot, neck } = size;
  const on = onWall(s, size);
  on(HATCH, 0.46, () => {
    const [w, h] = [0.52, 0.62];
    s.box('dull', [0, 0, 0], [w + 0.06, h + 0.06, 0.024], 0.05);
    s.box(burnt ? 'trim' : 'white', [0, 0, 0.016], [w, h, 0.024], 0.045);
    s.box('steel', [w * 0.32, -0.03, 0.04], [0.032, 0.2, 0.026], 0.008);
    s.box('red', [w * 0.32, 0.1, 0.044], [0.04, 0.04, 0.022], 0.008);
    for (const v of [-0.2, 0.2]) {
      s.box('steel', [-w * 0.5, v, 0.026], [0.08, 0.075, 0.04], 0.009);
      s.bar('bright', [-w * 0.54, v - 0.05, 0.042], [-w * 0.54, v + 0.05, 0.042], 0.014, 14);
    }
  });
  for (const angle of PANES.slice(2, windows)) addPane(s, on, angle, r);
  for (let i = 0; i < 4; i++)
    on(1.15 + (i * Math.PI) / 2, 0.16, () => {
      s.box('dull', [0, 0, 0.006], [0.22, 0.14, 0.036], 0.012);
      for (const x of [-0.052, 0.052]) {
        s.bar('steel', [x, 0, 0.014], [x, 0, 0.042], 0.036, 20, 0.004);
        s.bar('scorched', [x, 0, 0.014], [x, 0, 0.0445], 0.027, 18, 0);
      }
    });
  for (const angle of [1.1, 3.3, 5.2])
    on(angle, 0.9, () => {
      s.pipe(
        'steel',
        [
          [-0.1, 0, 0],
          [-0.095, 0, 0.055],
          [0.095, 0, 0.055],
          [0.1, 0, 0],
        ],
        0.011,
        { sides: 10 },
      );
    });
  d.wrap('badge', wallOf(size), HATCH + 1.15, foot + (neck - foot) * 0.52, r * 0.42, r * 0.42);
}

/** The lower rim, and everything that holds the shield to the wall. */
function addRim(s: Shape, { r, foot }: CapsuleSize, burnt: boolean): void {
  s.lathe(
    burnt ? 'dark' : 'steel',
    [
      [r - 0.006, 0.05],
      [r + 0.01, 0.056],
      [r + 0.01, 0.1],
      [r - 0.014, foot],
    ],
    { bevel: 0.005 },
  );
  s.bolts(44, r + 0.008, 0.079, 0.011, true, burnt ? 'dark' : 'bright');
}

/** The can of the parachutes. With a spare one it has two bags in it. */
function addLid(s: Shape, { roof, neck, lid }: CapsuleSize, spare: boolean, burnt: boolean): void {
  const coat = smut(0.9, 0.4, lid, burnt);
  s.lathe(
    'dull',
    [
      [roof - 0.012, neck],
      [roof + 0.018, neck + 0.008],
      [roof + 0.018, neck + 0.045],
      [roof - 0.03, neck + 0.055],
    ],
    { bevel: 0.006, coat },
  );
  s.lathe(
    'white',
    [
      [roof - 0.034, neck + 0.05],
      [roof - 0.055, lid - 0.05],
      [roof - 0.1, lid - 0.018],
      [0, lid],
    ],
    { bevel: 0.016, every: 0.07, coat },
  );
  s.ring(spare ? 4 : 2, 0, 0, () => {
    s.box(
      'dark',
      [0, neck + (lid - neck) * 0.5, roof - 0.04],
      [0.075, lid - neck - 0.12, 0.02],
      0.006,
    );
    s.box(burnt ? 'dull' : 'red', [0, neck + 0.09, roof - 0.022], [0.09, 0.045, 0.022], 0.006);
  });
  s.bolts(18, roof - 0.12, lid - 0.018, 0.014);
}

/** Somebody who lies on their back in a couch, with their knees up. The head is at -x. */
function addCouch(s: Shape, z: number, floor: number, long: number): void {
  s.put(new Matrix4().makeScale(long, long, 1).setPosition(0, floor, z), () => {
    // The shell of the couch is formed like a chair that has fallen over.
    s.box('carbon', [-0.18, 0.05, 0], [1.06, 0.05, 0.46], 0.02);
    s.along([0.3, 0.06, 0], [0.52, 0.46, 0], (l) =>
      s.box('carbon', [0, l / 2, 0], [0.44, l, 0.05], 0.02),
    );
    s.box('lining', [-0.16, 0.1, 0], [0.9, 0.07, 0.4], 0.03);
    for (const side of [-1, 1]) s.box('dull', [-0.1, 0.13, side * 0.22], [0.8, 0.07, 0.035], 0.012);
    const orange = () => [0.78, 0.2, 0.04] as const;
    const soft = { soft: true, tint: orange, sides: 32 } as const;
    // Body, thighs, shins and arms in an orange suit.
    s.along([0.24, 0.22, 0], [-0.36, 0.25, 0], (l) =>
      s.lathe(
        'lining',
        [
          [0, 0],
          [0.13, 0.03],
          [0.155, 0.14],
          [0.165, l * 0.7],
          [0.12, l * 0.96],
          [0.06, l],
        ],
        soft,
      ),
    );
    const sleeve = (from: Spot, to: Spot, a: number, b: number) =>
      s.along(from, to, (l) =>
        s.lathe(
          'lining',
          [
            [0, -a * 0.7],
            [a * 0.8, -a * 0.35],
            [a, a * 0.2],
            [b, l - b * 0.2],
            [b * 0.8, l + b * 0.35],
            [0, l + b * 0.7],
          ],
          soft,
        ),
      );
    for (const side of [-1, 1]) {
      const w = side * 0.1;
      sleeve([0.2, 0.22, w], [0.48, 0.6, w * 1.1], 0.088, 0.075);
      sleeve([0.5, 0.6, w * 1.1], [0.72, 0.28, w], 0.07, 0.058);
      s.box('dark', [0.76, 0.22, w], [0.12, 0.2, 0.1], 0.03);
      sleeve([-0.26, 0.26, side * 0.2], [-0.06, 0.24, side * 0.25], 0.062, 0.052);
      sleeve([-0.04, 0.24, side * 0.25], [0.16, 0.36, side * 0.17], 0.05, 0.043);
      s.box('white', [0.21, 0.385, side * 0.16], [0.1, 0.06, 0.08], 0.022);
      s.pipe(
        'dark',
        [
          [-0.34, 0.33, side * 0.09],
          [-0.18, 0.418, side * 0.08],
          [0.05, 0.38, side * 0.03],
        ],
        0.016,
        { sides: 8 },
      );
    }
    s.bar('steel', [0.06, 0.37, 0], [0.06, 0.41, 0], 0.045, 24, 0.006);
    // The helmet, with its visor up to the top.
    s.along([-0.38, 0.25, 0], [-0.64, 0.27, 0], () => {
      s.lathe(
        'steel',
        [
          [0.1, 0],
          [0.115, 0.01],
          [0.115, 0.035],
          [0.1, 0.045],
        ],
        { sides: 36 },
      );
      s.at(0, 0.17, 0, () => {
        s.lathe('white', ball(0.15), { sides: 44, soft: true });
      });
    });
    s.put(new Matrix4().makeTranslation(-0.545, 0.3, 0), () => {
      s.lathe('glass', ball(0.139), { sides: 36, soft: true });
    });
  });
}
const ball = (r: number): Corner[] =>
  Array.from({ length: 15 }, (_, i): Corner => {
    const a = (i / 14) * Math.PI - Math.PI / 2;
    return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r];
  });

/** The floor, the couches, the switches over them, and one bottle for each day of air. */
function addInside(s: Shape, size: CapsuleSize, { seats, air }: CapsuleDesign): void {
  const { r, foot, neck } = size;
  const wall = wallOf(size);
  const floor = foot + 0.05;
  s.lathe(
    'dull',
    [
      [wall(floor) - 0.07, floor - 0.04],
      [wall(floor) - 0.07, floor],
      [0, floor],
    ],
    { bevel: 0.004 },
  );
  const long = seats === 1 ? 0.93 : 1.02;
  for (const z of seats === 1 ? [0.12] : [0.62, 0.04, -0.54])
    addCouch(s, z, floor + 0.05, long * (seats === 3 && z !== 0.04 ? 0.94 : 1));
  // The wall with the switches hangs over their knees.
  const high = floor + (neck - floor) * 0.72;
  const wide = wall(high) * 0.95;
  s.put(new Matrix4().makeRotationZ(-0.42).setPosition(0.14 * r, high, -0.05), () => {
    s.box('dark', [0, 0, 0], [0.05, 0.34, wide * 1.15], 0.015);
    s.box('panel', [-0.028, 0, 0], [0.012, 0.3, wide * 1.08], 0.004);
    for (const z of [-0.3, 0.02, 0.34])
      s.box('sky', [-0.036, 0.05, z * wide], [0.006, 0.11, 0.19 * wide], 0.002);
    for (let i = 0; i < 9; i++)
      for (const y of [-0.06, -0.1])
        s.bar(
          i % 4 === 1 ? 'red' : 'bright',
          [-0.034, y, (i / 8 - 0.5) * wide * 0.95],
          [-0.052, y + 0.006, (i / 8 - 0.5) * wide * 0.95],
          0.008,
          8,
          0.002,
        );
  });
  // Bottles along the back wall over the couches, the first ones in the middle.
  const most = Math.ceil(CAPSULE.air.most / 2);
  const tall = seats === 1 ? 0.3 : 0.36;
  for (let i = 0; i < air; i++) {
    const row = Math.floor(i / most);
    const k = i % most;
    const y = floor + (neck - floor) * 0.42 + row * (tall + 0.05);
    const out = wall(y + tall) - 0.13;
    const a = Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (0.145 / out);
    s.at(Math.sin(a) * out, y, Math.cos(a) * out, () => {
      s.put(new Matrix4().makeScale(0.92, tall / 0.36, 0.92), () => {
        s.lathe(
          'sky',
          [
            [0, 0],
            [0.05, 0.012],
            [0.066, 0.05],
            [0.066, 0.27],
            [0.045, 0.315],
            [0.018, 0.33],
          ],
          { sides: 26, bevel: 0.006 },
        );
        s.bar('steel', [0, 0.32, 0], [0, 0.365, 0], 0.016, 12);
        s.lathe(
          'white',
          [
            [0.0665, 0.15],
            [0.0695, 0.154],
            [0.0695, 0.2],
            [0.0665, 0.204],
          ],
          { sides: 26, bevel: 0.002 },
        );
      });
    });
  }
}

/** The two wings of solar cells. They only unfold when the rocket is gone. */
function addWings(s: Shape, { r }: CapsuleSize): void {
  for (const side of [-1, 1]) {
    const y = -0.52 * r;
    s.bar('steel', [side * r * 0.9, y, 0], [side * r * 1.16, y, 0], 0.022, 14);
    s.box('dull', [side * r * 1.86, y, 0], [1.42 * r, 0.6 * r, 0.02], 0.005);
    for (let i = 0; i < 5; i++)
      for (const v of [-0.145, 0.145])
        s.box(
          'glass',
          [side * r * (1.3 + i * 0.28), y + v * r, 0],
          [0.265 * r, 0.275 * r, 0.03],
          0.004,
        );
  }
}

/** The part with the engine. It is thrown off after the last burn. */
function addService(s: Shape, { r }: CapsuleSize): void {
  const low = -0.2 * r;
  const deep = low - 0.72 * r;
  s.lathe(
    'silver',
    [
      [0, deep],
      [r * 0.72, deep],
      [r * 0.93, deep + 0.16 * r],
      [r * 0.93, -0.06],
    ],
    { bevel: 0.014, every: 0.08 },
  );
  for (const y of [-0.09, low - 0.1 * r, deep + 0.2 * r])
    s.lathe(
      'dull',
      [
        [r * 0.925, y],
        [r * 0.962, y + 0.006],
        [r * 0.962, y + 0.036],
        [r * 0.925, y + 0.042],
      ],
      { bevel: 0.004 },
    );
  s.lathe(
    'accent',
    [
      [r * 0.932, low - 0.2 * r],
      [r * 0.94, low - 0.2 * r + 0.004],
      [r * 0.94, low - 0.1 * r],
      [r * 0.932, low - 0.1 * r + 0.004],
    ],
    { bevel: 0.002 },
  );
  s.ring(
    4,
    0,
    0,
    () => {
      s.box('dull', [0, low - 0.32 * r, r * 0.945], [0.2, 0.2, 0.05], 0.012);
      for (const [x, y] of [
        [-0.055, 0],
        [0.055, 0],
        [0, 0.055],
        [0, -0.055],
      ] as const)
        s.bar(
          'dark',
          [x, low - 0.32 * r + y, r * 0.97],
          [x * 1.5, low - 0.32 * r + y * 1.5, r * 0.97 + 0.045],
          0.022,
          14,
          0.003,
        );
    },
    0.5,
  );
  s.lathe(
    'smooth',
    [
      [0.05 * r, deep - 0.02],
      [0.14 * r, deep - 0.16 * r],
      [0.21 * r, deep - 0.34 * r],
      [0.22 * r, deep - 0.34 * r],
      [0.15 * r, deep - 0.16 * r],
      [0.07 * r, deep - 0.03],
      [0.05 * r, deep + 0.05],
    ],
    { bevel: 0.004, sides: 52 },
  );
}

/** The height of the tower over the rim of the shield, m. */
export const towerTop = (size: CapsuleSize) => size.lid + size.r * 2.5;
/** Where the fire of the escape rocket comes out, m over the lid. */
export const TOWER_FIRE = 1.02;

/** A lattice with three legs and a rocket on top that pulls. */
function addTower(s: Shape, d: DecalShape, size: CapsuleSize): void {
  const { r, roof, neck, lid } = size;
  const [low, high] = [neck + 0.05, lid + r * 1.02];
  const [wide, slim] = [roof + 0.02, r * 0.17];
  const leg = (k: number, y: number): Spot => {
    const a = (k / 3) * FULL + 0.5;
    const w = wide + ((slim - wide) * (y - low)) / (high - low);
    return [Math.sin(a) * w, y, Math.cos(a) * w];
  };
  const steps = 5;
  const rise = (high - low) / steps;
  for (let k = 0; k < 3; k++) {
    s.bar('red', leg(k, low), leg(k, high), 0.024 * r + 0.006, 14);
    for (let i = 0; i < steps; i++) {
      s.bar('red', leg(k, low + i * rise), leg(k + 1, low + (i + 1) * rise), 0.011 * r + 0.003, 10);
      s.bar(
        'red',
        leg(k, low + (i + 1) * rise),
        leg(k + 1, low + (i + 1) * rise),
        0.011 * r + 0.003,
        10,
      );
    }
    s.at(...leg(k, low), () => s.box('steel', [0, -0.01, 0], [0.09, 0.07, 0.09], 0.012));
  }
  // The rocket, its four nozzles that look aside, and the point that steers.
  const top = towerTop(size);
  const w = r * 0.185;
  s.lathe(
    'white',
    [
      [0, high],
      [w * 0.9, high],
      [w, high + 0.03],
      [w, top - 0.5 * r],
      [w * 0.62, top - 0.24 * r],
      [w * 0.5, top - 0.2 * r],
    ],
    { bevel: 0.008, sides: 56 },
  );
  s.lathe('accent', [
    [w + 0.001, high + 0.62 * r],
    [w + 0.006, high + 0.625 * r],
    [w + 0.006, high + 0.72 * r],
    [w + 0.001, high + 0.725 * r],
  ]);
  s.lathe(
    'red',
    [
      [w * 0.5, top - 0.2 * r],
      [w * 0.42, top - 0.1 * r],
      [w * 0.12, top],
      [0, top + 0.01],
    ],
    { bevel: 0.006, sides: 40 },
  );
  s.ring(
    4,
    0,
    high + 0.08,
    () => {
      s.along([0, 0.1, w * 0.7], [0, -0.16 * r - 0.03, w + 0.17 * r], (l) => {
        s.lathe(
          'dark',
          [
            [0.03 * r + 0.01, 0],
            [0.04 * r + 0.01, l * 0.4],
            [0.085 * r + 0.01, l],
            [0.075 * r + 0.008, l],
            [0.03 * r, l * 0.4],
          ],
          { sides: 30, bevel: 0.003 },
        );
      });
    },
    0.5,
  );
  d.wrap('badge', () => w + 0.002, 0.2, high + 1.0 * r, w * 0.9, w * 0.9);
}

/** A bag with a folded parachute, for the view under the lid. */
function addBags(s: Shape, { roof, neck }: CapsuleSize, spare: boolean): void {
  const bag = (look: 'white' | 'red', x: number, w: number) => {
    const h = 0.26 * (roof / 0.38);
    s.box(
      look === 'white' ? 'lining' : look,
      [x, neck + 0.05 + h / 2, 0],
      [w, h, roof * 1.15],
      0.05,
    );
    for (const z of [-0.5, 0, 0.5])
      s.box('dark', [x, neck + 0.05 + h / 2, z * roof * 0.8], [w + 0.012, h + 0.012, 0.03], 0.006);
    s.bar('steel', [x, neck + 0.05 + h, 0], [x, neck + 0.09 + h, 0], 0.03, 16);
  };
  if (spare) {
    bag('white', -roof * 0.4, roof * 0.68);
    bag('red', roof * 0.4, roof * 0.68);
  } else bag('white', 0, roof * 0.95);
}

/** One part of the capsule that the player can choose. The same key is the same shape. */
export interface CapsulePiece {
  readonly name:
    'shield' | 'wall' | 'door' | 'lid' | 'bags' | 'inside' | 'tower' | 'service' | 'wings';
  readonly key: string;
  readonly make: (s: Shape, d: DecalShape) => void;
}

/** The parts of a new capsule, each on its own. */
export function piecesOf(design: CapsuleDesign): CapsulePiece[] {
  const size = sizeOfCapsule(design.seats);
  const { seats, windows, escape, spare, shield, air } = design;
  // In the picture a few millimetres are nothing, so they are drawn four times as thick.
  const deep = (shield / 1000) * 4;
  const front = DOOR.at - DOOR.half;
  const wide = DOOR.half * 2;
  const piece = (
    name: CapsulePiece['name'],
    of: string | number | boolean,
    make: CapsulePiece['make'],
  ): CapsulePiece => ({ name, key: `${name}-${seats}-${String(of)}`, make });
  return [
    piece('shield', shield, (s) => addShield(s, size, deep, false)),
    piece('wall', windows > 2, (s, d) => {
      addRim(s, size, false);
      addWall(s, size, front + wide, FULL - wide, false);
      addOutside(s, d, size, windows, false);
    }),
    piece('door', Math.min(2, windows), (s) => {
      addWall(s, size, front, wide, false);
      addPanes(s, size, windows);
    }),
    piece('lid', spare, (s) => addLid(s, size, spare, false)),
    piece('bags', spare, (s) => addBags(s, size, spare)),
    piece('inside', air, (s) => addInside(s, size, design)),
    piece('service', '', (s) => addService(s, size)),
    piece('wings', '', (s) => addWings(s, size)),
    ...(escape ? [piece('tower', '', (s, d) => addTower(s, d, size))] : []),
  ];
}
/** One window looks straight ahead. Two share the front. */
function addPanes(s: Shape, size: CapsuleSize, windows: number): void {
  const on = onWall(s, size);
  for (const angle of windows === 1 ? [0] : PANES.slice(0, 2)) addPane(s, on, angle, size.r);
}
/** The post on which the front swings open, seen from above, m. */
export const hingeOf = (size: CapsuleSize) =>
  [
    Math.sin(DOOR.at - DOOR.half) * size.r * 0.78,
    Math.cos(DOOR.at - DOOR.half) * size.r * 0.78,
  ] as const;

/** What of the capsule can be seen on its own in a film. */
export interface CrewCapsule {
  /** All of it. The origin is the middle of the rim of the shield, and the shield looks down. */
  readonly body: Group;
  readonly fresh: Group;
  readonly burnt: Group;
  readonly service: Group;
  /** Its solar cells, which hang on the service part. */
  readonly wings: Group;
  /** How far below the origin its engine ends, m. */
  readonly low: number;
  readonly tower: Group;
  readonly size: CapsuleSize;
}

/** Puts a capsule together for a film: nothing inside, and all of the outside in one piece. */
export function buildCrewCapsule(yard: Yard, design: CapsuleDesign): CrewCapsule {
  const size = sizeOfCapsule(design.seats);
  const pieces = piecesOf(design);
  const cook = (...names: readonly CapsulePiece['name'][]) => {
    const some = pieces.filter(({ name }) => names.includes(name));
    if (some.length === 0) return new Group();
    return yard.make((s, d) => some.forEach(({ make }) => make(s, d)), 0.012, 0.85);
  };
  const body = new Group();
  const fresh = cook('shield', 'wall', 'door', 'lid');
  const service = cook('service');
  const wings = cook('wings');
  service.add(wings);
  const tower = cook('tower');
  const burnt = yard.make(
    (s, d) => {
      addShield(s, size, 0.02, true);
      addRim(s, size, true);
      addWall(s, size, 0, FULL, true);
      addOutside(s, d, size, design.windows, true);
      addPanes(s, size, design.windows);
      addLid(s, size, design.spare, true);
    },
    0.012,
    0.85,
  );
  burnt.visible = false;
  body.add(fresh, burnt, service, tower);
  return { body, fresh, burnt, service, wings, tower, size, low: 1.26 * size.r };
}
