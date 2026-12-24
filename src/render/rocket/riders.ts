import type { Shape } from './Shape.ts';

/**
 * The little satellites of the strangers. Each one is a cube of about 1 unit that is held at its
 * back: it reaches from z = 0 outwards, and its middle is on the axis. Its owner should be known by
 * it from across the hall.
 */
const FRONT = 1;

/** A box between the ring at the back and the front. */
const body = (s: Shape, look: Parameters<Shape['box']>[0], wide = 0.86, high = 0.86) =>
  s.box(look, [0, 0, 0.55], [wide, high, 0.86], 0.03);

/** Something round that looks out of the front, from its outline: [radius, height over the front]. */
const outwards = (
  s: Shape,
  look: Parameters<Shape['lathe']>[0],
  outline: readonly (readonly [number, number])[],
  [x, y, z]: readonly [number, number, number] = [0, 0, FRONT],
) => s.along([x, y, z], [x, y, z + 1], () => s.lathe(look, outline, { sides: 36, bevel: 0.01 }));

const whip = (s: Shape, x: number, y: number, z: number, high: number) => {
  s.bar('steel', [x, y, z], [x, y + high, z], 0.018, 8);
  s.box('gold', [x, y + high, z], [0.07, 0.07, 0.07], 0.02);
};
const wings = (s: Shape, y = 0) => {
  for (const x of [-1, 1]) s.box('glass', [x * 0.5, y, 0.55], [0.05, 0.72, 0.74], 0.01);
};

const RIDERS: Readonly<Record<string, (s: Shape) => void>> = {
  // Striped like its owners.
  beekeepers: (s) => {
    for (let i = 0; i < 5; i++)
      s.box(
        i % 2 ? 'carbon' : 'yellow',
        [0, 0, 0.2 + i * 0.18],
        [i % 2 ? 0.8 : 0.86, i % 2 ? 0.8 : 0.86, 0.18],
        0.03,
      );
    outwards(s, 'glass', [
      [0, 0.02],
      [0.2, 0.02],
      [0.2, -0.04],
      [0, -0.04],
    ]);
    for (const x of [-0.18, 0.18]) {
      s.pipe(
        'carbon',
        [
          [x, 0.4, 0.8],
          [x * 1.4, 0.66, 0.86],
          [x * 2, 0.74, 1.02],
        ],
        0.022,
        { sides: 8 },
      );
      s.box('carbon', [x * 2, 0.75, 1.04], [0.08, 0.08, 0.08], 0.03);
    }
  },
  // A whole cheese with a slice missing.
  'cheese-maker': (s) => {
    s.box('steel', [0, 0, 0.14], [0.6, 0.6, 0.12], 0.02);
    s.along([0, 0, 0.2], [0, 0, 1], () => {
      s.lathe(
        'yellow',
        [
          [0, 0],
          [0.5, 0],
          [0.54, 0.1],
          [0.54, 0.54],
          [0.5, 0.64],
          [0, 0.64],
        ],
        { sides: 48, bevel: 0.03 },
      );
      s.lathe(
        'red',
        [
          [0.545, 0.14],
          [0.555, 0.16],
          [0.555, 0.48],
          [0.545, 0.5],
        ],
        { sides: 48, bevel: 0.004 },
      );
    });
    for (const [x, y, r] of [
      [0.2, 0.16, 0.09],
      [-0.24, 0.2, 0.07],
      [-0.1, -0.24, 0.1],
      [0.26, -0.2, 0.06],
      [0, 0.02, 0.05],
    ] as const)
      outwards(
        s,
        'brass',
        [
          [0, 0.004],
          [r, 0.004],
          [r, -0.02],
          [0, -0.02],
        ],
        [x, y, 0.84],
      );
  },
  // Every group of the club has painted its own side.
  'school-club': (s) => {
    s.turned(0, () => body(s, 'white', 0.78, 0.78));
    s.box('red', [-0.21, 0.2, 0.985], [0.36, 0.36, 0.03], 0.01);
    s.box('blue', [0.2, 0.22, 0.985], [0.34, 0.32, 0.03], 0.01);
    s.box('yellow', [0.19, -0.19, 0.985], [0.36, 0.36, 0.03], 0.01);
    s.box('green', [-0.2, -0.2, 0.985], [0.33, 0.35, 0.03], 0.01);
    s.box('silver', [0, 0.02, 1.005], [0.84, 0.09, 0.02], 0.004);
    s.box('silver', [0.03, 0, 1.01], [0.09, 0.84, 0.02], 0.004);
    whip(s, 0.24, 0.38, 0.6, 0.44);
    s.bar('dull', [-0.2, 0.38, 0.5], [-0.32, 0.72, 0.46], 0.018, 8);
  },
  'chess-club': (s) => {
    body(s, 'carbon');
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const [x, y] = [-0.315 + i * 0.21, -0.315 + j * 0.21];
        s.box((i + j) % 2 ? 'white' : 'carbon', [x, y, 0.985], [0.2, 0.2, 0.03], 0.004);
        s.box(
          (i + j) % 2 ? 'white' : 'carbon',
          [x, 0.435, 0.24 + j * 0.21],
          [0.2, 0.03, 0.2],
          0.004,
        );
      }
    // One of the kings rides on top.
    s.at(0.1, 0.45, 0.55, () => {
      s.lathe(
        'white',
        [
          [0, 0],
          [0.15, 0],
          [0.15, 0.05],
          [0.07, 0.1],
          [0.055, 0.26],
          [0.11, 0.3],
          [0.08, 0.4],
          [0, 0.42],
        ],
        { sides: 24, bevel: 0.01 },
      );
      s.box('gold', [0, 0.48, 0], [0.035, 0.14, 0.035], 0.006);
      s.box('gold', [0, 0.49, 0], [0.11, 0.035, 0.035], 0.006);
    });
  },
  'olive-farmer': (s) => {
    s.along([0, 0, 0.12], [0, 0, 1], () =>
      s.lathe(
        'green',
        [
          [0, 0],
          [0.34, 0],
          [0.44, 0.14],
          [0.46, 0.4],
          [0.4, 0.68],
          [0.24, 0.84],
          [0, 0.88],
        ],
        { sides: 40, bevel: 0.03, soft: true },
      ),
    );
    outwards(s, 'red', [
      [0, 0.06],
      [0.13, 0.05],
      [0.16, -0.02],
      [0, -0.05],
    ]);
    for (const x of [-1, 1]) s.box('glass', [x * 0.56, 0, 0.5], [0.05, 0.56, 0.6], 0.01);
    whip(s, 0, 0.4, 0.5, 0.36);
  },
  'tide-watchers': (s) => {
    body(s, 'blue');
    for (const y of [-0.22, 0, 0.22])
      s.pipe(
        'white',
        Array.from({ length: 9 }, (_, i): [number, number, number] => [
          -0.36 + i * 0.09,
          y + (i % 2 ? 0.05 : -0.03),
          0.99,
        ]),
        0.032,
        { sides: 8 },
      );
    s.box('red', [0, 0.46, 0.55], [0.5, 0.05, 0.5], 0.01);
    whip(s, -0.3, 0.42, 0.3, 0.42);
    whip(s, 0.3, 0.42, 0.3, 0.3);
  },
  // The horn is from a gramophone.
  'radio-pirates': (s) => {
    body(s, 'copper', 0.72, 0.72);
    outwards(s, 'brass', [
      [0.1, -0.02],
      [0.1, 0.1],
      [0.16, 0.2],
      [0.28, 0.28],
      [0.46, 0.32],
      [0.47, 0.34],
      [0.28, 0.31],
      [0.13, 0.22],
      [0.05, 0.1],
      [0, 0.1],
    ]);
    s.bar('red', [0.28, 0.34, 0.4], [0.28, 0.98, 0.4], 0.024, 10);
    s.box('carbon', [0.1, 0.82, 0.4], [0.36, 0.26, 0.02], 0.004);
    s.box('white', [0.1, 0.83, 0.415], [0.12, 0.1, 0.02], 0.02);
  },
  'night-bakers': (s) => {
    body(s, 'white', 0.76, 0.76);
    s.box('dull', [0, -0.2, 0.99], [0.6, 0.24, 0.04], 0.02);
    s.box('glow', [0, -0.2, 1.005], [0.5, 0.15, 0.03], 0.01);
    // A loaf on the roof, and the lamp in front of it.
    s.at(0, 0.38, 0.5, () => {
      for (const x of [-0.18, 0, 0.18])
        s.at(x, 0, 0, () =>
          s.lathe(
            'crust',
            [
              [0, 0],
              [0.17, 0],
              [0.19, 0.08],
              [0.13, 0.19],
              [0, 0.23],
            ],
            { sides: 20, bevel: 0.02, soft: true },
          ),
        );
    });
    outwards(
      s,
      'glow',
      [
        [0.13, -0.02],
        [0.16, 0.08],
        [0.1, 0.2],
        [0, 0.23],
      ],
      [0, 0.17, 1],
    );
  },
  // Ears that listen for collars.
  'lost-dogs': (s) => {
    body(s, 'crust', 0.76, 0.7);
    s.box('white', [0, -0.12, 1.04], [0.4, 0.3, 0.16], 0.06);
    s.box('carbon', [0, -0.02, 1.13], [0.16, 0.11, 0.05], 0.03);
    for (const x of [-1, 1]) {
      outwards(
        s,
        'carbon',
        [
          [0, 0.03],
          [0.07, 0.02],
          [0.07, -0.02],
          [0, -0.02],
        ],
        [x * 0.2, 0.17, 0.99],
      );
      s.along([x * 0.36, 0.34, 0.7], [x * 0.62, -0.16, 0.76], (long) =>
        s.box('bark', [0, long / 2, 0], [0.24, long, 0.1], 0.05),
      );
    }
    s.box('red', [0, -0.38, 0.6], [0.8, 0.1, 0.8], 0.02);
  },
  'postcard-company': (s) => {
    body(s, 'white', 0.92, 0.72);
    s.box('sky', [0, 0.16, 0.985], [0.92, 0.4, 0.03], 0.006);
    s.box('yellow', [0, -0.2, 0.985], [0.92, 0.3, 0.03], 0.006);
    outwards(s, 'carbon', [
      [0.27, -0.02],
      [0.27, 0.2],
      [0.24, 0.24],
      [0.2, 0.24],
      [0.18, 0.12],
      [0, 0.12],
    ]);
    outwards(s, 'glass', [
      [0.19, 0.12],
      [0.12, 0.17],
      [0, 0.19],
    ]);
    s.box('red', [0.3, 0.4, 0.7], [0.16, 0.1, 0.16], 0.03);
  },
  // She has knitted it a cover after all.
  grandmother: (s) => {
    for (let i = 0; i < 7; i++)
      s.box(
        i % 2 ? 'cream' : 'red',
        [0, -0.38 + i * 0.125, 0.55],
        [0.9 - (i % 2) * 0.02, 0.125, 0.88 - (i % 2) * 0.02],
        0.045,
      );
    s.at(0, 0.44, 0.55, () =>
      s.lathe(
        'cream',
        [
          [0, 0],
          [0.12, 0.02],
          [0.17, 0.12],
          [0.12, 0.22],
          [0, 0.25],
        ],
        { sides: 24, bevel: 0.02, soft: true },
      ),
    );
    outwards(s, 'glass', [
      [0.17, -0.02],
      [0.17, 0.03],
      [0, 0.05],
    ]);
  },
  'professor-lind': (s) => {
    body(s, 'silver', 0.74, 0.74);
    dial(s, 'blue');
    wings(s);
  },
  // The same, but better.
  'professor-moreau': (s) => {
    body(s, 'foil', 0.74, 0.74);
    dial(s, 'red');
    wings(s);
    whip(s, 0, 0.37, 0.55, 0.4);
  },
  // A safe.
  'insurance-man': (s) => {
    body(s, 'dark');
    s.box('dull', [0, 0, 0.99], [0.66, 0.66, 0.04], 0.02);
    outwards(s, 'bright', [
      [0.2, -0.01],
      [0.2, 0.05],
      [0.08, 0.06],
      [0.07, 0.12],
      [0, 0.12],
    ]);
    s.along([0, 0, 1.1], [0, 0, 2], () =>
      s.ring(3, 0, 0, () => s.bar('bright', [0, 0, 0], [0, 0, 0.27], 0.024, 8)),
    );
    for (const y of [-0.24, 0.24]) s.box('steel', [-0.38, y, 0.99], [0.1, 0.14, 0.08], 0.01);
  },
};

function dial(s: Shape, hand: 'red' | 'blue'): void {
  outwards(s, 'brass', [
    [0.33, -0.02],
    [0.33, 0.07],
    [0.27, 0.07],
    [0.27, 0.02],
    [0, 0.02],
  ]);
  outwards(s, 'cream', [
    [0.265, 0.02],
    [0.265, 0.03],
    [0, 0.03],
  ]);
  s.bar(hand, [-0.06, -0.06, 1.045], [0.15, 0.15, 1.045], 0.022, 8);
}

/** The satellite of a stranger, `size` m wide, on the ring that lets it go in space. */
export function addRider(s: Shape, who: string, size: number): void {
  s.scaled(size, () => {
    s.along([0, 0, 0], [0, 0, 1], () => {
      s.lathe(
        'steel',
        [
          [0, 0],
          [0.3, 0],
          [0.3, 0.05],
          [0.26, 0.06],
          [0.26, 0.14],
          [0, 0.14],
        ],
        { sides: 32, bevel: 0.01 },
      );
    });
    (RIDERS[who] ?? ((one: Shape) => body(one, 'foil')))(s);
  });
}

/** Where the places for strangers are, as angles around the frame. All of them face the player. */
export const PLACES = [0.42, -0.75, 1.59] as const;
/** Size of the frame that holds them: the middle of its height over the foot of the load, m. */
export function frameOf(r: number, wide: number) {
  const ring = r * 0.42;
  const size = Math.min(0.42, wide - 0.09 - ring);
  return { ring, size, y: 0.4 + size * 0.62, high: size * 1.24 };
}

/** The frame itself: a drum with three round places and a deck for the load on top. */
export function addFrame(s: Shape, r: number, wide: number): void {
  const { ring, size, y, high } = frameOf(r, wide);
  const [low, top] = [y - high / 2, y + high / 2];
  s.lathe(
    'dull',
    [
      [ring + 0.02, low],
      [ring + 0.02, low + 0.03],
      [ring - 0.02, low + 0.04],
      [ring - 0.02, top - 0.04],
      [ring + 0.02, top - 0.03],
      [ring + 0.02, top],
      [0, top],
    ],
    { bevel: 0.006 },
  );
  s.bolts(18, ring + 0.005, top, 0.01);
  for (const turn of PLACES)
    s.turned(turn, () =>
      s.along([0, y, ring - 0.03], [0, y, ring + 1], () =>
        s.lathe(
          'accent',
          [
            [size * 0.24, 0],
            [size * 0.34, 0],
            [size * 0.34, 0.045],
            [size * 0.24, 0.045],
          ],
          { sides: 30, bevel: 0.006, closed: true },
        ),
      ),
    );
}
