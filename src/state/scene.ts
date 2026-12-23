import type { Slot } from '../data/parts.ts';
import type { Apsis } from '../game/plan.ts';

/**
 * The few things that the page and the 3D scene tell each other directly, every frame and
 * without React. The page does not load the 3D code for them.
 */

/** A place on a path near the pointer. */
export interface PathPoint {
  readonly time: number;
  /** Set when it is the highest or lowest point, or very near to it. */
  readonly at: Apsis | null;
  /** From the pointer, CSS pixels. */
  readonly away: number;
}

export const scene: {
  /**
   * The nearest place on the path to a point of the picture, CSS pixels. With a burn, only the
   * orbit on which that burn lies counts.
   */
  nearest: (x: number, y: number, burn: number | null) => PathPoint | null;
  /** The place in the craft under a point of the workshop. */
  slotAt: (x: number, y: number) => Slot | null;
} = { nearest: () => null, slotAt: () => null };

/** Where a new burn would go, while the pointer is near the path. Simulation time, s. */
export const ghost: { time: number | null } = { time: null };

/** Where the player stands in the workshop. The page changes it when the picture is dragged. */
export const workshopCamera = { turn: 0.5, up: 0.12, zoom: 1, touched: false };
/** Width of the panels that cover the picture on both sides, CSS pixels. */
export const sidePanels = { left: 0, right: 0 };
/** Called when a part drops into place. */
export const workshopSounds: { landed: () => void } = { landed: () => {} };
