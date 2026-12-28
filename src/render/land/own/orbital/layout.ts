import type { ModuleKey } from '../../../../data/company/orbital.ts';

/**
 * Where everything of the station is, m. It lies along x, the Earth is below, and all rooms stand in
 * one plane, so that the front can be taken away as from a doll's house.
 */
export type RoomKey = 'lab' | ModuleKey;
export interface Can {
  /** Along x, or upright along y. */
  readonly way: 'x' | 'y';
  /** The middle of its ends. */
  readonly at: readonly [number, number];
  readonly from: number;
  readonly to: number;
  /** Half its width outside and inside. */
  readonly r: number;
  readonly room: number;
}
export const CANS = {
  lab: { way: 'x', at: [0, 0], from: -1.9, to: 1.7, r: 1.05, room: 0.96 },
  living: { way: 'x', at: [0, 0], from: 3.3, to: 7.7, r: 1.26, room: 1.16 },
  greenhouse: { way: 'y', at: [8.75, 0], from: 1.42, to: 4.5, r: 1.12, room: 1.03 },
  cupola: { way: 'y', at: [8.75, 0], from: -2.35, to: -1.1, r: 0.98, room: 0.86 },
  dock: { way: 'x', at: [0, 0], from: 10.15, to: 12.5, r: 1.02, room: 0.93 },
} as const satisfies Partial<Record<RoomKey, Can>>;
/** The two round pieces to which everything docks: along x, and half their size. */
export const KNOTS = [
  { x: 2.45, r: 0.72 },
  { x: 8.75, r: 0.86 },
] as const;
/** The mast with the large wings, over the first knot. */
export const MAST = { x: 2.2, foot: 1.1, top: 4.75 } as const;
/** The plane of the cut. Everything nearer than this goes away. */
export const CUT = 0.3;
/** Where the ship of the crew hangs, and that of a guest. */
export const PORTS = { crew: -2.24, guest: 13.05 } as const;

/** The middle of each room, for the camera and for labels. */
export const MIDDLE: Readonly<Record<RoomKey, readonly [number, number]>> = {
  lab: [-0.1, 0],
  living: [5.5, 0],
  power: [MAST.x, 3.6],
  greenhouse: [8.75, 2.95],
  cupola: [8.75, -1.8],
  dock: [11.4, 0],
};
/** The right end of the whole thing. */
export const endOf = (modules: readonly ModuleKey[]): number =>
  modules.includes('dock') ? 13.05 : modules.includes('living') ? 9.7 : 3.1;
