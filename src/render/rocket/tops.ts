import type { DecalShape } from './decals.ts';
import { addJoint } from './hull.ts';
import type { Livery } from './looks.ts';
import type { Corner, Shape } from './Shape.ts';

const TURN = Math.PI * 2;

/** A nose as an outline from its foot to its tip. `sharp` 0 is a round egg, 1 a pointed arch. */
function noseLine(r: number, length: number, sharp: number, tip: number, rows = 22): Corner[] {
  const points: Corner[] = [];
  const rho = (r * r + length * length) / (2 * r);
  for (let i = 0; i <= rows; i++) {
    const t = 1 - (1 - i / rows) ** 1.35;
    const y = t * length;
    const arch = Math.sqrt(Math.max(0, rho * rho - y * y)) - (rho - r);
    const egg = r * (1 - t ** 2) ** 0.62;
    points.push([Math.max(0, arch * sharp + egg * (1 - sharp)), y]);
  }
  // The tip is a small ball instead of a needle.
  const end = points.findIndex(([a], i) => i > 0 && a < tip);
  const [a, y] = points[end] ?? [0, length];
  const kept = points.slice(0, end);
  for (let i = 0; i <= 5; i++) {
    const turn = (i / 5) * (Math.PI / 2);
    kept.push([Math.cos(turn) * a, y + Math.sin(turn) * a * 0.9]);
  }
  return kept;
}

/** Radius of an outline at a height. */
const along = (line: readonly Corner[]) => (y: number) => {
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    if (a && b && y <= b[1] && b[1] > a[1])
      return a[0] + ((b[0] - a[0]) * Math.max(0, y - a[1])) / (b[1] - a[1]);
  }
  return line.at(-1)?.[0] ?? 0;
};

/** Cuts an outline at a height. */
function cut(line: readonly Corner[], from: number, to: number): Corner[] {
  const radius = along(line);
  return [
    [radius(from), from],
    ...line.filter(([, y]) => y > from + 0.004 && y < to - 0.004),
    [radius(to), to],
  ];
}

export function noseLength(r: number, kind: 'cone' | 'round'): number {
  return r * (kind === 'cone' ? 3.6 : 1.9);
}

/** A nose in one piece, for a rocket that carries its load inside a stage. */
export function addNose(
  s: Shape,
  d: DecalShape,
  r: number,
  kind: 'cone' | 'round',
  livery: Livery,
): void {
  const length = noseLength(r, kind);
  const foot = 0.3 * r;
  const line: Corner[] = [
    [r, 0],
    ...noseLine(r, length - foot, kind === 'cone' ? 1 : 0, r * 0.09).map(([a, y]): Corner => [
      a,
      y + foot,
    ]),
  ];
  const [low, high] = [foot + (length - foot) * 0.3, foot + (length - foot) * 0.72];
  const around = Math.max(2, Math.round((r * TURN) / 1.2));
  const marked = livery.stripes !== 'none';
  s.lathe('paint', cut(line, 0, low), { around });
  s.lathe(marked ? 'accent' : 'paint', cut(line, low, high), { around });
  s.lathe('trim', cut(line, high, line.at(-1)?.[1] ?? length), { around, bevel: 0.002 });
  addJoint(s, r, 0.02);
  // A thin probe that feels the air.
  const top = line.at(-1)?.[1] ?? length;
  s.bar('steel', [0, top - 0.02, 0], [0, top + r * 0.12, 0], 0.016, 12);
  s.bar('bright', [0, top + r * 0.11, 0], [0, top + r * 0.42, 0], 0.007, 10, 0.003);
  if (s.close)
    s.ring(
      4,
      r - 0.002,
      foot * 0.62,
      () => s.box('dark', [0, 0, 0], [0.09, 0.03, 0.012], 0.006),
      0.6,
    );
  d.wrap('badge', along(line), -0.12, foot + (length - foot) * 0.13, r * 0.55, r * 0.55);
}

/** Size of the hull around the load, which may be wider than the stage below. */
export function fairingShape(r: number, wide: number, length: number): Corner[] {
  const shoulder = wide > r + 0.01 ? (wide - r) * 1.9 : 0;
  const nose = Math.min(wide * 2.35, length * 0.62);
  return [
    [r, 0],
    ...(shoulder
      ? ([
          [r, 0.1],
          [wide, 0.1 + shoulder],
        ] as Corner[])
      : []),
    ...noseLine(wide, nose, 0.72, wide * 0.1).map(([a, y]): Corner => [a, y + length - nose]),
  ];
}

/** One of the two halves that open like a clam. It looks towards +z. */
export function addFairingHalf(
  s: Shape,
  d: DecalShape,
  line: readonly Corner[],
  livery: Livery,
): void {
  const [from, arc] = [-Math.PI / 2 + 0.003, Math.PI - 0.006];
  const radius = along(line);
  const top = line.at(-1)?.[1] ?? 1;
  const wide = line.reduce((most, [a]) => Math.max(most, a), 0);
  const start = line.find(([a]) => a > wide - 0.001)?.[1] ?? 0;
  const nose = line.filter(([a]) => a > wide - 0.001).at(-1)?.[1] ?? 0;
  const around = Math.max(2, Math.round((wide * TURN) / 1.2));
  const wall = { from, arc, around, bevel: 0.008 };
  const cap = top - (top - nose) * 0.24;
  if (livery.stripes === 'none') s.lathe('paint', cut(line, 0, cap), wall);
  else {
    const band = Math.min(0.34, (nose - start) * 0.16);
    const at = nose - band * 0.4;
    s.lathe('paint', cut(line, 0, at - band * 1.4), wall);
    s.lathe('trim', cut(line, at - band * 1.4, at - band * 1.15), wall);
    s.lathe('paint', cut(line, at - band * 1.15, at - band), wall);
    s.lathe('accent', cut(line, at - band, at), wall);
    s.lathe('paint', cut(line, at, cap), wall);
  }
  s.lathe('trim', cut(line, cap, top), { ...wall, bevel: 0.002 });
  // The inside is lined with soft mats that swallow the noise of the launch.
  const inner = line.map(([a, y]): Corner => [Math.max(0, a - 0.045), Math.min(y, top - 0.05)]);
  s.lathe('lining', inner.toReversed(), { from, arc, sides: 60 });
  // The rim where the halves meet: a rail with latches.
  for (const side of [-1, 1]) {
    for (let i = 1; i < line.length - 5; i++) {
      const [a, b] = [line[i - 1], line[i]];
      if (!a || !b || b[0] < 0.08) continue;
      s.along(
        [side * (a[0] - 0.022), a[1], 0.004],
        [side * (b[0] - 0.022), b[1], 0.004],
        (long) => {
          s.box('dull', [0, long / 2, 0], [0.05, long + 0.006, 0.014], 0.002);
        },
      );
    }
    if (!s.close) continue;
    const latches = Math.round((nose - start) / 0.42);
    for (let i = 0; i < latches; i++) {
      const y = start + ((i + 0.5) * (nose - start)) / latches;
      s.turned((side * Math.PI) / 2 - side * 0.045, () =>
        s.box('steel', [0, y, wide + 0.006], [0.05, 0.085, 0.022], 0.006),
      );
    }
  }
  s.lathe(
    'steel',
    [
      [line[0]?.[0] ?? 1, 0.004],
      [(line[0]?.[0] ?? 1) + 0.016, 0.004],
      [(line[0]?.[0] ?? 1) + 0.016, 0.05],
      [line[0]?.[0] ?? 1, 0.05],
    ],
    { from, arc, bevel: 0.004 },
  );
  if (s.close)
    for (const x of [-0.55, -0.18, 0.18, 0.55])
      s.turned(x, () => {
        s.box('dull', [0, start + 0.16, wide - 0.001], [0.13, 0.085, 0.012], 0.01);
        s.box('scorched', [0, start + 0.16, wide + 0.003], [0.1, 0.055, 0.01], 0.01);
      });
  const room = nose - start;
  const size = Math.min(wide * 0.95, room * 0.5);
  // Not in the middle: the seam faces the player, and the badge shall be seen beside it.
  d.wrap('badge', radius, -0.75, start + room * 0.5, size, size);
}

/** What the load stands on, seen when the hull opens. */
export function addLoadStand(s: Shape, r: number, load: boolean, raised = 0): void {
  s.lathe(
    'steel',
    [
      [r - 0.03, 0],
      [r - 0.03, 0.05],
      [r * 0.42, 0.34],
      [r * 0.42, 0.4],
      [r * 0.36, 0.4],
      [r * 0.36, 0.33],
    ],
    { bevel: 0.008 },
  );
  s.bolts(18, r * 0.39, 0.4, 0.012);
  if (load) s.at(0, raised, 0, () => addStandIn(s, r));
}

/** A stand-in satellite until the player's own one takes its place. */
function addStandIn(s: Shape, r: number): void {
  const w = r * 0.72;
  s.box('foil', [0, 0.42 + w * 0.7, 0], [w, w * 1.35, w], 0.02);
  s.box('white', [0, 0.42 + w * 1.42, 0], [w * 1.04, 0.05, w * 1.04], 0.012);
  s.lathe(
    'white',
    [
      [0, 0.42 + w * 1.5],
      [w * 0.16, 0.42 + w * 1.52],
      [w * 0.36, 0.42 + w * 1.64],
      [w * 0.37, 0.42 + w * 1.66],
      [w * 0.15, 0.42 + w * 1.56],
      [0, 0.42 + w * 1.54],
    ],
    { sides: 40, bevel: 0.002 },
  );
  for (const x of [-1, 1])
    s.box('glass', [(x * w) / 2 + x * 0.035, 0.42 + w * 0.7, 0], [0.04, w * 1.2, w * 0.86], 0.006);
}

/** Height of the capsule with the ring that carries it. */
export const capsuleHeight = (r: number) => r * 2.25;

/**
 * The capsule that comes home: a blunt shield below, a cone of tiles, and the parachutes on top.
 * Nobody is on board.
 */
export function addCapsule(s: Shape, d: DecalShape, r: number): void {
  const wide = r * 0.97;
  // The ring below hides the shield until the capsule leaves.
  s.lathe(
    'trim',
    [
      [r, 0],
      [r, r * 0.3],
      [r - 0.04, r * 0.3],
      [r - 0.04, 0.02],
    ],
    { bevel: 0.01 },
  );
  addJoint(s, r, 0.02);
  const y0 = r * 0.36;
  const shield: Corner[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * wide * 0.96;
    shield.push([a, y0 - wide * 0.24 + (a / wide) ** 2 * wide * 0.2]);
  }
  shield.push([wide, y0], [wide, y0 + 0.05]);
  s.lathe('shield', shield, { bevel: 0.02 });
  s.lathe(
    'steel',
    [
      [wide - 0.006, y0 + 0.05],
      [wide + 0.006, y0 + 0.056],
      [wide + 0.006, y0 + 0.09],
      [wide - 0.012, y0 + 0.1],
    ],
    { bevel: 0.004 },
  );
  s.bolts(Math.round(r * 40), wide + 0.004, y0 + 0.073, 0.009, true);
  const [foot, neck, roof] = [y0 + 0.1, y0 + r * 1.2, r * 0.42];
  const wall = (y: number) => wide - 0.012 + ((roof - wide + 0.012) * (y - foot)) / (neck - foot);
  const step = (neck - foot) / 5;
  // Rows of tiles, dark at the foot where it gets hot, white above.
  for (let i = 0; i < 5; i++) {
    const [a, b] = [foot + i * step, foot + (i + 1) * step];
    s.lathe(
      i < 2 ? 'trim' : 'paint',
      [
        [wall(a) - 0.012, a],
        [wall(a), a + 0.004],
        [wall(b), b - 0.004],
        [wall(b) - 0.012, b],
      ],
      { bevel: 0.004, around: 5, every: 0.2 },
    );
    if (s.close)
      s.ring(
        Math.round(wall(a) * 13),
        0,
        0,
        () => {
          s.along([0, a + 0.012, wall(a) - 0.001], [0, b - 0.012, wall(b) - 0.001], (long) => {
            s.box('scorched', [0, long / 2, 0], [0.007, long, 0.004], 0);
          });
        },
        i * 0.13,
      );
  }
  // The container of the parachutes, with its lid and the lines that pull it open.
  s.lathe(
    'accent',
    [
      [roof - 0.01, neck],
      [roof + 0.012, neck + 0.01],
      [roof + 0.012, neck + 0.05],
      [roof - 0.03, neck + 0.06],
    ],
    { bevel: 0.005 },
  );
  const lid = neck + r * 0.42;
  s.lathe(
    'white',
    [
      [roof - 0.035, neck + 0.055],
      [roof - 0.06, lid],
      [roof - 0.1, lid + 0.03],
      [0, lid + 0.045],
    ],
    { bevel: 0.014 },
  );
  s.bolts(16, roof - 0.11, lid + 0.034, 0.011);
  s.ring(
    4,
    roof - 0.045,
    neck + r * 0.23,
    () => {
      s.box('dull', [0, 0, 0], [r * 0.2, r * 0.3, 0.02], 0.008);
      s.box('red', [0, 0, 0.012], [r * 0.07, r * 0.2, 0.01], 0.004);
    },
    0.4,
  );
  s.pipe(
    'rubber',
    [
      [0, lid + 0.03, 0.02],
      [0.05, lid + 0.09, 0.03],
      [0, lid + 0.13, 0],
      [-0.05, lid + 0.09, -0.02],
      [0, lid + 0.035, -0.02],
    ],
    0.011,
    { sides: 8 },
  );
  // A hatch, a round window for the camera, and four groups of thrusters.
  const at = foot + step * 3.1;
  const lean = Math.atan2(wide - roof, neck - foot);
  const onWall = (angle: number, y: number, make: () => void) => {
    s.turned(angle, () => {
      s.along([0, y, wall(y)], [0, y + Math.cos(lean), wall(y) - Math.sin(lean)], make);
    });
  };
  onWall(0.95, at, () => {
    s.box('dull', [0, 0, 0], [r * 0.46, r * 0.52, 0.02], 0.02);
    s.box('white', [0, 0, 0.012], [r * 0.4, r * 0.46, 0.02], 0.018);
    s.box('steel', [r * 0.13, 0, 0.03], [r * 0.05, r * 0.16, 0.02], 0.006);
    for (const v of [-0.16, 0.16])
      s.box('steel', [-r * 0.2, v * r, 0.02], [r * 0.08, r * 0.07, 0.03], 0.008);
  });
  onWall(2.2, at, () => {
    s.bar('steel', [0, 0, -0.01], [0, 0, 0.024], r * 0.13, 32, 0.008);
    s.bar('glass', [0, 0, 0.01], [0, 0, 0.028], r * 0.095, 28, 0.006);
  });
  for (let i = 0; i < 4; i++)
    onWall(0.35 + (i * Math.PI) / 2, foot + step * 1.05, () => {
      s.box('dull', [0, 0, 0.004], [r * 0.2, r * 0.13, 0.03], 0.01);
      for (const x of [-0.045, 0.045]) {
        s.bar('steel', [x * r, 0, 0.01], [x * r, 0, 0.032], r * 0.034, 16, 0.004);
        s.bar('scorched', [x * r, 0, 0.01], [x * r, 0, 0.0335], r * 0.025, 14, 0);
      }
    });
  d.wrap('badge', wall, -0.2, foot + step * 3.3, r * 0.42, r * 0.42);
}
