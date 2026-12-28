import {
  BackSide,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Object3D,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { MEADOW, PAD } from '../../data/land.ts';
import { LOOK_TEST_FLIGHT, RENTED_ROCKET } from '../../data/rocket.ts';
import { type Ascent, ascentAt, planAscent } from '../../sim/ascent.ts';
import { createNoise } from '../noise.ts';
import { Clouds } from './Clouds.ts';
import { Blast, MOST_CLOUDS } from './Blast.ts';
import { type Mishap, Launcher, NO_MISHAP, PAD_FOOT } from './Launcher.ts';
import { type Fate, QUIET, TENSE, isBlast, lossAt, troubleAt } from './fate.ts';
import { Planet } from './Planet.ts';
import { farCopy } from './far.ts';
import { type PhotoOrder, Postcard } from './Postcard.ts';
import { Puffs } from './Puffs.ts';
import { Smoke } from './Smoke.ts';
import { MOVING_LAYER, type World } from './World.ts';
import { SUN_POWER, daylight, exposureAt, sunAt, sunlightAt } from './light.ts';
import { CALM_MORNING, type LaunchDay, launchDay } from './weather.ts';
import { loadPicture } from './load.ts';
import { outdoor } from './outdoor.ts';
import {
  BANG_LATE,
  REPLAY_LEAD,
  type Shot,
  launchEnd,
  launchShots,
  lossEnd,
  lossShots,
  paceAt,
  replayAt,
  shotAt,
} from './shots.ts';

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
  readonly noise = createNoise();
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
  #shots: readonly Shot[] = [];
  /** All views of a flight that goes well. */
  #whole: readonly Shot[] = [];
  /** What shiny parts mirror in space. */
  mirror: Texture | null = null;
  /** The pictures of smoke and of the light on it, for other things that steam. */
  smokePictures: { readonly a: Texture; readonly b: Texture } | null = null;
  #smokeTime = Number.NaN;
  /** The rocket already stands on its pad for the view of the land. */
  #resting = false;
  /** The booster and the shells are far away. */
  #alone = false;
  #farPad: Object3D | null = null;
  #farRocket: Object3D | null = null;
  readonly #at = new Vector3();
  readonly #nose = new Vector3();
  readonly #latitude = LOOK_TEST_FLIGHT.latitude;

  constructor(world: World) {
    this.#world = world;
    this.launcher = new Launcher(this.noise);
    this.planet = new Planet(this.noise, LOOK_TEST_FLIGHT);
    // The numbers of a flight are asked for before its pictures are there.
    this.#ascent = planAscent(RENTED_ROCKET, LOOK_TEST_FLIGHT);
    this.#shots = this.#whole = launchShots(this.#ascent);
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
    const { ending } = this.#fate;
    if (this.lossAt < Infinity && isBlast(ending)) return lossEnd(ending, this.lossAt);
    // A question at the very end needs time for its answer.
    return launchEnd(this.ascent) + (this.troubleAt > this.ascent.events.release ? 5 : 0);
  }

  #fate = QUIET;
  /** Mission time of the trouble, of the question about it, and of the end of the rocket. */
  troubleAt = Infinity;
  asksAt = Infinity;
  lossAt = Infinity;
  /** What is heard of a blast: when, how loud, and whether slowed down. */
  bangs: readonly { readonly at: number; readonly loud: number; readonly slow: boolean }[] = [];
  /** The two blasts: one in the air over the land, one among the stars. */
  #blast: Blast | null = null;
  #burst: Blast | null = null;
  #burstPuffs: Puffs | null = null;
  readonly #spaceSun = new Color();
  readonly #spaceSky = new Color(0.12, 0.16, 0.24);

  get fate(): Fate {
    return this.#fate;
  }

  /** Decides what happens on this flight. It can change once, when the player has answered. */
  setFate(fate: Fate): void {
    this.#fate = fate;
    const { events } = this.ascent;
    this.troubleAt = troubleAt(fate.trouble, events);
    this.asksAt = fate.answered ? Infinity : this.troubleAt;
    this.lossAt = lossAt(fate, events);
    this.launcher.mishap = this.#mishap();
    this.#shots = this.#whole;
    this.bangs = [];
    const { ending } = fate;
    const at = this.lossAt;
    const blast = ending === 'burst' ? this.#burst : this.#blast;
    if (!blast || !isBlast(ending) || at === Infinity) return;
    const state = this.state(at);
    if (ending === 'burst') SPOT.set(0, 0, 0);
    else this.#foot(state, SPOT);
    // It starts in the middle of the tanks.
    SPOT.x += Math.sin(state.lean) * (ending === 'burst' ? 28 : 16);
    SPOT.y += Math.cos(state.lean) * (ending === 'burst' ? 28 : 16);
    if (ending === 'burst') SPEED.set(0, 0, 0);
    else {
      this.#foot(this.state(at - 0.5), SPEED).multiplyScalar(-1);
      SPEED.add(this.#foot(this.state(at + 0.5), PLACE));
    }
    blast.set(ending, SPOT, SPEED, state.lean);
    const before = this.#whole.filter(({ from }) => from < at);
    this.#shots = [...before, ...lossShots(ending, at, before, blast)];
    const again = replayAt(ending, at) + REPLAY_LEAD;
    if (ending === 'fireball')
      this.bangs = [
        { at: at + BANG_LATE, loud: 1, slow: false },
        { at: again + 0.9, loud: 0.6, slow: true },
      ];
    if (ending === 'breakup')
      this.bangs = [
        { at: at + 0.6, loud: 0.6, slow: false },
        { at: again + 0.4, loud: 0.45, slow: true },
      ];
  }

  /** How the trouble looks from outside. */
  #mishap(): Mishap {
    const { trouble, answered, ending, fault } = this.#fate;
    const from = this.troubleAt;
    const shell = trouble === 'stuck-shell';
    const wing = fault === 'stuck-panel' || trouble === 'stuck-wing';
    const turns = fault === 'lost-direction' || trouble === 'spinning';
    const saved = ending === 'signal';
    const after = from - this.ascent.events.release;
    return {
      ...NO_MISHAP,
      over: this.lossAt,
      shellHangs: shell ? 4 : 0,
      shellHits: shell && answered && ending === 'tumble',
      rough:
        trouble === 'engine-pressure' || trouble === 'rough-engine'
          ? [from - 1.4, saved ? from + 1.8 : this.lossAt]
          : NO_MISHAP.rough,
      wingOpens: wing ? (answered && saved ? after - 1.5 : 1e6) : 0,
      spin: ending === 'tumble' && answered ? 1.5 : turns ? 0.55 : 0,
      spinEnds: turns && answered && ending !== 'tumble' ? after + 2 : Infinity,
    };
  }

  /** The foot of the rocket over the island, m. */
  #foot(state: { downrange: number; altitude: number }, to: Vector3): Vector3 {
    to.copy(PAD_FOOT);
    to.x += state.downrange * (6371 + state.altitude) * 1000;
    to.y += state.altitude * 1000;
    return to;
  }

  /** It pauses between pieces of work, so that whoever watches the land does not notice it. */
  async load(gl: WebGLRenderer, pause: () => Promise<void>): Promise<void> {
    const [a, b, cloudsA, cloudsB] = await Promise.all([
      loadPicture('smoke-a', { flip: true }),
      loadPicture('smoke-b', { flip: true }),
      loadPicture('clouds-a', { flip: true }),
      loadPicture('clouds-b', { flip: true }),
      this.launcher.load(),
      this.planet.load(),
      this.#postcard.load(),
    ]);
    await pause();
    const light = { sun: this.#world.sunColor, sky: this.#world.skyColor };
    this.smokePictures = { a, b };
    this.#smokePuffs = new Puffs(620 + MOST_CLOUDS, { a, b }, light);
    this.#smokePuffs.setFloor(PAD.level, 3);
    this.#smoke = new Smoke(this.#smokePuffs);
    this.#blast = new Blast(light);
    await pause();
    const space = { sun: this.#spaceSun, sky: this.#spaceSky };
    this.#burst = new Blast(space);
    this.#burstPuffs = new Puffs(80, { a, b }, space);
    this.#burstPuffs.mesh.visible = false;
    this.#world.scene.add(this.#blast.group);
    this.#front.add(this.#burst.group, this.#burstPuffs.mesh);
    this.#clouds = new Clouds({ a: cloudsA, b: cloudsB }, light);
    this.#world.scene.add(this.#clouds.mesh, this.#smokePuffs.mesh);
    this.#world.land.add(this.launcher.pad);
    await pause();
    this.launcher.pad.visible = this.launcher.rocket.visible = true;
    // How the pad looks from the player's land, with and without the rocket.
    this.launcher.pose(-60, this.state(0), this.ascent, 0, 0);
    this.launcher.rocket.position.copy(PAD_FOOT);
    this.#farPad = farCopy([this.launcher.pad], 0.7);
    this.#farRocket = farCopy([this.launcher.rocket], 0.6);
    this.#world.land.add(this.#farPad, this.#farRocket);
    // Their shadows are drawn anew while the arms swing and the rocket rises.
    for (const things of [this.launcher.pad, this.launcher.rocket])
      things.traverse((part) => part.layers.enable(MOVING_LAYER));
    this.#ready = true;
    this.#resting = false;
    await pause();
    this.#makeMirror(gl);
  }
  /** The pad and its rocket are there. */
  #ready = false;

  /** Puts together the programs for all that a launch shows, over the land or in space. */
  async compile(gl: WebGLRenderer, space: boolean): Promise<void> {
    // Without this, all would be put together in one go. Then rather view by view, as it is drawn.
    if (!gl.extensions.has('KHR_parallel_shader_compile')) return;
    const scene = space ? this.#front : this.#world.scene;
    if (space) this.#front.environment = this.mirror;
    this.#place(scene, PAD_FOOT);
    // The land takes its rocket back with its next picture.
    this.#resting = false;
    await gl.compileAsync(scene, this.camera);
  }

  /** Works out the flight for another satellite, which weighs something else and goes elsewhere. */
  plan(payload: number, altitude: number, seed: number | null = null): void {
    const wanted = `${String(payload)} ${String(altitude)} ${String(seed)}`;
    if (wanted === this.#planned) return;
    this.#planned = wanted;
    this.day = launchDay(seed);
    this.#ascent = planAscent(RENTED_ROCKET, { ...LOOK_TEST_FLIGHT, payload, altitude });
    this.#shots = this.#whole = launchShots(this.#ascent, this.day.places);
    this.#smokeTime = Number.NaN;
    this.#resting = false;
  }
  #planned = '';
  /** The hour and the weather of this launch. */
  day: LaunchDay = CALM_MORNING;

  /** The state of the flight, for the numbers on the screen. */
  state(t: number) {
    return ascentAt(this.ascent, Math.max(t, 0), this.#latitude);
  }

  shot(t: number) {
    return shotAt(this.#shots, t, this.end);
  }

  pace(t: number): number {
    const { shot, share } = this.shot(t);
    const pace = paceAt(shot, share);
    // Trouble is watched in its own time, however fast the climb runs before and after.
    const at = this.troubleAt;
    return t > at - 1.5 && t < at + TENSE ? Math.min(pace, 1.1) : pace;
  }

  /** The moment that is shown: another one than the time says while something is shown again. */
  moment(t: number): number {
    const { shot } = this.shot(t);
    return shot.replay ? shot.replay.from + (t - shot.from) * shot.replay.pace : t;
  }

  readonly #postcard = new Postcard();
  /** Draws what a satellite sees from its own camera. */
  photograph(gl: WebGLRenderer, order: PhotoOrder, aspect: number): void {
    this.#resting = false;
    // A photo is looked at for a long time, so its planet is drawn as sharp as it can be.
    const { planet } = this;
    const { width, height } = planet;
    planet.height = 1080;
    planet.width = Math.round(1080 * aspect);
    planet.stars = 0.3;
    this.#postcard.draw(gl, this.#photoCamera, planet, this.mirror, order, aspect);
    planet.stars = 1;
    [planet.width, planet.height] = [width, height];
  }
  readonly #photoCamera = new PerspectiveCamera();

  /** Draws a blast once out of sight, so that the first real one does not stutter. */
  warm(gl: WebGLRenderer, ending: 'fireball' | 'burst'): void {
    const trouble = ending === 'burst' ? 'rough-engine' : 'engine-pressure';
    this.setFate({ trouble, ending, answered: true, fault: null });
    this.draw(gl, this.lossAt + 0.4, 0, 16 / 9);
    this.setFate(QUIET);
  }

  get shots(): readonly Shot[] {
    return this.#shots;
  }

  /** The rocket stands on its pad, far away, while the player looks at the land. */
  rest(camera: PerspectiveCamera): void {
    if (!this.#ready) {
      this.#world.setWeather(1, 1);
      this.#world.openRoads(true);
      return;
    }
    this.#clouds?.sort(camera.position);
    const far = this.#showFar(camera.position);
    this.launcher.rocket.visible = !far;
    if (this.#farRocket) this.#farRocket.visible = far;
    if (this.#resting) return;
    this.#resting = true;
    this.#world.setWeather(1, 1);
    if (this.#clouds) this.#clouds.share = 1;
    const state = this.state(0);
    this.#world.openRoads(true);
    this.#world.against = 0;
    this.#place(this.#world.scene, PAD_FOOT);
    this.launcher.pose(-60, state, this.ascent, 0, 0);
    outdoor.clouds.value = 1;
    if (this.#smokePuffs) this.#smokePuffs.mesh.visible = false;
    this.#blast?.show(-1, 40, 1);
    this.#smokeTime = Number.NaN;
  }

  /** From more than a kilometre away one light copy stands for the whole pad. */
  #showFar(eye: Vector3): boolean {
    const far = Math.hypot(eye.x - PAD.at[0], eye.z - PAD.at[1]) > 1300;
    this.launcher.pad.visible = !far;
    if (this.#farPad) this.#farPad.visible = far;
    return far;
  }

  /** Share of the picture on the right that is covered by a card. */
  aside = 0;

  /** Draws one moment of the launch. `time` is a clock for everything that only flickers. */
  draw(gl: WebGLRenderer, now: number, time: number, aspect: number): void {
    this.#resting = false;
    this.launcher.rocket.visible = true;
    if (this.#farRocket) this.#farRocket.visible = false;
    const { shot, share } = this.shot(now);
    const t = this.moment(now);
    const state = this.state(t);
    const space = shot.place === 'space';
    const { launcher, camera } = this;
    outdoor.clouds.value = space || state.altitude > 1 ? 0 : 1;

    // The foot of the rocket: over the island, or in the middle of everything in space.
    this.#nose.set(Math.sin(state.lean), Math.cos(state.lean), 0);
    if (space) this.#at.set(0, 0, 0);
    else this.#foot(state, this.#at);
    this.#place(shot.along ? this.#front : this.#world.scene, this.#at);
    launcher.shine = shot.along ? 0.3 : 1;
    launcher.pose(t, state, this.ascent, time, space ? -1e9 : PAD.level + 0.5);
    this.#drawLoss(gl, t - this.lossAt, space);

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
    // Whoever flies along feels it when something shakes.
    const shaken = this.#shake(t);
    if (shaken > 0) {
      camera.rotateX(shaken * (Math.sin(time * 43) + 0.6 * Math.sin(time * 71)));
      camera.rotateZ(shaken * Math.sin(time * 37));
    }
    camera.aspect = aspect;
    // Beside a card that covers the right side, the satellite moves into what is left.
    if (space && this.aside > 0.002)
      camera.setViewOffset(aspect * 1000, 1000, this.aside * aspect * 500, 0, aspect * 1000, 1000);
    else if (camera.view) camera.clearViewOffset();
    camera.near = shot.along ? 0.4 : 1.5;
    camera.far = 600;
    // The cameras open up on a dark morning, though never so far that it looks like day.
    const open = space
      ? 1
      : exposureAt(sunAt(this.day.hour, SPOT).y) / exposureAt(sunAt(CALM_MORNING.hour, SPOT).y);
    gl.toneMappingExposure =
      shot.exposure * (1 + (Math.min(2, open) - 1) * Math.exp(-state.altitude / 6));
    this.#world.setWeather(this.day.veil, this.day.haze);
    if (this.#clouds) this.#clouds.share = this.day.clouds;

    if (space) {
      this.#sunHere.copy(outdoor.trueSun.value).applyAxisAngle(SOUTH, state.downrange);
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

  #shake(t: number): number {
    const { trouble } = this.#fate;
    const from = this.troubleAt;
    const until = Math.min(from + TENSE, this.lossAt);
    if (trouble !== 'shaking' || t < from - 1.5 || t > until) return 0;
    return 0.004 * Math.min(1, (t - from + 1.5) / 1.5) * Math.min(1, (until - t) / 1.2 + 0.25);
  }

  /** What is left of the rocket. `since` is negative as long as it is whole. */
  #drawLoss(gl: WebGLRenderer, since: number, space: boolean): void {
    const { launcher } = this;
    const height = gl.getRenderTarget()?.height ?? 720;
    const lost = since >= 0;
    this.#blast?.show(lost && !space ? since : -1, this.camera.fov, height);
    this.#burst?.show(lost && space ? since : -1, this.camera.fov, height);
    if (this.#burstPuffs) this.#burstPuffs.mesh.visible = lost && space;
    if (!lost) return;
    if (space) launcher.throwOff(since);
    else if (this.#blast) {
      const { nose, light, middle } = this.#blast;
      launcher.breakUp(nose.at, nose.turn, nose.whole);
      outdoor.fireAt.value.copy(middle);
      outdoor.fireColor.value.copy(light);
    }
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
      // Before sunrise the trail turns to fire where it climbs into the light.
      const low = outdoor.sun.value.y;
      const { lightAbove, litTo } = this.#smokePuffs;
      lightAbove.setRGB(...sunlightAt(LIT_HIGH / 1e6, low)).multiplyScalar(SUN_POWER * Math.PI * 2);
      litTo.value = low < 0.15 ? LIT_HIGH : 1e9;
      this.#smokePuffs.fireAt.copy(launcher.nozzle);
      this.#smokePuffs.fireAt.y -= 8;
      this.#smokePuffs.fireColor.setRGB(1, 0.5, 0.2).multiplyScalar(26 * launcher.power);
      const blast = t >= this.lossAt ? this.#blast : null;
      if (blast) {
        this.#smokePuffs.fireAt.copy(blast.middle);
        this.#smokePuffs.fireColor.copy(blast.light).multiplyScalar(0.02);
      }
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
          now > -2.6 && now < this.lossAt ? 1 : 0,
          then.altitude * 1000,
          i === steps ? camera : null,
          blast?.clouds,
        );
      }
      if (steps === 0) smoke.update(0, launcher.nozzle, 0, height, camera, blast?.clouds);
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
    this.#showFar(camera.position);
    if (close && height < 200) world.redrawShadows();
    world.update(gl, time, camera.position);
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
      this.#front.environment = this.mirror;
    } else {
      daylight(sun.y, this.#sun.color, this.#sky.color);
      // High up the Sun rises earlier than on the ground.
      if (sun.y < 0.2)
        this.#sun.color
          .setRGB(...sunlightAt(Math.max(0.0001, altitude / 1000), sun.y))
          .multiplyScalar(SUN_POWER * Math.PI);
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
    if (this.#burst?.group.visible && this.#burstPuffs) {
      this.#spaceSun.copy(this.#sun.color);
      this.#burstPuffs.fireAt.copy(this.#burst.at);
      this.#burstPuffs.fireColor.copy(this.#burst.light).multiplyScalar(0.3);
      this.#burstPuffs.draw(this.#burst.clouds, camera);
    }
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
    const sun = outdoor.trueSun.value.clone();
    scene.add(
      new Mesh(
        new SphereGeometry(1, 32, 24),
        new ShaderMaterial({
          uniforms: {
            sun: { value: sun.lengthSq() ? sun : new Vector3(0.8, 0.5, 0.2).normalize() },
            dip: { value: 0.3 },
            noiseMap: { value: this.noise },
          },
          vertexShader:
            'varying vec3 direction; void main() { direction = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: MIRRORED,
          side: BackSide,
        }),
      ),
    );
    const maker = new PMREMGenerator(gl);
    this.mirror = maker.fromScene(scene, 0, 0.1, 100, { size: 256 }).texture;
    maker.dispose();
  }
}

/** Up here the first sunlight is already strong, m. */
const LIT_HIGH = 4200;
const SOUTH = new Vector3(0, 0, 1);
const PLACE = new Vector3();
/** Where the guests stand, m. */
const GUESTS = new Vector3(MEADOW.eye[0], 22, MEADOW.eye[1] - 20);
const SPOT = new Vector3();
const SPEED = new Vector3();
