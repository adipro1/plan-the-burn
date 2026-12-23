import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useEffect, useMemo } from 'react';
import { Vector3 } from 'three';
import { EARTH } from '../data/bodies.ts';
import type { MissionId } from '../data/missions.ts';
import { type Apsis, type PlannedBurn, passage } from '../game/plan.ts';
import { conic, timeToApoapsis, timeToPeriapsis } from '../sim/kepler.ts';
import type { Vectors } from '../sim/state.ts';
import { type Trajectory, stateAt } from '../sim/flight.ts';
import { clock, orbitBefore, useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { ghost, scene } from '../state/scene.ts';
import { fleet, goalMark } from './Fleet.tsx';
import { approach } from './camera.ts';
import { samplePath } from './samplePath.ts';
import type { PlanMotion } from './motion.ts';
import { KM, toScene } from './scale.ts';

/** The marks that sit on the paths. The interface draws them; the scene only says where they are. */
type MarkerId =
  | 'craft'
  | 'burn'
  | 'highest'
  | 'lowest'
  | 'falls'
  | 'ghost'
  | 'home-goal'
  | `burn-${number}`
  | `fleet-${MissionId}`;

/** The craft is drawn as a mark from this distance on, scene units. */
const MARK_FROM = 0.0004;
/** A burn jumps to the highest or lowest point from this near, CSS pixels. */
const SNAP = 16;
/** Points nearer than this to the middle of the planet have their label on the outside, CSS pixels times two. */
const SMALL_PLANET = 260;
/** Handles keep this far from the edge of the picture, and never come closer than this to their burn, CSS pixels. */
const EDGE = 28;
const SHORTEST_PULL = 44;
/** Room a label needs, CSS pixels. */
const LABEL = 140;
/** Share of the width that the left panel of headquarters covers. */
const HOME_PANEL = 0.27;

/**
 * Moves page elements to places in the 3D scene, every frame and without React.
 * Each one also gets the direction of travel on the screen, so arrows can point along the path.
 */
export function Markers({
  container,
  motion,
}: {
  container: RefObject<HTMLElement | null>;
  motion: PlanMotion;
}) {
  const { camera, size } = useThree();
  const cache = useMemo(() => ({ of: null as Trajectory | null, places: {} as Places }), []);
  const ends = useMemo(() => ({ of: null as Trajectory | null, places: {} as Places }), []);
  const point = useMemo(() => new Vector3(), []);
  const ahead = useMemo(() => new Vector3(), []);
  const far = useMemo(() => new Vector3(), []);
  const centre = useMemo(() => new Vector3(), []);

  // Lets the page ask which part of the path is under the pointer.
  useEffect(() => {
    const at = new Vector3();
    const onScreen = (time: number, path: Trajectory) => {
      toScene(stateAt(path, time).state, at).project(camera);
      return { x: ((at.x + 1) / 2) * size.width, y: ((1 - at.y) / 2) * size.height };
    };
    let orbit: { of: string; path: Trajectory } | null = null;
    scene.nearest = (x, y, burn) => {
      const { burns, started, planned } = useFlight.getState();
      let path = planned;
      if (burn !== null) {
        // The orbit that the craft is on before this burn. It stays the same during the drag.
        const of = JSON.stringify([burn, started, burns.slice(0, burn)]);
        if (orbit?.of !== of) orbit = { of, path: orbitBefore(burn) };
        path = orbit.path;
      }
      const from = Math.max(clock.t, burn === null ? 0 : (path.burns.at(-1)?.cutoff ?? 0));
      const { times, positions } = samplePath(path);
      let best = Infinity;
      let time = 0;
      for (let i = 0; i < times.length; i++) {
        const t = times[i] ?? 0;
        if (t < from) continue;
        at.fromArray(positions, i * 3).project(camera);
        const away = Math.hypot(
          ((at.x + 1) / 2) * size.width - x,
          ((1 - at.y) / 2) * size.height - y,
        );
        if (away < best) [best, time] = [away, t];
      }
      if (best === Infinity) return null;
      // Burns like the highest and the lowest point, so they snap to them.
      let near: Apsis | null = null;
      for (const end of ['highest', 'lowest'] as const) {
        const passing = passage(path, end, from);
        if (passing === null) continue;
        const spot = onScreen(passing, path);
        if (Math.hypot(spot.x - x, spot.y - y) < SNAP + best) [near, time] = [end, passing];
      }
      return { time, at: near, away: best };
    };
    return () => {
      scene.nearest = () => null;
    };
  }, [camera, size]);

  useFrame(() => {
    const { flown, phase, correcting, started, burns, mission } = useFlight.getState();
    const atHome = useGame.getState().stage === 'headquarters';
    const planned = motion.trajectory;
    if (planned !== cache.of) {
      cache.of = planned;
      cache.places = findPlaces(planned, mission.placedBurn, burns);
    }
    const craft = stateAt(flown ?? planned, clock.t).state;
    let places: Places;
    if (atHome) {
      places = Object.fromEntries([...fleet].map(([id, at]) => [`fleet-${id}`, at]));
      if (goalMark.at) places['home-goal'] = goalMark.at;
    } else if (phase === 'planning' || correcting) {
      places = { ...cache.places, craft };
      if (ghost.time !== null) places.ghost = stateAt(planned, ghost.time).state;
    } else {
      // Once the craft flies, only the burns that are still to come are marked.
      places = { craft };
      if (phase === 'done' && flown && mission.placedBurn === undefined) {
        if (ends.of !== flown) {
          ends.of = flown;
          ends.places = findPlaces(flown, undefined, []);
        }
        // A craft that burned up has no orbit left to mark.
        if (!flown.over) places = { ...ends.places, craft };
      }
      if (mission.placedBurn === undefined)
        for (let i = started; i < burns.length; i++)
          if ((burns[i]?.time ?? 0) > clock.t) places[`burn-${i}`] = cache.places[`burn-${i}`];
    }
    centre.set(0, 0, 0).project(camera);
    for (const element of container.current?.querySelectorAll<HTMLElement>('[data-marker]') ?? []) {
      const id = element.dataset['marker'] as MarkerId;
      const place = approach.arrived || atHome || id === 'craft' ? places[id] : undefined;
      element.hidden = !place;
      if (!place) continue;
      toScene(place, point).project(camera);
      // A point a little ahead, near enough to stay in front of the camera when it is close.
      const speed = Math.hypot(place.vx, place.vy) || 1;
      const away = far.set(place.x * KM, place.y * KM, 0).distanceTo(camera.position);
      const step = Math.min(100, (away / KM) * 0.02);
      toScene(
        { x: place.x + (place.vx / speed) * step, y: place.y + (place.vy / speed) * step },
        ahead,
      ).project(camera);
      const x = ((point.x + 1) / 2) * size.width;
      const y = ((1 - point.y) / 2) * size.height;
      const turn = Math.atan2((point.y - ahead.y) * size.height, (ahead.x - point.x) * size.width);
      element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      element.style.setProperty('--travel', `${turn.toFixed(3)}rad`);
      const burn = element.dataset['burn'];
      if (burn !== undefined) {
        const back = (burns[Number(burn)]?.push ?? 0) < 0 ? -1 : 1;
        const room = roomAhead(x, y, Math.cos(turn) * back, Math.sin(turn) * back, size);
        element.style.setProperty('--room', `${room.toFixed(1)}px`);
      }
      // Close up the spacecraft itself is drawn, so its mark steps aside.
      element.style.setProperty('--away', away < MARK_FROM ? '0' : '1');
      // Without room beside the path the label stands high above it, at the end of a line.
      element.toggleAttribute('data-high', x > size.width - LABEL);
      // Labels sit on the side facing away from the planet.
      const outX = (point.x - centre.x) * size.width;
      const outY = (centre.y - point.y) * size.height;
      const length = Math.hypot(outX, outY) || 1;
      // On a small planet a label beside it would cover it.
      element.toggleAttribute('data-small', length < SMALL_PLANET);
      // At headquarters a label turns to the other side before it would slide under a panel.
      const hidden = atHome && outX < 0 && x < size.width * HOME_PANEL + LABEL;
      element.style.setProperty('--out-x', hidden ? '1' : (outX / length).toFixed(3));
      element.style.setProperty('--out-y', (outY / length).toFixed(3));
    }
  });
  return null;
}

/** How far a handle can go in one direction before it leaves the picture, CSS pixels. */
function roomAhead(
  x: number,
  y: number,
  alongX: number,
  alongY: number,
  { width, height }: { width: number; height: number },
): number {
  const right = width - EDGE;
  const bottom = Math.min(height, approach.visible) - EDGE;
  const across = ((alongX > 0 ? right : EDGE) - x) / alongX;
  const down = ((alongY > 0 ? bottom : EDGE) - y) / alongY;
  return Math.max(SHORTEST_PULL, Math.min(across, down));
}

type Places = { [K in MarkerId]?: Vectors | undefined };

function findPlaces(
  planned: Trajectory,
  placed: number | undefined,
  burns: readonly PlannedBurn[],
): Places {
  const places: Places = {};
  if (placed !== undefined) places.burn = stateAt(planned, placed).state;
  else
    for (const [i, { time }] of burns.entries()) places[`burn-${i}`] = stateAt(planned, time).state;
  if (planned.over) return { ...places, falls: planned.end };
  const last = planned.segments.at(-1);
  if (!last || last.kind !== 'coast') return places;
  const path = conic(EARTH.mu, last.from);
  // On a nearly round orbit the highest and lowest points mean nothing.
  if (path.apoapsis - path.periapsis < 4) return places;
  return {
    ...places,
    highest: stateAt(planned, last.from.t + timeToApoapsis(path)).state,
    lowest: stateAt(planned, last.from.t + timeToPeriapsis(path)).state,
  };
}
