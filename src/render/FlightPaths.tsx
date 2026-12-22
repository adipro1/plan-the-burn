import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Vector3 } from 'three';
import type { Trajectory } from '../sim/flight.ts';
import { stateAt } from '../sim/flight.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { PathLine } from './PathLine.ts';
import { type SampledPath, samplePath } from './samplePath.ts';
import { EARTH_RADIUS, KM } from './scale.ts';

const MAX_POINTS = 1024;
const PLAN = '#ff8a3d';
const FLOWN = '#e8e6e1';
const TARGET = '#8f9297';

/** The orbit to aim for, the plan and what was really flown. */
export function FlightPaths() {
  const bestHeight = useFlight((s) => s.mission.goal.best);
  const target = useMemo(() => createCircle(EARTH_RADIUS + bestHeight * KM), [bestHeight]);
  const planned = useMemo(
    () => new PathLine(MAX_POINTS, { color: PLAN, width: 2, dash: [0.22, 0.13] }),
    [],
  );
  const flown = useMemo(() => new PathLine(MAX_POINTS, { color: FLOWN, width: 3 }), []);
  useEffect(
    () => () => {
      target.dispose();
      planned.dispose();
      flown.dispose();
    },
    [target, planned, flown],
  );

  const shown = useRef<{
    planned: Trajectory | null;
    flown: SampledPath | null;
    of: Trajectory | null;
  }>({
    planned: null,
    flown: null,
    of: null,
  });
  const craft = useMemo(() => new Vector3(), []);

  useFrame(() => {
    const state = useFlight.getState();
    const last = shown.current;
    if (state.planned !== last.planned) {
      last.planned = state.planned;
      const { positions, times } = samplePath(state.planned);
      planned.setPoints(positions, times.length);
    }
    // The line gains weight the moment the orbit reaches the goal.
    const holds = state.phase === 'planning' && state.plannedOutcome.verdict === 'good';
    planned.setWidth(holds ? 3.5 : 2);
    if (state.flown !== last.of) {
      last.of = state.flown;
      last.flown = state.flown && samplePath(state.flown);
    }
    if (!last.flown || !state.flown) {
      flown.visible = false;
      return;
    }
    flown.visible = true;
    const now = stateAt(state.flown, clock.t).state;
    let count = 0;
    while (count < last.flown.times.length && (last.flown.times[count] ?? Infinity) <= clock.t)
      count++;
    flown.setPoints(last.flown.positions, count, craft.set(now.x * KM, now.y * KM, 0));
  });

  return (
    <>
      <primitive object={target} />
      <primitive object={planned} />
      <primitive object={flown} />
    </>
  );
}

function createCircle(radius: number): PathLine {
  const count = 257;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = (i / (count - 1)) * 2 * Math.PI;
    positions[i * 3] = radius * Math.cos(angle);
    positions[i * 3 + 1] = radius * Math.sin(angle);
  }
  const line = new PathLine(count, { color: TARGET, width: 1, opacity: 0.55 });
  line.setPoints(positions, count);
  return line;
}
