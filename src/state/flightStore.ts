import { create } from 'zustand';
import { EARTH } from '../data/bodies.ts';
import { FIRST_ORBIT, type Mission, type Terms, findMission } from '../data/missions.ts';
import { type Design, GUIDANCE } from '../data/parts.ts';
import { SUN_DIRECTION } from '../data/sun.ts';
import { type Outcome, judge, missionSetup, powered } from '../game/mission.ts';
import { automaticWarp } from '../game/pace.ts';
import {
  type Apsis,
  type Errors,
  type PlannedBurn,
  moveBurn,
  nextBurn,
  orbitAfter,
  settle,
  toNode,
} from '../game/plan.ts';
import type { SavedFlight } from '../game/save.ts';
import { type Score, scoreFlight } from '../game/score.ts';
import { SLOW_DOWN_LEAD, WARP_LEVELS, advance } from '../sim/clock.ts';
import { type FlightSetup, type Trajectory, burnErrors, simulate, stateAt } from '../sim/flight.ts';
import { orbitShape } from '../sim/elements.ts';
import { MAX_NODES, type PlanProblem, predict } from '../sim/predict.ts';
import type { State } from '../sim/state.ts';
import { useSave } from './storage.ts';

export type Phase = 'planning' | 'flying' | 'done';

export interface FlightStore {
  readonly mission: Mission;
  readonly ambitious: boolean;
  readonly terms: Terms;
  readonly design: Design;
  readonly setup: FlightSetup;
  readonly phase: Phase;
  readonly burns: readonly PlannedBurn[];
  /** The burn that the controls change. */
  readonly selected: number;
  /** Where the plan leads. */
  readonly planned: Trajectory;
  readonly plannedOutcome: Outcome;
  readonly problem: PlanProblem | null;
  /** What really happens. Only known once the plan is committed. */
  readonly flown: Trajectory | null;
  readonly flownOutcome: Outcome | null;
  readonly score: Score | null;
  /** Where the plan led when the player last committed to it. */
  readonly promised: Outcome | null;
  /** In flight: time stands still and the burns that are left can be changed. */
  readonly correcting: boolean;
  /** Burns that have already started. They cannot be changed any more. */
  readonly started: number;
  readonly paused: boolean;
  /** The speed the player chose, or null while the game chooses. */
  readonly chosenWarp: number | null;
  readonly panelsHidden: boolean;
  readonly muted: boolean;
  /** Puts a craft at the start of a mission. */
  prepare: (mission: Mission, ambitious: boolean, design: Design) => void;
  /** Goes on with a flight that was interrupted. */
  resume: (flight: SavedFlight) => void;
  select: (index: number) => void;
  /** Changes the strength of a burn, m/s. Backwards is negative. */
  setPush: (push: number, index?: number) => void;
  addBurn: (time?: number, at?: Apsis | null) => void;
  placeBurn: (time: number, at: Apsis | null, index?: number) => void;
  removeBurn: (index: number) => void;
  commit: () => void;
  /** Stops time to change the rest of the plan. */
  correct: () => void;
  /** Time goes on, with the changed plan. */
  carryOn: () => void;
  flyAgain: () => void;
  togglePause: () => void;
  changeWarp: (direction: 1 | -1) => void;
  /** Gives the speed of time back to the game. */
  automatic: () => void;
  skip: () => void;
  /** Goes to the next sunrise on the finished orbit. */
  waitForSunrise: () => void;
  togglePanels: () => void;
  toggleMuted: () => void;
}

/**
 * Simulation time. It changes every frame, so it lives outside React and the store:
 * the scene and the telemetry read it directly.
 */
export const clock: { t: number; warp: number } = { t: 0, warp: 1 };

/** The seed of this attempt. The same one always gives the same small errors. */
let seed = 1;
/** The plan as it was committed. Corrections belong to one flight and are not kept for the next. */
let committed: readonly PlannedBurn[] = [];

/** How long before the first ray the last view starts, and how fast time runs in it. */
const SUNRISE_LEAD = 25;
const SUNRISE_WARP = 9;
/** The flight is written down this often, for a page that is closed, ms. */
const REMEMBER_EVERY = 2000;

/** Whether the Sun is above the horizon, seen from the craft. */
function inSunlight({ x, y }: State): boolean {
  const distance = Math.hypot(x, y);
  const [sunX, sunY] = SUN_DIRECTION;
  return (x * sunX + y * sunY) / distance > -Math.sqrt(1 - (EARTH.radius / distance) ** 2);
}

function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
}

function termsOf(mission: Mission, ambitious: boolean): Terms {
  return (ambitious && mission.ambitious) || mission.standard;
}

/** The first burn of the first flight is already in place. */
function firstBurns(mission: Mission): readonly PlannedBurn[] {
  return mission.placedBurn === undefined ? [] : [{ time: mission.placedBurn, push: 0, at: null }];
}

const NO_ERROR = { pointing: 0, cutoff: 0 };

type Craft = Pick<FlightStore, 'setup' | 'design' | 'terms'>;

/** Burns that have happened keep their real errors. Everything still to come is perfect. */
function realUntil(design: Design, started: number): Errors {
  const errors = burnErrors(seed, GUIDANCE[design.guidance]);
  return (node) => (node < started ? errors(node) : NO_ERROR);
}

/** Works out where burns lead, seen from now. */
function plan(craft: Craft, wanted: readonly PlannedBurn[], started: number, now: number) {
  const { setup, design, terms } = craft;
  const errors = realUntil(design, started);
  const burns = settle(setup, wanted, { errors, started, now });
  const nodes = powered(burns.map(toNode), design);
  let planned = simulate(setup, nodes, { errors });
  const lap = Math.min(orbitShape(planned.end).period, 15 * 86400);
  // In flight the way ahead is shown for a whole lap from now on.
  if (started > 0 && !planned.over && planned.end.t < now + lap)
    planned = simulate(setup, nodes, { errors, until: now + lap });
  const late = planned.burns.find((burn) => burn.node >= started && burn.plannedIgnition < now);
  const problem: PlanProblem | null = late
    ? { kind: 'in-the-past', node: late.node }
    : predict(setup, nodes, 0).problem;
  return { burns, planned, plannedOutcome: judge(terms.goal, planned), problem };
}

/** The orbit on which a burn of the plan lies. */
export function orbitBefore(index: number): Trajectory {
  const { setup, design, started, burns } = useFlight.getState();
  return orbitAfter(setup, burns.slice(0, index).map(toNode), realUntil(design, started));
}

/** What really happens with these burns. */
function reality({ setup, design, terms }: Craft, burns: readonly PlannedBurn[]) {
  const flown = simulate(setup, powered(burns.map(toNode), design), {
    errors: burnErrors(seed, GUIDANCE[design.guidance]),
  });
  return { flown, flownOutcome: judge(terms.goal, flown) };
}

function start(mission: Mission, ambitious: boolean, design: Design) {
  const terms = termsOf(mission, ambitious);
  const craft = { mission, ambitious, terms, design, setup: missionSetup(mission, design) };
  return {
    ...craft,
    promised: null,
    ...plan(craft, firstBurns(mission), 0, 0),
    phase: 'planning' as Phase,
    selected: 0,
    flown: null,
    flownOutcome: null,
    score: null,
    correcting: false,
    started: 0,
    paused: false,
    chosenWarp: null,
  };
}

/** Writes the flight down, so that it goes on after the page was closed. */
function remember(): void {
  const { phase, mission, ambitious, design, burns, correcting } = useFlight.getState();
  const flying = phase === 'flying' || correcting;
  if (!flying) {
    if (useSave.getState().flight) useSave.setState({ flight: null });
    return;
  }
  const flight: SavedFlight = { mission: mission.id, ambitious, design, seed, burns, t: clock.t };
  useSave.setState({ flight });
}

export const useFlight = create<FlightStore>()((set, get) => {
  /** Whether burns may be changed now. */
  const editable = () => get().phase === 'planning' || get().correcting;
  const now = () => (get().phase === 'planning' ? 0 : clock.t);
  const change = (burns: readonly PlannedBurn[]) => set(plan(get(), burns, get().started, now()));

  return {
    ...start(FIRST_ORBIT, false, FIRST_ORBIT.design),
    panelsHidden: false,
    muted: false,

    prepare: (mission, ambitious, design) => {
      const { mission: before, burns } = get();
      clock.t = 0;
      set(start(mission, ambitious, design));
      // Another craft for the same job: the plan stays, and is worked out again.
      if (before === mission) change(burns);
      remember();
    },
    resume: (flight) => {
      const mission = findMission(flight.mission);
      seed = flight.seed;
      committed = flight.burns;
      set(start(mission, flight.ambitious, flight.design));
      const { burns } = flight;
      const really = reality(get(), burns);
      clock.t = Math.min(flight.t, really.flown.end.t);
      const started = startedBurns(really.flown);
      set({
        promised: plan(get(), burns, 0, 0).plannedOutcome,
        ...plan(get(), burns, started, clock.t),
        ...really,
        started,
        phase: 'flying',
        paused: true,
      });
    },
    select: (selected) => set({ selected }),
    setPush: (push, index = get().selected) => {
      const { burns, started } = get();
      if (!editable() || index < started || !burns[index]) return;
      set({ selected: index });
      change(burns.map((burn, i) => (i === index ? { ...burn, push } : burn)));
    },
    addBurn: (time, at = null) => {
      const { burns, setup, started, design } = get();
      if (!editable() || burns.length >= MAX_NODES) return;
      const added =
        time === undefined
          ? nextBurn(setup, burns, { errors: realUntil(design, started), now: now() })
          : { time, push: 0, at };
      const all = [...burns, added].toSorted((a, b) => a.time - b.time);
      set({ selected: all.indexOf(added) });
      change(all);
    },
    placeBurn: (time, at, index = get().selected) => {
      const { burns, started } = get();
      if (!editable() || index < started || !burns[index]) return;
      set({ selected: index });
      change(moveBurn(burns, index, time, at));
    },
    removeBurn: (index) => {
      const { burns, started } = get();
      if (!editable() || index < started) return;
      set({ selected: Math.max(started, index - 1) });
      change(burns.filter((_, i) => i !== index));
    },
    commit: () => {
      const { phase, mission, burns } = get();
      if (phase !== 'planning' || get().problem) return;
      seed = newSeed();
      clock.t = 0;
      committed = burns;
      // A burn without strength was only tried out.
      if (mission.placedBurn === undefined) change(burns.filter(({ push }) => push !== 0));
      set({
        ...reality(get(), get().burns),
        promised: get().plannedOutcome,
        phase: 'flying',
        started: 0,
        paused: false,
        chosenWarp: null,
      });
      useSave.setState(({ tries }) => ({
        tries: { ...tries, [mission.id]: (tries[mission.id] ?? 0) + 1 },
      }));
      remember();
    },
    correct: () => {
      const { phase, flown, burns } = get();
      if (phase === 'planning' || !flown || flown.over) return;
      const started = startedBurns(flown);
      set({ phase: 'flying', correcting: true, paused: true, started, score: null });
      change(burns);
      if (get().burns.length <= started) get().addBurn();
      else set({ selected: started });
    },
    carryOn: () => {
      if (!get().correcting || get().problem) return;
      const burns = get().burns.filter(({ push }, i) => i < get().started || push !== 0);
      change(burns);
      set({ promised: get().plannedOutcome });
      set({ ...reality(get(), get().burns), correcting: false, paused: false, chosenWarp: null });
      remember();
    },
    flyAgain: () => {
      const { mission, ambitious, design } = get();
      clock.t = 0;
      set(start(mission, ambitious, design));
      change(committed);
      remember();
    },
    togglePause: () => {
      if (get().phase === 'flying' && !get().correcting) set({ paused: !get().paused });
    },
    changeWarp: (direction) => {
      if (get().phase !== 'flying' || get().correcting) return;
      const next =
        direction > 0
          ? WARP_LEVELS.find((level) => level > clock.warp)
          : WARP_LEVELS.findLast((level) => level < clock.warp);
      if (next) set({ chosenWarp: next, paused: false });
    },
    automatic: () => set({ chosenWarp: null }),
    skip: () => {
      const { flown, phase, correcting } = get();
      if (!flown || phase !== 'flying' || correcting) return;
      const event = flown.events.find((candidate) => candidate.t > clock.t + SLOW_DOWN_LEAD);
      clock.t = event ? event.t - SLOW_DOWN_LEAD : flown.end.t;
      set({ paused: false });
    },
    waitForSunrise: () => {
      const { flown } = get();
      if (!flown) return;
      const first = flown.burns.at(-1)?.cutoff ?? 0;
      for (let t = first; t < flown.end.t; t += 10) {
        if (!inSunlight(stateAt(flown, t).state) && inSunlight(stateAt(flown, t + 10).state)) {
          clock.t = t - SUNRISE_LEAD;
          return;
        }
      }
    },
    togglePanels: () => set({ panelsHidden: !get().panelsHidden }),
    toggleMuted: () => set({ muted: !get().muted }),
  };
});

/** How many burns have begun by now. */
function startedBurns(flown: Trajectory): number {
  const last = flown.burns.findLast((burn) => burn.ignition <= clock.t);
  return last ? last.node + 1 : 0;
}

/** The flight is over: it gets its marks, and the agency keeps the best result. */
function finish(): void {
  const { mission, terms, design, flown, flownOutcome } = useFlight.getState();
  const good = flownOutcome?.verdict === 'good' && flown;
  const score = good
    ? scoreFlight(mission, terms, {
        design,
        outcome: flownOutcome,
        deltaVUsed: flown.burns.reduce((sum, burn) => sum + burn.deltaV, 0),
        tries: useSave.getState().tries[mission.id] ?? 1,
      })
    : null;
  useFlight.setState({ phase: 'done', score });
  remember();
}

let remembered = 0;

/** Moves time forward by one drawn frame. */
export function tick(realSeconds: number): void {
  const { phase, paused, flown, chosenWarp, burns, started } = useFlight.getState();
  // After the flight the craft goes on along its orbit, slowly, until the end of the lap.
  if (phase === 'done' && flown && clock.t < flown.end.t)
    clock.t = Math.min(flown.end.t, clock.t + realSeconds * SUNRISE_WARP);
  if (phase !== 'flying' || !flown) return;
  clock.warp = chosenWarp ?? automaticWarp(flown, clock.t);
  if (!paused) {
    const next = advance(clock, flown, realSeconds);
    clock.t = next.t;
    if (next.warp !== clock.warp) {
      clock.warp = next.warp;
      // Time slowed down for an event: the player speeds it up again when they want to.
      if (chosenWarp) useFlight.setState({ chosenWarp: next.warp });
    }
    // Once a burn is over, the way ahead is worked out from where the craft really is.
    const done = flown.burns.filter((burn) => burn.cutoff <= clock.t).length;
    if (done > started && done < burns.length) {
      const state = useFlight.getState();
      useFlight.setState({ ...plan(state, burns, done, clock.t), started: done });
      useFlight.setState(reality(state, useFlight.getState().burns));
    }
    if (performance.now() - remembered > REMEMBER_EVERY) {
      remembered = performance.now();
      remember();
    }
  }
  if (clock.t >= flown.end.t) finish();
}

window.addEventListener('pagehide', remember);
