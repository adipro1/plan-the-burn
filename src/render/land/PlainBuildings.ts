import { BoxGeometry, type Mesh, SphereGeometry } from 'three';
import type { BuildingKind } from '../../game/company/state.ts';
import { Kit, type Spot } from './Kit.ts';

/**
 * The buildings that have no model from Blender. Each is put together from blocks, looks larger
 * with every level, and may have one piece that moves. x points right, z to the front.
 */
type Maker = (kit: Kit, level: number) => void;

/** Things on a flat roof: air, pipes, a rail around it. */
function roofThings(kit: Kit, y: number, w: number, d: number, x = 0, z = 0): void {
  kit.cooler([x - w * 0.22, y, z - d * 0.16], 2.4, 1.9).cooler([x + w * 0.08, y, z - d * 0.2]);
  kit.pipe(
    [
      [x - w * 0.22 + 1.2, y + 0.6, z - d * 0.16],
      [x + w * 0.08 - 1, y + 0.6, z - d * 0.16],
    ],
    0.16,
    'steel',
  );
  const [l, r, b, f] = [x - w / 2 + 0.4, x + w / 2 - 0.4, z - d / 2 + 0.4, z + d / 2 - 0.4];
  kit.rail([l, y, f], [r, y, f]).rail([l, y, b], [r, y, b]);
  kit.rail([l, y, b], [l, y, f]).rail([r, y, b], [r, y, f]);
}

/** White panels on a dark foot, with joints between them. */
function panels(
  kit: Kit,
  [x, y, z]: Spot,
  [w, h, d]: Spot,
  look: 'white' | 'gloss' | 'cream' = 'white',
): void {
  kit.box([x, y, z], [w, 0.5, d], 'dark').box([x, y + 0.5, z], [w, h - 0.5, d], look);
  for (let k = -w / 2; k <= w / 2 + 0.01; k += w / Math.round(w / 2.6))
    kit.box([x + k, y + 0.5, z + d / 2 + 0.01], [0.06, h - 0.5, 0.05], 'sheet');
  for (let k = -d / 2; k <= d / 2 + 0.01; k += d / Math.round(d / 2.6))
    for (const side of [-1, 1])
      kit.box([x + (side * w) / 2, y + 0.5, z + k], [0.05, h - 0.5, 0.06], 'sheet');
  kit.box([x, y + h, z], [w + 0.7, 0.45, d + 0.7], 'dark');
  kit.box([x, y + h + 0.45, z], [w - 0.4, 0.08, d - 0.4], 'roof');
}

const lab: Maker = (kit, level) => {
  kit.slab(38, 26);
  const floors = level === 1 ? 2 : 3;
  const h = floors * 3.9 + 0.2;
  panels(kit, [-2, 0, -3], [27, h, 13]);
  for (let floor = 0; floor < floors; floor++)
    kit.windows(-14.4, 3.2, 1.2 + floor * 3.8, 3.55, 2.1);
  // Blinds of thin fins shade the upper floor.
  for (let x = -14.6; x <= 3.4; x += 0.6)
    kit.box([x, h - 3.4, 4.05], [0.07, 3, 0.5], 'blue', { open: 0.9 });
  kit.box([-5.6, h - 0.4, 4.05], [18.6, 0.1, 0.55], 'dark');
  // The stairs in the blue tower, with the door and a roof over it.
  const tower = h + 1.8;
  kit.box([8.4, 0, 3.6], [7, tower, 5], 'blue').box([8.4, tower, 3.6], [7.4, 0.35, 5.4], 'dark');
  kit.windows(5.8, 11, 4.1, 6.15, tower - 5, 1.3);
  kit.box([8.4, 0.08, 6.12], [3.6, 2.8, 0.12], 'glass');
  kit.box([8.4, 0.16, 6.15], [3, 2.5, 0.1], 'room', { open: 0.02, lamp: 0.32 });
  for (const x of [6.8, 8.4, 10]) kit.box([x, 0.08, 6.2], [0.1, 2.8, 0.12], 'dark');
  kit
    .box([8.4, 3.05, 7.4], [5.4, 0.2, 2.8], 'dark')
    .box([8.4, 2.98, 8.5], [4.6, 0.06, 0.2], 'lamp');
  for (const x of [6.2, 10.6]) kit.tube([x, 0, 8.5], 0.08, 3.05, 'steel');
  kit.box([8.4, 0.04, 7.8], [4.4, 0.06, 2.4], 'stone');
  // A flask beside the door says what happens in here.
  kit.box([12.02, tower - 3.4, 4.6], [0.1, 0.5, 0.44], 'gloss');
  kit.box([12.02, tower - 4.6, 4.6], [0.1, 1.2, 1.3], 'green');
  // Air for the clean rooms: chimneys, coolers and thick pipes.
  const roof = h + 0.5;
  roofThings(kit, roof, 26, 12.4, -2, -3);
  for (const x of [-13, -11.2, -9.4])
    kit.tube([x, roof, -7], 0.42, 2.6, 'steel').tube([x, roof + 2.7, -7], 0.6, 0.22, 'dark');
  kit.pipe(
    [
      [-13, roof + 0.8, -6.2],
      [-7.6, roof + 0.8, -6.2],
      [-7.6, roof + 0.1, -6.2],
    ],
    0.26,
    'steel',
  );
  // Gas tanks behind a low wall, with their pipes into the building.
  kit
    .box([17.4, 0, -4.6], [0.22, 1.5, 8], 'concrete')
    .box([14.6, 0, -8.6], [5.6, 1.5, 0.22], 'concrete');
  for (const z of [-7, -4.6]) {
    kit.tube([15.2, 0.5, z], 0.85, 4.4, 'gloss').dome([15.2, 4.9, z], 0.85, 'gloss', 16);
    for (const [a, b] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0, 0.6],
    ] as const)
      kit.box([15.2 + a, 0, z + b], [0.12, 0.6, 0.12], 'steel');
    kit.tube([15.2, 3.4, z], 0.87, 0.35, 'sky');
    kit.pipe(
      [
        [14.4, 1.1, z],
        [13, 1.1, z],
        [13, 2.6, z],
        [11.4, 2.6, z],
      ],
      0.08,
      'steel',
    );
  }
  // Green in front of the windows, bicycles, a bench, bins.
  for (let x = -14; x <= 2; x += 1.15) kit.bush([x, 0, 5.7], 0.72, x % 3 > 1 ? 'leaf' : 'hedge');
  kit.box([-6, 0, 5.7], [17.6, 0.35, 1.5], 'stone');
  for (const x of [13.6, 14.5, 15.4, 16.3]) kit.box([x, 0.06, 8.6], [0.06, 0.8, 1], 'steel');
  for (const [x, look] of [
    [13.8, 'red'],
    [15.6, 'sky'],
  ] as const)
    bicycle(kit, x, 8.6, look);
  kit.at(0, 0);
  kit
    .box([-9, 0.4, 8.4], [2.2, 0.1, 0.55], 'wood')
    .box([-9, 0.72, 8.18], [2.2, 0.34, 0.08], 'wood');
  for (const x of [-9.8, -8.2]) kit.box([x, 0, 8.4], [0.1, 0.42, 0.5], 'dark');
  kit.box([-15.6, 0, 5.4], [1.2, 1.2, 0.9], 'green').box([-14.2, 0, 5.4], [1.2, 1.2, 0.9], 'sky');
  if (level > 1) {
    // A glass room on the roof, and a small telescope.
    kit
      .box([2.4, roof, -3.6], [9, 0.2, 7], 'dark')
      .box([2.4, roof + 0.2, -3.6], [8.6, 2.7, 6.6], 'glass');
    kit.box([2.4, roof + 0.4, -3.6], [8, 1.9, 6.7], 'room', { open: 0.04, lamp: 0.25 });
    for (let x = -1.8; x <= 6.7; x += 1.4)
      kit.box([x, roof + 0.2, -0.26], [0.1, 2.7, 0.12], 'white');
    kit.box([2.4, roof + 2.9, -3.6], [9.4, 0.25, 7.4], 'white');
    kit.tube([-11.6, roof, 0.4], 2.1, 1.3, 'white').dome([-11.6, roof + 1.3, 0.4], 2.2, 'gloss');
    kit.tilted([-11.6, roof + 2.5, 1.5], [0.8, 1.9, 1.6], 'dark', -0.6);
  }
  if (level > 2) {
    kit.tube([-15.6, 0, -4], 4, 9, 'glass').tube([-15.6, 9, -4], 4.3, 0.5, 'dark');
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      kit.box([-15.6 + Math.cos(a) * 4.02, 0, -4 + Math.sin(a) * 4.02], [0.14, 9, 0.14], 'white');
    }
    kit.dome([-15.6, 9.5, -4], 3.6, 'gloss');
  }
};

/** A bicycle that leans on its stand. */
export function bicycle(
  kit: Kit,
  x: number,
  z: number,
  look: 'red' | 'sky' | 'green' | 'yellow',
  floor = 0.06,
): Kit {
  kit.at(x, z, 0.06, 1, floor);
  for (const end of [-0.52, 0.52]) {
    kit.tube([0, 0.33, end], 0.33, 0.045, 'black', { lying: 'x', sides: 14 });
    kit.tube([0, 0.33, end], 0.27, 0.05, 'chrome', { lying: 'x', sides: 12 });
  }
  const bar = (a: Spot, b: Spot) => kit.beam(a, b, 0.055, look);
  bar([0, 0.33, -0.52], [0, 0.82, -0.2]);
  bar([0, 0.33, -0.52], [0, 0.3, 0]);
  bar([0, 0.3, 0], [0, 0.85, -0.22]);
  bar([0, 0.3, 0], [0, 0.82, 0.36]);
  bar([0, 0.8, -0.2], [0, 0.84, 0.36]);
  bar([0, 0.33, 0.52], [0, 0.98, 0.33]);
  return kit
    .box([0, 0.86, -0.24], [0.13, 0.07, 0.27], 'black')
    .box([0, 0.98, 0.34], [0.52, 0.05, 0.05], 'black');
}

/** The hall with the shaker, open to the front, and the vessel that all air is pumped out of. */
const tests: Maker = (kit, level) => {
  kit.slab(42, 27);
  const [x, z, w, d, h] = [-9.5, -4, 17, 14, 8.4];
  const left = x - w / 2;
  const right = x + w / 2;
  const front = z + d / 2;
  const [back, foot] = [z - d / 2, 0];
  // Walls around a room that can be seen from outside, because its door is open.
  kit.box([x, foot, back + 0.15], [w, h, 0.3], 'sheet');
  for (const side of [left + 0.15, right - 0.15]) kit.box([side, foot, z], [0.3, h, d], 'navy');
  kit
    .sideRibs(back, front, 0.3, left, h - 0.4, 'blue')
    .sideRibs(back, front, 0.3, right, h - 0.4, 'blue');
  kit
    .box([x, h, z], [w + 0.8, 0.5, d + 0.8], 'dark')
    .box([x, h + 0.5, z], [w - 0.4, 0.1, d - 0.4], 'roof');
  // The opening, and the wall around it.
  const open = 11;
  const middle = x - 1.2;
  const beside = middle + open / 2;
  kit.box([(left + middle - open / 2) / 2, 0, front], [middle - open / 2 - left, h, 0.3], 'navy');
  kit.box([(beside + right) / 2, 0, front], [right - beside, h, 0.3], 'navy');
  kit.box([middle, 6.3, front], [open, h - 6.3, 0.3], 'navy');
  kit.ribs(left + 0.2, right - 0.1, 6.4, front + 0.16, h - 6.5, 'blue');
  kit.ribs(beside + 0.4, right - 0.1, 0.4, front + 0.16, 6, 'blue');
  kit.box([middle, 6.15, front + 0.2], [open + 0.5, 0.3, 0.3], 'yellow');
  for (const side of [-1, 1])
    kit.box([middle + side * (open / 2 + 0.12), 0, front + 0.2], [0.26, 6.2, 0.3], 'yellow');
  kit.door([beside + 2.1, 0.06, front + 0.2], 'white');
  kit.posts(middle, front + 1.1, open + 1);
  // Inside: a clean floor, lamps, foam cones against the noise, a crane rail.
  const room = { open: 0.22, lamp: 0.2 };
  kit.box([middle, 0.06, z], [open + 1.6, 0.03, d - 0.8], 'roof', { open: 0.4, lamp: 0.22 });
  kit.box([x, 0.4, back + 0.34], [w - 0.8, h - 0.8, 0.08], 'dark', room);
  for (let a = left + 1.1; a < right - 0.8; a += 1.1)
    for (let b = 0.8; b < h - 1; b += 1.1)
      kit.add(
        new BoxGeometry(0.8, 0.8, 0.5).rotateZ(Math.PI / 4).translate(a, b + 0.4, back + 0.5),
        'sky',
        room,
      );
  for (const a of [-3.6, 0, 3.6])
    kit.box([middle + a, h - 0.35, z + 1], [0.3, 0.12, d - 4], 'lamp');
  kit.box([x, 6.9, z - 3.6], [w - 0.7, 0.5, 0.55], 'yellow', room);
  kit.box([middle + 3.2, 6.3, z - 3.6], [1.1, 0.7, 1], 'yellow', room);
  kit.beam([middle + 3.2, 4.4, z - 3.6], [middle + 3.2, 6.3, z - 3.6], 0.06, 'black');
  // The machine under the table that shakes, on orange feet, and its desk.
  kit.box([middle, 0.06, z + 1.6], [5, 0.9, 4], 'dark', { open: 0.4, lamp: 0.2 });
  for (const [a, b] of [
    [-2.1, -1.6],
    [2.1, -1.6],
    [-2.1, 1.6],
    [2.1, 1.6],
  ] as const)
    kit.tube([middle + a, 0.06, z + 1.6 + b], 0.32, 1.2, 'orange');
  kit.box([beside - 1.1, 0.06, front - 2.2], [1.7, 0.95, 0.8], 'white', room);
  kit.box([beside - 1.1, 1.05, front - 2.4], [1.4, 0.8, 0.08], 'screen');
  // The control room beside it, low, with a view of both machines.
  kit.box([8.4, 0, -6.6], [18, 0.5, 9], 'dark').box([8.4, 0.5, -6.6], [18, 3.6, 9], 'white');
  kit.windows(0.4, 11.4, 1.3, -2.05, 2).door([14.4, 0.06, -2.05], 'blue');
  kit
    .box([8.4, 4.1, -6.6], [18.6, 0.42, 9.6], 'dark')
    .box([8.4, 4.5, -6.6], [17.6, 0.08, 8.6], 'roof');
  kit.cooler([4.4, 4.5, -7.4], 2.6, 2).cooler([8.4, 4.5, -7.4], 2.6, 2).cooler([12.6, 4.5, -7.4]);
  kit.rail([0.4, 4.5, -2.4], [17, 4.5, -2.4]);
  // The vessel: a steel drum with rings, a round door at its end, feet and thick pipes.
  const [vx, vy, vz, r] = [9.6, 3.2, 3.8, 2.5];
  kit.tube([vx, vy, vz], r, 9.4, 'gloss', { lying: 'x', sides: 32 });
  for (const a of [-4.4, -2.2, 0, 2.2, 4.4])
    kit.tube([vx + a, vy, vz], r + 0.16, 0.24, 'steel', { lying: 'x', sides: 32 });
  kit.add(new SphereGeometry(r, 28, 14).scale(0.34, 1, 1).translate(vx + 4.7, vy, vz), 'gloss');
  kit.tube([vx - 4.95, vy, vz], r + 0.3, 0.5, 'blue', { lying: 'x', sides: 32 });
  kit.tube([vx - 5.25, vy, vz], r - 0.3, 0.2, 'gloss', { lying: 'x', sides: 28 });
  kit.tube([vx - 5.4, vy, vz], 0.5, 0.14, 'glass', { lying: 'x' });
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    kit.tube([vx - 5.2, vy + Math.sin(a) * 2.6, vz + Math.cos(a) * 2.6], 0.11, 0.26, 'steel', {
      lying: 'x',
      sides: 6,
    });
  }
  for (const a of [-3.3, 3.3])
    kit.box([vx + a, 0, vz], [0.9, 1.1, 4], 'dark').box([vx + a, 1.1, vz], [0.5, 0.7, 3], 'yellow');
  for (const a of [-1.2, 1.4])
    kit.pipe(
      [
        [vx + a, vy + 2.4, vz],
        [vx + a, vy + 3.2, vz - 1],
        [vx + a, vy + 3.2, vz - 6],
        [vx + a, 4.6, vz - 7],
      ],
      0.24,
      a > 0 ? 'steel' : 'sky',
    );
  kit.rail([vx - 4, 0.06, vz + 3.5], [vx + 5, 0.06, vz + 3.5], 'yellow');
  // Cold tanks that steam a little.
  for (const a of [17.4, 19.4]) {
    kit.tube([a, 0.6, 1.4], 0.8, 5, 'gloss').dome([a, 5.6, 1.4], 0.8, 'gloss', 16);
    kit.box([a, 0, 1.4], [1.2, 0.7, 1.2], 'steel').tube([a, 4.3, 1.4], 0.82, 0.3, 'blue');
  }
  kit.pipe(
    [
      [17.4, 1, 1.8],
      [17.4, 1, 3.8],
      [15.6, 1.6, 3.8],
    ],
    0.1,
    'steel',
  );
  kit.crate([-19.2, 0.06, 6.4], [1.6, 1.2, 1.3]).crate([-19.1, 1.28, 6.4], [1.1, 0.8, 1]);
  for (const a of [17.6, 18.4, 19.2]) kit.barrel([a, 0.06, 7.6], a > 18 ? 'blue' : 'red');
  if (level > 1) {
    // The stand for engines: a thick wall, a pit that the flame has blackened, tanks above it.
    kit
      .box([-9.5, h + 0.6, -6.6], [12, 3.2, 6], 'white')
      .box([-9.5, h + 3.8, -6.6], [12.6, 0.4, 6.6], 'dark');
    kit.windows(-15, -4, h + 1.2, -3.55, 1.8).cooler([-11, h + 4.2, -6.6], 2.6, 2);
    kit.lathe(
      [-1.8, h + 0.6, -1.4],
      [
        [0.4, 0],
        [0.4, 0.5],
        [0.7, 1.4],
        [1.5, 2.2],
      ],
      'steel',
    );
    kit.tube([13.6, 4.5, -7.6], 2.3, 2, 'steel').ball([13.6, 8, -7.6], 3, 'gloss', { sides: 28 });
    kit.tube([13.6, 7.9, -7.6], 3.08, 0.2, 'blue', { sides: 30 }).ladder([13.6, 4.5, -4.5], 4.4);
  }
  if (level > 2) {
    kit
      .box([-9.5, h + 4.2, -6.6], [7, 3, 5], 'blue')
      .box([-9.5, h + 7.2, -6.6], [7.5, 0.35, 5.5], 'dark');
    kit.tube([4, 4.5, -7.6], 1.6, 6.5, 'gloss').dome([4, 11, -7.6], 1.6, 'gloss');
  }
};

/** What stands on the table and shakes, around the middle of the table. */
const SHAKEN = { x: -10.7, y: 1.05, z: -2.4 } as const;
function shaken(): Kit {
  const kit = new Kit();
  const light = { open: 0.5, lamp: 0.24 };
  kit.box([0, 0, 0], [3.6, 0.35, 2.8], 'steel', light).tube([0, 0.35, 0], 0.9, 0.35, 'dark');
  kit
    .box([0, 0.7, 0], [1.5, 1.8, 1.5], 'foil', light)
    .box([0, 2.5, 0], [1.6, 0.12, 1.6], 'white', light);
  for (const side of [-1, 1]) {
    kit.box([side * 0.84, 0.9, 0], [0.12, 1.5, 1.2], 'cell', light);
    kit.beam([side * 0.5, 2.6, 0.3], [side * 0.9, 3.4, 0.3], 0.05, 'chrome');
  }
  return kit.dish([0, 2.75, 0], 0.55, 0.3);
}

/** Long and low, with trucks backing up to its doors. */
const DOCKS = [-10, 0, 10] as const;
const warehouse: Maker = (kit, level) => {
  kit.slab(40, 29);
  const [z, d] = [-4, 18];
  const h = level === 1 ? 6.4 : 8.6;
  const front = z + d / 2;
  kit.box([0, 0, z], [33, 0.9, d], 'concrete').box([0, 0.9, z], [33, h - 0.9, d], 'sand');
  kit.ribs(-16.3, 16.3, 1, front + 0.04, h - 1.1, 'sand', 0.45);
  kit.sideRibs(z - d / 2, front, 1, -16.52, h - 1.1, 'sand', 0.45);
  kit.sideRibs(z - d / 2, front, 1, 16.52, h - 1.1, 'sand', 0.45);
  kit.box([0, h - 1.5, front + 0.1], [33.1, 0.9, 0.12], 'orange');
  kit.gable(h, z, 33, d, 2, 'roof', 'sand');
  // Strips of milky glass and round vents let light and air through the roof.
  const lean = Math.atan2(2, d / 2);
  for (const x of [-13, -7.8, -2.6, 2.6, 7.8, 13])
    kit.tilted([x, h + 1.14, z + d / 4 + 0.5], [1.3, 0.2, 6.4], 'gloss', lean);
  for (const x of [-10, 0, 10])
    kit
      .tube([x, h + 1.9, z], 0.5, 0.8, 'steel')
      .ball([x, h + 2.9, z], 0.62, 'chrome', { flat: 0.7 });
  for (const x of DOCKS) {
    const own = x === 0;
    if (own) {
      // This one opens. Behind it are shelves full of parts, with the light on.
      kit.box([x, 0.4, front + 0.06], [6.2, 5, 0.14], 'black', { open: 0.1 });
      for (const up of [0.6, 1.9, 3.2]) {
        kit.box([x, up, front + 0.12], [5.6, 0.1, 0.1], 'orange', { open: 0.2, lamp: 0.5 });
        for (let k = -2.3; k <= 2.4; k += 0.92)
          kit.box(
            [x + k, up + 0.1, front + 0.12],
            [0.72, 0.6 + (((k * 7) % 3) + 3) * 0.09, 0.08],
            k % 1.7 > 0.4 ? 'wood' : 'sky',
            { open: 0.2, lamp: 0.55 },
          );
      }
      kit.box([x, 5.1, front + 0.14], [5.4, 0.1, 0.06], 'lamp');
      for (const side of [-1, 1])
        kit.box([x + side * 3.15, 0, front + 0.2], [0.35, 5.6, 0.4], 'yellow');
      kit.box([x, 5.3, front + 0.4], [6.8, 0.7, 0.8], 'dark').posts(x, front + 1.3, 7.4);
      // A ramp for the trucks and the forklift.
      kit.tilted([x, 0.2, front + 1.9], [6, 0.16, 3.4], 'stone', 0.1);
    } else {
      kit.gate([x, 0.9, front + 0.06], 4.4, 4.2, 'gloss');
      kit.box([x, 5.7, front + 1.1], [5.6, 0.2, 2.2], 'dark');
      kit.beam([x - 2.6, 6.4, front], [x - 2.6, 5.8, front + 2], 0.08, 'steel');
      kit.beam([x + 2.6, 6.4, front], [x + 2.6, 5.8, front + 2], 0.08, 'steel');
      kit.box([x, 0.2, front + 0.5], [4.4, 0.75, 0.7], 'stone');
      for (const side of [-1.7, 1.7])
        kit.box([x + side, 0.4, front + 0.9], [0.5, 0.5, 0.2], 'black');
    }
    kit.box([x - 3.9, 6.05, front + 0.35], [0.7, 0.14, 0.4], 'dark');
    kit.box([x - 3.9, 5.98, front + 0.4], [0.55, 0.06, 0.26], 'lamp');
  }
  kit.door([5.2, 0.06, front + 0.1], 'blue');
  // The yard: crates, a stack of pallets, a container, somebody's forklift.
  kit.crate([-17.4, 0.06, 8], [1.7, 1.4, 1.4]).crate([-17.3, 1.48, 8], [1.2, 0.9, 1.1]);
  kit.crate([-15.4, 0.06, 8.6], [1.5, 1.1, 1.3]);
  for (let k = 0; k < 6; k++)
    kit.box([-12.6, 0.06 + k * 0.17, 9.2], [1.25, 0.12, 1.05], k % 2 ? 'plank' : 'wood');
  kit.container([15.6, 0.06, 11.4], 'blue').container([15.4, 2.6, 11.4], 'orange');
  forklift(kit, 6.4, 9, 2.4);
  if (level > 1) {
    kit.at(0, 0);
    // A crane that walks over the yard, and higher shelves behind.
    for (const x of [-19, 19]) {
      for (const end of [5.6, 13])
        kit.beam([x, 0, end], [x, 7.6, 9.3 + (end - 9.3) * 0.4], 0.4, 'yellow', 4);
      kit.box([x, 0, 9.3], [0.7, 0.5, 8.6], 'dark');
    }
    kit.box([0, 7.5, 9.3], [40, 1, 1], 'yellow').box([7, 6.6, 9.3], [2.4, 0.9, 2], 'orange');
    kit
      .beam([7, 3.6, 9.3], [7, 6.6, 9.3], 0.08, 'black')
      .box([7, 3.1, 9.3], [1, 0.5, 0.4], 'yellow');
  }
  if (level > 2) {
    kit.box([-9, h, -8], [12, 7.5, 9], 'gloss').box([-9, h + 7.5, -8], [12.6, 0.4, 9.6], 'dark');
    kit
      .ribs(-14.8, -3.2, h + 0.4, -3.44, 7, 'white')
      .box([-9, h + 5, -3.36], [12.1, 1, 0.12], 'orange');
  }
  kit.at(0, 0);
};

/** Small, orange, with somebody's coffee on the dashboard. */
export function forklift(kit: Kit, x: number, z: number, turn: number): Kit {
  kit.at(x, z, turn, 1, 0.06);
  kit.box([0, 0.3, 0], [1.9, 0.75, 1.1], 'orange').box([0.75, 0.4, 0], [0.5, 1, 1.1], 'dark');
  for (const [a, b] of [
    [-0.6, -0.5],
    [0.6, -0.5],
    [-0.6, 0.5],
    [0.6, 0.5],
  ] as const) {
    kit.tube([a, 0.3, b], 0.3, 0.22, 'black', { lying: 'z', sides: 12 });
    kit.beam([a * 0.75, 1, b * 0.85], [a * 0.6, 2.1, b * 0.85], 0.06, 'dark');
  }
  kit.box([0, 2.1, 0], [1.1, 0.07, 1.05], 'dark').box([0.1, 1.05, 0], [0.5, 0.12, 0.5], 'black');
  for (const side of [-0.36, 0.36]) {
    kit.box([-1.05, 0.1, side], [0.12, 2.3, 0.1], 'dark');
    kit.box([-1.65, 0.12, side * 0.8], [1.1, 0.06, 0.13], 'steel');
  }
  return kit.box([-1.6, 0.18, 0], [0.9, 0.7, 0.9], 'wood').at(0, 0);
}

/** The door of the warehouse, hanging from its upper edge. */
const ROLLER = { x: 0, y: 5.4, z: 5.32 } as const;
function roller(): Kit {
  const kit = new Kit().box([0, -4.95, 0], [6, 4.95, 0.12], 'gloss');
  for (let y = -4.6; y < -0.1; y += 0.42) kit.box([0, y, 0.05], [6, 0.05, 0.08], 'steel');
  return kit.box([0, -4.95, 0.05], [6, 0.25, 0.14], 'yellow');
}

const control: Maker = (kit, level) => {
  kit.slab(36, 26);
  kit.box([0, 0, -3], [25, 4.4, 14], 'concrete');
  for (let x = -12.4; x <= 12.5; x += 1.55)
    kit.box([x, 0, 4.05], [0.16, 4.4, 0.14], 'stone', { open: 0.8 });
  kit.windows(-11, 3, 0.9, 4.05, 2.5);
  // The room with the big screens sticks out over the entrance.
  kit
    .box([1.4, 4.4, -2.4], [28, 4.8, 16.4], 'white')
    .box([1.4, 9.2, -2.4], [28.7, 0.6, 17.1], 'dark');
  kit
    .box([1.4, 9.8, -2.4], [27.6, 0.08, 16], 'roof')
    .box([1.4, 4.2, -2.4], [28.1, 0.24, 16.5], 'blue');
  kit.windows(-11.6, 14.4, 5.3, 5.85, 3, 2.1);
  for (let k = -9; k <= 12; k += 3) kit.box([k, 5.8, 5.9], [1.7, 1.1, 0.12], 'screen');
  kit.box([8.2, 0, 4.4], [6.4, 3.6, 1], 'blue').box([8.2, 0.08, 4.95], [3.4, 2.8, 0.1], 'glass');
  kit.box([8.2, 0.12, 4.98], [3, 2.6, 0.08], 'room', { open: 0.03, lamp: 0.35 });
  for (const x of [6.6, 8.2, 9.8]) kit.box([x, 0.08, 5.02], [0.1, 2.8, 0.1], 'dark');
  for (const x of [-11.4, 14.2]) kit.tube([x, 0, 4.6], 0.24, 4.3, 'concrete');
  roofThings(kit, 9.86, 26, 15, 1.4, -2.4);
  // Antennas: a dish, a mast of thin bars, a round radar cover.
  kit.tube([-7, 9.86, -5], 0.5, 1.5, 'steel').dish([-7, 11.6, -5], 3);
  const [mx, mz, high] = [12.2, -7, 13];
  for (const [a, b] of [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0, 0.5],
  ] as const)
    kit.beam([mx + a, 9.86, mz + b], [mx + a * 0.3, 9.86 + high, mz + b * 0.3], 0.1, 'white');
  for (let up = 1; up < high; up += 1.3) {
    const s = 1 - (0.7 * up) / high;
    kit.beam(
      [mx - 0.5 * s, 9.86 + up, mz - 0.5 * s],
      [mx + 0.5 * s, 9.86 + up + 0.8, mz - 0.5 * s],
      0.05,
      'red',
    );
    kit.beam(
      [mx + 0.5 * s, 9.86 + up, mz - 0.5 * s],
      [mx, 9.86 + up + 0.8, mz + 0.5 * s],
      0.05,
      'white',
    );
  }
  kit.ball([mx, 9.9 + high, mz], 0.2, 'red', { sides: 8 });
  for (let x = -11; x <= 4; x += 1.3) kit.bush([x, 0, 5.6], 0.7, x % 2 > 0 ? 'leaf' : 'hedge');
  kit.cooler([-15, 0.06, -4], 2.4, 2, 1.6).cooler([-15, 0.06, -7], 2.4, 2, 1.6);
  if (level > 1) {
    kit.tube([3.4, 9.86, -6], 2.4, 1.4, 'white').ball([3.4, 13.4, -6], 3.1, 'gloss', { sides: 26 });
    kit.box([-14.6, 0, 1], [6, 3.4, 5], 'white').box([-14.6, 3.4, 1], [6.4, 0.3, 5.4], 'dark');
  }
  if (level > 2) {
    kit
      .box([1.4, 9.86, 1.6], [16, 3.4, 5], 'white')
      .box([1.4, 13.2, 1.6], [16.6, 0.4, 5.6], 'dark');
    kit.windows(-6, 8.6, 10.5, 4.15, 2.2);
  }
};

const station: Maker = (kit, level) => {
  kit.slab(34, 26);
  kit.tube([4, 0, -2], 3, 3.6, 'concrete').tube([4, 3.6, -2], 1.7, 4.8, 'white', { top: 1.3 });
  kit.door([4, 0.06, 1], 'blue').rail([1.8, 3.6, 0.6], [6.2, 3.6, 0.6], 'yellow');
  kit.dish([4, 9.4, -2.6], 8.4).box([4, 7.6, -3.6], [2.6, 2.2, 2], 'sheet');
  kit.box([-10, 0, 3], [8, 3.4, 6], 'white').box([-10, 3.4, 3], [8.5, 0.4, 6.5], 'dark');
  kit.windows(-13, -8.4, 1.1, 6.05, 1.3).door([-7.2, 0.06, 6.02]).cooler([-11, 3.8, 2]);
  if (level > 1) {
    kit.tube([-9, 0, -8], 1.5, 3, 'concrete').tube([-9, 3, -8], 0.8, 2.2, 'white');
    kit.dish([-9, 6, -8.4], 4.2);
  }
  if (level > 2) {
    kit.tube([13, 0, 8], 2.2, 1.6, 'concrete').ball([13, 4, 8], 3.2, 'white');
    kit.box([-10, 3.8, 3], [5, 2.6, 4], 'white').box([-10, 6.4, 3], [5.5, 0.4, 4.5], 'dark');
  }
};

const MODELS: Readonly<Partial<Record<BuildingKind, Maker>>> = {
  lab,
  tests,
  warehouse,
  control,
  station,
};

/** What the hall gets on its plot when it grows, around the middle of the plot. */
const hallMore: Maker = (kit, level) => {
  // A tower for tall spacecraft on the left, in the colours of the hall.
  const [x, z, w, d, h] = [-19.4, -10.4, 9.6, 18, 13];
  kit.box([x, 0, z], [w + 0.6, 0.12, d + 0.6], 'concrete', { open: 1.6 });
  kit
    .box([x, 0.1, z], [w, h, d], 'sheet')
    .ribs(x - 4.6, x + 4.7, 0.4, z + d / 2 + 0.04, h - 0.6, 'sheet');
  kit.sideRibs(z - d / 2, z + d / 2, 0.4, x - w / 2 - 0.02, h - 0.6, 'sheet');
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    kit.box([x + (a * w) / 2, 0, z + (b * d) / 2], [0.5, h + 0.2, 0.5], 'blue');
  kit
    .box([x, h, z], [w + 0.9, 0.5, d + 0.9], 'blue')
    .box([x, h + 0.5, z], [w - 0.4, 0.08, d - 0.4], 'roof');
  kit.gate([x, 0.1, z + d / 2 + 0.08], 6, 9, 'blue');
  kit
    .box([x, 9.8, z + d / 2 + 0.14], [7, 1.7, 0.12], 'glass')
    .cooler([x - 1.6, h + 0.55, z], 2.6, 2.2);
  kit.cooler([x + 1.8, h + 0.55, z - 3], 2.4, 2).ladder([x + 3.9, 0.1, z + d / 2 + 0.3], h);
  if (level < 3) return;
  kit
    .box([x, h + 0.5, z - 3.6], [w, 6, 10.6], 'blue')
    .box([x, h + 6.5, z - 3.6], [w + 0.8, 0.4, 11.4], 'dark');
  kit
    .box([x, h + 2, z + 1.8], [w - 1, 2.6, 0.14], 'glass')
    .tube([x, h + 6.9, z - 3.6], 0.12, 5, 'steel');
};
/** A second house for the office, with a bridge to the first. */
const officeMore: Maker = (kit, level) => {
  const floors = level === 2 ? 3 : 5;
  const [x, z, w, d, h] = [20.6, -4.6, 12.4, 16, floors * 3.4 + 0.4];
  kit.box([x, 0, z], [w + 2, 0.1, d + 2], 'concrete', { open: 1.6 });
  panels(kit, [x, 0, z], [w, h, d], 'gloss');
  for (let floor = 0; floor < floors; floor++) {
    kit.windows(x - w / 2 + 0.6, x + w / 2 - 0.6, 0.9 + floor * 3.4, z + d / 2 + 0.05, 2.1, 1.5);
    if (floor > 0)
      for (let k = -w / 2 + 0.8; k < w / 2; k += 1.4)
        if ((k * 5 + floor) % 3 > 0.8)
          kit.box([x + k, 0.7 + floor * 3.4, z + d / 2 + 0.2], [0.5, 2.5, 0.12], 'wood');
  }
  roofThings(kit, h + 0.5, w, d, x, z);
  for (let k = -1; k < 2; k++)
    kit.tilted([x + k * 3.4, h + 1.2, z + 4.6], [3, 0.1, 2.6], 'cell', 0.45);
  for (let k = -5; k <= 5; k += 1.4) kit.bush([x + k, 0, z + d / 2 + 1], 0.55, 'leaf');
};

/** How many pictures of growth a building site has. */
export const STAGES = 5;

/** Steel frame, floors and a crane. More of it stands with every stage, from 1 to STAGES. */
function site(stage: number): Kit {
  const kit = new Kit().slab(34, 24);
  const [w, d, floor] = [22, 14, 3];
  const floors = Math.max(1, Math.min(3, stage));
  for (let level = 0; level < floors; level++) {
    const y = level * floor;
    for (let x = 0; x <= 4; x++)
      for (let z = 0; z <= 2; z++)
        kit.box([(x / 4 - 0.5) * w, y, (z / 2 - 0.5) * d - 2], [0.3, floor, 0.3], 'steel');
    for (let z = 0; z <= 2; z++)
      kit.box([0, y + floor - 0.3, (z / 2 - 0.5) * d - 2], [w, 0.3, 0.2], 'steel');
    for (let x = 0; x <= 4; x++)
      kit.box([(x / 4 - 0.5) * w, y + floor - 0.3, -2], [0.2, 0.3, d], 'steel');
    if (level + 1 < stage)
      kit.box([0, y + floor, -2], [w + 0.4, 0.22, d + 0.4], 'concrete', { open: 0.8 });
  }
  // Walls follow once the frame stands.
  if (stage > 3) kit.box([0, 0.2, -2], [w - 0.2, floor * 1.9, d - 0.2], 'concrete', { open: 0.7 });
  if (stage > 4) kit.windows(-10, 10, 1, 5.05, 1.6).windows(-10, 10, 4, 5.05, 1.6);
  // The crane.
  const [cx, cz, high] = [15, -6, 21];
  for (const [x, z] of [
    [-0.6, -0.6],
    [0.6, -0.6],
    [-0.6, 0.6],
    [0.6, 0.6],
  ] as const)
    kit.box([cx + x, 0, cz + z], [0.16, high, 0.16], 'yellow');
  for (let y = 1; y < high; y += 1.6) kit.box([cx, y, cz], [1.3, 0.1, 1.3], 'yellow');
  kit
    .box([cx - 8, high, cz], [28, 0.5, 0.6], 'yellow')
    .box([cx + 6, high - 1.2, cz], [2.4, 1.6, 1.3], 'concrete');
  kit
    .box([cx, high - 2, cz + 1], [1.3, 1.8, 1.3], 'white')
    .box([cx - 12, 9, cz], [0.05, high - 9, 0.05], 'dark');
  // What lies around.
  for (const [x, z] of [
    [-14, 8],
    [-11.6, 8.4],
    [12, 8],
  ] as const)
    kit.box([x, 0.06, z], [1.9, 0.9, 1.1], 'wood');
  kit.box([4, 0.06, 9], [7, 0.4, 0.8], 'steel');
  return kit;
}

const made = new Map<string, Mesh>();
function once(name: string, make: () => Kit): Mesh {
  let mesh = made.get(name);
  if (!mesh) made.set(name, (mesh = make().mesh(name)));
  // Copies share the shape and the material.
  return mesh.clone();
}

export const buildingSite = (stage: number): Mesh =>
  once(`site ${String(stage)}`, () => site(stage));

const build = (make: Maker, level: number) => {
  const kit = new Kit();
  make(kit, level);
  return kit;
};

/** Null for buildings that have a finished model. */
export function plainBuilding(kind: BuildingKind, level: number): Mesh | null {
  const make = MODELS[kind];
  return make ? once(`${kind} ${String(level)}`, () => build(make, level)) : null;
}

/** What the finished hall and office get with their second and third level. */
export function extension(kind: 'hall' | 'office', level: number): Mesh | null {
  if (level < 2) return null;
  const make = kind === 'hall' ? hallMore : officeMore;
  return once(`more ${kind} ${String(level)}`, () => build(make, level));
}

/** A piece of a building that moves, placed around the middle of its plot. */
export interface MovingPart {
  readonly kind: 'door' | 'shaker';
  readonly mesh: Mesh;
  readonly rest: Spot;
}
export function movingPart(kind: BuildingKind): MovingPart | null {
  if (kind !== 'tests' && kind !== 'warehouse') return null;
  const door = kind === 'warehouse';
  const { x, y, z } = door ? ROLLER : SHAKEN;
  const mesh = once(door ? 'roller' : 'shaken', door ? roller : shaken);
  mesh.position.set(x, y, z);
  return { kind: door ? 'door' : 'shaker', mesh, rest: [x, y, z] };
}

/** Where a building breathes out steam while people work in it, around the middle of its plot. */
export const CHIMNEYS: Readonly<Partial<Record<BuildingKind, Spot>>> = {
  lab: [-11.2, 11.4, -7],
  tests: [18.4, 6.6, 1.4],
  hall: [6, 11.5, -6],
};
