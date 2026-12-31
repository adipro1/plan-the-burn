import {
  BackSide,
  BoxGeometry,
  type BufferGeometry,
  Color,
  DirectionalLight,
  Euler,
  Group,
  HemisphereLight,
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
  MARS_CRAFT,
  type MarsChoice,
  type MarsPlan,
  type MarsSite,
} from '../../game/company/rocket/mars.ts';
import { ARRIVES, EDGE, MARS_GRAVITY, marsAir, marsAt } from '../../sim/mars/entry.ts';
import type { Room } from '../land/LandStage.ts';
import type { Screen } from '../land/Screen.ts';
import { loadPicture } from '../land/load.ts';
import { Canopy } from '../land/own/home/Canopy.ts';
import { Plasma } from '../land/own/home/Plasma.ts';
import { Ground } from '../moon/Ground.ts';
import { bakeTile } from '../moon/bake.ts';
import { Yard } from '../moon/craft.ts';
import { RocketKit } from '../rocket/buildRocket.ts';
import type { Livery } from '../rocket/looks.ts';
import { Dust } from './Dust.ts';
import { Sky } from './Sky.ts';
import { air, ground as marks } from './air.ts';
import { type Stage, aim } from './cameras.ts';
import { LID, type MarsShip, RIM, WIDE, buildMarsShip } from './craft.ts';
import { MARS_PLACES, MarsLand } from './heights.ts';
import { type MarsBeat, type MarsFilm, marsBeatAt, marsFilm } from './schedule.ts';
import { marsSurface } from './surface.ts';

/** What the page reads while the film runs, never through React. */
export interface MarsNow {
  beat: MarsBeat;
  seconds: number;
  /** m over the ground, and m/s along its way. */
  height: number;
  speed: number;
  /** g that it feels, and share of the propellant that is left. */
  push: number;
  fuel: number;
  /** For the sound: how strongly the engines burn, the heat, W/m², and how thick the air is. */
  engine: number;
  heat: number;
  thick: number;
}

const FRAME = 1 / 60;
const POWER = 9;
/** Views in which Mars is a ball below, and no ground is near. */
const SPACE: ReadonlySet<MarsBeat> = new Set(['near', 'edge', 'fire', 'slower']);
/** Views high over the ground, each with a place of its own below. */
const HIGH: ReadonlySet<MarsBeat> = new Set(['opens', 'twist', 'held', 'drops', 'hang']);
const STANDS: ReadonlySet<MarsBeat> = new Set(['still', 'photo']);
const PIECES = 40;
/** The middle of the craft over its origin, m. It turns around this. */
const MIDDLE = 1.2;
/** The heat at which it glows brightest, W/m². */
const HOTTEST = 520000;
/** Radius of the parachute, m. */
const CLOTH = 9;
/** Where down is at every landing place, rad from +x towards +z. */
const SLOPES_TO = 2.3;
/** The rope is so long, and so quickly swings what hangs on it, rad/s. */
const SWINGS = Math.sqrt(MARS_GRAVITY / MARS_CRAFT.rope);

/** One of the places on one of the sites. */
interface Wanted {
  readonly site: MarsSite;
  readonly spot: number;
}
interface Baked {
  readonly tile: Texture;
  readonly map: Texture;
}
let baked: Promise<Baked> | null = null;
const bake = (): Promise<Baked> =>
  (baked ??= Promise.all([
    bakeTile(),
    loadPicture('../mars/mars-2048', { color: true, flip: true, repeat: true }),
  ]).then(([tile, map]) => ({ tile, map }))).catch((error: unknown) => {
    baked = null;
    throw error;
  });

/** A landing on Mars as one film that waits for the player. */
export class MarsScene implements Room {
  readonly strict = true;
  on = false;
  readonly now: MarsNow = {
    beat: 'near',
    seconds: 0,
    height: EDGE,
    speed: ARRIVES,
    push: 0,
    fuel: 1,
    engine: 0,
    heat: 0,
    thick: 0,
  };
  #onAsk: () => void = () => undefined;
  #onEnd: () => void = () => undefined;
  /** Called once when the film needs an answer, and once when it is over. */
  listen({ onAsk, onEnd }: { onAsk?: () => void; onEnd?: () => void } = {}): void {
    this.#onAsk = onAsk ?? (() => undefined);
    this.#onEnd = onEnd ?? (() => undefined);
  }
  /** The film stands still while somebody looks at one moment of it. */
  frozen = false;
  #covered = false;
  #raised = 0;
  /** A card covers the lower part of the picture, so everything moves up. */
  cover(on: boolean): void {
    this.#covered = on;
  }
  /** Stops the film, or lets it go on. */
  hold(on: boolean): void {
    this.frozen = on;
  }

  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(40, 16 / 9, 0.1, 400000);
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #light = new HemisphereLight(0xffffff, 0xffffff, 1);
  readonly #sky: Sky;
  readonly #ground = new Ground(marsSurface, marks);
  readonly #dust: Dust;
  readonly #yard: Yard;
  readonly #ship: MarsShip;
  /** Turns the whole craft around its middle. Everything but the rover is in it. */
  readonly #body = new Group();
  readonly #inside = new Group();
  readonly #canopy: Canopy;
  readonly #plasma: Plasma;
  readonly #pieces: InstancedMesh;
  readonly #stage: Stage;
  #plan: MarsPlan | null = null;
  #film: MarsFilm | null = null;
  /** The ground that is on the screen, and the one that is ready or being made behind it. */
  #place = '';
  #making = '';
  /** What lies under a wheel is known only at the end. */
  #foot = 0;
  /** Which of the three pictures with shadows still show the ground from before. */
  #shades: number[] = [];
  #seconds = 0;
  #clock = 0;
  #asked = false;
  #ended = false;

  private constructor(yard: Yard, pictures: Baked, noise: Texture) {
    marks.tile.value = pictures.tile;
    air.noise.value = noise;
    air.power.value = POWER;
    this.#yard = yard;
    this.#sky = new Sky(pictures.map);
    this.#dust = new Dust();
    this.#ship = buildMarsShip(yard, noise);
    const { shield, shell, crane, rover } = this.#ship;
    this.#inside.position.y = -MIDDLE;
    this.#inside.add(shield, shell, crane);
    this.#body.add(this.#inside);
    this.#canopy = new Canopy(CLOTH, yard.livery.accent);
    this.#plasma = new Plasma(noise, WIDE);
    this.#pieces = new InstancedMesh(
      new BoxGeometry(1, 0.08, 0.7),
      new MeshStandardMaterial({ color: 0xb9aea0, roughness: 0.55, metalness: 0.4 }),
      PIECES,
    );
    this.#pieces.castShadow = this.#pieces.receiveShadow = true;
    this.#pieces.frustumCulled = false;
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.6;
    this.#stage = {
      camera: this.#camera,
      craft: new Vector3(),
      rover: rover.object.position,
      heightAt: (x, z) => this.#ground.heightAt(x, z),
      film: 0,
      over: 0,
      rattle: 0,
    };
    this.#scene.add(
      this.#sun,
      this.#sun.target,
      this.#light,
      this.#ground.group,
      this.#dust.mesh,
      this.#body,
      rover.object,
      this.#canopy.group,
      this.#plasma.mesh,
      this.#pieces,
    );
  }

  /** Makes everything. It can go on while another film is watched. */
  static async make(gl: WebGLRenderer, noise: Texture, livery: Livery): Promise<MarsScene> {
    const [kit, pictures] = await Promise.all([
      RocketKit.load(),
      bake(),
      document.fonts.load("800 92px 'Archivo'"),
    ]);
    const scene = new MarsScene(new Yard(kit.surface, livery), pictures, noise);
    scene.#scene.environment = marsMirror(gl);
    return scene;
  }

  /** Shows everything at once that can ever be seen, out of sight, so nothing stutters later. */
  rehearse(gl: WebGLRenderer, screen: Screen): void {
    this.#ground.prepare(new MarsLand('plain', []), { x: 0, z: 0 }, 0);
    this.#ground.show();
    this.#place = this.#making = '';
    this.#foot = 0;
    this.#body.position.set(0, 2, 0);
    this.#ship.fire(1, 0, -10);
    this.#plasma.set(1, 0, 0, 1);
    this.#canopy.set(1, 0, 1, 0);
    this.#dust.set(1, 5, 1e9);
    this.#pieces.visible = true;
    marks.sun.value.set(-30, 14, 10).normalize();
    this.#sun.position.copy(marks.sun.value).multiplyScalar(30);
    this.#camera.position.set(-9, 4, 9);
    this.#camera.lookAt(2, 1, 0);
    this.#camera.updateMatrixWorld();
    // One triangle of each is enough: the programs and the shapes are what takes time.
    const whole = briefly(this.#scene);
    this.#ground.shade(gl, this.#scene);
    for (const space of [true, false]) {
      screen.begin(gl, space);
      this.#sky.draw(gl, this.#camera, 100, space);
      gl.shadowMap.needsUpdate = true;
      gl.render(this.#scene, this.#camera);
    }
    gl.setRenderTarget(null);
    whole();
  }

  /** Begins the film. With calls that were made before, it goes on after the last one. */
  start(plan: MarsPlan, choices: readonly MarsChoice[] = []): void {
    this.#set(plan, marsFilm(plan, choices));
    this.#seconds = 0;
    if (choices.length > 0) {
      const before = marsFilm(plan, choices.slice(0, -1));
      this.#seconds = Math.min(before.lasts, this.#film?.lasts ?? 0);
    }
    this.#asked = this.#ended = false;
    Object.assign(this.now, { beat: 'near', seconds: this.#seconds, height: EDGE, speed: ARRIVES });
  }
  /** The player has decided, and the film goes on. */
  choose(choices: readonly MarsChoice[]): void {
    if (!this.#plan) return;
    this.#set(this.#plan, marsFilm(this.#plan, choices));
    this.#asked = false;
  }

  #set(plan: MarsPlan, film: MarsFilm): void {
    this.#plan = plan;
    this.#film = film;
    if (film.flight.parts.length > 0) this.#ahead();
  }
  /** Which ground a view needs. High up the wind has not carried it away yet. */
  #under({ flight }: MarsFilm, high: boolean): Wanted {
    const site: MarsSite = flight.far && !high ? 'plain' : flight.site;
    return { site, spot: high ? 0 : flight.spot };
  }
  /** Begins with the next ground while the film goes on, so that it is ready when it is needed. */
  #ahead(): void {
    const film = this.#film;
    if (!film) return;
    const [above, below] = [this.#under(film, true), this.#under(film, false)];
    const { key } = marsBeatAt(film, this.#seconds).beat;
    const up = SPACE.has(key) || HIGH.has(key);
    if (up && this.#place !== this.#name(above)) this.#prepare(above);
    else if (this.#place !== this.#name(below)) this.#prepare(below);
    // While the player thinks about this place, the next one is made.
    else if (film.ask === 'spot') this.#prepare({ ...below, spot: below.spot + 1 });
  }
  #name({ site, spot }: Wanted): string {
    const gaps = this.#plan?.gaps ?? [];
    return `${site} ${String(spot)} ${String(gaps[0])}`;
  }
  #prepare(wanted: Wanted): void {
    const plan = this.#plan;
    const name = this.#name(wanted);
    if (!plan || name === this.#making) return;
    this.#making = name;
    const { site, spot } = wanted;
    const gaps = [0, plan.gaps[0] ?? 40, (plan.gaps[0] ?? 40) + (plan.gaps[1] ?? 40)];
    const flats = plan.spots[site].map(({ slope }, i) => ({
      x: gaps[i] ?? 0,
      z: 0,
      slope,
      towards: SLOPES_TO,
      long: 0,
      wide: 0.9,
    }));
    this.#ground.prepare(new MarsLand(site, flats), { x: gaps[spot] ?? 0, z: 0 }, 0);
  }
  /** The ground for this view has to stand, whatever it takes. */
  #settle(film: MarsFilm, high: boolean): void {
    const wanted = this.#under(film, high);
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
    const foot = high || !end || end.outcome === 'lost' ? 0 : stone;
    if (foot === this.#foot) return;
    this.#foot = foot;
    this.#ground.foot(foot);
    if (!this.#shades.includes(0)) this.#shades.push(0);
  }

  get film(): MarsFilm | null {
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
    // Each place has its own hour.
  }
  turn(): void {
    // The film chooses its own views.
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    const film = this.#film;
    if (!film) return;
    this.#clock += this.frozen ? 0 : seconds;
    if (!this.frozen) this.#seconds = Math.min(film.lasts, film.asks, this.#seconds + seconds);
    const towards = this.#covered ? 1 : -1;
    this.#raised = Math.min(1, Math.max(0, this.#raised + towards * seconds * 2.2));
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
    const film = this.#film;
    if (!film) return;
    const { beat, share, t } = marsBeatAt(film, this.#seconds);
    const { key } = beat;
    const space = SPACE.has(key);
    const [camera, stage] = [this.#camera, this.#stage];
    camera.aspect = aspect;
    this.now.beat = key;
    this.now.seconds = this.#seconds;
    if (!space) this.#settle(film, HIGH.has(key));
    this.#ground.group.visible = !space;
    stage.film = this.#clock;
    stage.over = this.#seconds - film.lands;
    const { site, far } = film.flight;
    const place = MARS_PLACES[far && !HIGH.has(key) ? 'plain' : site];
    air.sand.value = place.sand;
    // Over the ball it shines from the side. From behind the camera, craters look like hills.
    if (key === 'near') this.#sunAt(24, 0.62);
    else if (space) this.#sunAt(27, 2.45);
    else this.#sunAt(place.sun, place.from);
    if (key === 'near') this.#approach(share);
    else this.#pose(film, key, share, t, beat.from, beat.to, beat.spot);
    aim(stage, key, share);
    // 0 to 1, and softly from one to the other.
    const eased = this.#raised ** 2 * (3 - 2 * this.#raised);
    camera.fov *= 1 + 0.24 * eased;
    if (eased > 0) camera.setViewOffset(aspect, 1, 0, 0.19 * eased, aspect, 1);
    else if (camera.view) camera.clearViewOffset();
    // One of the three pictures of the shadows after each cut: all at once is too much for a frame.
    const shade = space ? undefined : this.#shades.shift();
    if (shade !== undefined) this.#ground.shade(gl, this.#scene, [shade]);
    if (!space) this.#ground.look(camera);
    const high = space
      ? this.now.height
      : camera.position.y - this.#ground.heightAt(camera.position.x, camera.position.z);
    air.high.value = Math.max(0, high);
    camera.near = space ? 0.2 : Math.min(3, Math.max(0.1, high * 0.05));
    camera.far = space ? 4000 : 420000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#throwShadow(space);
    screen.begin(gl, space);
    // Fire is so bright that everything else gets darker beside it.
    const glow = Math.min(1, this.now.heat / HOTTEST);
    gl.toneMappingExposure = (space ? 0.62 : 0.55) * (1 - 0.35 * glow);
    if (space && key !== 'near') this.#below(high / 1000, t);
    else if (!space) this.#sky.toMars.set(0, -3389.5 - high / 1000, 0);
    this.#sky.draw(gl, camera, key === 'near' ? this.#far : high / 1000, space);
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, camera);
    screen.end(gl);
  }

  #sunAt(up: number, from: number): void {
    const a = (up * Math.PI) / 180;
    marks.sun.value.set(-Math.cos(a) * Math.cos(from), Math.sin(a), Math.cos(a) * Math.sin(from));
  }

  /** km over the ball on the way there. */
  #far = 0;
  /** The last days before the arrival, slow at the end as the real distances are not. */
  #approach(share: number): void {
    this.#far = 26000 * (1 - share) ** 2 + 5200;
    this.#sky.toMars
      .set(0.86, -0.13, -0.5)
      .normalize()
      .multiplyScalar(3389.5 + this.#far);
    this.#sky.turn.setFromMatrix4(TURN.makeRotationFromEuler(NEAR));
    this.#stage.craft.set(0, 0, 0);
    this.#body.position.set(0, MIDDLE, 0);
    this.#body.rotation.set(0.12 * Math.sin(this.#clock * 0.4), 0.2, 1.25);
    this.#whole(true, true);
    this.#ship.rover.object.visible = false;
    this.#canopy.group.visible = this.#dust.mesh.visible = this.#pieces.visible = false;
    this.#plasma.set(0, 0, 0, 1);
    this.#ship.fire(0, 0, -1e9);
    this.#lit(0);
    Object.assign(this.now, {
      height: this.#far * 1000,
      speed: ARRIVES,
      push: 0,
      fuel: 1,
      engine: 0,
      heat: 0,
      thick: 0,
    });
  }
  /** The ball below, turned so far as the craft has flown. */
  #below(high: number, t: number): void {
    const film = this.#film;
    if (!film) return;
    this.#sky.toMars.set(0, -3389.5 - high, 0);
    const along = marsAt(film.flight.path, t).x / 1000 / 3389.5;
    TURN.makeRotationFromEuler(BELOW);
    this.#sky.turn.setFromMatrix4(TURN.multiply(SPIN.makeRotationZ(-along)));
  }

  #whole(shield: boolean, shell: boolean): void {
    this.#ship.shield.visible = shield;
    this.#ship.shell.visible = shell;
    this.#ship.crane.visible = true;
  }
  /** Light that comes from the sky and from the ground, by how thick the air is. */
  #lit(thick: number): void {
    this.#sun.color.copy(SUN).multiplyScalar(POWER * (1 - 0.22 * thick));
    this.#light.color.copy(SKY).multiplyScalar(0.18 + 1.75 * thick);
    this.#light.groundColor.copy(SOIL).multiplyScalar(0.35 + 0.9 * thick);
    this.#light.intensity = 1;
    this.#scene.environmentIntensity = 0.45 + 0.75 * thick;
  }

  /** Everything as it was calculated, over the ground of its place. */
  #pose(
    film: MarsFilm,
    key: MarsBeat,
    share: number,
    t: number,
    from: number,
    to: number,
    spot: number,
  ): void {
    const { flight } = film;
    const { path, parts, end, times, plan } = flight;
    const m = marsAt(path, t);
    const last = path.at(-1)?.t ?? 0;
    const down = end !== null && t >= last;
    const lost = down && end.outcome === 'lost';
    const { shield, rover } = this.#ship;
    const { craft } = this.#stage;
    const near = !SPACE.has(key) && !HIGH.has(key);
    const hovers = parts.filter((part) => part.key === 'hover');
    const goal = hovers[spot]?.to ?? last;
    const x = near ? m.x - marsAt(path, goal).x : m.x - marsAt(path, (from + to) / 2).x;
    const ground = SPACE.has(key) ? 0 : this.#ground.heightAt(x, 0);
    craft.set(SPACE.has(key) ? 0 : x, SPACE.has(key) ? 0 : m.h + ground, 0);
    const time = this.#clock;
    const speed = Math.hypot(m.vx, m.vh);
    const falls = Math.atan2(m.vh, m.vx) + Math.PI / 2;
    const shelled = t < times.crane;
    const shielded = t < times.bare;
    this.#whole(shielded, shelled);

    // How it leans: shield first through the air, then as it hangs, then as its engines push it.
    const rattle = Math.min(1, m.push / 9);
    this.#stage.rattle = rattle;
    const sways = t > times.open ? 0.07 * Math.sin(time * 0.9) + 0.03 * Math.sin(time * 2.1) : 0;
    const { rotation, position } = this.#body;
    if (shelled)
      rotation.set(
        0.02 * rattle * Math.sin(time * 17) + sways * 0.7,
        0.3,
        falls * (t > times.open ? 0.75 : 1) + sways + 0.015 * rattle * Math.sin(time * 13.3),
      );
    else rotation.set(0, 0, m.lean);
    position.set(craft.x, craft.y + MIDDLE, craft.z);

    // The shield falls ahead of the slower craft. It has more weight for its size.
    if (!shielded && shelled && t < times.bare + 40 && !SPACE.has(key)) {
      const s = t - times.bare;
      shield.visible = true;
      shield.position.set(0.5 * s, -(0.9 * s + 1.5 * s * s) / (1 + 0.05 * s), -0.35 * s);
      shield.rotation.set(0.22 * s, 0, 0.13 * s);
    } else {
      shield.position.set(0, 0, 0);
      shield.rotation.set(0, 0, 0);
    }

    // The rover hangs under its crane, and swings if nobody has calmed it.
    const { object } = rover;
    let aside = 0;
    if (plan.surprise === 'swing' && m.rope > 0.1) {
      const calm = parts.find((part) => part.key === 'calm');
      const calmed = calm ? smooth(calm.from, calm.to, t) : 0;
      const wide = (plan.swing.speed / SWINGS) * (1 - 0.85 * calmed);
      // Its feet touch at the lowest point, where it is fastest.
      aside = wide * Math.sin(SWINGS * (t - last)) * Math.min(1, m.rope / MARS_CRAFT.rope);
    }
    const rope = down ? MARS_CRAFT.rope : m.rope;
    object.visible = !SPACE.has(key) && !lost && !shielded;
    const lean = Math.min(0.5, Math.abs(aside) / Math.max(2, MARS_CRAFT.rope)) * Math.sign(aside);
    // The feet touch where the crane stands still over them.
    if (down) object.position.set(x, ground, 0);
    if (down && !lost) this.#stand(t - last, end.tilt, end.story === 'bent');
    else {
      LIFTED.set(0, -MIDDLE - rope, 0).applyEuler(rotation);
      object.position.set(position.x + LIFTED.x, position.y + LIFTED.y, aside);
      object.rotation.copy(rotation);
      if (!shelled) object.rotation.x = -lean;
      this.#stand(-1, 0, false);
    }
    this.#ship.crane.rotation.x = shelled ? 0 : -lean * 0.12;
    rover.mast.rotation.set(0, 0, STANDS.has(key) ? 0 : Math.PI / 2);
    rover.mast.position.y = STANDS.has(key) ? 1.18 : 1.26;
    // The first photo is taken with its own eyes, so they are not in it.
    rover.mast.visible = key !== 'photo';
    rover.head.rotation.y = 0.5 * Math.sin(time * 0.7) - 0.2;
    rover.arm(key === 'still' && end?.outcome === 'success' ? smooth(0.2, 0.85, share) : 0);

    // Its work is done: the ropes are cut, and the crane flies away as far as it can.
    let power = down ? 0 : m.power;
    this.#ship.crane.visible = !STANDS.has(key) && !lost;
    if (down && !lost && !STANDS.has(key)) {
      const s = Math.max(0, t - last - 0.8);
      const leans = 0.62 * smooth(0, 1.1, s);
      position.set(-1.6 * s * s, ground + MARS_CRAFT.rope + MIDDLE + 2.1 * s * s, -1.3 * s * s);
      rotation.set(-leans * 0.6, 0, leans);
      power = s > 0 ? 0.85 : 0.35;
    }
    this.#ship.ropes(rope, aside, down && t > last + 0.8);
    const floor = SPACE.has(key) ? -1e9 : ground;
    this.#ship.fire(power > 0 ? 0.3 + 0.7 * power : 0, time, floor);

    this.#hang(film, t, time, m.cloth);
    // What the engines blow up, by how near they are to the ground.
    const over = position.y - ground;
    const blows = near ? Math.max(0, 1 - over / 26) ** 1.4 * Math.min(1, power * 2.4) : 0;
    this.#dust.mesh.position.set(near ? x : 0, ground, 0);
    const stops = down ? time - (t - last) + (lost ? 0 : 1.6) : 1e9;
    this.#pieces.visible = lost;
    if (lost) this.#crash(t - last, x, ground, speed);
    if (lost) this.#dust.set(1, time, stops, true);
    else this.#dust.set(STANDS.has(key) ? 0 : down ? Math.max(blows, 0.55) : blows, time, stops);
    marks.swept.value = near ? (down ? 1 : smooth(16, 4, over)) : 0;

    // The fire in front of the shield.
    const heat = key === 'near' ? 0 : m.heat;
    const hot = Math.min(1.1, (heat / HOTTEST) ** 1.15);
    this.#plasma.set(shielded ? hot : 0, time, 0, 1);
    this.#plasma.mesh.position.copy(position);
    this.#plasma.mesh.rotation.copy(rotation);
    this.#plasma.mesh.position.add(LIFTED.set(0, RIM - MIDDLE, 0).applyEuler(rotation));

    const thick = SPACE.has(key) ? 0.25 : Math.exp(-m.h / 11100);
    this.#lit(thick);
    Object.assign(this.now, {
      height: down ? 0 : Math.max(0, m.h - (shelled ? 0 : m.rope)),
      speed: down ? 0 : speed,
      push: down ? 0 : m.push,
      fuel: m.propellant / MARS_CRAFT.propellant,
      engine: power,
      heat: shielded ? heat : 0,
      thick: (marsAir(m.h) / marsAir(0)) * Math.min(1, speed / 900),
    });
  }

  /** The rover on its wheels, on the slope and the stone that it has met. */
  #stand(over: number, tilt: number, bent: boolean): void {
    const { object, wheels } = this.#ship.rover;
    const broken = wheels[5];
    if (broken) broken.rotation.set(bent && over >= 0 ? 0.55 : 0, bent && over >= 0 ? 0.3 : 0, 0);
    if (over < 0) return;
    const { x, z } = object.position;
    const settles = 1 - 0.16 * Math.exp(-over * 3.4) * Math.cos(over * 9);
    const a = ((tilt * Math.PI) / 180) * settles;
    AXIS.set(Math.sin(SLOPES_TO), 0, -Math.cos(SLOPES_TO));
    object.quaternion.setFromAxisAngle(AXIS, -a);
    // Its springs give way for a moment.
    const sinks = 0.09 * Math.exp(-over * 4) * Math.sin(Math.min(Math.PI, over * 7));
    object.position.set(x, this.#ground.heightAt(x, z) - sinks + 0.05 * Math.sin(a), z);
  }

  /** The parachute with its shell. After the crane has left them, the wind takes both. */
  #hang(film: MarsFilm, t: number, time: number, cloth: number): void {
    const { plan, times, torn } = film.flight;
    const { group } = this.#canopy;
    group.visible = t > times.open && t < times.crane + 9 && this.#body.visible;
    if (!group.visible) return;
    const { position, rotation } = this.#body;
    const out = t - times.open;
    const loose = Math.max(0, t - times.crane);
    const twisted = plan.surprise === 'lines' && cloth < 0.8 && !torn;
    group.position.copy(position).add(LIFTED.set(0, LID - MIDDLE, 0).applyEuler(rotation));
    group.rotation.set(rotation.x * 0.8, 0.15 * time * (twisted ? 6 : 0.4), rotation.z);
    this.#canopy.set(
      loose > 0 ? 0.92 : torn ? cloth * 0.8 : twisted ? 0.42 : cloth,
      0,
      torn ? 0.8 * Math.abs(Math.sin(time * 7)) : twisted ? 1 : 0,
      time,
    );
    group.scale.setScalar(0.2 + 0.8 * smooth(0, 0.7, out));
    // Lines that are longer than wide: at this speed the cloth has to stay out of the wake.
    group.scale.y *= 1.35;
    if (loose > 0) {
      const { shell } = this.#ship;
      shell.visible = true;
      const [rise, away] = [3.1 * loose + 1.6 * loose * loose, -1.8 * loose - 0.5 * loose * loose];
      AXIS.set(away, rise, 0.4 * loose);
      SPUN.setFromEuler(rotation).invert();
      shell.position.copy(AXIS).applyQuaternion(SPUN);
      shell.quaternion.copy(SPUN);
      group.position.set(position.x + away, position.y - MIDDLE + rise + LID, AXIS.z);
      group.rotation.set(0.05, group.rotation.y, 0.1 * Math.sin(time));
    } else {
      this.#ship.shell.position.set(0, 0, 0);
      this.#ship.shell.rotation.set(0, 0, 0);
    }
  }

  /** It is gone. Its pieces fly as far as this gravity lets them. */
  #crash(over: number, x: number, ground: number, speed: number): void {
    const hard = Math.min(1, speed / 60) * 0.7 + 0.5;
    for (let i = 0; i < PIECES; i++) {
      const [a, b, c] = [(i * 0.618) % 1, (i * 0.7549) % 1, (i * 0.5698) % 1];
      const [out, up] = [(2 + 9 * b) * hard * (1 - 0.6 * c), (3 + 8 * c) * hard];
      const lands = (2 * up) / MARS_GRAVITY;
      const s = Math.min(over, lands);
      const rolls = 1.2 * (1 - Math.exp(-Math.max(0, over - lands) * 2));
      const [px, pz] = [
        x + Math.cos(a * 6.283) * out * (s + rolls * 0.3),
        Math.sin(a * 6.283) * out * (s + rolls * 0.3),
      ];
      const size = 0.3 + 1.5 * c * c;
      const y = this.#ground.heightAt(px, pz) + up * s - (MARS_GRAVITY / 2) * s * s + size * 0.12;
      AT.set(px, Math.max(y, ground - 6), pz);
      SPUN.setFromEuler(TUMBLES.set(s * (3 + 5 * a), a * 6, s * (2 + 6 * b)));
      this.#pieces.setMatrixAt(i, PLACE.compose(AT, SPUN, SIZE.setScalar(size)));
    }
    this.#pieces.instanceMatrix.needsUpdate = true;
  }

  /** The finest shadow, around the craft or the rover. */
  #throwShadow(space: boolean): void {
    const { shadow, target } = this.#sun;
    const sun = marks.sun.value;
    const { craft, rover } = this.#stage;
    const { beat } = this.now;
    const stands = STANDS.has(beat);
    const wide = stands
      ? 4.4
      : beat === 'touch' || beat === 'gone'
        ? 13
        : beat === 'opens'
          ? 14
          : 9;
    if (stands || beat === 'touch' || beat === 'gone') target.position.copy(rover);
    else target.position.copy(craft);
    target.position.y += stands ? 0.8 : beat === 'touch' ? 3 : 1;
    const near = 60;
    this.#sun.position.copy(sun).multiplyScalar(near).add(target.position);
    target.updateMatrixWorld();
    // The shadow lies far ahead while the craft is high, so the light has to reach that far.
    const reach =
      space || craft.y > 160 ? 16 : (Math.max(0, craft.y) + 6) / Math.max(0.12, sun.y) + 24;
    const { camera } = shadow;
    camera.left = camera.bottom = -wide;
    camera.right = camera.top = wide;
    camera.near = 4;
    camera.far = near + reach;
    camera.updateProjectionMatrix();
    shadow.normalBias = 0.014;
    shadow.bias = -0.02 / (camera.far - camera.near);
  }

  dispose(): void {
    this.#sky.dispose();
    this.#ground.dispose();
    this.#dust.dispose();
    this.#yard.dispose();
    this.#pieces.geometry.dispose();
    this.#plasma.mesh.material.dispose();
    this.#scene.environment?.dispose();
    this.#sun.shadow.dispose();
    this.#scene.traverse((one) => {
      if (one instanceof Mesh) (one as Mesh).geometry.dispose();
    });
  }
}

const SUN = new Color(1, 0.955, 0.89);
const SKY = new Color(0.95, 0.66, 0.43);
const SOIL = new Color(0.62, 0.33, 0.18);
/** What of the planet can be seen from far away, and what lies below the craft. */
const NEAR = new Euler(0.1, 2.35, 0.12);
const BELOW = new Euler(-1.25, 0.6, 0.35);

const AXIS = new Vector3();
const LIFTED = new Vector3();
const AT = new Vector3();
const SIZE = new Vector3();
const SPUN = new Quaternion();
const TUMBLES = new Euler();
const PLACE = new Matrix4();
const TURN = new Matrix4();
const SPIN = new Matrix4();
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/** What metal mirrors here: a dusty sky over red ground. */
function marsMirror(gl: WebGLRenderer): Texture {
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
          vec3 sky = mix(vec3(0.78, 0.52, 0.33), vec3(0.34, 0.22, 0.15), smoothstep(0.0, 0.8, n.y));
          vec3 soil = mix(vec3(0.42, 0.22, 0.12), vec3(0.24, 0.12, 0.07), smoothstep(0.0, -0.8, n.y));
          gl_FragColor = vec4(mix(soil, sky, smoothstep(-0.02, 0.02, n.y)), 1.0);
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
