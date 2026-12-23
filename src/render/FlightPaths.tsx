import { useFrame } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo, useRef } from 'react';
import { stateAt } from '../sim/flight.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { PathLine } from './PathLine.ts';
import { FLASH_SECONDS, type PlanMotion, lessMotion } from './motion.ts';
import { HALF_VIEW, approach } from './camera.ts';
import type { SampledPath } from './samplePath.ts';
import { EARTH_RADIUS, KM } from './scale.ts';

const MAX_POINTS = 1024;
const PLAN = '#ff8a3d';
const FLOWN = '#e8e6e1';
const TARGET = '#8f9297';
const DANGER = '#f0605a';
/** The last part of a path that falls back is drawn in red. */
const DANGER_SHARE = 0.14;
/** Length of the light that runs round a closed orbit, as a share of the orbit. */
const FLASH_LENGTH = 0.22;

/** The orbit to aim for, the plan and what was really flown. */
export function FlightPaths({
  motion,
  flownPath,
}: {
  motion: PlanMotion;
  flownPath: RefObject<SampledPath | null>;
}) {
  // The first flight aims at one thin line. The others show the room they have, see Goals.
  const first = useFlight((s) => s.mission.placedBurn !== undefined);
  const height = useFlight((s) => s.mission.standard.goal.highest.best);
  const target = useMemo(
    () => createCircle(EARTH_RADIUS + (first ? height : 0) * KM),
    [first, height],
  );
  const lines = useMemo(
    () => ({
      planned: new PathLine(MAX_POINTS, { color: PLAN, width: 2.5, dash: [0.16, 0.1] }),
      /** The way to the last burn. */
      way: new PathLine(MAX_POINTS, { color: PLAN, width: 1.5, dash: [0.16, 0.1] }),
      danger: new PathLine(MAX_POINTS, { color: DANGER, width: 3.5 }),
      flown: new PathLine(MAX_POINTS, { color: FLOWN, width: 3 }),
      flash: new PathLine(MAX_POINTS, { color: '#ffffff', width: 6 }),
    }),
    [],
  );
  useEffect(
    () => () => {
      target.dispose();
      for (const line of Object.values(lines)) line.dispose();
    },
    [target, lines],
  );
  const drawn = useRef('');
  const dashes = useRef(0);
  const finished = useRef(0);

  useFrame(({ camera }, delta) => {
    const { phase, flown, correcting, terms, flownOutcome } = useFlight.getState();
    const { planned, way, danger, flash } = lines;
    const { path, trajectory } = motion;
    const planning = phase === 'planning' || correcting;
    // Falling into the air is a danger, unless the job is to burn up.
    const falls = trajectory.over !== null && terms.goal.lowest.from !== -Infinity;
    const count = path.times.length;

    // While the camera backs away the plan grows out of the craft. In flight only the part
    // that still lies ahead is shown.
    let from = 0;
    if (phase !== 'planning')
      while (from < count - 1 && (path.times[from + 1] ?? Infinity) <= clock.t) from++;
    const last = trajectory.burns.at(-1);
    let split = from;
    if (!first && last) while (split < count - 1 && (path.times[split] ?? 0) < last.cutoff) split++;
    let to = Math.max(2, Math.ceil(count * approach.clear));
    // The plan is a full turn after the burn. Its last part would lie over the way to the burn.
    const burn = trajectory.burns.at(-1);
    if (first && approach.clear === 1 && !falls && burn) {
      const end = (path.times[count - 1] ?? 0) - (burn.cutoff - (path.times[0] ?? 0));
      while (to > 2 && (path.times[to - 1] ?? 0) > end) to--;
    }
    const wanted = `${motion.version} ${from} ${to}`;
    if (wanted !== drawn.current) {
      drawn.current = wanted;
      planned.setStretch(path.positions, split, to);
      way.setStretch(path.positions, from, Math.min(to, split + 1));
      danger.setStretch(path.positions, Math.floor(count * (1 - DANGER_SHARE)), count);
    }
    danger.visible = planning && falls && approach.clear === 1;
    // Dashes keep their length on the screen, however far away the camera is.
    const pixel = (2 * HALF_VIEW * camera.position.length()) / approach.visible;
    planned.setDash(11 * pixel, 7 * pixel);
    if (!lessMotion.matches && planning) dashes.current += delta * 34;
    planned.setDashOffset(-dashes.current * pixel);
    way.setDash(5 * pixel, 5 * pixel);
    way.setDashOffset(-dashes.current * pixel);
    // The line swells as the orbit closes, then stays a little stronger than before.
    const glow = Math.exp(-motion.sinceClosed * 4);
    planned.setWidth(!planning ? 1.5 : falls ? 2.5 : 3.5 + 6 * glow);

    // A light runs once round: over the plan when it closes, over the real orbit at the end.
    const orbit = flownPath.current;
    finished.current = phase === 'done' ? finished.current + delta : 0;
    // At the end only the orbit that was really flown is left.
    const left = Math.max(0, 1 - finished.current / 0.8);
    planned.setOpacity((planning ? 1 : 0.55) * left);
    way.setOpacity((planning ? 0.8 : 0.55) * left);
    way.visible = way.visible && split > from;
    target.setOpacity(first ? 0.5 * left * approach.clear : 0);
    const succeeded =
      phase === 'done' &&
      orbit !== null &&
      (first ? flown?.over === null : flownOutcome?.verdict === 'good');
    const since = succeeded ? finished.current : motion.sinceClosed;
    const progress = since / FLASH_SECONDS;
    flash.visible = !lessMotion.matches && progress < 1 && (succeeded || (planning && !falls));
    if (flash.visible) {
      const along = succeeded ? orbit : path;
      const total = along.times.length;
      const head = progress * (1 + FLASH_LENGTH);
      flash.setStretch(
        along.positions,
        Math.floor(Math.max(0, head - FLASH_LENGTH) * total),
        Math.ceil(Math.min(1, head) * total),
      );
      flash.setOpacity(1 - progress ** 3);
    }

    lines.flown.visible = flown !== null && orbit !== null;
    if (flown && orbit) {
      const now = stateAt(flown, clock.t).state;
      let passed = 0;
      while (passed < orbit.times.length && (orbit.times[passed] ?? Infinity) <= clock.t) passed++;
      lines.flown.setPoints(orbit.positions, passed, { x: now.x * KM, y: now.y * KM, z: 0 });
    }
  });

  return (
    <>
      <primitive object={target} />
      <primitive object={lines.planned} />
      <primitive object={lines.way} />
      <primitive object={lines.danger} />
      <primitive object={lines.flown} />
      <primitive object={lines.flash} />
    </>
  );
}

export function createCircle(radius: number, width = 1, opacity = 0.5): PathLine {
  const count = 513;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const angle = (i / (count - 1)) * 2 * Math.PI;
    positions[i * 3] = radius * Math.cos(angle);
    positions[i * 3 + 1] = radius * Math.sin(angle);
  }
  const line = new PathLine(count, { color: TARGET, width, opacity });
  line.setPoints(positions, count);
  return line;
}
