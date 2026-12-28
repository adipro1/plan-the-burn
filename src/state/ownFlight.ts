import { act } from '../game/company/engine.ts';
import { nextFlight, play } from '../game/company/company.ts';
import {
  type PhaseChoice,
  answerPhase,
  boardCrew,
  fireEngines,
  readFiring,
  readReport,
  rollOut,
  stepOf,
} from '../game/company/rocket/agency.ts';
import type { BuiltRocket, RocketReport } from '../game/company/rocket/hangar.ts';
import { readEscape, tryEscape } from '../game/company/rocket/capsule.ts';
import { comebackChoices } from '../game/company/rocket/comeback.ts';
import { crewChoices } from '../game/company/rocket/crewFlight.ts';
import { flyMeet } from '../game/company/rocket/meet.ts';
import { flyMoon } from '../game/company/rocket/moon.ts';
import { moonwalkChoices } from '../game/company/rocket/moonwalk.ts';
import type { Company, TestStrength } from '../game/company/state.ts';
import { launchOf, save, useAgency } from './agencyStore.ts';
import { useLand } from './landStore.ts';

/** Nothing of the flight counts yet. */
const BEFORE: ReadonlySet<string> = new Set(['morning', 'film']);

/** The agency, if nothing else has the land now. One launch at a time: the rented rocket keeps its day. */
function freeNow(): Company | null {
  const { company, title, ...state } = useAgency.getState();
  const { launchDay, after, result, own, firing, arrival } = state;
  if (!company || title !== null || company.rescue || company.capsule?.test) return null;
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
export function launchOwn(people: readonly string[] = []): boolean {
  const free = freeNow();
  if (!free) return false;
  // Who flies is written down first: loading the page again leads back to the same morning.
  const boarded = free.hangar?.rocket?.capsule ? act(free, boardCrew(people)) : null;
  if (boarded && !boarded.ok) {
    useAgency.setState({ why: boarded.why });
    return false;
  }
  const company = boarded?.company ?? free;
  const own = launchOf(company);
  if (typeof own === 'string') {
    useAgency.setState({ why: own });
    return false;
  }
  useAgency.setState({ company });
  save();
  useAgency.setState({
    own,
    screen: null,
    placing: null,
    why: null,
  });
  return true;
}

/** The morning is over: everybody is at the top, and the hatch is shut. */
export function endMorning(): void {
  const { own } = useAgency.getState();
  if (own?.step === 'morning') useAgency.setState({ own: { ...own, step: 'film' } });
}

/** The escape rocket is fired on the pad, with nobody in it. The film follows from the saved agency. */
export function tryEscapeOwn(job: string | null = null): boolean {
  const company = freeNow();
  if (!company) return false;
  const tried = act(company, tryEscape(job));
  if (!tried.ok) {
    useAgency.setState({ why: tried.why });
    return false;
  }
  useAgency.setState({ company: tried.company, screen: null, placing: null, why: null });
  save();
  return true;
}
export function closeEscape(): void {
  const { company } = useAgency.getState();
  const read = company && act(company, readEscape());
  if (read?.ok) useAgency.setState({ company: read.company });
  save();
}

/** The film is over, so the flight counts now. */
export function endOwnFilm(): void {
  const { own } = useAgency.getState();
  if (own?.step !== 'film') return;
  useAgency.setState({ company: own.after, own: { ...own, step: stepOf(own.report) } });
  save();
}

/**
 * The player's answer on the way home or beside another craft. It is saved before anybody sees what
 * comes of it. The scene goes on with the report that is returned: its phase knows the next choices,
 * and with the last answer the end.
 */
export function answerOwn(choice: PhaseChoice): RocketReport | null {
  const { own, company } = useAgency.getState();
  if (!company || !own || BEFORE.has(own.step) || own.step === 'result') return null;
  const answered = act(company, answerPhase(choice));
  const report = answered.ok && answered.company.hangar?.reports.at(-1);
  if (!answered.ok || !report) return null;
  useAgency.setState({ company: answered.company, own: { ...own, report } });
  save();
  return report;
}

/** A scene after the climb is over: the next one follows, or the card. Never with an open question. */
export function endOwnPhase(): void {
  const { own: before } = useAgency.getState();
  if (!before || BEFORE.has(before.step) || before.step === 'result') return;
  const { back, phase } = before.report;
  // A stage that burns up on its way leaves nobody anything to say.
  if (back?.end === null && comebackChoices(back.plan, back.choice) === null) answerOwn({});
  // Nor does a dummy, or whoever was pulled away from a broken rocket.
  else if (phase?.kind === 'crew' && !phase.end && !crewChoices(phase.plan, phase.choices))
    answerOwn('');
  const { own } = useAgency.getState();
  const step = own && stepOf(own.report);
  if (step && step !== before.step) useAgency.setState({ own: { ...own, step } });
}

/**
 * The scene could not be shown at all, for example because a file did not arrive. The crew does what
 * it would do without a word from the player, and the card tells what came of it.
 */
export function flyWithoutScene(): void {
  const step = useAgency.getState().own?.step;
  for (let i = 0; i < 30; i++) {
    const { own } = useAgency.getState();
    if (!own || stepOf(own.report) !== step) break;
    const choice = crewsChoice(own.report);
    if (choice === null || !answerOwn(choice)) return;
  }
  endOwnPhase();
}
function crewsChoice({ phase, back }: RocketReport): PhaseChoice | null {
  if (back?.end === null) {
    const question = comebackChoices(back.plan, back.choice);
    if (question?.ask === 'place') return { place: question.options[0]?.key ?? 'ship' };
    return question ? { end: 'land' } : {};
  }
  if (phase?.kind === 'moon') return flyMoon(phase.plan, phase.choices).next?.crew ?? null;
  if (phase?.kind === 'moonwalk') return moonwalkChoices(phase.plan, phase.choices)?.crew ?? null;
  if (phase?.kind === 'crew') return crewChoices(phase.plan, phase.choices)?.crew ?? null;
  if (phase?.kind === 'home') return phase.choice.way ? { line: 'wait' } : { way: 'middle' };
  return phase?.kind === 'meet' ? (flyMeet(phase.plan, phase.choices).next?.crew ?? null) : null;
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
