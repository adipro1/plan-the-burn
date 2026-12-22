import { EARTH, MOON_SPHERE } from '../../src/data/bodies.ts';
import { type Craft, rocketDeltaV } from '../../src/sim/burn.ts';
import {
  beforeHighestPoint,
  circularOrbit,
  circularSpeed,
  orbitShape,
} from '../../src/sim/elements.ts';
import { type FlightSetup, simulate } from '../../src/sim/flight.ts';
import { coast, conic } from '../../src/sim/kepler.ts';
import { closestMoonPass, predict } from '../../src/sim/predict.ts';
import type { State, Vectors } from '../../src/sim/state.ts';

/** The reference results from SPEC.md, section 5.5. The unit tests and `npm run physics` both use this list. */
export interface ReferenceValue {
  readonly test: string;
  readonly value: string;
  readonly expected: number;
  readonly tolerance: number;
  readonly unit: string;
  readonly digits: number;
  readonly actual: () => number;
}

const percent = (value: number, share: number) => (Math.abs(value) * share) / 100;
const METRE = 0.001;

// Two instant burns between circular orbits, found by really coasting the transfer in the solver.
function transfer(lowHeight: number, highRadius: number) {
  const start = circularOrbit('earth', lowHeight);
  const r1 = EARTH.radius + lowHeight;
  const push = Math.sqrt(EARTH.mu * (2 / r1 - 2 / (r1 + highRadius))) - start.vy;
  const after = { ...start, vy: start.vy + push };
  const seconds = conic(EARTH.mu, after).period / 2;
  const top = coast(EARTH.mu, after, seconds);
  const second = Math.sqrt(EARTH.mu / highRadius) - Math.hypot(top.vx, top.vy);
  return { first: push * 1000, second: second * 1000, seconds };
}

function thereAndBack(start: Vectors, seconds: number): number {
  const back = coast(EARTH.mu, coast(EARTH.mu, start, seconds), -seconds);
  return Math.hypot(back.x - start.x, back.y - start.y);
}

/** Light frame, engine A, tank S, Basic guidance, Battery, and the 500 kg payload. */
export const FIRST_CRAFT: Craft = { dryMass: 705, propellant: 200, thrust: 5000, isp: 300 };
export const MISSION_1: FlightSetup = {
  start: beforeHighestPoint('earth', 250, -400, 300),
  craft: FIRST_CRAFT,
  moonPhase0: 0,
};

function mission1(deltaV: number) {
  const { trajectory } = predict(MISSION_1, [{ time: 300, deltaV, angle: 0 }], 0);
  return orbitShape(trajectory.end);
}

export const MOON_CRAFT: Craft = { dryMass: 690, propellant: 1500, thrust: 30000, isp: 320 };
export const MOON_FLIGHT: FlightSetup = {
  start: circularOrbit('earth', 300),
  craft: MOON_CRAFT,
  moonPhase0: 2,
};
export const MOON_NODE = { time: 5438.03, deltaV: 3110, angle: 0 };

export function moonPass(deltaV = MOON_NODE.deltaV, time = MOON_NODE.time): number {
  return closestMoonPass(simulate(MOON_FLIGHT, [{ time, deltaV, angle: 0 }]))?.altitude ?? NaN;
}

/**
 * Days from the burn to the Moon's sphere. The spec's 4.02 days counts from the burn: counted
 * from t = 0 it is 4.083, because the craft first waits 5438 s in orbit for its burn.
 */
function moonArrival(): number {
  const entry = moonFlight().events.find((event) => event.kind === 'moon-entry');
  return entry ? (entry.t - MOON_NODE.time) / 86400 : NaN;
}

const orbit400: State = circularOrbit('earth', 400);
const month = 30 * 86400;
const ellipse: Vectors = { ...circularOrbit('earth', 400), vy: 9.5 };
const hyperbola: Vectors = { ...circularOrbit('earth', 400), vx: 1, vy: 12 };
const moonFlight = () => simulate(MOON_FLIGHT, [MOON_NODE]);
const higher = transfer(300, EARTH.radius + 800);
const fixed = transfer(300, 42164.17);

export const REFERENCE: readonly ReferenceValue[] = [
  {
    test: 'Circular orbit, 400 km',
    value: 'speed',
    expected: 7.6686,
    tolerance: percent(7.6686, 0.01),
    unit: 'km/s',
    digits: 4,
    actual: () => circularSpeed('earth', 400),
  },
  {
    test: 'Circular orbit, 400 km',
    value: 'period',
    expected: 92.56,
    tolerance: percent(92.56, 0.01),
    unit: 'min',
    digits: 3,
    actual: () => conic(EARTH.mu, orbit400).period / 60,
  },
  {
    test: 'Same orbit after 30 days',
    value: 'change in radius',
    expected: 0,
    tolerance: METRE,
    unit: 'km',
    digits: 9,
    actual: () => {
      const s = coast(EARTH.mu, orbit400, month);
      return Math.abs(Math.hypot(s.x, s.y) - EARTH.radius - 400);
    },
  },
  {
    test: 'Solver there and back, ellipse',
    value: 'miss distance',
    expected: 0,
    tolerance: METRE,
    unit: 'km',
    digits: 9,
    actual: () => thereAndBack(ellipse, 100000),
  },
  {
    test: 'Solver there and back, hyperbola',
    value: 'miss distance',
    expected: 0,
    tolerance: METRE,
    unit: 'km',
    digits: 9,
    actual: () => thereAndBack(hyperbola, 100000),
  },
  {
    test: '300 to 800 km transfer',
    value: 'first burn',
    expected: 138.16,
    tolerance: percent(138.16, 0.1),
    unit: 'm/s',
    digits: 2,
    actual: () => higher.first,
  },
  {
    test: '300 to 800 km transfer',
    value: 'second burn',
    expected: 135.68,
    tolerance: percent(135.68, 0.1),
    unit: 'm/s',
    digits: 2,
    actual: () => higher.second,
  },
  {
    test: '300 to 800 km transfer',
    value: 'coast',
    expected: 2869.5,
    tolerance: percent(2869.5, 0.1),
    unit: 's',
    digits: 1,
    actual: () => higher.seconds,
  },
  {
    test: '300 km to 42164 km radius',
    value: 'first burn',
    expected: 2425.7,
    tolerance: percent(2425.7, 0.1),
    unit: 'm/s',
    digits: 1,
    actual: () => fixed.first,
  },
  {
    test: '300 km to 42164 km radius',
    value: 'second burn',
    expected: 1466.8,
    tolerance: percent(1466.8, 0.1),
    unit: 'm/s',
    digits: 1,
    actual: () => fixed.second,
  },
  {
    test: 'Mission 1, 185 m/s at the top',
    value: 'lowest point',
    expected: 190,
    tolerance: 3,
    unit: 'km',
    digits: 1,
    actual: () => mission1(185).lowest,
  },
  {
    test: 'Mission 1, 185 m/s at the top',
    value: 'highest point',
    expected: 250,
    tolerance: 3,
    unit: 'km',
    digits: 1,
    actual: () => mission1(185).highest,
  },
  {
    test: 'Mission 1, 210 m/s at the top',
    value: 'lowest point',
    expected: 250,
    tolerance: 3,
    unit: 'km',
    digits: 1,
    actual: () => mission1(210).lowest,
  },
  {
    test: 'Mission 1, 210 m/s at the top',
    value: 'highest point',
    expected: 275,
    tolerance: 3,
    unit: 'km',
    digits: 1,
    actual: () => mission1(210).highest,
  },
  {
    test: 'Mission 2, first craft',
    value: 'available Δv',
    expected: 267,
    tolerance: 0.1,
    unit: 'm/s',
    digits: 2,
    actual: () => rocketDeltaV(300, 2305, 2105),
  },
  {
    test: 'Moon flight',
    value: 'closest approach',
    expected: 1000,
    tolerance: 100,
    unit: 'km',
    digits: 0,
    actual: () => moonPass(),
  },
  {
    test: 'Moon flight',
    value: 'burn time',
    expected: 144,
    tolerance: 0.5,
    unit: 's',
    digits: 2,
    actual: () => {
      const burn = moonFlight().burns[0];
      return burn ? burn.cutoff - burn.ignition : NaN;
    },
  },
  {
    test: 'Moon flight',
    value: 'propellant used',
    expected: 1377,
    tolerance: 1,
    unit: 'kg',
    digits: 1,
    actual: () => moonFlight().burns[0]?.propellantUsed ?? NaN,
  },
  {
    test: 'Moon flight',
    value: 'arrival at the Moon’s sphere, after the burn',
    expected: 4.02,
    tolerance: 0.05,
    unit: 'days',
    digits: 3,
    actual: () => moonArrival(),
  },
  {
    test: 'Moon’s sphere of influence',
    value: 'radius',
    expected: 66183,
    tolerance: 1,
    unit: 'km',
    digits: 1,
    actual: () => MOON_SPHERE,
  },
];
