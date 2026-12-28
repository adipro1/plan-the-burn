import type { BuildingKind } from '../../game/company/state.ts';
import { Kit, type Spot } from './Kit.ts';

/** Where the builders are while a finished building grows, around the middle of its plot, m. */
export interface WorksPlace {
  /** The middle of the new part and its size: to the right, to the front, wide, deep, high. */
  readonly at: readonly [x: number, z: number, w: number, d: number, h: number];
  /** The foot of the crane. */
  readonly crane: readonly [x: number, z: number];
  /** Where the material lies and people work. */
  readonly yard: readonly [x: number, z: number];
}

const PLACES: Readonly<Record<BuildingKind, WorksPlace>> = {
  hall: { at: [-19.6, -5.6, 10.6, 18, 16], crane: [-26.6, 7], yard: [-19, 11.5] },
  office: { at: [20.4, -4.4, 12, 14, 11], crane: [27.6, 6], yard: [19, 9] },
  lab: { at: [-21.2, -3.4, 8, 10, 14], crane: [-25, 6.5], yard: [-19, 8.6] },
  tests: { at: [20, -8.6, 9, 9, 13], crane: [25.5, -1], yard: [23, 6] },
  warehouse: { at: [0, -14.6, 32, 5, 16], crane: [-21.6, -8], yard: [-20.4, 3] },
  control: { at: [-19, -4, 8, 8, 16], crane: [-25.4, 3], yard: [-19, 6.4] },
  station: { at: [-15, -8, 7, 7, 9], crane: [-21, -1], yard: [-17, 9.5] },
  pad: { at: [0, 0, 10, 10, 10], crane: [8, 8], yard: [0, 9] },
};

/** At the third step the old new part stands already, so the builders work around and over it. */
export function worksPlace(kind: BuildingKind, level: number): WorksPlace {
  const place = PLACES[kind];
  if (level < 2) return place;
  const [x, z, w, d, h] = place.at;
  return { ...place, at: [x, z, w + 3, d + 3, h + 6] };
}

/** How high the crane is once it stands, m. */
const craneHigh = (h: number) => h + 9;

/** The builders' work has so many pictures: the crane is put up, then the new part grows. */
export const WORK_STEPS = 4;
const GROWN = [0.34, 0.56, 0.78, 1] as const;
const MAST = [0.5, 0.86, 0.94, 1] as const;
const at = (list: typeof GROWN | typeof MAST, step: number) =>
  list[Math.min(WORK_STEPS, Math.max(1, step)) - 1] ?? 1;

/** The mast of a crane, in yellow bars. */
export function mast(kit: Kit, cx: number, cz: number, high: number): void {
  kit.box([cx, 0, cz], [3.4, 0.8, 3.4], 'concrete');
  for (const [a, b] of CORNERS)
    kit.box([cx + a * 0.55, 0.8, cz + b * 0.55], [0.14, high - 0.8, 0.14], 'yellow');
  for (let y = 1, k = 0; y < high - 1.2; y += 1.5, k++)
    for (const side of [-0.55, 0.55]) {
      const turn = k % 2 ? 1 : -1;
      kit.beam(
        [cx - 0.55 * turn, y, cz + side],
        [cx + 0.55 * turn, y + 1.5, cz + side],
        0.08,
        'yellow',
        4,
      );
      kit.beam(
        [cx + side, y, cz - 0.55 * turn],
        [cx + side, y + 1.5, cz + 0.55 * turn],
        0.08,
        'yellow',
        4,
      );
    }
}

/** Scaffolding with nets around a concrete core, the mast of the crane, and what builders need. */
export function works(kind: BuildingKind, level: number, step: number): Kit {
  const {
    at: [x, z, w, d, h],
    crane: [cx, cz],
    yard: [yx, yz],
  } = worksPlace(kind, level);
  const kit = new Kit();
  kit.box([x, 0, z], [w + 3, 0.09, d + 3], 'gravel', { open: 1.3 });
  // The core, with bars of steel that wait for the next storey.
  const [cw, cd, core] = [w - 2.6, d - 2.6, h * 0.66 * at(GROWN, step)];
  if (level < 2) {
    kit.box([x, 0, z], [cw, core, cd], 'concrete', { open: 0.85 });
    for (let y = 2.9; y < core; y += 3.1)
      kit.box([x, y, z], [cw + 0.4, 0.28, cd + 0.4], 'stone', { open: 0.9 });
    for (let k = -cw / 2 + 0.3; k < cw / 2; k += 0.8)
      for (const side of [-1, 1])
        kit.beam(
          [x + k, core, z + (side * cd) / 2],
          [x + k, core + 1.3 + (Math.abs(k * 3.1) % 0.6), z + (side * cd) / 2],
          0.07,
          'orange',
          4,
        );
  }
  // Scaffolding on the three sides that can be seen: posts, planks, a rail, braces and nets.
  const lift = 2.1;
  const lifts = Math.max(1, Math.round(((h * 0.86) / lift) * at(GROWN, step)));
  const sides: readonly (readonly [Spot, Spot])[] = [
    [
      [x - w / 2, 0, z + d / 2],
      [x + w / 2, 0, z + d / 2],
    ],
    [
      [x - w / 2, 0, z - d / 2],
      [x - w / 2, 0, z + d / 2],
    ],
    [
      [x + w / 2, 0, z - d / 2],
      [x + w / 2, 0, z + d / 2],
    ],
  ];
  sides.forEach(([a, b], side) => {
    const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const bays = Math.max(2, Math.round(long / 2.6));
    const [ux, uz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long];
    // Away from the building.
    const [ox, oz] = side === 0 ? [0, 1] : side === 1 ? [-1, 0] : [1, 0];
    const spot = (along: number, up: number, out: number): Spot => [
      a[0] + ux * along + ox * out,
      up,
      a[2] + uz * along + oz * out,
    ];
    const top = lifts * lift + 1;
    for (let i = 0; i <= bays; i++)
      for (const out of [0, 1.1])
        kit.beam(
          spot((i / bays) * long, 0, out),
          spot((i / bays) * long, top, out),
          0.09,
          'steel',
          4,
        );
    for (let j = 1; j <= lifts; j++) {
      const [mx, , mz] = spot(long / 2, 0, 0.55);
      const size: Spot = side === 0 ? [long + 1, 0.09, 1] : [1, 0.09, long + 1];
      kit.box([mx, j * lift, mz], size, j % 2 ? 'wood' : 'plank');
      for (const up of [0.55, 1.05])
        kit.beam(spot(0, j * lift + up, 1.1), spot(long, j * lift + up, 1.1), 0.06, 'steel', 4);
    }
    for (let j = 0; j < lifts; j++)
      for (let i = 0; i < bays; i++) {
        const [from, to] = [(i / bays) * long, ((i + 1) / bays) * long];
        const chance = (i * 7 + j * 5 + side * 3) % 9;
        if (chance === 1 || chance === 6)
          kit.beam(spot(from, j * lift, 1.12), spot(to, (j + 1) * lift, 1.12), 0.06, 'yellow', 4);
        // Nets hang on some of the bays, so that nothing falls down.
        if (chance < 3) continue;
        const [nx, , nz] = spot((from + to) / 2, 0, 1.18);
        const net: Spot =
          side === 0 ? [to - from - 0.1, lift - 0.1, 0.03] : [0.03, lift - 0.1, to - from - 0.1];
        kit.box([nx, j * lift + 0.08, nz], net, 'net', { open: 0.9 });
      }
  });
  mast(kit, cx, cz, craneHigh(h) * at(MAST, step));
  // Boards, steel, a mixer, and a cabin with coffee in it.
  for (let k = 0; k < 5; k++)
    kit.box([yx - 3.2, 0.09 + k * 0.2, yz], [2.6, 0.15, 1.1], k % 2 ? 'plank' : 'wood');
  for (let k = 0; k < 6; k++)
    kit.tube([yx, 0.2 + (k % 2) * 0.2, yz - 0.5 + k * 0.17], 0.09, 4.4, 'steel', {
      lying: 'x',
      sides: 6,
    });
  kit.at(yx + 3.6, yz, 0.5);
  kit
    .tilted([0, 1.25, 0], [1.25, 1.25, 1.35], 'orange', 0.5)
    .tube([0, 1.5, 0.45], 0.42, 0.5, 'dark');
  kit.box([0, 0, 0], [1.3, 0.12, 0.9], 'dark');
  for (const side of [-0.7, 0.7]) kit.box([side, 0, 0], [0.1, 1.4, 0.5], 'dark');
  kit.at(0, 0);
  for (let k = -3; k <= 3; k++) {
    kit.box([yx + k * 2.1, 0.55, yz + 2.4], [1.9, 0.5, 0.08], k % 2 ? 'gloss' : 'red');
    for (const side of [-0.8, 0.8])
      kit.box([yx + k * 2.1 + side, 0, yz + 2.4], [0.09, 1.1, 0.3], 'dark');
  }
  return kit;
}

const CORNERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

/** The upper part of the crane, which turns: around the head of its mast. */
export function jib(): Kit {
  const kit = new Kit();
  const long = 21;
  const lamp = { open: 1.2 };
  kit.tube([0, -0.5, 0], 0.9, 0.5, 'dark').box([0.2, -2.3, 1.3], [1.5, 1.9, 1.3], 'white');
  kit
    .box([0.96, -1.6, 1.3], [0.06, 1, 1.1], 'glass')
    .box([0.2, -1.6, 1.96], [1.2, 1, 0.06], 'glass');
  // Two bars below, one above, and braces between them.
  for (const side of [-0.5, 0.5])
    kit.box([long / 2 - 3, 0.1, side], [long + 6, 0.16, 0.16], 'yellow', lamp);
  kit.box([long / 2, 1.2, 0], [long - 1, 0.14, 0.14], 'yellow', lamp);
  for (let x = 0.6; x < long - 1; x += 1.6)
    for (const side of [-0.5, 0.5]) {
      kit.beam([x, 0.2, side], [x + 0.8, 1.25, 0], 0.08, 'yellow', 4);
      kit.beam([x + 0.8, 1.25, 0], [x + 1.6, 0.2, side], 0.08, 'yellow', 4);
    }
  kit.beam([0, 0, 0], [0, 4.2, 0], 0.4, 'yellow', 4);
  for (const [to, up] of [
    [long * 0.72, 1.3],
    [-5.6, 0.3],
  ] as const)
    kit.beam([0, 4.2, 0], [to, up, 0], 0.07, 'dark', 4);
  for (const side of [-0.45, 0.45]) kit.box([-5.4, -1.1, side], [1.7, 1.5, 0.7], 'concrete');
  kit.ball([long - 0.6, 1.45, 0], 0.16, 'red', { sides: 8 });
  // The load: a steel beam on two ropes.
  const reach = 12.5;
  kit
    .box([reach, -0.2, 0], [1.2, 0.3, 1.2], 'dark')
    .beam([reach, -7, 0], [reach, 0, 0], 0.06, 'black', 4);
  kit.box([reach, -7.4, 0], [0.4, 0.5, 0.3], 'orange');
  for (const side of [-1.8, 1.8])
    kit.beam([reach, -7.3, 0], [reach + side, -8.8, 0], 0.05, 'black', 4);
  kit.box([reach, -9.2, 0], [5, 0.12, 0.34], 'red').box([reach, -8.84, 0], [5, 0.12, 0.34], 'red');
  return kit.box([reach, -9.1, 0], [5, 0.3, 0.12], 'red');
}

/** Where the moving part of the crane sits on its mast. */
export function jibAt(kind: BuildingKind, level: number, step: number): Spot | null {
  // At first there is only half a mast.
  if (step < 2) return null;
  const {
    at: [, , , , h],
    crane: [x, z],
  } = worksPlace(kind, level);
  return [x, craneHigh(h) * at(MAST, step), z];
}
