import { prepareMarsPhotos } from '../../../render/mars/sitePhoto.ts';

/** Nobody waits longer than this for the photos, ms. */
const PATIENCE = 4000;

/**
 * The photos of the landing places, taken before the film begins. The clock of the first question
 * runs from its first picture on, so an empty frame would cost the player time to look.
 */
export const photosTaken = (): Promise<void> =>
  Promise.race([
    prepareMarsPhotos().catch(console.error),
    new Promise<void>((late) => setTimeout(late, PATIENCE)),
  ]);
