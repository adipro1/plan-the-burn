import type { DriveState } from '../../../game/company/mars/drive.ts';
import { takePhoto } from '../../../render/mars/drive/photo.ts';
import { liveryOf } from '../../../render/rocket/livery.ts';
import { useAgency } from '../../../state/agencyStore.ts';

/** The picture that this order brought home, for the album. Null when it could not be made. */
export const drivePhoto = (state: DriveState, leg: number): Promise<string | null> =>
  takePhoto(state, leg, liveryOf(useAgency.getState().company ?? { name: 'Mission Horizon' }));
