import {
  Color,
  Euler,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { Screen } from '../../land/Screen.ts';
import { Ground } from '../../moon/Ground.ts';
import type { Livery } from '../../rocket/looks.ts';
import { air, ground as marks } from '../air.ts';
import { MARS_PLACES, MarsLand } from '../heights.ts';
import { marsSurface } from '../surface.ts';
import { line, mix, smooth } from './Reel.ts';
import { SpaceFilm, type SpaceKit, spaceKit } from './SpaceFilm.ts';
import { WayLine } from './WayLine.ts';
import { type Pass, burnsAt, passAt } from './pass.ts';

/** Mars grows, the engine burns, the craft goes behind the planet, and a picture comes home. */
export type ArriveBeat = 'grows' | 'burns' | 'behind' | 'silence' | 'back' | 'picture';
export interface ArriveNow {
  beat: ArriveBeat;
  /** km over the ground, and km/s. */
  height: number;
  speed: number;
  /** Share of the braking that is done, 0 to 1. */
  burnt: number;
  /** How strongly the engine burns, 0 to 1. */
  engine: number;
  /** The planet stands between it and us. */
  hidden: boolean;
}

const SHOTS = line<ArriveBeat>(
  ['grows', 4.5],
  ['burns', 4.2],
  ['behind', 3],
  ['silence', 3],
  ['back', 2.6],
  ['picture', 6],
);
const CHART: ReadonlySet<ArriveBeat> = new Set(['behind', 'silence', 'back']);
const SUN = new Vector3(-0.62, 0.42, 0.66).normalize();
/** From where we look while it goes behind the planet, in 1000 km. The Earth is on this side. */
const HOME = new Vector3(-3.4, -13.5, 6.2);
const CHART_SUN = new Vector3(-0.95, -0.55, 0.5).normalize();
const LIGHT = new Color(1, 0.955, 0.89);
const AXIS = new Vector3(0, 0, 1);
/** What of the map lies below the way. */
const GLOBE = new Euler(0.35, 2.3, -0.2);

export class ArriveScene extends SpaceFilm<ArriveBeat> {
  readonly now: ArriveNow = {
    beat: 'grows',
    height: 0,
    speed: 0,
    engine: 0,
    burnt: 0,
    hidden: false,
  };
  readonly #pass: Pass;
  readonly #line: WayLine;
  readonly #ground = new Ground(marsSurface, marks);
  readonly #chart = new PerspectiveCamera(36, 16 / 9, 0.1, 400);
  readonly #eye = new Vector3();
  readonly #look = new Vector3();
  /** s at which it goes behind the planet and comes out again. */
  readonly #hides: readonly [from: number, to: number];
  /** Which pictures with shadows of the landing places are still to be made. */
  #shades = [0, 1, 2];
  #ready = false;

  private constructor(kit: SpaceKit, pass: Pass) {
    super(kit, 'orbiter');
    this.#pass = pass;
    this.reel.set(SHOTS);
    this.#hides = [this.#edge(-1), this.#edge(1)];
    const [from, to] = this.#shown;
    this.#line = new WayLine(
      pass.radius / 1000,
      (share) => {
        const { x, y } = passAt(pass, from + share * (to - from));
        return [x / 1000, y / 1000];
      },
      (share) => share,
    );
    // The picture shows the old river from above. Its ground is made while the film runs.
    this.scene.add(this.#ground.group);
    this.#ground.group.visible = false;
  }
  static async make(
    gl: WebGLRenderer,
    noise: Texture,
    livery: Livery,
    pass: Pass,
  ): Promise<ArriveScene> {
    return new ArriveScene(await spaceKit(gl, noise, livery), pass);
  }

  /** Seconds of the flight between which the line is drawn. */
  get #shown(): readonly [number, number] {
    return [this.#hides[0] - 900, this.#hides[1] + 900];
  }
  /** Whether the planet hides the craft from those at home. */
  #hidden(t: number): boolean {
    const { x, y } = passAt(this.#pass, t);
    const ray = this.#eye.set(x / 1000, y / 1000, 0).sub(HOME);
    const far = ray.length();
    const middle = -HOME.dot(ray) / far;
    const miss = HOME.lengthSq() - middle ** 2;
    return middle < far && miss < (this.#pass.radius / 1000) ** 2;
  }
  #edge(side: -1 | 1): number {
    let t = 0;
    while (t < 6000 && this.#hidden(side * t)) t += 5;
    return side * t;
  }

  /** The seconds of the flight that a moment of the film shows. */
  #time(beat: ArriveBeat, share: number): number {
    const [hides, back] = this.#hides;
    switch (beat) {
      case 'grows':
        return mix(-11000, -1700, 1 - (1 - share) ** 1.7);
      case 'burns':
        return mix(-this.#pass.burns / 2 - 90, hides - 130, share);
      case 'behind':
        return mix(hides - 130, hides + 15, share);
      case 'silence':
        return mix(hides + 15, back - 20, share);
      case 'back':
        return mix(back - 20, back + 420, share);
      case 'picture':
        return back + 3000;
    }
  }

  protected paint(gl: WebGLRenderer, screen: Screen): void {
    const { shot, share } = this.reel.now();
    const beat = shot.key;
    const t = this.#time(beat, share);
    const state = passAt(this.#pass, t);
    const engine = burnsAt(this.#pass, t) && beat !== 'picture' ? 1 : 0;
    Object.assign(this.now, {
      beat,
      height: Math.hypot(state.x, state.y) - this.#pass.radius,
      speed: Math.hypot(state.vx, state.vy),
      engine,
      burnt: beat === 'picture' ? 1 : Math.min(1, Math.max(0, t / this.#pass.burns + 0.5)),
      hidden: CHART.has(beat) && this.#hidden(t),
    });
    if (beat === 'back') this.#makeGround(gl);
    // Milliseconds of every picture go into the ground that the last view shows.
    else if (beat !== 'picture') this.#ground.step(2.5);
    screen.begin(gl, beat !== 'picture');
    if (beat === 'picture') this.#drawPicture(gl);
    else if (CHART.has(beat)) this.#drawChart(gl, t, screen.drawn(true)[1]);
    else this.#drawCraft(gl, beat, share, t, engine);
    screen.end(gl);
  }

  #drawCraft(gl: WebGLRenderer, beat: ArriveBeat, share: number, t: number, engine: number): void {
    const { camera, ship, scene } = this;
    const { clock } = this.reel;
    const state = passAt(this.#pass, t);
    const far = Math.hypot(state.x, state.y);
    const s = smooth(0, 1, share);
    const flies = Math.atan2(state.vy, state.vx);
    const { object } = ship;
    this.#ground.group.visible = false;
    object.visible = this.sun.visible = true;
    // It turns around before it brakes, so that its engine looks ahead.
    const turned = beat === 'grows' ? Math.PI * smooth(0.42, 0.95, share) : Math.PI;
    object.quaternion.setFromAxisAngle(AXIS, flies + 0.03 * Math.sin(clock * 0.5));
    object.quaternion.multiply(HALF.setFromAxisAngle(UP, turned));
    ship.dish.rotation.set(0.5, 0, 0.4);
    ship.fire(engine, clock);
    this.shine(SUN, LIGHT, 9.5);
    const near = Math.min(1, (this.#pass.radius / far) ** 2 * 1.2);
    this.light.position.set(state.x, state.y, 0).normalize();
    this.light.color.setRGB(0.09, 0.09, 0.1);
    this.light.groundColor.setRGB(1.05, 0.52, 0.27).multiplyScalar(0.1 + 1.5 * near);
    scene.environmentIntensity = 0.18;
    const lean = beat === 'grows' ? flies : Math.atan2(state.y, state.x) - Math.PI / 2;
    if (beat === 'grows') {
      this.#eye.set(mix(-1.9, -1.65, s), mix(0.75, 0.6, s), mix(1.05, 1.2, s));
      this.#look.set(1.2, mix(0.12, -0.05, s), mix(-0.5, -0.3, s));
      camera.fov = 42;
    } else {
      const low = Math.min(1, 0.9 * Math.acos(this.#pass.radius / far));
      const away = mix(1.9, 2.15, share);
      this.#eye.set(mix(1, 0.4, share), away * Math.sin(low), away * Math.cos(low));
      this.#look.set(0.42, -0.42, 0);
      camera.fov = 46;
    }
    camera.position.copy(this.#eye.multiplyScalar(ship.far)).applyAxisAngle(AXIS, lean);
    camera.up.set(0, 1, 0).applyAxisAngle(AXIS, lean);
    camera.lookAt(this.#look.multiplyScalar(ship.far).applyAxisAngle(AXIS, lean));
    if (engine > 0) camera.rotateZ(0.0007 * Math.sin(clock * 43));
    camera.near = 0.2;
    camera.far = 4000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    gl.toneMappingExposure = 0.62;
    this.sky.toMars.set(-state.x, -state.y, 0);
    this.sky.turn.setFromMatrix4(TURN.makeRotationFromEuler(GLOBE));
    this.sky.draw(gl, camera, far - this.#pass.radius, true);
    gl.shadowMap.needsUpdate = true;
    gl.render(scene, camera);
  }

  /** The whole planet from the side of the Earth, and the craft as a light that goes behind it. */
  #drawChart(gl: WebGLRenderer, t: number, high: number): void {
    const camera = this.#chart;
    camera.aspect = this.camera.aspect;
    camera.position.copy(HOME);
    camera.up.set(0, 0.42, 1);
    camera.lookAt(0, 0.4, 0.1);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    marks.sun.value.copy(CHART_SUN);
    gl.toneMappingExposure = 0.62;
    this.sky.toMars.copy(HOME).multiplyScalar(-1000);
    this.sky.turn.setFromMatrix4(TURN.makeRotationFromEuler(GLOBE));
    this.sky.draw(gl, camera, HOME.length() * 1000 - this.#pass.radius, true);
    const [from, to] = this.#shown;
    const { x, y } = passAt(this.#pass, t);
    this.#line.draw(gl, camera, (t - from) / (to - from), [x / 1000, y / 1000], high);
  }

  /** The landing places, seen from above. One of the three shadows in each picture of the film. */
  #makeGround(gl: WebGLRenderer): void {
    if (!this.#ready) {
      if (!this.#ground.step(4)) return;
      this.#ground.show();
      this.#ready = true;
    }
    const shade = this.#shades.shift();
    if (shade === undefined) return;
    this.#place();
    this.ship.object.visible = false;
    this.#ground.group.visible = true;
    this.#ground.shade(gl, this.scene, [shade]);
  }
  #place(): void {
    const { sun, from, sand } = MARS_PLACES.river;
    const a = (sun * Math.PI) / 180;
    air.sand.value = sand;
    marks.sun.value.set(-Math.cos(a) * Math.cos(from), Math.sin(a), Math.cos(a) * Math.sin(from));
  }
  #drawPicture(gl: WebGLRenderer): void {
    // Whoever skips gets everything at once.
    if (!this.#ready || this.#shades.length > 0) {
      this.#ground.step(Infinity);
      while (!this.#ready || this.#shades.length > 0) this.#makeGround(gl);
    }
    this.#place();
    const { camera, scene, sun } = this;
    this.ship.object.visible = false;
    this.#ground.group.visible = true;
    sun.color.copy(LIGHT).multiplyScalar(7.2);
    sun.position.copy(marks.sun.value).multiplyScalar(40);
    sun.target.position.set(0, 0, 0);
    sun.target.updateMatrixWorld();
    this.light.position.set(0, 1, 0);
    this.light.color.setRGB(1.4, 0.98, 0.64);
    this.light.groundColor.setRGB(0.5, 0.27, 0.15);
    camera.position.set(-1050, 1350, 1050);
    camera.up.set(0, 1, 0);
    camera.lookAt(260, 0, -90);
    camera.fov = 34;
    camera.near = 100;
    camera.far = 420000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    air.high.value = camera.position.y;
    gl.toneMappingExposure = 0.55;
    this.#ground.look(camera);
    this.sky.toMars.set(0, -3389.5 - camera.position.y / 1000, 0);
    this.sky.draw(gl, camera, camera.position.y / 1000, false);
    gl.shadowMap.needsUpdate = true;
    gl.render(scene, camera);
  }

  override rehearse(gl: WebGLRenderer, screen: Screen): void {
    // A first ground, so that its programs and shapes are there. The real one follows.
    this.#ground.prepare(new MarsLand('river', []), { x: 0, z: 0 }, 0);
    super.rehearse(gl, screen);
  }

  override dispose(): void {
    this.#line.dispose();
    this.#ground.dispose();
    super.dispose();
  }
}

const TURN = new Matrix4();
const HALF = new Quaternion();
const UP = new Vector3(0, 1, 0);
