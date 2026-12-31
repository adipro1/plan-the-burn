import {
  type BufferGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { type TouchFlight, type TouchPlan, flyTouch } from '../../../game/company/mars/asteroid.ts';
import type { Room } from '../../land/LandStage.ts';
import type { Screen } from '../../land/Screen.ts';
import { spaceMirror } from '../../land/own/meet/effects.ts';
import { Yard } from '../../moon/craft.ts';
import type { Livery } from '../../rocket/looks.ts';
import { Sky } from '../Sky.ts';
import { ground } from '../air.ts';
import { CELLS } from '../voyage/craft.ts';
import { Reel, mix, smooth } from '../voyage/Reel.ts';
import { marsPictures } from '../voyage/pictures.ts';
import { CAPSULE, JOINT, type Probe, buildProbe } from './probe.ts';
import { Rubble } from './Rubble.ts';
import { Spray } from './Spray.ts';
import { type TouchBeat, type TouchShot, touchAt, touchShots } from './schedule.ts';
import { DEEP, type Place, floorAt } from './shape.ts';

/** What the page reads while the film runs, never through React. */
export interface TouchNow {
  beat: TouchBeat;
  /** m over the ground, and m/s. */
  height: number;
  speed: number;
  /** s since the arm has touched the ground, or below 0. */
  since: number;
  /** For the sound: how strongly the small engines blow, 0 to 1. */
  engine: number;
}

/** From the side and a little from the front, so that every stone has a long shadow. */
const SUN = new Vector3(-0.78, 0.47, 0.3).normalize();
const WARM = new Color(1, 0.965, 0.915);
const POWER = 7.4;
/** Half the width of the picture with the shadows, m, for each view. */
const SHADED: Readonly<Record<TouchBeat, number>> = {
  near: 292,
  down: 120,
  close: 30,
  touch: 5.2,
  stays: 5.2,
  sinks: 9,
  leaves: 11,
  cup: 1.1,
  home: 6,
};
/** Views in which so much of the ground is seen that the far stones throw shadows too. */
const WIDE: ReadonlySet<TouchBeat> = new Set(['near', 'down']);
/** Views high over the ground, where only the craft throws a shadow on itself. */
const HIGH: ReadonlySet<TouchBeat> = new Set(['cup', 'home']);
/** Where the head of the arm looks when it is shown to the camera, and where the Earth stands. */
const SHOWN = new Vector3(-0.5, 0.2, 0.84).normalize();
const EARTH = new Vector3(0.36, 0.42, -0.83).normalize();
const FAR_AWAY = 1e8;

/** The visit to an asteroid as one film that waits for the player. */
export class TouchScene implements Room {
  on = false;
  readonly strict = true;
  readonly reel = new Reel<TouchBeat, TouchShot>();
  readonly now: TouchNow = { beat: 'near', height: 120, speed: 0, since: -1, engine: 0 };
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(45, 16 / 9, 0.1, 4000);
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #light = new HemisphereLight(0x0b0d12, 0x2a2622, 1);
  readonly #sky: Sky;
  readonly #tile: Texture;
  readonly #yard: Yard;
  readonly #rubble: Rubble;
  readonly #probe: Probe;
  readonly #spray = new Spray();
  readonly #earth: Mesh<SphereGeometry, MeshBasicMaterial>;
  #plan: TouchPlan | null = null;
  #flight: TouchFlight | null = null;
  #covered = false;
  #raised = 0;
  #casts = true;
  #shaded: TouchBeat | null = null;

  private constructor(yard: Yard, tile: Texture, map: Texture, noise: Texture) {
    this.#yard = yard;
    this.#tile = tile;
    this.#claim();
    this.#sky = new Sky(map);
    this.#sky.toMars.set(0, -FAR_AWAY, 0);
    this.#rubble = new Rubble(tile);
    this.#probe = buildProbe(yard, noise);
    this.#earth = new Mesh(
      new SphereGeometry(3.4, 20, 14),
      new MeshBasicMaterial({ color: new Color(0.42, 0.72, 1.5) }),
    );
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.4;
    this.#sun.color.copy(WARM).multiplyScalar(POWER);
    this.#scene.add(
      this.#sun,
      this.#sun.target,
      this.#light,
      this.#rubble.group,
      this.#probe.object,
      this.#spray.group,
      this.#earth,
    );
    this.#scene.environmentIntensity = 0.3;
  }

  /** Makes everything. The ball alone takes a tenth of a second, so it is done behind the dark. */
  static async make(gl: WebGLRenderer, noise: Texture, livery: Livery): Promise<TouchScene> {
    const { tile, map, kit } = await marsPictures();
    const scene = new TouchScene(new Yard(kit.surface, livery, CELLS), tile, map, noise);
    scene.#scene.environment = spaceMirror(gl, noise);
    return scene;
  }

  /** All films on Mars share one Sun and one pattern. Each takes them back when it draws. */
  #claim(): void {
    ground.tile.value = this.#tile;
    ground.sun.value.copy(SUN);
  }

  /** Begins the film. With answers that were given before, it goes on after the last one. */
  start(plan: TouchPlan, choices: readonly string[] = []): void {
    this.#plan = plan;
    const before = choices.length > 0 ? touchShots(flyTouch(plan, choices.slice(0, -1))) : [];
    const last = before.at(-1);
    this.reel.seconds = last ? last.start + last.lasts : 0;
    this.choose(choices);
  }
  /** The player has decided, and the film goes on. */
  choose(choices: readonly string[]): void {
    if (!this.#plan) return;
    this.#said = [...choices];
    this.#flight = flyTouch(this.#plan, choices);
    const shots = touchShots(this.#flight);
    const last = shots.at(-1);
    this.reel.set(shots, this.#flight.next && last ? last.start + last.lasts - 0.03 : Infinity);
  }
  get flight(): TouchFlight | null {
    return this.#flight;
  }
  skip(): void {
    this.reel.skip();
  }
  /** A card covers the lower part of the picture, so everything moves up. */
  cover(on: boolean): void {
    this.#covered = on;
  }
  setHour(): void {
    // There is no day in space.
  }
  turn(): void {
    // The film chooses its own views.
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    if (!this.#flight) return;
    this.reel.run(seconds);
    this.#raised = Math.min(
      1,
      Math.max(0, this.#raised + (this.#covered ? 1 : -1) * seconds * 2.2),
    );
    this.#paint(gl, screen, width / Math.max(1, height) || 16 / 9);
    this.reel.tell();
  }

  #paint(gl: WebGLRenderer, screen: Screen, aspect: number): void {
    const flight = this.#flight;
    if (!flight) return;
    this.#claim();
    const { shot, share } = this.reel.now();
    const { key, from, to } = shot;
    const t = mix(from, to, share);
    const camera = this.#camera;
    this.#pose(flight, key, t, share, screen.drawn(true)[1]);
    this.#aim(key, share, t - flight.touches);
    camera.aspect = aspect;
    // 0 to 1, and softly from one to the other.
    const eased = this.#raised ** 2 * (3 - 2 * this.#raised);
    camera.fov *= 1 + 0.22 * eased;
    if (eased > 0) camera.setViewOffset(aspect, 1, 0, 0.18 * eased, aspect, 1);
    else if (camera.view) camera.clearViewOffset();
    const near = camera.position.distanceTo(this.#probe.object.position);
    camera.near = key === 'cup' ? 0.05 : Math.min(4, Math.max(0.1, near * 0.06));
    camera.far = 3000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#throwShadow(key);
    screen.begin(gl, true);
    gl.toneMappingExposure = 1.3;
    this.#sky.draw(gl, camera, FAR_AWAY, true);
    // From far away nothing moves that throws a shadow, so the first picture's shadows stay right.
    if (key !== 'near' || this.#shaded !== key) gl.shadowMap.needsUpdate = true;
    this.#shaded = key;
    gl.render(this.#scene, camera);
    screen.end(gl);
  }

  /** What the player has said so far. Until then the pond lies below. */
  #said: readonly string[] = [];
  get #place(): Place {
    return this.#said[0] === 'ridge' ? 'ridge' : 'pond';
  }

  /** Everything as it was calculated. */
  #pose(flight: TouchFlight, key: TouchBeat, t: number, share: number, dots: number): void {
    const { end, touches, leaves } = flight;
    const { object, head, capsule } = this.#probe;
    const { clock } = this.reel;
    const { h, speed } = touchAt(flight, t);
    const down = t - touches;
    const gone = t - leaves;
    this.#rubble.show(this.#place, WIDE.has(key) ? 'far' : HIGH.has(key) ? 'none' : 'near');
    object.position.set(0, h, 0);
    // It hangs still, but nothing in space is ever quite still.
    const sways = key === 'touch' || key === 'stays' ? 0.004 : 0.016;
    object.rotation.set(
      sways * Math.sin(clock * 0.41),
      0.5 + 0.02 * Math.sin(clock * 0.23),
      sways * Math.sin(clock * 0.33 + 1),
    );
    if (key === 'sinks') {
      object.rotation.x += 0.2 * smooth(0.15, 1, share);
      object.rotation.z += 0.13 * smooth(0.3, 1, share);
    }
    // The arm holds its head level on the ground, and later shows it to the camera.
    head.quaternion.copy(object.quaternion).invert();
    if (key === 'cup') {
      TURN.setFromUnitVectors(DOWN, SHOWN);
      head.quaternion.multiply(TURN);
    }
    const grams = key === 'cup' ? (end?.grams ?? 0) : 0;
    this.#probe.fill(grams, clock);
    const puffs = gone > 0 && gone < 2.4 ? 1 - gone / 2.4 : 0;
    // In the picture from the side its engines also slow it down a little before the ground.
    const slows = key === 'close' && share > 0.86 ? 0.35 : 0;
    const engine = key === 'leaves' ? puffs : slows;
    this.#probe.fire(engine, clock);
    capsule.position.set(...CAPSULE);
    if (key === 'home') {
      // A spring pushes it off, and it turns so that it stays straight.
      const s = Math.max(0, share * 5 - 1);
      AWAY.copy(EARTH).applyQuaternion(TURN.copy(object.quaternion).invert());
      capsule.position.addScaledVector(AWAY.setY(Math.max(0.5, AWAY.y)), 0.42 * s);
      capsule.rotation.y = 1.1 * s;
    } else capsule.rotation.y = 0;
    this.#earth.visible = key === 'home';
    this.#earth.position.copy(object.position).addScaledVector(EARTH, 900);
    const seen = key === 'touch' || key === 'stays' || key === 'leaves' || key === 'sinks';
    this.#spray.set(seen ? down : -1, gone - 0.1, this.#said[1] === 'firm' ? 1 : 0.4, dots);
    // A shadow as coarse as in the first view would only draw stripes on the craft.
    const casts = key !== 'near';
    if (casts !== this.#casts) {
      this.#casts = casts;
      object.traverse((one) => (one.castShadow = casts));
    }
    Object.assign(this.now, {
      beat: key,
      height: Math.max(0, h),
      speed: h > 0 || gone > 0 ? speed : 0,
      since: Number.isFinite(down) ? down : -1,
      engine,
    });
  }

  #aim(key: TouchBeat, share: number, down: number): void {
    const camera = this.#camera;
    const { position: craft } = this.#probe.object;
    const s = smooth(0, 1, share);
    const place = this.#place;
    const look = (
      from: readonly [number, number, number],
      at: readonly [number, number, number],
    ) => {
      camera.position.set(...from);
      camera.lookAt(EYE.set(...at));
    };
    /** Stands on the ground, whatever it looks like there. */
    const stand = (x: number, z: number, high: number): readonly [number, number, number] => [
      x,
      floorAt(x, z, place) + high,
      z,
    ];
    camera.fov = 45;
    switch (key) {
      case 'near': {
        // From far away right up to the craft, always at the same share of what is left.
        const far = 1050 * (19 / 1050) ** smooth(-0.05, 0.98, share);
        const close = smooth(1050, 19, far);
        EYE.set(mix(-0.36, -0.5, close), mix(0.3, 0.6, close), mix(0.88, 0.85, close));
        const { x, y, z } = EYE.normalize().multiplyScalar(far).add(craft);
        const low = mix(-DEEP * 0.9, craft.y + 0.6, smooth(500, 40, far));
        look([x, y, z], [0, low, 0]);
        camera.fov = mix(38, 52, close);
        break;
      }
      case 'down':
        look(
          [mix(-7, -5, s), craft.y + mix(12.5, 9.5, s), mix(12, 9.5, s)],
          [mix(1.5, 0.6, s), craft.y - mix(7, 1.5, s), mix(-7, -4, s)],
        );
        camera.fov = 54;
        break;
      case 'close':
        // It comes down together with the craft, and stands on the ground before it.
        EYE.set(...stand(mix(-9, -5.4, s), mix(13, 8, s), 1.1));
        camera.position.set(EYE.x, Math.max(EYE.y, craft.y + mix(9, -1, s)), EYE.z);
        camera.lookAt(EYE.set(0, craft.y + mix(0.4, 2.3, s), 0));
        camera.fov = mix(54, 48, s);
        break;
      case 'touch':
      case 'stays': {
        // One view for both, so that nothing jumps when the answer has come.
        const slow = smooth(-4, 9, down);
        look(stand(mix(1.5, 2.1, slow), mix(2.5, 3, slow), mix(0.5, 0.8, slow)), [
          0,
          mix(0.42, 0.6, slow),
          0,
        ]);
        camera.fov = 44;
        break;
      }
      case 'sinks':
        look(stand(mix(5.2, 6, s), mix(6.4, 7.2, s), mix(1.4, 2, s)), [0, mix(2.6, 1.5, s), 0]);
        camera.fov = 46;
        break;
      case 'leaves':
        look(stand(mix(3.4, 4.2, s), mix(4.4, 5.6, s), mix(0.7, 0.9, s)), [
          0,
          mix(0.7, craft.y + 2, s),
          0,
        ]);
        camera.fov = 52;
        break;
      case 'cup': {
        // Right in front of the head of the arm, which is turned towards the Sun.
        const { x, y, z } = craft;
        const middle = y + JOINT;
        const far = mix(1.15, 0.98, s);
        look(
          [x + SHOWN.x * far + 0.12, middle + SHOWN.y * far + 0.05, z + SHOWN.z * far + 0.1],
          [x + SHOWN.x * 0.1, middle + SHOWN.y * 0.1, z + SHOWN.z * 0.1],
        );
        camera.fov = 40;
        break;
      }
      case 'home': {
        const { x, y, z } = craft;
        look(
          [x + mix(-3.6, -4.2, s), y + mix(4.7, 4.5, s), z + mix(6.6, 7.4, s)],
          [x + 0.5, y + mix(5.1, 5.6, s), z],
        );
        camera.fov = 44;
        break;
      }
    }
  }

  /** The Sun from one side, with its shadows where the view needs them. */
  #throwShadow(key: TouchBeat): void {
    const { shadow, target, position } = this.#sun;
    const { position: craft } = this.#probe.object;
    const wide = SHADED[key];
    if (key === 'near') target.position.set(0, -DEEP, 0);
    else if (key === 'cup') target.position.set(craft.x, craft.y + JOINT, craft.z);
    else if (key === 'home') target.position.set(craft.x, craft.y + 5, craft.z);
    else if (key === 'leaves') target.position.set(1.5, Math.min(4, craft.y) + 1.5, 0);
    else target.position.set(0, key === 'touch' || key === 'stays' ? 0.6 : 0, 0);
    const out = key === 'near' ? 420 : key === 'down' ? 330 : 90;
    position.copy(target.position).addScaledVector(SUN, out);
    target.updateMatrixWorld();
    const box = shadow.camera;
    box.left = box.bottom = -wide;
    box.right = box.top = wide;
    box.near = key === 'near' || key === 'down' ? 20 : 30;
    box.far = out + (key === 'near' ? 330 : key === 'down' ? 260 : wide * 2 + 12);
    box.updateProjectionMatrix();
    shadow.normalBias = (wide / 1024) * 1.4;
    shadow.bias = -0.0004;
  }

  /** Shows everything that can ever be seen, behind the dark. One triangle of each is enough. */
  rehearse(gl: WebGLRenderer, screen: Screen): void {
    const [plan, flight, said] = [this.#plan, this.#flight, this.#said];
    const { seconds, clock, shots, asks } = this.reel;
    const all = new Map<BufferGeometry, number>();
    this.#scene.traverse((one) => {
      const shape = (one as Mesh).geometry as BufferGeometry | undefined;
      if (!shape) return;
      if (!all.has(shape)) all.set(shape, shape.drawRange.count);
      shape.drawRange.count = 3;
    });
    const dice = [0.9, 0.5, 0.9, 0.5, 0.5, 0.5, 0.9, 0.5, 0.5, 0.5];
    for (const place of ['pond', 'ridge']) {
      this.start({ dice, skill: 1 }, [place, 'firm', 'short']);
      // Twice in every view: the small engines only burn at the end of some.
      for (const { start, lasts } of this.reel.shots)
        for (const share of [0.8, 0.95]) {
          this.reel.seconds = start + lasts * share;
          this.#paint(gl, screen, 16 / 9);
        }
    }
    [this.#plan, this.#flight, this.#said] = [plan, flight, said];
    this.reel.set(shots, asks);
    Object.assign(this.reel, { seconds, clock });
    all.forEach((count, shape) => (shape.drawRange.count = count));
    gl.setRenderTarget(null);
  }

  dispose(): void {
    this.#sky.dispose();
    this.#rubble.dispose();
    this.#probe.dispose();
    this.#spray.dispose();
    this.#yard.dispose();
    this.#earth.geometry.dispose();
    this.#earth.material.dispose();
    this.#scene.environment?.dispose();
    this.#sun.shadow.dispose();
  }
}

const DOWN = new Vector3(0, -1, 0);
const EYE = new Vector3();
const AWAY = new Vector3();
const TURN = new Quaternion();
