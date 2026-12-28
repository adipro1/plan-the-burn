import { HEADLAND } from './company/buildings.ts';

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
    [330, 118.2],
    [190, 92.4],
    [90, 80.4],
    [22, 78.4],
    [7, 76.4],
    [1.7, 70],
    [1.6, 65],
    [1.56, 58],
    [1.4, 40],
    [1.4, 10],
    [3, -2],
    [12, -8.8],
    [28, -9.6],
    [42, -9.4],
    [51.5, -8.6],
    [54.4, -5.6],
    [51, -2.6],
    [42, -2.2],
    [28, -4.1],
    [12, -3],
    [3, 0.2],
    [-0.6, 6],
    [-1.4, 14],
    [-1.4, 40],
    [-1.6, 58],
    [-1.65, 64],
    [-1.8, 70],
    [-6, 76.6],
    [-20, 78.8],
    [-60, 80.4],
    [-160, 90.4],
    [-330, 102.4],
  ],
  /** To the west, on the right side of the road. */
  road: [
    [330, 118.2],
    [190, 92.4],
    [90, 80.4],
    [0, 78.4],
    [-60, 80.4],
    [-160, 90.4],
    [-330, 102.4],
  ],
  /** To the east, on the other side. */
  back: [
    [-330, 106.2],
    [-160, 94.2],
    [-60, 84],
    [0, 82],
    [90, 83.9],
    [190, 95.9],
    [330, 121.8],
  ],
  /** From the office through the hall, once around the clean tent, and back beside the way there. */
  walk: [
    [-41.9, 33.6],
    [-39.4, 32],
    [-38.9, 26],
    [-38.5, 20],
    [-35.2, 15.7],
    [-20, 6.9],
    [-9, -1.5],
    [-3, -8.5],
    [6, -11.6],
    [16, -11.9],
    [28, -11.9],
    [37, -11.8],
    [44, -11.9],
    [46.6, -13.2],
    [47.3, -15.4],
    [49.2, -17.4],
    [50.8, -21],
    [50.9, -27],
    [49.4, -32.6],
    [44, -35],
    [39.8, -31.6],
    [38.7, -25],
    [39.1, -18],
    [40, -15],
    [38.8, -13],
    [31, -12.9],
    [16, -12.9],
    [5.6, -12.6],
    [-3.8, -9.2],
    [-9.9, -2.2],
    [-20, 5.5],
    [-36.2, 14.4],
    [-40.6, 20],
    [-41.3, 26],
    [-42, 31],
  ],
  /** Around the clean tent and out for a breath of air. */
  hall: [
    [44, -11.9],
    [46.6, -13.2],
    [47.3, -15.4],
    [49.2, -17.4],
    [50.8, -21],
    [50.9, -27],
    [49.4, -32.6],
    [44, -35],
    [39.8, -31.6],
    [38.7, -25],
    [39.1, -18],
    [40, -15],
    [41.2, -12.8],
  ],
  /** Between the hall and its containers. */
  yard: [
    [57.6, -17.6],
    [60.4, -18.4],
    [61.5, -22],
    [61.5, -27],
    [59.8, -29.8],
    [57.9, -28],
    [57.4, -22.5],
  ],
  /** The forklift, from the containers through the open half of the gate. It backs out again. */
  fork: [
    [60.3, -12.6],
    [54, -12.5],
    [48.6, -12.6],
    [45.2, -13.7],
    [44, -15.6],
    [43.9, -16],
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
/**
 * The player's own launch pad, on the headland east of the guests' meadow: the middle of its slab.
 * It is no plot, because nothing else can stand there.
 */
export const OWN_PAD = { at: [140, -186], size: [52, 40] } as const;
/** The training centre: the middle of its 60 by 42 m, east of the road to the pad. It looks south. */
export const TRAINING = [150, -89] as const;
/** The round field where first stages come down, on the headland east of the launch pad. */
export const COAST = [232, -202] as const;
/** The road from the hall to the pad, m. It begins on the road of the first plots. */
export const OWN_ROAD: readonly (readonly [x: number, z: number])[] = [
  [0.5, -36],
  [2, -46],
  [10, -56],
  [26, -62],
  [60, -64],
  [90, -66],
  [106, -76],
  [112, -108],
  [118, -140],
  [130, -156],
  [138, -167],
  [139, -176],
];

/** The middle of a plot, also of the headland, which has a number of its own. */
export const placeOf = (plot: number): readonly [x: number, z: number] =>
  PLOTS[plot] ?? (plot === HEADLAND ? OWN_PAD.at : [0, 0]);

/** The hall and the office were made for these plots, with paths and a car park around them. */
export const HOME = { hall: 1, office: 2 } as const;

/** Where people stand on launch day: the meadow above the cliff, with a view of the pad. */
export const MEADOW = {
  /** The camera behind the first rows, m. */
  eye: [6, -167],
  west: -72,
  east: 84,
  /** From behind the last camp to a safe way before the edge. */
  south: -172,
  north: -202,
} as const;

/** Where the things stand that come with success. All of it is grass that nobody can build on. */
export const LIFE_SPOTS = {
  camp: [23, 57.5],
  wall: [-28, 52.6],
  fire: [-28, 60.4],
  coffee: [38, 57],
  garden: [7.4, 20],
  dish: [-63, 56.5],
  rocket: [15.5, 3.4],
  solar: [62, 56.6],
  playground: [-46, 57.6],
  helipad: [0, -56.4],
  dome: [-79.6, 5],
  blimp: [80, -24],
  ring: [0, 66],
  wreck: [-75.5, 57.4],
} as const satisfies Record<string, readonly [x: number, z: number]>;
