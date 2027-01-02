import { Color, Euler, Quaternion, Vector3, type WebGLRenderer } from 'three';
import type { Screen } from '../../land/Screen.ts';
import { lessMotion } from '../../motion.ts';
import { planetMirror } from '../way/Deep.ts';
import { WHITE_SUN, WayFilm, type WayKit, aim } from '../way/WayFilm.ts';
import { Ice, type IceLook } from './Ice.ts';

/**
 * A view is said by what is seen: where the horizon lies, and where the ship stands in the picture.
 * So the ice is never lost, from thousands of kilometres down to ten.
 */
export interface View {
  /** Degrees to the right of the way ahead. */
  readonly yaw: number;
  /** Height of the horizon ahead in the picture, -1 to 1. */
  readonly horizon: number;
  /** Degrees from the lower to the upper edge. */
  readonly fov: number;
  /** m from the camera to the ship, and where the ship is in the picture, -1 to 1. */
  readonly far: number;
  readonly x: number;
  readonly y: number;
}
type Open<T> = { -readonly [Key in keyof T]: T[Key] };
/** What a picture shows. Kept and filled again, so that no picture leaves anything to clean up. */
export interface Sight {
  /** km from the middle of the moon. */
  x: number;
  y: number;
  /** Turns the ship around its wings. */
  lean: number;
  /** Its wings and its dish look at the Sun, and at the Earth, which is always near it. */
  home: boolean;
  readonly view: Open<View>;
  /** How much the ice below lights the ship, 0 to 1. */
  below: number;
  power: number;
  shake: number;
  ship: boolean;
}
/** Writes what lies between two views into `to`. */
export function blend(to: Open<View>, a: View, b: View, s: number): void {
  to.yaw = a.yaw + (b.yaw - a.yaw) * s;
  to.horizon = a.horizon + (b.horizon - a.horizon) * s;
  to.fov = a.fov + (b.fov - a.fov) * s;
  to.far = a.far + (b.far - a.far) * s;
  to.x = a.x + (b.x - a.x) * s;
  to.y = a.y + (b.y - a.y) * s;
}

const AXIS = new Vector3(0, 0, 1);
const EXPOSURE = 0.66;
/** The Sun as hot as in the other films near Jupiter. */
const SUNLIGHT = 7.5;

/** The ship over a moon of ice: what the dives and the end share. */
export abstract class IceFilm<Key extends string> extends WayFilm<Key> {
  protected readonly ice: Ice;
  protected readonly sight: Sight = {
    x: 0,
    y: 1,
    lean: 0,
    home: false,
    view: { yaw: 0, horizon: 0, fov: 40, far: 50, x: 0, y: 0 },
    below: 0,
    power: 1,
    shake: 0,
    ship: true,
  };
  readonly #look: IceLook;
  readonly #light = new Vector3();
  readonly #eye = new Vector3();
  readonly #at = new Vector3();
  readonly #up = new Vector3();
  readonly #turn = new Quaternion();

  protected constructor(kit: WayKit, look: IceLook, options = {}) {
    super(kit, options);
    this.#look = look;
    this.ice = this.own(new Ice(kit.gl, look));
    this.scene.environment = this.own(
      planetMirror(kit.gl, new Color(0.95, 0.93, 0.9), new Vector3(0, -1, 0), look.sun),
    );
  }

  /** One picture of `sight`: the ice, and the ship in front. */
  protected show(gl: WebGLRenderer, screen: Screen): void {
    const { camera, ship, reel } = this;
    const now = this.sight;
    const { view, lean } = now;
    const far = Math.hypot(now.x, now.y);
    const tall = Math.tan((view.fov * Math.PI) / 360);
    // The horizon lies lower the higher we are. Far away it is the edge of a ball below us.
    const pitch = -Math.acos(Math.min(1, this.#look.radius / far)) - Math.atan(view.horizon * tall);
    const yaw = (view.yaw * Math.PI) / 180;
    const down = -Math.atan2(now.x, now.y);
    const look = this.#at.set(
      Math.cos(pitch) * Math.cos(yaw),
      Math.sin(pitch),
      Math.cos(pitch) * Math.sin(yaw),
    );
    const up = this.#up.set(
      -Math.sin(pitch) * Math.cos(yaw),
      Math.cos(pitch),
      -Math.sin(pitch) * Math.sin(yaw),
    );
    const eye = this.#eye.copy(look).multiplyScalar(-view.far);
    eye.addScaledVector(up, -view.y * tall * view.far);
    eye.addScaledVector(RIGHT.crossVectors(look, up), -view.x * tall * camera.aspect * view.far);
    eye.applyAxisAngle(AXIS, down);
    look.applyAxisAngle(AXIS, down);
    up.applyAxisAngle(AXIS, down);
    aim(camera, eye, look.add(eye), up, view.fov);
    if (now.shake > 0 && !lessMotion.matches) {
      const { clock } = reel;
      const size = now.shake * 0.0016;
      camera.rotateZ(size * Math.sin(clock * 31));
      camera.rotateX(size * 0.7 * Math.sin(clock * 23 + 1));
      camera.updateMatrixWorld();
    }
    const { root } = ship;
    root.visible = now.ship;
    root.quaternion.copy(this.#turn.setFromAxisAngle(AXIS, now.home ? down : lean));
    if (now.home) root.quaternion.multiply(HOME);
    ship.update(reel.clock);
    this.#light.copy(this.#look.sun);
    this.shine(this.#light, WHITE_SUN, SUNLIGHT, ORIGIN, ship.size + 2);
    this.light.position.set(now.x / far, now.y / far, 0);
    this.light.color.setRGB(0.1, 0.115, 0.15);
    this.light.groundColor.setRGB(0.92, 0.95, 1).multiplyScalar(0.1 + 1.5 * now.below);
    this.scene.environmentIntensity = 0.3 + 0.55 * now.below;
    gl.toneMappingExposure = EXPOSURE;
    this.deep.draw(gl, camera, screen.drawn(true)[1], 0.34, 5.2);
    this.ice.set('power', now.power / EXPOSURE);
    this.ice.draw(gl, camera, now.x, now.y);
    gl.clearDepth();
    if (!now.ship) return;
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, camera);
  }
}
const ORIGIN = new Vector3();
const RIGHT = new Vector3();
/** From flying ahead to looking at the Sun, which stands on the right. */
const HOME = new Quaternion().setFromEuler(new Euler(1.05, Math.PI / 2, 0));
