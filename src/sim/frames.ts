import { moonVectors } from './bodies.ts';
import type { State } from './state.ts';

/** The same moment, measured from the centre of Earth. */
export function toEarthFrame(state: State, moonPhase0: number): State {
  if (state.body === 'earth') return state;
  const moon = moonVectors(moonPhase0, state.t);
  return {
    body: 'earth',
    t: state.t,
    x: state.x + moon.x,
    y: state.y + moon.y,
    vx: state.vx + moon.vx,
    vy: state.vy + moon.vy,
  };
}

/** The same moment, measured from the centre of the moving Moon. */
export function toMoonFrame(state: State, moonPhase0: number): State {
  if (state.body === 'moon') return state;
  const moon = moonVectors(moonPhase0, state.t);
  return {
    body: 'moon',
    t: state.t,
    x: state.x - moon.x,
    y: state.y - moon.y,
    vx: state.vx - moon.vx,
    vy: state.vy - moon.vy,
  };
}
