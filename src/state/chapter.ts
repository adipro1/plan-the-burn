import { create } from 'zustand';
import { canBeginEuropa } from '../game/company/europa/agency.ts';
import { canBeginMars } from '../game/company/mars/agency.ts';
import { canBeginMoon } from '../game/company/moonway.ts';
import { canBeginRockets } from '../game/company/rocket/agency.ts';
import type { Company } from '../game/company/state.ts';
import { useAgency } from './agencyStore.ts';
import { OPEN_CHAPTERS } from './open.ts';

/** Whether the next chapter waits for the player, who turns the page when it suits them. */
export const canTurnPage = (company: Company): boolean =>
  (OPEN_CHAPTERS >= 2 && canBeginRockets(company)) ||
  (OPEN_CHAPTERS >= 3 && canBeginMoon(company)) ||
  (OPEN_CHAPTERS >= 4 && canBeginMars(company)) ||
  (OPEN_CHAPTERS >= 5 && canBeginEuropa(company));

/** The game in which the player has said "not yet". It is asked again after loading the page. */
const usePatience = create<{ game: number | null }>()(() => ({ game: null }));
export const notYet = (): void => usePatience.setState({ game: useAgency.getState().game });

/** Whether Toni speaks of the next chapter now instead of the next small thing. */
export function useOffer(company: Company): boolean {
  const game = useAgency((s) => s.game);
  const waits = usePatience((s) => s.game === game);
  return !waits && canTurnPage(company);
}
