import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  Euler,
  Group,
  type BufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import {
  MOON_CRAFTS,
  type MoonChoice,
  type MoonFlight,
  type MoonPlan,
  type MoonSite,
} from '../../game/company/rocket/moon.ts';
import { STARTS, momentAt } from '../../sim/moon/descent.ts';
import { wayAt } from '../../sim/moon/way.ts';
import { Flame } from '../land/Flame.ts';
import type { Room } from '../land/LandStage.ts';
import type { Screen } from '../land/Screen.ts';
import { SUN_POWER } from '../land/light.ts';
import { loadPicture } from '../land/load.ts';
import { RocketKit } from '../rocket/buildRocket.ts';
import type { Livery } from '../rocket/looks.ts';
import { Dust } from './Dust.ts';
import { Ground } from './Ground.ts';
import { Prints } from './Prints.ts';
import { type EarthMaps, Space } from './Space.ts';
import { bakeMoon, bakeTile } from './bake.ts';
import { aim, type Stage } from './cameras.ts';
import {
  type CrewLander,
  LADDER,
  type MoonLander,
  RAMP,
  RAMP_FROM,
  type RobotLander,
  Yard,
  buildCrewLander,
  buildRobot,
  buildTug,
} from './craft.ts';
import { MoonLand, PLACES } from './heights.ts';
import { type Astronaut, type Flag, buildAstronaut, buildFlag } from './person.ts';
import { ALBEDO, regolith } from './regolith.ts';
import { type MoonBeat, type MoonFilm, beatAt, moonFilm, walkFilm } from './schedule.ts';

/** Views that somebody else has made for this scene, as the landing with people does. */
export interface MoonGuest {
  /** Where each of its views is: far from every ground, or on the Moon. */
  readonly views: ReadonlyMap<MoonBeat, 'space' | 'ground'>;
  /** Everything of its own goes into the scene. It stays there, out of sight. */
  join(set: MoonSet): void;
  /** Places everything, aims the camera, and says where Earth, Moon and Sun stand. */
  pose(set: MoonSet, key: MoonBeat, share: number, seconds: number): void;
  /** The next view is not its own. */
  rest(set: MoonSet): void;
  /** After the first drawing of everything. */
  warm(set: MoonSet, on: boolean): void;
  dispose(): void;
}
/** What a guest may move. */
export interface MoonSet {
  readonly scene: Scene;
  readonly camera: PerspectiveCamera;
  readonly body: Group;
  readonly tug: Group;
  readonly lander: CrewLander;
  readonly people: readonly Astronaut[];
  readonly flag: Flag;
  readonly prints: Prints;
  readonly ground: Ground;
  readonly dust: Dust;
  readonly space: Space;
  readonly sun: Vector3;
  readonly yard: Yard;
  readonly noise: Texture;
  readonly now: MoonNow;
  /** Seconds that never stop. */
  time: number;
  exposure: number;
  /** Share of the sunlight that comes here. */
  power: number;
  /** The middle of the finest shadow, and how far it reaches, m. */
  readonly shade: { x: number; y: number; z: number; wide: number };
  /** The lander on its feet, as it stands since the landing. */
  stand(): void;
  site(): MoonSite;
  /** Who stays above, as soon as somebody has said it. */
  stays(): string | null;
  /** The ground around another place, and to it and back. */
  makeSecond(x: number, z: number): void;
  goSecond(on: boolean): void;
}

/** What the page reads while the film runs, never through React. */
export interface MoonNow {
  beat: MoonBeat;
  seconds: number;
  /** m over the ground, m/s down, and m/s along it. */
  height: number;
  falls: number;
  along: number;
  /** Share of the propellant that the engine has left, and how strongly it burns. */
  fuel: number;
  engine: number;
  /** Days since it left the Earth, on the way there. */
  days: number;
  /** km to the Earth, on the way there and back. */
  far: number;
}

const LIGHT = SUN_POWER * Math.PI;
/** Sunlight without any air: whiter than on the Earth. */
const SUN = new Color(1, 0.985, 0.955).multiplyScalar(LIGHT);
/** Views in which the Moon is a ball below, and no ground is near. */
const SPACE: ReadonlySet<MoonBeat> = new Set(['away', 'near', 'behind', 'orbit', 'low', 'round']);
/** Views high over the ground, each with a place of its own below. */
const HIGH: ReadonlySet<MoonBeat> = new Set(['brake', 'high', 'stopped', 'look', 'climb']);
/** The first of them show the place that was chosen, also when the craft comes down far from it. */
const EARLY: ReadonlySet<MoonBeat> = new Set(['brake', 'high', 'stopped']);
const WALK: ReadonlySet<MoonBeat> = new Set(['ladder', 'two', 'flag', 'stand']);
/** One of the places on one of the sites. */
interface Wanted {
  readonly site: MoonSite;
  readonly spot: number;
}
const FRAME = 1 / 60;
/** Where the flag stands. */
const POLE = { x: 8.4, z: 2.7 } as const;
const PIECES = 34;

interface Baked {
  readonly tile: Texture;
  readonly moon: Texture;
  readonly earth: EarthMaps;
}
/** Made once and kept: they are the same for every flight. */
let baked: Promise<Baked> | null = null;
const bake = (): Promise<Baked> =>
  (baked ??= Promise.all([
    bakeTile(),
    bakeMoon(),
    loadPicture('../earth/day-2048', { color: true, flip: true, repeat: true }),
    loadPicture('../earth/clouds-2048', { flip: true, repeat: true }),
    loadPicture('../earth/night-2048', { flip: true, repeat: true }),
  ]).then(([tile, moon, day, clouds, night]) => ({
    tile,
    moon,
    earth: { day, clouds, night },
  }))).catch((error: unknown) => {
    baked = null;
    throw error;
  });

/** The way to the Moon and the landing, as one film that waits for the player. */
export class MoonScene implements Room {
  on = false;
  readonly now: MoonNow = {
    beat: 'away',
    seconds: 0,
    height: 0,
    falls: 0,
    along: 0,
    fuel: 1,
    engine: 0,
    days: 0,
    far: 0,
  };
  /** Called once when the film needs an answer, and once when it is over. */
  #onAsk: () => void = () => undefined;
  #onEnd: () => void = () => undefined;
  listen({ onAsk, onEnd }: { onAsk?: () => void; onEnd?: () => void } = {}): void {
    this.#onAsk = onAsk ?? (() => undefined);
    this.#onEnd = onEnd ?? (() => undefined);
  }
  /** The film stands still while somebody looks at one moment of it. */
  frozen = false;
  #photo: ((canvas: HTMLCanvasElement) => void) | null = null;
  /** Hands over the next finished picture, once. */
  photograph(take: (canvas: HTMLCanvasElement) => void): void {
    this.#photo = take;
  }

  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(40, 16 / 9, 0.1, 400000);
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #space: Space;
  readonly #ground = new Ground();
  readonly #dust = new Dust();
  readonly #prints = new Prints();
  readonly #yard: Yard;
  readonly #lander: MoonLander;
  readonly #robot: RobotLander | null;
  readonly #crew: CrewLander | null;
  /** Turns the craft around its own middle, wherever it is. */
  readonly #body = new Group();
  readonly #tug: Group;
  readonly #flame: Flame;
  readonly #pieces: InstancedMesh;
  readonly #people: readonly Astronaut[];
  readonly #flag: Flag | null;
  readonly #stage: Stage;
  readonly #noise: Texture;
  #plan: MoonPlan | null = null;
  #film: MoonFilm | null = null;
  /** The ground that is on the screen, and the one that is ready or being made behind it. */
  #place = '';
  #making = '';
  /** The stone under a foot, which is known only at the end. */
  #foot = 0;
  /** Which of the three pictures with shadows still show the ground from before. */
  #shades: number[] = [];
  #tracked = '';
  #seconds = 0;
  #clock = 0;
  #asked = false;
  #ended = false;
  #guest: MoonGuest | null = null;
  #shared: MoonSet | null = null;
  /** The other ground lies around a place that they walk to. */
  #second = '';
  #atSecond = false;

  private constructor(yard: Yard, pictures: Baked, noise: Texture, craft: 'robot' | 'crew') {
    regolith.tile.value = pictures.tile;
    this.#yard = yard;
    this.#space = new Space(pictures.moon, pictures.tile, pictures.earth, LIGHT);
    this.#robot = craft === 'robot' ? buildRobot(yard) : null;
    this.#crew = craft === 'crew' ? buildCrewLander(yard) : null;
    const lander = this.#robot ?? this.#crew;
    if (!lander) throw new Error('No lander.');
    this.#lander = lander;
    this.#body.add(lander.object);
    this.#tug = buildTug(yard, craft === 'crew' ? 1.9 : 1);
    this.#flame = new Flame(noise, lander.bell, true, 1.1);
    this.#flame.mesh.position.y = lander.nozzle;
    lander.object.add(this.#flame.mesh);
    this.#people =
      craft === 'crew' ? [buildAstronaut(yard, true), buildAstronaut(yard, false)] : [];
    this.#flag = craft === 'crew' ? buildFlag(yard, yard.livery) : null;
    if (this.#flag) this.#flag.object.position.set(POLE.x, 0, POLE.z);
    this.#pieces = new InstancedMesh(
      new BoxGeometry(1, 0.06, 0.7),
      new MeshStandardMaterial({ color: 0xc9a35a, roughness: 0.4, metalness: 0.8 }),
      PIECES,
    );
    this.#pieces.castShadow = this.#pieces.receiveShadow = true;
    this.#pieces.frustumCulled = false;
    this.#noise = noise;
    this.#sun.color.copy(SUN);
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.2;
    this.#dust.light((ALBEDO * 1.25 * LIGHT) / Math.PI);
    this.#stage = {
      camera: this.#camera,
      craft: this.#body.position,
      size: lander.size / 2.1,
      heightAt: (x, z) => this.#ground.heightAt(x, z),
      earth: new Vector3(),
      sun: regolith.sun.value,
      film: 0,
      over: 0,
    };
    this.#scene.add(
      this.#sun,
      this.#sun.target,
      this.#ground.group,
      this.#dust.group,
      this.#prints.mesh,
      this.#body,
      this.#tug,
      this.#pieces,
      ...this.#people.map(({ object }) => object),
    );
    if (this.#flag) this.#scene.add(this.#flag.object);
  }

  /** Makes everything. It can go on while another film is watched. */
  static async make(
    gl: WebGLRenderer,
    noise: Texture,
    livery: Livery,
    craft: 'robot' | 'crew' = 'robot',
  ): Promise<MoonScene> {
    const [kit, pictures] = await Promise.all([
      RocketKit.load(),
      bake(),
      document.fonts.load("800 92px 'Archivo'"),
    ]);
    const scene = new MoonScene(new Yard(kit.surface, livery), pictures, noise, craft);
    scene.#scene.environment = moonMirror(gl);
    return scene;
  }

  /** Somebody else's views are shown between those of the landing. Only with the lander for two. */
  invite(guest: MoonGuest): void {
    const [crew, flag] = [this.#crew, this.#flag];
    if (!crew || !flag) throw new Error('Nobody is on board.');
    this.#guest = guest;
    this.#shared = {
      scene: this.#scene,
      camera: this.#camera,
      body: this.#body,
      tug: this.#tug,
      lander: crew,
      people: this.#people,
      flag,
      prints: this.#prints,
      ground: this.#ground,
      dust: this.#dust,
      space: this.#space,
      sun: regolith.sun.value,
      yard: this.#yard,
      noise: this.#noise,
      now: this.now,
      time: 0,
      exposure: 0.4,
      power: 1,
      shade: { x: 0, y: 0, z: 0, wide: 9 },
      stand: () =>
        this.#stand(99, 0, false, ((this.#film?.flight.end?.tilt ?? 0) * Math.PI) / 180, 0),
      site: () => {
        const { flight } = this.#film ?? {};
        return flight?.far ? 'plain' : (flight?.site ?? 'plain');
      },
      stays: () => this.#film?.stays ?? null,
      makeSecond: (x, z) => this.makeSecond(x, z),
      goSecond: (on) => this.goSecond(on),
    };
    guest.join(this.#shared);
  }
  /** Any film, from any second on. The same second goes on when there is none given. */
  play(plan: MoonPlan, film: MoonFilm, seconds: number | null = null): void {
    this.#set(plan, film);
    if (seconds !== null) this.#seconds = seconds;
    this.#asked = this.#ended = false;
  }
  /** One view further, or to the question that ends this one. */
  next(): void {
    const film = this.#film;
    if (!film) return;
    const beat = film.beats.find(({ start }) => start > this.#seconds + 0.05);
    this.#seconds = Math.min(film.asks, film.lasts, beat?.start ?? film.lasts);
  }
  /** The ground around a place where they walk to is made while they are still at the lander. */
  makeSecond(x: number, z: number): void {
    const film = this.#film;
    const { site } = this.#under(film, false) ?? {};
    const key = `${site ?? ''} ${String(x)} ${String(z)}`;
    if (!film || !site || this.#second === key || this.#atSecond) return;
    // The ground around the lander has to be on the screen before the other copy is free.
    this.#settle(film, false);
    this.#second = this.#making = key;
    if (this.#plan)
      this.#ground.prepare(new MoonLand(site, this.#levels(this.#plan, site).flats), { x, z }, 0);
  }
  /** Shows that one, or the one around the lander. */
  goSecond(on: boolean): void {
    if (this.#atSecond === on || (on && this.#second === '')) return;
    this.#atSecond = on;
    this.#ground.show();
    this.#shades = [0, 1, 2];
  }

  /** Shows everything at once that can ever be seen, out of sight, so nothing stutters later. */
  rehearse(gl: WebGLRenderer, screen: Screen): void {
    this.#ground.prepare(new MoonLand('plain', []), { x: 0, z: 0 }, 0);
    this.#ground.show();
    this.#place = this.#making = '';
    this.#foot = 0;
    this.#body.position.set(0, 0, 0);
    this.#flame.set({ power: 1, thin: 1, time: 0 });
    this.#dust.set(1, 5, 1e9);
    this.#prints.add('left', 1, 0, 1, 0, [0, 1, 0]);
    this.#sun.position.set(-30, 12, 10);
    regolith.sun.value.set(-30, 12, 10).normalize();
    this.#camera.position.set(-9, 4, 9);
    this.#camera.lookAt(2, 1, 0);
    this.#camera.updateMatrixWorld();
    if (this.#shared) this.#guest?.warm(this.#shared, true);
    // One triangle of each is enough: the programs and the shapes are what takes time.
    const whole = briefly(this.#scene);
    this.#ground.shade(gl, this.#scene);
    // Both pictures of the screen, because each may have its own samples.
    for (const space of [true, false]) {
      screen.begin(gl, space);
      this.#space.sight.high = 100;
      this.#space.draw(gl, this.#camera);
      gl.shadowMap.needsUpdate = true;
      gl.render(this.#scene, this.#camera);
    }
    gl.setRenderTarget(null);
    whole();
    if (this.#shared) this.#guest?.warm(this.#shared, false);
    this.#prints.clear();
  }

  /** Begins the film. With calls that were made before, it goes on after the last one. */
  start(plan: MoonPlan, choices: readonly MoonChoice[] = []): void {
    this.#set(plan, moonFilm(plan, choices));
    this.#seconds = 0;
    if (choices.length > 0) {
      const before = moonFilm(plan, choices.slice(0, -1));
      this.#seconds = Math.min(before.lasts, this.#film?.lasts ?? 0);
    }
    this.#asked = this.#ended = false;
    Object.assign(this.now, { beat: 'away', seconds: this.#seconds, engine: 0, height: 0 });
  }
  /** The player has decided, and the film goes on. */
  choose(choices: readonly MoonChoice[]): void {
    if (!this.#plan) return;
    this.#set(this.#plan, moonFilm(this.#plan, choices));
    this.#asked = false;
  }
  /** Two people outside, after a landing of the crew. Works only with the lander of the crew. */
  walk(plan: MoonPlan, choices: readonly MoonChoice[]): void {
    if (this.#people.length === 0) throw new Error('Nobody is on board.');
    this.#set(plan, walkFilm(plan, choices));
    this.#seconds = 0;
    this.#asked = this.#ended = false;
  }

  #set(plan: MoonPlan, film: MoonFilm): void {
    this.#plan = plan;
    this.#film = film;
    this.#tracked = '';
    this.#ahead();
  }

  /** Which ground a view needs. */
  #under(film: MoonFilm | null, early: boolean): Wanted | null {
    const { site, spot = 0, far, parts } = film?.flight ?? {};
    if (!site) return null;
    return { site: far && !early ? 'plain' : site, spot: parts?.length === 0 ? 0 : spot };
  }
  #name({ site, spot }: Wanted): string {
    return `${site} ${String(spot)} ${String(this.#plan?.gaps[0])}`;
  }
  /** Begins with the next ground while the film goes on, so that it is ready when it is needed. */
  #ahead(): void {
    const film = this.#film;
    const [above, below] = [this.#under(film, true), this.#under(film, false)];
    if (!film || !above || !below || this.#atSecond) return;
    const { key } = beatAt(film, this.#seconds).beat;
    const up = SPACE.has(key) || EARLY.has(key);
    if (up && this.#place !== this.#name(above)) this.#prepare(above);
    else if (this.#place !== this.#name(below)) this.#prepare(below);
    // While the player thinks about this place, the next one is made.
    else if (film.ask === 'spot') this.#prepare({ ...below, spot: below.spot + 1 });
  }
  #prepare(wanted: Wanted): void {
    const plan = this.#plan;
    const name = this.#name(wanted);
    if (!plan || name === this.#making) return;
    this.#making = name;
    this.#second = '';
    const { site, spot } = wanted;
    const { flats, gaps } = this.#levels(plan, site);
    this.#ground.prepare(new MoonLand(site, flats), { x: gaps[spot] ?? 0, z: 0 }, 0);
  }
  #levels(plan: MoonPlan, site: MoonSite) {
    const gaps = [0, plan.gaps[0] ?? 80, (plan.gaps[0] ?? 80) + (plan.gaps[1] ?? 80)];
    const flats = plan.spots[site].map(({ slope }, i) => ({
      x: gaps[i] ?? 0,
      z: 0,
      slope,
      towards: SLOPES_TO,
      long: plan.surprise === 'dust' ? 15 : 3,
      wide: plan.craft === 'crew' ? 2 : 1,
    }));
    return { flats, gaps };
  }

  /** The ground for this view has to stand, whatever it takes. */
  #settle(film: MoonFilm, early: boolean): void {
    const wanted = this.#under(film, early);
    // Around the place that they walk to nothing changes any more.
    if (!wanted || this.#atSecond) return;
    const name = this.#name(wanted);
    if (this.#place !== name) {
      this.#prepare(wanted);
      this.#ground.show();
      // The other copy holds the ground from before.
      [this.#place, this.#making] = [name, this.#place];
      this.#shades = [0, 1, 2];
      // This copy may still have the stone of an earlier landing.
      this.#foot = -1;
      this.#ahead();
    }
    const { plan, end } = film.flight;
    const stone = plan.spots[wanted.site][wanted.spot]?.stone ?? 0;
    const foot = early || !end || end.story === 'lies' ? 0 : stone;
    if (foot === this.#foot) return;
    this.#foot = foot;
    this.#ground.foot(foot);
    if (!this.#shades.includes(0)) this.#shades.push(0);
  }
  /**
   * The shadows of a new ground, one of the three pictures of them after each cut. All of them at
   * once would be too much for one frame.
   */
  #shade(gl: WebGLRenderer): void {
    const shade = this.#shades.shift();
    if (shade !== undefined) this.#ground.shade(gl, this.#scene, [shade]);
  }

  get film(): MoonFilm | null {
    return this.#film;
  }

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
    this.#clock = seconds;
    this.frozen = true;
  }

  setHour(): void {
    // The Moon has its own day, and it lasts for two weeks.
  }
  turn(): void {
    // The film chooses its own views.
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    const film = this.#film;
    if (!film) return;
    this.#clock += this.frozen ? 0 : seconds;
    if (!this.frozen) this.#seconds = Math.min(film.lasts, film.asks, this.#seconds + seconds);
    this.#paint(gl, screen, width / Math.max(1, height) || 16 / 9);
    // What is left of a picture's time goes into the ground of the next place.
    this.#ground.step(seconds > 2 * FRAME ? 2 : 3.5);
    if (this.frozen) return;
    if (this.#seconds >= film.asks && !this.#asked) {
      this.#asked = true;
      this.#ahead();
      this.#onAsk();
    } else if (this.#seconds >= film.lasts && !this.#ended && film.asks === Infinity) {
      this.#ended = true;
      this.#onEnd();
    }
  }

  #paint(gl: WebGLRenderer, screen: Screen, aspect: number): void {
    const [film, plan] = [this.#film, this.#plan];
    if (!film || !plan) return;
    const { beat, share, t } = beatAt(film, this.#seconds);
    const { key } = beat;
    const { flight } = film;
    const guest = this.#guest;
    const own = guest?.views.get(key);
    const shared = own ? this.#shared : null;
    const space = own ? own === 'space' : SPACE.has(key);
    const camera = this.#camera;
    const stage = this.#stage;
    const now = this.now;
    camera.aspect = aspect;
    if (camera.view) camera.clearViewOffset();
    now.beat = key;
    now.seconds = this.#seconds;
    if (!space) this.#settle(film, EARLY.has(key));
    this.#ground.group.visible = !space;
    this.#sunFor(space ? null : flight.site, key, share);
    stage.film = this.#clock;
    stage.over = this.#seconds - film.lands;
    stage.earth.copy(this.#space.sight.toEarth).normalize();

    this.#prints.mesh.visible = this.#pieces.visible = this.#tug.visible = false;
    this.#body.visible = true;
    this.#dust.group.visible = false;
    for (const { object } of this.#people) object.visible = WALK.has(key);
    if (this.#flag) this.#flag.object.visible = key === 'flag' || key === 'stand';
    if (shared && guest) {
      shared.time = this.#clock;
      shared.exposure = EXPOSURE[key] ?? 0.4;
      this.#fire(0);
      this.#sight(key, share, flight);
      guest.pose(shared, key, share, this.#seconds);
    } else if (this.#shared) guest?.rest(this.#shared);
    if (shared) this.#guided = true;
    else if (space) this.#poseSpace(key, share, flight);
    else if (WALK.has(key)) this.#poseWalk(key, share);
    else this.#pose(film, key, share, t, beat.from, beat.to, beat.spot);
    if (!shared) {
      this.#guided = false;
      aim(stage, key, share);
      this.#sight(key, share, flight);
    }
    if (!space) {
      this.#shade(gl);
      this.#ground.look(camera);
    }

    // Near the ground the eye is close, and high above it nothing is.
    const high = space
      ? 20
      : camera.position.y - this.#ground.heightAt(camera.position.x, camera.position.z);
    camera.near = space ? 0.2 : Math.min(4, Math.max(0.12, high * 0.05));
    camera.far = space ? 4000 : 420000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#throwShadow(space);
    screen.begin(gl, space);
    gl.toneMappingExposure = shared?.exposure ?? EXPOSURE[key] ?? 0.4;
    this.#space.draw(gl, camera);
    const sunny = shared?.power ?? 1;
    this.#sun.color.copy(SUN).multiplyScalar(sunny);
    this.#scene.environmentIntensity = (space ? 0.32 : 0.8) * Math.min(1, 0.03 + sunny);
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, camera);
    screen.end(gl);
    const photo = this.#photo;
    this.#photo = null;
    photo?.(gl.domElement);
  }

  /** A guest has placed everything in this picture. */
  #guided = false;

  #sunFor(site: MoonSite | null, key: MoonBeat, share: number): void {
    const sun = regolith.sun.value;
    let [up, from] = SUNS[key] ?? [14, 0.5];
    if (site) {
      const { sun: height, from: side } = PLACES[site];
      [up, from] = [height, side];
    }
    if (key === 'orbit' || key === 'low') up -= 2 * share;
    const [a, b] = [(up * Math.PI) / 180, from];
    sun.set(-Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b));
  }

  /** The finest shadow, around the craft, or around the people. */
  #throwShadow(space: boolean): void {
    const { shadow, target } = this.#sun;
    const sun = regolith.sun.value;
    const at = this.#body.position;
    const walks = WALK.has(this.now.beat);
    const wide = walks
      ? 9.5
      : this.now.beat === 'rover' || this.now.beat === 'photo'
        ? 6.5
        : this.#lander.size * 1.35;
    target.position.copy(at);
    if (walks) target.position.set(4, 1, 0);
    else target.position.y += 1;
    if (this.now.beat === 'rover' || this.now.beat === 'photo') target.position.x += 2.4;
    const shade = this.#guided ? this.#shared?.shade : undefined;
    if (shade) target.position.set(shade.x, shade.y, shade.z);
    const near = 40;
    this.#sun.position.copy(sun).multiplyScalar(near).add(target.position);
    target.updateMatrixWorld();
    // The shadow lies far ahead while the craft is high, so the light has to reach that far.
    const reach = space || at.y > 160 ? 10 : (at.y + 4) / Math.max(0.12, sun.y) + 24;
    const { camera } = shadow;
    const reaches = shade?.wide ?? wide;
    camera.left = camera.bottom = -reaches;
    camera.right = camera.top = reaches;
    camera.near = 4;
    camera.far = near + reach;
    camera.updateProjectionMatrix();
    shadow.normalBias = 0.012;
    shadow.bias = -0.02 / (camera.far - camera.near);
  }

  /** Where the Earth and the Moon are in the sky, from the real way and the real heights. */
  #sight(key: MoonBeat, share: number, flight: MoonFlight): void {
    const { sight, moonTurn, earthTurn } = this.#space;
    const { toEarth, toMoon } = sight;
    const at = this.#body.position;
    sight.stars = key === 'away' || key === 'near' || key === 'round' ? 0.55 : 0.16;
    sight.glare = 0.5;
    sight.high = -1;
    earthTurn.setFromMatrix4(TURN.makeRotationFromEuler(EARTH_POSE));
    if (key === 'away' || key === 'near') {
      // Four days in some seconds: slow at the start and at the end, as the real distances are.
      const s =
        key === 'away' ? 0.004 + 0.3 * share ** 2.2 : 0.62 + 0.3785 * (1 - (1 - share) ** 2.6);
      const way = wayAt(Math.min(0.9995, s));
      this.now.days = s * 3.65;
      if (key === 'away') {
        toEarth.set(-0.955, -0.13, -0.27).normalize().multiplyScalar(way.fromEarth);
        toMoon.set(1, 0.1, 0.2).multiplyScalar(way.fromMoon);
      } else {
        toMoon.set(0.93, -0.06, -0.36).normalize().multiplyScalar(way.fromMoon);
        toEarth.set(-1, 0.1, 0.3).multiplyScalar(way.fromEarth);
        moonTurn.setFromMatrix4(TURN.makeRotationFromEuler(MOON_NEAR));
        sight.high = way.fromMoon - 1737.4;
      }
      return;
    }
    if (SPACE.has(key)) {
      const high = key === 'low' ? STARTS / 1000 : key === 'round' ? 60 : 100;
      sight.high = high;
      toMoon.set(0, -(1737.4 + high), 0);
      // The ground passes below as fast as it really does, and in the long views a little faster.
      const lapse = key === 'low' ? 1 : 5;
      const angle = ((key === 'low' ? 1.69 : 1.63) * lapse * share * 7) / 1737.4;
      TURN.makeRotationFromEuler(
        MOON_BELOW[key === 'behind' ? 0 : key === 'low' ? 2 : 1] ?? MOON_NEAR,
      );
      moonTurn.setFromMatrix4(TURN.multiply(SPIN.makeRotationZ(-angle)));
      // Behind the Moon there is no Earth, until it rises ahead over the edge.
      const dip = Math.acos(1737.4 / (1737.4 + high));
      const rises = key === 'behind' ? -dip - 0.03 + 0.17 * Math.max(0, share - 0.42) : -dip + 0.3;
      const side = key === 'behind' ? -0.72 : 1.9;
      toEarth
        .set(Math.cos(rises) * Math.cos(side), Math.sin(rises), Math.cos(rises) * Math.sin(side))
        .multiplyScalar(386000);
      return;
    }
    const { earth } = PLACES[flight.far ? 'plain' : (flight.site ?? 'plain')];
    const [up, side] = [(earth[0] * Math.PI) / 180, earth[1]];
    toEarth
      .set(Math.cos(up) * Math.cos(side), Math.sin(up), Math.cos(up) * Math.sin(side))
      .multiplyScalar(384400);
    // Behind the mesh the ball goes on, a little lower, so no gap shows at the horizon.
    toMoon.set(0, -1737.4 - Math.max(0.002, at.y / 1000), 0);
  }

  #poseSpace(key: MoonBeat, share: number, flight: MoonFlight): void {
    const { position, rotation } = this.#body;
    position.set(0, 0, 0);
    this.#driveRover(key, 0, 0);
    this.#robot?.ramp(0);
    this.#lander.legs(key === 'away' ? smooth(0.55, 0.8, share) : 1);
    this.#lander.dish(key === 'away' ? 0 : 1);
    const burns = key === 'behind' ? smooth(0.1, 0.16, share) * (1 - smooth(0.8, 0.83, share)) : 0;
    const drifts = 0.05 * Math.sin(this.#clock * 0.3);
    rotation.set(
      drifts,
      0.4 + (key === 'near' ? 0.25 * share : 0),
      key === 'away' ? -1.35 : key === 'near' ? -1.2 : 1.5,
    );
    if (key === 'round') rotation.z = -1.4;
    // The stage that pushed it out of its orbit stays behind.
    if (key === 'away') {
      this.#tug.visible = true;
      const apart = Math.max(0, share - 0.22) * 8;
      this.#tug.position.set(-1.1 * apart - 0.32 * apart * apart * 0.4, 0.1 * apart, 0);
      this.#tug.rotation.set(rotation.x + 0.02 * apart, rotation.y, rotation.z + 0.035 * apart);
    }
    this.#fire(burns);
    Object.assign(this.now, {
      height: key === 'low' ? STARTS : key === 'behind' || key === 'orbit' ? 100000 : 0,
      falls: 0,
      along: key === 'low' ? 1692 : 1633,
      fuel: flight.end && key === 'round' ? this.#fuel(flight, Infinity) : 1,
      engine: burns,
    });
  }

  #fuel(flight: MoonFlight, t: number): number {
    const { propellant } = momentAt(flight.path, Math.min(t, flight.path.at(-1)?.t ?? 0));
    return propellant / MOON_CRAFTS[flight.plan.craft].lander.propellant;
  }
  #fire(power: number): void {
    this.#flame.set({ power: power > 0 ? 0.35 + 0.65 * power : 0, thin: 1, time: this.#clock });
  }

  /** The craft as it was calculated, over the ground of its place. */
  #pose(
    film: MoonFilm,
    key: MoonBeat,
    share: number,
    t: number,
    from: number,
    to: number,
    spot: number,
  ): void {
    const { flight } = film;
    const { end, path, parts } = flight;
    const m = momentAt(path, t);
    const { position, rotation } = this.#body;
    const last = path.at(-1)?.t ?? 0;
    const down = t >= last && !HIGH.has(key);
    const hovers = parts.filter((part) => part.key === 'hover');
    const over = hovers[spot]?.to ?? last;
    const middle = momentAt(path, HIGH.has(key) ? (from + to) / 2 : over).x;
    const x = m.x - middle;
    const rises = this.#ground.heightAt(x, 0) * smooth(60, 4, m.h);
    position.set(x, m.h + rises, 0);
    this.#lander.legs(1);
    this.#lander.dish(smooth(0.1, 0.7, (t - last - 4) / 8));
    rotation.set(0, 0, m.lean);
    const lost = end?.outcome === 'lost' && down;
    this.#body.visible = !lost;
    if (down && end && !lost)
      this.#stand(t - last, x, end.story === 'lies', (end.tilt * Math.PI) / 180, m.vx);
    this.#robot?.ramp(end?.outcome === 'success' ? smooth(0.25, 0.8, (t - last - 6.5) / 6) : 0);
    this.#fire(down ? 0 : m.power);
    this.#driveRover(key, share, x);
    // How much the gas takes along depends on how near it is to the ground.
    const near = Math.max(0, 1 - m.h / 24) ** 1.6;
    const stopped = this.#clock - (t - film.stops);
    this.#dust.group.position.set(x, this.#ground.heightAt(x, 0), 0);
    if (lost) this.#crash(t - last, x, m.vx);
    else
      this.#dust.set(
        key === 'sink' || key === 'hold'
          ? near * Math.min(1, m.power * 2.6 + (t > film.stops ? 1 : 0))
          : 0,
        this.#clock,
        film.stops === Infinity ? 1e9 : stopped,
      );
    regolith.swept.value = down || m.h < 12 ? smooth(12, 1, down ? 0 : m.h) : 0;
    Object.assign(this.now, {
      height: down ? 0 : m.h,
      falls: down ? 0 : -m.vh,
      along: down ? 0 : m.vx,
      fuel: this.#fuel(flight, t),
      engine: down ? 0 : m.power,
    });
  }

  /** On its feet: it leans as the ground does, or rolls over slowly, as everything falls here. */
  #stand(since: number, x: number, over: boolean, tilt: number, side: number): void {
    const { position, quaternion } = this.#body;
    const sway = Math.exp(-since * 1.9) * Math.sin(since * 6.5) * 0.035;
    const falls = over ? Math.min(1, (since / 2.6) ** 2.4) : 0;
    const leans = over ? 0.12 + 1.42 * falls : tilt * smooth(0, 0.6, since) + sway;
    // It rolls the way that it slid.
    AXIS.set(Math.sin(SLOPES_TO), 0, -Math.cos(SLOPES_TO));
    if (over) AXIS.set(0.06, 0, side < 0 ? 1 : -1).normalize();
    quaternion.setFromAxisAngle(AXIS, leans);
    const { reach } = MOON_CRAFTS[this.#plan?.craft ?? 'robot'].feet;
    let lift = -Infinity;
    for (let i = 0; i < 4; i++) {
      // The ladder of the crew runs down one leg, so theirs stand straight ahead and to the sides.
      const a = (this.#crew ? 0 : Math.PI / 4) + (i * Math.PI) / 2;
      FOOT.set(Math.cos(a) * reach, 0, Math.sin(a) * reach).applyQuaternion(quaternion);
      lift = Math.max(lift, this.#ground.heightAt(x + FOOT.x, FOOT.z) - FOOT.y);
    }
    // On its side it lies on two feet and on the edge of its deck.
    for (let i = 0; i < (over ? 8 : 0); i++) {
      const a = (i * Math.PI) / 4;
      const { size } = this.#stage;
      FOOT.set(Math.cos(a) * 0.9 * size, 1.28 * size, Math.sin(a) * 0.9 * size);
      FOOT.applyQuaternion(quaternion);
      lift = Math.max(lift, this.#ground.heightAt(x + FOOT.x, FOOT.z) - FOOT.y);
    }
    position.set(x, lift, 0);
  }

  /** Straight lines of dust, and pieces that fly far, because nothing holds them up. */
  #crash(since: number, x: number, along: number): void {
    this.#dust.set(1, this.#clock, this.#clock - since, true);
    this.#pieces.visible = true;
    const base = this.#ground.heightAt(x, 0);
    for (let i = 0; i < PIECES; i++) {
      const [a, b, c] = [(i * 0.618) % 1, (i * 0.7549) % 1, (i * 0.5698) % 1];
      const turn = a * 6.283;
      const out = 1.5 + 9 * b * b;
      const up = 1.6 + 8 * c * c;
      const lands = (up + Math.sqrt(up * up + 2)) / 1.62;
      const s = Math.min(since, lands);
      const px = x + (Math.cos(turn) * out + along * 0.4) * s;
      const pz = Math.sin(turn) * out * s;
      AT.set(
        px,
        Math.max(this.#ground.heightAt(px, pz) + 0.05, base + 0.4 + up * s - 0.81 * s * s),
        pz,
      );
      AXIS.set(a - 0.5, b - 0.5, c - 0.5).normalize();
      SPUN.setFromAxisAngle(AXIS, a * 9 + s * (2 + 7 * b));
      const size = (0.12 + 0.75 * c * a) * this.#stage.size;
      SIZE.set(size, size, size);
      this.#pieces.setMatrixAt(i, PLACE.compose(AT, SPUN, SIZE));
    }
    this.#pieces.instanceMatrix.needsUpdate = true;
  }

  /** Down the ramp and a few metres out, leaving its tracks. */
  #driveRover(key: MoonBeat, share: number, x: number): void {
    const rover = this.#robot?.rover;
    if (!rover || !this.#robot) return;
    const drives =
      (key === 'rover' || key === 'photo') && this.#film?.flight.end?.outcome === 'success';
    const { object, wheels, mast } = rover;
    if (!drives) {
      if (object.parent !== this.#robot.object) this.#robot.object.add(object);
      object.position.set(0.12, RAMP_FROM.y, 0);
      object.rotation.set(0, 0, 0);
      mast.rotation.y = 0;
      return;
    }
    if (object.parent !== this.#scene) this.#scene.add(object);
    this.#robot.ramp(1);
    const far = key === 'photo' ? 1 : smooth(0.04, 0.9, share);
    const way = 0.12 + far * 6.2;
    // On the deck, on the ramp, and on the ground, each with its own slope.
    const top = RAMP_FROM.x + 0.1;
    const foot = top + 2 * Math.sin(RAMP);
    const turn = Math.max(0, way - foot - 0.5) * 0.17;
    const highAt = (d: number) => {
      const ground = this.#ground.heightAt(x + d, 0);
      const deck = this.#body.position.y + RAMP_FROM.y;
      if (d < top) return deck;
      return Math.max(ground, deck + ((ground - deck) * (d - top)) / (foot - top));
    };
    const [back, front] = [highAt(way - 0.25), highAt(way + 0.25)];
    const z = -0.085 * Math.max(0, way - foot - 0.5) ** 2;
    object.position.set(x + way, (back + front) / 2 + 0.01, z);
    object.rotation.set(0, turn, Math.atan2(front - back, 0.5));
    for (const wheel of wheels) wheel.rotation.z = -way / 0.104;
    mast.rotation.y =
      key === 'photo' ? 1.9 * smooth(0, 0.4, share) : 0.5 * Math.sin(this.#clock * 0.8);
    if (this.#tracked !== 'rover') {
      this.#tracked = 'rover';
      this.#prints.clear();
      for (let d = foot; d < 6.2; d += 0.19) {
        const past = Math.max(0, d - foot - 0.5);
        const [cz, angle] = [-(past ** 2) * 0.085, past * 0.17];
        for (const side of [-0.29, 0.29]) {
          const [px, pz] = [x + d + Math.sin(angle) * side, cz + Math.cos(angle) * side];
          this.#prints.add(
            'track',
            px,
            this.#ground.heightAt(px, pz),
            pz,
            angle,
            this.#ground.normalAt(px, pz),
          );
        }
      }
    }
    this.#prints.mesh.visible = true;
    this.#prints.show(((way - foot) / 0.19) * 2);
  }

  /** Two people outside. Each beat is one short scene. */
  #poseWalk(key: MoonBeat, share: number): void {
    const { position } = this.#body;
    const [first, second] = this.#people;
    const flag = this.#flag;
    if (!first || !second || !flag) return;
    position.set(0, 0, 0);
    this.#stand(99, 0, false, ((this.#film?.flight.end?.tilt ?? 0) * Math.PI) / 180, 0);
    this.#fire(0);
    this.#lander.dish(1);
    if (this.#crew) this.#crew.hatch.rotation.y = -1.9;
    regolith.swept.value = 1;
    const time = this.#clock;
    const seconds = share * (key === 'stand' ? 8 : 9);
    const put = (one: Astronaut, x: number, z: number, turn: number, up = 0) => {
      one.object.position.set(x, this.#ground.heightAt(x, z) + up, z);
      one.object.rotation.y = turn;
    };
    if (this.#tracked !== key) this.#lay(key);
    this.#prints.mesh.visible = true;
    if (key === 'ladder') {
      // The last rung is almost a metre up. The fall takes a full second.
      const x = LADDER.x + 0.36;
      const falls = Math.max(0, seconds - 2.2);
      const up = Math.max(0, 0.62 - 0.81 * falls * falls);
      const away = smooth(5, 6.6, seconds);
      if (up > 0 || away === 0) {
        first.stand(time, 0);
        first.hold(1 - smooth(4.2, 5, seconds), 1.42 - up * 0.5);
      } else first.walk((seconds - 5) * 0.62, 0.55 * away * (1 - smooth(8, 8.6, seconds)));
      put(first, x + 1.15 * smooth(5, 8.6, seconds), 0.15 * away, Math.PI, up);
      put(second, 40, 40, 0);
      this.#prints.show(up > 0 ? 0 : 2 + Math.max(0, seconds - 5) * 1.6);
      return;
    }
    if (key === 'two') {
      const speed = 1.05;
      const [a, b] = [3.4 + seconds * speed, 1.9 + seconds * speed * 0.92];
      first.walk((seconds * speed) / STRIDE, 1);
      second.walk((seconds * speed * 0.92) / STRIDE + 0.3, 0.92);
      put(first, a, 3.3 - 0.1 * a, 0.1);
      put(second, b, 5.0 - 0.13 * b, 0.13);
      return;
    }
    const pushes = smooth(0.12, 0.4, share);
    flag.object.position.y =
      this.#ground.heightAt(POLE.x, POLE.z) + (key === 'flag' ? 0.42 * (1 - pushes) : 0);
    flag.object.rotation.set(0, 0.42, key === 'flag' ? 0.05 * (1 - pushes) : 0);
    // Nothing brakes the cloth but itself, so it swings for a long time.
    flag.swing(
      key === 'flag'
        ? 0.13 * Math.exp(-Math.max(0, share - 0.42) * 4) * smooth(0, 0.2, share)
        : 0.004,
      time,
    );
    if (key === 'flag') {
      first.stand(time, 0);
      first.hold(1 - smooth(0.52, 0.66, share), 1.36 - 0.22 * pushes);
      const back = smooth(0.62, 0.9, share);
      if (back > 0 && back < 1) first.walk(-back * 0.9, 0.5);
      put(first, POLE.x - 0.44 - 0.75 * back, POLE.z + 0.03, 0);
      second.stand(time + 4, -0.2);
      put(second, POLE.x + 0.2, POLE.z + 2.35, 1.75);
      return;
    }
    first.stand(time, 0.25);
    first.salute(smooth(0.2, 0.42, share) * (1 - smooth(0.82, 0.95, share)));
    second.stand(time + 3, -0.1);
    put(first, POLE.x - 0.75, POLE.z + 0.35, 1.45);
    put(second, POLE.x - 1.75, POLE.z + 0.55, 1.3);
  }

  /** The prints that lie there when a view begins, and those that its walk will leave. */
  #lay(key: MoonBeat): void {
    this.#tracked = key;
    this.#prints.clear();
    const add = (kind: 'left' | 'right', x: number, z: number, turn: number) =>
      this.#prints.add(kind, x, this.#ground.heightAt(x, z), z, turn, this.#ground.normalAt(x, z));
    const x = LADDER.x + 0.41;
    for (const side of [-1, 1]) add(side < 0 ? 'left' : 'right', x - 0.04, side * 0.14, Math.PI);
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      add(side > 0 ? 'left' : 'right', x + 0.2 + i * 0.19, 0.1 + side * 0.12, Math.PI + 0.1 * side);
    }
    if (key === 'ladder') return;
    const line = (from: number, to: number, zAt: (x: number) => number, turn: number) => {
      let i = 0;
      for (let d = from; d < to; d += STRIDE / 2, i++) {
        const side = i % 2 ? 1 : -1;
        add(side > 0 ? 'left' : 'right', d, zAt(d) + side * 0.12, turn);
      }
    };
    const until = key === 'two' ? 3.4 + 9 : 5.6;
    line(3.4, until, (d) => 3.3 - 0.1 * d, 0.1);
    line(1.9, until, (d) => 5.0 - 0.13 * d, 0.13);
    if (key === 'two') return;
    // Around the flag the ground is trodden by now.
    for (let i = 0; i < 46; i++) {
      const [a, b] = [(i * 0.618) % 1, (i * 0.7549) % 1];
      const [r, turn] = [0.35 + 2.3 * Math.sqrt(b), a * 6.283];
      add(
        i % 2 ? 'left' : 'right',
        POLE.x - 0.7 + Math.cos(turn) * r,
        POLE.z + 0.9 + Math.sin(turn) * r,
        i * 1.9,
      );
    }
  }

  dispose(): void {
    this.#guest?.dispose();
    this.#space.dispose();
    this.#ground.dispose();
    this.#dust.dispose();
    this.#prints.dispose();
    this.#yard.dispose();
    this.#pieces.geometry.dispose();
    this.#scene.environment?.dispose();
    this.#sun.shadow.dispose();
    this.#flame.mesh.geometry.dispose();
    this.#flame.mesh.material.dispose();
    this.#scene.traverse((one) => {
      if (one instanceof Mesh) (one as Mesh).geometry.dispose();
    });
  }
}

/** m that both feet together move ahead in one walk around. */
const STRIDE = 1.5;
/** Where down is at the first landing place, rad from +x towards +z. */
const SLOPES_TO = 2.3;

/** How bright each view is taken. The ground is bright, and deep space is not. */
const EXPOSURE: Partial<Record<MoonBeat, number>> = {
  rover: 0.47,
  round: 0.36,
  away: 0.6,
  near: 0.5,
  behind: 0.75,
  orbit: 0.55,
  low: 0.5,
};
/** Height of the Sun and where it comes from, for views without a landing place. */
const SUNS: Partial<Record<MoonBeat, readonly [number, number]>> = {
  away: [24, 1.25],
  near: [10, 1.72],
  behind: [9, 0.9],
  orbit: [12, 0.75],
  low: [9, 0.8],
  round: [9, 0.9],
};

/** How each ball is turned: what of it can be seen. */
const EARTH_POSE = new Euler(0.35, 0.9, 0.2);
const MOON_NEAR = new Euler(0.15, 2.9, 0.1);
/** Rough old ground behind the Moon, for the orbit, and for the lowest point. */
const MOON_BELOW = [
  new Euler(2.2, 0.3, 0.4),
  new Euler(-0.9, 1.1, 0.3),
  new Euler(0.5, 2.3, 1.2),
] as const;

const AXIS = new Vector3();
const FOOT = new Vector3();
const AT = new Vector3();
const SIZE = new Vector3();
const SPUN = new Quaternion();
const PLACE = new Matrix4();
const TURN = new Matrix4();
const SPIN = new Matrix4();
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/** What metal mirrors out here: a black sky, and bright ground up to the horizon. */
function moonMirror(gl: WebGLRenderer): Texture {
  const scene = new Scene();
  const ball = new Mesh(
    new SphereGeometry(1, 32, 24),
    new ShaderMaterial({
      side: BackSide,
      vertexShader:
        'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 d;
        void main() {
          vec3 n = normalize(d);
          float ground = smoothstep(0.015, -0.03, n.y);
          vec3 color = vec3(1.0, 0.975, 0.93) * ground * mix(1.0, 0.62, smoothstep(0.0, -0.8, n.y));
          // The white craft itself lies in every mirror too.
          color += vec3(0.035, 0.037, 0.042) + vec3(0.10) * smoothstep(0.5, 1.0, abs(n.z)) * (1.0 - ground);
          gl_FragColor = vec4(color, 1.0);
        }`,
    }),
  );
  scene.add(ball);
  const maker = new PMREMGenerator(gl);
  const { texture } = maker.fromScene(scene, 0, 0.1, 100, { size: 256 });
  maker.dispose();
  ball.geometry.dispose();
  ball.material.dispose();
  return texture;
}

/** Every shape shows one triangle only, until the returned function gives it the others back. */
function briefly(scene: Scene): () => void {
  const all = new Map<BufferGeometry, number>();
  scene.traverse((one) => {
    if (!(one instanceof Mesh)) return;
    const shape = one.geometry as BufferGeometry;
    if (!all.has(shape)) all.set(shape, shape.drawRange.count);
    shape.drawRange.count = 3;
  });
  return () => all.forEach((count, shape) => (shape.drawRange.count = count));
}
