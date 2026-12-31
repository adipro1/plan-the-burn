import { Group, Matrix4, Mesh, MeshBasicMaterial, type Object3D, SphereGeometry } from 'three';
import type { RoverDesign } from '../../../game/company/mars/rover.ts';
import { Yard } from '../../moon/craft.ts';
import type { Shape, Spot } from '../../rocket/Shape.ts';
import { type Livery, LOOKS } from '../../rocket/looks.ts';
import type { Stand } from './way.ts';
import type { MeshStandardMaterial } from 'three';

/**
 * The rover as it was drawn at home, on six wheels that follow the ground. It has a rocker on each
 * side: a long arm to the front wheel, and at its other end a short one with two wheels. The body
 * hangs between them and takes the average. Lengths in m, for the large one.
 */
const DECK = 1.18;
const PIVOT = [0.12, 0.98] as const;
const BOGIE = [-0.5, 0.64] as const;
const WHEELS = [1.05, 0, -1.05] as const;
const SIDE = 0.98;
const RADIUS = 0.262;
/** The small one is as long as a man's arm span, and the large one like a small car. */
const SCALE = { small: 0.62, large: 1 } as const;
const UPRIGHT = new Matrix4().makeRotationX(Math.PI / 2);

export interface DriveRover {
  readonly object: Group;
  readonly scale: number;
  readonly head: Object3D;
  /** Where its eyes are over the ground, and how far ahead of its middle, m. */
  readonly eyes: Spot;
  /** Puts it on the ground. `rolled` is how far its wheels have turned, m, and `sunk` how deep they are. */
  stand(at: Stand, floor: (x: number, z: number) => number, rolled: number, sunk?: number): void;
  /** How much the front and the rear wheels are turned, rad. */
  steer(front: number, rear: number): void;
  /** The wheel on the right in front has stopped turning. */
  drags: boolean;
  /** Turns only that wheel, rad. */
  jerk(angle: number): void;
  /** Reaches down to the ground in front of it, 0 to 1. `turns` is the angle of the drill. */
  arm(share: number, turns: number): void;
  /** Where the wheels touch the ground. */
  readonly hubs: readonly Spot[];
  dispose(): void;
}

export function buildDriveRover(
  surface: MeshStandardMaterial,
  livery: Livery,
  design: RoverDesign,
): DriveRover {
  // Its own name is on its side. The dust of the way has already settled on the white paint.
  const yard = new Yard(
    surface,
    { ...livery, name: design.name.trim() || livery.name },
    { white: { ...LOOKS.white, color: LOOKS.white.color.clone().set(0xdccdb8), rough: 0.55 } },
  );
  const scale = SCALE[design.size];
  const object = new Group();
  object.scale.setScalar(scale);
  const sun = design.power === 'sun';
  object.add(yard.make((s) => body(s, design), 0.012));
  for (const side of [-1, 1]) object.add(letters(yard, side));

  const sides = [-1, 1].map((side) => {
    const rocker = new Group();
    rocker.position.set(PIVOT[0], PIVOT[1], 0);
    rocker.add(yard.make((s) => rockerArm(s, side), 0.012));
    const bogie = new Group();
    bogie.position.set(BOGIE[0] - PIVOT[0], BOGIE[1] - PIVOT[1], 0);
    bogie.add(yard.make((s) => bogieArm(s, side), 0.012));
    rocker.add(bogie);
    object.add(rocker);
    return { side, rocker, bogie };
  });
  const tyre = yard.make((s) => wheel(s, design.wheels === 'soft'), 0.012);
  const wheels = sides.flatMap(({ side, rocker, bogie }) =>
    WHEELS.map((x, i) => {
      const [holder, [px, py]] = i === 0 ? [rocker, PIVOT] : [bogie, BOGIE];
      const fork = new Group();
      fork.position.set(x - px, 0.26 - py, side * SIDE);
      const turning = tyre.clone();
      fork.add(turning);
      holder.add(fork);
      return { fork, turning, place: i, side };
    }),
  );

  const mast = new Group();
  // The wing of the sunny one covers most of the deck, so its mast stands further ahead.
  mast.position.set(sun ? 0.8 : 0.66, DECK, 0.4);
  mast.add(
    yard.make((s) => {
      s.bar('dull', [0, 0, 0], [0, 0.78, 0], 0.036, 16);
      s.bar('dark', [0, -0.02, 0], [0, 0.09, 0], 0.07, 20);
      s.bar('dark', [0, 0.7, 0], [0, 0.82, 0], 0.055, 18);
      s.pipe(
        'copper',
        [
          [0.03, 0.05, 0.03],
          [0.045, 0.3, 0.02],
          [0.04, 0.55, 0.035],
          [0.03, 0.74, 0.02],
        ],
        0.009,
      );
    }, 0.012),
  );
  const head = new Group();
  head.position.y = 0.95;
  const sees = design.tools.includes('camera');
  head.add(
    yard.make((s) => {
      s.box('white', [0.02, 0.02, 0], [0.24, 0.24, 0.46], 0.03);
      s.box('dark', [0.145, 0.02, 0], [0.012, 0.18, 0.4], 0.004);
      s.bar('dark', [0.12, 0.05, 0.02], [0.18, 0.05, 0.02], sees ? 0.082 : 0.068, 28);
      s.bar('glass', [0.15, 0.05, 0.02], [0.187, 0.05, 0.02], sees ? 0.068 : 0.054, 26);
      for (const z of [-0.15, 0.16]) {
        s.bar('dark', [0.12, -0.01, z], [0.17, -0.01, z], 0.036, 20);
        s.bar('glass', [0.14, -0.01, z], [0.175, -0.01, z], 0.026, 18);
      }
      if (!sees) return;
      // A long lens beside the head, for what no wheel can reach.
      s.bar('white', [-0.08, 0.06, -0.31], [0.2, 0.06, -0.31], 0.066, 26);
      s.bar('dark', [0.19, 0.06, -0.31], [0.27, 0.06, -0.31], 0.073, 26);
      s.bar('glass', [0.24, 0.06, -0.31], [0.277, 0.06, -0.31], 0.058, 24);
      s.box('accent', [0.02, 0.06, -0.31], [0.05, 0.136, 0.136], 0.02);
    }, 0.008),
  );
  mast.add(head);
  object.add(mast);

  const [shoulder, elbow, hand, bit] = [new Group(), new Group(), new Group(), new Group()];
  shoulder.position.set(0.9, 0.86, -0.3);
  shoulder.add(
    yard.make((s) => {
      s.bar('dark', [0, 0, -0.08], [0, 0, 0.08], 0.075, 20);
      s.bar('white', [0, 0, 0], [0.74, 0, 0], 0.042, 18);
      s.bar('accent', [0.3, 0, 0], [0.38, 0, 0], 0.0445, 18);
    }, 0.012),
  );
  elbow.position.x = 0.76;
  elbow.add(
    yard.make((s) => {
      s.bar('dark', [0, 0, -0.07], [0, 0, 0.07], 0.065, 20);
      s.bar('white', [0, 0, 0], [0.56, 0, 0], 0.036, 18);
      s.bar('dark', [0.6, 0, -0.06], [0.6, 0, 0.06], 0.055, 20);
    }, 0.012),
  );
  hand.position.x = 0.62;
  const lamp = design.tools.includes('lamp');
  hand.add(
    yard.make((s) => {
      s.box('dark', [0.07, 0, 0], [0.2, 0.17, 0.24], 0.02);
      s.box('foil', [0.07, 0, -0.17], [0.14, 0.12, 0.1], 0.012);
      s.bar('white', [0.07, 0, 0.12], [0.07, 0, 0.21], 0.06, 20);
      if (lamp) s.bar('dark', [0.15, 0.02, -0.17], [0.2, 0.02, -0.17], 0.045, 20);
    }, 0.012),
  );
  bit.position.x = 0.17;
  if (design.tools.includes('drill'))
    bit.add(
      yard.make((s) => {
        s.bar('bright', [0, 0, 0], [0.09, 0, 0], 0.045, 18);
        s.bar('steel', [0.08, 0, 0], [0.25, 0, 0], 0.021, 14);
        // The groove that brings the powder up.
        for (let i = 0; i < 9; i++)
          s.put(
            new Matrix4()
              .makeTranslation(0.095 + i * 0.017, 0, 0)
              .multiply(new Matrix4().makeRotationX(i * 1.1)),
            () => {
              s.box('dark', [0, 0.018, 0], [0.007, 0.012, 0.026], 0.001);
            },
          );
      }, 0.008),
    );
  else
    bit.add(
      yard.make((s) => {
        s.bar('bright', [0, 0, 0], [0.06, 0, 0], 0.052, 20);
        s.bar('dark', [0.05, 0, 0], [0.09, 0, 0], 0.062, 20);
      }, 0.008),
    );
  hand.add(bit);
  if (lamp) {
    const glow = new Mesh(
      new SphereGeometry(0.034, 16, 10).scale(0.4, 1, 1),
      new MeshBasicMaterial({ color: 0xb58cff }),
    );
    glow.position.set(0.203, 0.02, -0.17);
    hand.add(glow);
  }
  elbow.add(hand);
  shoulder.add(elbow);
  object.add(shoulder);

  const hubs: [number, number, number][] = wheels.map(() => [0, 0, 0]);
  const rover: DriveRover = {
    hubs,
    object,
    scale,
    head,
    eyes: [mast.position.x * scale, (DECK + 0.98) * scale, mast.position.z * scale],
    drags: false,
    jerk: (angle) => {
      for (const { turning, place, side } of wheels)
        if (place === 0 && side === 1) turning.rotation.z = angle;
    },
    steer: (front, rear) => {
      for (const { fork, place } of wheels)
        fork.rotation.y = place === 0 ? front : place === 2 ? rear : 0;
    },
    stand: ({ x, z, turn }, floor, rolled, sunk = 0) => {
      const [c, n] = [Math.cos(turn), Math.sin(turn)];
      /** Height of the ground under a wheel, in lengths of the large one. */
      const under = (px: number, pz: number) => {
        const [wx, wz] = [px * scale, pz * scale];
        return (floor(x + wx * c + wz * n, z - wx * n + wz * c) - sunk) / scale - 0.012;
      };
      const [left, right] = sides.map(({ side, rocker, bogie }) => {
        const [front, middle, rear] = WHEELS.map((px) => under(px, side * SIDE));
        const [f, m, r] = [front ?? 0, middle ?? 0, rear ?? 0];
        const lifted = r + ((m - r) * (BOGIE[0] - WHEELS[2])) / -WHEELS[2];
        const share = (PIVOT[0] - BOGIE[0]) / (WHEELS[0] - BOGIE[0]);
        const leans = Math.atan2(f - lifted, WHEELS[0] - BOGIE[0]);
        bogie.rotation.z = Math.atan2(m - r, -WHEELS[2]) - leans;
        rocker.rotation.z = leans;
        return { rocker, leans, high: lifted + (f - lifted) * share };
      });
      if (!left || !right) return;
      const pitch = (left.leans + right.leans) / 2;
      const roll = Math.atan2(right.high - left.high, 2 * SIDE);
      for (const one of [left, right]) one.rocker.rotation.z = one.leans - pitch;
      const high = (left.high + right.high) / 2 - PIVOT[0] * Math.sin(pitch);
      object.position.set(x, high * scale, z);
      object.rotation.set(-roll, turn, pitch, 'YZX');
      wheels.forEach(({ place, side }, i) => {
        const [px, pz] = [(WHEELS[place] ?? 0) * scale, side * SIDE * scale];
        hubs[i] = [x + px * c + pz * n, 0, z - px * n + pz * c];
      });
      for (const { turning, place, side } of wheels)
        turning.rotation.z =
          rover.drags && place === 0 && side === 1 ? 0.4 : -rolled / (RADIUS * scale);
    },
    arm: (share, turns) => {
      const s = share * share * (3 - 2 * share);
      // First it swings out, then it goes down.
      const out = Math.min(1, s * 1.7);
      const lower = Math.max(0, s * 2.4 - 1.4);
      shoulder.rotation.set(0, 1.57 * (1 - out), 0.62 * out - 0.4 * lower);
      elbow.rotation.set(0, -2.7 * (1 - out), -1.1 * out - 0.26 * lower);
      hand.rotation.z = (-Math.PI / 2) * out - shoulder.rotation.z - elbow.rotation.z;
      bit.rotation.x = turns;
    },
    dispose: () => {
      object.traverse((one) => {
        if (one instanceof Mesh) (one as Mesh).geometry.dispose();
      });
      yard.dispose();
    },
  };
  rover.arm(0, 0);
  return rover;
}

/** The badge of the agency and the name of the rover on both flanks. */
function letters(yard: Yard, side: number): Group {
  // A wall that is as good as flat: the picture is laid around a huge circle.
  const wall = 60;
  // Behind the joint, where no leg hides it. A long name is written smaller.
  const high = yard.livery.name.length > 6 ? 0.085 : 0.125;
  const wide = high * (1024 / 176);
  const starts = side > 0 ? -0.82 : 0.32;
  const flat = yard.make((s, d) => {
    s.box('dull', [0, 0.9, wall - 0.02], [0.05, 0.05, 0.01], 0.001);
    d.wrap('badge', () => wall, (side * 0.56) / wall, 0.94, 0.23, 0.23);
    d.wrap('name', () => wall, (starts + wide / 2) / wall, 1.0, wide, high);
  }, 0.012);
  flat.position.z = side * (0.5605 - wall);
  if (side < 0) {
    flat.rotation.y = Math.PI;
  }
  return flat;
}

function body(s: Shape, { power, tools, size }: RoverDesign): void {
  s.box('white', [0, 0.95, 0], [1.72, 0.4, 1.12], 0.03);
  s.box('silver', [0, 0.74, 0], [1.5, 0.08, 0.96], 0.02);
  s.box('white', [0, DECK - 0.02, 0], [1.86, 0.035, 1.24], 0.008);
  s.box('accent', [0.866, 0.97, 0], [0.012, 0.16, 0.9], 0.003);
  for (const z of [-1, 1]) s.box('accent', [0, 1.1, z * 0.564], [1.62, 0.04, 0.01], 0.003);
  // Eyes low in front, for stones that are in the way.
  for (const z of [-0.3, -0.18, 0.18, 0.3]) {
    s.bar('dark', [0.86, 0.82, z], [0.92, 0.81, z], 0.034, 16);
    s.bar('glass', [0.91, 0.812, z], [0.926, 0.809, z], 0.024, 14);
  }
  if (power === 'sun') wings(s);
  else {
    s.box('foil', [-0.42, DECK + 0.05, -0.3], [0.34, 0.1, 0.3], 0.015);
    s.box('dull', [0.12, DECK + 0.03, 0.34], [0.42, 0.06, 0.2], 0.01);
    s.box('dark', [0.32, DECK + 0.025, -0.34], [0.24, 0.05, 0.26], 0.01);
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
          s.box('dull', [0, 0, 0.065], [0.012, 0.58, 0.13], 0.002);
        });
      },
    );
    s.box('dull', [-0.92, 1.02, 0], [0.16, 0.3, 0.42], 0.02);
  }
  // The plate that talks to the Earth, and the thin stick that talks to the orbiter.
  const [ax, az] = power === 'sun' ? [0.62, -0.42] : [-0.55, 0.36];
  s.bar('dull', [ax, DECK, az], [ax, DECK + 0.32, az], 0.022, 12);
  s.at(ax, DECK + 0.36, az, () => {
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
  s.bar(
    'dark',
    [-0.72, DECK, -0.46],
    [-0.72, DECK + (size === 'large' ? 0.4 : 0.62), -0.46],
    0.022,
    14,
  );
  if (tools.includes('radar')) {
    // It looks into the ground from behind, just over the sand.
    for (const z of [-0.36, 0.36]) s.bar('dull', [-0.8, 0.76, z], [-1.3, 0.52, z], 0.022, 12);
    s.box('foil', [-1.34, 0.48, 0], [0.3, 0.09, 1.02], 0.02);
    s.box('dark', [-1.34, 0.425, 0], [0.26, 0.02, 0.94], 0.004);
  }
  if (tools.includes('air')) {
    // Two short arms that feel the wind, and a round hat under which the air is measured.
    s.bar('dull', [0.4, DECK, -0.02], [0.4, DECK + 0.5, -0.02], 0.02, 14);
    s.bar('white', [0.4, DECK + 0.44, -0.02], [0.62, DECK + 0.47, -0.18], 0.013, 10);
    s.bar('white', [0.4, DECK + 0.38, -0.02], [0.32, DECK + 0.41, 0.22], 0.013, 10);
    s.at(0.4, DECK, -0.02, () => {
      for (let i = 0; i < 4; i++)
        s.lathe('white', [
          [0, 0.5 + i * 0.035],
          [0.075, 0.5 + i * 0.035],
          [0.068, 0.52 + i * 0.035],
          [0, 0.52 + i * 0.035],
        ]);
    });
  }
}

/** Dark cells that drink the light: one field on the deck, and wings on both sides and behind. */
function wings(s: Shape): void {
  const field = (x: number, y: number, z: number, long: number, wide: number, tilt: number) => {
    s.put(
      new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationX(tilt)),
      () => {
        s.box('dull', [0, -0.012, 0], [long, 0.016, wide], 0.004);
        s.box('gold', [0, 0, 0], [long - 0.02, 0.008, wide - 0.02], 0.002);
        const [across, down] = [
          Math.max(2, Math.round(long / 0.17)),
          Math.max(2, Math.round(wide / 0.26)),
        ];
        const [w, d] = [(long - 0.05) / across, (wide - 0.05) / down];
        for (let i = 0; i < across; i++)
          for (let j = 0; j < down; j++)
            s.box(
              'glass',
              [(i - (across - 1) / 2) * w, 0.007, (j - (down - 1) / 2) * d],
              [w - 0.012, 0.007, d - 0.012],
              0.002,
            );
      },
    );
  };
  const y = DECK + 0.07;
  field(-0.2, y, 0, 1.3, 1.22, 0);
  for (const z of [-1, 1]) {
    field(-0.22, y + 0.035, z * 0.98, 1.16, 0.7, z * -0.09);
    field(-0.34, y + 0.115, z * 1.55, 0.74, 0.42, z * -0.16);
    s.bar('dark', [-0.7, y - 0.01, z * 0.62], [0.3, y - 0.01, z * 0.62], 0.02, 12);
  }
  field(-1.17, y + 0.01, 0, 0.6, 0.86, 0);
}

const leg = (s: Shape, a: Spot, b: Spot) => s.bar('dull', a, b, 0.042, 14, 0.008);
/** Motor and holder over a wheel. */
function hub(s: Shape, x: number, y: number, top: number, side: number): void {
  leg(s, [x, top, side * 0.78], [x, y, side * 0.78]);
  s.bar('dark', [x, top - 0.02, side * 0.78], [x, top + 0.1, side * 0.78], 0.06, 18);
  s.bar('dark', [x, y, side * 0.74], [x, y, side * 1.0], 0.07, 16);
}
function rockerArm(s: Shape, side: number): void {
  const [px, py] = PIVOT;
  const at = side * 0.78;
  leg(s, [0, 0, at], [WHEELS[0] - px, 0.66 - py, at]);
  leg(s, [0, 0, at], [BOGIE[0] - px, BOGIE[1] - py, at]);
  s.bar('dark', [0, 0, side * 0.54], [0, 0, side * 0.86], 0.075, 20);
  s.bar('accent', [0, 0, side * 0.86], [0, 0, side * 0.875], 0.05, 20);
  hub(s, WHEELS[0] - px, 0.26 - py, 0.64 - py, side);
}
function bogieArm(s: Shape, side: number): void {
  const [px, py] = BOGIE;
  const at = side * 0.78;
  leg(s, [0, 0, at], [WHEELS[1] - px, 0.54 - py, at]);
  leg(s, [0, 0, at], [WHEELS[2] - px, 0.62 - py, at]);
  s.bar('dark', [0, 0, side * 0.7], [0, 0, side * 0.86], 0.06, 18);
  hub(s, WHEELS[1] - px, 0.26 - py, 0.52 - py, side);
  hub(s, WHEELS[2] - px, 0.26 - py, 0.62 - py, side);
}

/** A hard one is a tin drum with a tread. A soft one is a net of springs that gives way on stones. */
function wheel(s: Shape, soft: boolean): void {
  s.put(UPRIGHT, () => {
    const half = soft ? 0.22 : 0.19;
    if (soft) {
      for (const y of [-half, half])
        s.lathe(
          'steel',
          [
            [0.205, y - 0.012],
            [0.245, y - 0.012],
            [0.245, y + 0.012],
            [0.205, y + 0.012],
            [0.205, y - 0.012],
          ],
          { sides: 40, bevel: 0.003 },
        );
      s.lathe(
        'carbon',
        [
          [0.236, -half],
          [0.244, 0],
          [0.236, half],
        ],
        { sides: 40, bevel: 0 },
      );
      // The springs cross each other.
      for (const lean of [-1, 1])
        s.ring(
          20,
          0,
          0,
          () => {
            s.bar('dull', [lean * 0.036, -half, 0.247], [0, 0, 0.255], 0.0085, 6, 0);
            s.bar('dull', [0, 0, 0.255], [lean * -0.036, half, 0.247], 0.0085, 6, 0);
          },
          lean * 0.08,
        );
    } else {
      s.lathe(
        'dull',
        [
          [0.235, -half],
          [0.25, 0.01 - half],
          [0.256, 0],
          [0.25, half - 0.01],
          [0.235, half],
        ],
        { sides: 40, bevel: 0.003 },
      );
      s.ring(24, 0.254, 0, (i) => {
        s.box('dull', [i % 2 ? 0.004 : -0.004, 0, 0.005], [0.012, half * 1.92, 0.02], 0.002);
      });
    }
    s.lathe(
      'dark',
      [
        [0.235, half],
        [0.225, 0.02],
        [0.225, -0.02],
        [0.235, -half],
      ],
      { sides: 30 },
    );
    s.lathe('dark', [
      [0, -0.09],
      [0.075, -0.09],
      [0.075, 0.09],
      [0, 0.09],
    ]);
    s.ring(6, 0.15, 0, () => {
      s.box('bright', [0, 0, 0], [0.018, 0.12, 0.16], 0.004);
    });
  });
}

/** What is left of the shield that took the heat: a cracked bowl, charred on the outside. */
export function buildShield(surface: MeshStandardMaterial, livery: Livery): Group {
  const yard = new Yard(surface, livery, {
    lining: { ...LOOKS.lining, color: LOOKS.lining.color.clone().set(0x8a6f58) },
  });
  const shield = yard.make((s) => {
    const arc = { from: 0, arc: Math.PI * 2, sides: 80 };
    s.lathe(
      'shield',
      [
        [0.001, -0.5],
        [0.35, -0.48],
        [0.6, -0.44],
        [1.05, -0.33],
        [2.16, 0.11],
        [2.25, 0.2],
        [2.23, 0.25],
      ],
      arc,
    );
    s.lathe(
      'lining',
      [
        [2.22, 0.25],
        [2.11, 0.2],
        [1.05, -0.24],
        [0.6, -0.35],
        [0.35, -0.38],
        [0.001, -0.39],
      ],
      arc,
    );
    for (let i = 0; i < 19; i++)
      s.turned(0.6 + i * 0.29, () => {
        s.put(
          new Matrix4()
            .makeTranslation(0, -0.06, 1.62)
            .multiply(new Matrix4().makeRotationX(-0.42)),
          () => {
            s.box('dull', [0, 0.03, 0], [0.03, 0.05, 0.9], 0.006);
          },
        );
      });
  }, 0.02);
  // Its sheet of letters is not used here.
  yard.dispose();
  return shield;
}
