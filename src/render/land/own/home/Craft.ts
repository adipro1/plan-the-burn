import { Group, Mesh, type MeshStandardMaterial } from 'three';
import { DecalShape, drawDecals } from '../../../rocket/decals.ts';
import { type Livery, looksOf } from '../../../rocket/looks.ts';
import { shadeOf } from '../../../rocket/shade.ts';
import { type Corner, Shape } from '../../../rocket/Shape.ts';
import { decalSurface } from '../../../rocket/surface.ts';

/** Half the width of the capsule at its shield, and the height of its wall and of its lid, m. */
export const WIDE = 0.58;
const NECK = 0.8;
export const LID = 1.0;
const ROOF = 0.25;
const FOOT = 0.085;
/** Where the window is, seen from the hatch, rad. */
const WINDOW = 1.05;

/** The outline of the wall. */
const wall = (y: number) => WIDE - 0.01 + ((ROOF - WIDE + 0.01) * (y - FOOT)) / (NECK - FOOT);

/**
 * The return capsule from close by. Its middle is the middle of the rim of the shield, its shield
 * looks down and its hatch at +z. After the fall it is burnt from the shield upwards.
 */
function addCapsule(s: Shape, d: DecalShape, burnt: boolean): void {
  const smut = (from: number, to: number) => (y: number) =>
    [0, burnt ? from + (to - from) * Math.min(1, Math.max(0, y / LID)) : 0] as const;
  const shield: Corner[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * WIDE * 0.95;
    shield.push([a, -0.15 + (a / WIDE) ** 2 * 0.115]);
  }
  shield.push([WIDE * 0.985, -0.03], [WIDE, 0.005], [WIDE, 0.05]);
  s.lathe(burnt ? 'scorched' : 'shield', shield, { bevel: 0.02, every: 0.05 });
  // The shield is laid out of blocks of cork, with fine seams between them.
  if (!burnt)
    for (const [ring, count] of [
      [0.2, 6],
      [0.4, 12],
    ] as const) {
      const at = (r: number) => -0.153 + (r / WIDE) ** 2 * 0.115;
      s.ring(count, 0, 0, () => {
        s.along([0, at(ring), ring], [0, at(ring + 0.16), ring + 0.16], (long) => {
          s.box('scorched', [0, long / 2, 0], [0.005, long, 0.004], 0);
        });
      });
    }
  s.lathe(
    'steel',
    [
      [WIDE - 0.004, 0.05],
      [WIDE + 0.007, 0.055],
      [WIDE + 0.007, 0.078],
      [WIDE - 0.01, 0.085],
    ],
    { bevel: 0.004, coat: smut(0.8, 0.8) },
  );
  s.bolts(28, WIDE + 0.005, 0.066, 0.008, true, burnt ? 'dark' : 'bright');
  // Rows of tiles: dark where it gets hot, light above, with one stripe in the colour of the agency.
  const rows = 6;
  const step = (NECK - FOOT) / rows;
  for (let i = 0; i < rows; i++) {
    const [a, b] = [FOOT + i * step, FOOT + (i + 1) * step];
    s.lathe(
      i < 2 ? 'trim' : i === rows - 1 ? 'accent' : 'paint',
      [
        [wall(a) - 0.01, a],
        [wall(a), a + 0.003],
        [wall(b), b - 0.003],
        [wall(b) - 0.01, b],
      ],
      { bevel: 0.003, around: 4, every: 0.06, coat: smut(1.02, 0.42) },
    );
    s.ring(
      Math.round(wall(a) * 22),
      0,
      0,
      () => {
        s.along([0, a + 0.01, wall(a) - 0.0005], [0, b - 0.01, wall(b) - 0.0005], (long) => {
          s.box('scorched', [0, long / 2, 0], [0.004, long, 0.003], 0);
        });
      },
      i * 0.13,
    );
  }
  const lean = Math.atan2(WIDE - ROOF, NECK - FOOT);
  const onWall = (angle: number, y: number, make: () => void) => {
    s.turned(angle, () => {
      s.along([0, y, wall(y)], [0, y + Math.cos(lean), wall(y) - Math.sin(lean)], make);
    });
  };
  // The hatch with its hinges, its handle and a small round window.
  const at = FOOT + step * 3.05;
  onWall(0, at, () => {
    s.box('dull', [0, 0, 0], [0.31, 0.37, 0.016], 0.03);
    s.box(burnt ? 'trim' : 'white', [0, 0, 0.012], [0.275, 0.335, 0.018], 0.028);
    s.box('steel', [0.085, -0.02, 0.026], [0.02, 0.12, 0.018], 0.005);
    s.box('red', [0.085, 0.048, 0.03], [0.024, 0.024, 0.014], 0.005);
    for (const v of [-0.11, 0.11]) {
      s.box('steel', [-0.15, v, 0.016], [0.05, 0.045, 0.028], 0.006);
      s.bar('bright', [-0.165, v - 0.03, 0.026], [-0.165, v + 0.03, 0.026], 0.009, 12);
    }
    s.bar('steel', [-0.02, 0.07, 0.012], [-0.02, 0.07, 0.03], 0.052, 28, 0.006);
    s.bar('glass', [-0.02, 0.07, 0.014], [-0.02, 0.07, 0.033], 0.038, 24, 0.005);
  });
  onWall(WINDOW, at + 0.02, () => {
    s.bar('dull', [0, 0, -0.01], [0, 0, 0.016], 0.112, 36, 0.006);
    s.bar('steel', [0, 0, -0.01], [0, 0, 0.024], 0.098, 36, 0.008);
    s.bar('glass', [0, 0, 0.01], [0, 0, 0.0275], 0.074, 32, 0.006);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const [x, y] = [Math.sin(a) * 0.087, Math.cos(a) * 0.087];
      s.bar('bright', [x, y, 0.02], [x, y, 0.028], 0.006, 8, 0.002);
    }
  });
  // Four pairs of small nozzles that turn it, and two handles for the divers.
  for (let i = 0; i < 4; i++)
    onWall(0.5 + (i * Math.PI) / 2, FOOT + step * 1.1, () => {
      s.box('dull', [0, 0, 0.004], [0.13, 0.085, 0.024], 0.008);
      for (const x of [-0.03, 0.03]) {
        s.bar('steel', [x, 0, 0.01], [x, 0, 0.027], 0.021, 16, 0.003);
        s.bar('scorched', [x, 0, 0.01], [x, 0, 0.0285], 0.015, 14, 0);
      }
    });
  for (const turn of [-0.6, 2.4])
    onWall(turn, FOOT + step * 4.4, () => {
      s.pipe(
        'steel',
        [
          [-0.06, 0, 0],
          [-0.055, 0, 0.034],
          [0.055, 0, 0.034],
          [0.06, 0, 0],
        ],
        0.007,
        { sides: 8 },
      );
    });
  // The can of the parachutes, with the straps that hold its lid.
  s.lathe(
    'dull',
    [
      [ROOF - 0.01, NECK],
      [ROOF + 0.012, NECK + 0.006],
      [ROOF + 0.012, NECK + 0.028],
      [ROOF - 0.02, NECK + 0.034],
    ],
    { bevel: 0.004, coat: smut(0.9, 0.5) },
  );
  s.lathe(
    'white',
    [
      [ROOF - 0.022, NECK + 0.03],
      [ROOF - 0.036, LID - 0.03],
      [ROOF - 0.06, LID - 0.012],
      [0, LID],
    ],
    { bevel: 0.01, every: 0.05, coat: smut(0.9, 0.36) },
  );
  s.ring(3, 0, 0, () => {
    s.box('dark', [0, NECK + 0.1, ROOF - 0.026], [0.04, 0.12, 0.012], 0.004);
    s.box('steel', [0, NECK + 0.045, ROOF - 0.014], [0.055, 0.03, 0.016], 0.004);
  });
  s.bolts(12, ROOF - 0.075, LID - 0.012, 0.009);
  d.wrap('badge', wall, -0.78, at + 0.02, 0.24, 0.24);
}

/** The part with the engine and the tanks. It hides the shield until the end. */
function addService(s: Shape): void {
  s.lathe(
    'foil',
    down([
      [WIDE * 0.93, -0.06],
      [WIDE * 0.93, -0.42],
      [WIDE * 0.7, -0.48],
      [0, -0.48],
    ]),
    { bevel: 0.012, every: 0.06 },
  );
  s.lathe(
    'steel',
    [
      [WIDE * 0.955, -0.09],
      [WIDE * 0.985, -0.085],
      [WIDE * 0.985, -0.05],
      [WIDE * 0.93, -0.045],
    ],
    { bevel: 0.004 },
  );
  for (const y of [-0.17, -0.38])
    s.lathe(
      'dull',
      [
        [WIDE * 0.925, y],
        [WIDE * 0.955, y + 0.005],
        [WIDE * 0.955, y + 0.025],
        [WIDE * 0.925, y + 0.03],
      ],
      { bevel: 0.003 },
    );
  s.ring(
    4,
    0,
    0,
    () => {
      s.box('dark', [0, -0.27, WIDE * 0.94], [0.16, 0.13, 0.03], 0.008);
    },
    0.4,
  );
  // Round tanks below, around the engine.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    s.at(Math.sin(a) * 0.32, 0, Math.cos(a) * 0.32, () => {
      s.lathe(i % 2 ? 'silver' : 'white', ball(0.12, -0.52), { sides: 30, soft: true });
    });
  }
  s.bar('dull', [0, -0.46, 0], [0, -0.56, 0], 0.07, 24, 0.008);
  s.lathe(
    'smooth',
    down([
      [0.036, -0.55],
      [0.05, -0.6],
      [0.085, -0.68],
      [0.115, -0.77],
      [0.108, -0.77],
      [0.078, -0.68],
      [0.03, -0.58],
    ]),
    { bevel: 0.003, sides: 40 },
  );
}

/** Its two small wings. */
function addWings(s: Shape): void {
  for (const side of [-1, 1]) {
    s.bar('steel', [side * 0.5, -0.27, 0], [side * 0.72, -0.27, 0], 0.014, 12);
    s.box('dull', [side * 1.13, -0.27, 0], [0.84, 0.36, 0.014], 0.004);
    for (let i = 0; i < 4; i++)
      for (const y of [-0.355, -0.185])
        s.box('glass', [side * (0.82 + i * 0.206), y, 0], [0.194, 0.16, 0.022], 0.003);
  }
}

const ball = (r: number, y: number): Corner[] =>
  Array.from({ length: 13 }, (_, i): Corner => {
    const a = (i / 12) * Math.PI - Math.PI / 2;
    return [Math.max(0, Math.cos(a) * r), y + Math.sin(a) * r];
  });

/** The capsule before and after the fire, and the part that it leaves behind. */
export interface HomeCraftModel {
  readonly fresh: Group;
  readonly burnt: Group;
  readonly service: Group;
  /** The wings of that part. As narrow as `FOLDED` they are hidden in it. */
  readonly wings: Group;
  /** Everything of it, for one place in the scene. */
  readonly body: Group;
  dispose(): void;
}
export const FOLDED = 0.34;

export function buildCraft(surface: MeshStandardMaterial, livery: Livery): HomeCraftModel {
  const looks = looksOf(livery);
  const { picture } = drawDecals(livery);
  const letters = decalSurface(picture);
  const shapes: { dispose(): void }[] = [picture, letters];
  const make = (add: (s: Shape, d: DecalShape) => void): Group => {
    const [shape, decals] = [new Shape(looks), new DecalShape()];
    add(shape, decals);
    const group = new Group();
    const hull = new Mesh(
      shape.finish((p, n, i) => shadeOf(p, n, i, 0.009, 0.3)),
      surface,
    );
    hull.castShadow = hull.receiveShadow = true;
    group.add(hull);
    shapes.push(hull.geometry);
    if (!decals.empty) {
      const badge = new Mesh(decals.finish(), letters);
      badge.receiveShadow = true;
      shapes.push(badge.geometry);
      group.add(badge);
    }
    return group;
  };
  const fresh = make((s, d) => {
    addCapsule(s, d, false);
  });
  const burnt = make((s, d) => {
    addCapsule(s, d, true);
  });
  const service = make(addService);
  const wings = make(addWings);
  service.add(wings);
  const body = new Group();
  body.add(fresh, burnt, service);
  return {
    fresh,
    burnt,
    service,
    wings,
    body,
    dispose: () => {
      for (const one of shapes) one.dispose();
    },
  };
}

/** An outline that is written from the top, for faces that look inwards or down. */
const down = (outline: readonly Corner[]): Corner[] => outline.toReversed();
