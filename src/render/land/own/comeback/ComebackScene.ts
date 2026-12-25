import {
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  PointLight,
  Scene,
  Vector3,
  type WebGLRenderer,
} from 'three';
import {
  COMING_BACK,
  type ComebackChoice,
  type ComebackEnd,
  type ComebackPlan,
} from '../../../../game/company/rocket/comeback.ts';
import type { RocketPlan } from '../../../../game/company/rocket/design.ts';
import { type ReturnSample, STANDS_HEAT, returnAt } from '../../../../sim/boosterReturn.ts';
import { RocketKit, type RocketModel } from '../../../rocket/buildRocket.ts';
import { designOf } from '../../../rocket/fromPlan.ts';
import type { Livery } from '../../../rocket/looks.ts';
import { Blast, MOST_CLOUDS } from '../../Blast.ts';
import { Flame } from '../../Flame.ts';
import type { Room } from '../../LandStage.ts';
import type { LaunchView } from '../../LaunchView.ts';
import { type Puff, Puffs } from '../../Puffs.ts';
import type { Screen } from '../../Screen.ts';
import type { World } from '../../World.ts';
import { SUN_POWER, sunAt, sunlightAt } from '../../light.ts';
import { outdoor } from '../../outdoor.ts';
import { Pieces } from '../home/Pieces.ts';
import { Plasma } from '../home/Plasma.ts';
import { Splash } from '../home/Splash.ts';
import { lyingHigh, roadAt, roadKit, transporterKit } from '../Pad.ts';
import { COAST } from '../../../../data/land.ts';
import { COAST_HIGH, CoastPlace, DECK, ShipPlace } from './Places.ts';
import { ComebackStage } from './Stage.ts';
import { type ComebackBeat, type ComebackFilm, beatAt, comebackFilm } from './schedule.ts';

/** Open water for the ship, m. */
const SEA = [3500, -4600] as const;
/** The hours on the clock at both places. */
const HOURS = { ship: 7.7, field: 8.1 } as const;
const PUFFS = MOST_CLOUDS + 30;
const JETS = 40;
/** Seconds until a stage that tips over lies on the ground. */
const TIPS = 3.1;

/** What the page reads while the film runs. */
export interface ComebackNow {
  beat: ComebackBeat;
  /** km */
  altitude: number;
  /** m/s */
  speed: number;
  /** Share of the propellant that it kept. */
  left: number;
  /** How strongly the engines burn, and the heat of the air, both 0 to 1. */
  engine: number;
  heat: number;
  /** Seconds of the film. */
  seconds: number;
  /** Seconds since it touched down. */
  over: number;
  /** Seconds since it burst, or less than 0. */
  bang: number;
}

/** The way back of a first stage as one film that waits for the player once or twice. */
export class ComebackScene implements Room {
  #on = false;
  get on(): boolean {
    return this.#on;
  }
  set on(on: boolean) {
    if (this.#on && !on) this.#leave();
    this.#on = on;
  }
  readonly now: ComebackNow = {
    beat: 'parted',
    altitude: 0,
    speed: 0,
    left: 1,
    engine: 0,
    heat: 0,
    seconds: 0,
    over: -1,
    bang: -1,
  };
  /** Called once when the film needs an answer, and once when it is over. */
  onAsk: () => void = () => undefined;
  onEnd: () => void = () => undefined;
  readonly #world: World;
  readonly #launch: LaunchView;
  readonly #kit: RocketKit;
  readonly #livery: Livery;
  readonly #camera = new PerspectiveCamera(40, 16 / 9, 0.3, 700000);
  readonly #front = new Scene();
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #sky = new HemisphereLight(0xffffff, 0x000000, 1);
  readonly #blaze = new PointLight(0xffffff, 0, 0, 1.6);
  readonly #sunHere = new Vector3();
  /** Turns around the middle of the stage. */
  readonly #body = new Group();
  #stage: ComebackStage | null = null;
  #stageOf = '';
  /** What flies on: the upper stage with its load. */
  readonly #rest = new Group();
  #restModel: RocketModel | null = null;
  #restFlame: Flame | null = null;
  readonly #plasma: Plasma;
  readonly #pieces = new Pieces();
  readonly #ship: ShipPlace;
  readonly #coast = new CoastPlace();
  readonly #truck = new Group();
  readonly #road: Mesh;
  readonly #blast: Blast;
  readonly #splash: Splash;
  readonly #puffs: Puffs;
  /** The cold gas that turns it, up where there is no air. */
  readonly #jets: Puffs;
  readonly #jetSun = new Color();
  readonly #pool: Puff[];
  readonly #list: Puff[] = [];
  #plan: ComebackPlan | null = null;
  #film: ComebackFilm | null = null;
  #end: ComebackEnd | null = null;
  /** Middle of the place, on its deck, on its concrete or on the water beside it. */
  readonly #place = new Vector3();
  #wet = false;
  /** How large its fire and its bang are, as a share of a whole rocket. */
  #size = 0.4;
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
    ship: string,
  ) {
    const { smokePictures, noise } = launch;
    if (!smokePictures) throw new Error('The land is not loaded yet.');
    this.#world = world;
    this.#launch = launch;
    this.#kit = kit;
    this.#livery = livery;
    const light = { sun: world.sunColor, sky: world.skyColor };
    this.#plasma = new Plasma(noise, 1);
    this.#ship = new ShipPlace(ship);
    this.#blast = new Blast(light);
    this.#blast.single = true;
    this.#splash = new Splash(noise, light);
    this.#puffs = new Puffs(PUFFS, smokePictures, light);
    this.#jets = new Puffs(JETS, smokePictures, {
      sun: this.#jetSun,
      sky: new Color(0.25, 0.3, 0.4),
    });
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
    this.#road = roadKit(world.heightAt).mesh('road home');
    this.#road.castShadow = false;
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.4;
    this.#front.add(
      this.#sun,
      this.#sun.target,
      this.#sky,
      this.#blaze,
      this.#rest,
      this.#jets.mesh,
      this.#pieces.mesh,
    );
    this.#body.add(this.#plasma.mesh);
  }

  /** Makes everything that every flight has. `ship` is the name on the ship. */
  static async make(
    world: World,
    launch: LaunchView,
    livery: Livery,
    ship: string,
  ): Promise<ComebackScene> {
    return new ComebackScene(world, launch, await RocketKit.load(), livery, ship);
  }

  #ready = false;
  /**
   * Draws every kind of view once out of sight, so nothing stutters later. The same view of another
   * end needs nothing new, so it is left out.
   */
  async rehearse(
    gl: WebGLRenderer,
    screen: Screen,
    plan: ComebackPlan,
    rocket: RocketPlan = COMING_BACK,
  ): Promise<void> {
    this.#fit(plan, rocket);
    if (this.#ready) return;
    const calm = { ...plan, fault: null, sign: 'green' as const, slope: 0 };
    const seen = new Set<string>();
    for (const [one, choice, shows] of [
      [calm, { place: 'field', end: 'land' }, 'field'],
      [{ ...plan, fault: 'leg' as const }, { place: 'ship', end: 'land' }, 'ship'],
      [calm, { place: 'ship', end: 'aside' }, 'water'],
    ] as const) {
      this.#set(one, choice);
      for (const { key, start, lasts } of this.#film?.beats ?? []) {
        // The place looks the same from every view of it, and nothing else depends on it.
        const view = key === 'land' ? `${key} ${shows}` : key;
        if (seen.has(view)) continue;
        seen.add(view);
        // The page keeps moving between two of them.
        await new Promise((resolve) => setTimeout(resolve, 0));
        for (const share of key === 'land' ? [0.38, 0.97] : [0.5]) {
          this.#seconds = start + lasts * share;
          this.#paint(gl, screen, 16 / 9);
        }
      }
    }
    this.#leave();
    this.#seconds = 0;
    this.#ready = true;
  }

  /** The stage of this rocket. The same one is only made once. */
  #fit(plan: ComebackPlan, rocket: RocketPlan): void {
    const recipe = JSON.stringify([rocket, plan.stage.length]);
    if (recipe === this.#stageOf) return;
    this.#stageOf = recipe;
    this.#stage?.dispose();
    const { noise } = this.#launch;
    const { length, width } = plan.stage;
    const stage = new ComebackStage(this.#kit, rocket, this.#livery, noise, length);
    this.#stage = stage;
    this.#body.add(stage.group);
    stage.group.position.set(0, -stage.tall / 2, 0);
    this.#size = 0.11 + width * 0.055;
    // The fire of the air stands in front of the engines.
    this.#plasma.mesh.scale.setScalar(width * 0.72);
    this.#plasma.mesh.position.y = -stage.tall / 2 + stage.clear;

    this.#restModel?.dispose();
    this.#restFlame?.mesh.material.dispose();
    this.#restFlame?.mesh.geometry.dispose();
    this.#rest.clear();
    const model = this.#kit.build({ ...designOf(rocket, this.#livery), boosters: null }, 'flight');
    for (const { key, group } of model.pieces.values())
      if (key.startsWith('stage-1')) group.removeFromParent();
    const next = model.pieces.get('stage-2');
    const base = next?.home.y ?? 0;
    model.position.y = -base;
    const mouth = model.nozzles.find(({ piece }) => piece === 'stage-2');
    const flame = new Flame(noise, (mouth?.r ?? 0.4) * 0.9, false, 1.2);
    flame.mesh.position.y = mouth?.at.y ?? -1;
    this.#restModel = model;
    this.#restFlame = flame;
    this.#rest.add(model, flame.mesh);

    this.#truck.traverse((part) => {
      if (part instanceof Mesh && part.name === 'transporter home') part.geometry.dispose();
    });
    this.#truck.clear();
    const lying = { long: stage.tall, wide: width / 2, low: width / 2 + 0.25, free: 0 };
    this.#truck.add(transporterKit(lying).mesh('transporter home'));
    this.#high = lyingHigh(lying);
  }
  #high = 2;

  /** Begins the film. With calls that were made before, it goes on after the last one. */
  start(plan: ComebackPlan, choice: ComebackChoice = {}, rocket: RocketPlan = COMING_BACK): void {
    this.#fit(plan, rocket);
    this.#set(plan, choice);
    const film = this.#film;
    this.#seconds = 0;
    const last = choice.end ? 'light' : choice.place && plan.places.length > 1 ? 'high' : null;
    const beat = film?.beats.find(({ key }) => key === last);
    if (beat) this.#seconds = beat.start;
    this.#asked = this.#ended = false;
    this.frozen = false;
    // Until the first picture stands, nobody should see or hear the end of the last film.
    Object.assign(this.now, {
      beat: 'parted',
      engine: 0,
      heat: 0,
      over: -1,
      bang: -1,
      seconds: this.#seconds,
    });
  }

  /** The player has decided, and the film goes on. */
  choose(choice: ComebackChoice): void {
    if (!this.#plan) return;
    this.#set(this.#plan, choice);
    this.#asked = false;
  }

  #set(plan: ComebackPlan, choice: ComebackChoice): void {
    this.#plan = plan;
    this.#film = comebackFilm(plan, choice);
    this.#end = this.#film.end;
    const place = choice.place ?? plan.places[0] ?? 'ship';
    this.#onShip = place === 'ship';
    const story = this.#end?.story;
    const miss = this.#film.flight.touchdown.miss;
    this.#wet =
      story === 'aside' || story === 'missed' || (this.#onShip && Math.abs(miss) > DECK.x);
    if (this.#onShip) {
      const [x, z] = SEA;
      // The sea bends down with the Earth, so its water lies a little lower out there.
      SHIP_AT.set(x, -(x * x + z * z) / (2 * 6371000), z);
      this.#place.copy(SHIP_AT);
      this.#place.y += this.#wet ? 0.1 : DECK.high;
    } else {
      const [x, z] = COAST;
      const y = this.#world.heightAt(x, z);
      FIELD_AT.set(x, y, z);
      this.#place.copy(FIELD_AT);
      this.#place.y += COAST_HIGH;
      // Beside the field there is a cliff, and below it the sea.
      if (this.#wet) this.#place.set(x + 18, 0.1, z - 175);
    }
    this.#blast.group.scale.setScalar(this.#size);
    this.#blast.flash = this.#size * 0.3;
    this.#blast.show(-1, 40, 1);
    this.#blasted = NaN;
  }
  #onShip = true;
  #blasted = NaN;

  get film(): ComebackFilm | null {
    return this.#film;
  }

  /** To the next question, or to the end. */
  skip(): void {
    const film = this.#film;
    if (!film) return;
    if (film.asks < Infinity) this.#seconds = film.asks;
    else {
      const land = film.beats.find(({ key }) => key === 'land' || key === 'gone');
      const last = film.beats.at(-1);
      if (land && this.#seconds < land.start) this.#seconds = land.start;
      else if (last) this.#seconds = this.#seconds >= last.start ? film.lasts : last.start;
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
    for (const thing of [
      this.#body,
      this.#puffs.mesh,
      this.#splash.mesh,
      this.#blast.group,
      this.#ship.group,
      this.#coast.group,
      this.#truck,
      this.#road,
    ])
      thing.removeFromParent();
    this.#showLand(true);
    this.#world.openRoads(true);
    this.#world.showCrowds(true);
    this.#world.shadowsNow();
    outdoor.clouds.value = 1;
    outdoor.fireColor.value.setRGB(0, 0, 0);
  }

  /** The land has a landing field of its own once there is one. Two at the same place flicker. */
  #showLand(on: boolean): void {
    const field = this.#world.land.getObjectByName('landing field on the land');
    if (field) for (const part of field.children) part.visible = on;
  }

  #paint(gl: WebGLRenderer, screen: Screen, aspect: number): void {
    const film = this.#film;
    const stage = this.#stage;
    const plan = this.#plan;
    if (!film || !stage || !plan) return;
    const { beat, share, t } = beatAt(film, this.#seconds);
    const { flight } = film;
    const state = returnAt(flight.samples, Math.min(t, flight.time));
    const { key } = beat;
    const over = t - flight.time;
    const { now } = this;
    const heat = Math.min(1, state.heat / STANDS_HEAT);
    const burns = state.burning > 0 && over < 0 ? 0.35 + 0.65 * state.throttle : 0;
    now.beat = key;
    now.altitude = over > 0 ? 0 : state.altitude;
    now.speed = over > 0 ? 0 : Math.hypot(state.sinks, state.along);
    now.left = state.propellant / Math.max(1, plan.stage.propellant);
    now.engine = burns;
    now.heat = over > 0 ? 0 : heat;
    now.seconds = this.#seconds;
    now.over = over;
    now.bang = this.#bangAt() < Infinity ? over - this.#bangAt() : -1;
    const camera = this.#camera;
    camera.aspect = aspect;
    if (camera.view) camera.clearViewOffset();
    const space = SPACE.has(key);
    screen.begin(gl, space);
    gl.toneMappingExposure = 1;
    if (space) this.#paintSpace(gl, stage, key, share, t, state, over);
    else this.#paintLand(gl, stage, plan, key, share, state, over);
    screen.end(gl);
  }

  /** Seconds after the touchdown at which it bursts, or Infinity. */
  #bangAt(): number {
    const story = this.#end?.story;
    if (story === 'fast' || story === 'dark' || story === 'dry') return 0;
    if ((story === 'tipped' || story === 'leg') && !this.#wet) return TIPS;
    return Infinity;
  }

  #paintSpace(
    gl: WebGLRenderer,
    stage: ComebackStage,
    key: ComebackBeat,
    share: number,
    t: number,
    state: ReturnSample,
    over: number,
  ): void {
    const camera = this.#camera;
    const time = this.#clock;
    const { heat } = this.now;
    const { altitude, range } = state;
    // It leaves with its nose ahead, and has to turn over its back.
    const lead = Math.atan2(state.along, -state.sinks);
    const tilt = key === 'parted' ? mix(lead, state.tilt, smooth(0.8, 8.4, t)) : state.tilt;
    if (this.#body.parent !== this.#front) this.#front.add(this.#body);
    const body = this.#body;
    body.position.set(0, 0, 0);
    body.rotation.set(
      0.03 * heat * Math.sin(time * 13),
      0,
      -tilt + 0.02 * heat * Math.sin(time * 17),
    );
    const lost = key === 'gone' ? Math.max(0, over) : 0;
    stage.group.visible = lost < 0.35;
    stage.black = key === 'fire' || key === 'gone' ? 1 : 0;
    const fins =
      key === 'high' ? smooth(0.2, 0.6, share) : key === 'parted' || key === 'back' ? 0 : 1;
    stage.pose({ legs: 0, fins, steer: state.fins, time });
    const thin = Math.min(1, altitude / 45);
    const warm = key === 'entry' ? 0.5 : key === 'fire' || key === 'gone' ? 1 : 0;
    const start = key === 'back' || key === 'entry' ? 1 : 0;
    const flicker = 0.94 + 0.06 * Math.sin(time * 47);
    stage.burn(start * this.now.engine * flicker, true, thin, time);
    this.#plasma.set(
      lost > 0 ? Math.exp(-lost * 0.5) : Math.min(1.15, heat * 1.25) * warm,
      time,
      0.7 * Math.min(1, lost * 2.2) * Math.exp(-lost * 0.5),
      Math.exp(-lost * 3),
    );
    const { tall } = stage;
    this.#pieces.set(lost, time);
    this.#pieces.mesh.scale.setScalar(tall * 0.32);
    this.#pieces.mesh.rotation.copy(body.rotation);

    // The upper stage lights its engine and is gone.
    const rest = this.#rest;
    rest.visible = key === 'parted';
    if (rest.visible) {
      const far = tall * 0.56 + 2.4 * t + 2.2 * t * t;
      rest.position.set(Math.sin(lead) * far, Math.cos(lead) * far, 0);
      rest.rotation.set(0, 0, -lead);
      this.#restFlame?.set({ power: smooth(1.1, 1.8, t), thin: 1, time });
    }
    this.#cold(stage, key, t, tilt);

    look(camera, key, share, time, tall, tilt);
    camera.near = 0.3;
    camera.far = 9000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#jets.draw(this.#list, camera);
    const angle = range / 6371000;
    const sun = this.#sunHere;
    sunAt(this.#onShip ? HOURS.ship : HOURS.field, sun).applyAxisAngle(FRONT, angle);
    // It comes from the side of the camera up here, so that the hull shows its shape.
    outdoor.clouds.value = 0;
    const glow = Math.min(1, heat + 0.5 * this.now.engine * start);
    gl.toneMappingExposure = 1 - 0.4 * glow;
    this.#launch.planet.draw(gl, camera, altitude, angle, sun);
    gl.toneMappingExposure = 1;
    this.#sun.color
      .setRGB(...sunlightAt(altitude / 1000, sun.y))
      .multiplyScalar(SUN_POWER * Math.PI);
    this.#jetSun.copy(this.#sun.color).multiplyScalar(0.3);
    this.#sky.color.setRGB(0.06, 0.09, 0.14);
    this.#sky.groundColor.setRGB(0.5, 0.75, 1.1).multiplyScalar(2.6 * Math.max(0.1, sun.y));
    this.#front.environment = this.#launch.mirror;
    this.#front.environmentIntensity = 0.95;
    const fire = Math.max(heat, start * this.now.engine * 0.9);
    this.#blaze.color.setRGB(1, 0.5, 0.2);
    this.#blaze.intensity = 36 * tall * fire * (0.9 + 0.1 * Math.sin(time * 37));
    this.#blaze.position
      .set(tall * 0.24, -tall * 0.62, tall * 0.16)
      .applyAxisAngle(FRONT, body.rotation.z);
    const { shadow, target } = this.#sun;
    target.position.set(0, 0, 0);
    this.#sun.position.copy(sun).multiplyScalar(tall * 4);
    target.updateMatrixWorld();
    const wide = tall * 0.75;
    shadow.camera.left = shadow.camera.bottom = -wide;
    shadow.camera.right = shadow.camera.top = wide;
    shadow.camera.near = 1;
    shadow.camera.far = tall * 8;
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = 0.02;
    shadow.bias = -0.0004;
    gl.shadowMap.needsUpdate = true;
    gl.clearDepth();
    gl.render(this.#front, camera);
  }

  /** Small jets of cold gas near its top, which turn it round. */
  #cold(stage: ComebackStage, key: ComebackBeat, t: number, tilt: number): void {
    const list = this.#list;
    list.length = 0;
    this.#jets.mesh.visible = key === 'parted' || key === 'high';
    if (!this.#jets.mesh.visible) return;
    const rate = 26;
    const newest = Math.floor(t * rate);
    for (let n = newest; n > newest - JETS; n--) {
      const born = n / rate;
      // They blow in short pushes.
      if ((born * 0.9) % 1 > (key === 'high' ? 0.22 : 0.55)) continue;
      const puff = this.#pool[list.length];
      if (!puff) break;
      const age = t - born;
      const own = (n * 0.618) % 1;
      const r = 0.9 + 9 * age;
      list.push(puff);
      const y = stage.tall * 0.44;
      const side = n % 2 ? 0.35 : -0.35;
      OFF.set(-r - 0.6, y + side * r * 0.5 + 0.4 * (own - 0.5) * r * 0.4, (own - 0.5) * r * 0.5);
      OFF.applyAxisAngle(FRONT, -tilt);
      puff.x = OFF.x;
      puff.y = OFF.y;
      puff.z = OFF.z;
      puff.size = 0.25 + 2.4 * age;
      puff.turn = n * 2.4;
      puff.cell = n % 4;
      puff.cover = 0.42 * Math.min(1, age * 30) * Math.max(0, 1 - age / 0.75) ** 1.5;
      puff.heat = 0;
      puff.soot = 0;
    }
  }

  #paintLand(
    gl: WebGLRenderer,
    stage: ComebackStage,
    plan: ComebackPlan,
    key: ComebackBeat,
    share: number,
    state: ReturnSample,
    over: number,
  ): void {
    const film = this.#film;
    if (!film) return;
    const world = this.#world;
    const { scene } = world;
    const camera = this.#camera;
    const time = this.#clock;
    const place = this.#place;
    const story = this.#end?.story;
    if (this.#puffs.mesh.parent !== scene) {
      this.#showLand(false);
      scene.add(
        this.#puffs.mesh,
        this.#splash.mesh,
        this.#blast.group,
        this.#ship.group,
        this.#coast.group,
        this.#truck,
        this.#road,
      );
    }
    if (key !== 'home' && this.#body.parent !== scene) scene.add(this.#body);
    const home = key === 'home';
    const rough = plan.sea === 'rough' ? 1 : plan.sea === 'swell' ? 0.5 : 0.1;
    const bang = this.#bangAt();
    const lost = over - bang;

    // The place itself.
    this.#ship.group.visible = this.#onShip && !home;
    this.#ship.group.position.copy(SHIP_AT);
    const good = this.#end !== null && this.#end.outcome !== 'lost';
    const black = good && over > 0 ? Math.min(1, over * 2) : lost > 0 && !this.#wet ? 1 : 0;
    this.#ship.update(over, rough, plan.slope, this.#wet ? 0 : black, time);
    this.#coast.group.visible = !this.#onShip && !home;
    this.#coast.group.position.copy(FIELD_AT);
    this.#coast.update(this.#wet ? 0 : black);
    this.#road.visible = home && !this.#roadThere();
    this.#truck.visible = home;

    // The stage.
    this.#plasma.set(0, 0, 0, 1);
    stage.black = 1;
    stage.group.visible = lost < 0.12;
    if (home) this.#roll(stage, share);
    else {
      this.#body.scale.setScalar(1);
      stage.group.rotation.set(0, 0, 0);
      stage.group.position.set(0, -stage.tall / 2, 0);
      this.#stand(stage, state, over);
      const legs = over > 0 ? 1 : smooth(-2.3, -0.7, over);
      const weak = story === 'leg' && over > 0 ? 0.75 * smooth(0.2, 1.3, over) : 0;
      stage.pose({
        legs: over > 0 && story === 'hard' ? 1.07 : legs,
        weak,
        fins: 1,
        steer: over > 0 ? 0 : state.fins * 1.4,
        time: over > 0 ? 0 : time,
      });
    }
    const ending = Math.max(0, 1 - over / 0.35);
    const power = over > 0 ? (bang === 0 || story === 'dry' ? 0 : ending * 0.6) : this.now.engine;
    const floor = this.#wet ? place.y : place.y + 0.04;
    stage.burn(home ? 0 : power * (0.95 + 0.05 * Math.sin(time * 51)), false, 0.04, time, floor);

    this.#people(plan, key, over, rough, good, time);

    // Who looks at it from where.
    const at = this.#body.position;
    if (home) {
      EYE.copy(this.#truck.position);
      this.#beside(share, stage);
    } else this.#aim(camera, stage, key, share, at, over, time);
    camera.near = 0.3;
    camera.far = 700000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#launch.rest(camera);
    outdoor.clouds.value = this.#onShip || key === 'clouds' ? 0 : 1;

    this.#bang(gl, camera, lost, over, key);
    this.#smoke(camera, stage, key, over, lost, power);
    world.openRoads(false);
    world.showCrowds(false);
    world.setHour(this.#onShip && !home ? HOURS.ship : HOURS.field);
    const low = this.now.altitude < 0.05;
    CAST.copy(home ? this.#truck.position : low ? place : at);
    if (low) CAST.y += stage.tall * 0.3;
    world.setShadowPlace(CAST, low ? stage.tall * 1.5 + 6 : stage.tall, true);
    world.redrawShadows();
    world.update(gl, time, camera.position);
    gl.toneMappingExposure = 0.62;
    gl.render(scene, camera);
  }

  /** Whether the road to the own pad has been built already. */
  #roadThere(): boolean {
    let part = this.#world.scene.getObjectByName('own road') ?? null;
    if (!part) return false;
    for (; part; part = part.parent) if (!part.visible) return false;
    return true;
  }

  /** Where it is, how it leans, and everything that it does after it has touched down. */
  #stand(stage: ComebackStage, state: ReturnSample, over: number): void {
    const { flight } = this.#film ?? {};
    if (!flight) return;
    const place = this.#place;
    const body = this.#body;
    const { touchdown } = flight;
    const story = this.#end?.story;
    const down = flight.samples.at(-1)?.range ?? 0;
    const half = stage.tall / 2;
    // On its way aside it only comes down beside the place, not further away than it looks good.
    const miss = this.#wet
      ? Math.sign(touchdown.miss || 1) *
        Math.min(70, Math.max(DECK.x + 26, Math.abs(touchdown.miss)))
      : touchdown.miss;
    const x = place.x + miss + (over > 0 ? 0 : state.range - down);
    const lean = over > 0 ? touchdown.tilt : state.tilt;
    if (over <= 0) {
      body.position.set(x, place.y + half + state.altitude * 1000, place.z);
      body.rotation.set(0.012 * Math.sin(this.#clock * 1.7), 0.3, -lean);
      return;
    }
    const slide = touchdown.along * 0.22 * (1 - Math.exp(-over * 4));
    const way = Math.sign(touchdown.along + touchdown.tilt * 20 || 1);
    if (this.#wet) {
      // The water takes it softly, and then it lies down on its side.
      const sinks = half * 0.5 * smooth(0, 2.2, over);
      const tip = (Math.PI / 2) * smooth(0.9, 4.6, over) ** 1.6;
      const wave = Math.sin(this.#clock * 1.1);
      body.position.set(
        x + slide + way * half * 0.8 * Math.sin(tip),
        place.y + (half - sinks) * Math.cos(tip) + (0.25 + 0.12 * wave) * Math.sin(tip),
        place.z,
      );
      body.rotation.set(0.03 * wave * Math.sin(tip), 0.3, -way * tip);
      return;
    }
    const deck = this.#onShip ? this.#ship.deck : null;
    const falls = story === 'tipped' || story === 'leg';
    const push = Math.min(1, touchdown.sinks / 5);
    let bend = 0;
    if (falls) {
      const begins = story === 'leg' ? 0.5 : 0;
      const s = Math.max(0, (over - begins) / (TIPS - begins));
      bend = Math.min(Math.PI / 2, 0.045 * (Math.cosh(s * 4.25) - 1) + 0.03 * s);
    }
    const side = story === 'leg' ? 1 : way;
    const settle = Math.exp(-over * 3.4) * Math.sin(over * 10) * 0.16 * (0.4 + push);
    const crushed = story === 'hard' ? 0.3 * stage.clear * smooth(0, 0.4, over) : 0;
    const rest = falls
      ? lean * Math.exp(-over * 3)
      : lean * Math.exp(-over * 5) * Math.cos(over * 7);
    // It turns around the outer foot, or around the leg that has folded.
    const foot = side * stage.foot * (story === 'leg' ? 0.55 : 0.92);
    const angle = side * bend + rest + (story === 'hard' ? 0.035 * smooth(0, 0.5, over) : 0);
    OFF.set(-foot, half, 0).applyAxisAngle(FRONT, -side * bend);
    body.position.set(x + slide + foot + OFF.x, place.y + OFF.y - settle - crushed, place.z);
    body.rotation.set(0, 0.3, -angle);
    if (deck) {
      // It stands on the ship and moves with it.
      const { x: a, z: b } = deck.rotation;
      const off = body.position.x - SHIP_AT.x;
      body.position.y += deck.position.y + off * Math.sin(b);
      body.position.x -= half * Math.sin(b);
      body.rotation.z += b;
      body.rotation.x += a;
    }
  }

  /** On its transporter, towards the hall. */
  #roll(stage: ComebackStage, share: number): void {
    const truck = this.#truck;
    roadAt(mix(0.535, 0.46, share), CAST, OFF);
    truck.position.copy(CAST).setY(this.#world.heightAt(CAST.x, CAST.z) + 0.1);
    truck.rotation.set(0, Math.atan2(-OFF.x, -OFF.z), 0);
    if (this.#body.parent !== truck) truck.add(this.#body);
    this.#body.position.set(0, this.#high, 0);
    this.#body.rotation.set(Math.PI / 2, 0, 0);
    stage.group.position.set(0, -stage.tall / 2, 0);
    // The legs are folded again, and one fin has to look up.
    stage.group.rotation.set(0, Math.PI / 4, 0);
    stage.pose({ legs: 0, fins: 0, steer: 0, time: 0 });
  }
  #beside(share: number, stage: ComebackStage): void {
    const camera = this.#camera;
    const truck = this.#truck;
    const s = stage.tall;
    OFF.set(
      mix(0.62, 0.5, share) * s + 3,
      mix(0.13, 0.17, share) * s + 0.6,
      mix(0.95, 0.62, share) * s + 2,
    );
    OFF.applyAxisAngle(UP, truck.rotation.y);
    EYE.copy(truck.position).add(OFF);
    EYE.y = Math.max(EYE.y, this.#world.heightAt(EYE.x, EYE.z) + 1.3);
    LOOK.copy(truck.position).setY(truck.position.y + this.#high);
    put(camera, 46, 0, 0);
  }

  /** Those who run out, those who wait, and those who hold their heads. */
  #people(
    plan: ComebackPlan,
    key: ComebackBeat,
    over: number,
    rough: number,
    good: boolean,
    time: number,
  ): void {
    const reach = plan.stage.foot + 3.2;
    const lost = this.#end !== null && !good;
    if (this.#onShip) {
      this.#ship.boat(
        key === 'after' || key === 'joy' ? 1 : 0,
        lost,
        rough,
        time,
        this.#wet ? Math.sign(this.#body.position.x - SHIP_AT.x) : 0,
      );
      const { crew } = this.#ship;
      if (key === 'joy') crew.run(over - 19, [-2.4, -18], DECK.high + 0.02, reach, 1.5);
      else crew.hide();
      return;
    }
    const { crew } = this.#coast;
    if (key === 'joy') crew.run(over - 19, [-21, 11], COAST_HIGH + 0.02, reach);
    else if (key === 'after')
      crew.stand(
        (['despair', 'mourn', 'film', 'despair', 'stand', 'mourn'] as const).map((act, i) => {
          const x = (this.#wet ? -31 : -14) + (i % 3) * 1.6 + 0.4 * Math.floor(i / 3);
          const z = (this.#wet ? -40 : 17) + Math.floor(i / 3) * 1.6 + 0.5 * (i % 2);
          const y = this.#world.heightAt(FIELD_AT.x + x, FIELD_AT.z + z) - FIELD_AT.y;
          return { at: [x, y + 0.03, z], turn: this.#wet ? 1.1 : 0.9, act };
        }),
      );
    else crew.hide();
  }

  /** The bang on the ground, or the splash beside it. */
  #bang(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    lost: number,
    over: number,
    key: ComebackBeat,
  ): void {
    const k = this.#size;
    const { group } = this.#blast;
    const shown = lost >= 0 && key !== 'after';
    if (shown && !(this.#blasted <= lost)) {
      const { position } = this.#body;
      group.position.set(position.x, this.#place.y, position.z);
      this.#blast.set('fireball', OFF.set(0, 1.5 / k, 0), STILL, 0);
    }
    this.#blasted = shown ? lost : NaN;
    const height = (gl.getRenderTarget()?.height ?? 720) * k;
    this.#blast.show(shown ? lost / Math.sqrt(k) : -1, camera.fov, height);
    this.#splash.mesh.position.set(this.#body.position.x, this.#place.y, this.#body.position.z);
    this.#splash.mesh.scale.setScalar(2 + this.#size * 8);
    this.#splash.set(this.#wet && over > 3.2 ? (over - 3.2) * 0.7 : 0, 1.1);
    if (!shown) return;
    const { middle, light } = this.#blast;
    outdoor.fireAt.value.copy(middle).multiplyScalar(k).add(group.position);
    outdoor.fireColor.value.copy(light).multiplyScalar(k * k * 0.5);
  }

  #next(): Puff | null {
    const puff = this.#pool[this.#list.length];
    if (puff) this.#list.push(puff);
    return puff ?? null;
  }

  #smoke(
    camera: PerspectiveCamera,
    stage: ComebackStage,
    key: ComebackBeat,
    over: number,
    lost: number,
    power: number,
  ): void {
    const list = this.#list;
    list.length = 0;
    const puffs = this.#puffs;
    const place = this.#place;
    const at = this.#body.position;
    puffs.setFloor(key === 'clouds' || key === 'light' ? -1e6 : place.y - 0.1, 0.6);
    puffs.lightAbove.copy(this.#world.sunColor);
    puffs.fireColor.setRGB(0, 0, 0);
    if (lost < 0 || key === 'after') {
      outdoor.fireAt.value.copy(at).setY(at.y - stage.tall * 0.55);
      outdoor.fireColor.value.setRGB(1, 0.5, 0.2).multiplyScalar(key === 'home' ? 0 : 60 * power);
      puffs.fireAt.copy(outdoor.fireAt.value);
      puffs.fireColor.setRGB(1, 0.5, 0.2).multiplyScalar(5 * power);
    }
    if (key === 'clouds') this.#cloudsAround(at);
    if (key === 'land' || key === 'again') this.#blow(over);
    if (key === 'land' || key === 'again') {
      const { clouds, group, light, middle } = this.#blast;
      const k = this.#size;
      if (lost >= 0) {
        for (const cloud of clouds) {
          const puff = this.#next();
          if (!puff) break;
          puff.x = group.position.x + cloud.x * k;
          puff.y = group.position.y + cloud.y * k;
          puff.z = group.position.z + cloud.z * k;
          puff.size = cloud.size * k;
          puff.turn = cloud.turn;
          puff.cell = cloud.cell;
          puff.cover = cloud.cover;
          puff.heat = cloud.heat;
          puff.soot = cloud.soot ?? 0;
        }
        puffs.fireAt.copy(middle).multiplyScalar(k).add(group.position);
        puffs.fireColor.copy(light).multiplyScalar(0.02 * k);
      }
    }
    // What is left goes on smoking.
    if (key === 'after' && !this.#wet)
      for (let i = 0; i < 46; i++) {
        const puff = this.#next();
        if (!puff) break;
        const own = (i * 0.618) % 1;
        const age = (this.#clock * 0.16 + i / 46) % 1;
        puff.x = at.x + (own - 0.5) * 4 + age * age * 26;
        puff.z = at.z + (((i * 0.377) % 1) - 0.5) * 4 + age * 4;
        puff.y = place.y + 0.5 + 30 * age * (0.8 + 0.3 * own);
        puff.size = 1.1 + 6.5 * age;
        puff.turn = i * 2.4 + age;
        puff.cell = i % 4;
        puff.cover = 0.55 * Math.min(1, age * 12) * (1 - age) ** 1.3;
        puff.heat = 0.8 * Math.max(0, 1 - age * 14);
        puff.soot = 0.85;
      }
    puffs.draw(list, camera);
  }

  /** A bank of cloud high up that it falls through. */
  #cloudsAround(at: Vector3): void {
    const { x, y, z } = this.#place;
    // One of them is right in its way.
    for (let i = 0; i < 190; i++) {
      const puff = this.#next();
      if (!puff) break;
      const bank = i % 9;
      const own = (i * 0.7549) % 1;
      const other = (i * 0.5698 + 0.3) % 1;
      const a = bank * 2.399 + 0.6;
      const r = bank === 0 ? 30 : 150 + 85 * bank;
      const b = i * 1.7;
      const wide = (bank === 0 ? 90 : 135) * Math.sqrt(own);
      puff.size = 74 + 30 * other - 0.25 * wide;
      puff.x = x + 40 + Math.sin(a) * r + Math.sin(b) * wide * 1.3;
      puff.z = z + Math.cos(a) * r + Math.cos(b) * wide;
      puff.y = y + 3330 - 190 * (bank % 3) + 40 * other * (1 - wide / 200);
      puff.turn = i;
      puff.cell = i % 4;
      // Those that it goes through are thin, or the picture would be white for too long.
      const far = Math.hypot(puff.x - at.x, puff.z - at.z);
      puff.cover = 0.8 * Math.min(1, 0.45 + far / 200);
      puff.heat = 0;
      puff.soot = 0;
    }
  }

  /** The jet sweeps over the ground and drives steam or dust away to all sides. */
  #blow(over: number): void {
    const place = this.#place;
    const x = this.#body.position.x;
    const dark = this.#end?.story === 'dark';
    if (dark) return;
    const rate = 60;
    const first = -Math.min(1.5, 0.3 + this.#size * 4);
    const last = this.#end?.story === 'dry' ? -0.9 : 0.35;
    const k = 0.4 + this.#size * 2.2;
    for (let n = 0; n < rate * (last - first); n++) {
      const born = first + n / rate;
      const age = over - born;
      if (age <= 0 || age > 5) continue;
      const puff = this.#next();
      if (!puff) break;
      const own = (n * 0.618) % 1;
      const other = (n * 0.7549 + 0.2) % 1;
      const a = n * 2.399;
      const strong = 0.4 + 0.6 * Math.min(1, (born - first) / 0.8);
      const out = k * (1.5 + (17 + 13 * other) * strong * (1 - Math.exp(-age * 1.5)) * 0.8);
      puff.x = x + Math.sin(a) * out + age * 0.8;
      puff.z = place.z + Math.cos(a) * out;
      puff.y = place.y + k * (0.5 + age * (0.5 + 1.5 * own) + 0.5 * other);
      puff.size =
        k * (this.#wet ? 1.7 : 1) * (0.9 + 3.6 * (1 - Math.exp(-age * 1.1)) * (0.6 + 0.6 * own));
      puff.turn = a + age * (own - 0.5) * 0.8;
      puff.cell = n % 4;
      puff.cover =
        (this.#wet ? 0.4 : 0.72) *
        strong *
        Math.min(1, age * 9) *
        Math.max(0, 1 - age / (2.4 + 2.4 * own)) ** 1.5;
      puff.heat = 0;
      puff.soot = this.#wet ? 0 : this.#onShip ? 0.12 : 0.28;
    }
  }

  /** The cameras in the air and at the place. */
  #aim(
    camera: PerspectiveCamera,
    stage: ComebackStage,
    key: ComebackBeat,
    share: number,
    at: Vector3,
    over: number,
    time: number,
  ): void {
    const s = smooth(0, 1, share);
    const { tall } = stage;
    const place = this.#place;
    const ship = this.#onShip;
    const base = ship ? SHIP_AT : FIELD_AT;
    const deck = base.y + (ship ? DECK.high : COAST_HIGH);
    const end = (from: Vector3, up: number) => endOf(from, tall, up);
    switch (key) {
      case 'clouds': {
        // Over its shoulder: the fins that steer, and below them the place where it wants to go.
        EYE.copy(at).add(
          OFF.set(-0.5, 0, 0.86)
            .multiplyScalar(tall * mix(0.95, 0.8, s))
            .setY(tall * mix(1.5, 1.75, s)),
        );
        fit(camera, [end(at, 0.56), end(at, -0.6), base], 46, 66);
        shiver(camera, 0.003, time);
        return;
      }
      case 'light': {
        // From above, past the stage and its fire, down to where it wants to go.
        EYE.copy(at).add(
          OFF.set(-0.52, 0, 0.84)
            .multiplyScalar(tall * mix(0.85, 1, s))
            .setY(tall * mix(1.7, 1.45, s)),
        );
        fit(camera, [end(at, 0.56), end(at, -0.8), base], 46, 66);
        shiver(camera, 0.004, time);
        return;
      }
      case 'again': {
        this.#lookAgain(camera, stage, at, s, over, deck);
        return;
      }
      case 'joy':
        EYE.set(base.x + (ship ? -11.5 : -19), deck + 1.75, base.z + (ship ? 4 : 17));
        if (ship) EYE.set(base.x - 12.5 + s, deck + 1.7, base.z + 15.5 - s);
        LOOK.copy(at).setY(deck + tall * mix(0.4, 0.46, s));
        put(camera, 66, 0.0012, time * 0.12);
        return;
      case 'after':
        if (this.#wet) {
          this.#lookOut(at, s);
          put(camera, ship ? 46 : 30, 0.001, time * 0.1);
          return;
        }
        if (ship) {
          EYE.set(base.x + 40 - 3 * s, base.y + 3.4, base.z + 26);
          LOOK.set(base.x + 2, base.y + 7, base.z + 2);
        } else {
          EYE.set(base.x - 17 + s, deck + 1.9, base.z + 27 - s);
          LOOK.set(base.x + 1, deck + 4.4, base.z - 4);
        }
        put(camera, 50, 0.001, time * 0.1);
        return;
      default: {
        if (this.#wet && !ship) {
          this.#lookOut(at, 0);
          LOOK.y = Math.max(place.y + tall * 0.4, at.y);
          put(camera, 30, 0, 0);
          return;
        }
        const near = this.#end !== null && this.#end.outcome !== 'lost' && over > 1.5;
        if (near) {
          // On the ground beside it, while the steam still blows away.
          const near0 = smooth(1.5, 5, over);
          EYE.set(at.x - 0.55 * tall - 3, deck + 1.6, base.z + 0.78 * tall + 3 - 1.5 * near0);
          LOOK.set(at.x, deck + tall * mix(0.36, 0.46, near0), base.z);
          put(camera, 60, 0, 0);
          return;
        }
        // From the boat, or from the meadow: first the stage, then the place comes up to it.
        const high = Math.max(0, at.y - tall / 2 - deck);
        // It begins further away, and comes closer with the stage.
        const far = tall * (ship ? 3.5 : 3.1) + high * (ship ? 0.95 : 0.25);
        EYE.set(base.x - far * 0.24, base.y + (ship ? 3.2 : 2.4), base.z + far * 1.02);
        if (!ship) EYE.y = Math.max(EYE.y, this.#world.heightAt(EYE.x, EYE.z) + 1.7);
        // All of it and the ground that it comes to, as long as both fit.
        ENDS[2].set(mix(base.x, at.x, 0.45), deck - tall * 0.06, base.z);
        fit(camera, [end(at, 0.62), ENDS[2], ENDS[2]], 33, 58);
        if (over > -2 && over < 0.4) shiver(camera, 0.002, time);
        if (high > 4 * tall) camera.fov = Math.max(camera.fov, 40);
      }
    }
  }

  /** It lies in the water: seen from the crew's boat, or from the edge of the cliff. */
  #lookOut(at: Vector3, s: number): void {
    if (this.#onShip) {
      const side = Math.sign(at.x - SHIP_AT.x);
      EYE.set(SHIP_AT.x + side * (52 - 2 * s), SHIP_AT.y + 3.6, SHIP_AT.z + 44);
      LOOK.set(SHIP_AT.x + side * 50, SHIP_AT.y + 3.5, SHIP_AT.z);
      return;
    }
    EYE.set(FIELD_AT.x - 30 + s, 0, FIELD_AT.z - 34);
    EYE.y = this.#world.heightAt(EYE.x, EYE.z) + 1.9;
    LOOK.copy(at).setY(4);
  }

  /** The last seconds from close by, there where it went wrong. */
  #lookAgain(
    camera: PerspectiveCamera,
    stage: ComebackStage,
    at: Vector3,
    s: number,
    over: number,
    deck: number,
  ): void {
    const { tall, foot } = stage;
    const cause = this.#end?.cause;
    const base = this.#onShip ? SHIP_AT : FIELD_AT;
    const story = this.#end?.story;
    if (story === 'dark' || story === 'dry' || (story === 'fast' && cause !== 'fins')) {
      // Right below the engines, that do nothing or too little.
      EYE.copy(at).add(OFF.set(-0.42 * tall, -0.62 * tall, 0.72 * tall));
      EYE.y = Math.max(EYE.y, deck + 2);
      LOOK.copy(at).setY(Math.max(at.y - tall * 0.26, deck + 2.5));
      put(camera, 50, over > 0 && over < 0.4 ? 0.006 : 0.001, over * 9);
      return;
    }
    if (this.#wet) {
      // From above, so that everybody can measure it.
      EYE.set(base.x - 14, base.y + 66 - 6 * s, base.z + 52);
      LOOK.copy(base).lerp(OFF.set(at.x, base.y, at.z), 0.5);
      put(camera, 48, 0, 0);
      return;
    }
    if (cause === 'fins') {
      EYE.copy(at).add(OFF.set(-0.5 * tall, tall * 0.62, 0.62 * tall));
      LOOK.copy(at).add(OFF.set(0, tall * 0.2, 0));
      put(camera, 50, 0, 0);
      return;
    }
    if (cause === 'wind' || cause === 'sea' || cause === 'clumsy') {
      EYE.set(this.#place.x + this.#missed() - 0.3 * tall, deck + 2.4, base.z + 2 * tall);
      LOOK.set(at.x, mix(at.y, deck + tall * 0.42, 0.55), base.z);
      put(camera, 42, 0, 0);
      return;
    }
    // The legs and the engine.
    const x = this.#place.x + this.#missed();
    const turned = cause === 'leg' ? 1 : -1;
    EYE.set(x + turned * (foot + 6.5 - s), deck + 1.5, base.z + foot + 7.5 - s);
    LOOK.set(x, Math.min(at.y - tall * 0.42, deck + tall * 0.75) + 0.9, base.z);
    put(camera, 50, over > 0 && over < 0.3 ? 0.004 : 0, over * 9);
  }
  #missed(): number {
    return this.#film?.flight.touchdown.miss ?? 0;
  }
}

/** Views in which the Earth is a ball below. */
const SPACE: ReadonlySet<ComebackBeat> = new Set([
  'parted',
  'back',
  'high',
  'entry',
  'fire',
  'gone',
]);

const UP = new Vector3(0, 1, 0);
const FRONT = new Vector3(0, 0, 1);
const STILL = new Vector3();
const SHIP_AT = new Vector3();
const FIELD_AT = new Vector3();
const EYE = new Vector3();
const LOOK = new Vector3();
const OFF = new Vector3();
const CAST = new Vector3();
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
const mix = (a: number, b: number, s: number) => a + (b - a) * s;

function put(camera: PerspectiveCamera, fov: number, shake: number, time: number): void {
  camera.position.copy(EYE);
  camera.up.set(0, 1, 0);
  camera.lookAt(LOOK);
  camera.fov = fov;
  if (shake <= 0) return;
  shiver(camera, shake, time);
}

const ENDS = [new Vector3(), new Vector3(), new Vector3()] as const;
/** A point on the stage: so many of its lengths over its middle. */
function endOf(at: Vector3, tall: number, up: number): Vector3 {
  return (up > 0 ? ENDS[0] : ENDS[1]).copy(at).setY(at.y + tall * up);
}
const NEAREST = new Vector3();
const RIGHT = new Vector3();
const ABOVE = new Vector3();
/** From where the eye is, so that all of these points are in the picture with some air around them. */
function fit(
  camera: PerspectiveCamera,
  points: readonly Vector3[],
  least: number,
  most: number,
): void {
  const [first] = points;
  if (!first) return;
  let [low, high] = [Infinity, -Infinity];
  // First the height of the look, half way between the highest and the lowest of them.
  LOOK.set(0, 0, 0);
  for (const point of points) {
    OFF.copy(point).sub(EYE).normalize();
    const level = Math.asin(OFF.y);
    low = Math.min(low, level);
    high = Math.max(high, level);
  }
  OFF.copy(first).sub(EYE).setY(0).normalize();
  // What does not fit is the ground, never the stage.
  const widest = (most * Math.PI) / 180;
  const level = Math.max((low + high) / 2, high - widest * 0.42);
  LOOK.copy(EYE).addScaledVector(OFF, Math.cos(level));
  LOOK.y += Math.sin(level);
  put(camera, least, 0, 0);
  camera.updateMatrixWorld();
  camera.matrixWorld.extractBasis(RIGHT, ABOVE, NEAREST);
  let wide = 0;
  for (const point of points) {
    OFF.copy(point).sub(EYE);
    const deep = Math.max(0.01, -OFF.dot(NEAREST));
    wide = Math.max(
      wide,
      Math.abs(OFF.dot(ABOVE)) / deep,
      Math.abs(OFF.dot(RIGHT)) / deep / camera.aspect,
    );
  }
  camera.fov = Math.min(most, Math.max(least, (2 * Math.atan(wide * 1.16) * 180) / Math.PI));
}
function shiver(camera: PerspectiveCamera, shake: number, time: number): void {
  camera.rotateX(shake * (Math.sin(time * 41) + 0.6 * Math.sin(time * 67.3)));
  camera.rotateY(shake * (Math.sin(time * 37.7) + 0.6 * Math.sin(time * 59.1)));
}

/** Around the stage: how far, turned from the south towards the east, and raised, rad. */
function around(far: number, turn: number, level: number): void {
  EYE.set(
    Math.sin(turn) * Math.cos(level) * far,
    Math.sin(level) * far,
    Math.cos(turn) * Math.cos(level) * far,
  );
}

/** The cameras up there. The launch went towards +x. */
function look(
  camera: PerspectiveCamera,
  key: ComebackBeat,
  share: number,
  time: number,
  tall: number,
  tilt: number,
): void {
  const s = smooth(0, 1, share);
  LOOK.set(0, 0, 0);
  switch (key) {
    case 'parted':
      // Behind it, with the upper stage on its way ahead.
      around(tall * mix(1.75, 1.95, s), mix(-0.75, -0.5, s), mix(-0.05, 0.12, s));
      // While the player thinks, it stays above the question.
      LOOK.set(tall * mix(0.35, 0.05, s), tall * mix(0.2, -0.46, s), 0);
      put(camera, 44, 0, 0);
      return;
    case 'back':
      around(tall * mix(1.5, 1.8, s), mix(0.75, 0.35, s), 0.2);
      LOOK.set(tall * 0.25, 0, 0);
      put(camera, 46, 0.0025, time);
      return;
    case 'high':
      // Small over a large world.
      around(tall * mix(2.1, 3, s), mix(-0.25, 0.1, s), mix(0.3, 0.42, s));
      LOOK.set(0, -tall * 0.35, 0);
      put(camera, 42, 0, 0);
      return;
    case 'entry':
      around(tall * mix(1.45, 1.6, s), mix(0.5, 0.2, s), mix(0.02, -0.08, s));
      LOOK.set(-Math.sin(tilt) * tall * 0.3, -tall * 0.3, 0);
      put(camera, 50, 0.004, time);
      return;
    case 'fire':
      around(tall * mix(1.15, 1.5, s), mix(-0.5, -0.8, s), mix(-0.12, 0.1, s));
      LOOK.set(-Math.sin(tilt) * tall * 0.2, -tall * 0.14, 0);
      put(camera, 48, 0.005, time);
      return;
    default:
      around(tall * mix(1.6, 5, s ** 1.4), mix(0.4, 0.6, s), 0.12);
      LOOK.set(0, 0, 0);
      put(camera, 46, 0.006 * Math.exp(-share * 5), time);
  }
}
