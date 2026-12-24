import { act } from '../game/company/engine.ts';
import { launchRocket } from '../game/company/rocket/agency.ts';
import { save, useAgency } from './agencyStore.ts';
import { useLand } from './landStore.ts';

/**
 * The player says go for a rocket of their own. All dice come from the saved agency, and the agency
 * of before the flight is saved first. So whoever loads the page again in the middle of the film
 * finds the rocket on its pad, and the same launch ends the same way.
 */
export function launchOwn(): boolean {
  const { company, title, launchDay, after, result, own } = useAgency.getState();
  if (!company || title !== null || own !== null) return false;
  // One launch at a time. The rented rocket keeps its day.
  if (launchDay !== null || after !== null || result !== null || company.rescue) return false;
  if (useLand.getState().mode !== 'land') return false;
  const flown = act(company, launchRocket());
  if (!flown.ok) {
    useAgency.setState({ why: flown.why });
    return false;
  }
  const report = flown.company.hangar?.reports.at(-1);
  if (!report) return false;
  save();
  useAgency.setState({
    own: { report, after: flown.company, step: 'film' },
    screen: null,
    placing: null,
    why: null,
  });
  return true;
}

/** The film is over, so the flight counts now. */
export function endOwnFilm(): void {
  const { own } = useAgency.getState();
  if (own?.step !== 'film') return;
  useAgency.setState({ company: own.after, own: { ...own, step: 'result' } });
  save();
}

/** The player has read the card. */
export function closeOwnResult(): void {
  if (useAgency.getState().own?.step === 'result') useAgency.setState({ own: null });
}
