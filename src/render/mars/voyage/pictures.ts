import type { Texture } from 'three';
import { loadPicture } from '../../land/load.ts';
import { bakeTile } from '../../moon/bake.ts';
import { RocketKit } from '../../rocket/buildRocket.ts';

/** The pattern of small craters, and the map of Mars. */
export interface MarsPictures {
  readonly tile: Texture;
  readonly map: Texture;
  /** What every craft is made of. */
  readonly kit: RocketKit;
}
let kept: Promise<MarsPictures> | null = null;
/** Made once for all films. */
export const marsPictures = (): Promise<MarsPictures> =>
  (kept ??= Promise.all([
    bakeTile(),
    loadPicture('../mars/mars-2048', { color: true, flip: true, repeat: true }),
    RocketKit.load(),
  ]).then(([tile, map, kit]) => ({ tile, map, kit }))).catch((error: unknown) => {
    kept = null;
    throw error;
  });
