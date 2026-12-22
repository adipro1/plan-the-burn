import { create } from 'zustand';
import { FIRST_ORBIT, type Mission } from '../data/missions.ts';
import { type Outcome, judge, missionFlight, missionPlan, missionSetup } from '../game/mission.ts';
import { automaticWarp } from '../game/pace.ts';
import { SLOW_DOWN_LEAD, WARP_LEVELS, advance } from '../sim/clock.ts';
import { type FlightSetup, type Trajectory, fly } from '../sim/flight.ts';
import { predict } from '../sim/predict.ts';

export type Phase = 'planning' | 'flying' | 'done';

export interface FlightStore {
  readonly mission: Mission;
  readonly setup: FlightSetup;
  readonly phase: Phase;
  readonly deltaV: number;
  /** Where the plan leads. */
  readonly planned: Trajectory;
  readonly plannedOutcome: Outcome;
  /** What really happens. Only known once the plan is committed. */
  readonly flown: Trajectory | null;
  readonly flownOutcome: Outcome | null;
  readonly paused: boolean;
  /** The speed the player chose, or null while the game chooses. */
  readonly chosenWarp: number | null;
  readonly panelsHidden: boolean;
  readonly muted: boolean;
  setDeltaV: (deltaV: number) => void;
  commit: () => void;
  flyAgain: () => void;
  togglePause: () => void;
  changeWarp: (direction: 1 | -1) => void;
  skip: () => void;
  togglePanels: () => void;
  toggleMuted: () => void;
}

/**
 * Simulation time. It changes every frame, so it lives outside React and the store:
 * the scene and the telemetry read it directly.
 */
export const clock: { t: number; warp: number } = { t: 0, warp: 1 };

const setup = missionSetup(FIRST_ORBIT);

function plan(deltaV: number) {
  const planned = predict(setup, missionPlan(FIRST_ORBIT, deltaV), 0).trajectory;
  return { deltaV, planned, plannedOutcome: judge(FIRST_ORBIT, planned) };
}

function newSeed(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
}

export const useFlight = create<FlightStore>()((set, get) => ({
  mission: FIRST_ORBIT,
  setup,
  phase: 'planning',
  ...plan(0),
  flown: null,
  flownOutcome: null,
  paused: false,
  chosenWarp: null,
  panelsHidden: false,
  muted: false,

  setDeltaV: (deltaV) => {
    if (get().phase === 'planning') set(plan(deltaV));
  },
  commit: () => {
    if (get().phase !== 'planning') return;
    const flown = fly(missionFlight(FIRST_ORBIT, get().deltaV, newSeed()));
    clock.t = 0;
    set({
      phase: 'flying',
      flown,
      flownOutcome: judge(FIRST_ORBIT, flown),
      paused: false,
      chosenWarp: null,
    });
  },
  flyAgain: () => {
    clock.t = 0;
    set({ phase: 'planning', flown: null, flownOutcome: null });
  },
  togglePause: () => {
    if (get().phase === 'flying') set({ paused: !get().paused });
  },
  changeWarp: (direction) => {
    if (get().phase !== 'flying') return;
    const next =
      direction > 0
        ? WARP_LEVELS.find((level) => level > clock.warp)
        : WARP_LEVELS.findLast((level) => level < clock.warp);
    if (next) set({ chosenWarp: next, paused: false });
  },
  skip: () => {
    const { flown, phase } = get();
    if (!flown || phase !== 'flying') return;
    const event = flown.events.find((candidate) => candidate.t > clock.t + SLOW_DOWN_LEAD);
    clock.t = event ? event.t - SLOW_DOWN_LEAD : flown.end.t;
    set({ paused: false });
  },
  togglePanels: () => set({ panelsHidden: !get().panelsHidden }),
  toggleMuted: () => set({ muted: !get().muted }),
}));

/** Moves time forward by one drawn frame. */
export function tick(realSeconds: number): void {
  const { phase, paused, flown, chosenWarp } = useFlight.getState();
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
  }
  if (clock.t >= flown.end.t) useFlight.setState({ phase: 'done' });
}
