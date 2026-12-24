import { create } from 'zustand';
import { BUILDINGS } from '../data/company/buildings.ts';
import { flyNext, nextFlight, play, startCompany } from '../game/company/company.ts';
import { act } from '../game/company/engine.ts';
import type { Change } from '../game/company/engine.ts';
import { answerTrouble, openCase, prepareFlight } from '../game/company/flightPlan.ts';
import { readSave, writeSave } from '../game/company/save.ts';
import { lessonOf, nextStep } from '../game/company/guide.ts';
import type {
  BuildingKind,
  Company,
  Difficulty,
  FlightReport,
  Notice,
} from '../game/company/state.ts';
import { useLand } from './landStore.ts';

export type Screen =
  | 'jobs'
  | 'craft'
  | 'people'
  | 'research'
  | 'store'
  | 'money'
  | 'settings'
  | 'build'
  | 'extras'
  | 'wall';
export type Speed = 4 | 12;
/** Days a second while the first satellite is made, so that nobody has to wait long for it. */
const LESSON_SPEED = 7;
/** The game is saved at most this often while time runs, ms. Writing takes a moment each time. */
const SAVE_REST = 2000;
const KEY = 'field-to-orbit';

interface AgencyState {
  /** Null until the player has started a game. */
  company: Company | null;
  /** A save was there but could not be read. */
  broken: boolean;
  /** The last notice that the player has seen. */
  seen: number;
  speed: Speed;
  running: boolean;
  /** The player has stopped the clock. Then only the player starts it again. */
  held: boolean;
  screen: Screen | null;
  /** The plot that the build screen is about. */
  plot: number | null;
  /** The building that waits for a click on a plot. */
  placing: BuildingKind | null;
  /** The contract that is being designed for. */
  designing: number | null;
  /** The craft on the test bench. */
  bench: number | null;
  /** Why the last action was not possible. */
  why: string | null;
  /** The craft whose rocket flies next. Time waits for the player's decision. */
  launchDay: number | null;
  /** The agency after the flight that the player is watching now. */
  after: Company | null;
  result: FlightReport | null;
}

export const useAgency = create<AgencyState>()(() => ({
  company: null,
  broken: false,
  seen: 0,
  speed: 4,
  running: false,
  held: false,
  screen: null,
  plot: null,
  placing: null,
  designing: null,
  bench: null,
  why: null,
  launchDay: null,
  after: null,
  result: null,
}));

const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    // Some browsers forbid storage. The game then works without saving.
    return null;
  }
};
const write = (text: string | null) => {
  try {
    if (text === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, text);
  } catch {
    // As above.
  }
};

export function loadAgency(): void {
  const text = read();
  const stored = readSave(text);
  if (stored) {
    const { company, seen } = stored;
    const flight = nextFlight(company);
    // Whoever left on the evening before a launch comes back to it.
    const launchDay = flight && company.day + 1 >= flight.day ? flight.craft : null;
    // Whoever left before the cause of a loss was found still finds the clues on the table.
    const last = company.reports.at(-1);
    const pending = last?.day === company.day && openCase(company, last.craft) !== null;
    useAgency.setState({ company, seen, launchDay, result: pending ? last : null });
  } else useAgency.setState({ broken: text !== null });
}

function save(): void {
  const { company, seen } = useAgency.getState();
  if (company) write(writeSave({ company, seen }));
  saved = performance.now();
  unsaved = false;
}

let saved = 0;
let unsaved = false;
function saveSoon(): void {
  unsaved = true;
  if (performance.now() - saved < SAVE_REST) return;
  flush();
}
function flush(): void {
  if (unsaved) save();
}
window.addEventListener('pagehide', flush);

export function newAgency(name: string, difficulty: Difficulty): void {
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
  const company = startCompany(name, difficulty, seed);
  useAgency.setState({ company, seen: company.nextId, broken: false, screen: null });
  save();
}

export function forgetAgency(): void {
  write(null);
  useAgency.setState({
    ...useAgency.getInitialState(),
    speed: useAgency.getState().speed,
  });
}

/** Does something if the rules allow it. Otherwise the reason is shown. */
export function doIt(change: Change): boolean {
  const { company } = useAgency.getState();
  if (!company) return false;
  const result = act(company, change);
  if (!result.ok) {
    useAgency.setState({ why: result.why });
    return false;
  }
  useAgency.setState({ company: result.company, why: null });
  save();
  return true;
}

/** Several actions that only make sense together. */
export const allOf =
  (...changes: readonly Change[]): Change =>
  (company) => {
    for (const change of changes) {
      const why = change(company);
      if (why !== null) return why;
    }
    return null;
  };

/** Flights, empty accounts and tests show themselves, and the guide speaks of finished things. */
const QUIET = ['money-gone', 'craft-ready', 'test-done', 'moment', 'moment-end'];
const isAlert = ({ stop, kind, values }: Notice) =>
  stop && !kind.startsWith('flight-') && !QUIET.includes(kind) && values['building'] !== 'hall';

/** Whether there is nothing for the player to do but wait. */
export const isWaiting = (company: Company): boolean => {
  const lesson = lessonOf(company);
  if (lesson) return lesson === 'works' || lesson === 'making' || lesson === 'rocket';
  const { kind } = nextStep(company);
  return kind === 'wait' || kind === 'free';
};

/**
 * Time runs while there is only waiting to do, and stops when something needs the player. Only
 * the change counts, so whoever starts the clock by hand keeps it running, and whoever stops it
 * finds it stopped after building or signing something.
 */
useAgency.subscribe(({ company, held }, { company: before }) => {
  if (!company || !before || company === before) return;
  const waiting = isWaiting(company);
  if (waiting !== isWaiting(before)) useAgency.setState({ running: waiting && !held });
});

/** The player starts or stops the clock. */
export const runTime = (running: boolean, more: Partial<AgencyState> = {}): void =>
  useAgency.setState({ running, held: !running, ...more });

/** The next thing that stopped the clock and that the player has not closed yet. */
export const alertOf = ({ company, seen }: AgencyState): Notice | null =>
  company?.notices.find((notice) => notice.id > seen && isAlert(notice)) ?? null;

export function closeAlert(notice: Notice): void {
  useAgency.setState({ seen: notice.id });
  save();
}

export function open(screen: Screen | null, more: Partial<AgencyState> = {}): void {
  useAgency.setState({
    screen,
    why: null,
    designing: null,
    bench: null,
    plot: null,
    placing: null,
    ...more,
  });
}

/** Whether time passes now. It waits while the player plans or has something to decide. */
export function isRunning(state: AgencyState): boolean {
  return (
    state.company !== null &&
    (lessonOf(state.company) ? isWaiting(state.company) : state.running) &&
    !state.company.rescue &&
    state.screen === null &&
    state.placing === null &&
    !state.company.crew?.moment &&
    !state.company.crew?.told &&
    state.launchDay === null &&
    state.after === null &&
    state.result === null &&
    alertOf(state) === null &&
    useLand.getState().mode === 'land'
  );
}

/** One day passes. */
export function passDay(): void {
  const { company } = useAgency.getState();
  if (!company) return;
  const flight = nextFlight(company);
  // The evening before a launch the clock stops, and the player chooses how to see it.
  if (flight && company.day + 1 >= flight.day) {
    useAgency.setState({ launchDay: flight.craft });
    return;
  }
  useAgency.setState({ company: play(company, company.day + 1) });
  saveSoon();
}

/**
 * All dice of the flight are thrown and saved before it begins, and every answer is saved when it
 * is given. So watching, skipping or loading again never changes the result. It counts only after
 * the player has seen the flight.
 */
export function beginFlight(watch: boolean): Company | null {
  const { company: before } = useAgency.getState();
  if (!before) return null;
  const flight = nextFlight(before);
  const ready = flight ? act(before, prepareFlight(flight.craft)) : null;
  const company = ready?.ok ? ready.company : before;
  const after = flyNext(company);
  if (!after) {
    // The month's end came first and emptied the bank. The flight waits until that is solved.
    if (flight) useAgency.setState({ company: play(company, flight.day), launchDay: null });
    return null;
  }
  useAgency.setState({ company, after });
  save();
  if (!watch) endFlight();
  return after;
}

/** The player's answer to trouble in flight. It is written down before anything else happens. */
export function answerFlight(answer: string): Company | null {
  const { company, launchDay } = useAgency.getState();
  const flight = company && nextFlight(company);
  if (!flight || launchDay === null) return null;
  const answered = act(company, answerTrouble(flight.craft, answer));
  if (!answered.ok) return null;
  const after = flyNext(answered.company);
  useAgency.setState({ company: answered.company, after });
  save();
  return after;
}

export function endFlight(): void {
  const { after } = useAgency.getState();
  if (!after) return;
  useAgency.setState({
    company: after,
    after: null,
    launchDay: null,
    result: after.reports.at(-1) ?? null,
  });
  save();
}

/** Lets days pass at the chosen speed. Returns a function that stops it. */
export function runClock(): () => void {
  let part = 0;
  let last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    const seconds = Math.min(0.5, (now - last) / 1000);
    last = now;
    const state = useAgency.getState();
    if (!isRunning(state) || document.hidden) {
      flush();
      part = 0;
      return;
    }
    const lesson = state.company !== null && lessonOf(state.company) !== null;
    part += seconds * (lesson ? LESSON_SPEED : state.speed);
    while (part >= 1 && isRunning(useAgency.getState())) {
      part -= 1;
      passDay();
    }
  }, 50);
  return () => clearInterval(timer);
}

/** Pictures of a building site, from 1 to 5, as the works go on. */
export function siteStage(company: Company, plot: number): number {
  const building = company.buildings.find((one) => one.plot === plot);
  if (!building?.works || building.level !== 0) return 0;
  const { days } = BUILDINGS[building.kind][building.works.level];
  const left = Math.max(0, building.works.ready - company.day);
  return Math.min(5, 1 + Math.floor((1 - left / days) * 5));
}
