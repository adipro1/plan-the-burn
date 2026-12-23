/**
 * Where things stand on the player's land, m. x points east, z points south, y up from the sea.
 * The ground is drawn by `land/ground.py`, which uses the same numbers.
 */
export const LAND = {
  /** Height of the land above the sea. */
  level: 24,
  /** Width of the detailed ground picture, which lies around (0, 0). */
  near: 512,
  hall: [44, -30],
  office: [-52, 22],
} as const;

/** The launch pad of the neighbouring spaceport, across the bay. */
export const PAD = {
  at: [-420, -3050],
  level: 9,
  /** Height of the nozzles above the ground while the rocket stands on the pad. */
  mount: 6.8,
} as const;

/** The street lamps, m: place and the side they lean to. */
export const POLES: readonly (readonly [x: number, z: number, side: number])[] = [
  [-4.2, 52, 1],
  [4.2, 28, -1],
  [-4.2, 4, 1],
  [4.2, -20, -1],
  [-4.2, -44, 1],
  [30, -2, 1],
  [59, -2, -1],
  [-22, 50, -1],
];

/** Closed ways for vehicles and people. */
export const WAYS = {
  delivery: [
    [330, 122],
    [190, 95.5],
    [90, 83.5],
    [20, 80],
    [6, 77],
    [1.4, 70],
    [1.4, 40],
    [1.4, 10],
    [3, -2],
    [12, -8.5],
    [28, -9.5],
    [42, -11.5],
    [52, -9],
    [53, -4],
    [44, -2.5],
    [28, -5],
    [12, -5],
    [0, 2],
    [-1.4, 14],
    [-1.4, 40],
    [-1.4, 70],
    [-5, 78.5],
    [-20, 82.5],
    [-60, 84],
    [-160, 94],
    [-330, 106],
  ],
  road: [
    [330, 118.2],
    [190, 92.4],
    [90, 80.4],
    [0, 78.4],
    [-60, 80.4],
    [-160, 90.4],
    [-330, 102.4],
  ],
  walk: [
    [-44, 32],
    [-36, 16],
    [-20, 6],
    [-4, -3],
    [10, -6],
    [20, -7],
    [34, -9],
    [40, -17],
    [36, -10],
    [21, -6],
    [10, -5],
    [-4, -2],
    [-20, 7],
    [-35, 17],
    [-42, 31],
  ],
  hall: [
    [38, -8],
    [47, -9],
    [50, -20],
    [51, -36],
    [47, -40],
    [40, -34],
    [37, -20],
  ],
  yard: [
    [56, -8],
    [61, -12],
    [63, -20],
    [64, -31],
    [62, -20],
    [58, -11],
  ],
} as const satisfies Record<string, readonly (readonly [x: number, z: number])[]>;

/** The size of a plot, and where the plots are. The first four are there from the start. */
export const PLOT_SIZE = [60, 42] as const;
export const PLOTS: readonly (readonly [x: number, z: number])[] = [
  [-44, -30],
  [44, -30],
  [-44, 28],
  [44, 28],
  [44, -98],
  [-46, -98],
  [-132, 34],
  [-132, -16],
  [146, 14],
  [146, 62],
  [44, -146],
  [-46, -146],
];
/** The hall and the office were made for these plots, with paths and a car park around them. */
export const HOME = { hall: 1, office: 2 } as const;
