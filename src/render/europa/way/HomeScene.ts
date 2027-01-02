import { Color, PerspectiveCamera, Quaternion, Vector3, type WebGLRenderer } from 'three';
import { PULL, RADIUS, passOf } from '../../../sim/europa/way.ts';
import type { Screen } from '../../land/Screen.ts';
import { spaceMirror } from '../../land/own/meet/effects.ts';
import { EarthBall } from '../../mars/voyage/EarthBall.ts';
import { line, mix, smooth } from '../../mars/voyage/Reel.ts';
import { type Pass, passAt } from '../../mars/voyage/pass.ts';
import { Town, type TownLights, hallIsOn, switched } from './Town.ts';
import { type HallModel, loadHall } from './TownBase.ts';
import { WHITE_SUN, WayFilm, type WayKit, aim } from './WayFilm.ts';

/** Past home at night, over the own town. */
export type HomeBeat = 'comes' | 'night' | 'coast' | 'mina' | 'lights' | 'back' | 'saw' | 'on';
export interface HomeNow {
  beat: HomeBeat;
  /** km over the ground, and km/s against the Earth. */
  height: number;
  speed: number;
  /** The window of Mina, how many parts of the town have been switched, which way, and the hall. */
  mina: boolean;
  groups: number;
  on: boolean;
  hall: boolean;
}
/** What the player has asked for: all lights on, off and on again, or nothing. */
export type Lights = 0 | 1 | null;
/** Share of the lights that burn: late on a usual night, in the evening, and when everybody helps. */
const USUAL = 0.2;
const EVENING = 0.62;
const ALL = 1;
/** Seconds: when the window of Mina goes on, how long the light runs, when a wink shuts and opens. */
const MINA_ON = 0.9;
const RUNS = 5;
const SHUTS = 1.2;
const OPENS = 0.5;
/** So many seconds before the end of the town the view begins to go down to the base. */
const GOES_DOWN = 7.6;
/** From where the town is seen, m. */
const WAY = {
  from: { eye: new Vector3(-205, 262, 800), look: new Vector3(-10, 30, 0) },
  over: { eye: new Vector3(-20, 232, 742), look: new Vector3(44, 38, 0) },
  base: { eye: new Vector3(268, 104, 596), look: new Vector3(292, 30, 150) },
} as const;
/** What `groups` has counted when a wink has shut. */
const ALL_OFF = switched(99, 1);
const DARK = { mina: false, groups: 0, on: false, hall: false };
/** What burns in a view, so many seconds after it began. */
function lightsOf(lights: Lights, beat: HomeBeat, since: number): TownLights {
  if (lights === null) return { wave: -1, spread: 1, before: USUAL, after: USUAL, mina: 1 };
  if (lights === 1) {
    if (beat === 'coast') return { wave: -1, spread: 1, before: EVENING, after: 0, mina: 1 };
    if (beat === 'lights') {
      const mina = since < SHUTS + 0.25 ? 1 : 0;
      return { wave: since - SHUTS, spread: 0.3, before: EVENING, after: 0, mina };
    }
    const wave = beat === 'back' ? since - OPENS : 99;
    return { wave, spread: 0.55, before: 0, after: ALL, mina: wave > 0 ? 1 : 0 };
  }
  const wave = beat === 'lights' ? since - 0.3 : beat === 'saw' ? 99 : -1;
  const mina = beat === 'coast' ? 0 : beat === 'mina' ? smooth(MINA_ON, MINA_ON + 0.12, since) : 1;
  return { wave, spread: RUNS, before: 0, after: ALL, mina };
}
/** From behind the edge of the Earth. Down there it is night, and the ship still has the Sun. */
const SUN = new Vector3(-0.8, -0.42, -0.43).normalize();
const AXIS = new Vector3(0, 0, 1);
/** What lies under the lowest point of the way: the coast of Europe. */
const BELOW = { latitude: 44, longitude: 6 };
const IN_TOWN: ReadonlySet<HomeBeat> = new Set(['coast', 'mina', 'lights', 'back', 'saw']);

export function homePass(): Pass & { readonly height: number } {
  const { comes, height } = passOf('earth');
  const low = RADIUS.earth + height;
  const fast = Math.sqrt(comes ** 2 + (2 * PULL.earth) / low);
  return { mu: PULL.earth, radius: RADIUS.earth, low, before: fast, after: fast, burns: 1, height };
}

export class HomeScene extends WayFilm<HomeBeat> {
  readonly now: HomeNow = { beat: 'comes', height: 0, speed: 0, ...DARK };
  readonly pass = homePass();
  readonly #earth: EarthBall;
  readonly #town: Town;
  readonly #lights: Lights;
  readonly #well: boolean;
  readonly #view = new PerspectiveCamera(30, 16 / 9, 20, 9000);
  readonly #eye = new Vector3();
  readonly #look = new Vector3();
  readonly #up = new Vector3();

  private constructor(
    kit: WayKit,
    earth: EarthBall,
    hall: HallModel | null,
    { lights, well, buildings, bent }: HomeWish,
  ) {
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
    this.#town = this.own(new Town(kit.gl, kit.noise, buildings, hall));
    const shots: [HomeBeat, number][] = [
      ['comes', 5.4],
      ['night', 5.8],
      ['coast', 4.4],
    ];
    // One window, a breath, and then all the others. Or a wink: shut, a long breath, and open.
    if (lights === 0) shots.push(['mina', 3.8], ['lights', 9]);
    if (lights === 1) shots.push(['lights', 4.6], ['back', 4.4]);
    if (lights === null) shots.push(['lights', 4.4]);
    shots.push(['saw', 4.2], ['on', 5.4]);
    this.reel.set(line(...shots));
  }
  static async make(kit: WayKit, wish: HomeWish): Promise<HomeScene> {
    const [earth, hall] = await Promise.all([EarthBall.load(kit.noise), loadHall()]);
    return new HomeScene(kit, earth, hall, wish);
  }

  #time(beat: HomeBeat, share: number): number {
    if (beat === 'comes') return mix(-4300, -1500, 1 - (1 - share) ** 1.4);
    if (beat === 'night') return mix(-420, 60, share);
    if (beat === 'on') return mix(1500, 4300, share ** 1.2);
    return 90;
  }

  protected paint(gl: WebGLRenderer, screen: Screen): void {
    const { shot, share, since } = this.reel.now();
    const beat = shot.key;
    const { now } = this;
    now.beat = beat;
    const state = passAt(this.pass, this.#time(beat, share));
    now.height = Math.hypot(state.x, state.y) - this.pass.radius;
    now.speed = Math.hypot(state.vx, state.vy);
    if (IN_TOWN.has(beat)) this.#drawTown(gl, screen, beat, since);
    else this.#drawShip(gl, screen, beat, share, state);
  }

  /** As the camera of the ship sees it: first the whole town, and in the end the base. */
  #drawTown(gl: WebGLRenderer, screen: Screen, beat: HomeBeat, since: number): void {
    const { now } = this;
    const { clock, seconds } = this.reel;
    const lights = lightsOf(this.#lights, beat, since);
    now.mina = this.#lights === 0 && lights.mina > 0;
    now.on = lights.after > 0;
    const count = this.#lights === null ? 0 : switched(lights.wave, lights.spread);
    now.groups =
      beat === 'back' || (beat === 'saw' && this.#lights === 1) ? ALL_OFF + count : count;
    now.hall = lights.after > USUAL && hallIsOn(lights.wave, lights.spread);
    this.#town.set(lights, clock);
    const view = this.#view;
    view.aspect = this.camera.aspect;
    const start = this.reel.find('coast')?.start ?? 0;
    const last = this.reel.find('saw');
    const until = last ? last.start + last.lasts : 1;
    // A long, slow way over the water. When all is lit it goes down to the base.
    const t = (seconds - start) / (until - start);
    const goes = this.#lights === null ? 0 : smooth(until - GOES_DOWN, until + 0.8, seconds);
    this.#eye.lerpVectors(WAY.from.eye, WAY.over.eye, t).lerp(WAY.base.eye, goes);
    this.#look.lerpVectors(WAY.from.look, WAY.over.look, t).lerp(WAY.base.look, goes);
    aim(view, this.#eye, this.#look, this.#up.set(0, 1, 0), mix(44, 42, goes));
    const opens = beat === 'coast' ? smooth(0, 1.1, since) : 1;
    const closes = smooth(until, until - 0.5, seconds);
    gl.toneMappingExposure = 1.15 * opens * closes;
    screen.begin(gl, true);
    const high = screen.drawn(true)[1];
    this.deep.sun.set(0, -1, 0);
    this.deep.draw(gl, view, high, 0.6);
    this.#town.draw(gl, view, high);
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
    if (beat !== 'on') Object.assign(this.now, DARK);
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
    this.light.color.setRGB(0.16, 0.19, 0.27).multiplyScalar(beat === 'on' ? 5 : 1);
    // The night side sends back little: the glow of the towns and of the air.
    this.light.groundColor.setRGB(0.34, 0.33, 0.38).multiplyScalar(0.15 + 0.75 * near);
    this.scene.environmentIntensity = beat === 'on' ? 0.85 : 0.34;
    const dots = screen.drawn(true);
    gl.toneMappingExposure =
      (beat === 'on' ? 1.3 : 0.78) * (beat === 'on' ? smooth(0, 0.1, share) : 1);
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
/**
 * Whether the numbers of the ship are shown in this view. They belong to the right line, so a ship
 * that is off it shows none.
 */
export const overHome = (beat: HomeBeat, well: boolean): boolean => well && !IN_TOWN.has(beat);
const LOW_SUN = new Color(1, 0.62, 0.36);
const LIGHT = new Color();
const PLACE = new Vector3();
const EYE = new Vector3();
