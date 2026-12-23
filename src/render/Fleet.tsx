import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { Group } from 'three';
import { MISSIONS, type MissionId } from '../data/missions.ts';
import { EARTH } from '../data/bodies.ts';
import type { SavedResult } from '../game/save.ts';
import { coast, conic } from '../sim/kepler.ts';
import type { Vectors } from '../sim/state.ts';
import { useGame } from '../state/gameStore.ts';
import { useSave } from '../state/storage.ts';
import { createGoals, disposeGoals } from './Goals.tsx';
import { PathLine } from './PathLine.ts';
import { lessMotion } from './motion.ts';
import { KM } from './scale.ts';

const POINTS = 361;
/** The mark that names the goal of the chosen job. It stands still on the right of the picture. */
export const goalMark: { at: Vectors | null } = { at: null };
/** How much faster than real time the agency's craft move at headquarters. */
const PACE = 60;

/** Where the craft of each finished mission is right now. The marks on the page follow them. */
export const fleet = new Map<MissionId, Vectors>();

interface Member {
  readonly id: MissionId;
  readonly start: Vectors;
  readonly line: PathLine;
}

/** The agency's spacecraft on the orbits that the player really reached. */
export function Fleet({ visible }: { visible: boolean }) {
  const results = useSave((s) => s.results);
  const job = useGame((s) => s.job);
  const ambitious = useGame((s) => s.ambitious);
  const { members, group } = useMemo(() => {
    const all: Member[] = [];
    for (const { id } of MISSIONS) {
      const orbit = results[id]?.orbit;
      if (orbit) all.push(createMember(id, orbit));
    }
    const lines = new Group();
    for (const { line } of all) lines.add(line);
    return { members: all, group: lines };
  }, [results]);
  const goals = useMemo(
    () => createGoals(((ambitious && job.ambitious) || job.standard).goal),
    [job, ambitious],
  );
  useEffect(() => () => disposeGoals(goals), [goals]);
  useEffect(
    () => () => {
      fleet.clear();
      for (const { line } of members) line.dispose();
    },
    [members],
  );
  useFrame(({ clock }) => {
    if (!visible) return;
    const { highest, lowest } = ((ambitious && job.ambitious) || job.standard).goal;
    const height = EARTH.radius + (Number.isFinite(highest.to) ? highest.best : lowest.to);
    // Low goals run into the planet, and their name would stand on it.
    goalMark.at = height > EARTH.radius + 150 ? { x: 0, y: -height, vx: 1, vy: 0 } : null;
    const t = lessMotion.matches ? 0 : clock.elapsedTime * PACE;
    for (const { id, start, line } of members) {
      fleet.set(id, coast(EARTH.mu, start, t));
      line.setOpacity(id === job.id ? 1 : 0.75);
    }
  });
  return (
    <group visible={visible}>
      <primitive object={group} />
      <primitive object={goals.group} />
    </group>
  );
}

function createMember(id: MissionId, [x, y, vx, vy]: NonNullable<SavedResult['orbit']>): Member {
  const start = { x, y, vx, vy };
  const { period } = conic(EARTH.mu, start);
  const line = new PathLine(POINTS, { color: '#e8e6e1', width: 2 });
  const positions = new Float32Array(POINTS * 3);
  const lap = Number.isFinite(period) ? period : 86400;
  for (let i = 0; i < POINTS; i++) {
    const place = coast(EARTH.mu, start, (lap * i) / (POINTS - 1));
    positions[i * 3] = place.x * KM;
    positions[i * 3 + 1] = place.y * KM;
  }
  line.setPoints(positions, POINTS);
  return { id, start, line };
}
