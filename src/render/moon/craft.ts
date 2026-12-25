import { Group, Matrix4, Mesh, type MeshStandardMaterial, type Object3D } from 'three';
import { DecalShape, drawDecals } from '../rocket/decals.ts';
import { type Livery, type Look, type LookName, looksOf } from '../rocket/looks.ts';
import { shadeOf } from '../rocket/shade.ts';
import { type Corner, Shape, type Spot } from '../rocket/Shape.ts';
import { decalSurface } from '../rocket/surface.ts';

/**
 * The craft that stand on the Moon. All have the ground at y = 0 and look along +x, the way of the
 * flight. Lengths in m.
 */
export interface MoonLander {
  readonly object: Group;
  /** The end of its engine over the ground, and how wide it is. */
  readonly nozzle: number;
  readonly bell: number;
  /** Half its largest size, for the shadow. */
  readonly size: number;
  /** Folds the legs out, 0 to 1. */
  legs(share: number): void;
  /** Turns the dish up to the Earth, 0 to 1. */
  dish(share: number): void;
}
export interface RobotLander extends MoonLander {
  readonly rover: Rover;
  /** Lets the ramp down, 0 to 1. */
  ramp(share: number): void;
}
export interface Rover {
  readonly object: Group;
  readonly wheels: readonly Object3D[];
  readonly mast: Object3D;
}
export interface CrewLander extends MoonLander {
  /** The half that flies back up, and the one that stays. */
  readonly upper: Group;
  readonly lower: Group;
  readonly hatch: Object3D;
}

const FULL = Math.PI * 2;
const down = (outline: readonly Corner[]): Corner[] => outline.toReversed();
const ball = (r: number, y: number): Corner[] =>
  Array.from({ length: 13 }, (_, i): Corner => {
    const a = (i / 12) * Math.PI - Math.PI / 2;
    return [Math.max(0, Math.cos(a) * r), y + Math.sin(a) * r];
  });

/** Makes meshes out of shapes. All share the material of the rockets and one sheet of letters. */
export class Yard {
  readonly livery: Livery;
  readonly #surface: MeshStandardMaterial;
  readonly #letters: MeshStandardMaterial;
  readonly #looks: Record<LookName, Look>;
  /** `other` takes the place of some materials, as for a suit of another colour. */
  constructor(
    surface: MeshStandardMaterial,
    livery: Livery,
    other: Partial<Record<LookName, Look>> = {},
  ) {
    this.livery = livery;
    this.#looks = { ...looksOf(livery), ...other };
    this.#surface = surface;
    this.#letters = decalSurface(drawDecals(livery).picture);
  }
  /** What everything is made of. */
  get surface(): MeshStandardMaterial {
    return this.#surface;
  }
  make(add: (s: Shape, d: DecalShape) => void, fine = 0.012, quality = 1): Group {
    const [shape, decals] = [new Shape(this.#looks, quality), new DecalShape()];
    add(shape, decals);
    const group = new Group();
    const hull = new Mesh(
      shape.finish((p, n, i) => shadeOf(p, n, i, fine, fine * 34)),
      this.#surface,
    );
    hull.castShadow = hull.receiveShadow = true;
    group.add(hull);
    if (!decals.empty) {
      const badge = new Mesh(decals.finish(), this.#letters);
      badge.receiveShadow = true;
      group.add(badge);
    }
    return group;
  }
  dispose(): void {
    this.#letters.map?.dispose();
    this.#letters.dispose();
  }
}

/** A plate or a body with eight sides, by its corners from below to above. */
function octagon(
  s: Shape,
  look: Parameters<Shape['lathe']>[0],
  outline: readonly Corner[],
  sides = 8,
): void {
  // Between two corners the wall is flat, so every side is a surface of its own.
  s.turned(Math.PI / sides, () => {
    s.lathe(look, outline, { sides, bevel: 0.012 });
  });
}

/**
 * One leg along +z: the main strut with its crushing part, two side struts, and a wide foot. `top` is
 * where it holds on, `foot` the middle of the foot.
 */
function addLeg(s: Shape, top: Spot, low: number, foot: number, wide: number, thick: number): void {
  const end: Spot = [0, wide * 0.32, foot];
  const mix = (t: number): Spot => [
    0,
    top[1] + (end[1] - top[1]) * t,
    top[2] + (end[2] - top[2]) * t,
  ];
  s.bar('foil', mix(0), mix(0.56), thick, 20, 0.006);
  s.bar('dull', mix(0.54), mix(0.6), thick * 1.22, 20, 0.006);
  s.bar('bright', mix(0.58), mix(1), thick * 0.66, 18, 0.004);
  const knee = mix(0.6);
  for (const x of [-1, 1]) {
    s.bar('steel', [x * foot * 0.3, low, top[2] * 0.93], knee, thick * 0.5, 14);
    s.bar('foil', [x * foot * 0.27, top[1], top[2] * 0.92], mix(0.36), thick * 0.4, 12);
  }
  s.at(0, 0, foot, () => {
    s.lathe(
      'foil',
      down([
        [0, wide * 0.2],
        [wide * 0.62, wide * 0.17],
        [wide * 0.96, wide * 0.24],
        [wide, wide * 0.21],
        [wide * 0.72, wide * 0.03],
        [0, 0],
      ]),
      {
        sides: 34,
        bevel: 0.004,
      },
    );
    s.lathe(
      'dull',
      [
        [wide * 0.3, wide * 0.18],
        [wide * 0.2, wide * 0.34],
        [0, wide * 0.4],
      ],
      {
        sides: 20,
      },
    );
  });
}

/** A dish that looks up along +y, with its feed on three thin legs. */
function addDish(s: Shape, r: number): void {
  const bowl: Corner[] = [];
  for (let i = 0; i <= 9; i++) bowl.push([(i / 9) * r, 0.02 + ((i / 9) ** 2 * r) / 3.4]);
  s.lathe('white', [...down(bowl), [0, 0.02]].slice(0, 10) as Corner[], { sides: 44, soft: true });
  s.lathe('lining', [[0, 0], ...bowl.map(([x, y]): Corner => [x, y - 0.012])], {
    sides: 44,
    soft: true,
  });
  s.lathe(
    'dull',
    [
      [r - 0.006, r / 3.4 + 0.006],
      [r + 0.008, r / 3.4 + 0.012],
      [r + 0.004, r / 3.4 + 0.026],
      [r - 0.01, r / 3.4 + 0.02],
    ],
    { sides: 44, closed: true },
  );
  s.ring(3, 0, 0, () => {
    s.bar('dull', [0, r * 0.13, r * 0.6], [0, r * 0.72, 0.012], 0.006, 8);
  });
  s.lathe(
    'steel',
    [
      [0, r * 0.62],
      [0.035, r * 0.66],
      [0.045, r * 0.78],
      [0, r * 0.8],
    ],
    { sides: 18 },
  );
  s.bar('dark', [0, -0.07, 0], [0, 0.03, 0], 0.045, 18);
}

/** Four small nozzles on a block that sits on a wall and looks outwards along +z. */
function addJets(s: Shape, size: number): void {
  s.box('white', [0, 0, size * 0.4], [size, size, size * 0.8], 0.008);
  const cone = (from: Spot, to: Spot) =>
    s.along(from, to, (long) => {
      s.lathe(
        'smooth',
        [
          [size * 0.1, 0],
          [size * 0.28, long],
          [size * 0.24, long],
          [size * 0.08, 0],
        ],
        { sides: 18, bevel: 0.002 },
      );
    });
  for (const [x, y] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const)
    cone(
      [x * size * 0.48, y * size * 0.48, size * 0.42],
      [x * size * 1.02, y * size * 1.02, size * 0.42],
    );
}

/** A bell that looks down. y = 0 is its end. */
function addBell(s: Shape, r: number, high: number): void {
  const wall: Corner[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    wall.push([r * (0.26 + 0.74 * Math.sqrt(1 - t) * (1 - 0.18 * t)), t * high * 0.86]);
  }
  s.lathe('bell', wall, { sides: 44, bevel: 0.003 });
  s.lathe('inside', down(wall.map(([x, y]): Corner => [x - 0.008, y + 0.001])), {
    sides: 44,
    bevel: 0.002,
  });
  s.lathe(
    'bright',
    [
      [r - 0.01, -0.004],
      [r + 0.012, 0],
      [r + 0.012, 0.02],
      [r - 0.004, 0.024],
    ],
    { sides: 44 },
  );
  s.lathe(
    'smooth',
    [
      [r * 0.3, high * 0.82],
      [r * 0.42, high * 0.88],
      [r * 0.42, high * 1.05],
      [0, high * 1.08],
    ],
    { sides: 28 },
  );
}

/** The small rover: six wheels, a flat back of solar cells and two eyes on a neck. */
export function buildRover(yard: Yard): Rover {
  const object = new Group();
  object.add(
    yard.make((s) => {
      s.box('white', [0, 0.27, 0], [0.56, 0.13, 0.36], 0.02);
      s.box('foil', [0, 0.215, 0], [0.5, 0.05, 0.32], 0.012);
      s.box('dull', [0, 0.343, 0], [0.62, 0.014, 0.44], 0.004);
      for (let i = 0; i < 4; i++)
        for (const z of [-0.105, 0.105])
          s.box('glass', [-0.226 + i * 0.151, 0.352, z], [0.142, 0.008, 0.2], 0.002);
      s.box('accent', [0.283, 0.27, 0], [0.01, 0.07, 0.3], 0.003);
      for (const z of [-1, 1]) {
        s.pipe(
          'dull',
          [
            [-0.25, 0.11, z * 0.235],
            [-0.14, 0.24, z * 0.22],
            [0.02, 0.24, z * 0.22],
            [0.25, 0.11, z * 0.235],
          ],
          0.014,
          { sides: 10 },
        );
        s.bar('dull', [0, 0.24, z * 0.17], [0, 0.24, z * 0.235], 0.024, 16);
        s.bar('dull', [0.02, 0.24, z * 0.22], [0, 0.11, z * 0.235], 0.012, 10);
      }
      s.bar('dull', [-0.24, 0.34, 0.14], [-0.24, 0.72, 0.14], 0.005, 8);
    }, 0.008),
  );
  const wheel = yard.make((s) => {
    s.put(new Matrix4().makeRotationX(Math.PI / 2), () => {
      s.lathe(
        'dull',
        [
          [0.082, -0.045],
          [0.1, -0.04],
          [0.104, 0],
          [0.1, 0.04],
          [0.082, 0.045],
        ],
        { sides: 30, bevel: 0.002 },
      );
      s.lathe(
        'dark',
        [
          [0.09, -0.034],
          [0, -0.03],
        ],
        { sides: 24 },
      );
      s.lathe(
        'dark',
        [
          [0.09, 0.034],
          [0, 0.03],
        ],
        { sides: 24 },
      );
      s.lathe(
        'bright',
        [
          [0.024, 0.02],
          [0.02, 0.05],
          [0, 0.052],
        ],
        { sides: 14 },
      );
      s.ring(18, 0.1, 0, () => {
        s.box('dull', [0, 0, 0.005], [0.006, 0.078, 0.014], 0.001);
      });
    });
  }, 0.008);
  const wheels = [-0.25, 0, 0.25].flatMap((x) =>
    [-0.29, 0.29].map((z) => {
      const one = wheel.clone();
      one.position.set(x, 0.104, z);
      object.add(one);
      return one;
    }),
  );
  const mast = new Group();
  mast.position.set(0.2, 0.35, 0);
  mast.add(
    yard.make((s) => {
      s.bar('dull', [0, 0, 0], [0, 0.24, 0], 0.013, 12);
      s.box('white', [0.005, 0.275, 0], [0.07, 0.07, 0.19], 0.012);
      for (const z of [-0.055, 0.055]) {
        s.bar('dark', [0.03, 0.275, z], [0.052, 0.275, z], 0.026, 20, 0.003);
        s.bar('glass', [0.04, 0.275, z], [0.055, 0.275, z], 0.019, 18, 0.004);
      }
    }, 0.008),
  );
  object.add(mast);
  return { object, wheels, mast };
}

const ROBOT = { deck: 1.28, low: 0.72, wide: 0.86, foot: 1.35 } as const;

/** The robot: a box of eight sides on four legs, with round tanks, solar walls and a dish. */
export function buildRobot(yard: Yard): RobotLander {
  const object = new Group();
  const { deck, low, wide, foot } = ROBOT;
  object.add(
    yard.make((s, d) => {
      octagon(s, 'foil', [
        [0, low],
        [wide * 0.96, low],
        [wide * 0.96, deck - 0.03],
        [0, deck - 0.03],
      ]);
      octagon(s, 'white', [
        [0, deck - 0.035],
        [wide * 1.04, deck - 0.035],
        [wide * 1.04, deck],
        [wide * 0.9, deck],
      ]);
      octagon(s, 'blanket', [
        [wide * 0.92, deck - 0.01],
        [wide * 0.9, deck + 0.004],
        [0, deck + 0.004],
      ]);
      // Seams of the blanket, and the rails that everything on it is bolted to.
      for (const z of [-0.46, 0.13, 0.62])
        s.box('dull', [0, deck + 0.008, z], [1.3 - Math.abs(z) * 0.5, 0.012, 0.018], 0.002);
      for (const x of [-0.52, -0.05, 0.6])
        s.box('dull', [x, deck + 0.008, 0], [0.018, 0.012, 1.3 - Math.abs(x) * 0.5], 0.002);
      s.box('foil', [-0.28, deck + 0.012, 0.2], [0.5, 0.012, 0.5], 0.004);
      s.box('carbon', [0.36, deck + 0.01, -0.2], [0.42, 0.012, 0.36], 0.003);
      octagon(s, 'dull', [
        [wide * 0.7, low - 0.05],
        [wide, low - 0.045],
        [wide, low + 0.03],
        [wide * 0.7, low + 0.03],
      ]);
      const face = wide * 0.96 * Math.cos(Math.PI / 8);
      s.ring(
        8,
        face,
        (deck + low) / 2,
        (i) => {
          // Solar cells on every second side. The others keep their foil, with a few boxes.
          if (i % 2 === 1) {
            s.box('dull', [0, 0.01, 0.018], [0.56, 0.42, 0.02], 0.004);
            for (let x = 0; x < 4; x++)
              for (let y = 0; y < 3; y++)
                s.box(
                  'glass',
                  [-0.198 + x * 0.132, -0.12 + y * 0.132, 0.03],
                  [0.124, 0.124, 0.008],
                  0.002,
                );
          } else if (i === 6) {
            s.box('white', [0, 0.02, 0.05], [0.34, 0.26, 0.1], 0.014);
            s.box('dark', [0, 0.02, 0.102], [0.25, 0.012, 0.006], 0.001);
            s.box('dark', [0, 0.07, 0.102], [0.25, 0.012, 0.006], 0.001);
          } else if (i === 0) s.box('blanket', [0, 0.02, 0.03], [0.36, 0.3, 0.06], 0.02);
        },
        0,
      );
      // Tanks under the deck, between the legs, and the engine in their middle.
      s.ring(
        4,
        0,
        0,
        () => {
          s.at(0, 0, 0.44, () => {
            s.lathe('silver', ball(0.235, low - 0.1), { sides: 34, soft: true });
            s.lathe(
              'dull',
              [
                [0.232, low - 0.115],
                [0.246, low - 0.11],
                [0.246, low - 0.09],
                [0.232, low - 0.085],
              ],
              { sides: 34 },
            );
            s.pipe(
              'steel',
              [
                [0, low - 0.32, 0],
                [0, low - 0.38, -0.12],
                [0, low - 0.24, -0.28],
              ],
              0.012,
              { sides: 8 },
            );
          });
        },
        0,
      );
      s.at(0, 0.3, 0, () => {
        addBell(s, 0.17, 0.36);
      });
      // On the deck: a round tank, the mast with its lamps, and four groups of small nozzles.
      s.at(-0.28, 0, 0.2, () => {
        s.lathe('foil', [[0, deck], ...ball(0.2, deck + 0.17).slice(4)], { sides: 36, soft: true });
        s.lathe(
          'steel',
          [
            [0.2, deck + 0.15],
            [0.21, deck + 0.155],
            [0.21, deck + 0.18],
            [0.2, deck + 0.185],
          ],
          { sides: 36 },
        );
      });
      s.box('white', [-0.28, deck + 0.08, -0.3], [0.32, 0.16, 0.26], 0.014);
      for (let i = 0; i < 6; i++)
        s.box('dull', [-0.4 + i * 0.048, deck + 0.166, -0.3], [0.012, 0.02, 0.22], 0.002);
      s.box('carbon', [0.1, deck + 0.05, 0.42], [0.2, 0.1, 0.16], 0.01);
      s.ring(
        4,
        wide * 0.98,
        deck - 0.12,
        () => {
          addJets(s, 0.075);
        },
        Math.PI / 4,
      );
      s.bar('white', [0.42, deck, 0.38], [0.42, deck + 0.52, 0.38], 0.018, 14);
      s.box('white', [0.43, deck + 0.57, 0.38], [0.12, 0.1, 0.2], 0.014);
      for (const z of [0.325, 0.435]) {
        s.bar('dark', [0.48, deck + 0.57, z], [0.51, deck + 0.57, z], 0.034, 22, 0.004);
        s.bar('glass', [0.495, deck + 0.57, z], [0.514, deck + 0.57, z], 0.025, 20, 0.005);
      }
      s.bar('steel', [-0.55, deck, 0.05], [-0.58, deck + 0.7, 0.05], 0.011, 8);
      d.wrap('badge', () => face + 0.075, 0.001, (deck + low) / 2 + 0.02, 0.23, 0.23);
    }),
  );
  const legs = Array.from({ length: 4 }, (_, i) => {
    const turn = new Group();
    turn.rotation.y = Math.PI / 4 + (i / 4) * FULL;
    const hinge = new Group();
    hinge.position.set(0, deck - 0.16, wide * 0.92);
    const leg = yard.make((s) => {
      s.at(0, -(deck - 0.16), -wide * 0.92, () => {
        addLeg(s, [0, deck - 0.16, wide * 0.92], low - 0.02, foot, 0.19, 0.042);
      });
    });
    hinge.add(leg);
    turn.add(hinge);
    object.add(turn);
    return hinge;
  });
  const arm = new Group();
  arm.position.set(0.3, deck, -0.42);
  arm.add(
    yard.make((s) => {
      s.bar('dull', [0, 0, 0], [0, 0.34, 0], 0.024, 14);
      s.bar('dark', [0, 0.3, 0], [0, 0.4, 0], 0.045, 18);
    }),
  );
  const dish = new Group();
  dish.position.y = 0.42;
  dish.add(
    yard.make((s) => {
      addDish(s, 0.34);
    }),
  );
  arm.add(dish);
  object.add(arm);
  // Two rails for the rover. They hang on the front in three pieces, swing out and slide apart.
  const ramp = new Group();
  ramp.position.set(wide * 0.98, deck - 0.02, 0);
  const slides = [0, 1, 2].map((i) => {
    const piece = yard.make((s) => {
      for (const z of [-0.29, 0.29]) {
        const x = -0.018 * i;
        s.box('dull', [x, 0.35, z], [0.012, 0.7, 0.13 - 0.012 * i], 0.003);
        for (const side of [-1, 1])
          s.box(
            'bright',
            [x + 0.012, 0.35, z + side * (0.062 - 0.006 * i)],
            [0.024, 0.7, 0.007],
            0.002,
          );
        for (let k = 0; k < 5; k++)
          s.box('dark', [x + 0.009, 0.07 + k * 0.14, z], [0.008, 0.014, 0.1], 0.002);
      }
      s.bar('dull', [-0.02 * i, 0.6, -0.29], [-0.02 * i, 0.6, 0.29], 0.009, 10);
    });
    ramp.add(piece);
    return piece;
  });
  object.add(ramp);
  const rover = buildRover(yard);
  rover.object.position.set(0.12, deck, 0);
  object.add(rover.object);
  const lander: RobotLander = {
    object,
    nozzle: 0.3,
    bell: 0.17,
    size: 2.1,
    rover,
    legs: (share) => {
      for (const one of legs) one.rotation.x = -1.35 * (1 - share);
    },
    dish: (share) => {
      dish.rotation.set(0.15 - 0.5 * share, 0, -0.25 - 0.62 * share);
    },
    ramp: (share) => {
      ramp.rotation.z = -Math.PI + share * (Math.PI - RAMP);
      slides.forEach((piece, i) => {
        piece.position.y = i * 0.65 * Math.max(0, share * 1.6 - 0.6);
      });
    },
  };
  lander.legs(1);
  lander.dish(0);
  lander.ramp(0);
  return lander;
}
/** How far the ramp turns until its end lies on the ground, rad, and how long it is, m. */
export const RAMP = Math.PI / 2 + Math.asin((ROBOT.deck - 0.03) / 2);
export const RAMP_FROM = { x: ROBOT.wide * 0.98, y: ROBOT.deck } as const;

const CREW = { deck: 2.05, low: 0.95, wide: 2.05, foot: 3.1 } as const;
/** Where the ladder stands: its foot on the ground, and the porch above it. */
export const LADDER = { x: CREW.foot - 0.35, top: CREW.deck } as const;

/** The lander for two people: the lower half stays, the upper half brings them home. */
export function buildCrewLander(yard: Yard): CrewLander {
  const object = new Group();
  const { deck, low, wide, foot } = CREW;
  const lower = yard.make((s, d) => {
    octagon(s, 'foil', [
      [0, low],
      [wide, low],
      [wide, deck - 0.05],
      [0, deck - 0.05],
    ]);
    octagon(s, 'dull', [
      [0, deck - 0.055],
      [wide * 1.02, deck - 0.055],
      [wide * 1.02, deck],
      [0, deck],
    ]);
    octagon(s, 'dark', [
      [wide * 0.6, low - 0.05],
      [wide * 1.01, low - 0.045],
      [wide * 1.01, low + 0.05],
      [wide * 0.6, low + 0.05],
    ]);
    const face = wide * Math.cos(Math.PI / 8);
    s.ring(8, face, (deck + low) / 2, (i) => {
      for (const x of [-1, 1])
        s.box('dull', [x * 0.74, 0, 0.012], [0.03, deck - low - 0.1, 0.03], 0.006);
      if (i % 2 === 0 && i !== 2) {
        s.box(i === 0 ? 'white' : 'blanket', [0, 0, 0.03], [1.1, 0.74, 0.05], 0.02);
        for (const [x, y] of [
          [-0.5, 0.32],
          [0.5, 0.32],
          [-0.5, -0.32],
          [0.5, -0.32],
        ] as const)
          s.bar('bright', [x, y, 0.05], [x, y, 0.062], 0.014, 10, 0.003);
      } else if (i % 2 === 1) s.box('dark', [0, 0.2, 0.02], [0.7, 0.2, 0.03], 0.01);
    });
    s.at(0, 0.42, 0, () => {
      addBell(s, 0.52, 0.74);
    });
    s.ring(4, 0, 0, () => {
      s.at(0, 0, 1.05, () => {
        s.lathe('silver', ball(0.4, low + 0.02).slice(0, 8), { sides: 40, soft: true });
      });
    });
    // The porch with its rails, and the ladder down the front leg.
    s.box('dull', [wide + 0.16, deck + 0.01, 0], [0.72, 0.035, 0.86], 0.008);
    for (let i = 0; i < 6; i++)
      s.box('dark', [wide - 0.08 + i * 0.11, deck + 0.031, 0], [0.02, 0.012, 0.78], 0.002);
    for (const z of [-0.4, 0.4]) {
      s.pipe(
        'accent',
        [
          [wide - 0.12, deck, z],
          [wide - 0.1, deck + 0.7, z],
          [wide + 0.42, deck + 0.7, z],
          [wide + 0.47, deck, z],
        ],
        0.018,
        { sides: 10 },
      );
      s.bar('white', [wide + 0.5, deck, z * 0.62], [LADDER.x + 0.06, 0.62, z * 0.62], 0.022, 12);
    }
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const x = wide + 0.5 + (LADDER.x + 0.06 - wide - 0.5) * t;
      s.bar(
        'white',
        [x, deck + (0.62 - deck) * t, -0.25],
        [x, deck + (0.62 - deck) * t, 0.25],
        0.017,
        10,
      );
    }
    d.wrap('badge', () => face + 0.057, 0.001, (deck + low) / 2, 0.6, 0.6);
  }, 0.02);
  const legs = Array.from({ length: 4 }, (_, i) => {
    const turn = new Group();
    turn.rotation.y = Math.PI / 2 + (i / 4) * FULL;
    const hinge = new Group();
    hinge.position.set(0, deck - 0.2, wide * 0.94);
    hinge.add(
      yard.make((s) => {
        s.at(0, -(deck - 0.2), -wide * 0.94, () => {
          addLeg(s, [0, deck - 0.2, wide * 0.94], low + 0.02, foot, 0.44, 0.085);
        });
      }, 0.02),
    );
    turn.add(hinge);
    lower.add(turn);
    return hinge;
  });

  const upper = yard.make((s, d) => {
    const base = deck + 0.02;
    // The cabin lies across the flight: a short drum with a flat face that has two windows.
    s.at(0.32, base + 1.12, 0, () => {
      s.put(new Matrix4().makeRotationZ(-Math.PI / 2), () => {
        s.lathe(
          'paint',
          [
            [0, -0.95],
            [0.86, -0.95],
            [1.04, -0.78],
            [1.04, 0.52],
            [0.9, 0.78],
            [0, 0.78],
          ],
          { sides: 64, bevel: 0.02, every: 0.2 },
        );
        s.lathe(
          'accent',
          [
            [1.036, 0.3],
            [1.05, 0.31],
            [1.05, 0.44],
            [1.036, 0.45],
          ],
          { sides: 64 },
        );
        s.lathe(
          'dull',
          [
            [1.036, -0.62],
            [1.056, -0.61],
            [1.056, -0.55],
            [1.036, -0.54],
          ],
          { sides: 64 },
        );
        // The face with the windows leans back, so that both can look down.
        for (const z of [-0.44, 0.44])
          s.at(-0.26, 0.782, z, () => {
            s.box('dark', [0, 0.004, 0], [0.52, 0.03, 0.5], 0.03);
            s.box('steel', [0, 0.012, 0], [0.46, 0.03, 0.44], 0.03);
            s.box('glass', [0, 0.024, 0], [0.38, 0.022, 0.36], 0.02);
          });
        s.box('dull', [0.48, 0.79, 0], [0.86, 0.04, 0.72], 0.03);
      });
    });
    // Tanks on both sides, wrapped in foil, and the box of the electronics behind.
    for (const z of [-1, 1]) {
      s.at(-0.1, base + 0.66, z * 1.22, () => {
        s.lathe('foil', ball(0.56, 0), { sides: 44, soft: true });
        s.lathe(
          'dull',
          [
            [0.553, -0.03],
            [0.575, -0.025],
            [0.575, 0.025],
            [0.553, 0.03],
          ],
          { sides: 44 },
        );
      });
      s.bar('dull', [-0.1, base, z * 1.2], [-0.1, base + 0.2, z * 1.2], 0.3, 28, 0.01);
    }
    s.box('foil', [-1.02, base + 1.0, 0], [0.62, 1.42, 1.5], 0.06);
    s.box('white', [-1.36, base + 1.05, 0], [0.06, 1.1, 1.2], 0.02);
    for (let i = 0; i < 9; i++)
      s.box('dull', [-1.4, base + 0.6 + i * 0.11, 0], [0.03, 0.012, 1.1], 0.002);
    s.lathe(
      'dark',
      [
        [0, base - 0.02],
        [1.2, base - 0.02],
        [1.24, base + 0.02],
        [1.2, base + 0.12],
        [0, base + 0.12],
      ],
      { sides: 48 },
    );
    // The port on the roof, a round tank beside it, and the eyes that find the ship.
    s.at(0.2, 0, 0, () => {
      s.lathe(
        'white',
        [
          [0.62, base + 2.06],
          [0.62, base + 2.2],
          [0.5, base + 2.34],
          [0.42, base + 2.36],
          [0.42, base + 2.3],
          [0, base + 2.3],
        ],
        { sides: 44, bevel: 0.01 },
      );
      s.lathe(
        'steel',
        [
          [0.49, base + 2.33],
          [0.51, base + 2.345],
          [0.49, base + 2.375],
          [0.43, base + 2.37],
        ],
        { sides: 44 },
      );
      s.ring(3, 0.46, base + 2.4, () => {
        s.box('accent', [0, 0, 0], [0.12, 0.12, 0.02], 0.006);
      });
    });
    for (const [x, z] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const)
      s.at(x * 0.72 - 0.15, base + 1.72, z * 0.86, () => {
        s.turned(Math.atan2(x, z), () => {
          s.bar('dull', [0, 0, 0], [0, 0, 0.42], 0.03, 12);
          s.at(0, 0, 0.36, () => {
            addJets(s, 0.17);
          });
        });
      });
    s.bar('dull', [0.75, base + 2.05, -0.42], [0.75, base + 2.35, -0.42], 0.02, 12);
    s.bar('white', [0.78, base + 2.35, -0.42], [0.92, base + 2.35, -0.42], 0.09, 24, 0.01);
    s.bar('glass', [0.9, base + 2.35, -0.42], [0.93, base + 2.35, -0.42], 0.07, 22, 0.006);
    d.lift = 0;
    // The bell of the upper engine hides in the lower half until the two part.
    s.at(0, deck - 0.62, 0, () => {
      addBell(s, 0.34, 0.6);
    });
  }, 0.02);
  const hatch = new Group();
  hatch.position.set(1.135, deck + 0.66, 0.31);
  hatch.add(
    yard.make((s) => {
      s.box('white', [0, 0, -0.31], [0.035, 0.72, 0.6], 0.03);
      s.box('steel', [0.03, 0.02, -0.5], [0.03, 0.12, 0.03], 0.006);
    }),
  );
  upper.add(hatch);
  const arm = new Group();
  arm.position.set(-0.55, deck + 2.0, 0.62);
  arm.add(
    yard.make((s) => {
      s.bar('dull', [0, -0.3, 0], [0, 0.4, 0], 0.026, 14);
    }),
  );
  const dish = new Group();
  dish.position.y = 0.46;
  dish.add(
    yard.make((s) => {
      addDish(s, 0.42);
    }),
  );
  arm.add(dish);
  upper.add(arm);
  object.add(lower, upper);
  return {
    object,
    upper,
    lower,
    hatch,
    nozzle: 0.42,
    bell: 0.52,
    size: 4.6,
    legs: (share) => {
      for (const one of legs) one.rotation.x = -1.3 * (1 - share);
    },
    dish: (share) => {
      dish.rotation.set(-0.2 - 0.3 * share, 0, -0.3 - 0.6 * share);
    },
  };
}

/** The stage that pushed the lander out of its orbit round the Earth. Its top holds the lander. */
export function buildTug(yard: Yard, size: number): Group {
  const tug = yard.make((s, d) => {
    s.scaled(size, () => {
      s.lathe(
        'dull',
        [
          [0.9, -0.02],
          [0.92, 0],
          [0.86, 0.32],
          [0.84, 0.32],
          [0.88, 0],
        ],
        { sides: 56, bevel: 0.006 },
      );
      s.lathe(
        'paint',
        down([
          [0, -0.1],
          [0.9, -0.1],
          [0.96, -0.2],
          [0.96, -2.3],
          [0.84, -2.5],
          [0, -2.56],
        ]),
        { sides: 72, bevel: 0.02, every: 0.2 },
      );
      s.lathe(
        'accent',
        [
          [0.955, -0.62],
          [0.968, -0.61],
          [0.968, -0.42],
          [0.955, -0.41],
        ],
        { sides: 72 },
      );
      s.lathe(
        'foil',
        [
          [0.5, -2.62],
          [0.86, -2.48],
          [0.9, -2.3],
          [0.955, -2.28],
        ],
        { sides: 56 },
      );
      s.ring(4, 0.99, -2.05, () => {
        addJets(s, 0.13);
      });
      s.at(0, -3.4, 0, () => {
        addBell(s, 0.42, 0.86);
      });
      d.wrap('badge', () => 0.962, 1.2, -1.35, 0.8, 0.8);
    });
  }, 0.016);
  const holder = new Group();
  holder.add(tug);
  return holder;
}
