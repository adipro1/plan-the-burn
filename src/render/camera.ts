import { type PerspectiveCamera, Vector3 } from 'three';
import { stateAt } from '../sim/flight.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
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
  /** Turned in the plane of flight, rad. */
  lean: number;
}

const WIDE = { sideways: 0.1, upwards: 0.07 };
const CLOSE = { sideways: -0.12, upwards: 0.42 };
/**
 * Close to the spacecraft. `height` is again the height of the picture: about ten metres.
 * The first is the view in which the launch film ends.
 */
const ARRIVAL = { height: 9.4e-6, sideways: 0.02, upwards: 0.25 };
const BURN_VIEW = { height: 1.9e-5, sideways: -0.62, upwards: 0.2 };
/** Seconds the camera stays with the craft, and how long it takes to back away or come close. */
const ARRIVAL_HOLD = 0.9;
const BACK_AWAY = 2.3;
const COME_CLOSE = 0.95;
const FOLLOW_AFTER = 0.55;
/**
 * The title: the planet fills the screen, night and city lights on the left where the name
 * stands, day on the right. `right` and `up` move the picture, in scene units.
 */
const TITLE = { x: 0, y: 0, sideways: -2.15, upwards: 0.3 };
const TITLE_WIDE = { height: 9.6, right: -2.9, up: 2.1 };
const TITLE_TALL = { height: 19, right: 1.2, up: -3.6 };
/** On a phone the numbers lie across the top, and the planet stays below them. CSS pixels. */
const HEADER_ON_TALL_SCREEN = 128;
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
  readonly #shot: Shot = { x: 0, y: 0, height: 0, sideways: 0, upwards: 0, lean: 0 };
  readonly #wanted: Shot = { x: 0, y: 0, height: 0, sideways: 0, upwards: 0, lean: 0 };
  readonly #view: Shot = { x: 0, y: 0, height: 0, sideways: 0, upwards: 0, lean: 0 };
  readonly #target = new Vector3();
  #time = 0;
  #onTitle = false;
  /** 0 at the craft, 1 at the view of the whole path. */
  #zoom = 1;
  #hold = 0;
  #near: Pick<Shot, 'height' | 'sideways' | 'upwards'> = ARRIVAL;
  /** Share of the picture that the numbers cover at the top. */
  #covered = 0;

  update(
    camera: PerspectiveCamera,
    { width, height }: { width: number; height: number },
    motion: PlanMotion,
    flownPath: SampledPath | null,
    seconds: number,
  ) {
    const aspect = width / height;
    this.#covered = aspect > 1.2 ? 0 : HEADER_ON_TALL_SCREEN / height;
    const { phase, flown } = useFlight.getState();
    this.#time += seconds;
    const burn = flown?.burns[0];
    const burning = burn !== undefined && clock.t >= burn.ignition && clock.t < burn.cutoff;
    let rate = 9;

    if (useGame.getState().stage === 'title') {
      Object.assign(this.#wanted, TITLE, {
        height: (aspect > 1.2 ? TITLE_WIDE : TITLE_TALL).height,
      });
      // A slow drift, so the planet feels alive.
      if (!lessMotion.matches) this.#wanted.sideways += 0.05 * Math.sin(this.#time * 0.08);
      this.#onTitle = true;
      rate = Infinity;
    } else if (lessMotion.matches) {
      this.#frame(aspect, null);
      rate = Infinity;
    } else if (phase === 'planning' || !flown || !flownPath) {
      this.#frame(aspect, motion.path);
    } else {
      this.#frame(aspect, flownPath);
      rate = 3.2;
    }

    const shot = this.#shot;
    if (this.#onTitle && useGame.getState().stage !== 'title') {
      // The flight opens on the craft, where the film ends.
      this.#onTitle = false;
      rate = Infinity;
      this.#near = ARRIVAL;
      this.#zoom = 0;
      this.#hold = ARRIVAL_HOLD;
    }
    // The first picture is right at once.
    const share = shot.height === 0 || rate === Infinity ? 1 : 1 - Math.exp(-rate * seconds);
    for (const key of ['x', 'y', 'height', 'sideways', 'upwards'] as const) {
      shot[key] += (this.#wanted[key] - shot[key]) * share;
    }
    const view = this.#approach(shot, motion, seconds);
    const shake = burning && !lessMotion.matches ? view.height * 0.0022 : 0;
    this.#target.set(
      view.x + shake * Math.sin(this.#time * 71),
      view.y + shake * Math.sin(this.#time * 93 + 1),
      0,
    );
    if (this.#onTitle) {
      const { right, up } = aspect > 1.2 ? TITLE_WIDE : TITLE_TALL;
      this.#target.set(-Math.cos(shot.sideways) * right, up, Math.sin(shot.sideways) * right);
    }
    const distance = view.height / 2 / HALF_VIEW;
    const flat = Math.cos(view.upwards) * distance;
    // `lean` turns the whole picture, so that the ground under the craft is always below.
    const right = -Math.sin(view.sideways) * flat;
    const up = Math.sin(view.upwards) * distance;
    const cos = Math.cos(view.lean);
    const sin = Math.sin(view.lean);
    camera.position.set(
      this.#target.x + right * cos - up * sin,
      this.#target.y + right * sin + up * cos,
      -Math.cos(view.sideways) * flat,
    );
    camera.up.set(-sin, cos, 0);
    // Close to the craft the ground is only 200 km away.
    const near = Math.min(0.2, Math.max(0.02, distance * 0.1));
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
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
    wanted.height = Math.max(((top - bottom) * MARGIN) / (1 - this.#covered), width / aspect);
    const wide = smooth((wanted.height - CLOSE_HEIGHT) / (WIDE_HEIGHT - CLOSE_HEIGHT));
    wanted.x = (burnAt - 0.5) * wanted.height * aspect;
    wanted.y = (bottom + top) / 2 + (wanted.height * this.#covered) / 2;
    wanted.sideways = CLOSE.sideways + (WIDE.sideways - CLOSE.sideways) * wide;
    wanted.upwards = CLOSE.upwards + (WIDE.upwards - CLOSE.upwards) * wide;
  }

  /**
   * Goes between the craft and the whole path. The picture grows a million times on the way,
   * so it grows by the same factor every moment, and the craft never leaves it.
   */
  #approach(far: Shot, motion: PlanMotion, seconds: number): Shot {
    const { phase, flown, planned, deltaV } = useFlight.getState();
    const { stage } = useGame.getState();
    if (stage === 'title' || lessMotion.matches) return far;
    const burn = flown?.burns.at(-1);
    let close = false;
    if (stage === 'launch') {
      // The film covers the scene, which already waits in its first view.
      this.#zoom = 0;
      this.#hold = ARRIVAL_HOLD;
      this.#near = ARRIVAL;
    } else if (phase === 'flying' && burn && clock.t < burn.cutoff) {
      if (this.#zoom > 0.5) this.#near = BURN_VIEW;
      this.#hold = FOLLOW_AFTER;
      close = true;
    } else if (phase === 'planning' && (deltaV > 0 || motion.speed !== 0)) {
      // The player has already started: do not make them wait.
      this.#hold = 0;
    }
    if (close) this.#zoom = Math.max(0, this.#zoom - seconds / COME_CLOSE);
    else if (this.#hold > 0) this.#hold -= seconds;
    else this.#zoom = Math.min(1, this.#zoom + seconds / BACK_AWAY);
    if (this.#zoom === 1) return far;

    const { state } = stateAt(flown ?? planned, clock.t);
    const near = this.#near;
    // It leaves gently and arrives gently.
    const way = smooth(this.#zoom);
    const height = Math.exp(Math.log(near.height) * (1 - way) + Math.log(far.height) * way);
    const share = (height - near.height) / (far.height - near.height);
    // Turning with the way out keeps the horizon calm while the planet comes into view.
    const turn = smooth((way - 0.55) / 0.45);
    const drift = 0.05 * Math.sin(this.#time * 0.35) * (1 - way);
    const view = this.#view;
    view.x = state.x * KM + (far.x - state.x * KM) * share;
    view.y = state.y * KM + (far.y - state.y * KM) * share;
    view.height = height;
    view.lean = Math.atan2(-state.x, state.y) * (1 - turn);
    view.sideways = near.sideways + drift + (far.sideways - near.sideways) * turn;
    view.upwards = near.upwards + (far.upwards - near.upwards) * turn;
    return view;
  }
}

function smooth(value: number): number {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}
