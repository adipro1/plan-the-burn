import { create } from 'zustand';
import { canBeginRockets } from '../game/company/rocket/agency.ts';
import type { Company } from '../game/company/state.ts';
import { useAgency } from './agencyStore.ts';
import { OPEN_CHAPTERS } from './open.ts';

/** Whether chapter 2 waits for the player, who turns the page when it suits them. */
export const canTurnPage = (company: Company): boolean =>
  OPEN_CHAPTERS >= 2 && canBeginRockets(company);

/** The game in which the player has said "not yet". It is asked again after loading the page. */
const usePatience = create<{ game: number | null }>()(() => ({ game: null }));
export const notYet = (): void => usePatience.setState({ game: useAgency.getState().game });

/** Whether Toni speaks of the next chapter now instead of the next small thing. */
export function useOffer(company: Company): boolean {
  const game = useAgency((s) => s.game);
  const waits = usePatience((s) => s.game === game);
  return !waits && canTurnPage(company);
}
