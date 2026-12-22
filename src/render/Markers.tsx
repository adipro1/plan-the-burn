import { useFrame, useThree } from '@react-three/fiber';
import { type RefObject, useMemo } from 'react';
import { Vector3 } from 'three';
import { EARTH } from '../data/bodies.ts';
import { conic, timeToApoapsis, timeToPeriapsis } from '../sim/kepler.ts';
import type { State } from '../sim/state.ts';
import { type Trajectory, stateAt } from '../sim/flight.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { approach } from './camera.ts';
import type { PlanMotion } from './motion.ts';
import { KM, toScene } from './scale.ts';

/** The marks that sit on the paths. The interface draws them; the scene only says where they are. */
type MarkerId = 'craft' | 'burn' | 'highest' | 'lowest' | 'falls';

/** The craft is drawn as a mark from this distance on, scene units. */
const MARK_FROM = 0.0004;
/** Room a label needs, CSS pixels. */
const LABEL = 140;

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
  const point = useMemo(() => new Vector3(), []);
  const ahead = useMemo(() => new Vector3(), []);
  const far = useMemo(() => new Vector3(), []);
  const centre = useMemo(() => new Vector3(), []);

  useFrame(() => {
    const { flown, phase } = useFlight.getState();
    const planned = motion.trajectory;
    if (planned !== cache.of) {
      cache.of = planned;
      cache.places = findPlaces(planned, useFlight.getState().mission.burn.time);
    }
    const craft = stateAt(flown ?? planned, clock.t).state;
    // Once the craft flies, the marks of the plan would only get in the way.
    const places: Places = phase === 'planning' ? { ...cache.places, craft } : { craft };
    centre.set(0, 0, 0).project(camera);
    for (const element of container.current?.querySelectorAll<HTMLElement>('[data-marker]') ?? []) {
      const id = element.dataset['marker'] as MarkerId;
      const place = approach.arrived || id === 'craft' ? places[id] : undefined;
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
      // Close up the spacecraft itself is drawn, so its mark steps aside.
      element.style.setProperty('--away', away < MARK_FROM ? '0' : '1');
      // Without room beside the path the label stands high above it, at the end of a line.
      element.toggleAttribute('data-high', x > size.width - LABEL);
      // Labels sit on the side facing away from the planet.
      const outX = (point.x - centre.x) * size.width;
      const outY = (centre.y - point.y) * size.height;
      const length = Math.hypot(outX, outY) || 1;
      element.style.setProperty('--out-x', (outX / length).toFixed(3));
      element.style.setProperty('--out-y', (outY / length).toFixed(3));
    }
  });
  return null;
}

type Places = Partial<Record<MarkerId, State>>;

function findPlaces(planned: Trajectory, burnTime: number): Places {
  const places: Places = { burn: stateAt(planned, burnTime).state };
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
