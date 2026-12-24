import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  type Object3D,
  SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Junk } from '../../../../game/company/rocket/meet.ts';
import type { SatelliteKit } from '../../../craft/Satellite.ts';
import { AMBER, Build, type Lamp, type MeetKit, NAVY, SLATE, type Spot, WHITE } from './kit.ts';

/** One of the two that meet, as it stands in the scene. Its middle is the origin. */
export interface Craft {
  readonly object: Group;
  /** From the middle to what touches, along x, m. */
  readonly reach: number;
  /** Where the small thrusters sit, for their puffs. */
  readonly jets: readonly Spot[];
  /** Half its largest size, m. */
  readonly size: number;
  /** The nozzle of the main engine, along -x. */
  readonly engine?: number;
  /** Opens and closes what holds on, 0 to 1. */
  grip?(closed: number): void;
  /** Lamps by what they mean. */
  readonly lamps: Readonly<Record<string, Lamp>>;
  /** The hinges of every wing, from inside to outside. */
  readonly wings: readonly (readonly Object3D[])[];
  /** Anything else that moves, 0 to 1. */
  open?(share: number): void;
}

const GREEN = 0x4dffa0;
const RED = 0xff5a3c;
const WARM = 0xffd9a0;
const turnTo = (group: Object3D, x: number, y = 0, z = 0): void => {
  group.rotation.set(x, y, z);
};

/** Corners of a body with so many sides, seen from the front. */
function prism(sides: number, r: number, long: number): BufferGeometry {
  const shape = new CylinderGeometry(r, r, long, sides).toNonIndexed();
  shape.computeVertexNormals();
  return shape.rotateZ(-Math.PI / 2).rotateX(Math.PI / sides);
}

/**
 * The port that all our craft share: a ring with a soft lip, three guiding petals, eight hooks and
 * a lamp on each side. It looks to +x, with its lip at 0.
 */
function addPort(b: Build, r: number): void {
  b.turned(
    'craft paint',
    [
      [-0.34, r * 1.28],
      [-0.22, r * 1.28],
      [-0.1, r * 1.08],
      [-0.03, r * 1.08],
      [-0.03, r * 0.86],
    ],
    0xd8dade,
  );
  b.ring('steel', r * 0.97, 0.032, -0.012);
  b.turned('carbon', [
    [-0.03, r * 0.86],
    [-0.3, r * 0.8],
    [-0.3, 0],
  ]);
  b.around(
    8,
    () => {
      b.box('steel', [0.09, 0.05, 0.07], [-0.09, r * 1.13, 0]);
      b.box('craft paint', [0.05, 0.03, 0.045], [-0.045, r * 1.12, 0], AMBER);
    },
    0.39,
  );
  b.around(16, () => {
    b.bar('steel', [-0.235, r * 1.2, 0], [-0.205, r * 1.2, 0], 0.014, 0.014, 0xffffff, 6);
  });
}

/** The two lamps beside a port, one on each side. They look to +x and can be seen from the side. */
function addSignals(kit: MeetKit, group: Group, x: number, y: number, z: number) {
  const left = kit.lamp(GREEN);
  const right = kit.lamp(GREEN);
  const red = kit.lamp(RED);
  const holder = new Build();
  for (const [lamp, side] of [
    [left, -1],
    [right, 1],
  ] as const) {
    lamp.put(group, new SphereGeometry(0.045, 16, 12), [x, y, z * side], 0.6);
    red.put(group, new SphereGeometry(0.026, 12, 8), [x, y - 0.1, z * side], 0.3);
    // Both sit in one small housing on a foot.
    const [up, out] = [y - 0.05, z * side];
    holder.box('carbon', [0.05, 0.2, 0.11], [x - 0.04, up, out]);
    holder.box('craft paint', [0.03, 0.22, 0.13], [x - 0.075, up, out], WHITE);
    holder.bar('steel', [x - 0.08, up, out], [x - 0.1, up * 0.68, out * 0.68], 0.018);
  }
  group.add(holder.done(kit));
  return { left, right, red };
}

/** Panels on hinges, folded like a letter. One wing goes to +z and one to -z. */
function addWings(
  kit: MeetKit,
  group: Group,
  {
    panels,
    wide,
    high,
    root,
    frame = 0xe4e4e0,
  }: {
    panels: number;
    wide: number;
    high: number;
    root: number;
    frame?: number;
  },
): Object3D[][] {
  return [0, Math.PI].map((side) => {
    const base = new Group();
    base.rotation.y = side;
    group.add(base);
    let holder: Object3D = base;
    return Array.from({ length: panels }, (_, k) => {
      const hinge = new Group();
      hinge.position.z = k ? wide + 0.05 : root;
      const b = new Build();
      const middle = wide / 2 + 0.03;
      b.box('craft paint', [high, 0.022, wide], [0, 0, middle], frame);
      b.box('solar cells', [high - 0.05, 0.034, wide - 0.05], [0, 0, middle]);
      for (const x of [-0.32, 0.32]) {
        b.bar('steel', [x * high - 0.05, 0, 0], [x * high + 0.05, 0, 0], 0.024);
        b.box('craft paint', [0.03, 0.05, wide - 0.1], [x * high, -0.03, middle], 0xc9ccd1);
      }
      if (k === 0) {
        b.bar('steel', [0, 0, -0.18], [0, 0, 0.05], 0.045);
        b.bar('steel', [-0.28 * high, 0, 0.02], [0.28 * high, 0, 0.02], 0.022);
      }
      hinge.add(b.done(kit));
      holder.add(hinge);
      holder = hinge;
      return hinge;
    });
  });
}

/**
 * The part that all craft with an own engine share: tanks, small thrusters, engine, cooling plates
 * and a camera. Its front plate is at x = 0.
 */
function addService(b: Build, accent: number): Spot[] {
  b.add('calm gold foil', prism(8, 0.62, 0.86).translate(-0.45, 0, 0));
  b.turned(
    'craft paint',
    [
      [-0.02, 0],
      [-0.02, 0.66],
      [0.03, 0.66],
      [0.03, 0],
    ],
    WHITE,
  );
  b.turned(
    'craft paint',
    [
      [-0.93, 0],
      [-0.93, 0.64],
      [-0.88, 0.64],
      [-0.88, 0],
    ],
    accent,
  );
  b.around(8, (i) => {
    // Black edges hold the foil, and a cooling plate sits on every second side.
    b.box('carbon', [0.86, 0.035, 0.035], [-0.45, 0.618, 0]);
    if (i % 2 === 0)
      b.put(new Matrix4().makeRotationX(Math.PI / 8), () => {
        b.box('craft paint', [0.6, 0.02, 0.36], [-0.46, 0.578, 0], WHITE);
        for (let k = -2; k <= 2; k++)
          b.box('craft paint', [0.006, 0.006, 0.32], [-0.46 + k * 0.11, 0.59, 0], 0xaab2bd);
      });
  });
  // Four round tanks behind it, and pipes between them.
  b.around(
    4,
    () => {
      b.ball('silver foil', 0.215, [-1.08, 0.33, 0]);
      b.bar('steel', [-1.08, 0.33, 0], [-1.3, 0.12, 0], 0.014);
      b.bar('steel', [-0.93, 0.5, 0], [-1.2, 0.44, 0], 0.016);
    },
    Math.PI / 4,
  );
  b.bar('steel', [-0.93, 0, 0], [-1.34, 0, 0], 0.1, 0.08);
  b.smooth('bell', [
    [-1.78, 0.25],
    [-1.68, 0.232],
    [-1.55, 0.19],
    [-1.43, 0.12],
    [-1.37, 0.062],
    [-1.33, 0.06],
    [-1.28, 0.1],
  ]);
  b.smooth('bell inside', [
    [-1.78, 0.243],
    [-1.55, 0.182],
    [-1.4, 0.075],
    [-1.36, 0.04],
  ]);
  b.ring('steel', 0.25, 0.012, -1.78);
  const jets: Spot[] = [];
  for (const [y, z] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const) {
    const [a, c] = [y * 0.5, z * 0.5];
    b.bar('steel', [-0.75, a * 0.85, c * 0.85], [-0.75, a * 1.12, c * 1.12], 0.03);
    b.put(
      new Matrix4()
        .makeTranslation(-0.75, a * 1.1, c * 1.1)
        .multiply(new Matrix4().makeRotationX(y > 0 ? z * 0.785 : z * 2.356)),
      () => b.jets([0, 0, 0], 1.05),
    );
    jets.push([-0.75, a * 1.3, c * 1.3]);
  }
  // A dish that looks up, and a rod for the way home.
  b.bar('steel', [-0.7, 0.58, 0.1], [-0.7, 0.86, 0.1], 0.018);
  b.put(
    new Matrix4().makeTranslation(-0.7, 0.9, 0.1).multiply(new Matrix4().makeRotationZ(1.1)),
    () => {
      b.smooth(
        'craft paint',
        [
          [0.12, 0.24],
          [0.05, 0.17],
          [0.012, 0.08],
          [0, 0.001],
        ],
        WHITE,
        32,
      );
      b.smooth(
        'craft paint',
        [
          [-0.006, 0.001],
          [0.006, 0.085],
          [0.045, 0.178],
          [0.12, 0.246],
        ],
        0xc9ccd1,
        32,
      );
      b.bar('steel', [0, 0, 0], [0.17, 0, 0], 0.008);
      b.ball('craft paint', 0.022, [0.18, 0, 0], AMBER);
    },
  );
  b.bar('steel', [-0.3, 0.6, -0.1], [-0.42, 1.05, -0.16], 0.008, 0.005);
  return jets;
}

/** The box with the two eyes of a craft: a camera and a ranging laser, with a lamp. */
function addEyes(kit: MeetKit, group: Group, b: Build, x: number, y: number): Lamp {
  b.box('craft paint', [0.2, 0.16, 0.36], [x, y, 0], WHITE);
  b.box('craft paint', [0.21, 0.03, 0.37], [x, y + 0.05, 0], AMBER);
  for (const z of [-0.1, 0.1]) {
    b.bar('carbon', [x + 0.08, y - 0.02, z], [x + 0.16, y - 0.02, z], 0.05, 0.056);
    b.ball('glass', 0.043, [x + 0.145, y - 0.02, z], 0xffffff, 0.4);
  }
  const lamp = kit.lamp(0xfff4dc);
  lamp.put(group, new SphereGeometry(0.035, 14, 10), [x + 0.11, y - 0.03, 0], 0.7);
  return lamp;
}

const agencySign = (kit: MeetKit, group: Group, x: number, y: number, z: number, size = 0.42) => {
  for (const side of [1, -1]) {
    const sign = kit.sign('agency', size, size * 0.625);
    sign.position.set(x, y, z * side);
    if (side < 0) sign.rotation.y = Math.PI;
    group.add(sign);
  }
};

/** The tug: a strong engine behind, and three padded fingers in front. */
export function buildTug(kit: MeetKit): Craft {
  const object = new Group();
  const b = new Build();
  const jets = addService(b, 0xe2662f);
  b.turned(
    'craft paint',
    [
      [0.03, 0.34],
      [0.24, 0.24],
      [0.42, 0.24],
      [0.42, 0],
    ],
    WHITE,
  );
  b.ring('craft paint', 0.245, 0.02, 0.36, 0xe2662f);
  b.around(6, () => b.bar('steel', [0.03, 0.42, 0], [0.33, 0.25, 0], 0.014), 0.3);
  // A soft cushion that the thing leans on.
  b.turned('carbon', [
    [0.42, 0.2],
    [0.48, 0.17],
    [0.48, 0],
  ]);
  const lamp = addEyes(kit, object, b, 0.1, 0.5);
  object.add(b.done(kit));
  agencySign(kit, object, -0.45, 0.02, 0.602, 0.4);
  const fingers = [0, 1, 2].map((i) => {
    const holder = new Group();
    turnTo(holder, (i / 3) * Math.PI * 2 + 0.5);
    const finger = new Group();
    finger.position.set(0.38, 0.22, 0);
    const f = new Build();
    f.bar('craft paint', [0, 0, 0], [0.2, 0.2, 0], 0.034, 0.03, 0xe2662f);
    f.bar('craft paint', [0.2, 0.2, 0], [0.5, 0.13, 0], 0.03, 0.024, WHITE);
    f.ball('steel', 0.045, [0.2, 0.2, 0]);
    f.ball('steel', 0.05, [0, 0, 0]);
    f.box('carbon', [0.12, 0.04, 0.09], [0.5, 0.105, 0]);
    finger.add(f.done(kit));
    holder.add(finger);
    object.add(holder);
    return finger;
  });
  const wings = addWings(kit, object, { panels: 1, wide: 1.15, high: 0.8, root: 0.66 });
  for (const [hinge] of wings) hinge?.parent?.position.set(-0.45, 0, 0);
  const signals = addSignals(kit, object, 0.12, 0.3, 0.6);
  return {
    object,
    jets,
    reach: 0.5,
    size: 1.9,
    engine: -1.78,
    lamps: { lamp, ...signals },
    wings,
    grip: (closed) => {
      for (const finger of fingers) finger.rotation.z = 0.42 - closed * 0.72;
    },
  };
}

/** The catcher: the same tail, and in front a big tube with a net, or a long arm. */
export function buildCatcher(kit: MeetKit, tool: 'net' | 'arm'): Craft {
  const object = new Group();
  const b = new Build();
  const accent = 0x2f7fd0;
  const jets = addService(b, accent);
  if (tool === 'net') {
    b.turned(
      'craft paint',
      [
        [0.03, 0.3],
        [0.5, 0.3],
        [0.5, 0.265],
      ],
      WHITE,
    );
    b.turned('carbon', [
      [0.5, 0.265],
      [0.12, 0.25],
      [0.12, 0],
    ]);
    b.ring('craft paint', 0.3, 0.022, 0.46, accent);
    b.ring('steel', 0.3, 0.018, 0.1);
    // Four barrels throw the weights that pull the net open.
    b.around(
      4,
      () => {
        b.bar('steel', [0.03, 0.42, 0], [0.4, 0.5, 0], 0.05);
        b.bar('carbon', [0.395, 0.499, 0], [0.402, 0.5005, 0], 0.036);
        b.box('craft paint', [0.08, 0.05, 0.12], [0.12, 0.4, 0], AMBER);
      },
      Math.PI / 4,
    );
  }
  const lamp = addEyes(kit, object, b, 0.1, tool === 'net' ? 0.68 : 0.5);
  object.add(b.done(kit));
  agencySign(kit, object, -0.45, 0.02, 0.602, 0.4);
  const wings = addWings(kit, object, { panels: 1, wide: 1.15, high: 0.8, root: 0.66 });
  for (const [hinge] of wings) hinge?.parent?.position.set(-0.45, 0, 0);
  const signals = addSignals(kit, object, 0.12, 0.3, 0.6);
  const craft = { object, jets, size: 1.9, engine: -1.78, lamps: { lamp, ...signals }, wings };
  if (tool === 'net') return { ...craft, reach: 0.5 };

  // The arm: shoulder, elbow and a claw with three fingers.
  const shoulder = new Group();
  shoulder.position.set(0.12, -0.12, 0);
  const upper = new Build();
  upper.turned(
    'craft paint',
    [
      [-0.1, 0.17],
      [0.02, 0.17],
      [0.02, 0],
    ],
    accent,
  );
  upper.ball('steel', 0.12, [0, 0, 0]);
  upper.bar('craft paint', [0, 0, 0], [0, ARM, 0], 0.062, 0.055, WHITE, 18);
  for (const y of [0.24, 0.62])
    upper.bar('craft paint', [0, y, 0], [0, y + 0.05, 0], 0.066, 0.066, accent, 18);
  shoulder.add(upper.done(kit));
  const elbow = new Group();
  elbow.position.y = ARM;
  const lower = new Build();
  lower.bar('steel', [0, 0, -0.1], [0, 0, 0.1], 0.09, 0.09, 0xffffff, 18);
  lower.bar('craft paint', [0, 0, 0], [0, ARM, 0], 0.05, 0.044, WHITE, 18);
  for (const y of [0.2, 0.56])
    lower.bar('craft paint', [0, y, 0], [0, y + 0.04, 0], 0.054, 0.054, accent, 18);
  lower.bar('carbon', [0.05, 0.08, 0.02], [0.05, ARM - 0.1, 0.02], 0.012);
  elbow.add(lower.done(kit));
  const wrist = new Group();
  wrist.position.y = ARM;
  const hand = new Build();
  hand.ball('steel', 0.075, [0, 0, 0]);
  hand.bar('craft paint', [0, 0.02, 0], [0, 0.14, 0], 0.07, 0.09, AMBER, 18);
  wrist.add(hand.done(kit));
  const claws = [0, 1, 2].map((i) => {
    const holder = new Group();
    holder.rotation.y = (i / 3) * Math.PI * 2;
    const claw = new Group();
    claw.position.set(0.07, 0.13, 0);
    const c = new Build();
    c.bar('steel', [0, 0, 0], [0.1, 0.12, 0], 0.022, 0.02);
    c.bar('steel', [0.1, 0.12, 0], [0.04, 0.27, 0], 0.02, 0.012);
    c.box('carbon', [0.02, 0.07, 0.05], [0.035, 0.25, 0]);
    claw.add(c.done(kit));
    holder.add(claw);
    wrist.add(holder);
    return claw;
  });
  elbow.add(wrist);
  shoulder.add(elbow);
  object.add(shoulder);
  return {
    ...craft,
    reach: 0.12 + 1.45,
    grip: (closed) => {
      for (const claw of claws) claw.rotation.z = -0.55 + closed * 0.75;
    },
    open: (share) => {
      // Two equal bones reach a point straight ahead: folded up at 0, stretched out at 1.
      const far = 0.5 + 0.95 * share;
      const bend = Math.acos(Math.min(1, far / (2 * ARM)));
      shoulder.rotation.z = -Math.PI / 2 + bend;
      elbow.rotation.z = -2 * bend;
      wrist.rotation.z = bend;
    },
  };
}
/** Length of each of the two bones of the arm, m. */
const ARM = 0.82;

/** An old satellite that somebody has lost. It is held at its small engine. */
export function buildLost(kit: MeetKit, satellites: SatelliteKit): Craft {
  const inside = new Group();
  const { object: body, door } = satellites.body('small-satellite', false);
  inside.add(body);
  door.rotation.y = 0;
  const wings: Object3D[][] = [];
  for (const key of [
    'fixed-panels',
    'rod-antenna',
    'wide-camera',
    'small-thruster',
    'large-battery',
  ]) {
    const part = satellites.part(key);
    inside.add(part.object);
    for (const chain of part.wings) wings.push([...chain]);
  }
  // One wing hangs a little: that is why it lost its way.
  const [, broken] = wings;
  if (broken?.[0]) {
    broken[0].rotation.x = 0.42;
    broken[0].rotation.y = 0.16;
  }
  // Its engine turns to the one who comes.
  inside.rotation.z = -Math.PI / 2;
  inside.position.x = -0.6;
  const object = new Group();
  object.add(inside);
  const blink = kit.lamp(RED);
  blink.put(object, new SphereGeometry(0.03, 12, 8), [0.6, 0.35, 0.35], 0.5);
  return { object, jets: [], reach: 0.6 + 0.42, size: 1.8, lamps: { blink }, wings: [] };
}

/** What somebody else has left up there. It turns end over end. */
export function buildJunk(kit: MeetKit, junk: Junk): Craft {
  const object = new Group();
  const b = new Build();
  const craft = (reach: number, size: number): Craft => {
    object.add(b.done(kit));
    return { object, reach, size, jets: [], lamps: {}, wings: [] };
  };
  switch (junk) {
    case 'stage': {
      const r = 0.88;
      b.turned(
        'craft paint',
        [
          [-1.9, r],
          [1.75, r],
        ],
        0xb9b3a4,
        72,
      );
      for (const [x, long, color] of [
        [-1.72, 0.32, 0x6d2a22],
        [1.42, 0.3, 0x6d2a22],
        [0.02, 0.05, 0x8d877a],
      ] as const)
        b.turned(
          'craft paint',
          [
            [x - long / 2, r + 0.004],
            [x + long / 2, r + 0.004],
          ],
          color,
          72,
        );
      for (const x of [-1.9, -0.9, 0.85, 1.75]) b.ring('steel', r, 0.022, x, 0xb5aea2, 72);
      // Seams, burnt paint, and foil that hangs in rags.
      b.around(12, () =>
        b.box('craft paint', [3.6, 0.006, 0.012], [-0.05, r + 0.003, 0], 0x8d877a),
      );
      b.smooth('old skin', [
        [1.75, r],
        [1.95, r * 0.86],
        [2.08, r * 0.55],
        [2.12, 0.001],
      ]);
      b.smooth('old skin', [
        [-2.2, 0.001],
        [-2.14, 0.4],
        [-2.02, 0.72],
        [-1.9, r],
      ]);
      b.around(6, (i) => {
        b.bar('steel', [-1.95, 0.8, 0], [-2.42, 0.18, 0], 0.03);
        b.ball('silver foil', 0.13, [-2.16, 0.58, 0.2 * (i % 2)]);
      });
      b.smooth(
        'bell',
        [
          [-3.15, 0.56],
          [-3, 0.53],
          [-2.8, 0.44],
          [-2.62, 0.3],
          [-2.5, 0.14],
          [-2.42, 0.11],
          [-2.3, 0.2],
        ],
        0xc7b6a4,
      );
      b.smooth('bell inside', [
        [-3.15, 0.55],
        [-2.8, 0.43],
        [-2.55, 0.2],
        [-2.46, 0.06],
      ]);
      b.ring('steel', 0.56, 0.024, -3.15);
      b.rail([0.4, 0.78, 0.4], [1.2, 0.78, 0.4], [0, 0.08, 0.05], 0x8c8268);
      b.bar('carbon', [-1.6, 0, 0.92], [1.5, 0, 0.92], 0.05, 0.05, 0x777166);
      b.put(
        new Matrix4().makeTranslation(1.2, 0.86, -0.3).multiply(new Matrix4().makeRotationZ(0.6)),
        () => b.box('gold foil', [0.5, 0.01, 0.4], [0.2, 0, 0], 0xb99a62),
      );
      for (const turn of [0.55, Math.PI + 0.55]) {
        const name = kit.band('stage', 2.4, 0.352, r + 0.008);
        const slogan = kit.band('slogan', 1.9, 0.186, r + 0.008);
        name.rotation.x = -turn;
        slogan.rotation.x = -turn + 0.42;
        name.position.x = slogan.position.x = -0.1;
        object.add(name, slogan);
      }
      return craft(3.15, 3.1);
    }
    case 'weather': {
      // A drum with cells all around, as they were built in the sixties.
      const r = 0.56;
      b.add('solar cells', prism(18, r, 0.56));
      for (const x of [-0.29, 0.29]) b.ring('steel', r - 0.005, 0.02, x);
      b.turned(
        'craft paint',
        [
          [-0.33, 0],
          [-0.33, r * 0.94],
          [-0.28, r * 0.97],
        ],
        0xc9c4b6,
      );
      b.turned(
        'craft paint',
        [
          [0.28, r * 0.97],
          [0.33, r * 0.94],
          [0.33, 0],
        ],
        0xc9c4b6,
      );
      for (const [y, z] of [
        [0.2, 0.2],
        [-0.22, -0.14],
      ] as const) {
        b.bar('carbon', [-0.33, y, z], [-0.47, y, z], 0.09, 0.1);
        b.ball('glass', 0.085, [-0.45, y, z], 0xffffff, 0.45);
      }
      for (const [y, z] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const)
        b.bar(
          'steel',
          [0.3, y * 0.3, z * 0.3],
          [1.05 - (y + z) * 0.08, y * 0.62, z * 0.62],
          0.012,
          0.007,
        );
      // One of them is bent.
      b.bar('steel', [1.21, -0.62, -0.62], [1.15, -0.95, -0.75], 0.007);
      b.bar('craft paint', [0.33, 0, 0], [0.62, 0, 0], 0.03, 0.02, AMBER);
      const sign = kit.sign('weather', 0.54, 0.36);
      sign.rotation.y = Math.PI / 2;
      sign.position.set(0.335, -0.01, 0);
      const band = kit.band('weather', 0.54, 0.36, r + 0.006);
      band.rotation.z = Math.PI / 2;
      band.rotation.x = 0.3;
      object.add(sign, band);
      return craft(0.47, 1);
    }
    case 'paint': {
      const r = 0.24;
      // It lies on its side, with the lid to the front.
      b.put(new Matrix4().makeRotationZ(Math.PI / 2), () => {
        b.turned(
          'steel',
          [
            [-0.27, 0],
            [-0.27, r],
            [0.25, r],
          ],
          0xd4d7da,
        );
        b.ring('steel', r, 0.016, -0.265);
        b.ring('steel', r, 0.02, 0.255);
        b.turned(
          'craft paint',
          [
            [0.25, r * 0.93],
            [0.235, r * 0.9],
            [0.235, 0],
          ],
          0xf6f5f0,
        );
        b.ring('steel', r * 0.84, 0.012, 0.24);
        // White has run down the side, whatever the label says.
        for (const [turn, long, wide] of [
          [0.9, 0.3, 0.03],
          [1.2, 0.17, 0.022],
          [1.42, 0.36, 0.026],
          [2.7, 0.22, 0.03],
          [4.4, 0.27, 0.024],
        ] as const)
          b.put(new Matrix4().makeRotationX(turn), () => {
            b.capsule(
              'craft paint',
              wide,
              long,
              [0.24 - long / 2, r + 0.004, 0],
              Math.PI / 2,
              0xf6f5f0,
            );
            b.ball('craft paint', wide * 1.35, [0.24 - long, r + 0.008, 0], 0xf6f5f0);
          });
        // The handle.
        let last: Spot = [0.17, 0, r + 0.012];
        for (let i = 1; i <= 16; i++) {
          const a = (i / 16) * Math.PI;
          const next: Spot = [
            0.17 + Math.sin(a) * 0.32,
            Math.sin(a) * 0.12,
            Math.cos(a) * (r + 0.012),
          ];
          b.bar('steel', last, next, 0.008, 0.008, 0xffffff, 8);
          last = next;
        }
      });
      // The label is read with the lid up.
      for (const side of [0, Math.PI]) {
        const flat = kit.sign('label', 0.36, 0.19);
        flat.position.set(0, -0.02, 0);
        const wrap = wrapAround(flat.geometry, r + 0.005);
        flat.geometry = wrap;
        flat.rotation.y = side;
        object.add(flat);
      }
      return craft(0.24, 0.42);
    }
    case 'glove': {
      const glove = new Build();
      glove.turned(
        'craft paint',
        [
          [-0.42, 0.15],
          [-0.36, 0.165],
          [-0.36, 0.15],
        ],
        0xb9bec6,
      );
      glove.ring('steel', 0.15, 0.022, -0.4);
      glove.ring('craft paint', 0.152, 0.02, -0.34, 0xd0392b);
      glove.smooth(
        'craft paint',
        [
          [-0.36, 0.13],
          [-0.28, 0.15],
          [-0.2, 0.128],
          [-0.12, 0.14],
          [-0.04, 0.13],
        ],
        WHITE,
      );
      glove.turned('carbon', [
        [-0.36, 0.14],
        [-0.3, 0.13],
        [-0.3, 0],
      ]);
      glove.add(
        'craft paint',
        new SphereGeometry(0.17, 28, 20).scale(1.1, 1, 0.62).translate(0.07, 0, 0),
        WHITE,
      );
      // Four fingers and a thumb, half closed, as if it still held on to something.
      for (const [i, y] of [-0.12, -0.042, 0.04, 0.118].entries()) {
        const long = [0.1, 0.14, 0.15, 0.125][i] ?? 0.12;
        glove.put(
          new Matrix4().makeTranslation(0.2, y, 0).multiply(new Matrix4().makeRotationZ(y * 1.1)),
          () => {
            glove.capsule('craft paint', 0.04, long, [long / 2, 0, 0], Math.PI / 2, WHITE);
            glove.put(
              new Matrix4()
                .makeTranslation(long + 0.02, 0, 0)
                .multiply(new Matrix4().makeRotationY(-0.5)),
              () => {
                glove.capsule(
                  'craft paint',
                  0.036,
                  long * 0.7,
                  [long * 0.4, 0, 0],
                  Math.PI / 2,
                  WHITE,
                );
                glove.capsule(
                  'craft paint',
                  0.038,
                  0.03,
                  [long * 0.78, 0, 0],
                  Math.PI / 2,
                  0x9fb0c4,
                );
              },
            );
          },
        );
      }
      glove.put(
        new Matrix4().makeTranslation(0.02, 0.14, 0.02).multiply(new Matrix4().makeRotationZ(0.85)),
        () => {
          glove.capsule('craft paint', 0.046, 0.16, [0.09, 0, 0], Math.PI / 2, WHITE);
          glove.capsule('craft paint', 0.045, 0.03, [0.19, 0, 0], Math.PI / 2, 0x9fb0c4);
        },
      );
      const hand = glove.done(kit);
      hand.position.x = -0.02;
      object.add(hand);
      return { object, reach: 0.42, size: 0.5, jets: [], lamps: {}, wings: [] };
    }
  }
}

/** Bends a flat sign that looks along +z around the upright axis. */
function wrapAround(flat: BufferGeometry, r: number): BufferGeometry {
  const [wide, high] = [0.36, 0.19];
  const uv = flat.getAttribute('uv');
  const [u0, u1] = [uv.getX(0), uv.getX(1)];
  const [v0, v1] = [uv.getY(2), uv.getY(0)];
  const round = new CylinderGeometry(r, r, high, 16, 1, true, -wide / r / 2, wide / r);
  const to = round.getAttribute('uv');
  for (let i = 0; i < to.count; i++)
    to.setXY(i, u0 + (u1 - u0) * to.getX(i), v0 + (v1 - v0) * to.getY(i));
  return round;
}

/** The first piece of the telescope: power, thrusters and the port for the next one. */
export function buildEyeBody(kit: MeetKit): Craft {
  const object = new Group();
  const b = new Build();
  b.add('calm silver foil', prism(12, 0.86, 1.1).translate(0.15, 0, 0));
  for (const x of [-0.42, 0.72]) {
    b.turned(
      'craft paint',
      [
        [x - 0.04, 0.7],
        [x - 0.04, 0.9],
        [x + 0.04, 0.9],
        [x + 0.04, 0.7],
      ],
      WHITE,
    );
    b.around(12, () =>
      b.bar('steel', [x - 0.05, 0.82, 0], [x + 0.05, 0.82, 0], 0.016, 0.016, 0xffffff, 6),
    );
  }
  b.turned(
    'craft paint',
    [
      [0.7, 0.72],
      [0.9, 0.5],
      [0.9, 0],
    ],
    SLATE,
  );
  b.around(12, (i) => {
    b.box('carbon', [1.06, 0.03, 0.03], [0.15, 0.862, 0]);
    if (i % 3 === 0)
      b.put(new Matrix4().makeRotationX(Math.PI / 12), () => {
        b.box('craft paint', [0.62, 0.05, 0.34], [0.15, 0.845, 0], WHITE);
        b.box('steel', [0.05, 0.02, 0.1], [0.36, 0.875, 0]);
        b.box('craft paint', [0.1, 0.012, 0.3], [0, 0.873, 0], NAVY);
      });
  });
  b.put(
    new Matrix4().makeTranslation(-0.5, 0, 0).multiply(new Matrix4().makeRotationY(Math.PI)),
    () => addPort(b, 0.46),
  );
  const jets: Spot[] = [];
  for (const side of [1, -1])
    b.put(new Matrix4().makeRotationX(side > 0 ? 0 : Math.PI), () => {
      b.jets([0.55, 0.88, 0], 1);
      jets.push([0.55, side * 1.05, 0]);
    });
  b.bar('steel', [0.9, 0.2, 0], [1.25, 0.34, 0], 0.014);
  b.put(
    new Matrix4().makeTranslation(1.28, 0.36, 0).multiply(new Matrix4().makeRotationZ(0.5)),
    () => {
      b.smooth(
        'craft paint',
        [
          [-0.02, 0.001],
          [0.03, 0.2],
          [0.11, 0.32],
        ] as const,
        0xc9ccd1,
        36,
      );
      b.smooth(
        'craft paint',
        [
          [0.12, 0.315],
          [0.04, 0.2],
          [0, 0.001],
        ] as const,
        WHITE,
        36,
      );
      b.bar('steel', [0, 0, 0], [0.2, 0, 0], 0.009);
      b.ball('craft paint', 0.03, [0.21, 0, 0], AMBER);
    },
  );
  object.add(b.done(kit));
  const wings = addWings(kit, object, { panels: 3, wide: 1.05, high: 1.25, root: 1.02 });
  for (const [hinge] of wings) hinge?.parent?.position.set(0.15, 0, 0);
  const signals = addSignals(kit, object, -0.46, 0.62, 0.66);
  return { object, jets, reach: 0.5, size: 2, lamps: signals, wings };
}

/** The tube of the telescope: rings, silver foil, and a port on one end or on both. */
function addTube(b: Build, from: number, to: number, r: number): void {
  const middle = (from + to) / 2;
  b.turned(
    'silver foil',
    [
      [from, r],
      [to, r],
    ],
    0xffffff,
    64,
  );
  for (let i = 0; i <= 4; i++) {
    const x = from + ((to - from) * i) / 4;
    b.turned(
      'craft paint',
      [
        [x - 0.025, r],
        [x - 0.025, r + 0.03],
        [x + 0.025, r + 0.03],
        [x + 0.025, r],
      ],
      i % 4 ? 0xc4c8ce : WHITE,
      64,
    );
  }
  b.around(
    8,
    (i) => {
      b.box('craft paint', [to - from, 0.022, 0.05], [middle, r + 0.008, 0], 0xc4c8ce);
      if (i % 2) b.rail([middle - 0.3, r, 0.12], [middle + 0.3, r, 0.12], [0, 0.09, 0]);
    },
    0.2,
  );
}

/** The second piece: the barrel in which the light comes together. It docks with its front. */
export function buildEyeBarrel(kit: MeetKit): Craft {
  const object = new Group();
  const b = new Build();
  addTube(b, -0.85, 0.72, 0.78);
  b.turned(
    'craft paint',
    [
      [0.72, 0.8],
      [0.86, 0.62],
    ],
    SLATE,
  );
  b.turned(
    'craft paint',
    [
      [-0.99, 0.62],
      [-0.85, 0.8],
    ],
    SLATE,
  );
  b.at(1.14, 0, 0, () => addPort(b, 0.46));
  b.put(
    new Matrix4().makeTranslation(-1.27, 0, 0).multiply(new Matrix4().makeRotationY(Math.PI)),
    () => addPort(b, 0.46),
  );
  const jets: Spot[] = [];
  b.around(
    4,
    (i) => {
      b.jets([-0.66, 0.8, 0], 0.95);
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      jets.push([-0.66, Math.cos(a) * 0.98, Math.sin(a) * 0.98]);
    },
    Math.PI / 4,
  );
  // Cells on the skin are enough until it has found the first piece.
  for (const turn of [0.6, -0.6, Math.PI + 0.6, Math.PI - 0.6])
    b.put(new Matrix4().makeRotationX(turn), () =>
      b.box('solar cells', [1.0, 0.02, 0.5], [-0.05, 0.81, 0]),
    );
  const lamp = addEyes(kit, object, b, 0.68, 0.98);
  object.add(b.done(kit));
  const sign = kit.band('number', 0.4, 0.32, 0.815);
  sign.position.x = 0.36;
  const eye = kit.band('eye', 0.62, 0.33, 0.815);
  eye.position.x = -0.3;
  object.add(sign, eye);
  const signals = addSignals(kit, object, 1.02, 0.62, 0.66);
  return { object, jets, reach: 1.14, size: 1.3, lamps: { lamp, ...signals }, wings: [] };
}

/** The third piece: the front of the tube, with the mirror inside and the cover over its eye. */
export function buildEyeFront(kit: MeetKit): Craft {
  const object = new Group();
  const b = new Build();
  addTube(b, -1.0, 0.72, 0.78);
  b.turned(
    'craft paint',
    [
      [0.72, 0.8],
      [0.86, 0.62],
    ],
    SLATE,
  );
  b.at(1.14, 0, 0, () => addPort(b, 0.46));
  // Black inside, with rings that swallow stray light, and the mirror at the bottom.
  b.turned('carbon', [
    [-1.02, 0.74],
    [-1.02, 0.8],
    [-1.0, 0.8],
  ]);
  b.turned('carbon', [
    [0.5, 0.74],
    [-1.02, 0.74],
  ]);
  for (const x of [-0.8, -0.5, -0.2, 0.1])
    b.turned('carbon', [
      [x, 0.68],
      [x, 0.74],
    ]);
  b.turned(
    'steel',
    [
      [0.34, 0.7],
      [0.4, 0.4],
      [0.42, 0.02],
    ],
    0xffe9c0,
  );
  b.add('glass', new CircleGeometry(0.7, 48).rotateY(-Math.PI / 2).translate(0.3, 0, 0), 0x6a90c8);
  b.around(3, () => b.box('carbon', [0.05, 0.62, 0.014], [-0.7, 0.42, 0]));
  b.bar('carbon', [-0.62, 0, 0], [-0.8, 0, 0], 0.12);
  b.ring('steel', 0.76, 0.024, -1.02);
  const jets: Spot[] = [];
  b.around(
    4,
    (i) => {
      b.jets([-0.8, 0.8, 0], 0.95);
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      jets.push([-0.8, Math.cos(a) * 0.98, Math.sin(a) * 0.98]);
    },
    Math.PI / 4,
  );
  const lamp = addEyes(kit, object, b, 0.68, 0.98);
  b.box('steel', [0.1, 0.14, 0.3], [-0.98, 0.83, 0]);
  object.add(b.done(kit));
  const eye = kit.band('eye', 0.75, 0.4, 0.815);
  eye.position.x = -0.1;
  object.add(eye);
  // The cover, on its hinge at the top.
  const cover = new Group();
  cover.position.set(-1.06, 0.84, 0);
  const c = new Build();
  c.at(0, -0.84, 0, () => {
    c.turned(
      'craft paint',
      [
        [-0.05, 0],
        [-0.05, 0.76],
        [-0.02, 0.82],
        [0.015, 0.82],
        [0.015, 0],
      ],
      WHITE,
      64,
    );
    c.turned(
      'silver foil',
      [
        [-0.056, 0],
        [-0.056, 0.62],
        [-0.05, 0.62],
      ],
      0xffffff,
      64,
    );
    c.ring('craft paint', 0.7, 0.014, -0.052, AMBER);
    c.around(6, () => c.box('craft paint', [0.02, 0.6, 0.03], [-0.06, 0.34, 0], 0xc4c8ce));
  });
  c.bar('steel', [0, 0, -0.16], [0, 0, 0.16], 0.04);
  cover.add(c.done(kit));
  object.add(cover);
  const signals = addSignals(kit, object, 1.02, 0.62, 0.66);
  return {
    object,
    jets,
    reach: 1.14,
    size: 1.4,
    lamps: { lamp, ...signals },
    wings: [],
    // Closed at 0. Open, it stands up like the lid of a pot.
    open: (share) => {
      cover.rotation.z = -share * 1.95;
    },
  };
}

/** The robot station: one large room, a knot at its end, two ports, and wings like a dragonfly. */
export function buildStation(kit: MeetKit): Craft {
  const object = new Group();
  const b = new Build();
  const r = 1.05;
  b.turned(
    'craft paint',
    [
      [-1.9, 0.72],
      [-1.55, r],
      [1.35, r],
      [1.7, 0.72],
    ],
    WHITE,
    80,
  );
  // Shields against dust: plates with narrow gaps.
  b.around(10, (i) => {
    for (const [x, long] of [
      [-1.05, 0.86],
      [-0.1, 0.92],
      [0.85, 0.86],
    ] as const)
      b.put(new Matrix4().makeRotationX(Math.PI / 10), () => {
        const shade = [0xf4f3ee, 0xe6e5df, 0xefeee8][(i + Math.round(x * 3) + 9) % 3] ?? WHITE;
        b.add(
          'craft paint',
          curved(r + 0.012, r + 0.035, long, (Math.PI * 2) / 10 - 0.03).translate(x, 0, 0),
          shade,
        );
      });
  });
  for (const x of [-1.53, -0.58, 0.37, 1.33]) b.ring('steel', r + 0.02, 0.022, x, 0xffffff, 80);
  b.turned(
    'craft paint',
    [
      [-1.52, r + 0.045],
      [-1.4, r + 0.045],
    ],
    AMBER,
    80,
  );
  // The knot, with a port on top for the next thing that comes one day.
  b.ball('craft paint', 0.78, [2.2, 0, 0], 0xe7e6e0);
  b.ring('steel', 0.7, 0.03, 1.72);
  b.ring('craft paint', 0.785, 0.02, 2.2, 0xb8bdc5);
  b.put(
    new Matrix4().makeTranslation(2.2, 1.06, 0).multiply(new Matrix4().makeRotationZ(Math.PI / 2)),
    () => addPort(b, 0.46),
  );
  b.put(
    new Matrix4().makeTranslation(-2.24, 0, 0).multiply(new Matrix4().makeRotationY(Math.PI)),
    () => addPort(b, 0.46),
  );
  b.turned(
    'craft paint',
    [
      [-1.98, 0.6],
      [-1.9, 0.74],
    ],
    SLATE,
  );
  // The frame that carries the wings.
  for (const side of [-1, 1]) {
    for (const [x, y] of [
      [0.2, 0.16],
      [-0.2, 0.16],
      [0.2, -0.16],
      [-0.2, -0.16],
    ] as const)
      b.bar('steel', [x + 0.1, y, side * 1], [x * 0.7 + 0.1, y * 0.7, side * 1.72], 0.02);
    b.bar('steel', [0.3, 0.16, side * 1.05], [-0.04, -0.12, side * 1.66], 0.012);
    b.bar('steel', [-0.1, 0.16, side * 1.05], [0.24, -0.12, side * 1.66], 0.012);
    b.bar('craft paint', [0.1, 0, side * 1.66], [0.1, 0, side * 1.86], 0.15, 0.15, 0xc4c8ce, 24);
  }
  // Large cooling plates, one above and one below.
  for (const side of [-1, 1]) {
    b.bar('steel', [0.7, side * 1.05, 0], [0.7, side * 1.32, 0], 0.04);
    b.box('craft paint', [1.5, 0.03, 0.72], [0.55, side * 1.34, 0], 0xf7f7f4);
    for (let i = -6; i <= 6; i++)
      b.box('craft paint', [0.012, 0.012, 0.7], [0.55 + i * 0.115, side * 1.36, 0], 0xb3bac4);
  }
  for (const z of [-0.5, 0.5]) {
    b.rail([-1.2, 0.93, z], [-0.75, 0.93, z], [0, 0.11, z * 0.12]);
    b.rail([-0.3, 0.93, z], [0.1, 0.93, z], [0, 0.11, z * 0.12]);
  }
  const jets: Spot[] = [];
  for (const [y, z] of [
    [0.76, 0.76],
    [0.76, -0.76],
    [-0.76, 0.76],
    [-0.76, -0.76],
  ] as const) {
    b.put(
      new Matrix4()
        .makeTranslation(1.55, y * 0.92, z * 0.92)
        .multiply(new Matrix4().makeRotationX(y > 0 ? z : Math.PI - z)),
      () => b.jets([0, 0, 0], 1.15),
    );
    jets.push([1.55, y * 1.15, z * 1.15]);
  }
  // A dish on a mast, and whips for the radio.
  b.bar('steel', [-1, -1, 0.3], [-1.15, -1.62, 0.45], 0.024);
  b.put(
    new Matrix4().makeTranslation(-1.16, -1.66, 0.46).multiply(new Matrix4().makeRotationZ(-2.1)),
    () => {
      b.smooth(
        'craft paint',
        [
          [-0.02, 0.001],
          [0.04, 0.24],
          [0.14, 0.4],
        ] as const,
        0xc9ccd1,
        40,
      );
      b.smooth(
        'craft paint',
        [
          [0.15, 0.395],
          [0.05, 0.24],
          [0, 0.001],
        ] as const,
        WHITE,
        40,
      );
      b.bar('steel', [0, 0, 0], [0.26, 0, 0], 0.01);
      b.ball('craft paint', 0.035, [0.27, 0, 0], AMBER);
    },
  );
  b.bar('steel', [2.7, 0.5, 0], [3.2, 0.95, 0], 0.009, 0.005);
  b.bar('steel', [2.7, -0.5, 0.1], [3.15, -0.9, 0.2], 0.009, 0.005);
  // Round windows in dark frames. Behind them somebody will look out one day.
  const panes = kit.lamp(WARM);
  for (const side of [-1, 1])
    for (const x of [-1.05, -0.45, 0.15, 0.75]) {
      const [y, z] = [Math.sin(0.3) * r, side * Math.cos(0.3) * r];
      b.put(
        new Matrix4()
          .makeTranslation(x, y, z)
          .multiply(new Matrix4().makeRotationX(side > 0 ? 0.3 - 0.6 : -0.3 + 0.6)),
        () => {
          b.add(
            'carbon',
            new CylinderGeometry(0.2, 0.22, 0.1, 32)
              .rotateX(Math.PI / 2)
              .translate(0, 0, side * 0.01),
          );
          b.add(
            'steel',
            new CylinderGeometry(0.235, 0.235, 0.05, 32)
              .rotateX(Math.PI / 2)
              .translate(0, 0, side * 0.0),
          );
        },
      );
      const pane = new CircleGeometry(0.155, 28);
      if (side < 0) pane.rotateY(Math.PI);
      pane.rotateX(side > 0 ? -0.3 : 0.3);
      panes.put(object, pane, [x, y * 1.06, z * 1.06], 1.1);
    }
  // Floodlights on the front, over the port.
  const flood = kit.lamp(0xfff0d2);
  for (const z of [-0.62, 0.62]) {
    b.box('craft paint', [0.14, 0.1, 0.16], [-1.72, 0.9, z], SLATE);
    b.bar('steel', [-1.6, 0.8, z], [-1.7, 0.88, z], 0.02);
    flood.put(object, new SphereGeometry(0.055, 16, 12), [-1.8, 0.9, z], 1.6);
  }
  const beacon = kit.lamp(0xff6a4a);
  beacon.put(object, new SphereGeometry(0.05, 14, 10), [2.98, 0.02, 0], 1);
  b.bar('steel', [2.9, 0, 0], [2.96, 0, 0], 0.05);
  object.add(b.done(kit));
  for (const side of [1, -1]) {
    const sign = kit.band('agency', 0.72, 0.45, r + 0.04);
    sign.rotation.x = side > 0 ? 0.42 : Math.PI + 0.42;
    sign.position.x = -0.1;
    if (side < 0) sign.scale.x = -1;
    if (side > 0) object.add(sign);
  }
  // What the camera of a visitor aims at.
  const cross = kit.sign('cross', 0.3, 0.3);
  cross.rotation.y = -Math.PI / 2;
  cross.position.set(-2.0, 0, 0);
  object.add(cross);
  const wings = addWings(kit, object, { panels: 5, wide: 1.12, high: 1.7, root: 1.9 });
  for (const [hinge] of wings) hinge?.parent?.position.set(0.1, 0, 0);
  const signals = addSignals(kit, object, -2.18, 0.66, 0.72);
  return {
    object,
    jets,
    reach: 2.24,
    size: 3.2,
    lamps: { panes, flood, beacon, ...signals },
    wings,
  };
}

/** A curved plate around the long axis, with its middle at the top. */
function curved(inner: number, outer: number, long: number, arc: number): BufferGeometry {
  const steps = 7;
  const b: BufferGeometry[] = [];
  for (let i = 0; i < steps; i++) {
    const a = -arc / 2 + ((i + 0.5) / steps) * arc;
    const wide = 2 * outer * Math.tan(arc / steps / 2);
    b.push(
      new BoxGeometry(long, outer - inner, wide + 0.002)
        .translate(0, (inner + outer) / 2, 0)
        .rotateX(a),
    );
  }
  return mergeGeometries(b);
}

/** The visitor of the finale: a white can of supplies with two round wings. */
export function buildSupply(kit: MeetKit): Craft {
  const object = new Group();
  const b = new Build();
  const jets = addService(b, AMBER);
  b.turned(
    'craft paint',
    [
      [0.03, 0.66],
      [0.12, 0.78],
      [1.2, 0.78],
      [1.42, 0.58],
    ],
    WHITE,
    72,
  );
  b.turned(
    'craft paint',
    [
      [0.24, 0.786],
      [0.38, 0.786],
    ],
    AMBER,
    72,
  );
  for (const x of [0.12, 0.66, 1.2]) b.ring('steel', 0.782, 0.014, x, 0xffffff, 72);
  b.around(10, () => b.box('craft paint', [1.04, 0.008, 0.012], [0.66, 0.782, 0], 0xb8bdc5));
  b.at(1.76, 0, 0, () => addPort(b, 0.46));
  for (const z of [-0.42, 0.42]) b.rail([0.5, 0.64, z], [1.05, 0.64, z], [0, 0.12, z * 0.2]);
  const lamp = addEyes(kit, object, b, 1.18, 0.92);
  object.add(b.done(kit));
  const sign = kit.band('agency', 0.5, 0.3125, 0.79);
  sign.position.x = 0.8;
  object.add(sign);
  // Round wings that open like a fan.
  for (const side of [-1, 1]) {
    const f = new Build();
    f.bar('steel', [0, 0, 0], [0, 0, side * 0.55], 0.03);
    const middle = side * 1.42;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
      f.put(
        new Matrix4().makeTranslation(0, 0, middle).multiply(new Matrix4().makeRotationY(a)),
        () => {
          f.add('solar cells', wedge(0.86, Math.PI / 10 - 0.02, 0.014));
          f.box('craft paint', [0.9, 0.03, 0.018], [0.45, 0, 0], 0xd8dade);
        },
      );
    }
    f.bar('steel', [0, -0.04, middle], [0, 0.04, middle], 0.09, 0.09, 0xffffff, 24);
    const wing = f.done(kit);
    wing.position.set(-0.45, 0, side * 0.6);
    object.add(wing);
  }
  const signals = addSignals(kit, object, 1.62, 0.66, 0.72);
  return {
    object,
    jets,
    reach: 1.76,
    size: 2.6,
    engine: -1.78,
    lamps: { lamp, ...signals },
    wings: [],
  };
}

/** A flat piece of a round cake, from the middle outwards along +x. */
function wedge(r: number, half: number, thick: number): BufferGeometry {
  const shape = new CylinderGeometry(r, r, thick, 1, 1, false, Math.PI / 2 - half, half * 2);
  shape.computeVertexNormals();
  return shape;
}

/** The last stage of our own rocket, from which the station comes. */
export function buildCarrier(kit: MeetKit, wide: number): Craft {
  const object = new Group();
  const b = new Build();
  const r = wide;
  b.turned(
    'craft paint',
    [
      [-2.6, r],
      [-0.4, r],
      [-0.12, 0.66],
    ],
    WHITE,
    80,
  );
  for (const x of [-2.6, -1.5, -0.4]) b.ring('steel', r, 0.02, x, 0xffffff, 80);
  b.turned(
    'craft paint',
    [
      [-2.4, r + 0.004],
      [-2.1, r + 0.004],
    ],
    AMBER,
    80,
  );
  b.turned(
    'craft paint',
    [
      [-0.72, r + 0.004],
      [-0.5, r + 0.004],
    ],
    NAVY,
    80,
  );
  b.turned('carbon', [
    [-0.12, 0.66],
    [0, 0.66],
    [0, 0.56],
    [-0.1, 0.56],
    [-0.1, 0],
  ]);
  b.around(12, () => b.bar('steel', [-0.02, 0.61, 0], [0.03, 0.61, 0], 0.03, 0.03, 0xffffff, 10));
  b.smooth('steel', [
    [-3.0, 0.001],
    [-2.95, r * 0.5],
    [-2.8, r * 0.85],
    [-2.6, r],
  ]);
  b.smooth('bell', [
    [-4.3, 0.62],
    [-4.1, 0.57],
    [-3.8, 0.45],
    [-3.5, 0.28],
    [-3.3, 0.12],
    [-3.2, 0.1],
    [-3.05, 0.22],
  ]);
  b.smooth('bell inside', [
    [-4.3, 0.61],
    [-3.8, 0.44],
    [-3.4, 0.18],
    [-3.26, 0.06],
  ]);
  b.around(3, () => b.bar('steel', [-2.95, r * 0.6, 0], [-3.4, 0.26, 0], 0.03));
  const jets: Spot[] = [];
  b.around(4, (i) => {
    b.jets([-2.3, r, 0], 1.1);
    jets.push([-2.3, Math.cos((i * Math.PI) / 2) * r, Math.sin((i * Math.PI) / 2) * r]);
  });
  object.add(b.done(kit));
  const sign = kit.band('agency', 0.9, 0.56, r + 0.008);
  sign.position.x = -1.45;
  object.add(sign);
  return { object, jets, reach: 0, size: 2.4, engine: -4.3, lamps: {}, wings: [] };
}
