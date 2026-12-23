import type { Item, PartFunction } from './parts.ts';

/** A marked place on a body. A mirrored pair, such as two panels, counts as one spot. */
export interface Spot {
  readonly accepts: readonly PartFunction[];
  readonly mirrored?: true;
}
export interface BodyInfo extends Item {
  /** kg. More than this, with parts and fuel, and the frame would break at launch. */
  readonly limit: number;
  /** W for the simple computer and steering inside. */
  readonly uses: number;
  /** Working days of a solid small team to put together the empty body. */
  readonly work: number;
  readonly spots: Readonly<Record<string, Spot>>;
}

const smallSpots: BodyInfo['spots'] = {
  antenna: { accepts: ['radio'] },
  battery: { accepts: ['battery'] },
  panels: { accepts: ['panel'], mirrored: true },
  'instrument-1': { accepts: ['camera', 'receiver', 'grapple'] },
  'instrument-2': { accepts: ['camera', 'receiver', 'grapple'] },
  engine: { accepts: ['engine'] },
  tank: { accepts: ['tank'] },
  computer: { accepts: ['computer'] },
  guidance: { accepts: ['guidance'] },
  cover: { accepts: ['cover'] },
};

export const BODIES: Readonly<Record<string, BodyInfo>> = {
  'small-satellite': {
    mass: 45,
    price: 0.5,
    needs: null,
    faults: 0.35,
    limit: 180,
    uses: 8,
    work: 16,
    spots: smallSpots,
  },
  // Less empty weight means more fuel range, and the stiffer frame carries more.
  'small-satellite-light': {
    mass: 27,
    price: 0.68,
    needs: 'light-frame',
    faults: 0.35,
    limit: 220,
    uses: 8,
    work: 16,
    spots: smallSpots,
  },
};

/**
 * Every body has a simple computer and simple steering inside. They bring this many faults on
 * average, until a better part takes over their work.
 */
export const BUILT_IN: Readonly<Partial<Record<PartFunction, number>>> = {
  computer: 0.35,
  guidance: 0.3,
};
