import { act } from '../game/company/engine.ts';
import { nextFlight, play } from '../game/company/company.ts';
import { fireEngines, launchRocket, readReport, rollOut } from '../game/company/rocket/agency.ts';
import type { Company, TestStrength } from '../game/company/state.ts';
import { save, useAgency } from './agencyStore.ts';
import { useLand } from './landStore.ts';

/** The agency, if nothing else has the land now. One launch at a time: the rented rocket keeps its day. */
function freeNow(): Company | null {
  const { company, title, ...state } = useAgency.getState();
  const { launchDay, after, result, own, arrival } = state;
  if (!company || title !== null || company.rescue) return null;
  if ([launchDay, after, result, own, arrival].some((one) => one !== null)) return null;
  return useLand.getState().mode === 'land' ? company : null;
}

/**
 * The days on which the rocket is on its way. Everything else that happens in them happens too, and
 * its news waits on the land. Null when something has to be decided before the rocket arrives: a
 * launch on the next morning, an empty bank or a question from the crew.
 */
export function daysOnTheRoad(company: Company): Company | null {
  const until = company.hangar?.rocket?.until;
  if (company.hangar?.rocket?.stage !== 'rolling' || until == null) return null;
  let now = company;
  // The calendar stops after everything that wants to be told, so it takes several steps.
  for (let i = 0; i < 40; i++) {
    const flight = nextFlight(now);
    if (now.rescue || now.crew?.moment || (flight && flight.day <= until)) return null;
    if (now.hangar?.rocket?.stage === 'pad') return now;
    now = play(now, until);
  }
  return null;
}

/**
 * The player's rocket goes to its pad. The people walk along, and when it stands there the days
 * have passed. Until then the saved agency is the one from before, so loading the page again in the
 * middle leaves the rocket in the hall, and nothing is lost or counted twice.
 */
export function rollOutOwn(): boolean {
  const company = freeNow();
  if (!company) return false;
  const gone = act(company, rollOut());
  if (!gone.ok) {
    useAgency.setState({ why: gone.why });
    return false;
  }
  const quiet = { screen: null, placing: null, why: null, idle: false, skipKept: false };
  const arrival = daysOnTheRoad(gone.company);
  // With something in the way the calendar goes on day by day, and the rocket is on the road.
  if (arrival) useAgency.setState({ arrival, ...quiet });
  else useAgency.setState({ company: gone.company, ...quiet });
  save();
  return true;
}

/** Stand-in, replaced on joining: the firing without its film. The days go by on the land. */
export function fireOwn(how: TestStrength): boolean {
  const company = freeNow();
  if (!company) return false;
  const fired = act(company, fireEngines(how));
  if (!fired.ok) {
    useAgency.setState({ why: fired.why });
    return false;
  }
  useAgency.setState({ company: fired.company, screen: null, placing: null, why: null });
  save();
  return true;
}

/** It stands on its pad, and the days it took count now. */
export function endRollOut(): void {
  const { arrival } = useAgency.getState();
  if (!arrival) return;
  useAgency.setState({ company: arrival, arrival: null });
  save();
}

/**
 * The player says go for a rocket of their own. All dice come from the saved agency, and the agency
 * of before the flight is saved first. So whoever loads the page again in the middle of the film
 * finds the rocket on its pad, and the same launch ends the same way.
 */
export function launchOwn(): boolean {
  const company = freeNow();
  if (!company) return false;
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
  const { own, company } = useAgency.getState();
  if (own?.step !== 'result') return;
  const read = company && act(company, readReport());
  useAgency.setState({ own: null, ...(read?.ok && { company: read.company }) });
  save();
}
