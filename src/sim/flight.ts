import { BODIES } from '../data/bodies.ts';
import {
  BURN_STEP,
  type BurnError,
  type BurnNode,
  type Craft,
  type Firing,
  burnDuration,
  burnStep,
  rocketDeltaV,
  startFiring,
} from './burn.ts';
import { type CoastEventKind, eventAt, firstTime, nextCoastEvent } from './events.ts';
import { toEarthFrame, toMoonFrame } from './frames.ts';
import { coast, conic } from './kepler.ts';
import { createRandom, normal } from './rng.ts';
import type { State, Vectors } from './state.ts';

/** Where and when a flight starts. */
export interface FlightSetup {
  readonly start: State;
  readonly craft: Craft;
  /** Angle of the Moon at time 0, rad. */
  readonly moonPhase0: number;
}

export interface CoastSegment {
  readonly kind: 'coast';
  readonly from: State;
  readonly end: number;
  readonly propellant: number;
}

export interface BurnSegment {
  readonly kind: 'burn';
  readonly from: State;
  readonly end: number;
  /** Position in the list of nodes. */
  readonly node: number;
  readonly firing: Firing;
  readonly dryMass: number;
  /** Propellant at the start of this segment, kg. */
  readonly propellant: number;
  /** The state after each 0.25 s step, starting with `from`. */
  readonly steps: readonly Vectors[];
}

export type Segment = CoastSegment | BurnSegment;

export type FlightEventKind = CoastEventKind | 'ignition' | 'cutoff' | 'out-of-propellant';

export interface FlightEvent {
  readonly kind: FlightEventKind;
  readonly t: number;
  /** The burn it belongs to, for engine events. */
  readonly node?: number;
}

/** What one burn really did. */
export interface BurnRecord {
  readonly node: number;
  /** When the plan wanted the engine to start. Later than that means the burn had to wait. */
  readonly plannedIgnition: number;
  readonly ignition: number;
  readonly cutoff: number;
  /** m/s */
  readonly deltaV: number;
  /** kg */
  readonly propellantUsed: number;
  readonly ranOut: boolean;
}

/** A complete path through time. The state at any moment can be read from it. */
export interface Trajectory {
  readonly segments: readonly Segment[];
  readonly events: readonly FlightEvent[];
  readonly burns: readonly BurnRecord[];
  readonly end: State;
  readonly propellantLeft: number;
  /** Why the flight is over, or null when the calculation simply stopped here. */
  readonly over: 'reentry' | 'impact' | null;
}

/** Follow the last orbit once round, but no longer than this, s. */
const LONGEST_FINAL_ARC = 15 * 86400;

/**
 * Flies a plan from start to finish. This is the only flight calculation in the game:
 * without `errors` it is the prediction, with them it is what really happens.
 *
 * `until` is a time to stop at. Leave it out to follow the final orbit once round.
 */
export function simulate(
  setup: FlightSetup,
  nodes: readonly BurnNode[],
  options: { errors?: (node: number) => BurnError; until?: number } = {},
): Trajectory {
  const { craft, moonPhase0 } = setup;
  const until = options.until ?? Infinity;
  const segments: Segment[] = [];
  const events: FlightEvent[] = [];
  const burns: BurnRecord[] = [];
  let state = setup.start;
  let propellant = craft.propellant;
  const outcome: { over: Trajectory['over'] } = { over: null };

  /** Changes frame or ends the flight. */
  const meet = (kind: CoastEventKind) => {
    events.push({ kind, t: state.t });
    if (kind === 'reentry' || kind === 'impact') outcome.over = kind;
    else if (kind === 'moon-entry') state = toMoonFrame(state, moonPhase0);
    else state = toEarthFrame(state, moonPhase0);
  };

  /** Coasts to a time, or to wherever the flight ends. */
  const coastTo = (time: number) => {
    while (!outcome.over && state.t < time) {
      const event = nextCoastEvent(state, time, moonPhase0);
      const end = event ? event.t : time;
      segments.push({ kind: 'coast', from: state, end, propellant });
      state = coastState(state, end);
      if (event) meet(event.kind);
    }
  };

  const fire = (index: number, node: BurnNode) => {
    const error = options.errors?.(index) ?? { pointing: 0, cutoff: 0 };
    const nominal = burnDuration(craft, propellant, node.deltaV);
    const plannedIgnition = node.time - nominal / 2;
    coastTo(Math.min(plannedIgnition, until));
    if (outcome.over || state.t >= until) return;

    const ignition = state.t;
    const before = propellant;
    const target = node.deltaV * (1 + error.cutoff);
    const cutoff = ignition + burnDuration(craft, propellant, target);
    const mass = craft.dryMass + propellant;
    const available = rocketDeltaV(craft.isp, mass, craft.dryMass);
    events.push({ kind: 'ignition', t: ignition, node: index });

    const stop = Math.min(cutoff, until);
    while (!outcome.over && state.t < stop) {
      const leg = burnUntil(state, stop, index, node.angle + error.pointing);
      segments.push(leg.segment);
      state = leg.state;
      propellant = Math.max(
        0,
        propellant - leg.segment.firing.flow * (state.t - leg.segment.from.t),
      );
      if (leg.event) meet(leg.event);
    }
    const ranOut = target > available && state.t >= cutoff;
    if (ranOut) propellant = 0;
    burns.push({
      node: index,
      plannedIgnition,
      ignition,
      cutoff: state.t,
      deltaV: rocketDeltaV(craft.isp, mass, craft.dryMass + propellant),
      propellantUsed: before - propellant,
      ranOut,
    });
    if (state.t >= cutoff) {
      events.push({ kind: ranOut ? 'out-of-propellant' : 'cutoff', t: state.t, node: index });
    }
  };

  /** Runs the engine until `stop`, or until the craft meets something on the way. */
  const burnUntil = (from: State, stop: number, node: number, angle: number) => {
    const { body, t: start } = from;
    const firing = startFiring(BODIES[body].mu, craft, angle, from);
    const steps: Vectors[] = [from];
    let now: State = from;
    for (let i = 0; now.t < stop; i++) {
      const stepStart = start + i * BURN_STEP;
      const stepEnd = Math.min(stop, start + (i + 1) * BURN_STEP);
      const origin = now;
      const mass = craft.dryMass + propellant - firing.flow * (stepStart - start);
      const at = (t: number): State => ({
        body,
        t,
        ...burnStep(firing, origin, mass, t - stepStart),
      });
      now = at(stepEnd);
      const event = eventAt(now, moonPhase0);
      if (event) {
        now = at(firstTime(stepStart, stepEnd, (t) => eventAt(at(t), moonPhase0) !== null));
        return { segment: burnSegment(now.t), state: now, event };
      }
      steps.push(now);
    }
    return { segment: burnSegment(now.t), state: now, event: null };

    function burnSegment(end: number): BurnSegment {
      return { kind: 'burn', from, end, node, firing, dryMass: craft.dryMass, propellant, steps };
    }
  };

  for (const [index, node] of nodes.entries()) {
    if (outcome.over || state.t >= until) break;
    // A burn of zero strength is a plan the player has not filled in yet.
    if (node.deltaV > 0 && propellant > 0) fire(index, node);
  }

  if (options.until !== undefined) {
    coastTo(until);
  } else {
    // Follow the orbit once round. Passing the Moon starts a new orbit, so allow for that.
    for (let arcs = 0; arcs < 3 && !outcome.over; arcs++) {
      const passages = events.length;
      coastTo(state.t + finalArc(state));
      if (events.length === passages) break;
    }
  }
  return { segments, events, burns, end: state, propellantLeft: propellant, over: outcome.over };
}

function finalArc(state: State): number {
  return Math.min(conic(BODIES[state.body].mu, state).period, LONGEST_FINAL_ARC);
}

function coastState(from: State, t: number): State {
  return { body: from.body, t, ...coast(BODIES[from.body].mu, from, t - from.t) };
}

/**
 * The craft at any moment of a trajectory. It depends only on the time asked for, never on
 * which moments were looked at before, so time acceleration cannot change a flight.
 */
export function stateAt(trajectory: Trajectory, t: number): { state: State; propellant: number } {
  const { segments, end, propellantLeft } = trajectory;
  const first = segments[0];
  if (!first || t >= end.t) return { state: end, propellant: propellantLeft };
  let segment = first;
  for (const candidate of segments) {
    if (candidate.from.t > t) break;
    segment = candidate;
  }
  const { from, propellant } = segment;
  const elapsed = Math.max(0, t - from.t);
  if (segment.kind === 'coast') return { state: coastState(from, from.t + elapsed), propellant };

  const { firing, steps, dryMass } = segment;
  const index = Math.min(steps.length - 1, Math.floor(elapsed / BURN_STEP));
  const stepTime = index * BURN_STEP;
  const mass = dryMass + propellant - firing.flow * stepTime;
  const vectors = burnStep(firing, steps[index] ?? from, mass, elapsed - stepTime);
  return {
    state: { body: from.body, t: from.t + elapsed, ...vectors },
    propellant: Math.max(0, propellant - firing.flow * elapsed),
  };
}

/** How well the guidance unit points and stops the engine. Spread of a normal distribution. */
export interface GuidanceQuality {
  /** Degrees. */
  readonly pointing: number;
  /** Share of the planned change in speed: 0.01 is 1 %. */
  readonly cutoff: number;
}

/** No error is ever larger than this many times the normal spread. */
export const ERROR_LIMIT = 2.5;

/** The errors of every burn of one attempt. The same seed always gives the same errors. */
export function burnErrors(seed: number, quality: GuidanceQuality): (node: number) => BurnError {
  const random = createRandom(seed);
  const drawn: BurnError[] = [];
  return (node) => {
    let error = drawn[node];
    while (!error) {
      drawn.push({
        pointing: normal(random, ERROR_LIMIT) * quality.pointing,
        cutoff: normal(random, ERROR_LIMIT) * quality.cutoff,
      });
      error = drawn[node];
    }
    return error;
  };
}

/** Everything needed to replay a flight exactly. */
export interface Flight {
  readonly setup: FlightSetup;
  readonly guidance: GuidanceQuality;
  readonly seed: number;
  /** Burns already flown, followed by those still planned. */
  readonly nodes: readonly BurnNode[];
}

/** What really happens on a flight. */
export function fly(flight: Flight, until?: number): Trajectory {
  return simulate(flight.setup, flight.nodes, {
    errors: burnErrors(flight.seed, flight.guidance),
    ...(until !== undefined && { until }),
  });
}

/** Replaces the burns that have not started yet. The past, and a running burn, stay as they are. */
export function replan(flight: Flight, now: number, nodes: readonly BurnNode[]): Flight {
  const { burns } = fly(flight, now);
  const lastStarted = burns.at(-1);
  const kept = lastStarted ? flight.nodes.slice(0, lastStarted.node + 1) : [];
  return { ...flight, nodes: [...kept, ...nodes] };
}
