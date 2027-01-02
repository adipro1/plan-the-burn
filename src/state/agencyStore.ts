import { isNew, learn, type Tip } from '../game/company/tips.ts';
import { create } from 'zustand';
import { BUILDINGS } from '../data/company/buildings.ts';
import { flyNext, nextFlight, play, startCompany } from '../game/company/company.ts';
import { SKIPS } from '../data/company/skips.ts';
import { act } from '../game/company/engine.ts';
import type { Change } from '../game/company/engine.ts';
import { answerTrouble, openCase, prepareFlight } from '../game/company/flightPlan.ts';
import { writeSave } from '../game/company/save.ts';
import {
  adWorth,
  canWait,
  giveSkips,
  holds,
  looksAtMars,
  notWorthTelling,
  stillComing,
  takeSkip,
  tooManyLetters,
  type Wait,
  waitNow,
} from '../game/company/skips.ts';
import { areasOf, isIdle, isWaiting, lessonOf } from '../game/company/guide.ts';
import {
  type FlightStep,
  launchRocket,
  stepOf,
  unreadReport,
} from '../game/company/rocket/agency.ts';
import { europaAsks } from '../game/company/europa/agency.ts';
import { marsAsks } from '../game/company/mars/agency.ts';
import { asksNow } from '../game/company/moonway.ts';
import { chapterOf } from '../game/company/rocket/hangar.ts';
import { stopsUnwatched, type Stop } from '../game/company/unwatched.ts';
import { awayText } from '../text/away.ts';
import type { BuiltRocket, RocketReport } from '../game/company/rocket/hangar.ts';
import type {
  BuildingKind,
  Company,
  Difficulty,
  FlightReport,
  Notice,
} from '../game/company/state.ts';
import { needsPlayer, optionsOf } from '../game/company/options.ts';
import { useLand } from './landStore.ts';
import {
  canKeep,
  claim,
  isOurs,
  keyOf,
  latestSlot,
  memoryShelf,
  readSlot,
  type Slot,
  SLOTS,
  takeOverOldGame,
  TEST_SLOT,
  writeAbout,
  writeSlot,
  type Written,
} from './slots.ts';

export type Screen =
  | 'journey'
  | 'jobs'
  | 'craft'
  | 'rocket'
  | 'astronauts'
  /** The own station above. */
  | 'station'
  /** The room with the map of the planets. */
  | 'mars'
  /** The room of the ship to Europa. */
  | 'europa'
  /** Who sits in the rocket on the pad. */
  | 'crew'
  /** The first pages of the next chapter. */
  | 'chapter'
  | 'people'
  | 'research'
  | 'store'
  | 'money'
  | 'settings'
  | 'build'
  | 'extras'
  | 'wall'
  | 'rocket';
/** What the Mars room is opened for. Without it, only the map is there. */
export type MarsCard = 'send' | 'bench' | 'yard' | 'letter' | 'plate' | 'album' | 'drive';
export type Speed = 2 | 5;
/** What the room of the ship is opened for. Without it, it shows what is next by itself. */
export type EuropaCard = 'draw' | 'letter' | 'album';
/** Days a second while the player sits beside the sleeping ship, and in its quiet week. */
const DOZE = { way: 45, tour: 9 } as const;
/** Days a second while the player skips a wait. */
const SKIP_SPEED = 45;
/**
 * Days that pass while nobody works and the player has something to do. Then the clock stops, so
 * that no agency gets poor without noticing. Whoever really wants to wait gets twice as long.
 */
const PATIENCE = 20;
/** Days a second while the first satellite is made, so that nobody has to wait long for it. */
const LESSON_SPEED = 7;
/** Browsers wake a hidden page once a minute. After more than this the computer was asleep, s. */
const LONGEST_NAP = 90;
/** Fewer days than this are not worth a word to somebody who comes back. */
const WORTH_TELLING = 5;
/** The game is saved at most this often while time runs, ms. Writing takes a moment each time. */
const SAVE_REST = 2000;
/** How often it is written down when a game was last played, ms. */
const TOUCH_REST = 60_000;
/** Remembers in this tab what is being played, so that loading the page again goes on with it. */
const PLAYING = 'field-to-orbit/playing';
/** This page, among others that may have the same game open. */
const TAB = crypto.randomUUID?.() ?? String(Math.random());

/** The pages of the title screen. While one is open, no game runs. */
export type TitlePage = 'home' | 'new' | 'saves' | 'settings' | 'dev';

/** The launch of an own rocket: the film first, and then what came of it. */
export interface OwnLaunch {
  readonly report: RocketReport;
  /** The agency after the flight. It counts when the film is over. */
  readonly after: Company;
  /** After the climb there may be a stage that comes back, and then a capsule or another craft. */
  readonly step: 'morning' | 'film' | FlightStep;
}

/** The flight of the rocket on the pad as it will be, or why it cannot fly. The same agency always has the same one. */
export function launchOf(company: Company): OwnLaunch | string {
  const flown = act(company, launchRocket());
  if (!flown.ok) return flown.why;
  const report = flown.company.hangar?.reports.at(-1);
  if (!report) return 'rocket-not-on-pad';
  // People, and a dummy, have a morning before it.
  return { report, after: flown.company, step: report.capsule ? 'morning' : 'film' };
}

/** The engines of an own rocket on the test stand: the film first, and then what was found. */
export interface OwnFiring {
  /** The rocket with its last firing. */
  readonly rocket: BuiltRocket;
  /** The agency after it. It counts when the film is over. */
  readonly after: Company;
  readonly step: 'film' | 'result';
}

interface AgencyState {
  /** The agency on the land. Behind the title it is the one that was played last. */
  company: Company | null;
  title: TitlePage | null;
  /** Where the game is saved, or where a new one will be. */
  slot: Slot | null;
  /** Goes up whenever another game comes onto the land. */
  game: number;
  /**
   * Whether saving works. `elsewhere`: the same game was opened in another tab. `moved`: it goes on
   * in a window of its own, where it can be saved.
   */
  saving: Written | 'elsewhere' | 'moved';
  /** The last notice that the player has seen. */
  seen: number;
  speed: Speed;
  running: boolean;
  /** The player has stopped the clock. Then only the player starts it again. */
  held: boolean;
  /** Whether time ran on the day on which something interrupted it. */
  ran: boolean;
  /** Time rushes to the end of the wait, at the latest until this day. */
  skipTo: number | null;
  /** What the running skip is for. The button and the card can go on naming it. */
  skipFor: Wait | null;
  /** The last skip was over much too soon, so it was given back. True until the player does something. */
  skipKept: boolean;
  /** News from a skip that is not worth a card. */
  passed: readonly number[];
  /** The last skip is used up, and the player can watch an advertisement for more. */
  advert: boolean;
  /** What happened while the player was in another tab. It is told until the next click. */
  away: { readonly days: number; readonly why: Stop | null } | null;
  /** The clock has stopped, because nobody had anything to do. */
  idle: boolean;
  screen: Screen | null;
  /** The card in the Mars room that somebody was sent to. */
  marsAt: MarsCard | null;
  /** The same for the room of the ship. */
  europaAt: EuropaCard | null;
  /** The player stays beside the sleeping ship, and the years rush by until it calls. Costs nothing. */
  doze: boolean;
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
  own: OwnLaunch | null;
  firing: OwnFiring | null;
  /** The agency as it will be when an own rocket stands on its pad. Its way there is shown now. */
  arrival: Company | null;
}

/** Where the browser keeps games, or null if it forbids that. Some throw as soon as it is mentioned. */
const cupboard = (() => {
  try {
    return canKeep(localStorage) ? localStorage : null;
  } catch {
    return null;
  }
})();
/** Without a cupboard the games are there until the page is closed, so everything else still works. */
export const shelf = cupboard ?? memoryShelf();
/** How writing really went: what only this page remembers is not saved. */
const honest = (written: Written): Written => (cupboard ? written : 'off');

export const useAgency = create<AgencyState>()(() => ({
  company: null,
  title: 'home',
  slot: null,
  game: 0,
  saving: honest('ok'),
  seen: 0,
  speed: 2,
  running: false,
  held: false,
  ran: false,
  skipTo: null,
  skipFor: null,
  skipKept: false,
  passed: [],
  advert: false,
  away: null,
  idle: false,
  screen: null,
  marsAt: null,
  europaAt: null,
  doze: false,
  plot: null,
  placing: null,
  designing: null,
  bench: null,
  why: null,
  launchDay: null,
  after: null,
  result: null,
  own: null,
  firing: null,
  arrival: null,
}));

const session = {
  read: () => {
    try {
      return (
        [...SLOTS, TEST_SLOT].find((slot) => String(slot) === sessionStorage.getItem(PLAYING)) ??
        null
      );
    } catch {
      return null;
    }
  },
  write: (slot: Slot | null) => {
    try {
      if (slot === null) sessionStorage.removeItem(PLAYING);
      else sessionStorage.setItem(PLAYING, String(slot));
    } catch {
      // Then the page starts with its title again.
    }
  },
};
/** Whoever loads the page again in the middle of a game goes on with it. Everybody else gets the title. */
export function loadAgency(): void {
  takeOverOldGame(shelf);
  const slot = session.read();
  if (slot === null || !playSlot(slot)) showTitle('home');
}

const nothing = () => {
  const { speed, game } = useAgency.getState();
  return { ...useAgency.getInitialState(), speed, game: game + 1 };
};

/** Shows the title over the land of the agency that was played last. */
export function showTitle(title: TitlePage, into: Slot | null = null): void {
  const { title: before, slot } = useAgency.getState();
  if (before === null) {
    flush();
    if (slot !== null && mayWrite()) touch(slot);
  }
  playing = null;
  session.write(null);
  // A new agency begins in an empty field.
  const latest = title === 'new' ? null : latestSlot(shelf);
  const state = latest === null ? null : readSlot(shelf, latest);
  const company = state?.kind === 'game' ? state.save.company : null;
  const known = useAgency.getState();
  // The land behind the title is not built anew when only the page changes.
  if (known.title !== null && JSON.stringify(known.company) === JSON.stringify(company))
    useAgency.setState({ title, slot: into ?? latest });
  else useAgency.setState({ ...nothing(), title, company, slot: into ?? latest });
}

/** Goes on with a saved game. False if there is none that can be read. */
export function playSlot(slot: Slot): boolean {
  const state = readSlot(shelf, slot);
  if (state.kind !== 'game') return false;
  const { company, seen } = state.save;
  const flight = nextFlight(company);
  // Whoever left on the evening before a launch comes back to it.
  const launchDay = flight && company.day + 1 >= flight.day ? flight.craft : null;
  // Whoever left before the cause of a loss was found still finds the clues on the table.
  const last = company.reports.at(-1);
  const pending = last?.day === company.day && openCase(company, last.craft) !== null;
  // And whoever left with the card of an own flight open finds the card again.
  const report = unreadReport(company);
  const { rocket } = company.hangar ?? {};
  // Somebody has said good morning already, and is on the way to the rocket.
  const boarded = !report && rocket?.stage === 'pad' && rocket.crew ? launchOf(company) : null;
  const own: OwnLaunch | null = report
    ? {
        report,
        after: company,
        // In the middle of the way home the player goes on with the next answer.
        step: stepOf(report),
      }
    : typeof boarded === 'string'
      ? null
      : boarded;
  // The card of a satellite that was on board comes after the one of its rocket.
  const result = pending && report?.craft !== last.craft ? last : null;
  // The same goes for the card of a firing.
  const fired = company.hangar?.rocket;
  const firing: OwnFiring | null = fired?.unread
    ? { rocket: fired, after: company, step: 'result' }
    : null;
  const known = useAgency.getState();
  // The land that already stands behind the title just goes on.
  const game =
    known.title !== null && JSON.stringify(known.company) === JSON.stringify(company)
      ? known.game
      : known.game + 1;
  useAgency.setState({
    ...nothing(),
    game,
    title: null,
    slot,
    company,
    seen,
    launchDay,
    result,
    own,
    firing,
  });
  begin(slot);
  return true;
}

/** The slot that this page has open, and whether the browser could write that down. */
let playing: { readonly slot: Slot; readonly claimed: boolean } | null = null;

function begin(slot: Slot): void {
  const claimed = claim(shelf, slot, TAB);
  playing = { slot, claimed: claimed === 'ok' };
  useAgency.setState({ saving: honest(claimed) });
  session.write(slot);
  touch(slot);
}

/** Whether the game still belongs to this page. The one that opened it last has it. */
function mayWrite(): boolean {
  if (!playing) return false;
  if (!playing.claimed || isOurs(shelf, playing.slot, TAB)) return true;
  if (useAgency.getState().saving !== 'elsewhere')
    useAgency.setState({ saving: 'elsewhere', running: false });
  return false;
}
window.addEventListener('storage', ({ key }) => {
  if (playing && (key === null || key === keyOf(playing.slot, 'tab'))) mayWrite();
});

export function save(): void {
  const { company, seen, saving } = useAgency.getState();
  saved = performance.now();
  unsaved = false;
  if (!company || !playing || saving === 'moved' || !mayWrite()) return;
  const written = honest(writeSlot(shelf, playing.slot, writeSave({ company, seen }), company.day));
  if (written !== saving) useAgency.setState({ saving: written });
  if (saved - touched > TOUCH_REST) touch(playing.slot);
}

let touched = 0;
function touch(slot: Slot): void {
  touched = performance.now();
  writeAbout(shelf, slot, { played: Date.now() });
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
// Whoever closes the page would lose everything, so the browser asks first.
window.addEventListener('beforeunload', (event) => {
  const { company, title, saving } = useAgency.getState();
  const lost = saving === 'off' || saving === 'full';
  if (lost && company && title === null && company.buildings.length > 0) event.preventDefault();
});

/** The game goes on in a window of its own. This page stands still, or goes on after all. */
export function moveAway(moved: boolean): void {
  if (moved) endSkip(false);
  useAgency.setState(moved ? { saving: 'moved', running: false } : { saving: honest('ok') });
}

/** A small picture of the land, for the list of saved games. */
export function keepPicture(picture: string): void {
  if (playing && mayWrite()) writeAbout(shelf, playing.slot, { picture });
}

/** The game as it is now, for a file. It also works when the browser cannot save. */
export function gameAsText(): string | null {
  const { company, seen } = useAgency.getState();
  return company && writeSave({ company, seen });
}

/** Starts a game in an empty slot. */
export function newAgency(name: string, difficulty: Difficulty): void {
  const { slot } = useAgency.getState();
  const free = slot !== null && readSlot(shelf, slot).kind === 'empty' ? slot : freeSlot();
  if (free === null) return showTitle('saves');
  const seed = crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
  const company = startCompany(name, difficulty, seed);
  useAgency.setState({
    ...nothing(),
    title: null,
    slot: free,
    company,
    seen: company.nextId,
  });
  begin(free);
  save();
  return undefined;
}

export const latestSlotNow = (): Slot | null => latestSlot(shelf);

export const freeSlot = (): Slot | null =>
  SLOTS.find((slot) => readSlot(shelf, slot).kind === 'empty') ?? null;

/** Does something if the rules allow it. Otherwise the reason is shown. */
export function doIt(change: Change): boolean {
  const { company } = useAgency.getState();
  if (!company) return false;
  const result = act(company, change);
  if (!result.ok) {
    useAgency.setState({ why: result.why });
    return false;
  }
  useAgency.setState({
    company:
      chapterOf(result.company) === chapterOf(company)
        ? result.company
        : knownBefore(result.company, areasOf(company)),
    why: null,
    idle: false,
    skipKept: false,
    away: null,
  });
  idleDays = 0;
  patience = PATIENCE;
  save();
  return true;
}

/** In a new chapter only that is marked as new which it brings. */
function knownBefore(company: Company, areas: readonly Tip[]): Company {
  const done = act(company, allOf(...areas.map(learn)));
  return done.ok ? done.company : company;
}

/** Notes that something has been explained. It is no action of the player, so nothing else changes. */
export function learnTip(tip: Tip): void {
  const { company } = useAgency.getState();
  if (!company || !isNew(company, tip)) return;
  const result = act(company, learn(tip));
  if (!result.ok) return;
  useAgency.setState({ company: result.company });
  save();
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
const QUIET = [
  'rocket-built',
  'rocket-fired',
  'rocket-on-pad',
  'rocket-fired',
  'money-gone',
  'craft-ready',
  'test-done',
  'moment',
  'moment-end',
  // Whoever wants to say something is at the door already.
  'astronaut-secret',
  // The Mars room opens by itself for these.
  'mars-call',
  'mars-there',
  'mars-picture',
  // So does the room of the ship.
  'europa-call',
  'europa-back',
];
const isAlert = ({ stop, kind, values }: Notice) =>
  stop &&
  !kind.startsWith('flight-') &&
  !QUIET.includes(kind) &&
  !(values['building'] === 'hall' && Number(values['level']) < 2);

/**
 * Time runs while there is only waiting to do, and stops when something needs the player. Only
 * the change counts, so whoever starts the clock by hand keeps it running, and whoever stops it
 * finds it stopped after building or signing something. While the rover drives, the picture comes
 * first, and whatever is finished at home waits for it.
 */
useAgency.subscribe(({ company, held }, { company: before }) => {
  if (!company || !before || company === before) return;
  const waiting = isWaiting(company);
  if (!waiting && looksAtMars(company)) return;
  if (waiting !== isWaiting(before)) useAgency.setState({ running: waiting && !held });
  // Time may run while there is a choice. When only one thing is left to do, it needs the player.
  else if (!waiting && optionsOf(company).length === 0 && optionsOf(before).length > 0)
    useAgency.setState({ running: false });
});

export { isWaiting };

/** The player starts or stops the clock. That also ends a skip, which is then used up. */
export const runTime = (running: boolean, more: Partial<AgencyState> = {}): void => {
  endSkip(false);
  useAgency.setState({
    running,
    held: !running,
    idle: false,
    skipKept: false,
    away: null,
    ...more,
  });
};

/**
 * A letter, some news or a small question is closed. Time goes on as it did before, unless the
 * player has stopped it, or the same day has brought something that only the player can do.
 */
export function goOn(): void {
  const { company, held, running, ran } = useAgency.getState();
  if (!company) return;
  const goes = running || isWaiting(company) || (ran && !needsPlayer(company));
  useAgency.setState({ running: goes && !held });
}

let skippedFrom = 0;
/** Whether the open advertisement has already brought its skips. */
let rewarded = false;

/**
 * Lets time rush to the end of the wait. Without a skip left, an advertisement is offered, but only
 * if the wait is long enough to be worth one.
 */
export function skipAhead(): void {
  const { company, skipTo } = useAgency.getState();
  if (!company || skipTo !== null || !isWaiting(company)) return;
  const wait = waitNow(company);
  if (!wait) return;
  const taken = act(company, takeSkip());
  if (!taken.ok) {
    if (!adWorth(company)) return;
    rewarded = false;
    useAgency.setState({ advert: true, screen: null });
    return;
  }
  skippedFrom = company.day;
  useAgency.setState({ company: taken.company });
  // Whatever comes a little later than planned still belongs to this skip.
  const days = Math.min(wait.days + SKIPS.late, SKIPS.days);
  runTime(true, { skipTo: company.day + days, skipFor: wait, screen: null });
  save();
}

/** Days that a skip has promised. The last day before a launch belongs to the launch. */
const promised = ({ days, kind }: Wait) => Math.min(days - (kind === 'rocket' ? 1 : 0), SKIPS.days);

/**
 * The rush is over. If something that nobody could know ended it long before the promised day, the
 * skip comes back.
 */
function endSkip(interrupted: boolean): void {
  const { company, skipTo, skipFor, seen, held, passed } = useAgency.getState();
  if (!company || skipTo === null) return;
  const alerts = company.notices.filter(
    (notice) => notice.id > seen && !passed.includes(notice.id) && isAlert(notice),
  );
  const days = company.day - skippedFrom;
  const whole = skipFor ? promised(skipFor) : 0;
  const skipKept =
    interrupted &&
    skipFor !== null &&
    stillComing(company, skipFor) &&
    days < whole &&
    (days <= SKIPS.tooShort || days < whole * SKIPS.fair);
  const next = [...passed, ...notWorthTelling(alerts)];
  useAgency.setState({
    skipTo: null,
    skipFor: null,
    skipKept,
    passed: next,
    seen: seenBeyond(company, seen, next),
    running: isWaiting(company) && !held,
  });
  if (skipKept) changeQuietly(giveSkips(1));
  else save();
}

/**
 * The last notice that is seen or not worth telling, without leaving out one that still has to be
 * told. Only this number is saved, so nothing comes back after loading the page again.
 */
function seenBeyond(company: Company, seen: number, passed: readonly number[]): number {
  let last = seen;
  const over = tooManyLetters(company);
  for (const notice of company.notices) {
    if (notice.id <= last) continue;
    if (passed.includes(notice.id) || over.has(notice.id)) last = notice.id;
    else if (isAlert(notice)) break;
  }
  return last;
}

/** An advertisement ran to its end. The skips are saved at once, whatever happens to the page now. */
export function rewardAdvert(): void {
  if (rewarded || !useAgency.getState().advert) return;
  rewarded = true;
  changeQuietly(giveSkips(SKIPS.perAd));
}

/** The dialog of the advertisement closes. After a whole one the first skip is used at once. */
export function endAdvert(watched: boolean): void {
  if (watched) rewardAdvert();
  useAgency.setState({ advert: false });
  if (watched) skipAhead();
}

/** A change that nobody has asked for with a click, so nothing has to answer. */
function changeQuietly(change: Change): void {
  const { company } = useAgency.getState();
  const done = company && act(company, change);
  if (!done?.ok) return;
  useAgency.setState({ company: done.company });
  save();
}

/** What the player has not closed yet, also if it has to wait. */
const unread = ({ company, seen, passed }: AgencyState): readonly Notice[] => {
  const news =
    company?.notices.filter(
      (notice) => notice.id > seen && isAlert(notice) && !passed.includes(notice.id),
    ) ?? [];
  if (!company || news.length === 0) return news;
  const over = tooManyLetters(company);
  return news.filter(({ id }) => !over.has(id));
};

/** The next thing that stopped the clock and that the player has not closed yet. */
export const alertOf = (state: AgencyState): Notice | null => {
  const { company, skipTo, launchDay } = state;
  if (!company) return null;
  return (
    unread(state).find(
      (notice) =>
        !holds(company, notice) &&
        // Small news waits until the player gets up from beside the ship.
        !(dozes(state) && SMALL.test(notice.kind)) &&
        // During a skip and before a launch only what needs an answer counts. The rest is told later.
        ((skipTo === null && launchDay === null) || !canWait(notice)),
    ) ?? null
  );
};

export function closeAlert(notice: Notice): void {
  const state = useAgency.getState();
  const { company } = state;
  // Something older may still wait for the picture of the rover. It is told after that.
  const waits =
    company !== null && unread(state).some((one) => one.id < notice.id && holds(company, one));
  const passed = waits ? [...state.passed, notice.id] : state.passed;
  const seen = company ? seenBeyond(company, waits ? state.seen : notice.id, passed) : notice.id;
  useAgency.setState({ seen, passed, skipKept: false });
  save();
}

/** Opens a screen or closes it. A launch, its result and an empty bank come before all screens. */
export function open(screen: Screen | null, more: Partial<AgencyState> = {}): void {
  const { launchDay, after, result, own, firing, arrival, company } = useAgency.getState();
  const busy =
    [launchDay, after, result, own, firing, arrival].some((one) => one !== null) ||
    !!company?.rescue ||
    !!company?.capsule?.test;
  if (busy && (screen !== null || more.placing)) return;
  useAgency.setState({
    screen,
    marsAt: null,
    europaAt: null,
    doze: false,
    why: null,
    designing: null,
    bench: null,
    plot: null,
    placing: null,
    ...(screen !== null && { away: null }),
    ...more,
  });
}

/** Whether somebody of the crew has something to say or to ask. It waits while everybody looks at Mars. */
export const crewSpeaks = (company: Company, skips = false): boolean =>
  // Nothing is put before a loss.
  (!looksAtMars(company) || (company.astronauts?.open ?? null) !== null) &&
  (!!company.crew?.moment ||
    asksNow(company) ||
    // How a quarrel ended can be told after a skip.
    (!!company.crew?.told && !skips));

/** Whether time passes now. It waits while the player plans or has something to decide. */
export function isRunning(state: AgencyState): boolean {
  return (
    state.company !== null &&
    state.title === null &&
    state.saving !== 'elsewhere' &&
    state.saving !== 'moved' &&
    (lessonOf(state.company) ? isWaiting(state.company) : state.running || dozes(state) !== null) &&
    !state.company.rescue &&
    // The rooms of Mars and of the ship are places to be in, so the days go on there.
    (state.screen === null || state.screen === 'mars' || state.screen === 'europa') &&
    state.placing === null &&
    !state.advert &&
    (dozes(state) !== null || !crewSpeaks(state.company, state.skipTo !== null)) &&
    !marsAsks(state.company) &&
    !europaAsks(state.company) &&
    state.launchDay === null &&
    state.after === null &&
    state.result === null &&
    state.own === null &&
    state.firing === null &&
    state.arrival === null &&
    !state.company.capsule?.test &&
    alertOf(state) === null &&
    useLand.getState().mode === 'land' &&
    !useLand.getState().waits
  );
}

/** News and letters that ask for nothing today. */
const SMALL =
  /^(building-ready|research-done|moment|moon-letter|landing-place|astronaut-(centre|tired)|orbital-(letters|review)|tax-gift)$/;
/** What the days rush by for in the room of the ship, or null. Its quiet week passes by itself. */
function dozes({ company, screen, doze }: AgencyState): keyof typeof DOZE | null {
  const { europa } = company ?? {};
  if (screen !== 'europa' || !europa) return null;
  if (europa.stage === 'tour') return 'tour';
  return doze && ['joins', 'ready', 'way'].includes(europa.stage) ? 'way' : null;
}
/** The player sits down beside the ship until it calls, or gets up again. */
export const sleepBeside = (doze: boolean): void => useAgency.setState({ doze });

let idleDays = 0;
let patience = PATIENCE;

/** Stops the clock after some days in which nobody had anything to do. */
function watchIdleness(company: Company): void {
  if (dozes(useAgency.getState())) return;
  idleDays = isIdle(company) && !looksAtMars(company) ? idleDays + 1 : 0;
  if (idleDays < patience) return;
  idleDays = 0;
  patience *= 2;
  useAgency.setState({ running: false, idle: true });
}

/** One day passes. */
export function passDay(): void {
  const { company, running } = useAgency.getState();
  if (!company) return;
  const flight = nextFlight(company);
  // The evening before a launch the clock stops, and the player chooses how to see it.
  if (flight && company.day + 1 >= flight.day) {
    useAgency.setState({ launchDay: flight.craft });
    return;
  }
  const next = play(company, company.day + 1);
  useAgency.setState({ company: next, ran: running });
  watchIdleness(next);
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

/**
 * Lets days pass at the chosen speed, also behind another tab: there the browser wakes the page only
 * now and then, so it catches up. Returns a function that stops it.
 */
export function runClock(): () => void {
  let part = 0;
  let last = performance.now();
  /** The day on which the player looked away, and whether time went on then. */
  let left: { readonly day: number; readonly ran: boolean; readonly game: number } | null = null;
  let stopped: Stop | null = null;
  const { title } = document;

  /** Behind another tab the clock also stops for what creeps up without asking. */
  const watched = (): boolean => {
    const { company, skipTo } = useAgency.getState();
    if (!left || !company || skipTo !== null || lessonOf(company)) return true;
    stopped = stopsUnwatched(company, left.day);
    if (stopped) useAgency.setState({ running: false });
    return stopped === null;
  };

  const tick = () => {
    const now = performance.now();
    const seconds = Math.min(left ? LONGEST_NAP : 0.5, (now - last) / 1000);
    last = now;
    const state = useAgency.getState();
    const skipping = state.skipTo !== null;
    // A skip waits behind another tab, because it was meant to be watched.
    if (!isRunning(state) || (skipping && document.hidden)) {
      flush();
      part = 0;
      // Whoever opens a screen ends the skip.
      if (skipping && !isRunning(state)) endSkip(state.screen === null && state.placing === null);
      if (left?.ran && !skipping) document.title = `${awayText.turn} ${title}`;
      return;
    }
    const lesson = state.company !== null && lessonOf(state.company) !== null;
    const dozing = dozes(state);
    part +=
      seconds *
      (lesson ? LESSON_SPEED : skipping ? SKIP_SPEED : dozing ? DOZE[dozing] : state.speed);
    while (part >= 1 && isRunning(useAgency.getState()) && watched()) {
      part -= 1;
      passDay();
      const { skipTo, skipFor, company } = useAgency.getState();
      // After the last day of a skip, time goes on at its usual speed.
      const over =
        company !== null &&
        skipTo !== null &&
        (company.day >= skipTo ||
          (skipFor !== null && !stillComing(company, skipFor) && isWaiting(company)));
      if (over) {
        endSkip(false);
        part = 0;
      }
    }
    if (skipping && !isRunning(useAgency.getState())) endSkip(true);
  };

  const look = () => {
    tick();
    const state = useAgency.getState();
    if (document.hidden) {
      const { company, game } = state;
      left = company && { day: company.day, ran: isRunning(state), game };
      stopped = null;
      return;
    }
    document.title = title;
    const { company, game } = state;
    const days = company && left?.game === game ? company.day - left.day : 0;
    if (left?.ran && (days >= WORTH_TELLING || stopped))
      useAgency.setState({ away: { days, why: stopped } });
    left = null;
  };

  const timer = setInterval(tick, 50);
  document.addEventListener('visibilitychange', look);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', look);
    document.title = title;
  };
}

/** Which picture of the works at a finished building the land shows, from 1 to 4. */
export function worksStep(company: Company, plot: number): number {
  const building = company.buildings.find((one) => one.plot === plot);
  if (!building?.works) return 1;
  const { days } = BUILDINGS[building.kind][building.works.level];
  const left = Math.max(0, building.works.ready - company.day);
  return Math.min(4, 1 + Math.floor((1 - left / days) * 4));
}

/** Pictures of a building site, from 1 to 5, as the works go on. */
export function siteStage(company: Company, plot: number): number {
  const building = company.buildings.find((one) => one.plot === plot);
  if (!building?.works || building.level !== 0) return 0;
  const { days } = BUILDINGS[building.kind][building.works.level];
  const left = Math.max(0, building.works.ready - company.day);
  return Math.min(5, 1 + Math.floor((1 - left / days) * 5));
}
