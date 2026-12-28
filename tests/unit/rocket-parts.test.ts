import type { BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { ENGINES as RULES } from '../../src/data/company/rockets.ts';
import { engineRoom } from '../../src/game/company/rocket/design.ts';
import { DecalShape } from '../../src/render/rocket/decals.ts';
import { mostEngines, WIDTHS } from '../../src/render/rocket/design.ts';
import { addEngine, ENGINES, type EngineKey, placesOf } from '../../src/render/rocket/engines.ts';
import { addInterstage, addTank } from '../../src/render/rocket/hull.ts';
import { type Livery, looksOf } from '../../src/render/rocket/looks.ts';
import { shadeOf } from '../../src/render/rocket/shade.ts';
import { Shape } from '../../src/render/rocket/Shape.ts';
import { addBooster, addFin, addSteeringFin } from '../../src/render/rocket/sides.ts';
import {
  addCapsule,
  addFairingHalf,
  addLoadStand,
  addNose,
  fairingShape,
} from '../../src/render/rocket/tops.ts';

const livery: Livery = { hull: 'white', accent: 0xffb71b, stripes: 'bands', name: 'Test' };
const sheet = { nameShape: 4 } as Parameters<typeof addTank>[2]['sheet'];

/** Finds broken corners, and faces whose front looks into the part instead of out of it. */
function check(geometry: BufferGeometry) {
  const place = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const index = geometry.getIndex();
  let broken = 0;
  let inside = 0;
  let area = 0;
  for (const name of ['position', 'normal', 'uv', 'tint'])
    for (const v of geometry.getAttribute(name).array) if (!Number.isFinite(v)) broken++;
  const triangles = (index?.count ?? 0) / 3;
  for (let i = 0; i < triangles; i++) {
    const [a, b, c] = [0, 1, 2].map((k) => index?.getX(i * 3 + k) ?? 0) as [number, number, number];
    const [ux, uy, uz] = [
      place.getX(b) - place.getX(a),
      place.getY(b) - place.getY(a),
      place.getZ(b) - place.getZ(a),
    ];
    const [vx, vy, vz] = [
      place.getX(c) - place.getX(a),
      place.getY(c) - place.getY(a),
      place.getZ(c) - place.getZ(a),
    ];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
    const size = Math.hypot(...n);
    area += size;
    const facing =
      n[0] * normal.getX(a) +
      n[1] * normal.getY(a) +
      n[2] * normal.getZ(a) +
      n[0] * normal.getX(c) +
      n[1] * normal.getY(c) +
      n[2] * normal.getZ(c);
    if (facing < 0) inside += size;
  }
  return { broken, inside: inside / area, triangles };
}

const made = (quality: number, make: (s: Shape, d: DecalShape) => void) => {
  const shape = new Shape(looksOf(livery), quality);
  make(shape, new DecalShape());
  return shape.finish();
};

const PARTS: Readonly<Record<string, (s: Shape, d: DecalShape) => void>> = {
  ...Object.fromEntries(
    (Object.keys(ENGINES) as EngineKey[]).map((key) => [
      key,
      (s: Shape) => {
        addEngine(s, key);
      },
    ]),
  ),
  tank: (s, d) => {
    addTank(s, d, {
      r: 0.9,
      length: 8,
      level: 0,
      stripes: 'check',
      frost: 1,
      soot: 1,
      skirt: 0.4,
      sheet,
    });
  },
  'short tank': (s, d) => {
    addTank(s, d, {
      r: 1.3,
      length: 1.2,
      level: 1,
      stripes: 'bands',
      frost: 0,
      soot: 0,
      skirt: 0,
      sheet,
    });
  },
  'narrower ring': (s, d) => {
    addInterstage(s, d, 1.3, 0.9, 2.6);
  },
  booster: (s, d) => {
    addBooster(s, d, { r: 0.5, length: 6, gap: 0.12, livery, sheet, soot: 0 });
  },
  fin: (s) => {
    addFin(s, 0.6, 0.7, livery);
  },
  'steering fin': (s) => {
    addSteeringFin(s, 0.9, 1);
  },
  cone: (s, d) => {
    addNose(s, d, 0.6, 'cone', livery);
  },
  round: (s, d) => {
    addNose(s, d, 0.9, 'round', livery);
  },
  fairing: (s, d) => {
    addFairingHalf(s, d, fairingShape(0.9, 1.1, 5), livery);
  },
  load: (s) => {
    addLoadStand(s, 0.9, true);
  },
  capsule: (s, d) => {
    addCapsule(s, d, 1.3);
  },
};

describe('rocket parts', () => {
  for (const [name, make] of Object.entries(PARTS))
    it(`makes a whole ${name} with all faces outwards`, () => {
      const close = check(made(1, make));
      expect(close.broken).toBe(0);
      expect(close.inside).toBeLessThan(0.002);
      const far = check(made(0.34, make));
      expect(far.broken).toBe(0);
      expect(far.triangles).toBeLessThan(close.triangles * 0.6);
    });

  it('keeps every engine inside its stage and clear of its neighbours', () => {
    for (const width of WIDTHS)
      for (const { exit } of Object.values(ENGINES))
        for (let count = 1; count <= 9; count++) {
          const room = width / 2;
          const { places, scale } = placesOf(count, room, exit);
          const r = exit * scale;
          expect(places).toHaveLength(count);
          for (const [i, [x, z]] of places.entries()) {
            expect(Math.hypot(x, z) + r).toBeLessThanOrEqual(room + 1e-9);
            for (const [u, v] of places.slice(i + 1))
              expect(Math.hypot(x - u, z - v)).toBeGreaterThanOrEqual(r * 2);
          }
        }
  });

  it('fits nine small engines in the narrow stage and nine larger ones in the wider stages', () => {
    expect(mostEngines(1.2, 'small')).toBe(9);
    expect(mostEngines(1.8, 'kerosene')).toBe(9);
    expect(mostEngines(2.6, 'methane')).toBe(9);
    expect(mostEngines(1.2, 'methane')).toBe(1);
  });

  it('darkens the inside of a tube and leaves an open plate light', () => {
    const shape = new Shape(looksOf(livery));
    shape.lathe(
      'steel',
      [
        [0.1, 1],
        [0.1, 0],
      ],
      { sides: 24, every: 0.1 },
    );
    const tube = shape.finish(shadeOf);
    const tint = tube.getAttribute('tint');
    expect(tint.getW(Math.floor(tint.count / 2))).toBeLessThan(0.5);
    const plate = new Shape(looksOf(livery));
    plate.box('steel', [0, 0, 0], [1, 0.05, 1], 0);
    const open = plate.finish(shadeOf).getAttribute('tint');
    expect(Math.min(...Array.from({ length: open.count }, (_, i) => open.getW(i)))).toBeGreaterThan(
      0.7,
    );
  });
});

describe('the engines of the rules', () => {
  it('fit under the first rocket in their real size', () => {
    const { nozzle, length } = RULES['wren'] ?? { nozzle: 0, length: 0 };
    const { exit, height } = ENGINES.kerosene;
    for (let count = 1; count <= engineRoom('wren', 'slim'); count++) {
      const { places, scale } = placesOf(count, 0.57, nozzle / 2);
      expect(scale).toBeGreaterThan(0.95);
      const [a, b] = places;
      if (a && b)
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThanOrEqual(nozzle * scale);
      for (const [x, z] of places)
        expect(Math.hypot(x, z) + (nozzle / 2) * scale).toBeLessThan(0.6);
    }
    // The model keeps its shape: it is stretched by less than a tenth.
    expect(Math.abs(1 - length / ((height * nozzle) / 2 / exit))).toBeLessThan(0.1);
  });
});
