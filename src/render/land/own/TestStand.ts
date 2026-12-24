import { BufferAttribute, BufferGeometry } from 'three';
import { Kit, type Spot } from '../Kit.ts';

/**
 * The stand for engine tests beside the launch pad. All places are around the middle of the bolted
 * rocket, m: x to the east, z to the south, y up from the concrete, which is as high as the pad. The
 * fire leaves to the west, away from the pad.
 */
export const BENCH = {
  /** Where it stands, seen from the middle of the pad. */
  x: -46,
  z: 0,
  /** The height of the nozzles. */
  mount: 4.7,
  /** Half the width of the steel frame, and its top. */
  half: 2.1,
  top: 11.2,
  /** The bucket under the engines turns the fire here. */
  bucket: 1.05,
  /** The mouth of the trench. */
  mouth: -11,
} as const;
/** The bunker from which everybody watches, and the slit in its wall. */
export const BUNKER = { x: -2.6, z: 12.6, wide: 6, glass: 1.12, high: 1.75 } as const;
/** The desk with the red button, just below the slit. */
export const BUTTON: Spot = [BUNKER.x + 1.15, 1.02, BUNKER.z - 0.62];

const SLAB = { x: -2.2, z: 4, wide: 24, deep: 26 } as const;
/** The ball of water beside the pad feeds the stand too. */
const BALL: Spot = [31, 0.4, -12.6];

/** Everything that always stands there. */
export function standKit(kit: Kit): void {
  const { x, z } = BENCH;
  slab(kit);
  bucket(kit);
  frame(kit);
  water(kit);
  bunker(kit);
  kit.at(x, z);
  // Fuel and gas for the firing, in bottles beside the wall.
  for (const [k, off] of [-1.1, 0.2, 1.5].entries()) {
    kit.tube([6.6, 0.3, off], 0.5, 3.1, k === 1 ? 'yellow' : 'gloss', { sides: 16 });
    kit.dome([6.6, 3.4, off], 0.5, k === 1 ? 'yellow' : 'gloss', 16);
    kit.tube([6.6, 0, off], 0.42, 0.3, 'dark', { sides: 10 });
  }
  kit.pipe(
    [
      [6.6, 3.8, -1.1],
      [6.6, 4.3, -1.1],
      [6.6, 4.3, 1.5],
      [6.6, 3.8, 1.5],
    ],
    0.06,
    'chrome',
  );
  kit.at(0, 0);
}

/** Its first pictures while the pad is built. */
export function standSite(kit: Kit, stage: number): void {
  if (stage < 3) return;
  slab(kit);
  if (stage >= 4) bucket(kit);
  if (stage >= 5) frame(kit, 8.2);
  kit.at(0, 0);
}

function slab(kit: Kit): void {
  const { x, z, wide, deep } = SLAB;
  kit.at(BENCH.x, BENCH.z);
  kit.box([x, -1.8, z], [wide + 3, 1.72, deep + 3], 'gravel', { open: 1.3 });
  kit.box([x, -1.3, z], [wide, 1.3, deep], 'concrete', { open: 1.5 });
  for (const off of [-6, 0, 6])
    kit.box([x + off, 0.002, z], [0.08, 0.01, deep], 'stone', { open: 1.2 });
  for (const off of [-6.6, 0, 6.6])
    kit.box([x, 0.002, z + off], [wide, 0.01, 0.08], 'stone', { open: 1.2 });
  // Nobody crosses the yellow line while something burns.
  for (let k = 0; k < 11; k++)
    kit.box([x - 10.5 + k * 2.1, 0.008, 7.4], [1.3, 0.012, 0.24], 'yellow', { open: 1.3 });
}

/** A thick wall, and in front of it a bent plate of steel that throws the fire out to the west. */
function bucket(kit: Kit): void {
  kit.at(BENCH.x, BENCH.z);
  const { mouth } = BENCH;
  const inside = 1.35;
  // The wall behind takes the push.
  kit.box([4, 0, 0], [2.1, 6.4, 7.2], 'concrete');
  kit.box([4, 6.4, 0], [2.4, 0.3, 7.6], 'stone', { open: 1.1 });
  kit.box([2.94, 5.9, 0], [0.06, 0.34, 7.2], 'yellow');
  for (const side of [-1, 1]) {
    kit.box([1.5, 0, side * (inside + 0.5)], [3, 2, 1], 'concrete');
    kit.box([-1.7, 0, side * (inside + 0.42)], [3.4, 1.5, 0.84], 'concrete');
    kit.box([(mouth - 3.4) / 2, 0, side * (inside + 0.3)], [-3.4 - mouth, 0.95, 0.6], 'concrete');
  }
  kit.box([(mouth - 1) / 2 - 0.4, 0.004, 0], [0.2 - mouth, 0.03, inside * 2], 'soot', {
    open: 0.8,
  });
  kit.add(() => bent(inside), 'dark', { open: 0.75 });
}

/** The bent plate: down behind the engines and out along the ground. */
function bent(half: number): BufferGeometry {
  const steps = 10;
  const places: number[] = [];
  const at = (i: number): [number, number] => {
    // A quarter of an ellipse from the wall to the floor.
    const a = (i / steps) * (Math.PI / 2);
    return [2.9 - 3.7 * (1 - Math.cos(a)), 3 - 2.94 * Math.sin(a)];
  };
  for (let i = 0; i < steps; i++) {
    const [ax, ay] = at(i);
    const [bx, by] = at(i + 1);
    places.push(ax, ay, half, ax, ay, -half, bx, by, -half);
    places.push(ax, ay, half, bx, by, -half, bx, by, half);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  shape.computeVertexNormals();
  return shape;
}

const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

/** Four heavy columns with bars between them. The rocket hangs in the middle. */
function frame(kit: Kit, top: number = BENCH.top): void {
  const { x, z, half } = BENCH;
  kit.at(x, z);
  for (const [a, b] of CORNERS) {
    kit.box([a * half, 0, b * half], [1, 1.5, 1], 'concrete');
    kit.box([a * half, 1.5, b * half], [0.62, 0.12, 0.62], 'dark');
    // Two flanges and a web between them, like a real girder.
    for (const off of [-0.17, 0.17])
      kit.box([a * half + off, 1.62, b * half], [0.07, top - 1.62, 0.4], 'red');
    kit.box([a * half, 1.62, b * half], [0.3, top - 1.62, 0.08], 'red');
  }
  const floors = [8.2, top].filter((y) => y <= top);
  for (const y of floors) {
    for (const side of [-half, half]) {
      kit.box([0, y - 0.26, side], [half * 2, 0.26, 0.2], 'red');
      kit.box([side, y - 0.26, 0], [0.2, 0.26, half * 2], 'red');
    }
  }
  floors.forEach((y, i) => {
    const under = floors[i - 1];
    if (under === undefined) return;
    // The front stays open, so that everybody sees the rocket.
    const up: Spot = [half, y - 0.26, -half];
    kit.beam([-half, under, -half], up, 0.11, 'steel', 6);
    kit.beam([half, under, -half], [-half, y - 0.26, -half], 0.11, 'steel', 6);
    kit.beam([half, under, -half], [half, y - 0.26, half], 0.11, 'steel', 6);
    kit.beam([half, under, half], [half, y - 0.26, -half], 0.11, 'steel', 6);
  });
  if (top < BENCH.top) return;
  // A walkway around the back, with the ladder up the wall.
  {
    const y = 8.2;
    kit.box([half + 0.75, y, 0], [1.4, 0.07, half * 2 + 2.8], 'sheet');
    kit.box([0, y, -half - 0.75], [half * 2 + 0.2, 0.07, 1.4], 'sheet');
    kit.rail([half + 1.4, y, -half - 1.4], [half + 1.4, y, half + 1.4], 'yellow');
    kit.rail([-half, y, -half - 1.4], [half + 1.4, y, -half - 1.4], 'yellow');
    kit.rail([half + 0.1, y, half + 1.4], [half + 1.4, y, half + 1.4], 'yellow');
  }
  kit.ladder([half + 0.8, 0, half + 1.5], 9.2, 'steel');
  // The crane that hangs the rocket in: a beam over the front, with its trolley and hook.
  kit.box([0, top, 1.6], [0.36, 0.08, 10.4], 'yellow');
  kit.box([0, top + 0.08, 1.6], [0.1, 0.36, 10.4], 'yellow');
  kit.box([0, top + 0.44, 1.6], [0.36, 0.08, 10.4], 'yellow');
  kit.box([0, top - 0.34, 5.6], [0.56, 0.34, 0.8], 'dark');
  kit.beam([0, top - 0.3, 5.6], [0, top - 2.3, 5.6], 0.05, 'steel', 4);
  kit.box([0, top - 2.62, 5.6], [0.26, 0.34, 0.2], 'yellow');
  // Lamps that look at the engines.
  for (const side of [-1, 1]) {
    kit.box([side * half, 8.6, half + 0.32], [0.5, 0.42, 0.16], 'dark');
    kit.box([side * half, 8.64, half + 0.41], [0.42, 0.34, 0.03], 'lamp');
  }
  kit.ball([half, top + 0.66, -half], 0.17, 'red', { sides: 8 });
  kit.tube([half, top, -half], 0.07, 0.55, 'steel', { sides: 6 });
}

/** A thick blue pipe from the ball beside the pad, and a row of nozzles over the trench. */
function water(kit: Kit): void {
  const { x, z, mouth } = BENCH;
  kit.at(x, z);
  const back = -4.4;
  kit.pipe(
    [
      BALL,
      [9, 0.4, BALL[2]],
      [9, 0.4, back],
      [2.4, 0.4, back],
      [2.4, 1.25, back],
      [mouth + 1.5, 1.25, back + 1.7],
    ],
    0.2,
    'sky',
  );
  // It lies on blocks where there is only grass.
  for (const far of [28, 24, 20, 16, 12])
    kit.box([far, -1.1, BALL[2]], [0.5, 1.32, 0.7], 'concrete');
  for (let k = 0; k < 7; k++) {
    const s = 0.12 + k * 0.13;
    const [px, pz] = [2.4 + (mouth + 1.5 - 2.4) * s, back + 1.7 * s];
    kit.beam([px, 1.25, pz], [px, 1.5, pz + 0.75], 0.12, 'chrome', 8);
  }
  // The valve that is opened first.
  kit.tube([5.6, 0.4, back], 0.3, 0.5, 'dark', { lying: 'x', sides: 12 });
  kit.tube([5.6, 0.5, back], 0.05, 0.7, 'steel', { sides: 6 });
  kit.tube([5.6, 1.16, back], 0.34, 0.06, 'red', { sides: 14 });
}

/** Thick walls with earth against them, and one slit towards the fire. */
function bunker(kit: Kit): void {
  const { x, z, wide, glass, high } = BUNKER;
  kit.at(BENCH.x + x, BENCH.z + z);
  const half = wide / 2;
  const front = -1.3;
  kit.box([0, 0, front], [wide, glass, 0.7], 'concrete');
  kit.box([0, glass + high, front], [wide, 0.5, 0.7], 'concrete');
  for (const side of [-1, 1]) {
    kit.box([side * (half - 0.35), glass, front], [0.7, high, 0.7], 'concrete');
    kit.box([side * (half + 0.3), 0, 0.6], [0.6, glass + high + 0.5, 4.5], 'concrete');
    // Earth against the sides, so that a bang goes over it.
    for (let k = 0; k < 4; k++)
      kit.ball([side * (half + 1.1), 0.25, -1.1 + k * 1.15], 1.15, 'sand', {
        flat: 0.85,
        sides: 10,
      });
  }
  // A frame for the thick glass, which nobody sees.
  for (const y of [glass, glass + high - 0.07])
    kit.box([0, y, front - 0.1], [wide - 1.4, 0.07, 0.12], 'dark');
  kit.box([0, glass + high + 0.5, 0.5], [wide + 1.8, 0.4, 5], 'stone', { open: 1.2 });
  for (let k = 0; k < 8; k++)
    kit.ball([-half + 0.4 + k * 0.75, 0.24, front - 0.65], 0.44, 'sand', { flat: 0.55, sides: 8 });
  // The desk under the slit.
  kit.box([0, 0.78, front + 0.68], [wide - 0.8, 0.08, 0.66], 'dark');
  for (const side of [-2.2, 2.2]) kit.box([side, 0, front + 0.68], [0.1, 0.78, 0.5], 'dark');
  kit.box([-0.55, 0.86, front + 0.55], [0.9, 0.34, 0.12], 'navy');
  kit.box([-0.55, 0.9, front + 0.62], [0.78, 0.26, 0.02], 'screen');
  // A horn, a lamp and an aerial on the roof.
  const roof = glass + high + 0.9;
  kit.tube([half - 0.4, roof, -0.6], 0.06, 1.1, 'steel', { sides: 6 });
  kit.ball([half - 0.4, roof + 1.2, -0.6], 0.2, 'red', { sides: 10 });
  kit.tube([-half + 0.5, roof, 1.6], 0.04, 2.6, 'steel', { top: 0.02, sides: 5 });
}

/** What holds one rocket: made for its width and length, only for the film. */
export function holderKit(wide: number, engines: number, long: number): Kit {
  const kit = new Kit();
  const { mount, half, top } = BENCH;
  const low = mount + engines + 0.12;
  const upper = Math.min(top - 0.9, mount + engines + (long - engines) * 0.78);
  for (const [y, look, thick] of [
    [low, 'red', 0.24],
    [upper, 'yellow', 0.14],
  ] as const) {
    const r = wide + 0.05;
    const sides = 20;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const b = ((k + 1) / sides) * Math.PI * 2;
      kit.beam(
        [Math.sin(a) * r, y, Math.cos(a) * r],
        [Math.sin(b) * r, y, Math.cos(b) * r],
        thick,
        look,
        6,
      );
    }
    for (const [a, b] of CORNERS) {
      const [hx, hz] = [(a * r) / Math.SQRT2, (b * r) / Math.SQRT2];
      kit.beam([a * half, y + 0.5, b * half], [hx, y, hz], thick * 0.9, look, 6);
      if (look === 'red')
        kit.beam([a * half, y - 0.9, b * half], [hx, y - 0.08, hz], thick * 0.7, look, 6);
      kit.box([hx, y - 0.16, hz], [0.26, 0.32, 0.26], 'dark');
    }
  }
  // Fuel comes from the wall behind.
  for (const [k, off] of [-0.3, 0.3].entries())
    kit.pipe(
      [
        [2.95, 5.4, off * 2.4],
        [1.9, 5.5 + engines * 0.4, off * 2],
        [wide * 0.92, low + 0.5, off],
      ],
      0.09,
      k ? 'chrome' : 'yellow',
    );
  return kit;
}

/** The red button on its yellow box. The hand is another mesh, because it comes down. */
export function buttonKit(): Kit {
  const kit = new Kit();
  kit.box([0, -0.16, 0], [0.34, 0.16, 0.3], 'yellow');
  kit.tube([0, 0, 0], 0.1, 0.025, 'dark', { sides: 20 });
  return kit;
}
export const capKit = (): Kit =>
  new Kit().tube([0, 0.02, 0], 0.05, 0.05, 'dark', { sides: 12 }).lathe(
    [0, 0.06, 0],
    [
      [0.08, 0],
      [0.09, 0.008],
      [0.084, 0.03],
      [0.05, 0.048],
      [0.001, 0.052],
    ],
    'red',
    24,
  );
/** A glove and a sleeve that comes from the right, the palm at the origin. */
export function handKit(): Kit {
  const kit = new Kit();
  kit.ball([0.012, 0.04, 0.012], 0.074, 'dark', { flat: 0.5, long: 1.05, sides: 18 });
  // Four fingers bent over the edge of the button, and the thumb.
  for (const [k, off] of [-0.052, -0.018, 0.016, 0.049].entries()) {
    const far = -0.112 + Math.abs(k - 1.4) * 0.011;
    kit.beam([off + 0.01, 0.046, -0.03], [off, 0.034, far + 0.02], 0.034, 'dark', 10);
    kit.beam([off, 0.034, far + 0.02], [off - 0.004, 0.002, far], 0.03, 'dark', 10);
    kit.ball([off, 0.034, far + 0.02], 0.017, 'dark', { sides: 8 });
    kit.ball([off - 0.004, 0.002, far], 0.015, 'dark', { sides: 8 });
  }
  kit.beam([-0.03, 0.04, 0.035], [-0.085, 0.014, 0.03], 0.034, 'dark', 10);
  kit.ball([-0.085, 0.014, 0.03], 0.017, 'dark', { sides: 8 });
  kit.beam([0.05, 0.05, 0.03], [0.15, 0.088, 0.07], 0.082, 'dark', 14);
  kit.beam([0.13, 0.08, 0.062], [0.19, 0.103, 0.086], 0.115, 'yellow', 16);
  kit.beam([0.17, 0.095, 0.078], [1.3, 0.42, 0.5], 0.125, 'orange', 18);
  return kit;
}
