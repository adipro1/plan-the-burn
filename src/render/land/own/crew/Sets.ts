import {
  CircleGeometry,
  ConeGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  type Texture,
  Vector3,
} from 'three';
import { createRandom } from '../../../../sim/rng.ts';
import type { Yard } from '../../../moon/craft.ts';
import { LiveHead } from '../../../people/LiveHead.ts';
import type { Shape } from '../../../rocket/Shape.ts';
import { Kit, type LookName } from '../../Kit.ts';
import { type Act, LifePeople, type Somebody } from '../../LifePeople.ts';
import { addGlow, makeOutdoor } from '../../outdoor.ts';

const FULL = Math.PI * 2;

/** A crowd that does one thing after another. */
export class Crowd {
  readonly people: LifePeople;
  readonly places: readonly Somebody[];
  #acts = '';
  constructor(places: readonly Somebody[], near = 26) {
    this.places = places;
    this.people = new LifePeople(places.length, Math.min(near, places.length));
  }
  /** Everybody does one of these, always the same person the same one. */
  act(...acts: readonly Act[]): void {
    const wanted = acts.join(' ');
    if (wanted === this.#acts) return;
    this.#acts = wanted;
    this.people.show(
      this.places.map((one, i) => ({
        ...one,
        act: acts[Math.floor(((i * 0.7549) % 1) * acts.length)] ?? 'stand',
      })),
    );
  }
}

/** People on the meadow over the beach, with the rocket in front of them. */
export function meadowCrowd(
  height: (x: number, z: number) => number,
  eye: readonly [x: number, z: number],
  to: readonly [x: number, z: number],
  /** Where nobody stands, m ahead of the eye and beside its way. */
  free: (ahead: number, aside: number) => boolean = () => false,
): Crowd {
  const random = createRandom(71);
  const way = Math.atan2(to[1] - eye[1], to[0] - eye[0]);
  const [ax, az] = [Math.cos(way), Math.sin(way)];
  const list: Somebody[] = [];
  for (let tries = 0; list.length < 112 && tries < 2400; tries++) {
    const ahead = 3.2 + random() ** 1.2 * 24;
    const aside = (random() - 0.5) * (5 + ahead * 1.3);
    // A gap in the middle, so that the camera sees what they see.
    if (ahead < 9 && Math.abs(aside) < 0.7 + ahead * 0.09) continue;
    if (free(ahead, aside)) continue;
    const [x, z] = [eye[0] + ax * ahead - az * aside, eye[1] + az * ahead + ax * aside];
    if (list.some(({ at }) => Math.hypot(at[0] - x, at[2] - z) < 0.66)) continue;
    list.push({
      at: [x, height(x, z) + 0.02, z],
      turn: -way + (random() - 0.5) * 0.4,
      act: 'stand',
      ...(random() < 0.16 && { size: 0.66 }),
    });
  }
  const near = ({ at }: Somebody) => Math.hypot(at[0] - eye[0], at[2] - eye[1]);
  return new Crowd(
    list.toSorted((a, b) => near(a) - near(b)),
    12,
  );
}

/** The cage that goes up beside the tower. Its floor is y = 0, and it is open to +z. */
export function cageKit(): Kit {
  const kit = new Kit();
  const [w, d, h] = [1.7, 1.5, 2.45];
  kit.box([0, -0.12, 0], [w, 0.12, d], 'sheet').box([0, h, 0], [w, 0.1, d], 'yellow');
  for (const x of [-w / 2, w / 2]) {
    for (const z of [-d / 2, d / 2]) kit.box([x, 0, z], [0.07, h, 0.07], 'yellow');
    kit.box([x, 1, 0], [0.04, 0.06, d], 'yellow').box([x, 0.5, 0], [0.04, 0.04, d], 'yellow');
  }
  kit.box([0, 1, d / 2], [w, 0.06, 0.04], 'yellow').box([0, 0.5, d / 2], [w, 0.04, 0.04], 'yellow');
  // Wire at the back.
  for (let i = 1; i < 9; i++)
    kit.box([-w / 2 + (i * w) / 9, 0, -d / 2], [0.015, h, 0.015], 'steel');
  for (let i = 1; i < 6; i++) kit.box([0, (i * h) / 6, -d / 2], [w, 0.015, 0.015], 'steel');
  kit.box([0, h - 0.06, 0], [0.5, 0.05, 0.2], 'lamp');
  for (const x of [-0.5, 0.5]) kit.beam([x, h + 0.1, 0], [x * 0.3, h + 1.2, 0], 0.03, 'dark');
  kit.beam([0, h + 1.2, 0], [0, h + 60, 0], 0.03, 'dark');
  return kit;
}

/** The bridge from the tower to the hatch, so long, with the small white room at its end. */
export function bridgeKit(long: number): Kit {
  const kit = new Kit();
  kit.box([long / 2, -0.12, 0], [long, 0.12, 1.5], 'sheet');
  for (let x = 0.3; x < long; x += 0.6) kit.box([x, 0.001, 0], [0.03, 0.012, 1.4], 'dark');
  for (const z of [-0.72, 0.72]) {
    kit.box([long / 2, 1.05, z], [long, 0.06, 0.06], 'yellow');
    kit.box([long / 2, 0.55, z], [long, 0.04, 0.04], 'yellow');
    for (let x = 0.05; x <= long; x += (long - 0.1) / 4)
      kit.box([x, 0, z], [0.06, 1.06, 0.06], 'yellow');
    kit.beam([0, -0.1, z], [0, -1.6, z * 0.6], 0.08, 'sheet');
    kit.beam([0, -1.6, z * 0.6], [long * 0.8, -0.12, z], 0.09, 'sheet');
  }
  // Three lamps along the handrail, and a box with a telephone that nobody uses.
  for (const x of [0.2, 0.5, 0.8]) kit.box([long * x, 1.1, -0.72], [0.14, 0.06, 0.06], 'lamp');
  kit.box([long * 0.35, 1.12, 0.74], [0.3, 0.36, 0.14], 'red');
  return kit;
}

/** Where the town lies, m: far out, so that the land is behind the horizon. */
export const TOWN = [-9000, 6, 7000] as const;
export const SCREEN = { x: 0, y: 5.2, z: -21, wide: 11.2, high: 6.3 } as const;

/** The square of the town on the morning of the launch, with a large screen and everybody there. */
export class TownPlace {
  readonly group = new Group();
  readonly crowd: Crowd;
  readonly screen: Mesh<PlaneGeometry, MeshBasicMaterial>;

  constructor(picture: Texture) {
    const ground = new Mesh(
      new CircleGeometry(700, 48).rotateX(-Math.PI / 2),
      makeOutdoor(
        new MeshStandardMaterial({ color: new Color(0.16, 0.145, 0.13), roughness: 0.95 }),
        {
          color: /* glsl */ `
          vec2 stone = onLand.xz * 1.6;
          stone.x += 0.5 * mod(floor(stone.y), 2.0);
          vec2 edge = abs(fract(stone) - 0.5);
          float own = fract(sin(dot(floor(stone), vec2(12.98, 78.23))) * 4375.5);
          diffuseColor.rgb *= (0.8 + 0.34 * own) * (1.0 - 0.3 * smoothstep(0.42, 0.5, max(edge.x, edge.y)));`,
        },
      ),
    );
    ground.receiveShadow = true;
    const kit = new Kit();
    const random = createRandom(9);
    const walls: readonly LookName[] = ['cream', 'petal', 'sand', 'gloss', 'yellow'];
    const doors: readonly LookName[] = ['blue', 'green', 'red', 'navy'];
    const tiles: readonly LookName[] = ['orange', 'roof', 'orange', 'plank'];
    let count = 0;
    const house = (x: number, z: number, turn: number, wide: number, high: number) => {
      const own = count++;
      const cloth = doors[own % 3] ?? 'red';
      const shutter = doors[(own * 3 + 1) % 4] ?? 'blue';
      const roof = tiles[own % 4] ?? 'orange';
      kit.at(x, z, turn);
      kit.box([0, 0, -4], [wide, high, 8], walls[(own * 2) % 5] ?? 'white');
      // A plinth of stone, corners of stone, a band over the shops and one below the roof.
      kit.box([0, 0, -3.95], [wide + 0.1, 0.55, 8.1], 'stone');
      for (const side of [-1, 1])
        kit.box([side * (wide / 2 - 0.17), 0.55, 0.03], [0.34, high - 0.55, 0.1], 'white');
      kit.box([0, 2.95, 0.06], [wide, 0.16, 0.2], 'white');
      kit.box([0, high - 0.22, 0.14], [wide + 0.2, 0.26, 0.42], 'white');
      const rows = Math.floor(high / 3);
      const steep = own % 3 !== 1;
      const top = steep ? 3.1 : 2.2;
      // Two slopes of tiles over the street, with the ridge and the rows that one can count.
      const lean = Math.atan2(top, 4.5);
      const long = Math.hypot(top, 4.5);
      for (const side of [-1, 1])
        kit.tilted(
          [0, high + top / 2, -4 + side * 2.25],
          [wide + 0.5, 0.18, long + 0.3],
          roof,
          side * lean,
        );
      for (let k = 1; k < 9; k++)
        kit.box(
          [0, high + (top * k) / 9 + 0.1, 0.5 - (4.5 * k) / 9],
          [wide + 0.52, 0.07, 0.09],
          'dark',
        );
      kit.box([0, high + top - 0.02, -4], [wide + 0.6, 0.24, 0.36], 'stone');
      // The gables close the attic at both ends.
      for (let k = 0; k < 6; k++)
        kit.box(
          [0, high + (top * k) / 6, -4],
          [wide - 0.1, top / 6 + 0.02, 8.6 * (1 - (k + 0.75) / 6)],
          walls[(own * 2) % 5] ?? 'white',
        );
      const chimney = (own % 2 ? -1 : 1) * wide * 0.3;
      kit.box([chimney, high + top * 0.55, -3], [0.8, top * 0.45 + 1.1, 0.7], 'red');
      kit.box([chimney, high + top + 1.05, -3], [0.98, 0.14, 0.88], 'stone');
      for (const side of [-0.2, 0.2])
        kit.tube([chimney + side, high + top + 1.19, -3], 0.11, 0.36, 'orange', { sides: 8 });
      if (steep)
        for (const at of own % 2 ? [-wide * 0.22, wide * 0.22] : [0]) {
          // A small window that looks out of the roof.
          kit.box([at, high + 0.55, -0.9], [1.5, 1.35, 1.9], 'white');
          kit.box([at, high + 0.75, 0.07], [0.9, 0.95, 0.06], 'room', { lamp: random() });
          kit.box([at, high + 0.75, 0.11], [0.06, 0.95, 0.04], 'white');
          kit.beam([at, high + 2.02, -2], [at, high + 2.02, 0.3], 1.12, roof, 3);
        }
      const across = Math.max(2, Math.floor(wide / 2.6));
      const shop = own % 3 !== 2;
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < across; i++) {
          const at = -wide / 2 + ((i + 0.5) * wide) / across;
          if (j === 0 && i === Math.floor(across / 2)) {
            kit.box([at, 0, 0.05], [1.5, 2.55, 0.12], 'white');
            kit.box([at, 0, 0.1], [1.15, 2.15, 0.1], shutter);
            kit.box([at, 2.2, 0.1], [1.15, 0.28, 0.08], 'room', { lamp: random() });
            kit.box([at, 0, 0.45], [1.7, 0.16, 0.8], 'stone');
            continue;
          }
          if (j === 0 && shop) {
            // A shop: one large window, and striped cloth over it.
            kit.box([at, 0.55, 0.05], [2.1, 2.05, 0.12], shutter);
            kit.box([at, 0.75, 0.1], [1.86, 1.7, 0.08], 'room', { lamp: 0.4 + 0.6 * random() });
            const stripes = 7;
            for (let k = 0; k < stripes; k++) {
              const px = at - 1.2 + ((k + 0.5) * 2.4) / stripes;
              const look = k % 2 ? 'gloss' : cloth;
              kit.tilted([px, 2.62, 0.72], [2.4 / stripes, 0.05, 1.4], look, 0.42);
              kit.box([px, 2.12, 1.36], [2.4 / stripes, 0.24, 0.04], look);
            }
            continue;
          }
          const y = j * 3 + 0.95;
          kit.box([at, y - 0.09, 0.04], [1.16, 1.68, 0.1], 'white');
          kit.box([at, y, 0.08], [0.94, 1.48, 0.06], 'room', { lamp: random() });
          kit.box([at, y, 0.12], [0.06, 1.48, 0.04], 'white');
          kit.box([at, y + 0.9, 0.12], [0.94, 0.05, 0.04], 'white');
          kit.box([at, y - 0.16, 0.16], [1.4, 0.1, 0.3], 'stone');
          for (const side of [-0.84, 0.84])
            kit.box([at + side, y - 0.04, 0.07], [0.44, 1.56, 0.07], shutter);
          // Flowers in some of the windows.
          if (j > 0 && (i + j + own) % 3 === 0) {
            kit.box([at, y - 0.06, 0.3], [1.1, 0.2, 0.26], 'plank');
            for (let k = 0; k < 4; k++)
              kit.ball([at - 0.4 + k * 0.27, y + 0.2, 0.32], 0.14, k % 2 ? 'red' : 'leaf', {
                sides: 6,
              });
          }
        }
    };
    for (let i = 0; i < 6; i++) house(-30 + i * 12, -32, 0, 11.6, 7 + ((i * 3) % 4) * 1.4);
    for (let i = 0; i < 4; i++) {
      house(-27, -22 + i * 13, Math.PI / 2, 12.6, 7 + (i % 3) * 1.6);
      house(27, -22 + i * 13, -Math.PI / 2, 12.6, 8 + ((i + 1) % 3) * 1.5);
    }
    // The church, and the frame that holds the screen in front of it.
    kit.at(13, -44).box([0, 0, 0], [6, 21, 6], 'cream').cone([0, 21, 0], 4.4, 7, 'roof', 4);
    for (const y of [6.5, 11.6, 20.7]) kit.box([0, y, 0], [6.3, 0.3, 6.3], 'stone');
    for (const side of [-2.85, 2.85]) kit.box([side, 0, 2.95], [0.5, 21, 0.3], 'stone');
    kit
      .box([0, 15.4, 3.02], [1.9, 3, 0.1], 'dark')
      .tube([0, 13.4, 3.06], 1.25, 0.12, 'stone', { lying: 'z', sides: 26 })
      .tube([0, 13.4, 3.12], 1.08, 0.12, 'gloss', { lying: 'z', sides: 26 })
      .beam([0, 13.4, 3.22], [0, 14.15, 3.22], 0.1, 'black')
      .beam([0, 13.4, 3.22], [-0.5, 13.15, 3.22], 0.13, 'black');
    kit.at(0, 0);
    const { x, y, z, wide, high } = SCREEN;
    kit.box([x, y - high / 2 - 0.25, z - 0.3], [wide + 0.6, high + 0.5, 0.5], 'black');
    for (const side of [-1, 1]) {
      const at = x + side * (wide / 2 + 0.5);
      for (const back of [0, -1.4])
        kit.beam([at, 0, z + back], [at, y + high / 2 + 0.8, z + back], 0.12, 'steel');
      for (let k = 0; k < 8; k++)
        kit.beam(
          [at, k * 1.15, z - (k % 2) * 1.4],
          [at, (k + 1) * 1.15, z - ((k + 1) % 2) * 1.4],
          0.06,
          'steel',
        );
      kit.box([at, y - 0.6, z + 0.35], [0.8, 2.4, 0.7], 'black');
    }
    // Pennants on strings across the square, each hanging a little in its own way.
    for (let line = 0; line < 3; line++) {
      const place = (t: number): [number, number, number] => [
        -22.5 + t * 45,
        8.62 - 1.7 * Math.sin(t * Math.PI),
        -6 - line * 5 + Math.sin(t * 5 + line) * 0.5,
      ];
      for (let i = 0; i < 12; i++) kit.beam(place(i / 12), place((i + 1) / 12), 0.03, 'dark', 3);
      for (let i = 0; i < 52; i++) {
        const [fx, fy, fz] = place((i + 0.5) / 52);
        const [swings, turns] = [(random() - 0.5) * 0.7, (random() - 0.5) * 0.5];
        const look = (['red', 'yellow', 'sky', 'white', 'green'] as const)[(i + line) % 5] ?? 'red';
        kit.add(
          () =>
            new ConeGeometry(0.3, 0.62, 4, 1)
              .rotateX(Math.PI)
              .scale(1, 1, 0.05)
              .translate(0, -0.31, 0)
              .rotateX(swings)
              .rotateY(turns)
              .translate(fx, fy, fz),
          look,
        );
      }
    }
    this.group.add(ground, kit.mesh('town'));
    this.screen = new Mesh(new PlaneGeometry(wide, high), new MeshBasicMaterial({ map: picture }));
    this.screen.material.color.setScalar(1.35);
    this.screen.position.set(x, y, z);
    addGlow(this.screen.material);
    this.group.add(this.screen);
    const list: Somebody[] = [];
    for (let tries = 0; list.length < 116 && tries < 3000; tries++) {
      const [px, pz] = [(random() - 0.5) * 36, 7 - random() * 24];
      if (pz > 0.5 && Math.abs(px) < 1.5) continue;
      if (list.some(({ at }) => Math.hypot(at[0] - TOWN[0] - px, at[2] - TOWN[2] - pz) < 0.68))
        continue;
      list.push({
        at: [TOWN[0] + px, TOWN[1] + 0.02, TOWN[2] + pz],
        turn: Math.atan2(-(z - pz), x - px) + (random() - 0.5) * 0.3,
        act: 'stand',
        ...(random() < 0.17 && { size: 0.66 }),
      });
    }
    this.crowd = new Crowd(list.toSorted((a, b) => b.at[2] - a.at[2]));
    this.group.position.set(...TOWN);
    this.group.visible = false;
  }
}

/** The road over the land on which they come home, m: along x = 0 to the north. */
export const STREET = { x: 0, from: 44, to: 14 } as const;

/** An open truck with a rail to hold on to, flags and flowers, and the people beside the road. */
export class ParadePlace {
  readonly group = new Group();
  readonly truck = new Group();
  readonly crowd: Crowd;
  readonly #paper: InstancedMesh<PlaneGeometry, MeshLambertMaterial>;

  constructor(height: (x: number, z: number) => number) {
    const kit = new Kit();
    // It drives towards -z. The bed is 1.15 m high.
    kit.box([0, 0.62, 0.6], [2.2, 0.22, 5.4], 'dark');
    kit.box([0, 0.84, 1.3], [2.3, 0.3, 4], 'gloss').box([0, 1, 1.3], [2.34, 0.09, 4.04], 'red');
    // An open one with a low bonnet, so that everybody can see who stands on it.
    kit.box([0, 0.7, -2], [1.9, 0.62, 1.4], 'red').box([0, 0.7, -0.95], [2.1, 0.5, 0.9], 'red');
    kit
      .box([0, 1.32, -2], [1.5, 0.05, 1.3], 'gloss')
      .box([0, 0.55, -2.76], [2.2, 0.24, 0.16], 'chrome');
    for (let i = 0; i < 7; i++)
      kit.box([-0.54 + i * 0.18, 0.84, -2.72], [0.07, 0.4, 0.05], 'chrome');
    kit.beam([-0.95, 1.2, -1.32], [-0.9, 1.72, -1.2], 0.04, 'chrome');
    kit.beam([0.95, 1.2, -1.32], [0.9, 1.72, -1.2], 0.04, 'chrome');
    kit.beam([-0.9, 1.72, -1.2], [0.9, 1.72, -1.2], 0.04, 'chrome');
    // Whoever drives has a cap for the day.
    kit.tube([-0.45, 1.1, -0.8], 0.2, 0.42, 'navy', { top: 0.17, sides: 12 });
    kit.ball([-0.45, 1.68, -0.8], 0.12, 'sand', { flat: 1.15, sides: 12 });
    kit.dome([-0.45, 1.72, -0.81], 0.135, 'white', 12);
    for (const x of [-0.8, 0.8])
      kit.tube([x, 1.12, -2.72], 0.15, 0.1, 'lamp', { lying: 'z', sides: 16 });
    for (const x of [-1.02, 1.02])
      for (const z of [-1.6, 1.1, 2.4])
        kit.tube([x, 0.5, z], 0.5, 0.3, 'black', { lying: 'x', sides: 20 });
    // The rail, wound with green and flowers.
    for (const x of [-0.95, 0, 0.95]) kit.beam([x, 1.14, -0.45], [x, 2.1, -0.45], 0.05, 'chrome');
    kit.beam([-0.95, 2.1, -0.45], [0.95, 2.1, -0.45], 0.06, 'chrome');
    const petals = ['petal', 'yellow', 'white', 'red', 'lavender'] as const;
    for (let i = 0; i < 26; i++) {
      const t = i / 25;
      const [x, z] = t < 0.5 ? [-1.18, 3.2 - t * 7.4] : [1.18, 3.2 - (t - 0.5) * 7.4];
      kit
        .bush([x, 1.0, z], 0.24, 'leaf')
        .ball([x * 1.12, 1.06, z + 0.1], 0.09, petals[i % 5] ?? 'white', { sides: 7 });
    }
    for (let i = 0; i < 9; i++)
      kit
        .bush([-0.95 + i * 0.24, 2.02, -0.45], 0.13, 'leaf')
        .ball([-0.95 + i * 0.24, 2.05, -0.58], 0.07, petals[i % 5] ?? 'white', { sides: 7 });
    for (const x of [-1.05, 1.05]) {
      kit.beam([x, 1.1, 3.2], [x * 1.25, 3.4, 3.5], 0.035, 'chrome');
      kit.box([x * 1.25, 2.75, 3.95], [0.03, 0.6, 0.9], x < 0 ? 'yellow' : 'sky');
    }
    this.truck.add(kit.mesh('parade truck'));
    const random = createRandom(23);
    const list: Somebody[] = [];
    for (let tries = 0; list.length < 84 && tries < 3000; tries++) {
      const side = random() < 0.5 ? -1 : 1;
      const x = STREET.x + side * (2.7 + random() ** 1.7 * 5);
      const z = STREET.from + 4 - random() * (STREET.from - STREET.to + 26);
      if (list.some(({ at }) => Math.hypot(at[0] - x, at[2] - z) < 0.62)) continue;
      list.push({
        at: [x, height(x, z) + 0.03, z],
        turn: side < 0 ? (random() - 0.5) * 0.7 : Math.PI + (random() - 0.5) * 0.7,
        act: 'jump',
        ...(random() < 0.18 && { size: 0.66 }),
      });
    }
    this.crowd = new Crowd(
      list.toSorted((a, b) => Math.abs(a.at[2] - 24) - Math.abs(b.at[2] - 24)),
      5,
    );
    this.#paper = new InstancedMesh(
      new PlaneGeometry(0.075, 0.05),
      new MeshLambertMaterial({ side: DoubleSide }),
      PAPER,
    );
    const color = new Color();
    for (let i = 0; i < PAPER; i++)
      this.#paper.setColorAt(
        i,
        color.set([0xffb71b, 0xf4f7fb, 0x5cc0ff, 0xe5533d, 0x7fd38a][i % 5] ?? 0xffffff),
      );
    this.#paper.frustumCulled = false;
    this.group.add(this.truck, this.#paper);
    this.group.visible = false;
  }

  /** Paper that falls around a place and is carried by the wind. */
  rain(at: Vector3, time: number): void {
    for (let i = 0; i < PAPER; i++) {
      const own = (i * 0.61803) % 1;
      const fall = (time * (0.09 + 0.05 * own) + i * 0.7549) % 1;
      PLACE.set(
        at.x + (((i * 0.5698) % 1) - 0.5) * 15 + 0.7 * Math.sin(time * 1.3 + i),
        at.y + 9 * (1 - fall),
        at.z + (((i * 0.3819) % 1) - 0.5) * 17 + 0.5 * Math.cos(time * 1.1 + i * 2),
      );
      AXIS.set(Math.sin(i), Math.cos(i * 1.7), Math.sin(i * 2.3)).normalize();
      TURN.setFromAxisAngle(AXIS, time * (2.4 + 3 * own) + i);
      this.#paper.setMatrixAt(i, MATRIX.compose(PLACE, TURN, ONE));
    }
    this.#paper.instanceMatrix.needsUpdate = true;
  }
}
const PAPER = 340;
const PLACE = new Vector3();
const AXIS = new Vector3();
const TURN = new Quaternion();
const MATRIX = new Matrix4();
const ONE = new Vector3(1, 1, 1);

/** A window with people at it. */
export interface Porthole {
  readonly group: Group;
  /** Who looks out: the first one on the left, the second one on the right. */
  seat(people: readonly string[]): void;
  /** They look out, then at each other, and out again. */
  look(time: number, share: number): void;
}

/**
 * The large round window seen from inside, with those who look out of it at its edges. The camera
 * looks at -z.
 */
export function buildPorthole(yard: Yard, suit: Yard, crew: readonly string[]): Porthole {
  const group = new Group();
  const r = PORT;
  group.add(
    yard.make((s) => {
      s.put(new Matrix4().makeRotationX(Math.PI / 2), () => {
        // The wall around it is lined, and the frame has two rings of bolts.
        s.lathe(
          'lining',
          [
            [2.6, -0.02],
            [2.6, 0.02],
            [r * 1.24, 0.02],
            [r * 1.24, -0.02],
          ],
          { sides: 96, every: 0.16, around: 5 },
        );
        s.lathe(
          'dull',
          [
            [r * 1.26, 0.015],
            [r * 1.24, 0.045],
            [r * 1.1, 0.055],
            [r * 1.05, 0.03],
          ],
          { sides: 120, bevel: 0.006 },
        );
        s.lathe(
          'steel',
          [
            [r * 1.07, 0.035],
            [r * 1.05, 0.05],
            [r, 0.03],
            [r * 0.985, -0.06],
          ],
          { sides: 120, bevel: 0.006 },
        );
      });
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * FULL + 0.1;
        const [x, y] = [Math.sin(a) * r * 1.165, Math.cos(a) * r * 1.165];
        s.bar('bright', [x, y, 0.045], [x, y, 0.06], 0.011, 6, 0.002);
      }
      // A handle on each side, a lamp that is off, and cables that somebody has tied up nicely.
      for (const side of [-1, 1])
        s.pipe(
          'red',
          [
            [side * r * 1.38, -0.12, 0.02],
            [side * r * 1.4, -0.11, 0.09],
            [side * r * 1.4, 0.11, 0.09],
            [side * r * 1.38, 0.12, 0.02],
          ],
          0.012,
          { sides: 14 },
        );
      for (const [i, look] of (['copper', 'rubber', 'red'] as const).entries())
        s.pipe(
          look,
          [
            [-1.6, 0.52 + i * 0.03, 0.05],
            [-0.5, 0.56 + i * 0.03, 0.05],
            [0.5, 0.55 + i * 0.03, 0.05],
            [1.6, 0.5 + i * 0.03, 0.05],
          ],
          0.009,
          { sides: 10 },
        );
    }, 0.01),
  );
  const heads = new Map(crew.map((who) => [who, new LiveHead(yard.surface, who)] as const));
  const places = ([-1, 1] as const).slice(0, Math.min(2, crew.length)).map((side) => {
    const one = new Group();
    const body = suit.make((s) => addBack(s), 0.008);
    body.rotation.y = -side * 1.15;
    one.add(body);
    one.position.set(side * (side < 0 ? 0.4 : 0.43), side < 0 ? -0.2 : -0.29, 0.36);
    one.rotation.z = side * 0.08;
    group.add(one);
    return { one, side, live: null as LiveHead | null };
  });
  let there = '';
  const seat = (people: readonly string[]) => {
    const wanted = people.join(' ');
    if (wanted === there) return;
    there = wanted;
    for (const [i, place] of places.entries()) {
      place.live?.object.removeFromParent();
      place.live = heads.get(people[i] ?? '') ?? null;
      place.one.visible = place.live !== null;
      if (!place.live) continue;
      const { object } = place.live;
      object.position.y = 0.045;
      object.scale.setScalar(0.72);
      place.one.add(object);
    }
  };
  seat(crew);
  return {
    group,
    seat,
    look(time, share) {
      const both = places.every(({ live }) => live) && places.length > 1;
      for (const [i, { live, side }] of places.entries()) {
        if (!live) continue;
        const met = both ? smooth(0.52, 0.6, share) * (1 - smooth(0.8, 0.88, share)) : 0;
        // From the side one sees the face, and what it looks at.
        live.object.rotation.set(
          -0.04 + 0.02 * Math.sin(time * 0.5 + i),
          -side * (1.42 - 0.35 * met) + 0.03 * Math.sin(time * 0.37 + i * 2),
          0,
        );
        live.gaze.x = side * (met > 0.5 ? 0.1 : -0.1);
        live.gaze.y = met > 0.5 ? 0 : -0.25;
        live.feels = met > 0.5 || share > 0.7 ? 'glad' : i === 0 ? 'amazed' : 'happy';
        live.update(time);
      }
    },
  };
}
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
export const PORT = 0.44;

/** Neck and shoulders. */
function addBack(s: Shape): void {
  s.put(new Matrix4().makeScale(1, 1, 0.66), () => {
    s.lathe(
      'lining',
      [
        [0.19, -0.5],
        [0.205, -0.16],
        [0.17, -0.06],
        [0.085, 0],
        [0, 0.02],
      ],
      { sides: 56, soft: true, every: 0.04 },
    );
  });
  for (const side of [-1, 1])
    s.at(side * 0.2, -0.17, 0, () =>
      s.lathe(
        'lining',
        [
          [0, -0.36],
          [0.075, -0.32],
          [0.088, -0.04],
          [0.07, 0.06],
          [0, 0.09],
        ],
        { sides: 36, soft: true, every: 0.05 },
      ),
    );
  s.lathe(
    'steel',
    [
      [0.09, 0.0],
      [0.122, 0.004],
      [0.122, 0.028],
      [0.1, 0.032],
    ],
    { sides: 56, bevel: 0.004 },
  );
}
