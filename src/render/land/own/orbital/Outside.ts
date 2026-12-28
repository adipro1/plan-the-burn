import {
  AdditiveBlending,
  type BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  type Object3D,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Damage, ModuleKey } from '../../../../data/company/orbital.ts';
import { openWings } from '../../../craft/Satellite.ts';
import { addPort, addWings, buildStation, curved } from '../meet/craft.ts';
import { AMBER, Build, type Lamp, type MeetKit, SLATE, WHITE } from '../meet/kit.ts';
import { CANS, type Can, KNOTS, MAST } from './layout.ts';
import { flatten } from './weld.ts';

const WARM = 0xffd9a0;
const PINK = 0xff7ad8;
const place = (x: number, y = 0, z = 0) => new Matrix4().makeTranslation(x, y, z);
/** What is built along +x is turned to look up, or down. */
const upright = (x: number, y: number, up = true) =>
  place(x, y).multiply(new Matrix4().makeRotationZ(up ? Math.PI / 2 : -Math.PI / 2));

/** A room like the first one: plates against dust, steel rings, and a coloured band at its end. */
function addCan(b: Build, { r, from, to }: Can, stripe: number, plates = 3): void {
  b.turned(
    'craft paint',
    [
      [from - 0.12, r * 0.62],
      [from + 0.22, r],
      [to - 0.22, r],
      [to + 0.12, r * 0.62],
    ],
    WHITE,
    80,
  );
  const [start, end] = [from + 0.42, to - 0.26];
  const long = (end - start) / plates;
  const count = Math.round(r * 10);
  b.around(count, (i) => {
    for (let k = 0; k < plates; k++)
      b.put(new Matrix4().makeRotationX(Math.PI / count), () => {
        const shade = [0xf4f3ee, 0xe6e5df, 0xefeee8][(i * 2 + k) % 3] ?? WHITE;
        b.add(
          'craft paint',
          curved(r + 0.012, r + 0.036, long - 0.05, (Math.PI * 2) / count - 0.03).translate(
            start + (k + 0.5) * long,
            0,
            0,
          ),
          shade,
        );
      });
  });
  for (let k = 0; k <= plates; k++)
    b.ring('steel', r + 0.02, 0.022, start + k * long, 0xffffff, 80);
  b.turned(
    'craft paint',
    [
      [from + 0.24, r + 0.045],
      [from + 0.36, r + 0.045],
    ],
    stripe,
    80,
  );
}
/** The short neck between two pieces, with bolts. */
function addNeck(b: Build, from: number, to: number, r: number): void {
  b.turned(
    'craft paint',
    [
      [from, r],
      [to, r],
    ],
    0xd3d6da,
    48,
  );
  for (const x of [from + 0.05, (from + to) / 2, to - 0.05]) b.ring('steel', r + 0.01, 0.026, x);
  b.around(12, () => b.box('steel', [0.09, 0.05, 0.06], [(from + to) / 2, r + 0.03, 0]));
}
/** Round windows on both sides, in dark frames. */
function addWindows(b: Build, object: Group, lamp: Lamp, xs: readonly number[], r: number): void {
  for (const side of [-1, 1])
    for (const x of xs) {
      const [y, z] = [Math.sin(0.3) * r, side * Math.cos(0.3) * r];
      const lean = side > 0 ? -0.3 : 0.3;
      b.put(place(x, y, z).multiply(new Matrix4().makeRotationX(lean)), () => {
        b.add(
          'carbon',
          new CylinderGeometry(0.21, 0.23, 0.1, 28)
            .rotateX(Math.PI / 2)
            .translate(0, 0, side * 0.01),
        );
        b.add('steel', new CylinderGeometry(0.245, 0.245, 0.05, 28).rotateX(Math.PI / 2));
      });
      const pane = new CircleGeometry(0.165, 26);
      if (side < 0) pane.rotateY(Math.PI);
      pane.rotateX(lean);
      const out = (r + 0.068) / r;
      lamp.put(object, pane, [x, y * out, z * out], 1);
    }
}

export interface Dish {
  readonly object: Group;
  /** 0 looks up as it should, 1 hangs down. */
  hang(share: number): void;
}
/** The long antenna on the back of the living module. */
function buildDish(kit: MeetKit): Dish {
  const object = new Group();
  const b = new Build();
  b.bar('steel', [0, 0, 0], [0, 0.95, 0], 0.035, 0.028);
  b.bar('steel', [-0.28, 0, 0], [0, 0.6, 0], 0.014);
  b.bar('steel', [0.28, 0, 0], [0, 0.6, 0], 0.014);
  b.box('craft paint', [0.2, 0.16, 0.16], [0, 0.98, 0], SLATE);
  object.add(b.done(kit));
  const head = new Group();
  head.position.set(0, 1.08, 0);
  const d = new Build();
  d.put(new Matrix4().makeRotationZ(Math.PI / 2 - 0.5), () => {
    d.smooth(
      'craft paint',
      [
        [0.02, 0.001],
        [0.09, 0.32],
        [0.24, 0.56],
      ],
      0xc9ccd1,
      44,
    );
    d.smooth(
      'craft paint',
      [
        [0.25, 0.555],
        [0.1, 0.32],
        [0.04, 0.001],
      ],
      WHITE,
      44,
    );
    for (let i = 0; i < 3; i++)
      d.put(new Matrix4().makeRotationX((i * Math.PI * 2) / 3), () => {
        d.bar('steel', [0.18, 0.42, 0], [0.52, 0.02, 0], 0.01);
      });
    d.bar('steel', [0, 0, 0], [0.1, 0, 0], 0.04);
    d.ball('craft paint', 0.05, [0.53, 0, 0], AMBER);
  });
  head.add(d.done(kit));
  object.add(head);
  return {
    object,
    hang(share) {
      head.rotation.set(0.5 * share, 0, -1.9 * share);
    },
  };
}

/** Each module at its own place on the station. */
function buildModule(
  kit: MeetKit,
  key: ModuleKey,
  has: (key: ModuleKey) => boolean = () => false,
): { group: Group; lamps: Lamp[] } {
  const group = new Group();
  const b = new Build();
  const panes = kit.lamp(key === 'greenhouse' ? PINK : WARM);
  const lamps = [panes];
  const [, knot] = KNOTS;
  switch (key) {
    case 'living': {
      addNeck(b, 2.95, 3.25, 0.62);
      addCan(b, CANS.living, 0x2f7fd0);
      addWindows(b, group, panes, [4.15, 5.0, 5.85, 6.7], CANS.living.r);
      for (const z of [-0.6, 0.6]) {
        b.rail([4.0, 1.12, z], [4.7, 1.12, z], [0, 0.13, z * 0.12]);
        b.rail([5.1, 1.12, z], [5.8, 1.12, z], [0, 0.13, z * 0.12]);
        b.rail([6.2, 1.12, z], [6.9, 1.12, z], [0, 0.13, z * 0.12]);
      }
      addNeck(b, 7.75, 8.05, 0.62);
      b.ball('craft paint', knot.r, [knot.x, 0, 0], 0xe7e6e0);
      b.ring('craft paint', knot.r + 0.005, 0.024, knot.x, 0xb8bdc5);
      // Every place that is still free has a port, so that something can come.
      if (!has('greenhouse')) b.put(upright(knot.x, 1.12), () => addPort(b, 0.46));
      if (!has('cupola')) b.put(upright(knot.x, -1.12, false), () => addPort(b, 0.46));
      if (!has('dock')) b.put(place(9.85), () => addPort(b, 0.46));
      break;
    }
    case 'power': {
      const { x, foot, top } = MAST;
      b.put(upright(x, foot), () => {
        addNeck(b, 0, 0.3, 0.5);
        b.turned(
          'craft paint',
          [
            [0.3, 0.5],
            [0.3, 0],
          ],
          SLATE,
        );
        const high = top - foot;
        for (const [y, z] of [
          [0.2, 0.2],
          [0.2, -0.2],
          [-0.2, 0.2],
          [-0.2, -0.2],
        ] as const)
          b.bar('steel', [0.28, y, z], [high, y, z], 0.024);
        const steps = 7;
        for (let i = 0; i < steps; i++) {
          const [a, c] = [
            0.3 + (i * (high - 0.35)) / steps,
            0.3 + ((i + 1) * (high - 0.35)) / steps,
          ];
          for (const [p, q] of [
            [
              [0.2, 0.2],
              [0.2, -0.2],
            ],
            [
              [0.2, -0.2],
              [-0.2, -0.2],
            ],
            [
              [-0.2, -0.2],
              [-0.2, 0.2],
            ],
            [
              [-0.2, 0.2],
              [0.2, 0.2],
            ],
          ] as const) {
            b.bar('steel', [a, p[0], p[1]], [c, q[0], q[1]], 0.012, 0.012, 0xffffff, 7);
            b.bar('steel', [c, p[0], p[1]], [c, q[0], q[1]], 0.012, 0.012, 0xffffff, 7);
          }
        }
        b.box('craft paint', [0.5, 0.56, 0.62], [high, 0, 0], WHITE);
        b.box('craft paint', [0.08, 0.58, 0.64], [high - 0.12, 0, 0], AMBER);
        // The batteries behind a cooling plate.
        b.box('craft paint', [0.9, 0.04, 0.8], [high - 0.95, 0.42, 0], 0xf7f7f4);
        for (let i = -3; i <= 3; i++)
          b.box('craft paint', [0.012, 0.012, 0.78], [high - 0.95 + i * 0.12, 0.445, 0], 0xb3bac4);
        b.bar('steel', [high - 0.95, 0.2, 0], [high - 0.95, 0.42, 0], 0.03);
      });
      const arms = new Group();
      arms.position.set(x, top, 0);
      arms.rotation.z = 0.62;
      openWings(addWings(kit, arms, { panels: 6, wide: 1.16, high: 2.1, root: 0.55 }), () => 1);
      group.add(arms);
      break;
    }
    case 'greenhouse': {
      const { at, from, to, r } = CANS.greenhouse;
      b.put(upright(at[0], 0), () => {
        addNeck(b, 0.68, from - 0.02, 0.6);
        addCan(b, { ...CANS.greenhouse }, 0x3fae6a, 2);
        // A roof of glass, so that the plants see the stars, and the pink of their lamps is seen.
        b.turned(
          'craft paint',
          [
            [to + 0.1, r * 0.72],
            [to + 0.2, r * 0.72],
            [to + 0.2, r * 0.6],
          ],
          WHITE,
        );
        b.around(6, () => b.bar('steel', [to + 0.2, r * 0.66, 0], [to + 0.46, 0.12, 0], 0.022));
      });
      const roof = new SphereGeometry(r * 0.66, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(
        1,
        0.42,
        1,
      );
      panes.put(group, roof, [at[0], to + 0.18, 0], 2.2);
      for (const side of [-1, 1])
        for (const y of [2.2, 2.95, 3.7])
          for (const turn of [-0.42, 0.42]) {
            const [px, pz] = [Math.sin(turn) * r, side * Math.cos(turn) * r];
            const way = Math.atan2(px, pz);
            b.put(place(at[0] + px, y, pz).multiply(new Matrix4().makeRotationY(way)), () => {
              b.box('carbon', [0.4, 0.56, 0.1], [0, 0, 0]);
              b.box('steel', [0.44, 0.6, 0.06], [0, 0, 0]);
            });
            const pane = new CylinderGeometry(0.17, 0.17, 0.004, 4).rotateY(Math.PI / 4);
            pane
              .rotateX(Math.PI / 2)
              .scale(1.34, 1.98, 1)
              .rotateY(way);
            panes.put(group, pane, [at[0] + px * 1.052, y, pz * 1.052], 1);
          }
      break;
    }
    case 'cupola': {
      const { at, from, r } = CANS.cupola;
      // Six windows around, and one that looks straight down.
      b.put(upright(at[0], 0, false), () => {
        addNeck(b, 0.68, 1.24, 0.6);
        b.turned(
          'craft paint',
          [
            [1.2, 0.62],
            [1.36, r],
            [1.62, r],
          ],
          WHITE,
          6,
        );
        b.turned(
          'craft paint',
          [
            [-from - 0.02, 0.62],
            [-from + 0.06, 0.6],
            [-from + 0.06, 0.52],
          ],
          WHITE,
          6,
        );
        b.around(
          6,
          () => {
            b.bar('craft paint', [1.6, r, 0], [-from, 0.6, 0], 0.055, 0.05, WHITE, 10);
            b.bar('craft paint', [1.6, r - 0.02, 0], [-from, 0.58, 0], 0.03, 0.03, SLATE, 8);
          },
          0,
        );
      });
      const glass = new Build();
      glass.put(upright(at[0], 0, false), () =>
        glass.turned(
          'glass',
          [
            [1.62, r - 0.05],
            [-from, 0.57],
            [-from + 0.02, 0],
          ],
          0xffffff,
          6,
        ),
      );
      group.add(glass.done(kit));
      const glow = new SphereGeometry(0.42, 20, 8).scale(1, 0.03, 1); // Flat, so that the cut does not show it.
      panes.put(group, glow, [at[0], -1.62, 0], 1.7);
      break;
    }
    case 'dock': {
      addNeck(b, 9.42, 10.08, 0.6);
      addCan(b, CANS.dock, AMBER, 2);
      addWindows(b, group, panes, [10.9, 11.7], CANS.dock.r);
      b.put(place(12.95), () => addPort(b, 0.5));
      const green = kit.lamp(0x4dffa0);
      for (const z of [-0.72, 0.72]) {
        b.box('craft paint', [0.12, 0.2, 0.13], [12.72, 0.5, z], WHITE);
        green.put(group, new SphereGeometry(0.045, 14, 10), [12.8, 0.52, z], 0.6);
      }
      lamps.push(green);
      break;
    }
  }
  group.add(b.done(kit));
  return { group, lamps };
}

/** A small ship with a round shield, which waits at a port with its nose in it. */
export function buildShip(kit: MeetKit, stripe: number): Group {
  const b = new Build();
  // The nose lies at 0, and the ship behind it at -x.
  b.put(place(0), () => addPort(b, 0.46));
  b.turned(
    'craft paint',
    [
      [-1.95, 1.18],
      [-1.86, 1.24],
      [-0.52, 0.66],
      [-0.34, 0.6],
    ],
    WHITE,
    72,
  );
  b.turned(
    'craft paint',
    [
      [-1.76, 1.21],
      [-1.58, 1.13],
    ],
    stripe,
    72,
  );
  for (const x of [-1.42, -1.0]) {
    const r = 0.66 + ((-0.52 - x) / 1.34) * 0.58;
    b.ring('steel', r + 0.006, 0.013, x, 0xffffff, 64);
  }
  b.turned('silver foil', [
    [-3.2, 1.12],
    [-1.98, 1.12],
  ]);
  for (const x of [-3.2, -2.6, -1.98]) b.ring('craft paint', 1.125, 0.03, x, WHITE, 64);
  b.turned(
    'craft paint',
    [
      [-3.35, 0],
      [-3.35, 0.9],
      [-3.2, 1.12],
    ],
    SLATE,
  );
  b.around(8, () => b.box('craft paint', [1.1, 0.03, 0.2], [-2.6, 1.13, 0], 0xf0efea));
  b.smooth('bell', [
    [-4.0, 0.42],
    [-3.75, 0.36],
    [-3.5, 0.2],
    [-3.38, 0.14],
    [-3.3, 0.16],
  ]);
  b.around(3, () => {
    b.put(place(-1.12, 0.9).multiply(new Matrix4().makeRotationZ(0.41)), () => {
      b.box('carbon', [0.36, 0.05, 0.3], [0, 0.03, 0]);
      b.box('glass', [0.28, 0.06, 0.22], [0, 0.035, 0]);
    });
  });
  for (const side of [-1, 1]) {
    b.bar('steel', [-2.6, 0, side * 1.1], [-2.6, 0, side * 1.5], 0.04);
    b.box('craft paint', [1.0, 0.03, 2.5], [-2.6, 0, side * 2.75], 0xe4e4e0);
    b.box('solar cells', [0.94, 0.044, 2.42], [-2.6, 0, side * 2.75]);
  }
  return b.done(kit);
}

export interface Outside {
  readonly object: Group;
  /** Rooms with somebody in them have a light in their windows. */
  readonly windows: readonly Lamp[];
  readonly beacon: Lamp | null;
  readonly dish: Dish | null;
  /** The front wing of the first room as it should be, and with its end bent. */
  readonly wing: { readonly whole: Group; readonly bent: Group };
  /** What has just come, not yet in its place. */
  readonly arriving: Group | null;
  readonly ships: { readonly crew: Group; readonly guest: Group };
}

/** The whole station from outside, for so many modules. What never moves is drawn at once. */
export function buildOutside(
  kit: MeetKit,
  modules: readonly ModuleKey[],
  arriving: ModuleKey | null,
  accent: number,
  /** The ships are never cut open, so they have materials of their own. */
  harbour: MeetKit = kit,
): Outside {
  const object = new Group();
  const still = new Group();
  const base = buildStation(kit);
  openWings(base.wings, () => 1);
  // The front wing is its own thing, because dust and hinges like it most.
  const front = base.wings.map(([hinge]) => hinge?.parent).find((one) => one?.rotation.y === 0);
  const wing = { whole: new Group(), bent: new Group() };
  if (front) {
    base.object.remove(front);
    const chain = base.wings.find(([hinge]) => hinge?.parent === front) ?? [];
    wing.whole = flatten(wrap(front));
    chain.forEach((hinge, i) => {
      if (i === 2) hinge.rotation.x = -0.75;
      if (i === 3) hinge.rotation.x = 1.25;
      if (i === 4) hinge.rotation.set(-0.5, 0.12, 0.2);
    });
    wing.bent = flatten(wrap(front));
    wing.bent.visible = false;
  }
  still.add(base.object);
  const { panes, flood, beacon } = base.lamps;
  const windows = panes ? [panes] : [];
  flood?.set(0.7);
  let coming: Group | null = null;
  for (const key of modules) {
    const { group, lamps } = buildModule(
      kit,
      key,
      (one) => one !== arriving && modules.includes(one),
    );
    windows.push(...lamps);
    if (key === arriving) coming = flatten(group);
    else still.add(group);
  }
  // The shine around every single window would be a picture of its own. One for each lamp is enough.
  const seen = new Set<unknown>();
  const many: Object3D[] = [];
  still.traverse((one) => {
    if (one.type !== 'Sprite') return;
    const { material } = one as unknown as { material: unknown };
    if (windows.some(({ shine }) => shine === material) && seen.has(material)) many.push(one);
    seen.add(material);
  });
  for (const one of many) one.removeFromParent();
  object.add(flatten(still), wing.whole, wing.bent);
  if (coming) object.add(coming);
  const dish = modules.includes('living') ? buildDish(kit) : null;
  if (dish) {
    dish.object.position.set(6.55, 1.24, -0.2);
    object.add(dish.object);
  }
  const ships = {
    crew: flatten(wrap(buildShip(harbour, accent))),
    guest: flatten(wrap(buildShip(harbour, 0x2f7fd0))),
  };
  object.add(ships.crew, ships.guest);
  return { object, windows, beacon: beacon ?? null, dish, wing, arriving: coming, ships };
}
const wrap = (one: Object3D): Group => {
  const group = new Group();
  group.add(one);
  return group;
};

/** Where somebody has to work, and which way is out of the hull there. */
export const PLACES: Readonly<Record<Exclude<Damage, 'telescope'>, readonly [Vector3, Vector3]>> = {
  wing: [new Vector3(0.1, 0.05, 4.35), new Vector3(0, 1, 0)],
  antenna: [new Vector3(6.55, 2.25, -0.2), new Vector3(0, 1, 0)],
  leak: [new Vector3(5.45, 0.78, 1.0), new Vector3(0, 0.62, 0.78)],
};

/** A module that is not there yet, drawn in light like on a plan. */
export class Ghost {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  constructor(kit: MeetKit, key: ModuleKey) {
    const { group } = buildModule(kit, key);
    group.updateMatrixWorld(true);
    const shapes: BufferGeometry[] = [];
    group.traverse((one) => {
      if (!(one instanceof Mesh)) return;
      const shape = (one.geometry as BufferGeometry).clone();
      const plain = shape.index ? shape.toNonIndexed() : shape;
      for (const name of Object.keys(plain.attributes))
        if (name !== 'position' && name !== 'normal') plain.deleteAttribute(name);
      shapes.push(plain.applyMatrix4(one.matrixWorld));
    });
    this.mesh = new Mesh(
      mergeGeometries(shapes),
      new ShaderMaterial({
        uniforms: {
          power: { value: 0 },
          color: { value: new Color(0x5cc0ff) },
          time: { value: 0 },
        },
        vertexShader: /* glsl */ `
          varying vec3 side;
          varying vec3 view;
          varying vec3 at;
          void main() {
            at = position;
            side = normalize(normalMatrix * normal);
            vec4 seen = modelViewMatrix * vec4(position, 1.0);
            view = normalize(-seen.xyz);
            gl_Position = projectionMatrix * seen;
          }`,
        fragmentShader: /* glsl */ `
          uniform float power;
          uniform float time;
          uniform vec3 color;
          varying vec3 side;
          varying vec3 view;
          varying vec3 at;
          void main() {
            float edge = pow(1.0 - abs(dot(side, view)), 1.8);
            vec3 grid = abs(fract(at * 2.0) - 0.5);
            vec3 wide = fwidth(at * 2.0);
            float line = max(max(1.0 - smoothstep(0.0, wide.x * 1.4, 0.5 - grid.x), 1.0 - smoothstep(0.0, wide.y * 1.4, 0.5 - grid.y)), 0.0);
            float sweep = 0.75 + 0.25 * sin(at.x * 1.6 + at.y * 1.6 - time * 2.4);
            gl_FragColor = vec4(color * (0.035 + 0.55 * edge + 0.13 * line) * sweep * power, 1.0);
          }`,
        blending: AdditiveBlending,
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }
  set(power: number, chosen: boolean, time: number): void {
    const { power: now, color, time: clock } = this.mesh.material.uniforms;
    if (now) now.value = power;
    if (clock) clock.value = time;
    (color?.value as Color | undefined)?.setHex(chosen ? 0xffb71b : 0x5cc0ff);
    this.mesh.visible = power > 0.01;
  }
}
