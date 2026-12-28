import {
  DirectionalLight,
  Group,
  HemisphereLight,
  type Mesh,
  type Object3D,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { EARTH } from '../../../../data/bodies.ts';
import {
  BOAT,
  type HomeChoice,
  type HomePlan,
  endHome,
  wishedHome,
} from '../../../../game/company/rocket/home.ts';
import { homeAt } from '../../../../sim/reentry.ts';
import { RocketKit } from '../../../rocket/buildRocket.ts';
import type { Livery } from '../../../rocket/looks.ts';
import { Flame } from '../../Flame.ts';
import type { Room } from '../../LandStage.ts';
import type { LaunchView } from '../../LaunchView.ts';
import { type Puff, Puffs } from '../../Puffs.ts';
import type { Screen } from '../../Screen.ts';
import type { World } from '../../World.ts';
import { SUN_POWER, sunAt, sunlightAt } from '../../light.ts';
import { outdoor } from '../../outdoor.ts';
import { Cabin, type CabinWords } from './Cabin.ts';
import { Canopy } from './Canopy.ts';
import { type HomeCraftModel, LID, WIDE, buildCraft } from './Craft.ts';
import { FIELD, FieldPlace, SeaPlace, createBags } from './Places.ts';
import { Pieces } from './Pieces.ts';
import { Plasma } from './Plasma.ts';
import { type HomeBeat, type HomeFilm, beatAt, homeFilm } from './schedule.ts';
import { Splash } from './Splash.ts';

/** Open water with nothing but the horizon behind it, m. */
const SEA = new Vector3(3500, 0, -4600);
/** The hour on the clock where the boat waits. The Sun has just come up there. */
const HOUR = 7.35;
/** The island, from which the map of the Earth is counted, degrees east. */
const ISLAND = -25.1;
/** W/m² that count as full fire in the picture. */
const FIERCE = 7e5;
const PUFFS = 90;

/** What the page reads while the film runs. */
export interface HomeNow {
  beat: HomeBeat;
  /** km */
  altitude: number;
  /** g */
  push: number;
  /** W/m² */
  heat: number;
  /** Share of the shield that is gone. */
  worn: number;
  /** m/s */
  speed: number;
  /** Seconds of the film. */
  seconds: number;
  /** How strongly the engine burns, 0 to 1. */
  engine: number;
}

/** The way home of the capsule as one film that waits for the player twice. */
export class HomeScene implements Room {
  #on = false;
  get on(): boolean {
    return this.#on;
  }
  set on(on: boolean) {
    if (this.#on && !on) this.#leave();
    this.#on = on;
  }
  readonly now: HomeNow = {
    beat: 'night',
    altitude: 0,
    push: 0,
    heat: 0,
    worn: 0,
    speed: 0,
    seconds: 0,
    engine: 0,
  };
  /** Called once when the film needs an answer, and once when it is over. */
  onAsk: () => void = () => undefined;
  onEnd: () => void = () => undefined;
  readonly #world: World;
  readonly #launch: LaunchView;
  readonly #camera = new PerspectiveCamera(40, 16 / 9, 0.1, 700000);
  readonly #front = new Scene();
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #sky = new HemisphereLight(0xffffff, 0x000000, 1);
  /** By night the Moon stands behind it, so that its edge can be seen against the dark. */
  readonly #moon = new DirectionalLight(0xa8c6ff, 0);
  readonly #blaze = new PointLight(0xffffff, 0, 0, 1.6);
  readonly #sunHere = new Vector3();
  readonly #craft: HomeCraftModel;
  /** Holds the capsule where it is and turned as it flies. */
  readonly #body = new Group();
  readonly #plasma: Plasma;
  readonly #flame: Flame;
  readonly #cabin: Cabin;
  readonly #main: Canopy;
  readonly #spare: Canopy;
  readonly #seaPlace = new SeaPlace();
  readonly #field = new FieldPlace();
  readonly #bags: Mesh;
  readonly #puffs: Puffs;
  readonly #splash: Splash;
  readonly #pieces = new Pieces();
  readonly #pool: Puff[];
  readonly #list: Puff[] = [];
  #plan: HomePlan | null = null;
  #film: HomeFilm | null = null;
  #land = false;
  #sinks = false;
  /** Nobody is there when it comes down. */
  #alone = false;
  /** The angle on the map at the start of the burn, rad from the island. */
  #from = 0;
  #seconds = 0;
  #clock = 0;
  #asked = false;
  #ended = false;
  /** The film stands still while somebody looks at one moment of it. */
  frozen = false;

  private constructor(
    world: World,
    launch: LaunchView,
    kit: RocketKit,
    livery: Livery,
    words: CabinWords,
  ) {
    const { smokePictures, noise, mirror } = launch;
    if (!smokePictures) throw new Error('The land is not loaded yet.');
    this.#world = world;
    this.#launch = launch;
    this.#craft = buildCraft(kit.surface, livery);
    this.#plasma = new Plasma(noise, WIDE);
    this.#flame = new Flame(noise, 0.1, true, 1.6);
    this.#flame.mesh.position.y = -0.76;
    this.#craft.service.add(this.#flame.mesh);
    this.#body.add(this.#craft.body);
    this.#cabin = new Cabin(kit.surface, livery, noise, mirror, words);
    this.#main = new Canopy(4.1, livery.accent);
    this.#spare = new Canopy(2.75, 0xd8502a);
    this.#bags = createBags();
    this.#body.add(this.#bags);
    this.#puffs = new Puffs(PUFFS, smokePictures, { sun: world.sunColor, sky: world.skyColor });
    this.#splash = new Splash(noise, { sun: world.sunColor, sky: world.skyColor });
    this.#pool = Array.from({ length: PUFFS }, (_, i) => ({
      x: 0,
      y: 0,
      z: 0,
      size: 1,
      turn: i * 2.4,
      cell: i % 4,
      cover: 0,
      heat: 0,
      soot: 0,
      first: (i * 0.618) % 1,
    }));
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.4;
    this.#front.add(
      this.#sun,
      this.#sun.target,
      this.#sky,
      this.#moon,
      this.#blaze,
      this.#plasma.mesh,
      this.#pieces.mesh,
    );
    for (const canopy of [this.#main, this.#spare]) canopy.group.visible = false;
  }

  /**
   * Makes everything while something else is shown. The graphics chip gets its programs now, so that
   * it can prepare them beside its other work.
   */
  static async make(
    gl: WebGLRenderer,
    screen: Screen,
    world: World,
    launch: LaunchView,
    livery: Livery,
    words: CabinWords,
  ): Promise<HomeScene> {
    const kit = await RocketKit.load();
    await pause();
    const scene = new HomeScene(world, launch, kit, livery, words);
    await pause();
    const camera = scene.#camera;
    const front = scene.#front;
    front.environment = launch.mirror;
    front.add(scene.#body);
    const all: Promise<unknown>[] = [];
    screen.begin(gl, true);
    all.push(gl.compileAsync(front, camera), gl.compileAsync(scene.#cabin.scene, camera));
    screen.begin(gl, false);
    const things = new Group();
    things.add(...scene.#things);
    all.push(gl.compileAsync(things, camera, world.scene));
    gl.setRenderTarget(null);
    await Promise.all(all);
    scene.#body.removeFromParent();
    things.clear();
    return scene;
  }

  /** Everything that stands on the land while the film is there. */
  get #things(): Object3D[] {
    return [
      this.#body,
      this.#puffs.mesh,
      this.#splash.mesh,
      this.#main.group,
      this.#spare.group,
      this.#seaPlace.group,
      this.#field.group,
    ];
  }
  #ready = false;

  /** Draws every view once behind the dark, so nothing stutters later. The second time it is known. */
  async rehearse(gl: WebGLRenderer, screen: Screen): Promise<void> {
    if (this.#ready) return;
    const plan: HomePlan = {
      craft: 'dummy',
      sign: 'green',
      strength: 1,
      shield: 1,
      wind: 0,
      sea: 'calm',
      held: 30,
      looks: 'breathes',
    };
    const seen = new Set<string>();
    for (const [choice, land] of [
      [{ way: 'middle', line: 'cut' }, false],
      [{ way: 'middle', line: 'wait' }, true],
      // Without a shield, for the view that nobody wants to see.
      [{ way: 'steep' }, false],
    ] as const) {
      this.#set(choice.way === 'steep' ? { ...plan, shield: 0.4 } : plan, choice, land);
      for (const { key, start, lasts } of this.#film?.beats ?? []) {
        if (seen.has(key)) continue;
        seen.add(key);
        // The page keeps moving between two of them.
        await pause();
        // Early enough for the water that jumps up, and late enough for all that comes after it.
        for (const share of [0.45, 0.7]) {
          this.#seconds = start + lasts * share;
          this.#paint(gl, screen, 16 / 9);
        }
      }
    }
    this.#leave();
    this.#seconds = 0;
    this.#ready = true;
  }

  /** Begins the film. With calls that were made before, it goes on after the last one. */
  start(plan: HomePlan, choice: HomeChoice = {}): void {
    this.#set(plan, choice, endHome(plan, choice).land !== null);
    const film = this.#film;
    this.#seconds = 0;
    if (choice.way && film) {
      const last = choice.line ? 'bang' : 'burn';
      const beat = film.beats.find(({ key }) => key === last);
      if (beat) this.#seconds = beat.start;
    }
    this.#asked = this.#ended = false;
    this.#covered = this.#lifted = 0;
    // Until the first picture stands, nobody should see or hear the end of the last film.
    Object.assign(this.now, { beat: 'night', push: 0, heat: 0, worn: 0, seconds: this.#seconds });
  }

  /** The player has decided, and the film goes on. */
  choose(choice: HomeChoice): void {
    const plan = this.#plan;
    if (!plan) return;
    this.#set(plan, choice, endHome(plan, choice).land !== null);
    this.#asked = false;
  }

  #set(plan: HomePlan, choice: HomeChoice, land: boolean): void {
    this.#plan = plan;
    this.#land = land;
    const { story, days } = endHome(plan, choice);
    this.#sinks = Boolean(choice.line) && story === 'sunk';
    this.#alone = days > 0 || story === 'far';
    this.#film = homeFilm(plan, choice, land);
    // The boat waits where the flight should end, so the burn begins that much earlier.
    const boat = ((BOAT.longitude - ISLAND) * Math.PI) / 180;
    const level = Math.cos((BOAT.latitude * Math.PI) / 180);
    this.#from = boat * level - wishedHome(plan, choice.way ?? 'middle').downrange;
  }

  get film(): HomeFilm | null {
    return this.#film;
  }

  /** So many pixels at the lower edge lie under a card. The picture moves up. */
  cover(pixels: number): void {
    this.#covered = pixels;
  }
  #covered = 0;
  /** Thousandths of the height of the picture. */
  #lifted = 0;

  /** To the next question, or to the end. */
  skip(): void {
    const film = this.#film;
    if (!film) return;
    if (film.asks < Infinity) this.#seconds = film.asks;
    else {
      const last = film.beats.at(-1);
      if (last) this.#seconds = this.#seconds >= last.start ? film.lasts : last.start;
    }
  }

  /** One moment of the film, for looking at it. */
  show(seconds: number): void {
    this.#seconds = seconds;
    this.frozen = true;
  }

  setHour(): void {
    // This film has its own morning.
  }
  turn(): void {
    // The cameras know where to look.
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    const film = this.#film;
    if (!film) return;
    this.#clock += seconds;
    if (!this.frozen) this.#seconds = Math.min(film.lasts, film.asks, this.#seconds + seconds);
    const lift = Math.min(700, (this.#covered / Math.max(1, height)) * 1000) / 2;
    this.#lifted += (lift - this.#lifted) * (1 - Math.exp(-seconds * 4));
    this.#paint(gl, screen, width / Math.max(1, height) || 16 / 9);
    if (this.#seconds >= film.asks && !this.#asked) {
      this.#asked = true;
      this.onAsk();
    } else if (this.#seconds >= film.lasts && !this.#ended && film.asks === Infinity) {
      this.#ended = true;
      this.onEnd();
    }
  }

  /** The land gets everything back. */
  #leave(): void {
    for (const thing of this.#things) thing.removeFromParent();
    this.#world.scene.fog = null;
    this.#world.shadowsNow();
    outdoor.fireColor.value.setRGB(0, 0, 0);
  }

  #paint(gl: WebGLRenderer, screen: Screen, aspect: number): void {
    const film = this.#film;
    if (!film) return;
    const { beat, share, t } = beatAt(film, this.#seconds);
    const { flight } = film;
    const state = homeAt(flight, t);
    const { key } = beat;
    const now = this.now;
    const time = this.#clock;
    const inside = key === 'window';
    const space = SPACE.has(key);
    const over = t - flight.time;
    now.beat = key;
    now.altitude = state.altitude;
    now.push = key === 'gone' ? 0 : over > 0 ? 1 : state.push;
    now.heat = key === 'gone' && over > 0 ? 0 : state.heat;
    now.worn = state.worn;
    now.speed = state.speed * 1000;
    now.seconds = this.#seconds;
    now.engine = key === 'burn' ? smooth(0.04, 0.12, share) * (1 - smooth(0.86, 0.92, share)) : 0;
    const camera = this.#camera;
    camera.aspect = aspect;
    if (this.#lifted > 0.5)
      camera.setViewOffset(1000 * aspect, 1000, 0, this.#lifted, 1000 * aspect, 1000);
    else if (camera.view) camera.clearViewOffset();
    screen.begin(gl, space || inside);
    gl.toneMappingExposure = 1;
    const fire = Math.min(1, (state.heat / FIERCE) ** 0.85);
    if (inside) {
      this.#cabin.set({ push: state.push, heat: fire, worn: state.worn, time, share }, camera);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      gl.render(this.#cabin.scene, camera);
    } else if (space) this.#paintSpace(gl, key, share, t, over, fire, time);
    else this.#paintLand(gl, key, share, t, over, time);
    screen.end(gl);
  }

  #paintSpace(
    gl: WebGLRenderer,
    key: HomeBeat,
    share: number,
    t: number,
    over: number,
    fire: number,
    time: number,
  ): void {
    const film = this.#film;
    if (!film) return;
    const { flight } = film;
    const { altitude, downrange, dive, push } = homeAt(flight, t);
    const camera = this.#camera;
    const { fresh, burnt, service } = this.#craft;
    if (this.#body.parent !== this.#front) this.#front.add(this.#body);
    this.#body.position.set(0, 0, 0);
    // The shield, or the engine below it, looks where it is going.
    this.#body.rotation.set(0, 0, Math.PI / 2 - dive);
    this.#bags.visible = false;
    const scorched = key === 'silence' || key === 'gone';
    fresh.visible = !scorched;
    burnt.visible = scorched && !(key === 'gone' && over > 0.4);
    const apart = key === 'apart' ? Math.max(0, share * 4.4 - 0.9) : 0;
    service.visible = key === 'night' || key === 'burn' || key === 'apart';
    service.position.y = -0.36 * apart - 0.05 * apart * apart;
    service.rotation.set(0.02 * apart, 0.09 * apart, 0.035 * apart);
    this.#flame.set({ power: this.now.engine, thin: 1, time });
    const rattle = Math.min(1, push / 9) * (key === 'silence' ? 1 : 0.6);
    this.#body.rotation.x = 0.03 * rattle * Math.sin(time * 17);
    this.#body.rotation.z += 0.025 * rattle * Math.sin(time * 13.3);
    const lost = key === 'gone' ? Math.max(0, over) : 0;
    const glow = lost > 0 ? fire * Math.exp(-lost * 0.42) * (1 + 0.5 * Math.exp(-lost * 5)) : fire;
    this.#plasma.set(
      Math.min(1.25, glow),
      time,
      0.7 * Math.min(1, lost * 2.2) * Math.exp(-lost * 0.5),
      Math.exp(-lost * 3),
    );
    this.#plasma.mesh.position.copy(this.#body.position);
    this.#pieces.set(lost, time);
    this.#pieces.mesh.rotation.copy(this.#body.rotation);
    this.#plasma.mesh.rotation.copy(this.#body.rotation);

    look(camera, key, share, time, push);
    // Where the Sun stands: by the clock on the island, and around the bend of the Earth.
    const angle = this.#from + downrange;
    const hour = HOUR - (flight.time - t) / 3600;
    sunAt(((hour % 24) + 24) % 24, this.#sunHere).applyAxisAngle(SOUTH, angle);
    camera.near = 0.05;
    camera.far = 4000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    outdoor.clouds.value = 0;
    const sun = this.#sunHere;
    // By night the eye gets used to the dark, and so does the camera.
    const night = 1 - smooth(-0.32, 0.05, sun.y);
    // Fire is so bright that everything else gets darker beside it.
    gl.toneMappingExposure = (1 + 1.5 * night) * (1 - 0.62 * Math.min(1, glow * 1.3));
    const { planet } = this.#launch;
    planet.moon = 1;
    planet.draw(gl, camera, altitude, angle, sun);
    planet.moon = 0;
    gl.toneMappingExposure = 1;

    this.#sun.color
      .setRGB(...sunlightAt(altitude / 1000, sun.y))
      .multiplyScalar(SUN_POWER * Math.PI);
    // By night the Moon and the lamps of the cities have to be enough.
    const day = Math.max(0, sun.y);
    this.#sky.color.setRGB(0.05 + 0.5 * night, 0.07 + 0.62 * night, 0.1 + 0.86 * night);
    this.#moon.intensity = 2.8 * night;
    this.#moon.position
      .set(0.6, 0.8, 1)
      .multiply(BEHIND.set(1, 1, -Math.sign(camera.position.z) || 1));
    this.#sky.groundColor
      .setRGB(0.55, 0.8, 1.15)
      .multiplyScalar(2.4 * Math.max(day, 0.08) * (1 - night) + 0.34 * night);
    this.#front.environment = this.#launch.mirror;
    this.#front.environmentIntensity = 0.1 + 0.9 * (1 - night);
    if (this.now.engine > 0) {
      this.#blaze.color.setRGB(0.55, 0.7, 1);
      this.#blaze.intensity = 1.2 * this.now.engine;
      this.#blaze.position.set(1.6, -0.4, 0.9);
    } else {
      this.#blaze.color.setRGB(1, 0.42 + 0.2 * fire, 0.16 + 0.2 * fire);
      this.#blaze.intensity = 9 * glow * (0.9 + 0.1 * Math.sin(time * 37));
      this.#blaze.position.set(0.95, -0.95, 0).applyAxisAngle(SOUTH, -dive);
    }
    const { shadow, target } = this.#sun;
    target.position.set(0, 0, 0);
    this.#sun.position.copy(sun).multiplyScalar(12);
    target.updateMatrixWorld();
    shadow.camera.left = shadow.camera.bottom = -2.4;
    shadow.camera.right = shadow.camera.top = 2.4;
    shadow.camera.near = 1;
    shadow.camera.far = 24;
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = 0.004;
    shadow.bias = -0.0004;
    gl.shadowMap.needsUpdate = true;
    gl.clearDepth();
    gl.render(this.#front, camera);
  }

  #paintLand(
    gl: WebGLRenderer,
    key: HomeBeat,
    share: number,
    t: number,
    over: number,
    time: number,
  ): void {
    const film = this.#film;
    const plan = this.#plan;
    if (!film || !plan) return;
    const { flight } = film;
    const { altitude, downrange, cloth, speed } = homeAt(flight, t);
    const world = this.#world;
    const camera = this.#camera;
    const { fresh, burnt, service } = this.#craft;
    const scene = world.scene;
    if (this.#body.parent !== scene) scene.add(...this.#things);
    fresh.visible = service.visible = false;
    burnt.visible = true;
    const dry = key === 'field' || key === 'visit';
    const place = this.#land && altitude < 2.6 ? FIELD_AT : SEA_AT;
    const rough = plan.sea === 'rough' ? 1 : 0;
    const wet = over > 0;

    // Where it is. The wind has carried it to its place, so it comes from the other side.
    const at = this.#body.position.copy(place);
    at.x += (downrange - flight.downrange) * EARTH.radius * 1000;
    at.y += altitude * 1000;
    const hard = Math.min(1, flight.touchdown / 18);
    const sway = 0.06 * Math.sin(time * 1.15) + 0.03 * Math.sin(time * 2.3);
    const held = cloth < 0.2 && !wet;
    this.#body.rotation.set(
      0.05 * Math.sin(time * 1.4) * (held ? 2 : 1),
      0.35 + (held ? time * 0.5 : 0.1 * Math.sin(time * 0.3)),
      sway * (held ? 1.9 : 1),
    );
    if (wet && !dry) {
      // It dives, comes up again and rocks on the waves.
      const down = (0.5 + 1.3 * hard) * Math.exp(-over * 1.6) * Math.sin(Math.min(over * 3.8, 9));
      const waves = (0.05 + 0.13 * rough) * Math.sin(time * 1.3);
      const sinks = this.#sinks ? 0.24 * Math.max(0, over - 1.2) : 0;
      at.y = place.y - 0.12 - down + waves * Math.min(1, over) - sinks;
      const lies = smooth(0.1, 1.4, over) * (1 - 0.6 * smooth(2.2, 4, over));
      this.#body.rotation.set(
        0.07 * (1 + rough) * Math.sin(time * 1.1) + 0.1 * lies,
        0.5,
        0.06 * (1 + rough) * Math.sin(time * 0.93) + (0.45 + 0.5 * hard) * lies,
      );
    } else if (wet) {
      const hop = 0.4 * Math.exp(-over * 3.2) * Math.abs(Math.sin(over * 7));
      at.y = place.y + 0.13 + hop;
      this.#body.rotation.set(
        0.05,
        0.5,
        0.24 * smooth(0, 0.5, over) + 0.05 * Math.exp(-over * 3) * Math.sin(over * 14),
      );
    } else if (dry) at.y += 0.13;
    const bags = this.#sinks ? 0 : smooth(2.4, 3.1, over);
    this.#bags.visible = !dry && bags > 0;
    this.#bags.scale.setScalar(0.2 + 0.8 * bags);
    this.#bags.position.y = 0.85 * (1 - (0.2 + 0.8 * bags)) + 0.02;

    this.#hang(film, key, t, over, cloth, time);

    // The people wait, and then nothing holds them any more.
    this.#seaPlace.group.visible = !dry && !HIGH.has(key);
    this.#seaPlace.group.position.copy(SEA_AT);
    const joy = this.#sinks ? 0 : smooth(1.6, 2.4, over);
    const near =
      key === 'cheer' ? 0.62 + 0.38 * smooth(0, 1, share) : key === 'splash' ? 0.35 * share : 0;
    this.#seaPlace.update(over, near, joy, rough, time, key === 'cheer' || !this.#alone);
    this.#field.group.visible = place === FIELD_AT;
    this.#field.update(over, time);

    const after = wet ? Math.min(1, over / 1.2) : 0;
    aim(camera, { key, share, at, place, time, after, speed, dry });
    // The question is about the parachute, so all of it stays in view above the card.
    if (key === 'bang') camera.fov = wider(camera.fov, 1 + this.#lifted / 260);
    camera.near = 0.3;
    camera.far = 700000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#launch.rest(camera);
    outdoor.clouds.value = 0;
    this.#spray(camera, place, over, hard, dry);
    world.openRoads(false);
    world.setHour(this.#localHour());
    const low = altitude < 0.2;
    world.setShadowPlace(low ? DECK.copy(place) : DECK.copy(at), low ? 24 : 12, false);
    world.redrawShadows();
    world.update(gl, time, camera.position);
    gl.toneMappingExposure = 0.6;
    gl.render(scene, camera);
  }

  /** The hour where it comes down. Far away it is another one, but never the middle of the night. */
  #localHour(): number {
    const flight = this.#film?.flight;
    if (!flight || !this.#land) return HOUR;
    const past = this.#from + flight.downrange;
    const hour = HOUR + (((((past * 180) / Math.PI / 15) % 24) + 24) % 24);
    return hour < 17 ? Math.max(HOUR, hour) : 9.5;
  }

  /** The parachutes: the one that is held, the one that is cut loose, and the spare. */
  #hang(film: HomeFilm, key: HomeBeat, t: number, over: number, cloth: number, time: number): void {
    const plan = this.#plan;
    if (!plan) return;
    const [main, spare] = [this.#main, this.#spare];
    const { events } = film.flight;
    const moment = (kind: string) => events.find((one) => one.kind === kind)?.t ?? Infinity;
    const [out, cut, next] = [moment('parachute'), moment('cut'), moment('spare')];
    const at = this.#body.position;
    main.group.visible = t > out && t < cut + 6;
    spare.group.visible = t > next;
    const lean = 0.09 * Math.sin(time * 1.05);
    for (const canopy of [main, spare]) {
      const { group } = canopy;
      group.position.copy(at);
      // From the lid, wherever the capsule leans.
      LIDDED.set(0, LID - 0.03, 0).applyQuaternion(this.#body.quaternion);
      group.position.add(LIDDED);
      group.rotation.set(0.05 * Math.sin(time * 1.3), 0.12 * Math.sin(time * 0.4), lean);
      group.scale.set(1, 1, 1);
      if (over > 0) {
        // The cloth sinks down beside it and spreads out.
        const fallen = Math.min(1, over / 2.8) ** 1.5;
        group.scale.set(1 + 0.1 * fallen, 1 - 0.965 * fallen, 1 + 0.1 * fallen);
        group.position.x += -5.4 * fallen;
        group.position.z += -3 * fallen;
        group.position.y -=
          (group.position.y -
            SEA_AT.y -
            (key === 'field' || key === 'visit' ? FIELD[1] - SEA_AT.y : 0.2)) *
          fallen;
      }
    }
    if (main.group.visible) {
      const loose = Math.max(0, t - cut);
      // The first seconds: it shoots out and is still thin.
      const bulb = plan.held === null ? 0 : cloth < 0.99 && t < out + plan.held + 1 ? 1 : 0;
      const across = plan.held === null ? 1 : 0;
      const begins = smooth(0, 1.1, t - out);
      const open = loose > 0 ? 0.03 : cloth;
      main.set(open, bulb * begins, across * begins, time);
      main.group.scale.multiplyScalar(0.25 + 0.75 * smooth(0, 0.7, t - out));
      if (loose > 0) {
        // Without the capsule it stays behind.
        main.group.position.y += 16 * loose + 2 * loose * loose;
        main.group.position.x -= 2.6 * loose;
        main.group.rotation.z += 0.5 * loose;
      }
    }
    if (spare.group.visible) {
      spare.set(cloth, 0, 0, time);
      spare.group.scale.multiplyScalar(0.3 + 0.7 * smooth(0, 0.6, t - next));
    }
  }

  /** Water that jumps up, or dust. */
  #spray(
    camera: PerspectiveCamera,
    place: Vector3,
    over: number,
    hard: number,
    dry: boolean,
  ): void {
    this.#splash.mesh.position.copy(place);
    this.#splash.set(dry ? 0 : over, 1 + 0.75 * hard);
    const list = this.#list;
    list.length = 0;
    const long = dry ? 5 : 3.2;
    if (over > 0 && over < long)
      for (let i = 0; i < PUFFS; i++) {
        const puff = this.#pool[i];
        if (!puff) break;
        const a = i * 2.399;
        // Another step than the angle has, or they stand in a spiral.
        const own = (i * 0.7549) % 1;
        list.push(puff);
        puff.turn = a + over * (own - 0.5);
        puff.cell = i % 4;
        puff.heat = 0;
        if (dry) {
          const out = (2.2 + 5 * own) * (1 - Math.exp(-over * 1.5));
          puff.x = place.x + Math.sin(a) * out - over * 0.7;
          puff.z = place.z + Math.cos(a) * out;
          puff.y = place.y + 0.15 + 0.35 * own * over;
          puff.size = 0.35 + 0.8 * (1 - Math.exp(-over)) * (0.5 + own);
          puff.cover = 0.4 * Math.min(1, over * 10) * Math.max(0, 1 - over / long) ** 1.8;
          puff.soot = 0.12;
        } else {
          const up = (2.4 + 6 * own * own) * (0.62 + 0.9 * hard);
          const out = 0.45 + (0.8 + 2.4 * (1 - own)) * over * (0.8 + 0.7 * hard);
          puff.x = place.x + Math.sin(a) * out;
          puff.z = place.z + Math.cos(a) * out;
          puff.y = place.y + up * over - 4.9 * over * over;
          puff.size = 0.1 + 0.42 * over * (0.5 + own);
          puff.cover =
            0.2 *
            Math.min(1, over * 14) *
            Math.max(0, 1 - over / (1.1 + 1.2 * own)) *
            (puff.y > place.y - 0.4 ? 1 : 0);
          puff.soot = 0;
        }
      }
    this.#puffs.setFloor(place.y - (dry ? 0.1 : 0.05), 0.3);
    this.#puffs.lightAbove.copy(this.#world.sunColor);
    this.#puffs.fireColor.setRGB(0, 0, 0);
    this.#puffs.draw(list, camera);
  }
}

/** Views in which the Earth is a ball below. */
const SPACE: ReadonlySet<HomeBeat> = new Set([
  'night',
  'burn',
  'apart',
  'glow',
  'out',
  'around',
  'silence',
  'gone',
  'drift',
]);
const HIGH: ReadonlySet<HomeBeat> = new Set(['blue', 'bang', 'knife', 'opens', 'stuck']);

const pause = () => new Promise((resolve) => setTimeout(resolve, 0));
const SOUTH = new Vector3(0, 0, 1);
/** The sea bends down with the Earth, so its water lies a little lower out there. */
const SEA_AT = new Vector3(SEA.x, -(SEA.x ** 2 + SEA.z ** 2) / (2 * 6371000), SEA.z);
const FIELD_AT = new Vector3(...FIELD);
const DECK = new Vector3();
const BEHIND = new Vector3();
const LIDDED = new Vector3();
const EYE = new Vector3();
const LOOK = new Vector3();
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
const mix = (a: number, b: number, s: number) => a + (b - a) * s;

/** The angle that shows so many times as much. */
const wider = (fov: number, times: number): number =>
  (Math.atan(Math.tan((fov * Math.PI) / 360) * times) * 360) / Math.PI;

function put(camera: PerspectiveCamera, fov: number, shake: number, time: number): void {
  camera.position.copy(EYE);
  camera.up.set(0, 1, 0);
  camera.lookAt(LOOK);
  camera.fov = fov;
  if (shake <= 0) return;
  camera.rotateX(shake * (Math.sin(time * 41) + 0.6 * Math.sin(time * 67.3)));
  camera.rotateY(shake * (Math.sin(time * 37.7) + 0.6 * Math.sin(time * 59.1)));
}

/** Around the capsule: how far, turned from the south towards the east, and raised, rad. */
function around(far: number, turn: number, level: number): void {
  EYE.set(
    Math.sin(turn) * Math.cos(level) * far,
    Math.sin(level) * far,
    Math.cos(turn) * Math.cos(level) * far,
  );
}

/** The cameras up there. The flight goes towards +x. */
function look(
  camera: PerspectiveCamera,
  key: HomeBeat,
  share: number,
  time: number,
  push: number,
): void {
  const s = smooth(0, 1, share);
  LOOK.set(0, 0, 0);
  switch (key) {
    case 'night':
      // It hangs over the dark with the lights ahead. While the player thinks, the camera goes on.
      around(mix(5.6, 5, s), -0.95 + 0.012 * Math.sin(time * 0.2), 0.3);
      LOOK.set(0.35, -0.5, 0);
      put(camera, 40, 0, 0);
      return;
    case 'burn':
      around(mix(4.6, 5.4, s), mix(0.72, 0.5, s), mix(0.16, 0.22, s));
      LOOK.set(0.9, -0.05, 0);
      put(camera, 42, 0.0012, time);
      return;
    case 'apart':
      around(mix(4.2, 4.8, s), mix(-0.25, 0.12, s), 0.2);
      LOOK.set(mix(0.3, 0.9, s), 0, 0);
      put(camera, 42, 0, 0);
      return;
    case 'glow':
      // The Sun comes up ahead, and the air begins to shine.
      around(mix(4.4, 3.7, s), mix(-0.95, -0.6, s), mix(0.2, 0.1, s));
      LOOK.set(0.35, 0.05, 0);
      put(camera, 42, 0.0004 + 0.001 * push, time);
      return;
    case 'out':
      around(mix(3.8, 7.5, s), mix(-0.7, -1.15, s), mix(-0.1, 0.24, s));
      LOOK.set(0, mix(0.1, 0.7, s), 0);
      put(camera, 42, 0, 0);
      return;
    case 'silence':
      around(mix(6.8, 6, s), mix(0.28, 0.5, s), mix(0.1, 0.2, s));
      LOOK.set(-1.4, 0.35, 0);
      put(camera, 44, 0.0009 * push, time);
      return;
    case 'gone':
      around(mix(6.5, 19, s ** 1.4), mix(0.45, 0.62, s), mix(0.16, 0.1, s));
      LOOK.set(mix(-1.2, -6, s), 0.5, 0);
      put(camera, 44, 0.006 * Math.exp(-share * 5), time);
      return;
    default:
      around(mix(6, 26, s), mix(-0.9, -1.2, s), 0.22);
      LOOK.set(0, 0, 0);
      put(camera, 40, 0, 0);
  }
}

/** The cameras in the air and below. */
function aim(
  camera: PerspectiveCamera,
  {
    key,
    share,
    at,
    place,
    time,
    after,
    dry,
  }: {
    key: HomeBeat;
    share: number;
    at: Vector3;
    place: Vector3;
    time: number;
    after: number;
    speed: number;
    dry: boolean;
  },
): void {
  const s = smooth(0, 1, share);
  const swell = 0.09 * Math.sin(time * 1.2);
  switch (key) {
    case 'blue':
      LOOK.copy(at).add(OFF.set(0.2, 0.45, 0));
      EYE.copy(at).add(OFF.set(mix(-2.6, -2.2, s), mix(1.9, 1.3, s), mix(3.4, 3, s)));
      put(camera, 42, 0.0016, time);
      return;
    case 'bang':
    case 'stuck':
    case 'opens':
    case 'knife':
      // From below, so that everybody sees what is wrong up there.
      LOOK.copy(at).add(OFF.set(0, mix(5.2, 5.6, s), 0));
      EYE.copy(at).add(OFF.set(-9, mix(-1.4, -2.4, s), mix(15.5, 17, s)));
      put(
        camera,
        46,
        key === 'bang' ? 0.006 * Math.exp(-Math.max(0, share - 0.2) * 9) : 0.0008,
        time,
      );
      return;
    case 'under':
      // Over its roof down to the water, where the boat is.
      LOOK.copy(at).add(OFF.set(2.8, -15, -5));
      EYE.copy(at).add(OFF.set(mix(-7.6, -7, s), mix(9.6, 9, s), mix(9.6, 9, s)));
      put(camera, 46, 0, 0);
      return;
    case 'splash':
    case 'field': {
      EYE.set(
        place.x - mix(9.6, 6.6, s),
        place.y + 1.75 + (dry ? 0 : swell),
        place.z + mix(13.5, 8.6, s),
      );
      const rise = Math.max(1.5, 0.5 * (at.y - place.y) + 1.6);
      LOOK.set(mix(at.x, place.x + 1, after), place.y + mix(rise, 1.2, after), place.z - after);
      put(camera, 42, 0, 0);
      return;
    }
    case 'cheer':
      EYE.set(place.x - mix(4.6, 3.8, s), place.y + 1.65 + swell, place.z + mix(5.4, 5, s));
      LOOK.set(place.x + 2.3, place.y + 0.85, place.z - 1.6);
      put(camera, 44, 0, 0);
      return;
    default:
      EYE.set(place.x - mix(3.1, 2.7, s), place.y + 1.5, place.z + mix(6.2, 5.6, s));
      LOOK.set(place.x + 1, place.y + 0.72, place.z - 1.6);
      put(camera, 44, 0, 0);
  }
}
const OFF = new Vector3();
