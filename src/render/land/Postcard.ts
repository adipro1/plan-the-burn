import {
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  LatheGeometry,
  Mesh,
  type PerspectiveCamera,
  Scene,
  SphereGeometry,
  type Texture,
  TorusGeometry,
  Vector2,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { craftMaterial, loadFolds } from '../craftMaterials.ts';

import type { Planet } from './Planet.ts';
import { SUN_POWER, sunlightAt } from './light.ts';

/** What a satellite photographs: something on its own deck, or the Earth below. */
export interface PhotoOrder {
  /** The thing in front of the camera, or null if the Earth is alone on the picture. */
  readonly thing: string | null;
  /** km */
  readonly altitude: number;
  readonly latitude: number;
  readonly longitude: number;
  /** How high the Sun stands over the place below, from -1 to 1. */
  readonly sun: number;
  /** Where the camera looks: 0 is the horizon, 1 is straight down. */
  readonly down: number;
  readonly fov: number;
}

type Point = readonly [x: number, y: number, z: number];
type Look = 'craft paint' | 'steel' | 'glass' | 'calm gold foil';
type Piece = readonly [look: Look, shape: BufferGeometry];

const paint = (geometry: BufferGeometry, color: number): BufferGeometry => {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const count = plain.getAttribute('position').count;
  const { r, g, b } = new Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  plain.setAttribute('color', new BufferAttribute(colors, 3));
  return plain;
};
const as =
  (look: Look) =>
  (shape: BufferGeometry, color: number, at: Point = [0, 0, 0], turn: Point = [0, 0, 0]): Piece => [
    look,
    paint(
      shape
        .rotateX(turn[0])
        .rotateY(turn[1])
        .rotateZ(turn[2])
        .translate(...at),
      color,
    ),
  ];
const matt = as('craft paint');
const metal = as('steel');
const glass = as('glass');
const gold = as('calm gold foil');
const box = (x: number, y: number, z: number) => new BoxGeometry(x, y, z);
const ball = (r: number, flat = 1) => new SphereGeometry(r, 32, 24).scale(1, flat, 1);
const tube = (top: number, foot: number, high: number, sides = 40) =>
  new CylinderGeometry(top, foot, high, sides);
const ring = (r: number, thick: number) => new TorusGeometry(r, thick, 16, 48);
const turned = (points: readonly (readonly [number, number])[], sides = 48) =>
  new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    sides,
  );

/** Every face flat, as cut stones and mirrors are. */
const facets = (shape: BufferGeometry): BufferGeometry => {
  const plain = shape.index ? shape.toNonIndexed() : shape;
  plain.computeVertexNormals();
  return plain;
};
/** Rows of small mirrors around a ball. No two are glued on quite straight. */
function mirrors(at: Point): Piece {
  const all: BufferGeometry[] = [];
  const rows = 22;
  for (let j = 1; j < rows; j++) {
    const up = (j / rows) * Math.PI;
    const count = Math.round(44 * Math.sin(up));
    for (let i = 0; i < count; i++) {
      const loose = Math.sin(i * 12.9 + j * 78.2) * 0.07;
      all.push(
        box(0.058, 0.058, 0.012)
          .rotateX(loose)
          .rotateY(loose * 0.8)
          .translate(0, 0, 0.455)
          .rotateX(up - Math.PI / 2)
          .rotateY((i / count) * 2 * Math.PI),
      );
    }
  }
  return metal(mergeGeometries(all), 0xffffff, at);
}

const WHITE = 0xf4f1ea;
const RED = 0xc9281b;
const BLACK = 0x14151a;
const WOOD = 0x7a4a24;
const BRASS = 0xe0a638;

/** A plate that leans back, so that everybody can see what is on it. */
const tilted = ([look, shape]: Piece): Piece => [look, shape.rotateX(0.95).translate(0, 0.62, 0)];

/** The things themselves, standing on y = 0, about a metre high, facing the camera. */
const THINGS: Readonly<Record<string, () => Piece[]>> = {
  gnome: () => [
    matt(tube(0.2, 0.31, 0.42), 0x2f62b5, [0, 0.27, 0]),
    matt(ball(0.31, 0.7), 0x2f62b5, [0, 0.2, 0]),
    matt(new TorusGeometry(0.275, 0.028, 12, 40).rotateX(Math.PI / 2), 0x3b2413, [0, 0.3, 0]),
    metal(box(0.1, 0.08, 0.02), BRASS, [0, 0.3, 0.29]),
    matt(ball(0.13, 0.55), 0x33241a, [-0.14, 0.05, 0.16]),
    matt(ball(0.13, 0.55), 0x33241a, [0.14, 0.05, 0.16]),
    matt(ball(0.19), 0xe8b18c, [0, 0.62, 0]),
    matt(ball(0.06), 0xdf8a6c, [0, 0.62, 0.2]),
    matt(ball(0.022), BLACK, [-0.075, 0.68, 0.17]),
    matt(ball(0.022), BLACK, [0.075, 0.68, 0.17]),
    matt(new ConeGeometry(0.19, 0.4, 32).rotateX(Math.PI), WHITE, [0, 0.42, 0.11], [-0.22, 0, 0]),
    matt(ball(0.105, 0.62), WHITE, [-0.075, 0.56, 0.17]),
    matt(ball(0.105, 0.62), WHITE, [0.075, 0.56, 0.17]),
    matt(new ConeGeometry(0.225, 0.52, 40), RED, [0.03, 0.98, -0.03], [-0.08, 0, -0.1]),
    matt(new CapsuleGeometry(0.075, 0.2, 8, 20), 0x2f62b5, [-0.29, 0.42, 0.06], [0.2, 0, -0.5]),
    matt(new CapsuleGeometry(0.075, 0.2, 8, 20), 0x2f62b5, [0.29, 0.58, 0.03], [0, 0, -0.5]),
    matt(ball(0.07), 0xe8b18c, [0.41, 0.8, 0.03]),
    matt(ball(0.07), 0xe8b18c, [-0.36, 0.3, 0.1]),
  ],
  ring: () => [
    gold(ring(0.36, 0.05), 0xffffff, [0, 0.42, 0]),
    metal(new ConeGeometry(0.15, 0.16, 6).rotateX(Math.PI), 0xffffff, [0, 0.85, 0]),
    metal(facets(new ConeGeometry(0.24, 0.26, 8).rotateX(Math.PI)), 0xd9f4ff, [0, 0.98, 0]),
    metal(facets(tube(0.13, 0.24, 0.09, 8)), 0xd9f4ff, [0, 1.155, 0]),
  ],
  pizza: () => {
    const dots: readonly (readonly [number, number])[] = [
      [0.02, 0.05],
      [0.3, 0.12],
      [-0.27, 0.2],
      [0.12, -0.3],
      [-0.3, -0.18],
      [0.33, -0.2],
      [-0.04, 0.37],
      [-0.08, -0.12],
    ];
    return [
      matt(tube(0.58, 0.55, 0.05), 0xc98238),
      matt(ring(0.55, 0.05).rotateX(Math.PI / 2), 0xb5692a, [0, 0.03, 0]),
      matt(tube(0.5, 0.5, 0.02), 0xf2c04e, [0, 0.035, 0]),
      ...dots.map(([x, z]) => matt(tube(0.085, 0.085, 0.02, 24), 0xb8281a, [x, 0.052, z])),
      ...dots.slice(0, 5).map(([x, z]) => matt(ball(0.04, 0.4), 0x2f7a3a, [-z, 0.06, x * 0.9])),
    ].map(tilted);
  },
  piano: () => [
    matt(box(1.25, 0.2, 0.62), BLACK, [0, 0.55, -0.1]),
    matt(tube(0.42, 0.42, 0.2), BLACK, [-0.21, 0.55, -0.42]),
    matt(box(1.28, 0.03, 0.72), BLACK, [0.02, 0.98, -0.52], [1, 0, 0]),
    matt(box(1.15, 0.05, 0.17), WHITE, [0, 0.55, 0.27]),
    ...Array.from({ length: 14 }, (_, i) =>
      matt(box(0.035, 0.05, 0.1), BLACK, [-0.5 + i * 0.077, 0.58, 0.24]),
    ),
    ...(
      [
        [-0.5, 0.1],
        [0.5, 0.1],
        [-0.2, -0.6],
      ] as const
    ).map(([x, z]) => matt(tube(0.045, 0.03, 0.46), BLACK, [x, 0.23, z])),
    metal(box(0.3, 0.02, 0.03), BRASS, [0, 0.09, 0.05]),
  ],
  goldfish: () => [
    metal(tube(0.32, 0.36, 0.07), BRASS, [0, 0.035, 0]),
    metal(tube(0.03, 0.05, 0.34), BRASS, [0, 0.22, 0]),
    gold(ball(0.27, 0.74).scale(1.25, 1, 0.7), 0xff8f3c, [0.04, 0.62, 0]),
    gold(
      new ConeGeometry(0.2, 0.3, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.25),
      0xff7a28,
      [-0.42, 0.63, 0],
    ),
    gold(new ConeGeometry(0.12, 0.2, 4).scale(1.5, 1, 0.2), 0xff7a28, [0, 0.88, 0]),
    matt(ball(0.045), WHITE, [0.27, 0.68, 0.13]),
    matt(ball(0.024), BLACK, [0.29, 0.685, 0.165]),
    metal(ring(0.17, 0.014).rotateX(1.35), BRASS, [0.1, 1.02, 0]),
  ],
  disco: () => [
    mirrors([0, 0.62, 0]),
    metal(ball(0.44), 0x777777, [0, 0.62, 0]),
    metal(tube(0.06, 0.06, 0.06), 0x888888, [0, 1.1, 0]),
    metal(tube(0.012, 0.012, 0.6, 8), 0x888888, [0, 1.4, 0]),
  ],
  cheese: () => [
    matt(tube(0.52, 0.52, 0.34), 0xf0b429, [0, 0.17, 0]),
    matt(tube(0.525, 0.525, 0.3), 0xd98b1c, [0, 0.17, 0]),
    ...(
      [
        [0.2, 0.1],
        [-0.15, 0.2],
        [0.02, -0.15],
        [-0.25, -0.1],
      ] as const
    ).map(([x, z]) => matt(ball(0.06, 0.4), 0xa86a12, [x, 0.335, z])),
    matt(tube(0.008, 0.008, 0.3, 6), WOOD, [0, 0.48, 0]),
    matt(box(0.24, 0.15, 0.012), 0x2f7a3a, [0.12, 0.56, 0]),
  ],
  statue: () => [
    matt(box(0.7, 0.16, 0.5), 0x6b6660, [0, 0.08, 0]),
    matt(ball(0.36, 0.6).scale(1.1, 1, 0.65), 0xe9e6df, [0, 0.3, 0]),
    matt(tube(0.11, 0.14, 0.2), 0xe9e6df, [0, 0.54, 0]),
    matt(ball(0.21, 1.25).scale(0.9, 1, 1), 0xe9e6df, [0, 0.83, 0]),
    matt(new ConeGeometry(0.045, 0.14, 12), 0xe9e6df, [0, 0.83, 0.2], [-0.25, 0, 0]),
    matt(box(0.26, 0.035, 0.06), 0xe9e6df, [0, 0.92, 0.17]),
    matt(ball(0.22, 0.65), 0xd9d5cc, [0, 0.99, -0.03]),
    matt(box(0.1, 0.02, 0.03), 0xc9c4ba, [0, 0.71, 0.18]),
  ],
  cuckoo: () => [
    matt(box(0.6, 0.62, 0.3), WOOD, [0, 0.4, 0]),
    matt(box(0.56, 0.05, 0.4), 0x4d2c12, [-0.19, 0.83, 0], [0, 0, 0.75]),
    matt(box(0.56, 0.05, 0.4), 0x4d2c12, [0.19, 0.83, 0], [0, 0, -0.75]),
    matt(tube(0.2, 0.2, 0.03).rotateX(Math.PI / 2), WHITE, [0, 0.34, 0.16]),
    matt(box(0.02, 0.15, 0.01), BLACK, [0, 0.4, 0.18]),
    matt(box(0.1, 0.02, 0.01), BLACK, [0.05, 0.34, 0.18]),
    matt(box(0.2, 0.18, 0.02), BLACK, [0, 0.66, 0.15]),
    matt(ball(0.085), 0x3f8fd0, [0.02, 0.68, 0.34]),
    matt(new ConeGeometry(0.03, 0.1, 12).rotateX(Math.PI / 2), 0xffb71b, [0.02, 0.68, 0.46]),
    metal(tube(0.015, 0.015, 0.25, 8), 0x999999, [0, 0.67, 0.2], [Math.PI / 2, 0, 0]),
  ],
  snowman: () => [
    matt(ball(0.36), 0xffffff, [0, 0.33, 0]),
    matt(ball(0.26), 0xffffff, [0, 0.8, 0]),
    matt(ball(0.19), 0xffffff, [0, 1.15, 0]),
    matt(new ConeGeometry(0.04, 0.26, 16).rotateX(Math.PI / 2), 0xff7a1a, [0, 1.15, 0.29]),
    matt(ball(0.025), BLACK, [-0.07, 1.21, 0.16]),
    matt(ball(0.025), BLACK, [0.07, 1.21, 0.16]),
    ...[0.68, 0.8, 0.92].map((y) => matt(ball(0.027), BLACK, [0, y, 0.25])),
    matt(new TorusGeometry(0.17, 0.045, 12, 32).rotateX(Math.PI / 2), RED, [0, 1, 0]),
    matt(tube(0.23, 0.23, 0.025), BLACK, [0, 1.31, 0]),
    matt(tube(0.14, 0.15, 0.2), BLACK, [0, 1.42, 0]),
    matt(tube(0.015, 0.02, 0.45, 8), 0x4a2d16, [-0.4, 0.92, 0], [0, 0, 0.9]),
    matt(tube(0.015, 0.02, 0.45, 8), 0x4a2d16, [0.4, 0.92, 0], [0, 0, -0.9]),
  ],
  // It floats, striped and at peace.
  sock: () => {
    const stripes = Array.from({ length: 9 }, (_, i) =>
      matt(tube(0.15, 0.15, 0.075), i % 2 ? WHITE : RED, [0, 0.5 + i * 0.075, 0]),
    );
    return [
      ...stripes,
      matt(ball(0.155), RED, [0, 0.45, 0.02]),
      matt(new CapsuleGeometry(0.145, 0.32, 10, 28).rotateX(Math.PI / 2), WHITE, [0, 0.42, 0.16]),
      matt(ball(0.15), RED, [0, 0.42, 0.34]),
    ].map(([look, shape]): Piece => [
      look,
      shape.rotateY(1.05).rotateZ(0.35).translate(0.1, 0.1, 0),
    ]);
  },
  egg: () => [
    matt(
      turned([
        [0, 0],
        [0.2, 0],
        [0.18, 0.04],
        [0.05, 0.09],
        [0.05, 0.2],
        [0.22, 0.32],
        [0.25, 0.45],
        [0.23, 0.45],
        [0.2, 0.33],
        [0, 0.26],
      ]),
      0x2f86c9,
    ),
    matt(ball(0.23, 1.32), 0xf0c9a2, [0, 0.58, 0]),
  ],
  bathtub: () => [
    matt(
      turned([
        [0, 0.18],
        [0.3, 0.2],
        [0.42, 0.34],
        [0.46, 0.62],
        [0.5, 0.64],
        [0.5, 0.67],
        [0.43, 0.66],
        [0.38, 0.36],
        [0.26, 0.26],
        [0, 0.24],
      ]).scale(1.5, 1, 0.85),
      WHITE,
    ),
    glass(tube(0.41, 0.41, 0.01).scale(1.5, 1, 0.85), 0x9fe0ff, [0, 0.55, 0]),
    ...(
      [
        [-0.4, 0.2],
        [0.4, 0.2],
        [-0.4, -0.2],
        [0.4, -0.2],
      ] as const
    ).map(([x, z]) => metal(ball(0.07, 1.3), BRASS, [x, 0.12, z])),
    metal(tube(0.02, 0.02, 0.34, 12), BRASS, [0.72, 0.78, 0]),
    metal(tube(0.02, 0.02, 0.2, 12), BRASS, [0.63, 0.94, 0], [0, 0, Math.PI / 2]),
    matt(ball(0.1, 0.75).scale(1.3, 1, 1), 0xffc928, [-0.12, 0.62, 0.1]),
    matt(ball(0.065), 0xffc928, [-0.03, 0.73, 0.1]),
    matt(new ConeGeometry(0.025, 0.07, 10).rotateZ(-Math.PI / 2), 0xf07818, [0.06, 0.72, 0.1]),
  ],
  // For jobs with a character.
  glove: () => [
    matt(tube(0.19, 0.22, 0.34), WHITE, [0, 0.3, 0]),
    matt(tube(0.225, 0.225, 0.07), 0x2f62b5, [0, 0.16, 0]),
    matt(ball(0.23).scale(1, 1.05, 0.6), WHITE, [0, 0.62, 0]),
    ...[-0.16, -0.055, 0.055, 0.16].map((x, i) =>
      matt(
        new CapsuleGeometry(0.052, 0.26, 8, 16),
        WHITE,
        [x * 1.15, 0.92 - Math.abs(i - 1.5) * 0.04, 0],
        [0, 0, -x * 0.9],
      ),
    ),
    matt(new CapsuleGeometry(0.06, 0.2, 8, 16), WHITE, [0.3, 0.68, 0.03], [0, 0, -0.9]),
  ],
  sourdough: () => [
    matt(tube(0.33, 0.31, 0.6), 0xe2c990, [0, 0.3, 0]),
    metal(ring(0.33, 0.02).rotateX(Math.PI / 2), 0xcccccc, [0, 0.52, 0]),
    matt(ball(0.36, 0.55), 0xf0ddb4, [0, 0.6, 0]),
    matt(box(0.3, 0.16, 0.02), WHITE, [0, 0.24, 0.335]),
    matt(tube(0.38, 0.38, 0.03), RED, [0.08, 0.84, 0], [0, 0, 0.22]),
  ],
  lighthouse: () => [
    ...[RED, WHITE, RED, WHITE].map((color, i) =>
      matt(tube(0.2 - (i + 1) * 0.018, 0.2 - i * 0.018, 0.2), color, [0, 0.1 + i * 0.2, 0]),
    ),
    metal(tube(0.19, 0.19, 0.03), 0x555555, [0, 0.82, 0]),
    matt(tube(0.1, 0.1, 0.16), 0xffe07a, [0, 0.92, 0]),
    ...[0, 1, 2, 3].map((i) =>
      metal(tube(0.012, 0.012, 0.18, 6), 0x333333, [
        Math.cos(i * 1.57 + 0.4) * 0.11,
        0.92,
        Math.sin(i * 1.57 + 0.4) * 0.11,
      ]),
    ),
    matt(new ConeGeometry(0.15, 0.14, 32), RED, [0, 1.07, 0]),
  ],
  crystals: () => [
    matt(tube(0.4, 0.34, 0.12), 0x4b4038, [0, 0.06, 0]),
    ...(
      [
        [0, 0, 0.9, 0],
        [0.18, 0.05, 0.62, -0.3],
        [-0.2, 0.02, 0.7, 0.28],
        [0.08, 0.16, 0.45, -0.1],
        [-0.08, 0.16, 0.38, 0.2],
      ] as const
    ).flatMap(([x, z, high, lean]) => [
      metal(
        facets(
          turned(
            [
              [0.1, 0],
              [0.085, high * 0.8],
              [0, high],
            ],
            6,
          ),
        ),
        0xcdb8ff,
        [x, 0.1, z],
        [0, 0, lean],
      ),
    ]),
  ],
  jam: () => [
    metal(box(0.95, 0.5, 0.6), 0xb9c2cc, [0, 0.25, 0]),
    metal(box(1, 0.06, 0.65), BRASS, [0, 0.52, 0]),
    matt(tube(0.15, 0.15, 0.26), 0x8f1230, [0.2, 0.69, 0]),
    matt(tube(0.165, 0.165, 0.06), WHITE, [0.2, 0.85, 0]),
    matt(box(0.3, 0.2, 0.02), WHITE, [-0.2, 0.66, 0], [-0.25, 0.2, 0]),
  ],
};
export const PHOTO_THINGS = Object.keys(THINGS);

/** The deck of the satellite that the thing stands on: foil, a rim and the end of a solar panel. */
const DECK = (): Piece[] => [
  gold(box(3.4, 0.1, 1.3), 0xffffff, [0, -0.05, -0.1]),
  metal(box(3.42, 0.05, 0.05), 0xffffff, [0, 0.01, 0.52]),
  ...[-1.45, -0.72, 0.72, 1.45].map((x) =>
    metal(tube(0.025, 0.025, 0.02, 6), 0x777777, [x, 0.02, 0.42]),
  ),
  matt(box(0.34, 0.12, 0.26), 0xffffff, [-1.15, 0.06, -0.3]),
  metal(tube(0.012, 0.018, 1.2, 10), 0xffffff, [1.35, 0.6, -0.4], [0, 0, -0.18]),
  matt(ball(0.035), 0xffb71b, [1.46, 1.2, -0.4]),
];

const FLOATS: readonly string[] = ['sock', 'glove'];

/** Takes the pictures that satellites send home. Everything was drawn once while the game loaded. */
export class Postcard {
  readonly #scene = new Scene();
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #sky = new HemisphereLight(0xffffff, 0x000000, 1);
  readonly #place = new Group();
  readonly #deck = new Group();
  #folds: Texture | null = null;

  constructor() {
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(1024, 1024);
    const { camera } = this.#sun.shadow;
    camera.left = camera.bottom = -2.2;
    camera.right = camera.top = 2.2;
    camera.near = 1;
    camera.far = 20;
    this.#sun.shadow.normalBias = 0.012;
    this.#scene.add(this.#sun, this.#sun.target, this.#sky, this.#place, this.#deck);
  }

  async load(): Promise<void> {
    this.#folds = await loadFolds();
    this.#fill(this.#deck, DECK());
  }

  /** Pieces that shine alike become one mesh. */
  #fill(group: Group, pieces: readonly Piece[]): void {
    for (const old of group.children) if (old instanceof Mesh) old.geometry.dispose();
    group.clear();
    for (const look of new Set(pieces.map(([one]) => one))) {
      const shapes = pieces.filter(([one]) => one === look).map(([, shape]) => shape);
      const shape = mergeGeometries(
        shapes.map((one) => {
          one.deleteAttribute('uv');
          return one;
        }),
      );
      const mesh = new Mesh(shape, this.#look(look));
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  readonly #looks = new Map<Look, ReturnType<typeof craftMaterial>>();
  #look(look: Look) {
    const known = this.#looks.get(look) ?? craftMaterial(look, this.#folds);
    this.#looks.set(look, known);
    return known;
  }

  /** Draws one photo with the planet of the flight behind it. */
  draw(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    planet: Planet,
    mirror: Texture | null,
    order: PhotoOrder,
    aspect: number,
  ): void {
    const { altitude, thing, fov } = order;
    // The horizon lies lower than straight ahead, the more so the higher the satellite flies.
    const dip = Math.acos(6371 / (6371 + altitude));
    const pitch = -(dip * (thing ? 1.22 : 1) + (Math.PI / 2 - dip) * order.down);
    camera.position.set(0, 0, 0);
    camera.rotation.set(pitch, 0, thing ? 0.035 : -0.05, 'YXZ');
    camera.fov = fov;
    camera.aspect = aspect;
    camera.near = 0.1;
    camera.far = 60;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const flat = Math.sqrt(1 - order.sun ** 2);
    SUN.set(-0.62 * flat, order.sun, 0.785 * flat);
    gl.toneMappingExposure = order.sun < 0 ? 2.1 : 0.62;
    planet.draw(gl, camera, altitude, 0, SUN, order);
    if (thing === null) return;

    const make = THINGS[thing];
    if (!make) return;
    this.#fill(this.#place, make());
    // The deck lies across the lower edge of the picture, whatever the camera looks at.
    for (const group of [this.#place, this.#deck]) {
      group.position.set(0, -0.86, -2.65).applyQuaternion(camera.quaternion);
      group.quaternion.copy(camera.quaternion);
    }
    if (FLOATS.includes(thing)) this.#place.translateY(0.25);
    this.#place.scale.setScalar(1.05);
    this.#place.rotateY(-0.28);
    this.#deck.rotateX(0.05);
    this.#sun.color
      .setRGB(...sunlightAt(altitude / 1000, SUN.y))
      .multiplyScalar(SUN_POWER * Math.PI);
    this.#sky.color.setRGB(0.1, 0.12, 0.16);
    this.#sky.groundColor.setRGB(0.55, 0.8, 1.15).multiplyScalar(1.9 * Math.max(SUN.y, 0.08));
    this.#scene.environment = mirror;
    this.#sun.target.position.copy(this.#deck.position);
    this.#sun.target.updateMatrixWorld();
    this.#sun.position.copy(this.#deck.position).addScaledVector(SUN, 9);
    gl.shadowMap.needsUpdate = true;
    gl.clearDepth();
    gl.render(this.#scene, camera);
  }
}

const SUN = new Vector3();
