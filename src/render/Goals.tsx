import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Color, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';
import type { Goal, Range } from '../data/missions.ts';
import { useFlight } from '../state/flightStore.ts';
import { createCircle } from './FlightPaths.tsx';
import type { PathLine } from './PathLine.ts';
import { approach } from './camera.ts';
import { EARTH_RADIUS, KM } from './scale.ts';

/** The band in which one end of the orbit has to be. */
interface Band {
  readonly end: 'lowest' | 'highest';
  readonly fill: Mesh<RingGeometry, MeshBasicMaterial>;
  readonly edges: PathLine[];
}

const EMPTY = new Color('#8f9297');
const REACHED = new Color('#e8e6e1');

function createBand(end: Band['end'], { from, to }: Range): Band | null {
  if (!Number.isFinite(to)) return null;
  const inner = EARTH_RADIUS + Math.max(0, from) * KM;
  const outer = EARTH_RADIUS + to * KM;
  const fill = new Mesh(
    new RingGeometry(inner, outer, 256, 1),
    new MeshBasicMaterial({
      color: EMPTY,
      transparent: true,
      opacity: 0.2,
      side: DoubleSide,
      depthWrite: false,
    }),
  );
  fill.renderOrder = -0.5;
  const edges = [createCircle(outer, 1, 0.55)];
  if (from > 0) edges.push(createCircle(inner, 1, 0.55));
  return { end, fill, edges };
}

/** Where the finished orbit has to run, for every job after the first flight. */
export function createGoals(goal: Goal): { group: Group; bands: Band[] } {
  const same = goal.lowest === goal.highest;
  const bands = [
    createBand('highest', goal.highest),
    same ? null : createBand('lowest', goal.lowest),
  ].filter((band) => band !== null);
  const group = new Group();
  for (const { fill, edges } of bands) group.add(fill, ...edges);
  return { group, bands };
}

export function disposeGoals({ bands }: { bands: Band[] }): void {
  for (const { fill, edges } of bands) {
    fill.geometry.dispose();
    fill.material.dispose();
    for (const edge of edges) edge.dispose();
  }
}

export function Goals({ visible }: { visible: boolean }) {
  const first = useFlight((s) => s.mission.placedBurn !== undefined);
  const goal = useFlight((s) => s.terms.goal);
  const goals = useMemo(() => createGoals(goal), [goal]);
  useEffect(() => () => disposeGoals(goals), [goals]);
  useFrame(() => {
    const { plannedOutcome, flownOutcome, phase } = useFlight.getState();
    const { misses } = (phase === 'done' && flownOutcome) || plannedOutcome;
    // Close to the planet a band would be a grey wall, so it comes last.
    const clear = Math.max(0, approach.clear * 2 - 1);
    goals.group.visible = visible && !first && clear > 0;
    for (const { end, fill, edges } of goals.bands) {
      // The band lights up when the path runs through it, on both sides for a round orbit.
      const both = goal.lowest === goal.highest;
      const reached = !misses.some((miss) => both || miss.end === end);
      fill.material.color.copy(reached ? REACHED : EMPTY);
      fill.material.opacity = (reached ? 0.3 : 0.17) * clear;
      for (const edge of edges) edge.setOpacity((reached ? 0.9 : 0.5) * clear);
    }
  });
  return <primitive object={goals.group} />;
}
