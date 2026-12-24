import type { Kit } from './Kit.ts';
import type { Maker } from './PlainBuildings.ts';
import { mark, roofThings, roundGlass, slats, solar } from './Walls.ts';

/** What the finished hall and office get on their plots when they grow. x points right, z south. */

/** The tower for tall spacecraft, left of the hall and in its colours. */
export const hallMore: Maker = (kit, level) => {
  const [x, z, w, d] = [-19, -5.6, 11.6, 20];
  const h = level === 2 ? 20 : 27;
  const [left, right, front, back] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2];
  kit.box([x + 0.6, 0, z + 5], [w + 2.4, 0.1, d + 12], 'concrete', { open: 1.6 });
  for (let k = back; k < front + 10; k += 5)
    kit.box([x + 0.6, 0.1, k], [w + 2.4, 0.01, 0.07], 'stone', { open: 1.2 });
  // Grey sheet metal below, dark blue above, as on the hall.
  const seam = h - 6.4;
  kit
    .box([x, 0.1, z], [w, seam, d], 'sheet')
    .box([x, seam, z], [w + 0.1, h - seam, d + 0.1], 'navy');
  kit.ribs(left + 0.3, right - 0.2, 0.6, front + 0.04, seam - 0.7, 'sheet', 0.6);
  kit.sideRibs(back, front, 0.6, left - 0.03, seam - 0.7, 'sheet', 0.6);
  kit.sideRibs(back, front, 8, right + 0.03, seam - 8, 'sheet', 0.6);
  kit.ribs(left + 0.3, right - 0.2, seam + 0.3, front + 0.09, h - seam - 0.5, 'blue', 0.6);
  kit.sideRibs(back, front, seam + 0.3, left - 0.08, h - seam - 0.5, 'blue', 0.6);
  kit.sideRibs(back, front, seam + 0.3, right + 0.08, h - seam - 0.5, 'blue', 0.6);
  kit.box([x, seam - 0.16, z], [w + 0.4, 0.34, d + 0.4], 'yellow');
  // The high door: leaves that slide up one behind the other, each with a row of windows.
  const [leaves, high, wide] = [5, 2.5, 7.4];
  const door = x + 0.5;
  kit.box([door, 0.1, front + 0.1], [wide + 0.9, leaves * high + 0.6, 0.3], 'dark');
  for (let k = 0; k < leaves; k++) {
    const y = 0.16 + k * high;
    const z1 = front + 0.22 + (leaves - k) * 0.05;
    kit.box([door, y, z1], [wide, high - 0.12, 0.2], 'blue');
    for (let a = -wide / 2 + 0.5; a < wide / 2; a += 0.93)
      kit.box([door + a, y + 0.1, z1 + 0.1], [0.12, high - 0.32, 0.1], 'navy');
    if (k % 2 === 1)
      for (let a = -wide / 2 + 0.97; a < wide / 2 - 0.4; a += 0.93)
        kit.box([door + a, y + 1.1, z1 + 0.08], [0.62, 0.8, 0.08], 'room', {
          open: 0.03,
          lamp: 0.3,
        });
  }
  kit.posts(door, front + 1.3, wide + 1.6);
  for (const side of [-1, 1])
    kit.box(
      [door + side * (wide / 2 + 0.62), 0.1, front + 0.2],
      [0.34, leaves * high + 0.7, 0.4],
      'yellow',
    );
  kit.box([door, leaves * high + 0.9, front + 0.5], [wide + 1.6, 0.3, 1], 'dark');
  kit.box([door, leaves * high + 0.86, front + 0.6], [wide, 0.05, 0.4], 'lamp');
  // Stairs behind glass at the corner, with the light on all the way up.
  kit.box([left + 0.62, 0.3, front + 0.1], [1.1, seam - 0.8, 0.24], 'glass');
  for (let y = 0.7; y < seam - 2; y += 2.5)
    kit.box([left + 0.62, y, front + 0.14], [0.92, 1.9, 0.22], 'room', { open: 0.03, lamp: 0.3 });
  mark(kit, [x, h - 3.1, front + 0.16], 1.55);
  // The roof, with the end of the crane that lifts things up to it.
  kit
    .box([x, h, z], [w + 0.7, 0.5, d + 0.7], 'dark')
    .box([x, h + 0.5, z], [w - 0.3, 0.08, d - 0.3], 'roof');
  roofThings(kit, h + 0.5, w - 0.2, d - 0.2, x, z);
  kit
    .box([x, h + 1.2, front - 1], [0.7, 0.8, 8], 'yellow')
    .box([x, h + 0.5, front - 4], [2.6, 0.9, 0.7], 'yellow');
  kit
    .box([x, h + 0.5, front - 0.8], [2.6, 0.9, 0.7], 'yellow')
    .box([x, h + 0.7, front + 2], [1.1, 0.6, 1.3], 'orange');
  kit
    .beam([x, h - 2.4, front + 2], [x, h + 0.8, front + 2], 0.09, 'black')
    .box([x, h - 2.9, front + 2], [0.5, 0.6, 0.4], 'yellow');
  kit
    .beam([left + 1.2, h, back + 1.4], [left + 1.2, h + 6, back + 1.4], 0.16, 'white')
    .ball([left + 1.2, h + 6, back + 1.4], 0.22, 'red', { sides: 8 });
  // The way over to the hall.
  kit
    .box([-12.1, 0, z - 2], [2.6, 5.2, 9], 'navy')
    .box([-12.1, 5.2, z - 2], [2.8, 0.35, 9.4], 'dark');
  kit.box([-12.1, 1.4, z + 2.52], [1.7, 2.6, 0.1], 'room', { open: 0.03, lamp: 0.3 });
  if (level < 3) return;
  // From here the great rockets of the later chapters are looked after.
  roundGlass(kit, [left - 0.4, 0, back + 5], 2.4, h - 3, { sides: 12 });
  kit.tube([left - 0.4, h - 3, back + 5], 2.8, 0.4, 'dark');
  solar(kit, [x + 0.6, h + 0.5, back + 5], w - 3, 5.4);
};

/** A second house for the office: wood and glass like the first, with a bridge between them. */
export const officeMore: Maker = (kit, level) => {
  const [x, z, w, d] = [20.4, -4.4, 13.4, 16];
  const [left, right, front, back] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2];
  const ground = 3.8;
  const floors = level === 2 ? 2 : 4;
  const h = ground + floors * 3.7;
  kit.box([x - 1, 0, z + 1], [w + 5, 0.1, d + 6], 'concrete', { open: 1.6 });
  // Below, glass between white walls. Above, a box of wood that sticks out over it.
  kit.box([x, 0.1, z], [w - 1.2, ground, d - 1.6], 'white');
  kit
    .windows(left + 1.2, right - 3.4, 0.5, front - 0.72, 2.9, 1.6)
    .door([right - 2, 0.1, front - 0.76], 'dark');
  kit.box([x, ground, z], [w, h - ground, d], 'plank');
  kit
    .box([x, ground - 0.05, z], [w + 0.5, 0.35, d + 0.5], 'dark')
    .box([x, h, z], [w + 0.5, 0.5, d + 0.5], 'dark');
  for (const side of [left - 0.14, right + 0.14])
    slats(kit, [side, ground + 0.3, z], d, h - ground - 0.3, 'z');
  for (let floor = 0; floor < floors; floor++) {
    const y = ground + 0.62 + floor * 3.7;
    kit.windows(left + 0.5, right - 0.5, y, front + 0.03, 2.55, 1.55);
    // Every second floor has its bars of wood on the other side.
    const from = floor % 2 ? left + 0.4 : x + 1.2;
    slats(kit, [from + 2.5, ground + 0.3 + floor * 3.7, front + 0.32], 5, 3.4, 'x', 0.4);
    if (floor > 0) kit.box([x, ground + floor * 3.7, z], [w + 0.4, 0.3, d + 0.4], 'dark');
  }
  // The roof terrace, with a glass room, trees in tubs and the sun on the panels.
  const roof = h + 0.5;
  kit.box([x, roof, z], [w - 0.4, 0.1, d - 0.4], 'plank');
  kit
    .box([x + 1.6, roof, z - 3.6], [8.4, 2.9, 6.4], 'glass')
    .box([x + 1.6, roof + 2.9, z - 3.6], [9.8, 0.4, 7.8], 'white');
  for (let k = 0; k < 5; k++)
    if (k !== 2)
      kit.box([x - 1.7 + k * 1.65, roof + 0.2, z - 0.38], [1.45, 2.5, 0.06], 'room', {
        open: 0.04,
        lamp: 0.3,
      });
  for (let k = 0; k <= 5; k++)
    kit.box([x - 2.55 + k * 1.66, roof, z - 0.36], [0.12, 2.9, 0.14], 'white');
  solar(kit, [x + 1.6, roof + 3.3, z - 3.6], 9, 6.6);
  for (const [a, b] of [
    [left + 1.2, front - 1.3],
    [right - 1.2, front - 1.3],
    [left + 1.2, z - 1],
    [left + 1.2, back + 1.4],
  ] as const)
    kit
      .tube([a, roof, b], 0.62, 0.7, 'white')
      .tube([a, roof + 0.6, b], 0.08, 1, 'plank')
      .bush([a, roof + 1.2, b], 1.05, 'leaf');
  for (const a of [x - 1.4, x + 2])
    parasol(kit, a, roof + 0.1, front - 3, a > x ? 'yellow' : 'sky');
  kit.rail([left + 0.3, roof, front - 0.3], [right - 0.3, roof, front - 0.3], 'dark');
  kit.rail([left + 0.3, roof, back + 0.3], [left + 0.3, roof, front - 0.3], 'dark');
  kit.rail([right - 0.3, roof, back + 0.3], [right - 0.3, roof, front - 0.3], 'dark');
  // The stairs in a lantern of glass at the corner that everybody sees from the road.
  roundGlass(kit, [left - 0.6, 0.1, front - 1.2], 2.5, h + 1.4, { sides: 14, lit: 3 });
  kit.tube([left - 0.6, h + 1.5, front - 1.2], 3, 0.45, 'dark', { sides: 28 });
  // The bridge to the first house.
  const [from, to, bz] = [1.2, left + 0.2, -8.2];
  const [middle, long] = [(from + to) / 2, to - from];
  kit
    .box([middle, 4.05, bz], [long, 2.7, 2.8], 'glass')
    .box([middle, 3.7, bz], [long, 0.4, 3.2], 'dark')
    .box([middle, 6.75, bz], [long, 0.35, 3.2], 'dark');
  for (let k = 0; k < 7; k++) {
    kit.box([from + (k / 7) * long, 4.05, bz + 1.42], [0.12, 2.7, 0.14], 'dark');
    if (k % 3 !== 1)
      kit.box(
        [from + ((k + 0.5) / 7) * long, 4.2, bz + 1.4],
        [long / 7 - 0.2, 2.35, 0.08],
        'room',
        { open: 0.03, lamp: 0.24 },
      );
  }
  for (const side of [-1, 1])
    kit.beam([middle, 0, bz + side], [middle, 3.7, bz + side * 1.2], 0.3, 'dark');
  for (let k = 0; k < 8; k++)
    kit.bush([left + 3.4 + k * 1.15, 0, front + 0.7], 0.6, k % 3 ? 'leaf' : 'hedge');
  if (level > 2)
    kit.beam([right - 2, roof + 3.3, back + 2], [right - 2, roof + 10, back + 2], 0.16, 'white');
};

function parasol(kit: Kit, x: number, y: number, z: number, look: 'yellow' | 'sky'): void {
  kit.beam([x, y, z], [x, y + 2.3, z], 0.08, 'steel').cone([x, y + 2, z], 1.45, 0.55, look, 10);
  kit.tube([x, y + 0.7, z], 0.6, 0.06, 'white').tube([x, y, z], 0.07, 0.7, 'dark');
}
