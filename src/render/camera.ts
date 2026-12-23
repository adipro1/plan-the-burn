import { type PerspectiveCamera, Vector3 } from 'three';
import { stateAt } from '../sim/flight.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { COME_CLOSE } from '../game/pace.ts';
import { useGame } from '../state/gameStore.ts';
import { craftSize } from './CraftView.ts';
import { type PlanMotion, farthest, lessMotion } from './motion.ts';
import type { SampledPath } from './samplePath.ts';
import { EARTH_RADIUS, KM } from './scale.ts';
import { SUN } from './sunlight.ts';

export const FIELD_OF_VIEW = 30;
export const HALF_VIEW = Math.tan(((FIELD_OF_VIEW / 2) * Math.PI) / 180);

/**
 * Whether the camera shows the whole path. Until then the marks on it would only fly about.
 * `clear` is how far the path has been drawn, from 0 to 1. `visible` is the height of the part
 * of the picture above the panel, CSS pixels.
 */
export const approach = { arrived: true, clear: 1, visible: 1 };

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
const ARRIVAL = { height: 8.0e-6, sideways: 0.07, upwards: 0.25 };
/** Where the craft stands in the last picture of the film: a little right of and above the middle. */
const FILM_END = { right: 2.1e-7, rightOnTall: -1.8e-7, up: 1.3e-7 };
/** Seconds in which the film melts into the flight. The panel waits for that. */
const DISSOLVE = 0.7;
const BURN_VIEW = { height: 1.5e-5, sideways: -0.62, upwards: 0.2 };
/** The player's own spacecraft fills more of the picture. */
const OWN_BURN_VIEW = { height: 0.95e-5, sideways: -0.62, upwards: 0.2 };
/** Behind the agency's name: the craft against the sunrise it flies towards. */
const SUNRISE_VIEW = { height: 1.35e-5, sideways: -1.43, upwards: 0.1 };
/** A phone sees less to the sides, so it looks closer to the Sun. */
const SUNRISE_VIEW_TALL = { height: 1.35e-5, sideways: -1.63, upwards: 0.1 };
/** The name stands on the left, or at the top of a phone. Shares of the picture. */
const BESIDE_NAME = { right: 0.2, down: 0.1 };
/** Seconds the camera stays with the craft, and how long it takes to back away or come close. */
const ARRIVAL_HOLD = 2.1;
/** The craft for which the close views were made, m. */
const FIRST_CRAFT = 6.4;
/** The same after the film was skipped. */
const HURRIED_HOLD = 0.8;
const BACK_AWAY = 2.3;
const FOLLOW_AFTER = 0.55;
/**
 * The title: just before sunrise. The night side fills the lower part of the screen, with
 * city lights, and the Sun comes up behind the edge of the planet.
 * `left` and `down` are how far the Sun stands from the middle of the picture, rad.
 * `around` turns the camera about the line to the Sun and so chooses the ground below.
 */
const TITLE_WIDE = { distance: 8.3, left: 0.2, down: 0.135, around: 0.9 };
const TITLE_TALL = {
  distance: 11,
  left: 0.045,
  down: 0.05,
  around: 0.8,
};
/** On large screens the radio covers the lower right corner, where a falling path ends. CSS pixels. */
const RADIO = 150;
/** Room for the label under a round orbit on a phone. CSS pixels. */
const LABEL_BELOW = 30;
/** On a phone the numbers lie across the top, and the planet stays below them. CSS pixels. */
const HEADER_ON_TALL_SCREEN = 152;
/** Pictures smaller than this are close, larger than that are wide. Scene units. */
const CLOSE_HEIGHT = 6;
const WIDE_HEIGHT = 15;
/**
 * Where the burn sits across the picture, from left to right. It never moves sideways while
 * the camera backs away, so the handle stays under the player's finger.
 */
const BURN_AT_WIDE_SCREEN = 0.46;
const BURN_AT_TALL_SCREEN = 0.5;
/** Share of the width on both sides that stays free, for the numbers on the left. */
const EDGE = 0.17;
/** Headquarters looks down on the orbits at an angle, so that they stand around the planet. */
const HOME = { sideways: 0.35, upwards: 0.62 };
/** Around a whole orbit in the middle of the picture. */
const AROUND = 1.17;
/** The goal is shown while planning, unless it is so far away that the craft would be lost, scene units. */
const GOAL_IN_VIEW = 10.5;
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
  /** The last picture was headquarters or the workshop. */
  #atHome = false;
  /** 0 at the craft, 1 at the view of the whole path. */
  #zoom = 1;
  #hold = 0;
  /** When the camera came to the craft. The film ends there, so the view starts without drift. */
  #arrived = 0;
  #near: Pick<Shot, 'height' | 'sideways' | 'upwards'> = ARRIVAL;
  /** Share of the picture that the numbers cover at the top. */
  #covered = 0;
  /** The same at the bottom. */
  #coveredBelow = 0;
  /** Height of the panel that lies over the lower part of the picture, CSS pixels. */
  #panel = 0;

  update(
    camera: PerspectiveCamera,
    { width, height: full }: { width: number; height: number },
    panel: number,
    motion: PlanMotion,
    flownPath: SampledPath | null,
    seconds: number,
  ) {
    // The picture fills the whole page. What matters is composed in the part above the panel,
    // and it moves smoothly when the panel changes.
    const { stage, settled, settle } = useGame.getState();
    if (stage === 'flight' && this.#hold > 0 && this.#time - this.#arrived < DISSOLVE) panel = 0;
    this.#panel += (panel - this.#panel) * (lessMotion.matches ? 1 : 1 - Math.exp(-6 * seconds));
    if (Math.abs(panel - this.#panel) < 0.5 || stage === 'title') this.#panel = panel;
    const height = Math.max(1, full - this.#panel);
    approach.visible = height;
    camera.setViewOffset(width, height, 0, 0, width, full);
    if (settled !== approach.arrived) settle(approach.arrived);
    const aspect = width / height;
    this.#covered = aspect > 1.2 ? 0 : HEADER_ON_TALL_SCREEN / height;
    const { phase, flown, planned } = useFlight.getState();
    this.#coveredBelow =
      aspect > 1.2
        ? // Without motion the picture must not make room only sometimes.
          (planned.over !== null || lessMotion.matches) && phase === 'planning'
          ? RADIO / height
          : 0
        : LABEL_BELOW / height;
    this.#time += seconds;
    const burning =
      flown?.burns.some((burn) => clock.t >= burn.ignition && clock.t < burn.cutoff) ?? false;
    let rate = 9;

    if (stage === 'title') {
      this.#title(camera, aspect);
      this.#onTitle = true;
      return;
    } else if (stage === 'headquarters') {
      this.#home(aspect);
      rate = lessMotion.matches || this.#onTitle ? Infinity : 2.6;
      if (rate === Infinity) this.#shot.height = 0;
      this.#onTitle = false;
      this.#atHome = true;
    } else if (useFlight.getState().mission.placedBurn === undefined) {
      this.#around(aspect, (phase !== 'planning' && flownPath) || motion.path, motion.path);
      rate = phase === 'flying' ? 3.2 : 6;
      if (lessMotion.matches) rate = Infinity;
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
    if (stage !== 'headquarters' && (this.#onTitle || this.#atHome)) {
      // The flight opens on the craft, where the film ends.
      this.#onTitle = this.#atHome = false;
      rate = Infinity;
      this.#near = ARRIVAL;
      this.#zoom = 0;
      this.#hold = ARRIVAL_HOLD;
      this.#arrived = this.#time;
    }
    // The first picture is right at once.
    const share = shot.height === 0 || rate === Infinity ? 1 : 1 - Math.exp(-rate * seconds);
    for (const key of ['x', 'y', 'height', 'sideways', 'upwards'] as const) {
      shot[key] += (this.#wanted[key] - shot[key]) * share;
    }
    const view = this.#approach(shot, motion, aspect, seconds);
    const shake = burning && !lessMotion.matches ? view.height * 0.0022 : 0;
    // The craft steps aside for the name.
    const aside = stage === 'founded' ? view.height * (1 - this.#zoom) : 0;
    const film = this.#near === ARRIVAL ? 1 - this.#zoom : 0;
    const beside =
      (aspect > 1.2 ? aside * aspect * BESIDE_NAME.right : 0) +
      film * (aspect > 1.2 ? FILM_END.right : FILM_END.rightOnTall);
    const below = (aspect > 1.2 ? 0 : aside * BESIDE_NAME.down) - film * FILM_END.up;
    this.#target.set(
      view.x + shake * Math.sin(this.#time * 71),
      view.y + shake * Math.sin(this.#time * 93 + 1),
      0,
    );
    // To the left on the screen is towards +x and, seen at an angle, away from the camera.
    this.#target.x += beside * Math.cos(view.sideways) * Math.cos(view.lean);
    this.#target.y += beside * Math.cos(view.sideways) * Math.sin(view.lean) + below;
    this.#target.z -= beside * Math.sin(view.sideways);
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
      this.#target.z - Math.cos(view.sideways) * flat,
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

  #title(camera: PerspectiveCamera, aspect: number): void {
    const { distance, left, down, around } = aspect > 1.2 ? TITLE_WIDE : TITLE_TALL;
    // The camera moves slowly along its orbit, so the Sun rises a little and sinks again.
    const rise = lessMotion.matches ? 0 : 0.006 * Math.sin(this.#time * 0.11);
    const side = new Vector3(0, 0, 1).cross(SUN).normalize().applyAxisAngle(SUN, around);
    // From here the edge of the planet lies exactly in front of the Sun.
    const edge = Math.asin(EARTH_RADIUS / distance);
    const toPlanet = SUN.clone().applyAxisAngle(side, edge + 0.012 + rise);
    camera.position.copy(toPlanet).multiplyScalar(-distance);
    camera.up.copy(toPlanet).negate();
    const look = SUN.clone().applyAxisAngle(side, down);
    const up = toPlanet.clone().negate().projectOnPlane(look).normalize();
    look.applyAxisAngle(up, left);
    camera.near = 0.05;
    camera.lookAt(look.add(camera.position));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Earth with the orbits of the agency and the goal of the job that is being looked at. */
  #home(aspect: number): void {
    const { job } = useGame.getState();
    const { highest, lowest } = job.standard.goal;
    const height = Number.isFinite(highest.to) ? highest.best : lowest.to + 540;
    const reach = Math.max(EARTH_RADIUS * 1.32, EARTH_RADIUS + height * KM);
    const wanted = this.#wanted;
    // The panels at both sides leave only the middle free.
    wanted.height = Math.max(reach * 2.35, (reach * 2 * AROUND) / (aspect * 0.46));
    wanted.x = wanted.y = 0;
    wanted.sideways = HOME.sideways + (lessMotion.matches ? 0 : 0.04 * Math.sin(this.#time * 0.1));
    wanted.upwards = HOME.upwards;
  }

  /** Shows whole orbits with Earth in the middle, so that the picture stays calm while burns move. */
  #around(aspect: number, path: SampledPath, planned: SampledPath): void {
    const { terms } = useFlight.getState();
    const goal = EARTH_RADIUS + terms.goal.highest.best * KM;
    const reach = Math.max(
      EARTH_RADIUS * 1.12,
      farthest(path),
      farthest(planned),
      goal < GOAL_IN_VIEW ? goal : 0,
    );
    const wanted = this.#wanted;
    wanted.height = Math.max(reach * 2 * AROUND, (reach * 2 * AROUND) / (aspect * (1 - EDGE)));
    wanted.x = wanted.y = 0;
    wanted.sideways = WIDE.sideways;
    wanted.upwards = 0.16;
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
    wanted.height = Math.max(
      ((top - bottom) * MARGIN) / (1 - this.#covered - this.#coveredBelow),
      width / aspect,
    );
    const wide = smooth((wanted.height - CLOSE_HEIGHT) / (WIDE_HEIGHT - CLOSE_HEIGHT));
    wanted.x = (burnAt - 0.5) * wanted.height * aspect;
    wanted.y = (bottom + top) / 2 + (wanted.height * (this.#covered - this.#coveredBelow)) / 2;
    wanted.sideways = CLOSE.sideways + (WIDE.sideways - CLOSE.sideways) * wide;
    wanted.upwards = CLOSE.upwards + (WIDE.upwards - CLOSE.upwards) * wide;
  }

  /**
   * Goes between the craft and the whole path. The picture grows a million times on the way,
   * so it grows by the same factor every moment, and the craft never leaves it.
   */
  #approach(far: Shot, motion: PlanMotion, aspect: number, seconds: number): Shot {
    const { phase, flown, planned, burns, correcting, mission } = useFlight.getState();
    const { stage } = useGame.getState();
    approach.arrived = true;
    approach.clear = 1;
    if (stage === 'title' || stage === 'headquarters' || lessMotion.matches) return far;
    const burn = flown?.burns.find((one) => clock.t < one.cutoff);
    // On the first flight the camera comes at once. Later it comes when the engine is about to fire.
    const soon =
      burn !== undefined &&
      !correcting &&
      (mission.placedBurn !== undefined ||
        (burn.ignition - clock.t) / Math.max(1, clock.warp) < COME_CLOSE);
    let close = false;
    if (stage === 'launch') {
      // The film covers the scene, which already waits in its first view.
      this.#zoom = 0;
      this.#hold = ARRIVAL_HOLD;
      this.#near = ARRIVAL;
      this.#arrived = this.#time;
    } else if (stage === 'founded') {
      const view = aspect > 1.2 ? SUNRISE_VIEW : SUNRISE_VIEW_TALL;
      if (this.#near !== view) this.#zoom = 0;
      this.#near = view;
      close = true;
    } else if (phase === 'flying' && soon) {
      if (this.#zoom > 0.5)
        this.#near = mission.placedBurn === undefined ? OWN_BURN_VIEW : BURN_VIEW;
      this.#hold = FOLLOW_AFTER;
      close = true;
    } else if (phase === 'planning' && this.#near !== ARRIVAL) {
      // Another try starts with the whole path at once.
      this.#near = ARRIVAL;
      this.#zoom = 1;
    } else if (phase === 'planning' && (burns.some(({ push }) => push !== 0) || motion.moving)) {
      // The player has already started: do not make them wait.
      this.#hold = 0;
    } else if (phase === 'planning' && useGame.getState().hurried) {
      this.#hold = Math.min(this.#hold, HURRIED_HOLD);
    }
    if (close) this.#zoom = Math.max(0, this.#zoom - seconds / COME_CLOSE);
    else if (this.#hold > 0) this.#hold -= seconds;
    else this.#zoom = Math.min(1, this.#zoom + seconds / BACK_AWAY);
    approach.arrived = this.#zoom > 0.93;
    // On later flights the path shows early, so that a lone arrow is never all there is to see.
    const from = mission.placedBurn === undefined ? 0.4 : 0.62;
    approach.clear = stage === 'founded' ? 0 : smooth((this.#zoom - from) / 0.36);
    if (this.#zoom === 1) return far;

    const { state } = stateAt(flown ?? planned, clock.t);
    const near = this.#near;
    // It leaves gently and arrives gently.
    const way = smooth(this.#zoom);
    // On an upright screen the craft needs more room to fit in from end to end.
    const size = Math.max(1, craftSize.now / FIRST_CRAFT);
    const closest = near.height * size * Math.max(1, 1.11 / aspect);
    const height = Math.exp(Math.log(closest) * (1 - way) + Math.log(far.height) * way);
    // It stays in the middle until the curve of the planet has come into view.
    const share = ((height - closest) / (far.height - closest)) * smooth((way - 0.5) / 0.5);
    // Turning with the way out keeps the horizon calm while the planet comes into view.
    const turn = smooth((way - 0.55) / 0.45);
    const drift = 0.05 * Math.sin((this.#time - this.#arrived) * 0.35) * (1 - way);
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
