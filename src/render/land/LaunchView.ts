import {
  BackSide,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { MEADOW, PAD } from '../../data/land.ts';
import { LOOK_TEST_FLIGHT, RENTED_ROCKET } from '../../data/rocket.ts';
import { type Ascent, ascentAt, planAscent } from '../../sim/ascent.ts';
import { createNoise } from '../noise.ts';
import { Clouds } from './Clouds.ts';
import { Launcher, PAD_FOOT } from './Launcher.ts';
import { Planet } from './Planet.ts';
import { Puffs } from './Puffs.ts';
import { Smoke } from './Smoke.ts';
import { MOVING_LAYER, type World } from './World.ts';
import { SUN_POWER, daylight, sunlightAt } from './light.ts';
import { loadPicture } from './load.ts';
import { outdoor } from './outdoor.ts';
import { type Shot, launchEnd, launchShots, paceAt, shotAt } from './shots.ts';

/** The hour of the launch: a clear morning. */
export const LAUNCH_HOUR = 8.4;

/** What shiny parts mirror in space: black sky, the bright planet below and its thin blue edge. */
const MIRRORED = /* glsl */ `
  varying vec3 direction;
  uniform vec3 sun;
  uniform float dip;
  uniform sampler2D noiseMap;
  void main() {
    vec3 d = normalize(direction);
    float over = d.y + dip;
    vec2 at = d.xz / max(0.12, -d.y);
    float clouds = 0.12 + 0.75 * smoothstep(0.45, 0.8, texture2D(noiseMap, at * 0.05).r);
    vec3 planet = mix(vec3(0.03, 0.07, 0.15), vec3(0.62), clouds) * 5.2 * max(sun.y, 0.05);
    vec3 color = mix(planet, vec3(0.5, 0.9, 1.7), smoothstep(-0.14, 0.0, over));
    color = over > 0.0 ? vec3(0.4, 0.9, 2.0) * exp(-over * 42.0) + 0.02 : color;
    float near = max(dot(d, sun), 0.0);
    color += vec3(1.0, 0.95, 0.88) * (pow(near, 700.0) * 60.0 + pow(near, 40.0) * 0.6);
    gl_FragColor = vec4(color, 1.0);
  }`;

/** The launch: the flight that was calculated, seen by one camera after another. */
export class LaunchView {
  readonly camera = new PerspectiveCamera(40, 1, 1, 700000);
  readonly launcher: Launcher;
  readonly planet: Planet;
  readonly #noise = createNoise();
  readonly #world: World;
  /** The rocket alone, drawn over the picture behind it. */
  readonly #front = new Scene();
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #sky = new HemisphereLight(0xffffff, 0x000000, 1);
  readonly #sunHere = new Vector3();
  #smoke: Smoke | null = null;
  #smokePuffs: Puffs | null = null;
  #clouds: Clouds | null = null;
  #ascent: Ascent | null = null;
  #shots: Shot[] = [];
  #mirror: Texture | null = null;
  #smokeTime = Number.NaN;
  /** The rocket already stands on its pad for the view of the land. */
  #resting = false;
  /** The booster and the shells are far away. */
  #alone = false;
  readonly #at = new Vector3();
  readonly #nose = new Vector3();
  readonly #latitude = LOOK_TEST_FLIGHT.latitude;

  constructor(world: World) {
    this.#world = world;
    this.launcher = new Launcher(this.#noise);
    this.planet = new Planet(this.#noise, LOOK_TEST_FLIGHT);
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.4;
    this.#front.add(this.#sun, this.#sun.target, this.#sky);
  }

  get ascent(): Ascent {
    if (!this.#ascent) throw new Error('The flight is not calculated yet.');
    return this.#ascent;
  }
  get end(): number {
    return launchEnd(this.ascent);
  }

  async load(gl: WebGLRenderer): Promise<void> {
    this.#ascent = planAscent(RENTED_ROCKET, LOOK_TEST_FLIGHT);
    this.#shots = launchShots(this.#ascent);
    const [a, b, cloudsA, cloudsB] = await Promise.all([
      loadPicture('smoke-a', { flip: true }),
      loadPicture('smoke-b', { flip: true }),
      loadPicture('clouds-a', { flip: true }),
      loadPicture('clouds-b', { flip: true }),
      this.launcher.load(),
      this.planet.load(),
    ]);
    const light = { sun: this.#world.sunColor, sky: this.#world.skyColor };
    this.#smokePuffs = new Puffs(620, { a, b }, light);
    this.#smokePuffs.setFloor(PAD.level, 3);
    this.#smoke = new Smoke(this.#smokePuffs);
    this.#clouds = new Clouds({ a: cloudsA, b: cloudsB }, light);
    this.#world.scene.add(this.#clouds.mesh, this.#smokePuffs.mesh);
    this.#world.land.add(this.launcher.pad);
    // Their shadows are drawn anew while the arms swing and the rocket rises.
    for (const things of [this.launcher.pad, this.launcher.rocket])
      things.traverse((part) => part.layers.enable(MOVING_LAYER));
    this.#makeMirror(gl);
  }

  /** Works out the flight for another satellite, which weighs something else and goes elsewhere. */
  plan(payload: number, altitude: number): void {
    const wanted = `${String(payload)} ${String(altitude)}`;
    if (wanted === this.#planned) return;
    this.#planned = wanted;
    this.#ascent = planAscent(RENTED_ROCKET, { ...LOOK_TEST_FLIGHT, payload, altitude });
    this.#shots = launchShots(this.#ascent);
    this.#smokeTime = Number.NaN;
    this.#resting = false;
  }
  #planned = '';

  /** The state of the flight, for the numbers on the screen. */
  state(t: number) {
    return ascentAt(this.ascent, Math.max(t, 0), this.#latitude);
  }

  shot(t: number) {
    return shotAt(this.#shots, t, this.end);
  }

  pace(t: number): number {
    const { shot, share } = this.shot(t);
    return paceAt(shot, share);
  }

  get shots(): readonly Shot[] {
    return this.#shots;
  }

  /** The rocket stands on its pad, far away, while the player looks at the land. */
  rest(camera: PerspectiveCamera): void {
    this.#clouds?.sort(camera.position);
    if (this.#resting) return;
    this.#resting = true;
    const state = this.state(0);
    this.#world.openRoads(true);
    this.#world.against = 0;
    this.#place(this.#world.scene, PAD_FOOT);
    this.launcher.pose(-60, state, this.ascent, 0, 0);
    outdoor.clouds.value = 1;
    if (this.#smokePuffs) this.#smokePuffs.mesh.visible = false;
    this.#smokeTime = Number.NaN;
  }

  /** Draws one moment of the launch. `time` is a clock for everything that only flickers. */
  draw(gl: WebGLRenderer, t: number, time: number, aspect: number): void {
    this.#resting = false;
    const { shot, share } = this.shot(t);
    const state = this.state(t);
    const space = shot.place === 'space';
    const { launcher, camera } = this;
    outdoor.clouds.value = space || state.altitude > 1 ? 0 : 1;

    // The foot of the rocket: over the island, or in the middle of everything in space.
    this.#nose.set(Math.sin(state.lean), Math.cos(state.lean), 0);
    if (space) this.#at.set(0, 0, 0);
    else {
      const round = (state.downrange * 6371 * (6371 + state.altitude)) / 6371;
      this.#at.copy(PAD_FOOT);
      this.#at.x += round * 1000;
      this.#at.y += state.altitude * 1000;
    }
    this.#place(shot.along ? this.#front : this.#world.scene, this.#at);
    launcher.shine = shot.along ? 0.3 : 1;
    launcher.pose(t, state, this.ascent, time, space ? -1e9 : PAD.level + 0.5);

    shot.aim(camera, {
      t,
      share,
      state,
      at: this.#at,
      nose: this.#nose,
      focus: launcher.focus,
      time,
      power: launcher.power,
    });
    camera.aspect = aspect;
    camera.near = shot.along ? 0.4 : 1.5;
    camera.far = 600;
    gl.toneMappingExposure = shot.exposure;

    if (space) {
      this.#sunHere.copy(outdoor.sun.value).applyAxisAngle(SOUTH, state.downrange);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      this.planet.draw(gl, camera, state.altitude, state.downrange, this.#sunHere);
    } else {
      this.#sunHere.copy(outdoor.sun.value);
      this.#drawLand(gl, t, time, state.altitude * 1000, shot);
    }
    this.#alone = t > this.ascent.events.fairing + 6;
    if (shot.along) this.#drawFront(gl, state.altitude, space);
  }

  #drawLand(gl: WebGLRenderer, t: number, time: number, height: number, shot: Shot): void {
    const { camera, launcher } = this;
    camera.near = shot.along ? 20 : 1.5;
    camera.far = 700000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // The smoke is worked out in steps, so a jump to a later view first catches up.
    const smoke = this.#smoke;
    if (smoke && this.#smokePuffs) {
      this.#smokePuffs.fireAt.copy(launcher.nozzle);
      this.#smokePuffs.fireAt.y -= 8;
      this.#smokePuffs.fireColor.setRGB(1, 0.5, 0.2).multiplyScalar(26 * launcher.power);
      if (!(this.#smokeTime <= t) || t - this.#smokeTime > 60) {
        smoke.clear();
        this.#smokeTime = Math.max(-10, t - 45);
      }
      const passed = t - this.#smokeTime;
      const steps = Math.min(120, Math.ceil(passed / 0.4));
      const from = this.#smokeTime;
      for (let i = 1; i <= steps; i++) {
        const now = from + (passed * i) / steps;
        const then = this.state(now);
        PLACE.copy(PAD_FOOT);
        PLACE.x += then.downrange * 6371000;
        PLACE.y += then.altitude * 1000;
        smoke.update(
          passed / steps,
          PLACE,
          now > -2.6 ? 1 : 0,
          then.altitude * 1000,
          i === steps ? camera : null,
        );
      }
      if (steps === 0) smoke.update(0, launcher.nozzle, 0, height, camera);
      this.#smokeTime = t;
    }
    this.#clouds?.sort(camera.position);
    const world = this.#world;
    world.openRoads(false);
    // Close to the pad only the tower and the rocket throw shadows that anyone sees.
    const close = !shot.along && shot.from < 8;
    if (close) world.setShadowPlace(PAD_FOOT, 70, true);
    else if (shot.crowd) world.setShadowPlace(GUESTS, 50);
    else world.setShadowPlace(world.landMiddle, 100);
    world.against = shot.crowd ? 1 : 0;
    if (close && height < 200) world.redrawShadows();
    world.update(gl, time, camera.position.y);
    gl.render(world.scene, camera);
  }

  /** The rocket itself, sharp and with its own shadows, over the picture behind it. */
  #drawFront(gl: WebGLRenderer, altitude: number, space: boolean): void {
    const { camera } = this;
    const sun = this.#sunHere;
    if (space) {
      const straight = sunlightAt(altitude / 1000, sun.y);
      this.#sun.color.setRGB(...straight).multiplyScalar(SUN_POWER * Math.PI);
      // The planet sends light up from below.
      this.#sky.color.setRGB(0.05, 0.07, 0.1);
      this.#sky.groundColor.setRGB(0.55, 0.8, 1.15).multiplyScalar(2.4 * Math.max(sun.y, 0.08));
      this.#front.environment = this.#mirror;
    } else {
      daylight(sun.y, this.#sun.color, this.#sky.color);
      this.#sky.groundColor.copy(this.#sky.color).multiplyScalar(0.35);
      this.#front.environment = this.#world.scene.environment;
    }
    const { shadow, target } = this.#sun;
    if (space && this.#alone) target.position.copy(this.launcher.focus);
    else target.position.copy(this.#at).addScaledVector(this.#nose, 18);
    this.#sun.position.copy(target.position).addScaledVector(sun, 60);
    target.updateMatrixWorld();
    // Around the small satellite the shadows can be finer.
    const r = space && this.#alone ? 12 : 26;
    shadow.camera.left = shadow.camera.bottom = -r;
    shadow.camera.right = shadow.camera.top = r;
    shadow.camera.near = 1;
    shadow.camera.far = 130;
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = r * 0.0014;
    shadow.bias = -0.0004;
    camera.near = 0.4;
    camera.far = 12000;
    camera.updateProjectionMatrix();
    gl.shadowMap.needsUpdate = true;
    gl.clearDepth();
    gl.render(this.#front, camera);
  }

  #place(scene: Scene, at: Vector3): void {
    const { rocket } = this.launcher;
    if (rocket.parent !== scene) scene.add(rocket);
    rocket.position.copy(at);
  }

  #makeMirror(gl: WebGLRenderer): void {
    const scene = new Scene();
    const sun = outdoor.sun.value.clone();
    scene.add(
      new Mesh(
        new SphereGeometry(1, 32, 24),
        new ShaderMaterial({
          uniforms: {
            sun: { value: sun.lengthSq() ? sun : new Vector3(0.8, 0.5, 0.2).normalize() },
            dip: { value: 0.3 },
            noiseMap: { value: this.#noise },
          },
          vertexShader:
            'varying vec3 direction; void main() { direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: MIRRORED,
          side: BackSide,
        }),
      ),
    );
    const maker = new PMREMGenerator(gl);
    this.#mirror = maker.fromScene(scene, 0, 0.1, 100, { size: 256 }).texture;
    maker.dispose();
  }
}

const SOUTH = new Vector3(0, 0, 1);
const PLACE = new Vector3();
/** Where the guests stand, m. */
const GUESTS = new Vector3(MEADOW.eye[0], 22, MEADOW.eye[1] - 20);
