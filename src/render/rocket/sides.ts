import { Matrix4 } from 'three';
import type { DecalSheet, DecalShape } from './decals.ts';
import { addSolidNozzle } from './engines.ts';
import { addJoint } from './hull.ts';
import type { Livery } from './looks.ts';
import type { Corner, Shape } from './Shape.ts';

/**
 * A solid booster. Its axis is upright at the origin, its foot at height 0, and the rocket stands
 * on the side of -z.
 */
export function addBooster(
  s: Shape,
  d: DecalShape,
  {
    r,
    length,
    gap,
    livery,
    sheet,
    soot,
  }: { r: number; length: number; gap: number; livery: Livery; sheet: DecalSheet; soot: number },
): void {
  addSolidNozzle(s, r);
  const coat = (y: number) => [0, soot * Math.max(0, 1 - y / (length * 0.4))] as const;
  const nose = r * 3.3;
  const body = length - nose;
  const wall = (look: 'paint' | 'accent' | 'trim', from: number, to: number) => {
    s.lathe(
      look,
      [
        [r, from],
        [r, to],
      ],
      { every: 0.4, coat },
    );
  };
  s.lathe(
    'trim',
    [
      [r - 0.03, 0],
      [r + 0.014, 0],
      [r + 0.014, r * 0.9],
      [r, r * 0.95],
    ],
    { bevel: 0.008, coat },
  );
  const band = Math.min(0.3, body * 0.06);
  if (livery.stripes === 'none') wall('paint', r * 0.94, body);
  else {
    wall('paint', r * 0.94, body - band * 2.2);
    wall('accent', body - band * 2.2, body - band * 0.9);
    wall('paint', body - band * 0.9, body);
  }
  // The case comes in pieces that are pinned together, as it would not fit on a truck.
  const pieces = Math.max(2, Math.round((body - r) / 2.6));
  for (let i = 1; i < pieces; i++) {
    const y = r + ((body - r) * i) / pieces;
    s.lathe(
      'dull',
      [
        [r - 0.004, y - 0.055],
        [r + 0.013, y - 0.05],
        [r + 0.013, y - 0.006],
        [r + 0.007, y],
        [r + 0.013, y + 0.006],
        [r + 0.013, y + 0.05],
        [r - 0.004, y + 0.055],
      ],
      { bevel: 0.004, coat },
    );
    s.bolts(Math.round(r * 44), r + 0.012, y - 0.026, 0.009, true, 'steel');
  }
  addJoint(s, r, body);
  // The nose leans in, so that the air closes smoothly behind both of them.
  const rows: Corner[] = [];
  const rho = (r * r + nose * nose) / (2 * r);
  for (let i = 0; i <= 16; i++) {
    const y = (i / 16) * nose * 0.965;
    rows.push([Math.sqrt(rho * rho - y * y) - (rho - r), body + y]);
  }
  const [tip, high] = rows.at(-1) ?? [0, length];
  for (let i = 1; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    rows.push([Math.cos(a) * tip, high + Math.sin(a) * tip * 0.8]);
  }
  const lean = (y: number) => -r * 0.62 * Math.max(0, (y - body) / nose) ** 1.6;
  const split = 9;
  s.lathe('paint', rows.slice(0, split + 1), { lean, bevel: 0.002 });
  s.lathe(livery.stripes === 'none' ? 'trim' : 'accent', rows.slice(split), { lean, bevel: 0.002 });
  // Four small motors push the empty booster away.
  s.ring(
    4,
    r - 0.03,
    body + nose * 0.16,
    () => {
      s.put(new Matrix4().makeRotationX(0.9), () => {
        s.lathe(
          'dull',
          [
            [r * 0.07, 0],
            [r * 0.1, 0.05],
            [r * 0.12, 0.1],
          ],
          { sides: 14 },
        );
        s.lathe(
          'scorched',
          [
            [r * 0.11, 0.1],
            [r * 0.05, 0.03],
            [0, 0.03],
          ],
          { sides: 12 },
        );
      });
    },
    Math.PI / 4,
  );
  // Cables on the outside, struts on the inside.
  s.box('paint', [0, (r + body) / 2, r + 0.012], [0.11, body - r * 1.3, 0.055], 0.016);
  for (const y of [r * 0.62, body + 0.06])
    s.box('trim', [0, y, r + 0.008], [0.1, 0.16, 0.045], 0.014);
  const top = body - 0.5;
  s.bar('steel', [0, top, -r + 0.02], [0, top, -r - gap - 0.01], 0.05, 18, 0.008);
  s.box('dull', [0, top, -r - 0.012], [0.24, 0.3, 0.05], 0.014);
  s.box('dull', [0, top, -r - gap + 0.012], [0.24, 0.3, 0.05], 0.014);
  const low = r * 1.5;
  s.lathe(
    'dull',
    [
      [r - 0.004, low - 0.07],
      [r + 0.028, low - 0.06],
      [r + 0.028, low + 0.06],
      [r - 0.004, low + 0.07],
    ],
    { bevel: 0.007, coat },
  );
  for (const x of [-1, 1]) {
    s.bar(
      'steel',
      [x * r * 0.8, low, -r * 0.66],
      [x * r * 0.34, low, -r - gap - 0.02],
      0.034,
      16,
      0.006,
    );
    s.bar(
      'steel',
      [x * r * 0.8, low + 0.02, -r * 0.66],
      [x * r * 0.2, low + 0.5, -r - gap - 0.02],
      0.022,
      14,
      0.006,
    );
    s.box('dull', [x * r * 0.8, low, -r * 0.7], [0.1, 0.13, 0.1], 0.016);
  }
  if (sheet.nameShape && body > 2) {
    // It fills one piece of the case and never runs over a joint.
    const piece = (body - r) / pieces;
    const at = Math.floor(pieces / 2);
    const from = r + at * piece + 0.13;
    const to =
      at === pieces - 1
        ? body - (livery.stripes === 'none' ? 0.1 : band * 2.2 + 0.08)
        : from + piece - 0.26;
    const wide = Math.min(r * 0.8, (to - from) / sheet.nameShape);
    const middle = (from + to) / 2;
    const part = (sheet.nameShape * 176) / 1024;
    for (const angle of [0.95, -0.95])
      d.wrap('name', () => r, angle, middle, wide, wide * sheet.nameShape, { up: true, part });
  }
  if (s.close) d.wrap('hazard', () => r + 0.0145, 0.6, r * 0.45, 0.34, 0.034);
}

/** A fin that is bolted on: it points along +z, its foot at height 0 and its root at z = 0. */
export function addFin(s: Shape, r: number, scale: number, livery: Livery): void {
  const [root, span, back] = [1.15 * scale, 0.78 * scale, 0.5 * scale];
  const thick = 0.062 * scale + 0.012;
  const tip = root - back;
  // Along the span: the wide part, then a coloured end.
  const at = (z: number) => ({
    low: -0.13 * scale * (z / span),
    high: root + (tip - 0.13 * scale - root) * (z / span),
  });
  const cutAt = span * 0.74;
  const [a, b, c] = [at(0), at(cutAt), at(span)];
  const slope = 0.085 * scale;
  s.at(0, 0, r - 0.01, () => {
    s.plate(
      'paint',
      [
        [0, a.low],
        [cutAt, b.low],
        [cutAt, b.high],
        [0, a.high],
      ],
      thick,
      [slope * 0.6, 0.001, slope, 0.001],
    );
    s.plate(
      livery.stripes === 'none' ? 'trim' : 'accent',
      [
        [cutAt, b.low],
        [span, c.low],
        [span, c.high],
        [cutAt, b.high],
      ],
      thick,
      [slope * 0.6, slope * 0.35, slope, 0.001],
    );
    // A shoe of metal holds the root.
    s.box('steel', [0, root / 2, 0.02], [thick + 0.09, root * 1.06, 0.05], 0.012);
    for (const x of [-1, 1])
      s.box(
        'steel',
        [x * (thick / 2 + 0.006), root * 0.48, 0.07],
        [0.012, root * 0.84, 0.1],
        0.004,
      );
    if (s.close)
      for (let i = 0; i < 6; i++)
        for (const x of [-1, 1])
          s.bar(
            'bright',
            [x * (thick / 2 + 0.01), root * (0.12 + i * 0.145), 0.085],
            [x * (thick / 2 + 0.021), root * (0.12 + i * 0.145), 0.085],
            0.0105,
            6,
            0.002,
          );
  });
}

/** A small fin that turns as a whole and steers the stage, on the housing of its motor. */
export function addSteeringFin(s: Shape, r: number, scale: number): void {
  s.at(0, 0, r, () => {
    s.box('trim', [0, 0, 0.05], [0.26 * scale, 0.42 * scale, 0.13], 0.03);
    s.box('dull', [0, 0, 0.012], [0.33 * scale, 0.5 * scale, 0.03], 0.01);
    s.bar('steel', [0, 0, 0.1], [0, 0, 0.17], 0.07 * scale, 24, 0.008);
    s.bar('bright', [0, 0, 0.16], [0, 0, 0.2], 0.045 * scale, 20, 0.004);
    const z = 0.185;
    s.put(new Matrix4().makeRotationZ(0.09).setPosition(0, 0, z), () => {
      s.plate(
        'accent',
        [
          [0, -0.24 * scale],
          [0.42 * scale, -0.21 * scale],
          [0.42 * scale, 0.03 * scale],
          [0.13 * scale, 0.3 * scale],
          [0, 0.3 * scale],
        ],
        0.042 * scale + 0.008,
        [0.035 * scale, 0.03 * scale, 0.06 * scale, 0.03 * scale, 0.02 * scale],
      );
    });
  });
}
