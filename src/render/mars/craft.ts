import {
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  type Texture,
} from 'three';
import { Flame } from '../land/Flame.ts';
import type { Yard } from '../moon/craft.ts';
import type { Corner, Spot } from '../rocket/Shape.ts';

/**
 * What flies to Mars. All parts share one origin: the ground under the wheels while the rover still
 * hangs right below its crane. They look along +x, the way of the flight. Lengths in m.
 */
export interface MarsShip {
  /** The shield in front, and the shell behind it with the parachute in its lid. */
  readonly shield: Group;
  readonly shell: Group;
  readonly crane: Group;
  readonly rover: MarsRover;
  /** Lets the rover down by so many metres, with it so far aside, or cuts the ropes. */
  ropes(out: number, aside: number, cut: boolean): void;
  fire(power: number, thin: number, time: number, floor: number): void;
}
export interface MarsRover {
  readonly object: Group;
  readonly wheels: readonly Object3D[];
  /** Stands up when it has landed. */
  readonly mast: Object3D;
  readonly head: Object3D;
  /** Reaches out, 0 to 1. */
  arm(share: number): void;
}

/** Half the width of the shield, and where the lines of the parachute hold on. */
export const WIDE = 2.25;
export const LID = 3.55;
/** Where the shield is widest. */
export const RIM = 0.2;
const DECK = 1.18;
const UNDER = 1.5;

const down = (outline: readonly Corner[]): Corner[] => outline.toReversed();
const UPRIGHT = new Matrix4().makeRotationX(Math.PI / 2);

/** A rover as large as a small car: six wheels, a mast with eyes, an arm, and its own warm battery. */
export function buildMarsRover(yard: Yard): MarsRover {
  const object = new Group();
  object.add(
    yard.make((s) => {
      s.box('white', [0, 0.95, 0], [1.72, 0.4, 1.12], 0.03);
      s.box('silver', [0, 0.74, 0], [1.5, 0.08, 0.96], 0.02);
      s.box('white', [0, DECK - 0.02, 0], [1.86, 0.035, 1.24], 0.008);
      s.box('accent', [0.866, 0.97, 0], [0.012, 0.16, 0.9], 0.003);
      for (const z of [-1, 1]) s.box('accent', [-0.1, 1.05, z * 0.564], [1.1, 0.05, 0.01], 0.003);
      // What lies on its deck: instruments, cables, and the plate that talks to the Earth.
      s.box('foil', [-0.42, DECK + 0.05, -0.3], [0.34, 0.1, 0.3], 0.015);
      s.box('dull', [0.12, DECK + 0.03, 0.34], [0.42, 0.06, 0.2], 0.01);
      s.box('dark', [0.32, DECK + 0.025, -0.34], [0.24, 0.05, 0.26], 0.01);
      s.bar('dull', [-0.55, DECK, 0.36], [-0.55, DECK + 0.32, 0.36], 0.022, 12);
      s.at(-0.55, DECK + 0.36, 0.36, () => {
        s.put(new Matrix4().makeRotationZ(0.5), () => {
          s.lathe(
            'white',
            [
              [0, -0.02],
              [0.25, -0.02],
              [0.25, 0.02],
              [0, 0.02],
            ],
            { sides: 6 },
          );
        });
      });
      s.bar('dark', [-0.2, DECK, -0.42], [-0.2, DECK + 0.3, -0.42], 0.05, 16);
      s.pipe(
        'copper',
        [
          [-0.3, DECK + 0.02, -0.12],
          [0, DECK + 0.04, 0.05],
          [0.45, DECK + 0.03, 0.1],
          [0.6, DECK + 0.02, 0.36],
        ],
        0.012,
      );
      // The battery that is warm for decades, with its fins, leaning out behind.
      s.put(
        new Matrix4().makeTranslation(-0.92, 1.06, 0).multiply(new Matrix4().makeRotationZ(0.95)),
        () => {
          s.lathe('dark', [
            [0, 0],
            [0.15, 0],
            [0.15, 0.66],
            [0, 0.66],
          ]);
          s.ring(8, 0.15, 0.33, () => {
            s.box('dull', [0, 0, 0.09], [0.012, 0.6, 0.18], 0.002);
          });
        },
      );
      s.box('dull', [-0.92, 1.02, 0], [0.16, 0.3, 0.42], 0.02);
      for (const z of [-1, 1]) {
        const at = z * 0.78;
        const leg = (a: Spot, b: Spot) => s.bar('dull', a, b, 0.042, 14, 0.008);
        leg([0.12, 0.98, at], [1.05, 0.66, at]);
        leg([0.12, 0.98, at], [-0.5, 0.64, at]);
        leg([-0.5, 0.64, at], [0, 0.52, at]);
        leg([-0.5, 0.64, at], [-1.05, 0.62, at]);
        s.bar('dark', [0.12, 0.98, z * 0.54], [0.12, 0.98, z * 0.86], 0.075, 20);
        s.bar('dark', [-0.5, 0.64, z * 0.7], [-0.5, 0.64, z * 0.86], 0.06, 18);
        for (const x of [-1.05, 0, 1.05]) {
          const top = x === 0 ? 0.52 : 0.64;
          leg([x, top + 0.03, at], [x, 0.26, at]);
          s.bar('dark', [x, 0.26, z * 0.74], [x, 0.26, z * 1.0], 0.07, 16);
        }
      }
    }, 0.012),
  );
  const wheel = yard.make((s) => {
    s.put(UPRIGHT, () => {
      s.lathe(
        'dull',
        [
          [0.235, -0.2],
          [0.25, -0.19],
          [0.258, 0],
          [0.25, 0.19],
          [0.235, 0.2],
        ],
        { sides: 40, bevel: 0.003 },
      );
      s.lathe(
        'dark',
        [
          [0.235, 0.2],
          [0.225, 0.02],
          [0.225, -0.02],
          [0.235, -0.2],
        ],
        { sides: 30 },
      );
      s.lathe('dark', [
        [0, -0.09],
        [0.075, -0.09],
        [0.075, 0.09],
        [0, 0.09],
      ]);
      // Spokes that give way, and a tread.
      s.ring(6, 0.15, 0, () => {
        s.box('bright', [0, 0, 0], [0.018, 0.12, 0.16], 0.004);
      });
      s.ring(24, 0.255, 0, () => {
        s.box('dull', [0, 0, 0.004], [0.012, 0.38, 0.02], 0.002);
      });
    });
  }, 0.012);
  const wheels = [-1.05, 0, 1.05].flatMap((x) =>
    [-0.98, 0.98].map((z) => {
      const one = wheel.clone();
      one.position.set(x, 0.26, z);
      object.add(one);
      return one;
    }),
  );
  const mast = new Group();
  mast.position.set(0.66, DECK, 0.4);
  mast.add(
    yard.make((s) => {
      s.bar('dull', [0, 0, 0], [0, 0.78, 0], 0.036, 16);
      s.bar('dark', [0, -0.02, 0], [0, 0.09, 0], 0.07, 20);
      s.bar('dark', [0, 0.7, 0], [0, 0.82, 0], 0.055, 18);
    }, 0.012),
  );
  const head = new Group();
  head.position.y = 0.95;
  head.add(
    yard.make((s) => {
      s.box('white', [0.02, 0.02, 0], [0.24, 0.24, 0.46], 0.03);
      s.box('dark', [0.145, 0.02, 0], [0.012, 0.18, 0.4], 0.004);
      s.bar('dark', [0.12, 0.05, 0.02], [0.18, 0.05, 0.02], 0.068, 28);
      s.bar('glass', [0.15, 0.05, 0.02], [0.187, 0.05, 0.02], 0.054, 26);
      for (const z of [-0.15, 0.16]) {
        s.bar('dark', [0.12, -0.01, z], [0.17, -0.01, z], 0.036, 20);
        s.bar('glass', [0.14, -0.01, z], [0.175, -0.01, z], 0.026, 18);
      }
    }, 0.008),
  );
  mast.add(head);
  object.add(mast);
  const [shoulder, elbow] = [new Group(), new Group()];
  shoulder.position.set(0.9, 0.86, -0.3);
  shoulder.add(
    yard.make((s) => {
      s.bar('dark', [0, 0, -0.08], [0, 0, 0.08], 0.075, 20);
      s.bar('white', [0, 0, 0], [0.74, 0, 0], 0.042, 18);
    }, 0.012),
  );
  elbow.position.x = 0.76;
  elbow.add(
    yard.make((s) => {
      s.bar('dark', [0, 0, -0.07], [0, 0, 0.07], 0.065, 20);
      s.bar('white', [0, 0, 0], [0.56, 0, 0], 0.036, 18);
      s.box('dark', [0.66, 0, 0], [0.2, 0.17, 0.24], 0.02);
      s.bar('bright', [0.68, 0, 0.12], [0.68, 0, 0.24], 0.055, 18);
      s.box('foil', [0.68, 0, -0.16], [0.14, 0.12, 0.1], 0.012);
    }, 0.012),
  );
  shoulder.add(elbow);
  object.add(shoulder);
  const rover: MarsRover = {
    object,
    wheels,
    mast,
    head,
    arm: (share) => {
      shoulder.rotation.set(0, 1.45 * (1 - share) + 0.12, 0.6 * share);
      elbow.rotation.set(0, -2.7 * (1 - share), -1.25 * share);
    },
  };
  rover.arm(0);
  return rover;
}

export function buildMarsShip(yard: Yard, noise: Texture): MarsShip {
  const shield = yard.make((s) => {
    // A blunt cone that looks down. Its skin chars away and takes the heat along.
    s.lathe(
      'shield',
      down([
        [WIDE - 0.02, RIM + 0.05],
        [WIDE, RIM],
        [WIDE - 0.09, RIM - 0.09],
        [1.05, -0.33],
        [0.6, -0.44],
        [0.3, -0.482],
        [0, -0.495],
      ]),
      { sides: 90 },
    );
    s.lathe(
      'foil',
      [
        [WIDE - 0.03, RIM + 0.05],
        [WIDE - 0.14, RIM],
        [1.05, -0.24],
        [0.6, -0.35],
        [0, -0.4],
      ],
      { sides: 60 },
    );
    s.ring(24, 1.62, -0.085, () => {
      s.put(new Matrix4().makeRotationX(-0.42), () => {
        s.box('dull', [0, 0.03, 0], [0.03, 0.05, 0.9], 0.006);
      });
    });
    // The tiles: thin dark lines between them.
    s.ring(16, 1.6, -0.115, () => {
      s.put(new Matrix4().makeRotationX(-0.43), () => {
        s.box('scorched', [0, -0.002, 0.03], [0.012, 0.012, 1.06], 0);
      });
    });
  }, 0.02);

  const shell = yard.make((s) => {
    s.lathe(
      'lining',
      [
        [WIDE - 0.02, RIM + 0.06],
        [WIDE, RIM + 0.1],
        [WIDE - 0.05, RIM + 0.22],
        [2.02, 1.98],
        [0.98, 2.9],
        [0.82, 3.0],
        [0.78, 3.42],
        [0.72, 3.5],
        [0, 3.5],
      ],
      { sides: 80 },
    );
    s.lathe(
      'foil',
      down([
        [WIDE - 0.08, RIM + 0.06],
        [1.96, 1.94],
        [0.9, 2.85],
        [0, 2.92],
      ]),
      { sides: 50 },
    );
    // Two bands in the colour of the agency.
    s.lathe('accent', [
      [2.157, 0.82],
      [2.141, 0.98],
      [2.13, 0.98],
    ]);
    s.lathe('accent', [
      [0.83, 3.06],
      [0.812, 3.22],
      [0.8, 3.22],
    ]);
    for (const turn of [0.4, 1.97, 3.54, 5.11])
      s.turned(turn, () => {
        s.put(
          new Matrix4().makeTranslation(0, 1.5, 2.08).multiply(new Matrix4().makeRotationX(-0.12)),
          () => {
            s.box('dark', [0, 0, 0], [0.42, 0.2, 0.05], 0.012);
            for (const x of [-0.11, 0.11]) s.bar('bell', [x, 0, 0], [x * 1.5, 0, 0.1], 0.06, 16);
          },
        );
      });
  }, 0.02);

  const crane = new Group();
  crane.add(
    yard.make((s) => {
      // A flat frame with round tanks, and an engine pod on each of its four arms.
      s.turned(Math.PI / 8, () => {
        s.lathe(
          'dull',
          [
            [0.7, UNDER],
            [1.12, UNDER],
            [1.12, UNDER + 0.09],
            [0.7, UNDER + 0.09],
            [0.7, UNDER],
          ],
          { sides: 8, bevel: 0.01 },
        );
        s.lathe(
          'white',
          [
            [0, UNDER + 0.52],
            [0.98, UNDER + 0.52],
            [1.0, UNDER + 0.6],
            [0, UNDER + 0.6],
          ],
          { sides: 8, bevel: 0.01 },
        );
      });
      s.lathe('foil', [
        [0, UNDER + 0.02],
        [0.34, UNDER + 0.04],
        [0.38, UNDER + 0.5],
        [0, UNDER + 0.5],
      ]);
      for (const x of [-1, 1])
        for (const z of [-1, 1]) {
          const [cx, cz] = [x * 0.62, z * 0.62];
          s.bar('dull', [cx, UNDER + 0.05, cz], [cx, UNDER + 0.55, cz], 0.035, 12);
          // The arm that carries its pod.
          s.bar(
            'dull',
            [x * 0.76, UNDER + 0.06, z * 0.76],
            [x * 1.25, UNDER + 0.2, z * 1.0],
            0.045,
            14,
          );
          s.bar(
            'dull',
            [x * 0.7, UNDER + 0.54, z * 0.7],
            [x * 1.25, UNDER + 0.36, z * 1.0],
            0.035,
            12,
          );
          s.box('foil', [x * 1.25, UNDER + 0.3, z * 1.0], [0.42, 0.3, 0.36], 0.03);
          for (const [dx, dz] of [
            [-0.14, 0.05],
            [0.14, -0.05],
          ] as const)
            s.at(x * 1.25 + dx, 0, z * 1.0 + dz, () => {
              s.lathe('bell', [
                [0.13, UNDER - 0.12],
                [0.115, UNDER - 0.02],
                [0.05, UNDER + 0.14],
                [0, UNDER + 0.15],
              ]);
              s.lathe(
                'inside',
                down([
                  [0.125, UNDER - 0.118],
                  [0.1, UNDER - 0.02],
                  [0.035, UNDER + 0.12],
                  [0, UNDER + 0.12],
                ]),
              );
            });
        }
      for (const [x, z, look] of [
        [0.0, 0.78, 'steel'],
        [0.0, -0.78, 'steel'],
        [-0.8, 0, 'silver'],
      ] as const)
        s.at(x, UNDER + 0.3, z, () => {
          s.lathe(
            look,
            Array.from({ length: 15 }, (_, i): Corner => {
              const a = (i / 14) * Math.PI - Math.PI / 2;
              return [Math.max(0, Math.cos(a) * 0.31), Math.sin(a) * 0.31];
            }),
            { bevel: 0 },
          );
        });
      s.box('accent', [0.99, UNDER + 0.3, 0], [0.05, 0.26, 0.5], 0.012);
      // The radar that looks for the ground.
      s.box('dark', [1.16, UNDER + 0.0, 0], [0.2, 0.12, 0.34], 0.02);
      s.bar('white', [1.18, UNDER - 0.1, 0], [1.18, UNDER - 0.05, 0], 0.13, 26);
    }, 0.014),
  );
  const pods = [-1.25, 1.25].flatMap((x) =>
    [-1, 1].map((z) => {
      const flame = new Flame(noise, 0.17, false, 0.26);
      flame.mesh.position.set(x, UNDER - 0.12, z);
      // They look outwards a little, so that they do not burn the rover.
      flame.mesh.rotation.set(-z * 0.16, 0, x * 0.14);
      crane.add(flame.mesh);
      return flame;
    }),
  );

  const rover = buildMarsRover(yard);
  const cord = new MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.9 });
  const line = new CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, -0.5, 0);
  const lines = (
    [
      [0.5, 0.36, 0.02],
      [0.5, -0.36, 0.02],
      [-0.62, 0, 0.02],
      [-0.2, 0.12, 0.012],
    ] as const
  ).map(([x, z, r]) => {
    const one = new Mesh(line, cord);
    one.castShadow = true;
    one.position.set(x, UNDER + 0.05, z);
    one.userData['r'] = r;
    crane.add(one);
    return one;
  });
  return {
    shield,
    shell,
    crane,
    rover,
    ropes: (out, aside, cut) => {
      const straight = UNDER + 0.05 - DECK + out;
      const long = Math.hypot(straight, aside);
      for (const one of lines) {
        const r = one.userData['r'] as number;
        one.visible = !cut;
        one.scale.set(r, long, r);
        one.rotation.x = -Math.atan2(aside, straight);
      }
    },
    fire: (power, thin, time, floor) => {
      for (const one of pods) one.set({ power, thin, time }, floor);
    },
  };
}
