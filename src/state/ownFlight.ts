import { act } from '../game/company/engine.ts';
import { nextFlight, play } from '../game/company/company.ts';
import {
  answerPhase,
  fireEngines,
  launchRocket,
  readFiring,
  readReport,
  rollOut,
} from '../game/company/rocket/agency.ts';
import type { BuiltRocket, RocketReport } from '../game/company/rocket/hangar.ts';
import type { HomeChoice } from '../game/company/rocket/home.ts';
import { type MeetChoice, flyMeet } from '../game/company/rocket/meet.ts';
import type { Company, TestStrength } from '../game/company/state.ts';
import { save, useAgency } from './agencyStore.ts';
import { useLand } from './landStore.ts';

/** The agency, if nothing else has the land now. One launch at a time: the rented rocket keeps its day. */
function freeNow(): Company | null {
  const { company, title, ...state } = useAgency.getState();
  const { launchDay, after, result, own, firing, arrival } = state;
  if (!company || title !== null || company.rescue) return null;
  if ([launchDay, after, result, own, firing, arrival].some((one) => one !== null)) return null;
  return useLand.getState().mode === 'land' ? company : null;
}

/** The days on which the rocket is on its way. */
export const daysOnTheRoad = (company: Company) => daysOf(company, 'rolling', 'pad');

/**
 * The days that the rocket needs for something. Everything else that happens in them happens too,
 * and its news waits on the land. Null when something has to be decided before that is over: a
 * launch on the next morning, an empty bank or a question from the crew.
 */
function daysOf(
  company: Company,
  from: BuiltRocket['stage'],
  to: BuiltRocket['stage'],
): Company | null {
  const until = company.hangar?.rocket?.until;
  if (company.hangar?.rocket?.stage !== from || until == null) return null;
  let now = company;
  // The calendar stops after everything that wants to be told, so it takes several steps.
  for (let i = 0; i < 40; i++) {
    const flight = nextFlight(now);
    if (now.rescue || now.crew?.moment || (flight && flight.day <= until)) return null;
    if (now.hangar?.rocket?.stage === to) return now;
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

/** It stands on its pad, and the days it took count now. */
export function endRollOut(): void {
  const { arrival } = useAgency.getState();
  if (!arrival) return;
  useAgency.setState({ company: arrival, arrival: null });
  save();
}

/**
 * The engines of the finished rocket are fired on the stand. All dice come from the saved agency, and
 * the agency of before is saved first, so loading the page again in the film changes nothing. When
 * the film is over, the days on the stand have passed too.
 */
export function fireOwn(how: TestStrength): boolean {
  const company = freeNow();
  if (!company) return false;
  const fired = act(company, fireEngines(how));
  const rocket = fired.ok && fired.company.hangar?.rocket;
  if (!fired.ok || !rocket) {
    if (!fired.ok) useAgency.setState({ why: fired.why });
    return false;
  }
  save();
  // With something in the way the calendar goes on day by day, and the rocket is on the stand.
  const after = daysOf(fired.company, 'firing', 'ready') ?? fired.company;
  useAgency.setState({
    firing: { rocket, after, step: 'film' },
    screen: null,
    placing: null,
    why: null,
    idle: false,
    skipKept: false,
  });
  return true;
}

/** The film is over, so the firing counts now. */
export function endFiringFilm(): void {
  const { firing } = useAgency.getState();
  if (firing?.step !== 'film') return;
  useAgency.setState({ company: firing.after, firing: { ...firing, step: 'result' } });
  save();
}

/** The player has read the card. */
export function closeFiring(): void {
  const { firing, company } = useAgency.getState();
  if (firing?.step !== 'result') return;
  const read = company && act(company, readFiring());
  useAgency.setState({ firing: null, ...(read?.ok && { company: read.company }) });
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
  const { phase } = own.report;
  const step = phase && phase.end === null ? phase.kind : 'result';
  useAgency.setState({ company: own.after, own: { ...own, step } });
  save();
}

/**
 * The player's answer on the way home or beside another craft. It is saved before anybody sees what
 * comes of it. The scene goes on with the report that is returned: its phase knows the next choices,
 * and with the last answer the end.
 */
export function answerOwn(choice: HomeChoice | MeetChoice): RocketReport | null {
  const { own, company } = useAgency.getState();
  if (!company || (own?.step !== 'home' && own?.step !== 'meet')) return null;
  const answered = act(company, answerPhase(choice));
  const report = answered.ok && answered.company.hangar?.reports.at(-1);
  if (!answered.ok || !report) return null;
  useAgency.setState({ company: answered.company, own: { ...own, report } });
  save();
  return report;
}

/** The scene after the climb is over, and its card comes. Never while a question is still open. */
export function endOwnPhase(): void {
  const { own } = useAgency.getState();
  if (own?.step !== 'home' && own?.step !== 'meet') return;
  if (own.report.phase?.end === null) return;
  useAgency.setState({ own: { ...own, step: 'result' } });
}

/**
 * The scene could not be shown at all, for example because a file did not arrive. The crew does what
 * it would do without a word from the player, and the card tells what came of it.
 */
export function flyWithoutScene(): void {
  for (let i = 0; i < 30 && useAgency.getState().own?.report.phase?.end === null; i++) {
    const choice = crewsChoice(useAgency.getState().own?.report.phase);
    if (choice === null || !answerOwn(choice)) return;
  }
  endOwnPhase();
}
function crewsChoice(phase: RocketReport['phase']): HomeChoice | MeetChoice | null {
  if (phase?.kind === 'home') return phase.choice.way ? { line: 'wait' } : { way: 'middle' };
  return (phase && flyMeet(phase.plan, phase.choices).next?.crew) ?? null;
}

/** The player has read the card. */
export function closeOwnResult(): void {
  const { own, company } = useAgency.getState();
  if (own?.step !== 'result') return;
  const read = company && act(company, readReport());
  // A satellite of the player's own was on board, and its card comes next.
  const { craft } = own.report;
  const result = company?.reports.findLast((one) => one.craft === craft) ?? null;
  useAgency.setState({
    own: null,
    ...(craft !== undefined && { result }),
    ...(read?.ok && { company: read.company }),
  });
  save();
}
