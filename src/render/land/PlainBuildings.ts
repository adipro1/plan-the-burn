import { BoxGeometry, type Mesh, PlaneGeometry, SphereGeometry } from 'three';
import type { BuildingKind } from '../../game/company/state.ts';
import { Kit, type Spot, standing } from './Kit.ts';
import { hallMore, officeMore } from './Extensions.ts';
import { type Steps } from './Ahead.ts';
import { WORK_STEPS, jib, jibAt, mast, works } from './Works.ts';
import { detail } from './far.ts';
import { upload } from './Upload.ts';
import { mark, observatory, panels, roofThings, roundGlass, solar } from './Walls.ts';

/**
 * The buildings that have no model from Blender. Each is put together from blocks, looks larger
 * with every level, and may have one piece that moves. x points right, z to the front.
 */
export type Maker = (kit: Kit, level: number) => void;

const lab: Maker = (kit, level) => {
  kit.slab(level === 1 ? 38 : 50, level === 1 ? 26 : 28);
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
  if (level < 3)
    for (const x of [13.6, 14.5, 15.4, 16.3]) kit.box([x, 0.06, 8.6], [0.06, 0.8, 1], 'steel');
  for (const [x, look] of level > 2
    ? []
    : ([
        [13.8, 'red'],
        [15.6, 'sky'],
      ] as const))
    bicycle(kit, x, 8.6, look);
  kit.at(0, 0);
  kit
    .box([-9, 0.4, 8.4], [2.2, 0.1, 0.55], 'wood')
    .box([-9, 0.72, 8.18], [2.2, 0.34, 0.08], 'wood');
  for (const x of [-9.8, -8.2]) kit.box([x, 0, 8.4], [0.1, 0.42, 0.5], 'dark');
  kit.box([-15.6, 0, 5.4], [1.2, 1.2, 0.9], 'green').box([-14.2, 0, 5.4], [1.2, 1.2, 0.9], 'sky');
  if (level > 1) {
    // A round house with the library in it, and the observatory on top.
    roundGlass(kit, [-19, 0, -3.4], 4.9, 14.8);
    observatory(kit, [-19, 14.8, -3.4], 4.5, 0.25);
    kit.box([-15.2, 0, -3.4], [3, h, 5], 'blue');
    for (let k = -4; k <= 4; k++)
      kit.bush([-19 + Math.sin(k * 0.36) * 6.2, 0, -3.4 + Math.cos(k * 0.36) * 6.2], 0.66, 'leaf');
    // Plants for the way to Mars grow on the roof, under a light all night.
    const [gx, gz, gw, gd] = [2.2, -3.6, 10.4, 6.4];
    kit.box([gx, roof, gz], [gw, 0.5, gd], 'white');
    for (const row of [-2, 0, 2])
      for (let k = -4.4; k <= 4.4; k += 0.88)
        kit.clump([gx + k, roof + 0.8, gz + row], 0.56, k % 1.7 > 0.4 ? 'leaf' : 'hedge', k);
    for (let k = -gw / 2; k <= gw / 2 + 0.01; k += gw / 8) {
      for (const side of [-1, 1]) {
        kit.beam(
          [gx + k, roof, gz + (side * gd) / 2],
          [gx + k, roof + 2.2, gz + (side * gd) / 2],
          0.12,
          'gloss',
          4,
        );
        kit.beam(
          [gx + k, roof + 2.2, gz + (side * gd) / 2],
          [gx + k, roof + 3.7, gz],
          0.12,
          'gloss',
          4,
        );
      }
    }
    for (const [up, out] of [
      [2.2, -1],
      [2.2, 1],
      [3.7, 0],
      [2.95, 0.5],
      [2.95, -0.5],
    ] as const)
      kit.box([gx, roof + up, gz + (out * gd) / 2], [gw, 0.12, 0.12], 'gloss');
    for (const row of [-1.6, 1.6])
      kit.box([gx, roof + 2.4, gz + row], [gw - 0.8, 0.07, 0.24], 'lamp');
    solar(kit, [-8.2, roof, -4.6], 7.6, 4.4);
  }
  if (level > 2) {
    // The house for the large experiments, on the other side.
    panels(kit, [19.4, 0, 6], [9, 8.4, 11], 'gloss');
    kit.windows(15.6, 23.2, 1.2, 11.55, 2.2).windows(15.6, 23.2, 4.9, 11.55, 2.2);
    kit.box([19.4, 7.2, 11.6], [9.1, 0.7, 0.14], 'green');
    kit.dish([19.4, 11.2, 5], 3.4, 0.8).tube([19.4, 8.9, 5.2], 0.5, 1.9, 'steel');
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
  kit.slab(level === 1 ? 42 : 50, 27);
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
  const [room0, room1] = [-0.6, level === 1 ? 17.4 : 8.6];
  const [roomX, roomW] = [(room0 + room1) / 2, room1 - room0];
  kit
    .box([roomX, 0, -6.6], [roomW, 0.5, 9], 'dark')
    .box([roomX, 0.5, -6.6], [roomW, 3.6, 9], 'white');
  kit.windows(0.4, level === 1 ? 11.4 : 5, 1.3, -2.05, 2).door([room1 - 2.6, 0.06, -2.05], 'blue');
  kit
    .box([roomX, 4.1, -6.6], [roomW + 0.6, 0.42, 9.6], 'dark')
    .box([roomX, 4.5, -6.6], [roomW - 0.4, 0.08, 8.6], 'roof');
  kit.cooler([4.4, 4.5, -7.4], 2.6, 2);
  if (level === 1) kit.cooler([8.4, 4.5, -7.4], 2.6, 2).cooler([12.6, 4.5, -7.4]);
  kit.rail([0.4, 4.5, -2.4], [room1 - 0.4, 4.5, -2.4]);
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
    // The great chamber: whole spacecraft are cooked and frozen in it without any air.
    const [cx, cz, cr, high] = [13.6, -7.4, 5.7, 14.5];
    kit.tube([cx, 0, cz], cr + 0.7, 0.9, 'concrete', { sides: 32 });
    kit.tube([cx, 0.9, cz], cr, high, 'gloss', { sides: 40 });
    kit.add(
      new SphereGeometry(cr, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2)
        .scale(1, 0.55, 1)
        .translate(cx, high + 0.9, cz),
      'gloss',
    );
    for (const up of [2.6, 5.4, 11, 13.4])
      kit.tube([cx, up, cz], cr + 0.14, 0.26, 'steel', { sides: 40 });
    kit.tube([cx, 7.9, cz], cr + 0.05, 1.3, 'blue', { sides: 40 });
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      kit.box(
        [cx + Math.cos(a) * (cr + 0.05), 0.9, cz + Math.sin(a) * (cr + 0.05)],
        [0.2, high, 0.2],
        'white',
      );
    }
    kit.tube([cx, high + 3.6, cz], 1.1, 0.9, 'steel').tube([cx, high + 4.5, cz], 1.4, 0.24, 'dark');
    // A walkway around its head, and stairs that wind up to it.
    const [out, floor] = [cr + 1.3, 12.2];
    const round = (a: number, y: number): Spot => [
      cx + Math.cos(a) * out,
      y,
      cz + Math.sin(a) * out,
    ];
    for (let k = 0; k < 20; k++) {
      const [a, b] = [(k / 20) * Math.PI * 2, ((k + 1) / 20) * Math.PI * 2];
      for (const up of [0, 0.55, 1.1])
        kit.beam(round(a, floor + up), round(b, floor + up), up ? 0.07 : 0.2, 'yellow', 5);
      kit.beam(round(a, floor), round(a, floor + 1.1), 0.07, 'yellow', 5);
      kit.beam(
        round(a, floor),
        [cx + Math.cos(a) * cr, floor - 1, cz + Math.sin(a) * cr],
        0.1,
        'steel',
        5,
      );
    }
    kit.tube([cx, floor - 0.06, cz], out, 0.08, 'steel', { sides: 28 });
    for (let k = 0; k < 44; k++) {
      const a = 0.35 + (k / 44) * 2.5;
      const step = 0.4 + (k / 44) * (floor - 0.4);
      kit.add(
        new BoxGeometry(1.2, 0.08, 0.36)
          .translate(cr + 0.7, 0, 0)
          .rotateY(-a)
          .translate(cx, step, cz),
        'steel',
      );
      if (k % 2 === 0) kit.beam(round(a, step), round(a, step + 1), 0.06, 'yellow', 5);
      if (k < 43)
        kit.beam(
          round(a, step + 1),
          round(a + 2.5 / 44, step + 1 + (floor - 0.4) / 44),
          0.07,
          'yellow',
          5,
        );
    }
    // Another storey on the hall for the noise test, with the mark of the agency.
    const top = h + 0.6;
    kit.box([x, top, z - 1.4], [w - 0.6, 5.6, d - 3.4], 'navy');
    kit.ribs(left + 0.6, right - 0.6, top + 0.2, front - 3.04, 5.2, 'blue', 0.7);
    kit.sideRibs(back + 0.4, front - 3.4, top + 0.2, left + 0.24, 5.2, 'blue', 0.7);
    kit.box([x, top + 5.6, z - 1.4], [w + 0.2, 0.45, d - 2.6], 'dark');
    kit.windows(left + 1.2, right - 6.4, top + 1.5, front - 2.92, 2.3);
    mark(kit, [right - 3.3, top + 2.9, front - 2.9], 1.15);
    roofThings(kit, top + 6.05, w - 0.4, d - 3.6, x, z - 1.4);
    for (const a of [-14.6, -12.8])
      kit.tube([a, top + 6, -8.4], 0.5, 3.4, 'steel').tube([a, top + 9.4, -8.4], 0.7, 0.24, 'dark');
  }
  if (level > 2) {
    // A tower where parachutes and landing legs are dropped.
    const [tx, tz, up] = [-21.4, -6, 21];
    kit
      .box([tx, 0, tz], [6, up, 8], 'white')
      .ribs(tx - 2.9, tx + 2.9, 0.5, tz + 4.04, up - 1, 'white', 0.6);
    kit.sideRibs(tz - 4, tz + 4, 0.5, tx - 3.02, up - 1, 'white', 0.6);
    kit.box([tx, up - 4, tz], [6.2, 2.6, 8.2], 'orange').box([tx, up, tz], [6.6, 0.4, 8.6], 'dark');
    kit
      .gate([tx, 0.06, tz + 4.1], 3.6, 6.4, 'orange')
      .windows(tx - 2.2, tx + 2.2, 12, tz + 4.1, 3.4, 1.1);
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

/** A high store without windows. Its wall is made of plates that fade from orange below to white. */
function store(kit: Kit, [x, y, z]: Spot, [w, h, d]: Spot): void {
  const fade = ['orange', 'yellow', 'sand', 'cream', 'gloss'] as const;
  const [columns, rows] = [Math.round(w / 1.4), Math.round(h / 1.35)];
  const plate = (i: number, j: number) => {
    // The same every time, but without a pattern that the eye could follow.
    const chance = Math.abs(Math.sin(i * 12.99 + j * 78.23) * 43758.5) % 1;
    const share = (j / (rows - 1)) * 8.4 - 4.1 + (chance - 0.5) * 2;
    return fade[Math.min(4, Math.max(0, Math.round(share)))] ?? 'gloss';
  };
  kit.box([x, y, z], [w, h, d], 'sheet');
  const wide = w / columns;
  const deep = d / 6;
  for (let j = 0; j < rows; j++) {
    const [middle, tall] = [y + ((j + 0.5) * h) / rows, h / rows - 0.08];
    // The low roof in front hides the lower ones.
    if (middle > 7)
      for (let i = 0; i < columns; i++)
        kit.add(
          new PlaneGeometry(wide - 0.08, tall).translate(
            x - w / 2 + (i + 0.5) * wide,
            middle,
            z + d / 2 + 0.06,
          ),
          plate(i, j),
        );
    for (let i = 0; i < 6; i++)
      for (const side of [-1, 1])
        kit.add(
          new PlaneGeometry(deep - 0.08, tall)
            .rotateY((side * Math.PI) / 2)
            .translate(x + side * (w / 2 + 0.06), middle, z - d / 2 + (i + 0.5) * deep),
          plate(i + side * 9, j),
        );
  }
  kit.box([x, y + h, z], [w + 0.5, 0.45, d + 0.5], 'dark');
  roofThings(kit, y + h + 0.45, w - 0.2, d - 0.2, x, z);
}

/** Long and low, with trucks backing up to its doors. */
const DOCKS = [-10, 0, 10] as const;
const warehouse: Maker = (kit, level) => {
  kit.slab(level === 1 ? 40 : 44, 29);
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
    // The high store behind: robots fetch every part from it. Its wall fades from orange to white.
    store(kit, [0, 0, -9.4], [33.6, level === 2 ? 17 : 19, 9.4]);
    // A crane that walks over the yard.
    for (const x of [-20, 20]) {
      for (const end of [5.8, 13])
        kit.beam([x, 0.5, end], [x, 7.8, 9.4 + (end - 9.4) * 0.35], 0.45, 'yellow', 4);
      kit.box([x, 0, 9.4], [0.8, 0.6, 9], 'dark').box([x, 3.8, 9.4], [0.3, 0.3, 4.8], 'yellow');
    }
    for (const side of [-0.7, 0.7]) kit.box([0, 7.6, 9.4 + side], [42, 1.1, 0.35], 'yellow');
    for (let x = -20; x <= 20; x += 2.5) kit.box([x, 7.8, 9.4], [0.16, 0.5, 1.2], 'yellow');
    kit
      .box([9, 8.7, 9.4], [2.6, 0.9, 2.2], 'orange')
      .box([-17.4, 5.5, 9.4], [2, 2.1, 1.9], 'white');
    kit.box([-17.4, 6.1, 10.38], [1.7, 1.1, 0.06], 'glass');
    for (const side of [-0.6, 0.6])
      kit.beam([9 + side, 5.6, 9.4], [9 + side, 8.7, 9.4], 0.07, 'black');
    kit.box([9, 5.3, 9.4], [2.6, 0.35, 1], 'yellow');
    kit.container([17.2, 5.14, 11.4], 'green', 5.4).container([-18, 0.06, 1.2], 'sky', 5);
  }
  if (level > 2) {
    // A second, higher one with the lift for the largest parts.
    store(kit, [11.6, 0, -8.8], [10.4, 25, 10.6]);
    mark(kit, [11.6, 21.6, -3.2], 1.6, 'navy');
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
  kit.slab(level === 1 ? 36 : 48, 26);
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
  if (level === 1) kit.cooler([-15, 0.06, -4], 2.4, 2, 1.6).cooler([-15, 0.06, -7], 2.4, 2, 1.6);
  if (level > 1) {
    // The tower: from up there they watch every launch with their own eyes.
    const [tx, tz, peak] = [-17.6, -3.4, 18.5];
    kit
      .tube([tx, 0, tz], 4, 4.4, 'white', { sides: 24 })
      .tube([tx, 4.4, tz], 4.3, 0.4, 'dark', { sides: 24 });
    kit.tube([tx, 0, tz], 2.7, peak, 'concrete', { top: 2.2, sides: 24 });
    for (const a of [0.35, 1.2, 2.05]) {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      kit.beam(
        [tx + c * 2.62, 4.8, tz + s * 2.62],
        [tx + c * 2.24, peak, tz + s * 2.24],
        0.34,
        'blue',
        4,
      );
    }
    for (let k = 0; k < 4; k++)
      kit.box([tx + 0.05, 6.4 + k * 3, tz + 2.42 - k * 0.07], [0.8, 1.7, 0.3], 'room', {
        open: 0.03,
        lamp: 0.26,
      });
    kit.lathe(
      [tx, peak, tz],
      [
        [2.2, -1.6],
        [4.6, 0],
        [4.6, 0.7],
        [0, 0.7],
      ],
      'white',
      24,
    );
    const cab = peak + 0.7;
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * Math.PI * 2;
      const pane = (r: number, out: number, wide: number, tall: number, up: number, deep: number) =>
        new BoxGeometry(wide, tall, deep)
          .rotateX(0.2)
          .translate(0, up, r + out)
          .rotateY(a)
          .translate(tx, cab, tz);
      kit.add(pane(4.2, 0, 1.75, 3.1, 1.5, 0.12), 'glass');
      if (k % 3) kit.add(pane(4.2, 0.03, 1.5, 1.7, 0.95, 0.1), 'room', { open: 0.03, lamp: 0.3 });
      kit.add(pane(4.2, 0.05, 0.13, 3.1, 1.5, 0.2).translate(0, 0, 0), 'white');
    }
    kit
      .tube([tx, cab + 2.95, tz], 5.2, 0.5, 'white', { sides: 24 })
      .tube([tx, cab + 3.45, tz], 4.9, 0.2, 'dark', { sides: 24 });
    kit.tube([tx, cab + 2.9, tz], 4.9, 0.06, 'lamp', { sides: 24 });
    for (let k = 0; k < 20; k++) {
      const [a, b] = [(k / 20) * Math.PI * 2, ((k + 1) / 20) * Math.PI * 2];
      const at = (angle: number, up: number): Spot => [
        tx + Math.cos(angle) * 4.7,
        cab + 3.65 + up,
        tz + Math.sin(angle) * 4.7,
      ];
      kit
        .beam(at(a, 0), at(a, 0.9), 0.06, 'steel', 5)
        .beam(at(a, 0.9), at(b, 0.9), 0.06, 'steel', 5);
    }
    kit.tube([tx, cab + 3.6, tz], 0.4, 1.5, 'steel').dish([tx, cab + 5.6, tz], 1.7, 0.9);
    kit
      .beam([tx - 2.6, cab + 3.6, tz], [tx - 2.6, cab + 9, tz], 0.12, 'white')
      .ball([tx - 2.6, cab + 9, tz], 0.2, 'red', { sides: 8 });
    // The bridge to the big room, and a radar under a white ball.
    kit
      .box([-13.4, 5.1, tz], [4.6, 2.9, 3], 'glass')
      .box([-13.4, 8, tz], [4.6, 0.3, 3.3], 'white')
      .box([-13.4, 4.8, tz], [4.6, 0.3, 3.3], 'white');
    for (const side of [-1.5, 0])
      kit.box([-13.9 + side, 5.2, tz + 1.5], [1.2, 2.6, 0.08], 'room', { open: 0.03, lamp: 0.24 });
    kit
      .tube([4.4, 9.86, -5.6], 2.6, 1.7, 'white')
      .ball([4.4, 13.8, -5.6], 3.6, 'gloss', { sides: 28 });
    for (const up of [-1.4, 0, 1.4])
      kit.tube([4.4, 13.8 + up, -5.6], Math.sqrt(3.6 ** 2 - up ** 2) + 0.03, 0.05, 'sheet', {
        sides: 28,
      });
  }
  if (level > 2) {
    // The room for the long flights, on the roof in front.
    kit
      .box([1.4, 9.86, 1.6], [22, 3.8, 6], 'white')
      .box([1.4, 13.6, 1.6], [22.8, 0.45, 6.8], 'dark');
    kit.windows(-8.6, 11.4, 10.7, 4.65, 2.4, 2);
    kit.box([1.4, 10.1, 4.66], [22, 0.3, 0.1], 'blue');
    solar(kit, [1.4, 14.05, 1.6], 20, 5);
    kit
      .tube([19.4, 0, -4], 1.7, 5.4, 'concrete')
      .tube([19.4, 5.4, -4], 1, 2, 'white')
      .dish([19.4, 9.2, -4.4], 5.4);
  }
};

const station: Maker = (kit, level) => {
  kit.slab(level === 1 ? 34 : 42, 26);
  kit.tube([4, 0, -2], 3, 3.6, 'concrete').tube([4, 3.6, -2], 1.7, 4.8, 'white', { top: 1.3 });
  kit.door([4, 0.06, 1], 'blue').rail([1.8, 3.6, 0.6], [6.2, 3.6, 0.6], 'yellow');
  kit.dish([4, 9.4, -2.6], 8.4).box([4, 7.6, -3.6], [2.6, 2.2, 2], 'sheet');
  kit.box([-10, 0, 3], [8, 3.4, 6], 'white').box([-10, 3.4, 3], [8.5, 0.4, 6.5], 'dark');
  kit.windows(-13, -8.4, 1.1, 6.05, 1.3).door([-7.2, 0.06, 6.02]).cooler([-11, 3.8, 2]);
  if (level > 1) {
    kit
      .tube([-13, 0, -7], 2.2, 4.4, 'concrete')
      .tube([-13, 4.4, -7], 1.3, 3.4, 'white', { top: 1 });
    kit.dish([-13, 8.8, -7.5], 6.2).box([-13, 7.4, -8.2], [2, 1.8, 1.6], 'sheet');
    kit
      .tube([15.6, 0, 7.6], 2.4, 1.6, 'concrete')
      .ball([15.6, 4.2, 7.6], 3.2, 'gloss', { sides: 26 });
  }
  if (level > 2) {
    kit
      .tube([14.4, 0, -8], 1.6, 3, 'concrete')
      .tube([14.4, 3, -8], 0.9, 2, 'white')
      .dish([14.4, 6, -8.4], 4);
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

/** The head of the crane beside a new building, around the middle of its plot, m. */
const SITE_CRANE = [19.5, 21, 3] as const;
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
  if (stage > 1) mast(kit, SITE_CRANE[0], SITE_CRANE[2], SITE_CRANE[1]);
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

/** Makes the same in small steps, before it is needed. */
function* soon([name, make]: Recipe): Steps {
  if (made.has(name)) return;
  const shape = yield* make().steps();
  if (detail.worth(shape)) yield* detail.prepare(shape);
  // Somebody may have needed it at once in the meantime.
  if (made.has(name)) return;
  made.set(name, standing(shape, name));
  upload.add(shape);
}

/** The name of a model, and how it is made. */
type Recipe = readonly [name: string, make: () => Kit];

const siteRecipe = (stage: number): Recipe => [`site ${String(stage)}`, () => site(stage)];
export const buildingSite = (stage: number): Mesh => once(...siteRecipe(stage));

const build = (make: Maker, level: number) => {
  const kit = new Kit();
  make(kit, level);
  return kit;
};

/** Null for buildings that have a finished model. */
export function plainBuilding(kind: BuildingKind, level: number): Mesh | null {
  const recipe = plainRecipe(kind, level);
  return recipe && once(...recipe);
}
function plainRecipe(kind: BuildingKind, level: number): Recipe | null {
  const make = MODELS[kind];
  return make ? [`${kind} ${String(level)}`, () => build(make, level)] : null;
}

/** What the finished hall and office get with their second and third level. */
export function extension(kind: 'hall' | 'office', level: number): Mesh | null {
  return level < 2 ? null : once(...extensionRecipe(kind, level));
}
function extensionRecipe(kind: 'hall' | 'office', level: number): Recipe {
  const make = kind === 'hall' ? hallMore : officeMore;
  return [`more ${kind} ${String(level)}`, () => build(make, level)];
}

/** The builders' things around a finished building that grows, and the turning part of the crane. */
export function worksOf(
  kind: BuildingKind,
  level: number,
  step: number = WORK_STEPS,
): { site: Mesh; jib: Mesh | null } {
  const yard = once(...worksRecipe(kind, level, step));
  return { site: yard, jib: jibOn(jibAt(kind, level, step)) };
}

const worksRecipe = (kind: BuildingKind, level: number, step: number): Recipe => [
  `works ${kind} ${String(level)} ${String(step)}`,
  () => works(kind, level, step),
];

function jibOn(at: Spot | null): Mesh | null {
  if (!at) return null;
  const turning = once(...JIB);
  // It turns all the time, and shadows are drawn only when something has changed.
  turning.castShadow = false;
  turning.position.set(...at);
  return turning;
}
/** The crane beside a new building, as soon as there is one. */
export const siteJib = (stage: number): Mesh | null => jibOn(stage > 1 ? SITE_CRANE : null);

const JIB: Recipe = ['jib', jib];
const DOOR: Recipe = ['roller', roller];
const TABLE: Recipe = ['shaken', shaken];

/** The first picture of the works is seen as soon as the player asks for a larger building. */
export function* prepareWorks(kind: BuildingKind, level: number): Steps {
  yield* soon(JIB);
  yield* soon(worksRecipe(kind, level, 1));
}

/** Makes the pictures of the works, and what the builders will have finished, before it is seen. */
export function* prepareLevel(kind: BuildingKind, level: number): Steps {
  yield* soon(JIB);
  // A new building has a site of its own.
  const steps = level > 1 ? WORK_STEPS : STAGES;
  for (let step = 1; step <= steps; step++)
    yield* soon(level > 1 ? worksRecipe(kind, level - 1, step) : siteRecipe(step));
  if (kind === 'warehouse') yield* soon(DOOR);
  if (kind === 'tests') yield* soon(TABLE);
  const own = kind === 'hall' || kind === 'office';
  const model = own ? (level > 1 ? extensionRecipe(kind, level) : null) : plainRecipe(kind, level);
  if (model) yield* soon(model);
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
  const mesh = once(...(door ? DOOR : TABLE));
  mesh.position.set(x, y, z);
  return { kind: door ? 'door' : 'shaker', mesh, rest: [x, y, z] };
}

/** Where a building breathes out steam while people work in it, around the middle of its plot. */
export function chimneyOf(kind: BuildingKind, level: number): Spot | null {
  if (kind === 'lab') return [-11.2, level === 1 ? 11.4 : 15.3, -7];
  if (kind === 'tests') return level === 1 ? [18.4, 6.6, 1.4] : [-13.7, 18.8, -8.4];
  return kind === 'hall' ? [6, 11.5, -6] : null;
}
