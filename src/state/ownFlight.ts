import { launchRocket } from '../game/company/rocket/agency.ts';
import { doIt } from './agencyStore.ts';

/** Stand-in, replaced on joining: the launch without its film. */
export function launchOwn(): void {
  doIt(launchRocket());
}
