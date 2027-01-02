import { Color, Euler, Matrix4, type Texture, Vector3, type WebGLRenderer } from 'three';
import { NEAR_MARS } from '../../../game/company/europa/voyage.ts';
import type { RoverDesign } from '../../../game/company/mars/rover.ts';
import { PULL, RADIUS, passOf } from '../../../sim/europa/way.ts';
import type { Screen } from '../../land/Screen.ts';
import { Sky } from '../../mars/Sky.ts';
import { air, ground } from '../../mars/air.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import { type Pass, passAt } from '../../mars/voyage/pass.ts';
import { type MarsPictures, marsPictures } from '../../mars/voyage/pictures.ts';
import { planetMirror } from './Deep.ts';
import { RoverView } from './RoverView.ts';
import { WayFilm, type WayKit, aim } from './WayFilm.ts';

/** Past Mars, over the old rover. */
export type MarsPassBeat = 'comes' | 'past' | 'photo' | 'dusk' | 'star' | 'sleeps' | 'away';
export interface MarsPassNow {
  beat: MarsPassBeat;
  /** km over the ground, and km/s against Mars. */
  height: number;
  speed: number;
  /** How close the planet feels, 0 to 1. */
  near: number;
}
const SUN = new Vector3(-0.5, 0.5, 0.72).normalize();
const LIGHT = new Color(1, 0.955, 0.89);
const AXIS = new Vector3(0, 0, 1);
const GLOBE = new Euler(0.25, 2.5, -0.15);
const POWER = 9;
const IN_ROOM: ReadonlySet<MarsPassBeat> = new Set(['photo', 'dusk', 'star', 'sleeps']);

/** The pass as the ship flies it. How fast it is at its lowest point follows from how it comes. */
export function marsPass(near: boolean): Pass & { readonly height: number } {
  const { comes, height: right } = passOf('mars');
  const height = near ? NEAR_MARS : right;
  const low = RADIUS.mars + height;
  const fast = Math.sqrt(comes ** 2 + (2 * PULL.mars) / low);
  return { mu: PULL.mars, radius: RADIUS.mars, low, before: fast, after: fast, burns: 1, height };
}

export class MarsPassScene extends WayFilm<MarsPassBeat> {
  readonly now: MarsPassNow;
  readonly pass: ReturnType<typeof marsPass>;
  readonly #near: boolean;
  readonly #sky: Sky;
  readonly #room: RoverView;
  readonly #pictures: MarsPictures;
  readonly #noise: Texture;
  readonly #eye = new Vector3();
  readonly #look = new Vector3();
  readonly #up = new Vector3();
  #made = false;

  private constructor(
    kit: WayKit,
    pictures: MarsPictures,
    near: boolean,
    sees: boolean,
    rover: RoverDesign,
    bent: boolean,
  ) {
    super(kit);
    this.pass = marsPass(near);
    this.#near = near;
    this.#pictures = pictures;
    this.#noise = kit.noise;
    this.now = { beat: 'comes', height: 0, speed: 0, near: 0 };
    if (bent) this.ship.bend(1);
    this.#sky = this.own(new Sky(pictures.map));
    const mirror = this.own(
      planetMirror(kit.gl, new Color(0.62, 0.36, 0.2), new Vector3(0, -1, 0), SUN),
    );
    this.scene.environment = mirror;
    this.#room = this.own(new RoverView(pictures, kit.noise, mirror, kit.livery, rover));
    const shots: [MarsPassBeat, number][] = [
      ['comes', 5.6],
      ['past', near ? 6 : 6.6],
    ];
    if (near) shots.push(['photo', 4.4]);
    if (sees) shots.push(['dusk', 4.4], ['star', 6.4]);
    else shots.push(['sleeps', 5.4]);
    shots.push(['away', 4.8]);
    this.reel.set(line(...shots));
  }
  static async make(
    kit: WayKit,
    near: boolean,
    sees: boolean,
    rover: RoverDesign,
    bent: boolean,
  ): Promise<MarsPassScene> {
    return new MarsPassScene(kit, await marsPictures(), near, sees, rover, bent);
  }

  #time(beat: MarsPassBeat, share: number): number {
    if (beat === 'comes') return mix(-5200, -1500, 1 - (1 - share) ** 1.5);
    if (beat === 'past') return mix(-330, 300, share);
    return mix(2300, 4400, share);
  }

  protected paint(gl: WebGLRenderer, screen: Screen, seconds: number): void {
    const { shot, share } = this.reel.now();
    const beat = shot.key;
    const { now, ship, camera } = this;
    const { clock } = this.reel;
    now.beat = beat;
    now.near =
      beat === 'past' ? (this.#near ? 0.35 : 0.15) : beat === 'dusk' || beat === 'star' ? 0.22 : 0;
    if (!this.#made) {
      this.#made = true;
      this.#room.make();
    }
    if (beat === 'photo' || beat === 'dusk' || beat === 'star' || beat === 'sleeps') {
      screen.begin(gl, true);
      this.#room.draw(gl, screen, camera.aspect, beat, share, clock, seconds === 0);
      screen.end(gl);
      return;
    }
    const t = this.#time(beat, share);
    const state = passAt(this.pass, t);
    const far = Math.hypot(state.x, state.y);
    now.height = far - this.pass.radius;
    now.speed = Math.hypot(state.vx, state.vy);
    const flies = Math.atan2(state.vy, state.vx);
    const s = smooth(0, 1, share);
    ship.root.rotation.set(0.03 * Math.sin(clock * 0.4), 0, flies);
    ship.update(clock);
    this.jet.set(0, clock, -1e9);
    const fills = Math.min(1, (this.pass.radius / far) ** 2 * 2.4);
    this.light.position.set(state.x, state.y, 0).normalize();
    this.light.color.setRGB(0.07, 0.075, 0.09);
    this.light.groundColor.setRGB(1.05, 0.52, 0.27).multiplyScalar(0.06 + 1.3 * fills);
    this.scene.environmentIntensity = 0.2 + 0.5 * fills;
    let lean = flies;
    let fov = 42;
    if (beat === 'comes') {
      // Over its shoulder, towards the planet that grows.
      this.#eye.set(mix(-25, -20, s), mix(6.5, 4.6, s), mix(13, 15, s));
      this.#look.set(12, mix(0.5, -1.5, s), mix(-3, -2, s));
    } else if (beat === 'past') {
      // The camera looks down as far as needed to have the ground behind the ship.
      lean = Math.atan2(state.y, state.x) - Math.PI / 2;
      const low = 0.92 * Math.acos(this.pass.radius / far);
      const away = this.#near ? 19 : 28;
      this.#eye.set(mix(-9, 11, share), away * Math.sin(low), away * Math.cos(low));
      this.#look.set(mix(-1, 1.5, share), this.#near ? -3.2 : -2.2, 0);
      fov = 48;
    } else {
      // Mars stays behind, already small.
      this.#eye.set(mix(24, 27, s), mix(5, 6.5, s), mix(11, 15, s));
      this.#look.set(-5, 1, -1);
      fov = 40;
    }
    this.#eye.applyAxisAngle(AXIS, lean);
    this.#look.applyAxisAngle(AXIS, lean);
    aim(camera, this.#eye, this.#look, this.#up.set(0, 1, 0).applyAxisAngle(AXIS, lean), fov);
    this.shine(SUN, LIGHT, 9.5, this.ship.root.position, 18);
    // All films on Mars share these values, so each takes them back when it draws.
    ground.tile.value = this.#pictures.tile;
    ground.sun.value.copy(SUN);
    air.noise.value = this.#noise;
    air.power.value = POWER;
    gl.toneMappingExposure = 0.66;
    screen.begin(gl, true);
    this.#sky.toMars.set(-state.x, -state.y, 0);
    this.#sky.turn.setFromMatrix4(TURN.makeRotationFromEuler(GLOBE));
    this.#sky.draw(gl, camera, far - this.pass.radius, true);
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, camera);
    screen.end(gl);
  }
}
/** Whether the numbers of the ship mean something in this view. */
export const onBoard = (beat: MarsPassBeat): boolean => !IN_ROOM.has(beat);
const TURN = new Matrix4();
