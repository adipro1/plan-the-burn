import { Matrix4 } from 'three';
import type { Armour, ShipTool } from '../../../game/company/europa/ship.ts';
import type { DecalShape } from '../../rocket/decals.ts';
import type { LookName } from '../../rocket/looks.ts';
import type { Corner, Shape, Spot } from '../../rocket/Shape.ts';

/**
 * The pieces of the big ship, each drawn into a shape. Lengths in m, +x is ahead, the cells look at
 * +y, and the tools look down at -y.
 */

const down = (outline: readonly Corner[]): Corner[] => outline.toReversed();
/** What is turned on a lathe lies along the flight, with its upper end ahead. */
const AHEAD = new Matrix4().makeRotationZ(-Math.PI / 2);
const BELOW = new Matrix4().makeRotationX(Math.PI);

const ball = (r: number, flat = 1): Corner[] =>
  Array.from({ length: 17 }, (_, i): Corner => {
    const a = (i / 16) * Math.PI - Math.PI / 2;
    return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r * flat];
  });

/** The mouth of the engine of the ship, and the one of the large tank: where, and how wide. */
export const NOZZLES = { ship: { x: -3.55, r: 0.46 }, tank: { x: -16.2, r: 1.15 } } as const;
/** The middle of its name on the tank. */
export const NAME = -9.4;
/** Where the tank holds on to the ship. */
export const JOINT = -3.2;
/** The box of steel around the electronics. */
const VAULT = { x: 1.05, wide: 1.5, high: 1.9 } as const;

function bell(s: Shape, x: number, r: number, long: number): void {
  s.put(AHEAD, () => {
    const wall: Corner[] = Array.from({ length: 12 }, (_, i): Corner => {
      const t = i / 11;
      return [r * (0.22 + 0.78 * Math.sqrt(1 - t) * (1 - 0.16 * t)), x + t * long];
    });
    s.lathe('bell', wall, { sides: 56, bevel: 0.004 });
    s.lathe('inside', down(wall.map(([w, y]): Corner => [w - 0.012, y + 0.002])), { sides: 56 });
    s.lathe(
      'bright',
      [
        [r - 0.014, x - 0.008],
        [r + 0.02, x],
        [r + 0.02, x + 0.035],
        [r - 0.01, x + 0.04],
      ],
      { sides: 56 },
    );
    for (const t of [0.3, 0.55])
      s.lathe(
        'dull',
        [
          [r * (0.24 + 0.78 * Math.sqrt(1 - t) * (1 - 0.16 * t)) - 0.01, x + t * long - 0.02],
          [r * (0.25 + 0.78 * Math.sqrt(1 - t) * (1 - 0.16 * t)) + 0.018, x + t * long],
          [r * (0.23 + 0.78 * Math.sqrt(1 - t) * (1 - 0.16 * t)) - 0.01, x + t * long + 0.02],
        ],
        { sides: 48 },
      );
    s.lathe(
      'smooth',
      [
        [r * 0.26, x + long * 0.94],
        [r * 0.42, x + long * 1.02],
        [r * 0.42, x + long * 1.28],
        [0, x + long * 1.3],
      ],
      { sides: 32 },
    );
  });
}

/** Four small nozzles on an arm, at the corners. */
function jets(s: Shape, at: Spot, out: number): void {
  s.at(...at, () => {
    s.put(new Matrix4().makeRotationX(out), () => {
      s.bar('dull', [0, 0, -0.34], [0, 0, 0], 0.035, 12);
      s.box('white', [0, 0, 0.06], [0.2, 0.2, 0.16], 0.014);
      for (const [x, y] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const)
        s.along([x * 0.1, y * 0.1, 0.06], [x * 0.25, y * 0.25, 0.06], (long) => {
          s.lathe(
            'smooth',
            [
              [0.022, 0],
              [0.062, long],
              [0.05, long],
              [0.014, 0],
            ],
            { sides: 18, bevel: 0.002 },
          );
        });
    });
  });
}

/** Foil that is held by tape and buttons, as on every real ship. */
function blanket(s: Shape, look: LookName, at: Spot, size: Spot, lines: number): void {
  s.box(look, at, size, 0.035);
  const [x, y, z] = at;
  const [w, h, d] = size;
  for (let i = 1; i < lines; i++) {
    const on = x - w / 2 + (w * i) / lines;
    for (const side of [-1, 1]) {
      s.box('dull', [on, y, z + side * (d / 2 + 0.002)], [0.022, h * 0.96, 0.008], 0.002);
      s.box('dull', [on, y + side * (h / 2 + 0.002), z], [0.022, 0.008, d * 0.96], 0.002);
    }
  }
}

/** The body from the engine to the nose, without the vault and the tools. */
export function addBody(s: Shape, d: DecalShape): void {
  bell(s, NOZZLES.ship.x, NOZZLES.ship.r, 0.78);
  s.put(AHEAD, () => {
    // The ring that the tank holds on to, and the shield behind the tanks.
    s.lathe(
      'dull',
      [
        [0.98, -2.86],
        [1.16, -2.84],
        [1.16, -2.7],
        [1.02, -2.64],
        [0.94, -2.64],
      ],
      { sides: 72, bevel: 0.01 },
    );
    s.bolts(30, 1.1, -2.69, 0.016);
    s.lathe(
      'silver',
      [
        [0.3, -2.78],
        [0.96, -2.74],
        [1.0, -2.62],
        [0.96, -2.56],
      ],
      { sides: 64, bevel: 0.02 },
    );
    // The long round body: fuel, in gold foil, with rings that carry everything else.
    s.lathe(
      'foil',
      [
        [0, -2.6],
        [0.84, -2.58],
        [0.96, -2.42],
        [0.96, 0.2],
        [0, 0.22],
      ],
      { sides: 72, bevel: 0.03, every: 0.16 },
    );
    for (const y of [-2.34, -1.5, -0.66, 0.16])
      s.lathe(
        'white',
        [
          [0.95, y - 0.06],
          [1.01, y - 0.05],
          [1.01, y + 0.05],
          [0.95, y + 0.06],
        ],
        { sides: 72, bevel: 0.008 },
      );
    d.wrap('badge', () => 1.012, 0, -1.08, 0.66, 0.66);
    d.wrap('badge', () => 1.012, Math.PI, -1.08, 0.66, 0.66);
  });
  // Two long tanks for the gas that pushes, in silver, below and above.
  for (const [y, z] of [
    [0.86, 0.86],
    [0.86, -0.86],
    [-0.86, 0.86],
    [-0.86, -0.86],
  ] as const) {
    s.put(AHEAD, () => {
      s.at(-y, -1.08, z, () => {
        const top = ball(0.27)
          .slice(8)
          .map(([r, h]): Corner => [r, h + 0.52]);
        const low = ball(0.27)
          .slice(0, 9)
          .map(([r, h]): Corner => [r, h - 0.52]);
        s.lathe('silver', [...low, ...top], { sides: 36, soft: true });
        for (const h of [-0.44, 0.44])
          s.lathe(
            'dull',
            [
              [0.264, h - 0.03],
              [0.288, h - 0.025],
              [0.288, h + 0.025],
              [0.264, h + 0.03],
            ],
            { sides: 36 },
          );
      });
    });
    jets(s, [-2.34, y * 1.16, z * 1.16], -Math.atan2(y, z));
    jets(s, [0.1, y * 1.16, z * 1.16], -Math.atan2(y, z));
    // A rail from ring to ring, with a cable on it.
    s.bar('dull', [-2.34, y * 0.66, z * 1.02], [0.16, y * 0.66, z * 1.02], 0.026, 10);
    s.pipe(
      'copper',
      [
        [-2.2, y * 0.58, z * 1.07],
        [-1.4, y * 0.6, z * 1.09],
        [-0.5, y * 0.56, z * 1.07],
        [0.25, y * 0.6, z * 1.05],
      ],
      0.014,
      { sides: 7 },
    );
  }
  // White plates that throw the heat away, on both sides under the wings.
  for (const side of [-1, 1]) {
    s.box('white', [-1.08, -0.5, side * 1.0], [0.62, 0.34, 0.03], 0.01);
    for (let i = 0; i < 6; i++)
      s.box('dull', [-1.08, -0.62 + i * 0.05, side * 1.02], [0.56, 0.008, 0.012], 0.002);
    // The joint of the wing: a motor in a drum.
    s.bar('white', [-0.24, 0, side * 0.9], [-0.24, 0, side * 1.26], 0.3, 40, 0.02);
    s.bar('dull', [-0.24, 0, side * 1.24], [-0.24, 0, side * 1.36], 0.22, 36, 0.012);
    s.bar('accent', [-0.24, 0, side * 1.06], [-0.24, 0, side * 1.12], 0.306, 40, 0.004);
  }
  // The neck between the vault and the nose, and the white room of the radio.
  s.box('dull', [1.98, 0, 0], [0.3, 1.3, 1.3], 0.03);
  blanket(s, 'foil', [2.5, 0, 0], [0.86, 1.56, 1.56], 3);
  s.box('white', [2.96, 0, 0], [0.06, 1.62, 1.62], 0.014);
  for (const [y, z] of [
    [0.68, 0.68],
    [0.68, -0.68],
    [-0.68, 0.68],
    [-0.68, -0.68],
  ] as const)
    s.bar('bright', [2.98, y, z], [3.01, y, z], 0.035, 8, 0.004);
  s.box('foil', [2.985, 0.06, 0], [0.03, 0.5, 1.0], 0.012);
  for (const z of [-0.78, 0.78]) {
    s.box('white', [2.5, 0.1, z], [0.6, 0.86, 0.05], 0.014);
    for (let i = 0; i < 9; i++)
      s.box('dull', [2.5, -0.24 + i * 0.085, z * 1.036], [0.52, 0.012, 0.012], 0.002);
  }
  // Eyes that find their way by the stars, and a lamp for the meeting.
  for (const z of [-0.45, 0.45]) {
    s.bar('dull', [2.96, 0.42, z], [3.08, 0.46, z * 1.05], 0.12, 26, 0.01);
    s.bar('white', [3.04, 0.45, z * 1.04], [3.42, 0.58, z * 1.24], 0.13, 32, 0.008);
    s.bar('dark', [3.4, 0.573, z * 1.23], [3.432, 0.584, z * 1.245], 0.108, 30, 0.004);
  }
  s.bar('foil', [2.96, -0.35, 0], [3.16, -0.35, 0], 0.3, 40, 0.02);
  s.bar('dull', [3.14, -0.35, 0], [3.2, -0.35, 0], 0.22, 36, 0.01);
}

/**
 * The vault. Its walls are open at the corners, so that everybody sees how thick they are. Thin
 * armour is one sheet, thick armour three, each a little smaller than the one below.
 */
export function addVault(s: Shape, armour: Armour): void {
  const { x, wide, high } = VAULT;
  // The electronics in the middle, where the corners leave a gap.
  s.box('dark', [x, 0, 0], [wide - 0.08, high - 0.2, high - 0.2], 0.02);
  for (const y of [-1, 1])
    for (const z of [-1, 1])
      s.bar(
        'copper',
        [x - wide / 2, (y * (high - 0.16)) / 2, (z * (high - 0.16)) / 2],
        [x + wide / 2, (y * (high - 0.16)) / 2, (z * (high - 0.16)) / 2],
        0.045,
        14,
      );
  const sheets = armour + 1;
  const thick = [0.045, 0.1, 0.13][armour] ?? 0.1;
  for (let i = 0; i < sheets; i++) {
    const out = high / 2 - 0.06 + (i + 0.5) * (thick + 0.018);
    const size = high - 0.2 - i * 0.16;
    const long = wide - i * 0.16;
    const look: LookName = i === sheets - 1 ? 'bright' : i % 2 ? 'steel' : 'dull';
    for (const side of [-1, 1]) {
      s.box(look, [x, side * out, 0], [long, thick, size], 0.014);
      s.box(look, [x, 0, side * out], [long, size, thick], 0.014);
      if (i < sheets - 1) continue;
      // Large bolts go through all sheets.
      const top = out + thick / 2;
      for (const a of [-1, 0, 1])
        for (const c of [-1, 0, 1]) {
          if (a === 0 && c === 0) continue;
          const [u, v] = [x + a * (long / 2 - 0.11), c * (size / 2 - 0.11)];
          s.bar('bright', [u, side * top, v], [u, side * (top + 0.03), v], 0.034, 6, 0.004);
          s.bar('bright', [u, v, side * top], [u, v, side * (top + 0.03)], 0.034, 6, 0.004);
        }
      s.box('accent', [x, 0, side * (top + 0.003)], [long * 0.62, 0.07, 0.006], 0.001);
    }
  }
}

/** The bridge below the body on which everything stands that looks at the ice. */
export function addDeck(s: Shape): void {
  s.box('dull', [0.5, -1.38, 0], [3.7, 0.08, 1.24], 0.014);
  s.box('foil', [0.5, -1.31, 0], [3.56, 0.08, 1.12], 0.02);
  for (const x of [-1.0, 2.0])
    for (const z of [-0.5, 0.5]) {
      s.bar('dull', [x, -1.34, z], [x, -0.72, z * 0.9], 0.04, 12);
      s.bar('dull', [x, -1.34, z], [x + 0.5, -0.8, z * 0.9], 0.026, 10);
    }
  // The radar is always on board. Its box stands on the left, with thick cables to the wings.
  s.box('white', [-0.86, -1.56, 0], [0.56, 0.28, 0.86], 0.02);
  for (let i = 0; i < 5; i++)
    s.box('dull', [-1.04 + i * 0.09, -1.71, 0], [0.016, 0.03, 0.76], 0.003);
  for (const side of [-1, 1])
    s.pipe(
      'dark',
      [
        [-0.86, -1.5, side * 0.42],
        [-0.8, -1.36, side * 0.8],
        [-0.5, -0.8, side * 1.12],
        [-0.24, -0.3, side * 1.22],
      ],
      0.03,
      { sides: 9 },
    );
}

/** A round barrel that looks down, with a dark hole and glass in it. */
function barrel(s: Shape, x: number, z: number, r: number, long: number, look: LookName): void {
  s.at(x, -1.42, z, () => {
    s.put(BELOW, () => {
      s.lathe(
        look,
        [
          [0, 0],
          [r * 1.12, 0],
          [r * 1.12, long * 0.3],
          [r * 0.94, long * 0.36],
          [r * 0.94, long * 0.86],
          [r * 1.06, long],
          [r * 0.96, long],
          [r * 0.84, long * 0.86],
        ],
        { sides: 48, bevel: 0.008 },
      );
      s.lathe(
        'dark',
        [
          [r * 0.95, long - 0.002],
          [r * 0.82, long * 0.84],
          [0, long * 0.83],
        ],
        { sides: 40 },
      );
      s.lathe(
        'glass',
        [
          [r * 0.78, long * 0.85],
          [r * 0.5, long * 0.9],
          [0, long * 0.92],
        ],
        { sides: 40, soft: true },
      );
      s.lathe(
        'accent',
        [
          [r * 0.93, long * 0.46],
          [r * 0.965, long * 0.47],
          [r * 0.965, long * 0.54],
          [r * 0.93, long * 0.55],
        ],
        { sides: 48 },
      );
    });
  });
}

const PLACES = [0.42, 1.62] as const;

/** One of the two tools that the player has chosen. */
export function addTool(s: Shape, tool: ShipTool, place: number): void {
  const x = PLACES[place] ?? 0.42;
  switch (tool) {
    case 'camera': {
      barrel(s, x, 0.12, 0.3, 1.02, 'white');
      barrel(s, x + 0.42, -0.34, 0.12, 0.5, 'dull');
      s.box('foil', [x - 0.08, -1.56, -0.36], [0.42, 0.24, 0.34], 0.02);
      break;
    }
    case 'heat': {
      // A cold box with two gold mouths and a white shade against the Sun.
      s.box('white', [x, -1.66, 0], [0.84, 0.48, 0.92], 0.03);
      for (const z of [-0.23, 0.23]) barrel(s, x, z, 0.19, 0.78, 'gold');
      s.box('silver', [x + 0.46, -1.86, 0], [0.03, 0.7, 1.02], 0.006);
      for (let i = 0; i < 6; i++)
        s.box('dull', [x - 0.435, -1.84 + i * 0.07, 0], [0.02, 0.014, 0.8], 0.003);
      break;
    }
    case 'dust': {
      // A golden drum with a wide mouth that looks ahead, to where the grains come from.
      s.at(x, -1.84, 0, () => {
        s.put(AHEAD, () => {
          s.lathe(
            'gold',
            [
              [0, -0.52],
              [0.3, -0.52],
              [0.4, -0.4],
              [0.4, 0.18],
              [0.52, 0.5],
              [0.49, 0.5],
              [0.36, 0.18],
            ],
            { sides: 56, bevel: 0.01 },
          );
          s.lathe(
            'copper',
            [
              [0.37, 0.19],
              [0.34, 0.1],
              [0, 0.09],
            ],
            { sides: 48 },
          );
          for (const y of [-0.3, 0.0])
            s.lathe(
              'white',
              [
                [0.395, y - 0.03],
                [0.425, y - 0.025],
                [0.425, y + 0.025],
                [0.395, y + 0.03],
              ],
              { sides: 48 },
            );
          // A fine grid in the mouth.
          for (const a of [-0.24, -0.12, 0, 0.12, 0.24]) {
            const half = Math.sqrt(0.43 ** 2 - a ** 2);
            s.bar('bright', [a, 0.3, -half], [a, 0.3, half], 0.008, 6);
            s.bar('bright', [-half, 0.3, a], [half, 0.3, a], 0.008, 6);
          }
        });
      });
      s.bar('dull', [x, -1.42, 0], [x, -1.5, 0], 0.26, 28);
      break;
    }
    case 'compass': {
      // The needle hangs far out on a mast, away from the steel of the ship.
      s.box('white', [x, -1.5, 0], [0.5, 0.2, 0.5], 0.02);
      const [from, to] = [
        [x + 0.1, -1.56, 0],
        [x + 6.9, -3.5, 0],
      ] as const;
      const steps = 17;
      const point = (t: number, k: number): Spot => {
        const turn = (k * Math.PI * 2) / 3 + 0.5;
        const r = 0.12 * (1 - 0.35 * t);
        return [
          from[0] + (to[0] - from[0]) * t + 0.28 * r * Math.cos(turn),
          from[1] + (to[1] - from[1]) * t + r * Math.cos(turn),
          r * Math.sin(turn),
        ];
      };
      for (let k = 0; k < 3; k++) s.bar('white', point(0, k), point(1, k), 0.018, 8);
      for (let i = 0; i < steps; i++)
        for (let k = 0; k < 3; k++) {
          s.bar('dull', point(i / steps, k), point(i / steps, k + 1), 0.01, 6);
          s.bar('dull', point(i / steps, k), point((i + 1) / steps, k + 1), 0.008, 6);
        }
      for (const t of [0.34, 0.67, 1]) {
        const [px, py] = [from[0] + 6.8 * t, from[1] - 1.94 * t];
        s.box('gold', [px, py, 0], [0.26, 0.24, 0.24], 0.03);
        s.box('accent', [px, py, 0], [0.08, 0.252, 0.252], 0.01);
      }
      break;
    }
  }
}

/** The plate of 3 m that talks to the Earth. It looks along +y, with its foot at 0. */
export function addDish(s: Shape): void {
  const r = 1.5;
  const bowl = Array.from({ length: 14 }, (_, i): Corner => {
    const t = (i / 13) * r;
    return [t, 0.3 + (t * t) / 4.6];
  });
  s.lathe('white', down(bowl), { sides: 96, soft: true });
  s.lathe(
    'lining',
    bowl.map(([w, y]): Corner => [w, y - 0.035]),
    { sides: 96, soft: true },
  );
  s.lathe(
    'dull',
    [
      [r - 0.01, 0.3 + (r * r) / 4.6 - 0.05],
      [r + 0.025, 0.3 + (r * r) / 4.6 - 0.03],
      [r + 0.02, 0.3 + (r * r) / 4.6 + 0.015],
      [r - 0.012, 0.3 + (r * r) / 4.6 + 0.012],
    ],
    { sides: 96, closed: true },
  );
  // Ribs under the bowl, and two thin rings in it where the plates meet.
  s.ring(12, 0, 0, () => {
    s.pipe(
      'dull',
      [
        [0, 0.2, 0.22],
        [0, 0.28, 0.8],
        [0, 0.68, 1.44],
      ],
      0.016,
      { sides: 6 },
    );
  });
  for (const t of [0.55, 1.05])
    s.lathe(
      'dull',
      [
        [t + 0.006, 0.303 + (t * t) / 4.6],
        [t, 0.309 + (t * t) / 4.6],
        [t - 0.006, 0.303 + (t * t) / 4.6],
      ],
      { sides: 72, bevel: 0 },
    );
  s.ring(3, 0, 0, () => {
    s.bar('white', [0, 0.52, 1.02], [0, 1.16, 0.13], 0.02, 10);
  });
  s.at(0, 1.16, 0, () => {
    s.lathe(
      'foil',
      [
        [0, -0.06],
        [0.2, 0.0],
        [0.22, 0.05],
        [0.12, 0.13],
        [0, 0.14],
      ],
      { sides: 36 },
    );
  });
  s.lathe(
    'gold',
    [
      [0.17, 0.3],
      [0.1, 0.56],
      [0.07, 0.56],
      [0, 0.5],
    ],
    { sides: 30 },
  );
  s.bar('dull', [0, -0.12, 0], [0, 0.31, 0], 0.24, 32, 0.02);
}

/** The large tank with its engine, and the truss that holds the ship. */
export function addTank(s: Shape, d: DecalShape): void {
  const { x, r } = NOZZLES.tank;
  const wide = 2.1;
  bell(s, x, r, 1.9);
  s.put(AHEAD, () => {
    s.lathe(
      'silver',
      [
        [0.3, -14.2],
        [1.5, -14.0],
        [1.95, -13.5],
        [wide - 0.02, -13.3],
      ],
      { sides: 88, bevel: 0.03 },
    );
    s.lathe(
      'paint',
      [
        [wide - 0.06, -13.36],
        [wide, -13.32],
        [wide, -5.5],
        [wide - 0.06, -5.46],
      ],
      { sides: 112, bevel: 0.02, every: 0.5 },
    );
    // Its upper end is wrapped in gold, because the cold fuel must stay cold.
    s.lathe(
      'foil',
      [
        [wide - 0.03, -5.5],
        [wide - 0.06, -5.2],
        [1.72, -4.7],
        [1.1, -4.38],
        [0, -4.28],
      ],
      { sides: 96, every: 0.2 },
    );
    for (const [y, look] of [
      [-13.3, 'dull'],
      [-5.5, 'dull'],
    ] as const)
      s.lathe(
        look,
        [
          [wide - 0.02, y - 0.09],
          [wide + 0.05, y - 0.075],
          [wide + 0.05, y + 0.075],
          [wide - 0.02, y + 0.09],
        ],
        { sides: 112 },
      );
    for (const [y, h] of [
      [-6.3, 0.34],
      [-12.5, 0.6],
    ] as const)
      s.lathe(
        'accent',
        [
          [wide - 0.006, y - h / 2],
          [wide + 0.008, y - h / 2 + 0.006],
          [wide + 0.008, y + h / 2 - 0.006],
          [wide - 0.006, y + h / 2],
        ],
        { sides: 112 },
      );
    s.lathe(
      'trim',
      [
        [wide - 0.006, -13.2],
        [wide + 0.006, -13.19],
        [wide + 0.006, -12.9],
        [wide - 0.006, -12.89],
      ],
      { sides: 112 },
    );
    // Pipes down two sides, with clamps.
    for (const turn of [0.45, 3.6])
      s.turned(turn, () => {
        s.bar('white', [0, -13.1, wide + 0.1], [0, -5.6, wide + 0.1], 0.085, 18);
        for (let i = 0; i < 9; i++)
          s.box('dull', [0, -12.7 + i * 0.85, wide + 0.08], [0.26, 0.06, 0.2], 0.01);
      });
    // Small tanks and boxes around the engine.
    s.ring(8, 1.25, -14.15, (i) => {
      if (i % 2) s.lathe('foil', ball(0.34), { sides: 34, soft: true });
      else s.box('dark', [0, 0, 0], [0.42, 0.4, 0.34], 0.03);
    });
    s.ring(6, 0, 0, () => {
      s.bar('dull', [0, -14.0, 1.2], [0, -14.55, 0.42], 0.05, 12);
    });
    // The truss to the ship: twelve struts in zigzag.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const c = ((i + (i % 2 ? 1 : -1)) / 12) * Math.PI * 2;
      s.bar(
        'white',
        [Math.sin(a) * 1.58, -4.72, Math.cos(a) * 1.58],
        [Math.sin(c) * 1.1, JOINT, Math.cos(c) * 1.1],
        0.055,
        14,
      );
    }
    s.lathe(
      'dull',
      [
        [0.98, JOINT - 0.1],
        [1.17, JOINT - 0.08],
        [1.17, JOINT + 0.08],
        [0.98, JOINT + 0.1],
      ],
      { sides: 72, closed: true },
    );
    d.wrap('name', () => wide, 0, NAME, 1.05, 5.4, { up: true });
  });
  for (const a of [0.785, 2.356, 3.927, 5.498])
    jets(s, [-13.0, Math.sin(a) * (wide + 0.3), Math.cos(a) * (wide + 0.3)], -a);
}
