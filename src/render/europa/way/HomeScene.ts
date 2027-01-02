import { Color, PerspectiveCamera, Quaternion, Vector3, type WebGLRenderer } from 'three';
import { PULL, RADIUS, passOf } from '../../../sim/europa/way.ts';
import type { Screen } from '../../land/Screen.ts';
import { spaceMirror } from '../../land/own/meet/effects.ts';
import { EarthBall } from '../../mars/voyage/EarthBall.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import { type Pass, passAt } from '../../mars/voyage/pass.ts';
import { Town, switched } from './Town.ts';
import { WHITE_SUN, WayFilm, type WayKit, aim } from './WayFilm.ts';
import { GROUPS } from './townPlan.ts';

/** Past home at night, over the own town. */
export type HomeBeat = 'comes' | 'night' | 'coast' | 'lights' | 'back' | 'saw' | 'on';
export interface HomeNow {
  beat: HomeBeat;
  /** km over the ground, and km/s against the Earth. */
  height: number;
  speed: number;
  /** How many times a quarter of the town has been switched, and which way the last time. */
  groups: number;
  on: boolean;
}
/** What the player has asked for: all lights on, off and on again, or nothing. */
export type Lights = 0 | 1 | null;
/** Share of the lamps that burn: on a usual night, and when everybody helps. */
const USUAL = 0.34;
const ALL = 1;
/** From behind the edge of the Earth. Down there it is night, and the ship still has the Sun. */
const SUN = new Vector3(-0.8, -0.42, -0.43).normalize();
const AXIS = new Vector3(0, 0, 1);
/** What lies under the lowest point of the way: the coast of Europe. */
const BELOW = { latitude: 44, longitude: 6 };
const IN_TOWN: ReadonlySet<HomeBeat> = new Set(['coast', 'lights', 'back', 'saw']);

export function homePass(): Pass & { readonly height: number } {
  const { comes, height } = passOf('earth');
  const low = RADIUS.earth + height;
  const fast = Math.sqrt(comes ** 2 + (2 * PULL.earth) / low);
  return { mu: PULL.earth, radius: RADIUS.earth, low, before: fast, after: fast, burns: 1, height };
}

export class HomeScene extends WayFilm<HomeBeat> {
  readonly now: HomeNow = { beat: 'comes', height: 0, speed: 0, groups: 0, on: true };
  readonly pass = homePass();
  readonly #earth: EarthBall;
  readonly #town: Town;
  readonly #lights: Lights;
  readonly #well: boolean;
  readonly #view = new PerspectiveCamera(30, 16 / 9, 20, 9000);
  readonly #eye = new Vector3();
  readonly #look = new Vector3();
  readonly #up = new Vector3();

  private constructor(kit: WayKit, earth: EarthBall, { lights, well, buildings, bent }: HomeWish) {
    super(kit);
    this.#earth = this.own(earth);
    this.#lights = lights;
    this.#well = well;
    if (bent) this.ship.bend(1);
    this.scene.environment = this.own(spaceMirror(kit.gl, kit.noise));
    earth.sun.copy(SUN);
    // The coast comes under the lowest point, with the north to the left and away.
    const [phi, theta] = [
      ((BELOW.longitude + 180) * Math.PI) / 180,
      ((90 - BELOW.latitude) * Math.PI) / 180,
    ];
    const place = new Vector3(
      -Math.cos(phi) * Math.sin(theta),
      Math.cos(theta),
      Math.sin(phi) * Math.sin(theta),
    );
    earth.turn
      .setFromUnitVectors(place, new Vector3(0, 1, 0))
      .premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.5));
    this.#town = this.own(new Town(kit.gl, kit.noise, buildings));
    const shots: [HomeBeat, number][] = [
      ['comes', 5.4],
      ['night', 5.8],
      ['coast', 4.6],
      ['lights', lights === null ? 4.4 : 5],
    ];
    if (lights === 1) shots.push(['back', 4.6]);
    shots.push(['saw', 3.8], ['on', 5.4]);
    this.reel.set(line(...shots));
  }
  static async make(kit: WayKit, wish: HomeWish): Promise<HomeScene> {
    return new HomeScene(kit, await EarthBall.load(kit.noise), wish);
  }

  #time(beat: HomeBeat, share: number): number {
    if (beat === 'comes') return mix(-4300, -1500, 1 - (1 - share) ** 1.4);
    if (beat === 'night') return mix(-420, 60, share);
    if (beat === 'on') return mix(1500, 4300, share ** 1.2);
    return 90;
  }

  protected paint(gl: WebGLRenderer, screen: Screen): void {
    const { shot, share } = this.reel.now();
    const beat = shot.key;
    const { now } = this;
    now.beat = beat;
    const state = passAt(this.pass, this.#time(beat, share));
    now.height = Math.hypot(state.x, state.y) - this.pass.radius;
    now.speed = Math.hypot(state.vx, state.vy);
    if (IN_TOWN.has(beat)) this.#drawTown(gl, screen, beat, share);
    else this.#drawShip(gl, screen, beat, share, state);
  }

  /** As the camera of the ship sees it: the whole town in one picture. */
  #drawTown(gl: WebGLRenderer, screen: Screen, beat: HomeBeat, share: number): void {
    const { now } = this;
    const full = GROUPS + 0.4;
    const runs = mix(-0.3, full, Math.min(1, Math.max(0, (share - 0.1) / 0.74)));
    let [wave, before, after] = [-1, USUAL, ALL];
    if (this.#lights === null) after = USUAL;
    if (this.#lights === 1) [before, after] = [0.72, 0];
    if (beat === 'lights') wave = runs;
    if (beat === 'back') [wave, before, after] = [runs, 0, ALL];
    if (beat === 'saw') [wave, before, after] = [full, 0, this.#lights === null ? USUAL : ALL];
    const count = switched(wave);
    now.on = this.#lights !== 1 || beat === 'back' || beat === 'saw';
    if (this.#lights === null) now.groups = 0;
    else if (beat === 'saw') now.groups = this.#lights === 1 ? 2 * GROUPS : GROUPS;
    else now.groups = beat === 'back' ? GROUPS + count : count;
    this.#town.set(wave, before, after, this.reel.clock);
    // One long, slow way towards it, over all its views.
    const first = this.reel.shots.find(({ key }) => key === 'coast');
    const last = this.reel.shots.find(({ key }) => key === 'saw');
    const from = first?.start ?? 0;
    const until = last ? last.start + last.lasts : 1;
    const t = (this.reel.seconds - from) / (until - from);
    const s = mix(t, smooth(0, 1, t), 0.6);
    const view = this.#view;
    view.aspect = this.camera.aspect;
    this.#eye.set(mix(-190, 62, s), mix(480, 345, s), mix(880, 735, s));
    this.#look.set(mix(20, 66, s), 0, mix(10, 48, s));
    aim(view, this.#eye, this.#look, this.#up.set(0, 1, 0), mix(48, 44, s));
    const opens = beat === 'coast' ? smooth(0, 0.2, share) : 1;
    const closes = beat === 'saw' ? 1 - smooth(0.9, 1, share) : 1;
    gl.toneMappingExposure = 1.15 * opens * closes;
    screen.begin(gl, true);
    this.#town.draw(gl, view, screen.drawn(true)[1]);
    screen.end(gl);
  }

  #drawShip(
    gl: WebGLRenderer,
    screen: Screen,
    beat: HomeBeat,
    share: number,
    state: ReturnType<typeof passAt>,
  ): void {
    const { camera, ship } = this;
    const { clock } = this.reel;
    const far = Math.hypot(state.x, state.y);
    const flies = Math.atan2(state.vy, state.vx);
    const s = smooth(0, 1, share);
    ship.root.rotation.set(0.03 * Math.sin(clock * 0.4), 0, flies);
    ship.update(clock);
    // Whoever is off the line has to steer, and that is seen.
    const steers =
      beat === 'on' && !this.#well ? smooth(0.2, 0.26, share) * (1 - smooth(0.62, 0.68, share)) : 0;
    this.jet.set(steers * 0.7, clock, -1e9);
    let lean = flies;
    let fov = 42;
    if (beat === 'comes') {
      this.#eye.set(mix(-24, -19, s), mix(5.5, 4.2, s), mix(13, 15, s));
      this.#look.set(10, mix(0.2, -1.2, s), mix(-3.5, -2.5, s));
    } else if (beat === 'night') {
      lean = Math.atan2(state.y, state.x) - Math.PI / 2;
      const low = 0.8 * Math.acos(this.pass.radius / far);
      this.#eye.set(mix(-8, 7, share), 27 * Math.sin(low), 27 * Math.cos(low));
      this.#look.set(mix(-1, 2, share), -3.4, 0);
      fov = 48;
    } else {
      // The morning comes up behind it, and the way out lies ahead.
      this.#eye.set(mix(23, 27, s), mix(4, 6, s), mix(12, 16, s));
      this.#look.set(-5, -1.4, -0.5);
      fov = 40;
    }
    this.#eye.applyAxisAngle(AXIS, lean);
    this.#look.applyAxisAngle(AXIS, lean);
    aim(camera, this.#eye, this.#look, this.#up.set(0, 1, 0).applyAxisAngle(AXIS, lean), fov);
    // In the shadow of the Earth there is no Sun, and near its edge it is red.
    PLACE.set(state.x, state.y, 0);
    const along = PLACE.dot(SUN);
    const beside = PLACE.addScaledVector(SUN, -along).length() - this.pass.radius;
    const lit = along > 0 ? 1 : smooth(-60, 420, beside);
    LIGHT.copy(LOW_SUN).lerp(WHITE_SUN, along > 0 ? 1 : smooth(100, 1500, beside));
    this.shine(SUN, LIGHT, 13 * lit, ship.root.position, 18);
    const near = Math.min(1, (this.pass.radius / far) ** 2 * 1.3);
    this.light.position.set(state.x, state.y, 0).normalize();
    this.light.color.setRGB(0.16, 0.19, 0.27).multiplyScalar(beat === 'on' ? 2.4 : 1);
    // The night side sends back little: the glow of the towns and of the air.
    this.light.groundColor.setRGB(0.34, 0.33, 0.38).multiplyScalar(0.15 + 0.75 * near);
    this.scene.environmentIntensity = 0.34;
    const dots = screen.drawn(true);
    gl.toneMappingExposure =
      (beat === 'on' ? 1.05 : 0.78) * (beat === 'on' ? smooth(0, 0.1, share) : 1);
    screen.begin(gl, true);
    this.deep.draw(gl, camera, dots[1], 0.35);
    EYE.set(state.x / 1000, state.y / 1000, 0).addScaledVector(camera.position, 1e-6);
    this.#earth.draw(gl, camera, EYE, dots, 1);
    gl.clearDepth();
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, camera);
    screen.end(gl);
  }
}
interface HomeWish {
  readonly lights: Lights;
  readonly well: boolean;
  readonly buildings: number;
  /** One panel of the second wing is bent. */
  readonly bent: boolean;
}
/** Whether the numbers of the ship are shown in this view. */
export const overHome = (beat: HomeBeat): boolean => !IN_TOWN.has(beat);
const LOW_SUN = new Color(1, 0.62, 0.36);
const LIGHT = new Color();
const PLACE = new Vector3();
const EYE = new Vector3();
