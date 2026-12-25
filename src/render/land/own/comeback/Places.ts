import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  type Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  SRGBColorSpace,
} from 'three';
import { Kit } from '../../Kit.ts';
import { type Act, LifePeople, type Somebody } from '../../LifePeople.ts';
import { makeOutdoor } from '../../outdoor.ts';
import { boatKit } from '../Pad.ts';

/** Half the deck across and along, and how high it lies over the water, m. */
export const DECK = { x: 18, z: 25, high: 3.4 } as const;
/** Half the width of the concrete at the coast, m. */
const ROUND = 19;
const CREW = 9;

type Runner = readonly [from: readonly [number, number], turn: number, act: Act, late: number];
/** Where everybody ends up around the stage, as an angle, and what they do there. */
const RUNNERS: readonly Runner[] = [
  [[0, 0], 0.9, 'jump', 0],
  [[1.2, 0.6], 1.35, 'dance', 0.25],
  [[-0.8, 1.4], 0.45, 'wave', 0.1],
  [[0.4, 2.1], 1.75, 'jump', 0.5],
  [[2, 1.6], 2.15, 'film', 0.8],
  [[-1.9, 0.4], 0.05, 'dance', 0.65],
  [[1.1, 3], 2.6, 'point', 1.1],
  [[-1.2, 2.8], -0.35, 'wave', 0.9],
  [[2.9, 0.2], 1.12, 'jump', 1.25],
];

/** The people who come running as soon as it stands, over a deck or over concrete. */
export class Crew {
  readonly people = new LifePeople(CREW);
  #acts = '';

  /** Before they run nobody is there. `since` s. */
  run(
    since: number,
    from: readonly [number, number],
    y: number,
    reach: number,
    spread = 0.8,
  ): void {
    const { people } = this;
    if (since < 0) {
      people.group.visible = false;
      return;
    }
    const states = RUNNERS.map(([, , , late], i) => {
      const [x, z, turn, there] = this.#at(i, since - late, from, reach, spread);
      return { x, z, turn, there };
    });
    const acts = states.map(({ there }) => (there ? 'x' : 'r')).join('');
    if (acts !== this.#acts || !people.group.visible) {
      this.#acts = acts;
      people.show(
        states.map(({ x, z, turn, there }, i): Somebody => ({
          at: [x, y, z],
          turn,
          act: there ? (RUNNERS[i]?.[2] ?? 'jump') : 'walk',
        })),
      );
    }
    for (const [i, { x, z, turn }] of states.entries()) people.move(i, x, y, z, turn, 1);
  }

  /** Somewhere on their way, or there. */
  #at(
    i: number,
    since: number,
    [fx, fz]: readonly [number, number],
    reach: number,
    spread: number,
  ): [x: number, z: number, turn: number, there: boolean] {
    const [off, angle] = RUNNERS[i] ?? [[0, 0], 0];
    const [ax, az] = [fx + off[0], fz + off[1]];
    const base = Math.atan2(fx, fz);
    const r = reach + (i % 3) * 0.8;
    const [bx, bz] = [
      Math.sin(base + (angle - 1.1) * spread) * r,
      Math.cos(base + (angle - 1.1) * spread) * r,
    ];
    const far = Math.hypot(bx - ax, bz - az);
    // People who run for joy, 5 m/s.
    const share = Math.min(1, Math.max(0, (since * 5.2) / far));
    const x = ax + (bx - ax) * share;
    const z = az + (bz - az) * share;
    const there = share >= 1;
    const turn = there ? Math.atan2(z, -x) : Math.atan2(-(bz - az), bx - ax);
    return [x, z, turn, there];
  }

  /** Standing in a loose row and looking at what is left. */
  stand(spots: readonly Somebody[]): void {
    this.#acts = '';
    this.people.show(spots);
  }
  hide(): void {
    this.#acts = '';
    this.people.group.visible = false;
  }
}

/** A flat ring that lies on something. */
const ring =
  (from: number, to: number, y: number, sides = 64) =>
  () =>
    new RingGeometry(from, to, sides).rotateX(-Math.PI / 2).translate(0, y, 0);

/** Letters on a plate. */
function lettered(words: string, wide: number, high: number, ink: string): Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round((1024 * high) / wide);
  const pen = canvas.getContext('2d');
  if (pen) {
    pen.fillStyle = ink;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = `800 ${String(canvas.height * 0.8)}px Archivo, sans-serif`;
    const long = pen.measureText(words).width;
    pen.translate(canvas.width / 2, canvas.height / 2);
    pen.scale(Math.min(1, (canvas.width * 0.96) / long), 1);
    pen.fillText(words, 0, 0);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const mesh = new Mesh(
    new PlaneGeometry(wide, high),
    makeOutdoor(
      new MeshStandardMaterial({ map, transparent: true, roughness: 0.7, depthWrite: false }),
    ),
  );
  mesh.renderOrder = 2;
  return mesh;
}

/** The ship: a flat deck with an engine at every corner and nobody on it until it is safe. */
export class ShipPlace {
  readonly group = new Group();
  /** Everything that rolls with the ship. */
  readonly deck = new Group();
  readonly crew = new Crew();
  readonly #boat = new Group();
  readonly #watchers = new LifePeople(5);
  readonly #foam: Mesh<BufferGeometry, MeshBasicMaterial>;
  readonly #scorch: Mesh<CircleGeometry, MeshBasicMaterial>;

  constructor(name: string) {
    const ship = shipKit().mesh('landing ship');
    const side = lettered(name, 27, 1.75, '#f4f7fb');
    side.position.set(DECK.x + 0.06, DECK.high - 1.35, -1);
    side.rotation.y = Math.PI / 2;
    const other = side.clone();
    other.position.x = -DECK.x - 0.06;
    other.rotation.y = -Math.PI / 2;
    const front = side.clone();
    front.position.set(0, DECK.high - 1.35, DECK.z + 0.03);
    front.rotation.y = 0;
    const floor = lettered(name, 25, 1.9, '#e9e7e0');
    floor.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    floor.position.set(14.7, DECK.high + 0.06, 0);
    this.#scorch = scorch();
    this.#scorch.position.y = DECK.high + 0.07;
    this.deck.add(ship, side, other, front, floor, this.#scorch, this.crew.people.group);
    this.#boat.add(boatKit().mesh('crew boat'), this.#watchers.group);
    this.#foam = new Mesh(
      foam(),
      new MeshBasicMaterial({
        color: 0xdfe9ee,
        vertexColors: true,
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.#foam.renderOrder = 3;
    this.#foam.position.y = 0.25;
    this.group.add(this.deck, this.#boat, this.#foam);
    this.group.visible = false;
  }

  /** `rough` 0 to 1. The deck leans by `slope` when the stage arrives, at `over` = 0. */
  update(over: number, rough: number, slope: number, black: number, time: number): void {
    const { deck } = this;
    const slow = Math.cos(over * 0.72);
    deck.position.y = 0.16 * (0.4 + rough * 2.2) * Math.sin(over * 0.72 + 0.4);
    deck.rotation.set(
      (0.006 + 0.035 * rough) * Math.sin(over * 0.61 + 1),
      0,
      -(slope + 0.004) * slow,
    );
    const { material } = this.#foam;
    material.opacity = 0.55 + 0.4 * rough + 0.05 * Math.sin(time * 1.1);
    this.#scorch.visible = black > 0;
    this.#scorch.material.opacity = 0.62 * black;
  }

  /** Where the crew waits: far off, or beside the ship when it is over. */
  boat(near: number, sad: boolean, rough: number, time: number, beside = 0): void {
    const boat = this.#boat;
    boat.position.set(
      30 + 70 * (1 - near),
      0.1 + 0.3 * rough * Math.sin(time * 1.1),
      18.5 + 90 * (1 - near),
    );
    // Towards a stage that swims.
    if (beside !== 0 && near > 0) boat.position.set(beside * 57, boat.position.y, 24);
    boat.rotation.set(0.04 * rough * Math.sin(time), -2.5, 0.06 * rough * Math.sin(time * 1.3));
    if (!sad) this.#watchers.group.visible = false;
    else if (!this.#watchers.group.visible)
      this.#watchers.show(
        [
          [0.75, -3.2, 'despair'],
          [-0.6, -2.7, 'mourn'],
          [0.8, -1.9, 'film'],
          [-0.75, -1.2, 'despair'],
          [0.95, -0.7, 'stand'],
        ].map(([x, z, act], i): Somebody => ({
          at: [Number(x), 0.82, Number(z)],
          turn: 2.4 + 0.2 * i,
          act: act as Act,
        })),
      );
  }
}

/** Where the waves break against the hull: white at its wall, and nothing a few metres out. */
function foam(): BufferGeometry {
  const steps = 160;
  const places: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    // Around the rectangle of the hull.
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = 1 / Math.max(Math.abs(c) / (DECK.x - 0.5), Math.abs(s) / (DECK.z - 1));
    const wide = 1.3 + 0.9 * Math.sin(i * 1.9) * Math.sin(i * 0.63) + 0.7 * Math.sin(i * 0.37) ** 2;
    for (const [out, cover] of [
      [0, 0.75],
      [wide * 0.4, 0.4],
      [wide * 1.5, 0],
    ] as const) {
      const r = k + out;
      places.push(c * r, 0, s * r);
      colors.push(1, 1, 1, cover);
    }
    if (i === steps) continue;
    const b = i * 3;
    for (const o of [0, 1])
      index.push(b + o, b + o + 3, b + o + 1, b + o + 1, b + o + 3, b + o + 4);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(places, 3));
  shape.setAttribute('color', new Float32BufferAttribute(colors, 4));
  shape.setIndex(index);
  return shape;
}

function shipKit(): Kit {
  const kit = new Kit();
  const { x, z, high } = DECK;
  // The hull is a long box whose ends run in under water.
  kit.box([0, -1.4, 0], [x * 2 - 0.5, high + 1.1, z * 2 - 5], 'navy');
  for (const end of [-1, 1]) {
    kit.box([0, 0.7, end * (z - 1.4)], [x * 2 - 0.5, high - 1, 2.7], 'navy');
    kit.tilted([0, 0.2, end * (z - 2)], [x * 2 - 0.6, 2.8, 2.4], 'navy', end * 0.7);
  }
  kit.box([0, 0.16, 0], [x * 2 - 0.42, 0.42, z * 2 - 4.8], 'red');
  kit.box([0, high - 0.3, 0], [x * 2, 0.3, z * 2], 'dark');
  kit.box([0, high - 0.02, 0], [x * 2 - 0.7, 0.03, z * 2 - 0.7], 'stone', { open: 0.82 });
  // Plates of steel, welded together.
  for (let i = -4; i <= 4; i++)
    kit.box([0, high + 0.012, i * 5.4], [x * 2 - 0.8, 0.012, 0.07], 'dark');
  for (let i = -2; i <= 2; i++)
    kit.box([i * 7, high + 0.012, 0], [0.07, 0.012, z * 2 - 0.8], 'dark');
  kit.add(ring(11, 11.6, high + 0.045, 96), 'gloss');
  kit.add(ring(5.9, 6.5, high + 0.045), 'yellow');
  for (const turn of [Math.PI / 4, -Math.PI / 4])
    kit.tilted([0, high + 0.045, 0], [5.4, 0.012, 0.62], 'yellow', 0, turn);
  for (const side of [-1, 1])
    kit.box([side * (x - 0.75), high + 0.03, 0], [0.5, 0.02, z * 2 - 2], 'yellow');
  // An engine at each corner holds it in place.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [cx, cz] = [sx * (x - 1.4), sz * (z - 2)];
      kit.box([cx, high, cz], [2, 1.9, 2.6], 'yellow');
      kit.tube([cx, high + 1.9, cz], 0.55, 1.2, 'dark', { top: 0.4, sides: 16 });
      kit.box([cx, high + 0.4, cz - sz * 1.32], [1.3, 0.9, 0.05], 'dark');
      kit.tube([cx + sx * 1.3, -1, cz], 0.42, high + 2.2, 'sheet', { sides: 14 });
    }
  // The house at the end behind a wall of steel, with a door that somebody waits behind.
  const back = -z + 4;
  kit.box([0, high, back + 2.3], [21, 3.1, 0.3], 'dark');
  for (let i = -5; i <= 5; i++)
    kit.beam([i * 2, high, back + 0.9], [i * 2, high + 2.9, back + 2.2], 0.16, 'dark', 4);
  kit.container([-5.6, high, back], 'orange').container([1, high, back], 'white');
  kit.container([7, high, back], 'blue');
  kit.box([1, high + 2.6, back], [4.6, 2.2, 2.4], 'gloss');
  kit.box([1, high + 3.5, back + 1.22], [4.1, 0.8, 0.05], 'glass');
  kit.tube([1, high + 4.8, back], 0.11, 6, 'steel', { top: 0.05, sides: 8 });
  kit.beam([-0.4, high + 8.4, back], [2.4, high + 8.4, back], 0.08, 'steel');
  kit.dish([1, high + 6.2, back + 0.5], 0.7, 0.9);
  kit.ball([-4.2, high + 3.4, back], 0.85, 'gloss', { sides: 18 });
  for (const at of [-16.6, 16.6]) {
    kit.tube([at, high, 14], 0.09, 4.4, 'steel', { sides: 8 });
    kit.box([at, high + 4.3, 14], [0.5, 0.3, 0.7], 'lamp');
    kit.tube([at, high, -14], 0.09, 4.4, 'steel', { sides: 8 });
    kit.box([at, high + 4.3, -14], [0.5, 0.3, 0.7], 'lamp');
  }
  // Water cannons and what every deck has.
  for (const sx of [-1, 1]) {
    kit.tube([sx * 15, high, back + 5.6], 0.35, 0.9, 'red', { sides: 12 });
    kit.beam([sx * 15, high + 1, back + 5.6], [sx * 14, high + 1.9, back + 7], 0.26, 'red', 10);
    kit.crate([sx * 13.4, high, back + 3.9], [1.2, 0.8, 0.8]);
    kit.barrel([sx * 12.2, high, back + 4], 'green');
  }
  return kit;
}

function scorch(): Mesh<CircleGeometry, MeshBasicMaterial> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d');
  if (pen) {
    const fade = pen.createRadialGradient(128, 128, 6, 128, 128, 127);
    fade.addColorStop(0, 'rgba(150,145,140,0.75)');
    fade.addColorStop(0.1, 'rgba(20,17,15,1)');
    fade.addColorStop(0.45, 'rgba(18,16,14,0.7)');
    fade.addColorStop(1, 'rgba(18,16,14,0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 256, 256);
  }
  const mesh = new Mesh(
    new CircleGeometry(9.5, 40).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      map: new CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  mesh.renderOrder = 2;
  mesh.visible = false;
  return mesh;
}

/** The round field of concrete on the headland, with a shelter for those who cannot wait. */
export class CoastPlace {
  readonly group = new Group();
  readonly crew = new Crew();
  readonly #scorch: Mesh<CircleGeometry, MeshBasicMaterial>;

  constructor() {
    this.#scorch = scorch();
    this.#scorch.position.y = 0.42;
    this.group.add(coastKit().mesh('landing field'), this.#scorch, this.crew.people.group);
    this.group.visible = false;
  }

  update(black: number): void {
    this.#scorch.visible = black > 0;
    this.#scorch.material.opacity = 0.7 * black;
  }
}
/** The top of its concrete over the grass, m, and where its shelter stands. */
export const COAST_HIGH = 0.35;
const SHELTER = [-25, 13] as const;

export function coastKit(): Kit {
  const kit = new Kit();
  kit.tube([0, -1.2, 0], ROUND + 1.6, 1.34, 'gravel', { sides: 72 });
  kit.tube([0, -1.2, 0], ROUND, 1.2 + COAST_HIGH, 'concrete', { sides: 72 });
  const y = COAST_HIGH + 0.02;
  kit.add(ring(ROUND - 2.2, ROUND - 1.5, y, 96), 'gloss');
  kit.add(ring(6.4, 7.2, y), 'yellow');
  for (const turn of [Math.PI / 4, -Math.PI / 4])
    kit.tilted([0, y, 0], [6, 0.012, 0.7], 'yellow', 0, turn);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const [x, z] = [Math.sin(a) * (ROUND + 0.8), Math.cos(a) * (ROUND + 0.8)];
    kit.tube([x, 0, z], 0.14, 0.42, 'yellow', { sides: 10 });
    kit.ball([x, 0.46, z], 0.13, 'lamp', { sides: 8 });
  }
  for (const turn of [0, Math.PI / 2])
    kit.tilted([0, y - 0.01, 0], [ROUND * 2 - 4.6, 0.01, 0.06], 'dark', 0, turn);
  // The way to it, and the shelter behind a wall of sand.
  kit.box([-31, 0, 0], [20, 0.16, 4.6], 'asphalt');
  kit.at(SHELTER[0], SHELTER[1], 0.5);
  kit.box([0, 0, 0], [7, 2.5, 3.4], 'concrete').box([0, 2.5, 0], [7.6, 0.28, 4], 'stone');
  kit.box([0.6, 1.3, 1.72], [4, 0.55, 0.06], 'glass').box([-2.6, 0, 1.72], [1, 2, 0.08], 'orange');
  for (let i = 0; i < 7; i++)
    kit.bush([-3.6 + i * 1.2, -0.5, 3.3 + 0.2 * (i % 2)], 1, i % 2 ? 'grass' : 'leaf');
  kit.tube([3, 2.7, -0.8], 0.06, 5, 'steel', { sides: 8 });
  kit.ball([3, 7.8, -0.8], 0.16, 'lamp', { sides: 8 });
  // Fire engine.
  kit.at(-27, -9, 1.2);
  kit.box([0, 0.55, 0], [2.3, 1.9, 6], 'red').box([0, 0.5, 3.1], [2.2, 2.2, 1.6], 'red');
  kit.box([0, 1.6, 3.93], [1.9, 0.8, 0.05], 'glass').box([0, 2.45, -0.6], [1.6, 0.2, 4], 'chrome');
  kit.box([0, 2.7, 3], [1.5, 0.22, 0.3], 'screen').box([0, 0.9, 0], [2.36, 0.25, 6], 'gloss');
  for (const sx of [-1, 1])
    for (const cz of [-2, 0.2, 3])
      kit.tube([sx * 1.02, 0.52, cz], 0.52, 0.36, 'black', { lying: 'x', sides: 20 });
  // A bag that shows the wind.
  kit.at(19, 17);
  kit.tube([0, 0, 0], 0.07, 6, 'white', { sides: 8 });
  kit.beam([0, 5.8, 0], [1.6, 5.6, -0.3], 0.62, 'orange', 12);
  kit.beam([1.6, 5.6, -0.3], [2.5, 5.45, -0.45], 0.46, 'white', 12);
  return kit.at(0, 0);
}

/** For the colour of the light on the smoke. */
export interface Lights {
  readonly sun: Color;
  readonly sky: Color;
}
