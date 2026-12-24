import { BoxGeometry, SphereGeometry } from 'three';
import type { Kit, LookName, Spot } from './Kit.ts';

/** Pieces that several buildings share: walls, roofs, round towers. */
/** Things on a flat roof: air, pipes, a rail around it. */
export function roofThings(kit: Kit, y: number, w: number, d: number, x = 0, z = 0): void {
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
export function panels(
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

/** Rows of solar panels that lean to the south, each with its thin frame. */
export function solar(kit: Kit, [x, y, z]: Spot, w: number, d: number): void {
  const rows = Math.max(1, Math.round(d / 2.1));
  for (let i = 0; i < rows; i++) {
    const at = z - d / 2 + ((i + 0.5) * d) / rows;
    kit.tilted([x, y + 0.62, at], [w, 0.07, 1.6], 'steel', 0.42);
    kit.tilted([x, y + 0.67, at], [w - 0.12, 0.05, 1.5], 'cell', 0.42);
    for (let k = -w / 2 + 1.1; k < w / 2 - 0.3; k += 1.1)
      kit.tilted([x + k, y + 0.69, at], [0.04, 0.05, 1.5], 'steel', 0.42);
    for (const side of [-1, 1])
      kit.box([x + side * (w / 2 - 0.4), y, at - 0.5], [0.08, 0.9, 0.08], 'steel');
  }
}

/** A round tower of glass with posts between its panes. Some of the rooms behind have light. */
export function roundGlass(
  kit: Kit,
  [x, y, z]: Spot,
  r: number,
  h: number,
  { sides = 18, posts = 'white' as LookName, lit = 2 } = {},
): void {
  const wide = 2 * r * Math.tan(Math.PI / sides);
  const floors = Math.max(1, Math.round(h / 3.7));
  const high = h / floors;
  kit.tube([x, y, z], r - 0.12, h, 'glass', { sides });
  for (let k = 0; k < sides; k++) {
    const turn = ((k + 0.5) / sides) * Math.PI * 2;
    const place = (shape: BoxGeometry, out: number, up: number) =>
      shape
        .translate(0, up, r + out)
        .rotateY(turn)
        .translate(x, y, z);
    kit.add(place(new BoxGeometry(0.16, h, 0.42).translate(wide / 2, 0, 0), 0.02, h / 2), posts);
    for (let floor = 0; floor < floors; floor++) {
      if ((k * 5 + floor * 3) % 4 >= lit) continue;
      kit.add(
        place(new BoxGeometry(wide - 0.1, high - 0.7, 0.1), -0.02, (floor + 0.5) * high + 0.1),
        'room',
        { open: 0.03, lamp: 0.22 },
      );
    }
  }
  for (let floor = 0; floor <= floors; floor++)
    kit.tube([x, y + floor * high - 0.16, z], r + 0.16, 0.34, posts, { sides });
}

/** The dome of an observatory: white, with ribs, an open slit and the telescope behind it. */
export function observatory(kit: Kit, [x, y, z]: Spot, r: number, turn: number): void {
  kit.tube([x, y, z], r + 0.28, 0.5, 'dark', { sides: 28 }).tube([x, y + 0.5, z], r, 0.7, 'white', {
    sides: 28,
  });
  kit.dome([x, y + 1.2, z], r, 'gloss', 32);
  // The slit from the rim to the top, with a rail on both sides of it.
  const slit = (from: number, long: number, out: number, look: LookName) =>
    kit.add(
      new SphereGeometry(r + out, 4, 12, from, long, 0, 1.36)
        .rotateY(turn)
        .translate(x, y + 1.2, z),
      look,
    );
  slit(Math.PI / 2 - 0.22, 0.44, 0.05, 'black');
  slit(Math.PI / 2 - 0.29, 0.07, 0.14, 'steel');
  slit(Math.PI / 2 + 0.22, 0.07, 0.14, 'steel');
}

/** A sign that shows a planet with its ring, the mark of the agency, on a wall to the south. */
export function mark(kit: Kit, [x, y, z]: Spot, r: number, look: LookName = 'gloss'): void {
  kit.tube([x, y, z], r, 0.12, look, { lying: 'z', sides: 28 });
  const ring: Spot[] = Array.from({ length: 17 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const [u, v] = [Math.cos(a) * r * 1.65, Math.sin(a) * r * 0.42];
    return [x + u * 0.93 - v * 0.36, y + u * 0.36 + v * 0.93, z + 0.12];
  });
  kit.pipe(ring, r * 0.075, 'foil');
}

/** Bars of wood in front of a wall, as on the finished office. `y` is their lower end. */
export function slats(
  kit: Kit,
  [x, y, z]: Spot,
  long: number,
  h: number,
  along: 'x' | 'z',
  step = 0.34,
): void {
  for (let k = -long / 2 + step / 2; k < long / 2; k += step) {
    const look = Math.round(k * 7.3) % 3 === 0 ? 'plank' : 'wood';
    if (along === 'x') kit.box([x + k, y, z], [step * 0.62, h, 0.14], look);
    else kit.box([x, y, z + k], [0.14, h, step * 0.62], look);
  }
}
