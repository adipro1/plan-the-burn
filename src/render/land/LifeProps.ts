import { CylinderGeometry, ExtrudeGeometry, Shape, Vector2 } from 'three';
import { LAND, LIFE_SPOTS, MEADOW } from '../../data/land.ts';
import type { Growth, Life } from '../../game/company/life.ts';
import { createRandom } from '../../sim/rng.ts';
import { Kit, type LookName, type Spot } from './Kit.ts';
import { bicycle } from './PlainBuildings.ts';

/**
 * Everything small that comes to the land with success, each put together and placed by hand.
 * All of it is one shape with one material, made again only when something new arrives.
 */
const FLOOR = LAND.level;

/** A place in the middle of the land, turned. Shapes are built around it, on the ground. */
const put = (kit: Kit, [x, z]: readonly [number, number], turn = 0, size = 1): Kit =>
  kit.at(x, z, turn, size, FLOOR);

/** A shade with a pole, in two colours. */
function parasol(kit: Kit, x: number, z: number, look: LookName, high = 2.5): void {
  kit.tube([x, 0, z], 0.035, high + 0.25, 'white', { sides: 8 });
  kit
    .cone([x, high - 0.15, z], 1.55, 0.55, look, 8)
    .cone([x, high - 0.03, z], 0.8, 0.46, 'white', 8);
  kit.tube([x, 0, z], 0.32, 0.08, 'stone', { sides: 10 });
}

function chair(kit: Kit, x: number, z: number, turn: number, look: LookName): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  kit.tilted([x, 0.45, z], [0.46, 0.05, 0.46], look, 0, turn);
  kit.tilted([x - s * 0.24, 0.72, z - c * 0.24], [0.46, 0.5, 0.05], look, -0.16, turn);
  for (const [a, b] of [
    [-0.18, -0.18],
    [0.18, -0.18],
    [-0.18, 0.18],
    [0.18, 0.18],
  ] as const) {
    const [px, pz] = [x + a * c + b * s, z - a * s + b * c];
    kit.beam([px, 0, pz], [px, 0.44, pz], 0.04, 'steel', 4);
  }
}

function roundTable(kit: Kit, x: number, z: number, look: LookName): void {
  kit.tube([x, 0.72, z], 0.55, 0.05, 'white', { sides: 16 }).tube([x, 0, z], 0.05, 0.72, 'steel');
  kit.tube([x + 0.18, 0.77, z + 0.1], 0.045, 0.1, 'white', { sides: 8 });
  kit.tube([x - 0.2, 0.77, z - 0.12], 0.045, 0.1, 'orange', { sides: 8 });
  for (const turn of [0.6, 2.7, 4.8])
    chair(kit, x - Math.sin(turn) * 0.95, z - Math.cos(turn) * 0.95, turn, look);
}

/** A bench that looks to the front. */
function bench(kit: Kit, x: number, z: number, turn = 0): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (a: number, y: number, b: number): Spot => [x + a * c + b * s, y, z - a * s + b * c];
  for (const b of [-0.14, 0.02, 0.18])
    kit.tilted(at(0, 0.45, b), [1.8, 0.05, 0.13], 'wood', 0, turn);
  for (const y of [0.66, 0.84]) kit.tilted(at(0, y, -0.25), [1.8, 0.13, 0.04], 'wood', -0.12, turn);
  for (const a of [-0.7, 0.7]) kit.tilted(at(a, 0.22, 0), [0.07, 0.44, 0.5], 'dark', 0, turn);
}

function lantern(kit: Kit, x: number, z: number): void {
  kit.tube([x, 0, z], 0.05, 0.85, 'dark', { sides: 8 }).tube([x, 0.95, z], 0.13, 0.04, 'dark');
}

/** A bed of flowers with a stone edge. */
function flowers(kit: Kit, x: number, z: number, w: number, d: number, seed: number): void {
  const random = createRandom(seed);
  kit.box([x, 0, z], [w, 0.22, d], 'stone').box([x, 0.1, z], [w - 0.24, 0.17, d - 0.24], 'soot');
  const looks: readonly LookName[] = ['red', 'yellow', 'pink', 'violet', 'white'];
  const rows = Math.max(2, Math.round(w / 0.42));
  const long = Math.round(d / 0.42);
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < long; j++) {
      const px = x - w / 2 + 0.3 + (i * (w - 0.6)) / Math.max(1, rows - 1) + random() * 0.12;
      const pz = z - d / 2 + 0.3 + (j * (d - 0.6)) / Math.max(1, long - 1) + random() * 0.12;
      const high = 0.3 + random() * 0.16;
      kit.cone([px, 0.2, pz], 0.17, high, 'leaf', 5);
      const look = looks[(Math.floor(j / 3) + i) % looks.length] ?? 'red';
      kit.ball([px, 0.24 + high, pz], 0.12, look, { sides: 5, flat: 0.7 });
    }
}

/** Where grass must not grow through a way: middle and size, m on the land. */
export const PATHS: readonly (readonly [x: number, z: number, w: number, d: number])[] = [
  [-28, 55.2, 17, 4.6],
  [-16.4, 50.6, 24.8, 1.9],
  [-20.6, 52.2, 1.8, 2.4],
  [39.5, 58.4, 13, 7],
  [27, 51.2, 47, 3.4],
  [57, 55.2, 15, 9.8],
  [8.9, 10.6, 11, 2.4],
];

/** A way of pale gravel with a soft edge. */
const path = (kit: Kit, x: number, z: number, w: number, d: number) =>
  kit.box([x, -0.2, z], [w, 0.225, d], 'gravel', { open: 1.75 });

const GROWN: Readonly<Record<Growth, (kit: Kit, life: Life) => void>> = {
  /** How it all began: a caravan, a folding table, and a lot of confidence. */
  camp(kit) {
    put(kit, LIFE_SPOTS.camp, 0.12);
    kit
      .box([0, 0.55, -1.2], [4.6, 1.75, 2], 'cream')
      .box([0, 0.55, -1.2], [4.64, 0.5, 2.04], 'orange');
    kit.tube([0, 2.28, -1.2], 1, 4.56, 'cream', { lying: 'x', sides: 20 });
    kit.box([0, 1.55, -0.18], [4.62, 0.09, 0.06], 'orange');
    kit
      .box([-1.35, 1.3, -0.17], [1.25, 0.72, 0.06], 'glass')
      .box([1.5, 1.35, -0.17], [0.9, 0.62, 0.06], 'glass');
    kit
      .box([0.35, 0.5, -0.17], [0.72, 1.85, 0.05], 'white')
      .box([0.35, 1.45, -0.14], [0.42, 0.5, 0.05], 'glass');
    kit.box([0.35, 0.18, 0.1], [0.7, 0.16, 0.42], 'steel');
    for (const x of [-0.5, 0.35])
      kit
        .tube([x, 0.34, -0.3], 0.34, 0.2, 'black', { lying: 'z' })
        .tube([x, 0.34, -0.18], 0.16, 0.03, 'chrome', { lying: 'z' });
    kit
      .beam([2.3, 0.5, -1.2], [3.5, 0.45, -1.2], 0.1, 'steel')
      .tube([3.4, 0, -1.2], 0.09, 0.45, 'dark');
    cat(kit, 0.9, 3.27, -1.2);
    // The striped roof over the table.
    for (let k = 0; k < 7; k++)
      kit.tilted([-1.9 + k * 0.6, 2.35, 0.86], [0.6, 0.05, 2.1], k % 2 ? 'white' : 'sky', 0.16);
    for (const x of [-2.15, 2]) kit.beam([x, 0, 1.85], [x, 2.2, 1.85], 0.05, 'steel');
    // A satellite dish that somebody has tied on, and the first plans on the table.
    kit.dish([-1.7, 3.35, -1.2], 0.55, 0.8);
    kit
      .box([-0.9, 0.7, 2.7], [1.8, 0.06, 0.8], 'white')
      .box([-1.2, 0.77, 2.7], [0.8, 0.012, 0.55], 'sky');
    kit.tube([-0.35, 0.77, 2.6], 0.05, 0.12, 'red', { sides: 8 });
    kit
      .box([-0.55, 0.77, 2.85], [0.34, 0.02, 0.24], 'dark')
      .tilted([-0.55, 0.9, 2.74], [0.34, 0.24, 0.02], 'screen', -0.2);
    for (const x of [-1.65, -0.15])
      for (const z of [2.4, 3]) kit.beam([x, 0, z], [x, 0.7, z], 0.04, 'steel', 4);
    chair(kit, -1.3, 3.6, Math.PI, 'blue');
    chair(kit, -0.4, 3.5, Math.PI + 0.3, 'red');
    kit
      .box([2.9, 0, 1.2], [0.75, 0.45, 0.5], 'sky')
      .box([2.9, 0.45, 1.2], [0.8, 0.1, 0.55], 'white');
    kit
      .tube([3.4, 0, 2.3], 0.36, 0.5, 'dark', { top: 0.42 })
      .tube([3.4, 0.5, 2.3], 0.44, 0.03, 'steel');
  },
  /** The board for the patches. The picture on it is a mesh of its own. */
  wall(kit) {
    put(kit, [0, 0]);
    // From the lane to the wall, so that nobody has to cross the wet grass.
    path(kit, -16.4, 50.6, 24.8, 1.9);
    path(kit, -20.6, 52.2, 1.8, 2.4);
    put(kit, LIFE_SPOTS.wall);
    path(kit, 0, 2.6, 17, 4.6);
    for (const x of [-7.1, -2.4, 2.4, 7.1]) {
      kit
        .box([x, 0, -0.28], [0.26, 5.75, 0.26], 'navy')
        .beam([x, 0, -2], [x, 4, -0.4], 0.16, 'navy');
      kit.box([x, 0, -0.28], [0.7, 0.16, 0.7], 'stone');
    }
    kit
      .box([0, 1.02, -0.1], [15.1, 4.76, 0.16], 'navy')
      .box([0, 5.7, 0], [15.4, 0.14, 0.62], 'foil');
    for (const x of [-7.6, 7.6]) kit.box([x, 1, -0.05], [0.16, 4.8, 0.3], 'foil');
    for (const x of [-5.4, 0, 5.4])
      kit
        .beam([x, 5.8, -0.1], [x, 6.15, 0.9], 0.06, 'dark')
        .tilted([x, 6.1, 0.95], [1.3, 0.1, 0.24], 'dark', 0.5);
    for (let x = -7.2; x <= 7.3; x += 0.9)
      kit.bush([x, 0, 0.72], 0.42, x % 1.8 > 0 ? 'leaf' : 'hedge');
  },
  coffee(kit) {
    put(kit, LIFE_SPOTS.coffee, -0.08);
    path(kit, 1.5, 1.4, 13, 7);
    // A small three-wheeled van with an open side.
    kit
      .box([-3, 0.55, -0.6], [3.4, 0.9, 1.8], 'sky')
      .box([-3, 1.45, -0.6], [3.4, 1.15, 1.8], 'cream');
    kit
      .box([-3, 1.5, 0.28], [2.6, 0.95, 0.08], 'black')
      .box([-3, 1.42, 0.52], [2.8, 0.07, 0.5], 'wood');
    kit.box([-3, 1.6, -0.2], [2.4, 0.7, 0.9], 'room', { open: 0.1, lamp: 0.24 });
    kit
      .box([-3.9, 1.5, 0.1], [0.5, 0.5, 0.36], 'chrome')
      .tube([-3.05, 1.5, 0.3], 0.08, 0.26, 'red', { sides: 8 });
    kit.box([-3, 2.6, -0.6], [3.6, 0.12, 2], 'white');
    for (let k = 0; k < 7; k++)
      kit.tilted([-4.5 + k * 0.5, 2.5, 0.8], [0.5, 0.05, 1], k % 2 ? 'white' : 'orange', 0.42);
    kit
      .box([-5.2, 0.55, -0.6], [1.1, 0.95, 1.7], 'sky')
      .tilted([-5.3, 1.8, -0.6], [0.9, 0.65, 1.6], 'glass', 0);
    kit.box([-5.2, 2.1, -0.6], [1.1, 0.1, 1.7], 'sky');
    kit
      .ball([-5.76, 0.95, -1.1], 0.13, 'lamp', { sides: 8 })
      .ball([-5.76, 0.95, -0.1], 0.13, 'lamp', { sides: 8 });
    for (const x of [-5.1, -2.2]) kit.tube([x, 0.32, 0.25], 0.32, 0.18, 'black', { lying: 'z' });
    // A cup as large as a barrel, so that nobody misses it.
    kit.lathe(
      [-3, 2.7, -0.7],
      [
        [0.34, 0],
        [0.5, 1.05],
        [0.54, 1.05],
        [0.54, 1.15],
        [0, 1.2],
      ],
      'white',
    );
    kit.lathe(
      [-3, 2.98, -0.7],
      [
        [0.415, 0],
        [0.475, 0.42],
      ],
      'orange',
    );
    for (const [x, z, look] of [
      [1, 0.2, 'orange'],
      [4.2, 1.4, 'sky'],
      [1.4, 3.3, 'yellow'],
      [5.6, 3.8, 'orange'],
    ] as const) {
      roundTable(kit, x, z, look);
      parasol(kit, x, z, look);
    }
    kit
      .box([-0.9, 0, 0.9], [0.5, 1, 0.06], 'black')
      .box([-0.9, 0.1, 0.94], [0.42, 0.8, 0.02], 'white');
    kit.tube([-6.4, 0, 0.9], 0.24, 0.8, 'green', { sides: 10 });
  },
  garden(kit) {
    put(kit, [0, 0]);
    for (const side of [-1, 1]) {
      flowers(kit, side * 6.6, 15, 1.6, 6, 3 + side);
      flowers(kit, side * 6.6, 37, 1.6, 5, 8 + side);
      bench(kit, side * 7.2, 21.4, -side * 1.57);
      bench(kit, side * 7.2, 31.6, -side * 1.57);
      kit.tube([side * 7.2, 0, 23.2], 0.24, 0.8, 'dark', { sides: 10 });
      for (const z of [9, 19, 28, 34, 41, 47]) lantern(kit, side * 5.3, z);
      for (const z of [26.3, 45]) {
        kit
          .tube([side * 7, 0, z], 0.6, 0.6, 'stone', { top: 0.75 })
          .ball([side * 7, 1.1, z], 0.72, 'leaf', { sides: 9 });
      }
    }
    flowers(kit, -18.6, 57, 1.4, 6, 21);
    // The way to the lawns in the front.
    path(kit, 27, 50.6, 46, 1.9);
  },
  /** The foot of the great dish. What turns is a mesh of its own. */
  dish(kit) {
    put(kit, LIFE_SPOTS.dish);
    kit.box([0, 0, 0], [8, 0.18, 8], 'concrete', { open: 1.6 });
    kit
      .tube([0, 0.18, 0], 1.9, 0.6, 'stone', { sides: 24 })
      .tube([0, 0.7, 0], 1.25, 3.3, 'white', { top: 0.9 });
    kit.tube([0, 4, 0], 1.05, 0.3, 'steel').ladder([0, 0.7, 1.22], 3.4);
    kit
      .box([-3, 0.18, 2.6], [1.3, 1.5, 0.8], 'sheet')
      .box([-3, 1.68, 2.6], [1.4, 0.08, 0.9], 'dark');
    kit.pipe(
      [
        [-2.4, 0.3, 2.6],
        [-1, 0.3, 2.6],
        [-1, 0.3, 0.8],
      ],
      0.08,
      'black',
    );
    kit.rail([-3.8, 0.18, 3.8], [3.8, 0.18, 3.8], 'yellow');
  },
  /** Everybody's first dream, at a size that they can afford. */
  rocket(kit) {
    put(kit, LIFE_SPOTS.rocket);
    kit
      .tube([0, 0, 0], 2.9, 0.3, 'stone', { sides: 32 })
      .tube([0, 0.3, 0], 2.2, 0.45, 'concrete', { sides: 32 });
    kit.box([0, 0.3, 2.15], [1.5, 0.75, 0.16], 'foil');
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      kit.tilted([Math.cos(a) * 1.15, 2, Math.sin(a) * 1.15], [1.1, 2, 0.1], 'red', 0, -a);
      kit.beam(
        [Math.cos(a) * 1.6, 0.75, Math.sin(a) * 1.6],
        [Math.cos(a) * 1.5, 1.4, Math.sin(a) * 1.5],
        0.16,
        'steel',
      );
    }
    kit.lathe(
      [0, 1, 0],
      [
        [0.62, 0],
        [0.42, 0.5],
        [0.3, 0.75],
      ],
      'dark',
    );
    kit
      .tube([0, 1.7, 0], 0.88, 7, 'gloss', { sides: 28 })
      .tube([0, 3.4, 0], 0.89, 0.5, 'navy', { sides: 28 });
    kit
      .tube([0, 7, 0], 0.895, 0.34, 'foil', { sides: 28 })
      .tube([0, 5.9, 0], 0.89, 0.16, 'navy', { sides: 28 });
    kit.lathe(
      [0, 8.7, 0],
      [
        [0.88, 0],
        [0.98, 0.2],
        [0.98, 1.5],
        [0.8, 2.4],
        [0.45, 3.1],
        [0, 3.6],
      ],
      'gloss',
      28,
    );
    for (const [y, r] of [
      [4.7, 0.9],
      [9.6, 0.99],
    ] as const)
      kit.tube([0, y, r - 0.04], 0.26, 0.1, 'glass', { lying: 'z' });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + 0.3;
      kit.bush([Math.cos(a) * 3.5, 0, Math.sin(a) * 3.5], 0.5, k % 2 ? 'leaf' : 'hedge');
    }
  },
  /** Roofs of solar cells over the cars. */
  solar(kit) {
    put(kit, LIFE_SPOTS.solar);
    for (const x of [-12, -4, 4, 12]) {
      for (const z of [-1.8]) kit.box([x, 0, z], [0.24, 2.7, 0.3], 'white');
      kit.beam([x, 2.55, -2.8], [x, 3.5, 3], 0.2, 'white', 4);
    }
    for (const z of [-2.4, 2.6])
      kit.box([0, 2.55 + (z + 2.8) * 0.164, z], [25, 0.16, 0.16], 'steel');
    for (let k = 0; k < 13; k++)
      for (const [b, y] of [
        [-1.35, 2.98],
        [1.55, 3.45],
      ] as const) {
        kit.tilted([-12 + k * 2, y, b], [1.92, 0.07, 2.84], 'cell', -0.162);
        kit.tilted([-12 + k * 2, y + 0.04, b], [0.05, 0.06, 2.84], 'steel', -0.162);
        for (const row of [-0.95, 0, 0.95])
          kit.tilted(
            [-12 + k * 2, y + 0.045 + row * 0.16, b + row],
            [1.92, 0.05, 0.035],
            'steel',
            -0.162,
          );
      }
    for (const x of [-9.6, 0, 9.6])
      kit
        .box([x, 0, -2.6], [0.4, 1.3, 0.3], 'green')
        .box([x, 0.9, -2.44], [0.24, 0.2, 0.04], 'screen');
  },
  playground(kit) {
    put(kit, LIFE_SPOTS.playground, 0.1);
    kit.box([0, -0.2, 0], [13, 0.24, 9], 'cream', { open: 1.6 });
    for (const [a, b, w, d] of [
      [0, -4.5, 13.2, 0.2],
      [0, 4.5, 13.2, 0.2],
      [-6.5, 0, 0.2, 9],
      [6.5, 0, 0.2, 9],
    ] as const)
      kit.box([a, 0, b], [w, 0.28, d], 'plank');
    // A rocket to climb into, with a slide coming out of its door.
    kit
      .tube([-3, 1.6, -1.4], 1.05, 3, 'red', { sides: 16 })
      .cone([-3, 4.6, -1.4], 1.25, 1.9, 'yellow');
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.8;
      kit.beam(
        [-3 + Math.cos(a) * 1.7, 0, -1.4 + Math.sin(a) * 1.7],
        [-3 + Math.cos(a) * 0.9, 2.6, -1.4 + Math.sin(a) * 0.9],
        0.24,
        'yellow',
      );
    }
    kit
      .tube([-3, 3.1, -0.42], 0.42, 0.2, 'sky', { lying: 'z' })
      .tube([-3, 1.5, -1.4], 1.3, 0.14, 'wood');
    kit.tilted([-1.3, 0.98, -1.4], [3, 0.08, 0.8], 'sky', 0, 0);
    kit.beam([-1.9, 1.75, -1.4], [1.1, 0.25, -1.4], 0.7, 'sky', 4);
    for (const z of [-1.8, -1]) kit.beam([-1.9, 2.05, z], [1.1, 0.55, z], 0.09, 'white');
    kit.ladder([-3, 0, 0.2], 1.7, 'white');
    // Swings.
    for (const x of [1.2, 5.2])
      for (const z of [-1.1, 1.1]) kit.beam([x, 2.7, 1.6], [x, 0, 1.6 + z], 0.12, 'sky');
    kit.beam([1.2, 2.7, 1.6], [5.2, 2.7, 1.6], 0.12, 'sky');
    for (const x of [2.4, 4]) {
      for (const a of [-0.24, 0.24])
        kit.beam([x + a, 2.7, 1.6], [x + a, 0.6, 1.6], 0.025, 'steel', 4);
      kit.box([x, 0.56, 1.6], [0.6, 0.06, 0.24], 'orange');
    }
    // Planets on springs.
    for (const [x, z, r, look] of [
      [-4.6, 2.6, 0.42, 'orange'],
      [-2.4, 3, 0.34, 'sky'],
      [-0.6, 2.7, 0.38, 'violet'],
    ] as const) {
      kit.tube([x, 0, z], 0.08, 0.45, 'steel').ball([x, 0.75, z], r, look, { sides: 12 });
      if (look === 'orange') kit.tube([x, 0.73, z], r * 1.65, 0.05, 'yellow', { sides: 20 });
    }
    bench(kit, -7.4, 1.6, 1.57);
  },
  helipad(kit) {
    put(kit, LIFE_SPOTS.helipad);
    kit.tube([0, -0.2, 0], 5.4, 0.28, 'asphalt', { sides: 40 });
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      if (k % 2)
        kit.tilted(
          [Math.cos(a) * 4.9, 0.085, Math.sin(a) * 4.9],
          [0.2, 0.02, 0.78],
          'white',
          0,
          -a,
        );
    }
    for (const x of [-1.5, 1.5]) kit.box([x, 0.08, 0], [0.5, 0.015, 3.8], 'white');
    kit.box([0, 0.08, 0], [3, 0.015, 0.5], 'white');
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      kit.tube([Math.cos(a) * 5.25, 0.08, Math.sin(a) * 5.25], 0.1, 0.14, 'lamp', { sides: 8 });
    }
    // The helicopter: round and small, with its blades tied for the night.
    put(kit, LIFE_SPOTS.helipad, 0.75, 0.92);
    kit
      .ball([-0.6, 1.5, 0], 1.05, 'orange', { long: 1.5, sides: 20 })
      .ball([-1.15, 1.62, 0], 0.98, 'glass', { long: 1.25, sides: 18 });
    kit
      .box([-0.2, 1.05, 0], [2.6, 0.5, 1.5], 'white')
      .box([0.2, 2.25, 0], [1.3, 0.55, 0.9], 'orange');
    kit
      .beam([0.6, 1.85, 0], [4.6, 2.2, 0], 0.32, 'orange', 10)
      .tilted([4.6, 2.6, 0], [0.55, 1.1, 0.09], 'white', 0);
    kit
      .tube([4.62, 2.3, 0.16], 0.62, 0.03, 'dark', { lying: 'z' })
      .tube([0.1, 2.8, 0], 0.09, 0.5, 'dark');
    kit
      .box([0.1, 3.26, 0], [7.8, 0.045, 0.24], 'dark')
      .box([0.1, 3.24, 0], [0.24, 0.045, 7.8], 'dark');
    for (const z of [-0.85, 0.85]) {
      kit.beam([-1.9, 0.2, z], [1.5, 0.2, z], 0.1, 'steel');
      for (const x of [-1, 0.8]) kit.beam([x, 0.2, z], [x, 1.1, z * 0.6], 0.08, 'steel');
    }
  },
  /** A telescope for clear nights. */
  dome(kit) {
    put(kit, LIFE_SPOTS.dome, 1.1);
    kit
      .tube([0, 0, 0], 3, 2.7, 'white', { sides: 32 })
      .tube([0, 2.6, 0], 3.12, 0.3, 'navy', { sides: 32 });
    kit.dome([0, 2.9, 0], 3, 'gloss', 32);
    kit.tilted([0, 4.7, 1.72], [1.15, 2.9, 0.5], 'black', -0.78).door([0, 0.05, 2.95], 'navy');
    for (const x of [-0.68, 0.68]) kit.tilted([x, 4.78, 1.82], [0.14, 3.1, 0.5], 'steel', -0.78);
    kit
      .beam([0, 3.9, 0.9], [0, 5.5, 2.35], 0.7, 'steel', 14)
      .box([0, 0, 3.6], [1.8, 0.16, 1.2], 'stone');
  },
  /** The winch that holds the blimp. */
  blimp(kit) {
    put(kit, LIFE_SPOTS.blimp);
    kit
      .box([0, 0, 0], [3, 0.16, 3], 'concrete', { open: 1.6 })
      .box([0, 0.16, 0], [1.4, 0.8, 1], 'yellow');
    kit.tube([0, 1.1, 0], 0.42, 0.9, 'dark', { lying: 'x' });
  },
  /** The new gate: an arch with an orbit around it, and the first satellite in gold. */
  ring(kit) {
    put(kit, LIFE_SPOTS.ring);
    const top = 7.4;
    for (const side of [-1, 1]) {
      kit
        .box([side * 7.6, 0, 0], [1.3, 1.1, 1.3], 'stone')
        .box([side * 7.6, 1.1, 0], [0.7, top - 1, 0.7], 'gloss');
      kit
        .box([side * 7.6, 1.1, 0.4], [0.3, top - 1.2, 0.06], 'lamp')
        .box([side * 7.6, 1.1, 0], [0.9, 0.16, 0.9], 'foil');
    }
    kit.box([0, top, 0], [16.4, 0.7, 0.8], 'navy').box([0, top + 0.7, 0], [16.6, 0.12, 1], 'foil');
    kit.box([0, top - 0.06, 0], [16.4, 0.08, 0.86], 'foil');
    kit
      .ball([0, top + 2.5, 0], 1.25, 'sky', { sides: 24 })
      .tube([0, top + 0.7, 0], 0.4, 0.7, 'navy');
    const orbit = (a: number): Spot => {
      const [x, z] = [Math.cos(a) * 2.9, Math.sin(a) * 2.5];
      return [x, top + 2.5 + x * 0.34, z];
    };
    for (let k = 0; k < 36; k++)
      kit.beam(orbit((k / 36) * Math.PI * 2), orbit(((k + 1) / 36) * Math.PI * 2), 0.13, 'foil');
    const [x, y, z] = orbit(0.62);
    kit.box([x, y - 0.35, z], [0.6, 0.7, 0.6], 'foil');
    for (const side of [-1, 1]) kit.box([x + side * 0.85, y - 0.2, z], [1, 0.42, 0.06], 'cell');
  },
};

/** Behind the wall, m from its middle. */
const FLAGS = [-5.6, 0, 5.6] as const;
/** Where the added flags fly: foot of the pole, and which of the two cloths. */
export const flagsOf = (life: Life): readonly (readonly [x: number, z: number, kind: number])[] => {
  if (!life.grown.includes('wall')) return [];
  const [x, z] = LIFE_SPOTS.wall;
  return FLAGS.map((dx, i) => [x + dx, z - 2.6, i % 2] as const);
};

/** Poles for the added flags. They are always drawn: without them the flags would float far off. */
export function flagPoles(life: Life): Kit {
  const kit = new Kit();
  for (const [x, z] of flagsOf(life)) {
    put(kit, [x, z]);
    kit.tube([0, 0, 0], 0.07, 9.6, 'white', { top: 0.035, sides: 8 });
    kit.ball([0, 9.66, 0], 0.1, 'foil', { sides: 6 });
  }
  return kit;
}

/** The harbour cat. It sits where the sun is and looks at the sea. */
function cat(kit: Kit, x: number, y: number, z: number): void {
  kit
    .lathe(
      [x, y, z],
      [
        [0.02, 0],
        [0.13, 0.03],
        [0.135, 0.12],
        [0.09, 0.27],
        [0.06, 0.4],
      ],
      'orange',
    )
    .ball([x, y + 0.42, z - 0.07], 0.085, 'orange', { sides: 8 })
    .ball([x, y + 0.39, z - 0.15], 0.035, 'white', { sides: 6 })
    .beam([x + 0.05, y + 0.03, z + 0.15], [x + 0.3, y + 0.05, z + 0.12], 0.05, 'orange', 5);
  for (const side of [-1, 1]) {
    kit.cone([x + side * 0.05, y + 0.47, z - 0.07], 0.034, 0.075, 'orange', 4);
    kit.beam(
      [x + side * 0.05, y, z - 0.1],
      [x + side * 0.045, y + 0.24, z - 0.07],
      0.045,
      'white',
      5,
    );
  }
}

/** Somebody's dog. It sits in the first row and looks up, like everybody else. */
function dog(kit: Kit): void {
  kit
    .ball([0, 0.2, 0.12], 0.19, 'plank', { flat: 0.95, long: 1.15, sides: 10 })
    .ball([0, 0.38, -0.02], 0.145, 'plank', { flat: 1.55, sides: 10 })
    .ball([0, 0.36, -0.1], 0.1, 'cream', { flat: 1.4, sides: 8 })
    .ball([0, 0.7, -0.08], 0.125, 'plank', { long: 1.1, sides: 10 })
    .ball([0, 0.7, -0.22], 0.062, 'cream', { sides: 8 })
    .ball([0, 0.725, -0.28], 0.024, 'black', { sides: 6 })
    .tube([0, 0.565, -0.05], 0.105, 0.04, 'red', { sides: 10 })
    .beam([0, 0.08, 0.3], [0.13, 0.3, 0.46], 0.055, 'plank', 6);
  for (const side of [-1, 1]) {
    kit.ball([side * 0.125, 0.69, -0.04], 0.05, 'soot', { flat: 1.7, sides: 7 });
    kit.beam([side * 0.08, 0, -0.17], [side * 0.075, 0.36, -0.08], 0.07, 'plank', 6);
    kit.ball([side * 0.13, 0.06, 0.05], 0.075, 'plank', { long: 1.9, sides: 7 });
  }
}

/** What was left of the first loss, on show, with a small sign. Nobody hides it here. */
function wreck(kit: Kit): void {
  put(kit, LIFE_SPOTS.wreck, 0.3);
  kit.box([0, 0, 0], [6.4, 0.3, 4], 'stone').box([0, 0.3, 0], [6, 0.06, 3.6], 'gravel');
  kit
    .tilted([-0.9, 1.15, 0], [2.4, 1.5, 1.5], 'soot', 0.35, 0.5)
    .tilted([-0.75, 1.5, 0.35], [1.5, 1, 1.2], 'sheet', 0.35, 0.5);
  kit
    .tilted([1.5, 0.95, 0.4], [1.9, 0.08, 1.1], 'cell', 0.9, -0.5)
    .tilted([1.7, 0.7, -0.7], [1.3, 0.07, 0.9], 'cell', -0.4, 0.8);
  kit
    .beam([-1.4, 1.6, 0.2], [-2.6, 2.9, 0.7], 0.07, 'steel')
    .beam([-0.4, 1.8, -0.3], [0.5, 2.7, -0.9], 0.06, 'steel');
  kit
    .lathe(
      [0.5, 0.36, 1.1],
      [
        [0.62, 0],
        [0.4, 0.5],
        [0.26, 0.8],
      ],
      'soot',
    )
    .tilted([2.6, 0.62, 1.2], [0.7, 0.5, 0.05], 'foil', 0.5);
  kit
    .box([-2.2, 0.36, 1.5], [0.08, 0.7, 0.08], 'dark')
    .tilted([-2.2, 1.1, 1.52], [1, 0.62, 0.06], 'white', -0.5);
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    kit.tube([a * 3.4, 0, b * 2.2], 0.06, 0.95, 'foil', { sides: 8 });
  for (const b of [-2.2, 2.2]) kit.beam([-3.4, 0.85, b], [3.4, 0.85, b], 0.05, 'red');
  for (const a of [-3.4, 3.4]) kit.beam([a, 0.85, -2.2], [a, 0.85, 2.2], 0.05, 'red');
}

/** Bays for the crew's cars, x to the right of the lane. */
export const CAR_BAYS = Array.from({ length: 9 }, (_, i) => [51.6 + i * 2.7, 56.8] as const);

/** The fire place in front of the wall. It is always there, but it only burns after a flight. */
function firePlace(kit: Kit): void {
  put(kit, LIFE_SPOTS.fire);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    kit.ball([Math.cos(a) * 1.15, 0.12, Math.sin(a) * 1.15], 0.24, 'stone', { sides: 6 });
  }
  kit.tube([0, 0, 0], 1.05, 0.05, 'soot');
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.2;
    kit.beam(
      [Math.cos(a) * 0.8, 0.05, Math.sin(a) * 0.8],
      [Math.cos(a) * 0.1, 0.85, Math.sin(a) * 0.1],
      0.17,
      'plank',
    );
  }
  for (const [a, r] of [
    [0.7, 3],
    [2.5, 3.1],
    [4.4, 3],
  ] as const)
    kit.beam(
      [Math.cos(a) * r - Math.sin(a) * 0.9, 0.24, Math.sin(a) * r + Math.cos(a) * 0.9],
      [Math.cos(a) * r + Math.sin(a) * 0.9, 0.24, Math.sin(a) * r - Math.cos(a) * 0.9],
      0.42,
      'plank',
      10,
    );
}

export function lifeProps(life: Life): Kit {
  const kit = new Kit();
  for (const name of life.grown) GROWN[name](kit, life);
  if (life.grown.includes('wall')) firePlace(kit);
  if (life.wreck) wreck(kit);
  if (life.cars > 0) {
    // As many bays as cars, and one that is free.
    put(kit, [0, 0]);
    const bays = Math.min(CAR_BAYS.length, life.cars + 1);
    const wide = bays * 2.7 + 0.6;
    const [first] = CAR_BAYS[0] ?? [51.6];
    path(kit, first - 1.65 + wide / 2, 56.9, wide, 6.4);
    path(kit, 27, 51.6, 47, 2.6);
    path(kit, first - 1.65 + wide / 2, 52.2, wide, 3.2);
    for (let i = 0; i <= bays; i++)
      kit.box([first - 1.35 + i * 2.7, 0.03, 56.9], [0.09, 0.012, 5], 'white');
  }
  if (life.bicycles > 0) {
    put(kit, [0, 0]);
    path(kit, 8.9, 10.6, 11, 2.4);
    const looks = ['red', 'sky', 'yellow', 'green'] as const;
    for (let i = 0; i < life.bicycles; i++) {
      const x = 9.3 + i * 0.66;
      put(kit, [0, 0]);
      kit.box([x + 0.2, 0, 10.6], [0.05, 0.75, 0.9], 'steel');
      bicycle(kit, x, 10.6, looks[i % looks.length] ?? 'red', FLOOR);
    }
  }
  return kit;
}

/** Ropes with small lamps: from, to, how far they hang down and how many lamps. */
function strings(life: Life, party: boolean): (readonly [from: Spot, to: Spot, lamps: number])[] {
  const list: (readonly [Spot, Spot, number])[] = [];
  if (life.grown.length === 0) return list;
  const [cx, cz] = LIFE_SPOTS.camp;
  list.push([[cx - 2.2, 2.4, cz + 1.9], [cx + 2, 2.4, cz + 1.4], 8]);
  if (life.grown.includes('coffee')) {
    const [x, z] = LIFE_SPOTS.coffee;
    const posts: Spot[] = [
      [x - 1.4, 3.6, z + 4.6],
      [x + 7.4, 3.6, z + 5.2],
      [x + 7, 3.6, z - 1.2],
      [x - 1.4, 3.3, z - 0.6],
    ];
    posts.forEach((post, i) => list.push([post, posts[(i + 1) % 4] ?? post, 12]));
  }
  if (life.grown.includes('wall')) {
    const [x, z] = LIFE_SPOTS.wall;
    list.push([[x - 7.4, 5.9, z + 0.2], [x + 7.4, 5.9, z + 0.2], 20]);
    if (party) {
      for (const side of [-1, 1])
        list.push([[x + side * 7.4, 5.8, z], [x + side * 9, 4, z + 11], 14]);
      list.push([[x - 9, 4, z + 11], [x + 9, 4, z + 11], 20]);
    }
  }
  if (life.grown.includes('garden'))
    for (const side of [-1, 1])
      for (const z of [9, 19, 28, 34, 41, 47])
        list.push([[side * 5.3, 0.88, z], [side * 5.3, 0.88, z], 1]);
  return list;
}

/** All the small lamps, m on the land. */
export function bulbs(life: Life, party: boolean): Spot[] {
  return strings(life, party).flatMap(([a, b, lamps]) =>
    Array.from({ length: lamps }, (_, i): Spot => {
      const s = lamps === 1 ? 0 : i / (lamps - 1);
      const sag = lamps === 1 ? 0 : 0.9 * 4 * s * (1 - s);
      return [
        a[0] + (b[0] - a[0]) * s,
        FLOOR + a[1] + (b[1] - a[1]) * s - sag,
        a[2] + (b[2] - a[2]) * s,
      ];
    }),
  );
}

/** What turns on the foot of the dish, around the top of its tower. */
export function bigDish(): Kit {
  const kit = new Kit();
  kit.box([0, 0, 0], [1.7, 0.7, 1.5], 'sheet');
  for (const x of [-0.75, 0.75]) kit.box([x, 0.4, 0], [0.24, 1.5, 1], 'white');
  return kit.dish([0, 1.8, 0.3], 4.3, 0.95).tilted([0, 1.4, -0.7], [1.2, 1, 1], 'steel', 0.5);
}

/** A small airship in the colours of the agency. It hangs on a rope and sways. */
export function blimp(): Kit {
  const kit = new Kit();
  kit
    .ball([0, 0, 0], 2, 'gloss', { long: 2.7, sides: 28 })
    .ball([0, 0, 0], 2.02, 'navy', { long: 2.62, flat: 0.34, sides: 28 });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    kit.beam([4, 0, 0], [5.6, Math.sin(a) * 1.9, Math.cos(a) * 1.9], 0.12, 'steel');
    kit.beam(
      [4.2, Math.sin(a) * 0.9, Math.cos(a) * 0.9],
      [5.8, Math.sin(a) * 1.8, Math.cos(a) * 1.8],
      0.7,
      'foil',
      4,
    );
  }
  kit
    .box([-0.4, -2.75, 0], [1.9, 0.75, 0.9], 'orange')
    .box([-0.4, -2.5, 0], [1.94, 0.36, 0.94], 'glass');
  return kit.beam([-0.4, -2.7, 0], [-1.6, -22.6, 0], 0.05, 'dark', 4);
}
export const BLIMP_HEIGHT = 24;

/** How large the camp of the guests is: with friends, with a crowd, or as a small town. */
export const fairSize = (guests: number): 1 | 2 | 3 => (guests < 60 ? 1 : guests < 190 ? 2 : 3);

/** Blankets, telescopes, tents and tables on the meadow. `height` tells how high the ground is. */
export function fair(size: 1 | 2 | 3, height: (x: number, z: number) => number): Kit {
  const kit = new Kit();
  const random = createRandom(41);
  const at = (x: number, z: number, turn = 0, scale = 1) => kit.at(x, z, turn, scale, height(x, z));
  const colors: readonly LookName[] = ['red', 'sky', 'yellow', 'cream', 'violet', 'orange'];
  const [ex, ez] = MEADOW.eye;
  at(ex + 0.5, ez - 7.4, 0.25);
  dog(kit);
  const blankets = [0, 5, 22, 46][size] ?? 0;
  for (let k = 0; k < blankets; k++) {
    const wide = 9 + 26 * Math.sqrt(k / 46) * 2;
    const x = Math.min(
      MEADOW.east - 4,
      Math.max(MEADOW.west + 4, ex + (random() - 0.5) * 2 * wide),
    );
    const z = MEADOW.south - 6 - random() * 22;
    if (Math.hypot(x - ex, z - ez) < 9) continue;
    at(x, z, random() * 3);
    const look = colors[k % colors.length] ?? 'red';
    kit.box([0, 0.02, 0], [2.1, 0.03, 1.6], look).box([0, 0.045, 0], [2.1, 0.01, 0.22], 'white');
    if (k % 3 === 0)
      kit
        .box([0.7, 0.05, 0.4], [0.5, 0.32, 0.34], 'white')
        .box([0.7, 0.37, 0.4], [0.54, 0.07, 0.38], 'sky');
    if (k % 4 === 1) kit.box([-0.6, 0.05, 0.3], [0.4, 0.22, 0.3], 'wood');
  }
  // Telescopes on three legs that look at the pad.
  const scopes = [0, 2, 5, 9][size] ?? 0;
  for (let k = 0; k < scopes; k++) {
    const side = k % 2 ? 1 : -1;
    at(ex + side * (5.5 + k * 5.2), -181 - (k % 3) * 5, 0.15);
    for (const a of [0.5, 2.6, 4.7])
      kit.beam([Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5], [0, 1.15, 0], 0.05, 'dark');
    kit.beam([0, 1.1, 0.4], [0, 1.45, -0.7], 0.2, k % 2 ? 'white' : 'red', 12);
  }
  for (let i = 0; i < ([0, 2, 8, 16][size] ?? 0); i++) {
    const k = Math.floor(i / 2);
    at(6 + (i % 2 ? 1 : -1) * (40 + k * 3.4), -169 + (k % 2) * 0.6, 1.57 + (k % 3) * 0.06 - 0.05);
    guestCar(kit, CAR_LOOKS[i % CAR_LOOKS.length] ?? 'gloss');
  }
  if (size === 1) return kit;
  const tents = [
    [-34, -174, 'orange'],
    [-41, -176, 'cream'],
    [44, -174, 'sky'],
    [51, -176, 'red'],
    [-48, -173, 'yellow'],
    [58, -173.5, 'cream'],
    [-55, -177, 'sky'],
    [65, -176.5, 'violet'],
    [-62, -174, 'red'],
  ] as const;
  for (const [x, z, look] of tents.slice(0, size === 2 ? 4 : 9)) {
    at(x, z, random() * 3);
    kit.cone([0, 1, 0], 2.5, 1.7, look, 8).tube([0, 0, 0], 2.45, 1, 'cream', { sides: 8 });
    kit
      .tube([0, 2.6, 0], 0.04, 0.9, 'white', { sides: 6 })
      .tilted([0.35, 3.3, 0], [0.7, 0.36, 0.03], 'foil', 0);
    kit.tilted([0, 0.72, 2.24], [1, 1.44, 0.12], 'black', 0);
  }
  // Something warm to eat, and an ice cream van if it is worth the way.
  for (const [x, look] of [
    [-22, 'orange'],
    [33, 'sky'],
  ] as const) {
    at(x, -172.6, x > 0 ? 3.3 : 2.9);
    kit.box([0, 0, 0], [3.4, 1, 0.8], 'white').box([0, 1, 0], [3.6, 0.07, 1], 'wood');
    for (const [a, b] of [
      [-1.8, 0.7],
      [1.8, 0.7],
      [-1.8, -1.5],
      [1.8, -1.5],
    ] as const)
      kit.beam([a, 0, b], [a, 2.5, b], 0.08, 'steel');
    for (let k = 0; k < 7; k++)
      kit.tilted([-1.62 + k * 0.54, 2.6, -0.4], [0.54, 0.05, 2.5], k % 2 ? 'white' : look, 0.12);
    kit
      .box([-0.8, 1.07, 0], [0.8, 0.36, 0.5], 'chrome')
      .box([0.9, 1.07, 0.1], [0.5, 0.3, 0.3], 'red');
  }
  if (size === 3) {
    at(6, -171.6);
    for (const x of [-11, 11]) kit.beam([x, 0, 0], [x, 4.2, 0], 0.12, 'steel');
  }
  return kit;
}

/** A flat outline made into a solid piece, across the middle. */
const cut = (shape: Shape, wide: number) =>
  new ExtrudeGeometry(shape, { depth: wide, bevelEnabled: false }).translate(0, 0, -wide / 2);

/**
 * A car of the guests, seen from far away or from behind. The cars of the car park have a hundred
 * times as many triangles, which nobody would see out here.
 */
function guestCar(kit: Kit, look: LookName): void {
  const side = new Shape(
    [
      [-2.1, 0.32],
      [2.05, 0.32],
      [2.1, 0.66],
      [1.95, 0.84],
      [0.95, 0.96],
      [-2, 0.98],
      [-2.12, 0.8],
    ].map(([x, y]) => new Vector2(x, y)),
  );
  const top = new Shape(
    [
      [-1.98, 0.96],
      [1.02, 0.94],
      [0.3, 1.42],
      [-1.5, 1.44],
    ].map(([x, y]) => new Vector2(x, y)),
  );
  kit.add(cut(side, 1.72), look).add(cut(top, 1.5), 'glass');
  kit.box([-0.6, 1.42, 0], [1.75, 0.05, 1.46], look);
  for (const x of [-1.32, 1.3])
    for (const z of [-0.8, 0.8])
      kit.add(
        new CylinderGeometry(0.32, 0.32, 0.2, 10).rotateX(Math.PI / 2).translate(x, 0.32, z),
        'black',
      );
}
const CAR_LOOKS: readonly LookName[] = ['gloss', 'blue', 'red', 'sheet', 'navy', 'white', 'dark'];
