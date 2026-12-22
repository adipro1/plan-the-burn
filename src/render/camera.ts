import { type PerspectiveCamera, Vector3 } from 'three';
import type { Trajectory } from '../sim/flight.ts';
import { stateAt } from '../sim/flight.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { type PlanMotion, lessMotion } from './motion.ts';
import type { SampledPath } from './samplePath.ts';
import { EARTH_RADIUS, KM } from './scale.ts';

export const FIELD_OF_VIEW = 30;
const HALF_VIEW = Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180);

/** What the camera looks at: a point in the flight plane, how much around it, and from where. */
interface Shot {
  x: number;
  y: number;
  /** Height of the picture at that point, in scene units. */
  height: number;
  /** Turned towards the front (+) or the back (-) of the craft, rad. */
  sideways: number;
  /** Raised above the horizon, rad. */
  upwards: number;
}

const WIDE = { sideways: 0.1, upwards: 0.07 };
const CLOSE = { sideways: -0.12, upwards: 0.42 };
const CHASE = { sideways: -0.62, upwards: 0.3, height: 1.9 };
/** Pictures smaller than this are close, larger than that are wide. Scene units. */
const CLOSE_HEIGHT = 6;
const WIDE_HEIGHT = 15;
/**
 * Where the burn sits across the picture, from left to right. It never moves sideways while
 * the camera backs away, so the handle stays under the player's finger.
 */
const BURN_AT_WIDE_SCREEN = 0.42;
const BURN_AT_TALL_SCREEN = 0.5;
/** Share of the width on both sides that stays free, for the numbers on the left. */
const EDGE = 0.1;
/** Share of the picture kept free around the path. */
const MARGIN = 1.24;

/**
 * Drives the camera. It starts near the craft and moves back exactly as far as the path
 * reaches, so a stronger burn visibly opens up the planet. During the burn it rides along.
 */
export class CameraDriver {
  readonly #shot: Shot = { x: 0, y: 0, height: 0, sideways: 0, upwards: 0 };
  readonly #wanted: Shot = { x: 0, y: 0, height: 0, sideways: 0, upwards: 0 };
  readonly #target = new Vector3();
  #time = 0;

  update(
    camera: PerspectiveCamera,
    aspect: number,
    motion: PlanMotion,
    flownPath: SampledPath | null,
    seconds: number,
  ) {
    const { phase, flown } = useFlight.getState();
    this.#time += seconds;
    const burn = flown?.burns[0];
    const burning = burn !== undefined && clock.t >= burn.ignition && clock.t < burn.cutoff;
    let rate = 9;

    if (lessMotion.matches) {
      this.#frame(aspect, null);
      rate = Infinity;
    } else if (phase === 'planning' || !flown || !flownPath) {
      this.#frame(aspect, motion.path);
    } else if (phase === 'flying' && burn && clock.t < burn.cutoff) {
      this.#follow(flown);
      rate = 6;
    } else {
      this.#frame(aspect, flownPath);
      rate = 3.2;
    }

    const shot = this.#shot;
    // The first picture is right at once.
    const share = shot.height === 0 || rate === Infinity ? 1 : 1 - Math.exp(-rate * seconds);
    for (const key of ['x', 'y', 'height', 'sideways', 'upwards'] as const) {
      shot[key] += (this.#wanted[key] - shot[key]) * share;
    }
    const shake = burning && !lessMotion.matches ? shot.height * 0.0022 : 0;
    this.#target.set(
      shot.x + shake * Math.sin(this.#time * 71),
      shot.y + shake * Math.sin(this.#time * 93 + 1),
      0,
    );
    const distance = shot.height / 2 / HALF_VIEW;
    const flat = Math.cos(shot.upwards) * distance;
    camera.position.set(
      this.#target.x - Math.sin(shot.sideways) * flat,
      this.#target.y + Math.sin(shot.upwards) * distance,
      -Math.cos(shot.sideways) * flat,
    );
    camera.lookAt(this.#target);
    // The marks on the page are placed before the picture is drawn, so they need this now.
    camera.updateMatrixWorld();
  }

  /** Shows a whole path, or the whole planet when there is none. */
  #frame(aspect: number, path: SampledPath | null): void {
    let left = -EARTH_RADIUS;
    let right = EARTH_RADIUS;
    let bottom = -EARTH_RADIUS;
    let top = EARTH_RADIUS * 1.06;
    if (path) {
      left = bottom = Infinity;
      right = top = -Infinity;
      for (let i = 0; i < path.times.length; i++) {
        const x = path.positions[i * 3] ?? 0;
        const y = path.positions[i * 3 + 1] ?? 0;
        left = Math.min(left, x);
        right = Math.max(right, x);
        bottom = Math.min(bottom, y);
        top = Math.max(top, y);
      }
    }
    const wanted = this.#wanted;
    const burnAt = aspect > 1.2 ? BURN_AT_WIDE_SCREEN : BURN_AT_TALL_SCREEN;
    const edge = aspect > 1.2 ? EDGE : EDGE / 2;
    // On the screen, right is the direction of flight, which is -x here. The burn is at x = 0.
    const width = Math.max(right / (burnAt - edge), -left / (1 - burnAt - edge));
    wanted.height = Math.max((top - bottom) * MARGIN, width / aspect);
    const wide = smooth((wanted.height - CLOSE_HEIGHT) / (WIDE_HEIGHT - CLOSE_HEIGHT));
    wanted.x = (burnAt - 0.5) * wanted.height * aspect;
    wanted.y = (bottom + top) / 2;
    wanted.sideways = CLOSE.sideways + (WIDE.sideways - CLOSE.sideways) * wide;
    wanted.upwards = CLOSE.upwards + (WIDE.upwards - CLOSE.upwards) * wide;
  }

  #follow(flown: Trajectory): void {
    const { state } = stateAt(flown, clock.t);
    const wanted = this.#wanted;
    wanted.x = state.x * KM;
    wanted.y = state.y * KM;
    wanted.height = CHASE.height;
    wanted.sideways = CHASE.sideways;
    wanted.upwards = CHASE.upwards;
  }
}

function smooth(value: number): number {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}
