import {
  BackSide,
  type BufferGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  type Group,
  HemisphereLight,
  type Material,
  Matrix4,
  Mesh,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { DriveFind, DriveState } from '../../../game/company/mars/drive.ts';
import { createRandom } from '../../../sim/rng.ts';
import type { Room } from '../../land/LandStage.ts';
import type { Screen } from '../../land/Screen.ts';
import { Ground } from '../../moon/Ground.ts';
import { bakeTile } from '../../moon/bake.ts';
import { smooth } from '../../moon/heights.ts';
import { RocketKit } from '../../rocket/buildRocket.ts';
import type { Livery } from '../../rocket/looks.ts';
import { Floor } from './Floor.ts';
import { Heaps } from './Heaps.ts';
import { Tracks } from './Tracks.ts';
import { Devil, Veils, WheelDust } from './Wind.ts';
import { type DriveStage, aim } from './cameras.ts';
import {
  type DriveBeat,
  type DriveFilm,
  type DriveView,
  bestOf,
  driveFilm,
  metresAt,
  momentAt,
  standing,
} from './film.ts';
import { Finds } from './finds.ts';
import { DriveLand } from './land.ts';
import { createLook, driveSurface, skyPaint } from './look.ts';
import { type DriveRover, buildDriveRover, buildShield } from './rover.ts';
import { Way, dragging } from './way.ts';

/** What the page and the sound read while the film runs, never through React. */
export interface DriveNow {
  view: DriveView;
  /** m/s of the film, 0 to about 1.5. */
  speed: number;
  /** How hard the wheels work without getting on, and how strong the wind is, 0 to 1. */
  spins: number;
  storm: number;
  drill: number;
}

const POWER = 9;
const FRAME = 1 / 60;
/** s of dark between two days. */
const CLOSES = 0.28;
const OPENS = 0.42;
/** The picture for the album. It is drawn larger and then made smaller. */
export const DRIVE_PHOTO = { width: 480, height: 300 } as const;
const LARGER = 2;

let tile: Promise<Texture> | null = null;
const bake = () => (tile ??= bakeTile());

/** What happens on one place at one hour, ready to be drawn. */
interface Shown {
  readonly place: number;
  readonly hour: number;
}

/** A rover alone in a red valley: one order as a film, or the rover as it stands and waits. */
export class DriveScene implements Room {
  readonly strict = true;
  /** The one on the screen, so that the album can ask it for pictures. */
  static live: DriveScene | null = null;
  on = false;
  readonly now: DriveNow = { view: 'stand', speed: 0, spins: 0, storm: 0, drill: 0 };
  /** The film stands still while somebody looks at one moment of it. */
  frozen = false;

  readonly #look = createLook();
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(40, 16 / 9, 0.1, 420000);
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #light = new HemisphereLight(0xffffff, 0xffffff, 1);
  readonly #fog = new FogExp2(0x000000, 0);
  readonly #ground: Ground;
  readonly #floor: Floor;
  readonly #tracks: Tracks;
  readonly #heaps: Heaps;
  readonly #finds: Finds;
  readonly #dust: WheelDust;
  readonly #veils: Veils;
  readonly #devil: Devil;
  readonly #rover: DriveRover;
  readonly #shield: Group;
  readonly #unproject = new Matrix4();
  readonly #paint: ShaderMaterial;
  readonly #stage: DriveStage;

  #state: DriveState;
  #way: Way;
  #film: DriveFilm | null = null;
  #stand: DriveBeat;
  #seconds = 0;
  #clock = 0;
  /** The view that is on the screen. */
  #beat: DriveBeat;
  #shown: Shown = { place: NaN, hour: NaN };
  /** m along the way of the ground that is on the screen, and of the one behind it. */
  #here = NaN;
  #making = NaN;
  /** Pictures of the shadows that still show the hour or the place from before. */
  #shades: number[] = [];
  /** 0 is dark, 1 is open. */
  #open = 0;
  #ended = false;
  #onEnd: () => void = () => undefined;
  #onView: (view: DriveView) => void = () => undefined;

  readonly #asked: { leg: number; done: (url: string | null) => void }[] = [];
  #paper: WebGLRenderTarget | null = null;

  private constructor(
    surface: RocketKit['surface'],
    noise: Texture,
    pattern: Texture,
    livery: Livery,
    state: DriveState,
  ) {
    const look = this.#look;
    look.marks.tile.value = pattern;
    look.noise.value = noise;
    look.power.value = POWER;
    look.sand.value = state.plan.site === 'dunes' ? 0.55 : 0.38;
    this.#state = state;
    this.#way = new Way(state);
    this.#stand = this.#beat = standing(state, this.#way, state.legs.length - 1);
    this.#ground = new Ground(driveSurface(look), look.marks);
    this.#floor = new Floor(this.#ground);
    this.#tracks = new Tracks(look, state.plan.design.wheels === 'hard');
    this.#heaps = new Heaps([this.#floor.material].flat()[0] as Material);
    this.#finds = new Finds(look);
    this.#dust = new WheelDust(look);
    this.#veils = new Veils(look);
    this.#devil = new Devil(look);
    this.#rover = buildDriveRover(surface, livery, state.plan.design);
    this.#shield = buildShield(surface, livery);
    this.#paint = skyPaint(look, { value: this.#unproject });
    const page = new Mesh(new PlaneGeometry(2, 2), this.#paint);
    page.frustumCulled = false;
    page.renderOrder = 1;
    this.#scene.add(page);
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.6;
    this.#scene.fog = this.#fog;
    this.#scene.add(
      this.#sun,
      this.#sun.target,
      this.#light,
      this.#ground.group,
      this.#tracks.mesh,
      this.#heaps.mesh,
      this.#finds.group,
      this.#rover.object,
      this.#shield,
      this.#devil.mesh,
      this.#dust.mesh,
      this.#veils.mesh,
    );
    this.#stage = {
      camera: this.#camera,
      rover: new Vector3(),
      turn: 0,
      scale: this.#rover.scale,
      heading: 0,
      eyes: this.#rover.eyes,
      sun: look.marks.sun.value,
      find: new Vector3(),
      far: false,
      trouble: null,
      floor: (x, z) => this.#floor.heightAt(x, z),
      time: 0,
    };
  }

  static async make(
    gl: WebGLRenderer,
    noise: Texture,
    livery: Livery,
    state: DriveState,
  ): Promise<DriveScene> {
    const [kit, pattern] = await Promise.all([
      RocketKit.load(),
      bake(),
      document.fonts.load("800 92px 'Archivo'"),
    ]);
    const scene = new DriveScene(kit.surface, noise, pattern, livery, state);
    scene.#scene.environment = mirror(gl);
    return scene;
  }

  /** Draws everything once at a small size, so that nothing has to be made ready later. */
  rehearse(gl: WebGLRenderer, screen: Screen): void {
    const film = this.#film;
    const beat = film ? momentAt(film, this.#seconds).beat : this.#stand;
    // One stone of every kind is enough: they share one program.
    this.#finds.get('pebbles');
    this.#settle(beat);
    this.#pose(beat, 0);
    this.#devil.mesh.visible = this.#shield.visible = this.#heaps.mesh.visible = true;
    for (const one of this.#finds.group.children) one.visible = true;
    const whole = briefly(this.#scene);
    // The ground cannot be drawn before it has its shadows.
    this.#ground.shade(gl, this.#scene);
    screen.begin(gl, false);
    gl.setRenderTarget(this.#sheet());
    this.#aimSky();
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, this.#camera);
    gl.setRenderTarget(null);
    whole();
    this.#lay(beat);
    this.#shown = { place: NaN, hour: NaN };
  }

  listen({ onEnd, onView }: { onEnd?: () => void; onView?: (view: DriveView) => void } = {}): void {
    this.#onEnd = onEnd ?? (() => undefined);
    this.#onView = onView ?? (() => undefined);
    // The view that was there before anybody listened.
    if (this.#film) this.#onView(momentAt(this.#film, this.#seconds).beat.key);
  }

  /** Shows one order as a film, or the rover as it stands. After a new order the way has got longer. */
  play(state: DriveState, leg: number | null): void {
    if (state !== this.#state) {
      this.#state = state;
      this.#way = new Way(state);
      this.#stand = standing(state, this.#way, state.legs.length - 1);
    }
    this.#seconds = 0;
    this.#ended = false;
    this.#film = leg === null ? null : driveFilm(state, leg, this.#way);
    this.#ahead();
  }
  get film(): DriveFilm | null {
    return this.#film;
  }
  /** To the picture at the end, and from there to the end. */
  skip(): void {
    const film = this.#film;
    const last = film?.beats.at(-1);
    if (!film || !last) return;
    this.#seconds = this.#seconds >= last.start ? film.lasts : last.start;
  }
  /** One moment of the film, for looking at it. */
  show(seconds: number): void {
    this.#seconds = seconds;
    this.#clock = 20 + seconds;
    this.#open = 1;
    this.frozen = true;
  }
  setHour(): void {
    // Mars has its own hours.
  }
  turn(): void {
    // The film chooses its own views.
  }

  /** Whether it has seen this order, and so can take its picture. */
  knows(state: DriveState, leg: number): boolean {
    return leg < this.#state.legs.length && nameOf(state, leg) === nameOf(this.#state, leg);
  }
  /** The picture that this order brought home, small, for the album. */
  photo(leg: number): Promise<string | null> {
    if (!this.#state.legs[leg] || this.#gone) return Promise.resolve(null);
    const name = nameOf(this.#state, leg);
    let photo = taken.get(name);
    if (!photo) {
      photo = new Promise((done) => this.#asked.push({ leg, done }));
      taken.set(name, photo);
      // One that did not work may be asked for again.
      void photo.then((url) => url ?? taken.delete(name));
    }
    return photo;
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    if (!this.frozen) this.#clock += seconds;
    this.#drawn += 1;
    this.#stage.time = this.#clock;
    const film = this.#film;
    if (!film && this.#asked.length > 0 && !this.frozen) {
      // The pictures of other days are taken in the dark.
      if (this.#open > 0 && this.#shown.place === this.#here) {
        this.#open = Math.max(0, this.#open - seconds / CLOSES);
        this.#go(gl, screen, this.#beat, this.#lastShare, seconds, width, height);
      } else this.#visit(gl);
      return;
    }
    let share = 0;
    let beat = this.#stand;
    if (film) {
      const moment = momentAt(film, this.#seconds);
      ({ beat, share } = moment);
    }
    // Between two days it gets dark, and that is when the ground, the Sun and the stones change.
    const cut = beat.place !== this.#shown.place || beat.hour !== this.#shown.hour;
    if (cut && this.#open > 0 && !this.frozen) {
      this.#open = Math.max(0, this.#open - seconds / CLOSES);
      this.#go(gl, screen, this.#beat, this.#lastShare, seconds, width, height);
      this.#ground.step(5);
      return;
    }
    if (cut && !this.frozen && this.#here !== beat.place) {
      // The next ground is not ready: the dark lasts a little longer, but no picture is late.
      this.#prepare(beat.place);
      if (!this.#ground.step(9)) return;
    }
    if (beat !== this.#beat || cut) {
      this.#settle(beat);
      if (beat.key !== this.now.view || cut) this.#onView(beat.key);
    }
    if (this.#shades.length > 0 && this.#open === 0 && !this.frozen) {
      // Still dark: the shadows on the new ground are made first, and nothing else.
      this.#lastShare = share;
      this.#pose(beat, share);
      const which = this.#shades.shift();
      if (which !== undefined) this.#ground.shade(gl, this.#scene, [which]);
      return;
    }
    if (this.#shades.length === 0 && !this.frozen) {
      if (this.#open < 1) this.#open = Math.min(1, this.#open + seconds / OPENS);
      if (film) this.#seconds = Math.min(film.lasts, this.#seconds + seconds);
    }
    this.#go(gl, screen, beat, share, seconds, width, height);
    if (this.frozen) return;
    const free = this.#ground.step(seconds > 2 * FRAME ? 2 : 3.5);
    if (free) this.#develop(gl);
    if (film && this.#seconds >= film.lasts && !this.#ended) {
      this.#ended = true;
      this.#onEnd();
    }
  }
  #lastShare = 0;

  #go(
    gl: WebGLRenderer,
    screen: Screen,
    beat: DriveBeat,
    share: number,
    seconds: number,
    width: number,
    height: number,
  ): void {
    this.#lastShare = share;
    this.#beat = beat;
    const camera = this.#camera;
    camera.aspect = width / Math.max(1, height) || 16 / 9;
    this.#pose(beat, share);
    this.#blow(beat, share, seconds);
    // The cards lie on the left and below, so the rover stands on the right.
    if (beat.key === 'stand')
      camera.setViewOffset(camera.aspect, 1, -0.17 * camera.aspect, 0.07, camera.aspect, 1);
    else if (camera.view) camera.clearViewOffset();
    // One picture of the shadows for each frame. All at once is too much.
    const which = this.#shades.shift();
    if (which !== undefined) this.#ground.shade(gl, this.#scene, [which]);
    this.#focus();
    screen.begin(gl, false);
    gl.toneMappingExposure = this.#bright * this.#open * this.#open;
    this.#aimSky();
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, camera);
    screen.end(gl);
  }

  /** Begins with the ground of the next view while this one is still on the screen. */
  #ahead(): void {
    const film = this.#film;
    const { index } = film ? momentAt(film, this.#seconds) : { index: 0 };
    const next = film
      ? film.beats.slice(index).find(({ place }) => place !== this.#here)?.place
      : this.#stand.place;
    if (next !== undefined && next !== this.#here) this.#prepare(next);
  }
  #prepare(place: number): void {
    if (this.#making === place) return;
    this.#making = place;
    const { x, z } = this.#way.at(place);
    this.#ground.prepare(new DriveLand(this.#way, place), { x, z }, 0);
  }

  /** Everything that stays the same during a view: ground, stones, tracks, finds, and the Sun. */
  #settle(beat: DriveBeat): void {
    const fresh = this.#here !== beat.place;
    if (fresh) {
      this.#prepare(beat.place);
      this.#ground.show();
      [this.#here, this.#making] = [beat.place, this.#here];
      this.#floor.read();
      this.#strew(beat.place);
    }
    if (fresh || this.#laid !== this.#way) {
      this.#laid = this.#way;
      this.#tracks.lay(
        this.#way,
        beat.place,
        this.#way.at(beat.place),
        this.#floor,
        this.#rover.scale,
      );
    }
    if (fresh || beat.hour !== this.#shown.hour) {
      this.#dust.clear();
      const { up, from } = sunAt(beat.hour);
      this.#look.marks.sun.value.set(
        -Math.cos(up) * Math.cos(from),
        Math.sin(up),
        Math.cos(up) * Math.sin(from),
      );
      this.#shades = [0, 1, 2];
    }
    if (fresh || beat.leg !== this.#beat.leg || beat.key !== this.#beat.key) this.#lay(beat);
    this.#shown = { place: beat.place, hour: beat.hour };
    this.#beat = beat;
    this.#ahead();
  }
  #laid: Way | null = null;

  /**
   * Nobody drives over a stone that is higher than a hand, so those on the line are moved aside. And
   * the middle, which a landing would have blown clean, gets its gravel back.
   */
  #strew(place: number): void {
    const dice = createRandom(Math.round(place * 7) + 5);
    const centre = this.#way.at(place);
    const clear = 1.42 * this.#rover.scale + 0.12;
    this.#floor.stones.forEach((mesh, kind) => {
      const list = mesh.instanceMatrix.array as Float32Array;
      for (let i = 0; i < mesh.count; i++) {
        const at = i * 16;
        let [x, y, z] = [list[at + 12] ?? 0, list[at + 13] ?? 0, list[at + 14] ?? 0];
        if (y < -500) continue;
        const size = Math.hypot(list[at] ?? 0, list[at + 1] ?? 0, list[at + 2] ?? 0);
        const low = y - this.#floor.heightAt(x, z);
        let grows = 1;
        if (kind === 2) {
          // On the cliff they would hang in the air, and roll down long before anybody comes.
          const leans = Math.max(
            Math.abs(this.#floor.heightAt(x + 4, z) - this.#floor.heightAt(x - 4, z)),
            Math.abs(this.#floor.heightAt(x, z + 4) - this.#floor.heightAt(x, z - 4)),
          );
          if (leans > 2.6) {
            list[at + 13] = -900;
            continue;
          }
          list[at + 13] = this.#floor.heightAt(x, z) - 0.12 * size;
          continue;
        }
        if (kind === 0 && Math.hypot(x, z) < 7.2) grows = 0.8 + 2.6 * dice() ** 3;
        // Some of the near ones come still nearer.
        if (kind === 1 && i % 4 === 0 && Math.hypot(x, z) < 14) {
          x *= 0.55;
          z *= 0.55;
          grows = 0.6;
        }
        for (let turns = 0; turns < 3; turns++) {
          const gap = this.#way.gap(x + centre.x, z + centre.z, place - 45, place + 45);
          const wanted = clear + size * grows * 1.1;
          if (size * grows < 0.04 || gap >= wanted) break;
          const { turn } = this.#way.at(
            place + x * Math.cos(centre.turn) - z * Math.sin(centre.turn),
          );
          const side = i % 2 ? 1 : -1;
          x += Math.sin(turn) * side * (wanted - gap + dice() * 1.4);
          z += Math.cos(turn) * side * (wanted - gap + dice() * 1.4);
        }
        for (let k = 0; k < 11; k++) list[at + k] = (list[at + k] ?? 0) * grows;
        y = this.#floor.heightAt(x, z) + low * grows;
        list[at + 12] = x;
        list[at + 13] = y;
        list[at + 14] = z;
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  /** Puts what this order has found where the rover stops, if that is on this ground. */
  #lay(beat: DriveBeat): void {
    this.#finds.hide();
    this.#shield.visible = this.#devil.mesh.visible = false;
    const { find } = this.#stage;
    this.#stage.far = false;
    const { found = [], trouble = null } = this.#state.legs[beat.leg] ?? {};
    this.#stage.trouble = trouble;
    this.#look.drilled.value.w = 0;
    const end = this.#way.starts[beat.leg + 1];
    if (end === undefined || Math.abs(end - beat.place) > 20) return;
    const best = bestOf(found);
    const at = this.#way.at(end);
    const middle = this.#way.at(beat.place);
    const { scale } = this.#rover;
    const put = (out: Vector3, ahead: number, right: number) => {
      const [c, s] = [Math.cos(at.turn), Math.sin(at.turn)];
      out.set(at.x - middle.x + ahead * c + right * s, 0, at.z - middle.z - ahead * s + right * c);
      out.y = this.#floor.heightAt(out.x, out.z);
      return out;
    };
    const lie = (one: DriveFind, ahead: number, right: number) => {
      const group = this.#finds.get(one);
      if (!group) return;
      group.visible = true;
      put(group.position, ahead, right);
      group.rotation.y = at.turn;
    };
    const front = 1.5 * scale;
    // Nothing found: the picture shows the way ahead.
    put(find, front + 9, -2.2);
    find.y += 0.5;
    if (best === 'devil') {
      put(this.#devil.mesh.position, 260, 22);
      put(find, 260, 6);
      find.y += 27;
      this.#stage.far = true;
      this.#devil.mesh.visible = true;
    } else if (best === 'shield') {
      put(this.#shield.position, 19, 1.2);
      this.#shield.rotation.set(0.12, at.turn - 0.5, 0.85);
      this.#shield.position.y += 0.98;
      put(find, 19, 0.2);
      find.y += 1.3;
      this.#stage.far = true;
      this.#shield.visible = true;
    } else if (best) {
      const ahead =
        best === 'water-stone'
          ? front + 0.95
          : this.#rover.eyes[0] + 0.25 + 1.55 * this.#rover.eyes[1];
      const right = best === 'water-stone' ? -0.2 * scale : 0.3;
      lie(best, ahead, right);
      put(find, ahead, right);
      if (best === 'water-stone') {
        put(HOLE, 1.9 * scale, -0.3 * scale);
        this.#look.drilled.value.set(HOLE.x, 0, HOLE.z, 0.034);
      }
    }
    // Whatever else was there lies further on.
    const other = found.find((one) => one !== best && one !== 'devil' && one !== 'shield');
    if (other && best) lie(other, front + 7.4, best === 'water-stone' ? -2.8 : -2.4);
  }

  /** The rover and the light at a moment of a view. */
  #pose(beat: DriveBeat, share: number): void {
    const { key } = beat;
    const metres = metresAt(beat, share);
    const middle = this.#way.at(beat.place);
    const at = this.#way.at(metres);
    const rover = this.#rover;
    const time = this.#clock;
    const { legs } = this.#state;
    const order = legs[beat.leg];
    const [jams, turns] = dragging(legs, this.#way);
    const wide = 1.05 * rover.scale;
    rover.drags = metres >= jams && metres <= turns;
    // Stuck in the sand: the wheels turn, and all they do is dig.
    const stuck = order?.trouble === 'sand' && (key === 'photo' || key === 'stand');
    let digs = stuck ? 1 : 0;
    let spun = 0;
    if (key === 'dig') {
      const deep = order?.ask === 'sand' ? 1 : smooth(0.1, 0.8, share);
      digs = deep;
      spun = beat.lasts * share * 0.95;
    }
    if (key === 'free') {
      digs = 1 - smooth(0.1, 0.75, share);
      spun = 0.5 * Math.sin(Math.min(1, share / 0.5) * Math.PI);
    }
    const stand = { x: at.x - middle.x, z: at.z - middle.z, turn: at.turn };
    rover.stand(
      stand,
      (x, z) => this.#floor.heightAt(x, z),
      metres + spun,
      digs * 0.1 * rover.scale,
    );
    // The heaps stay where they were thrown up when the rover gets away from them.
    if (key !== 'free' || share < 0.02)
      this.#heaps.pile(rover.hubs, at.turn, digs, rover.scale, (x, z) =>
        this.#floor.heightAt(x, z),
      );
    const works = key === 'dig' ? 1 : key === 'free' ? 1 - smooth(0.2, 0.5, share) : 0;
    if (works > 0) {
      // It shakes a little while the wheels look for a hold.
      rover.object.rotation.z += 0.006 * Math.sin(time * 23) * works;
      rover.object.rotation.x += 0.005 * Math.sin(time * 17.3) * works;
    }
    if (key === 'shake') {
      // Back and forth, until the stone falls out of the wheel, or not.
      const loose = order?.well === true && share > 0.72;
      const jerk =
        Math.sin(time * 7.5) * smooth(0.05, 0.2, share) * (1 - smooth(0.68, 0.74, share));
      rover.drags = !loose;
      rover.jerk(loose ? -5 * (share - 0.72) * beat.lasts : 0.4 + 0.34 * jerk);
      rover.object.rotation.x += 0.012 * jerk;
    }
    const bend = (m: number) => wrap(this.#way.at(m).turn - at.turn);
    rover.steer(1.6 * bend(metres + wide), 1.6 * bend(metres - wide));
    this.#nod(beat, share);
    const { rover: place } = this.#stage;
    place.copy(rover.object.position);
    place.y = this.#floor.heightAt(place.x, place.z);
    this.#stage.turn = at.turn;
    this.#stage.heading = middle.turn;

    this.#tracks.show(
      metres + wide + 0.08 * rover.scale,
      jams + wide,
      turns + wide,
      this.#dug(beat),
      key === 'dig' ? digs : 1,
    );

    const [before, after] = beat.dust;
    const storm = before + (after - before) * smooth(0.08, 0.9, share);
    this.#air(storm);
    const { from: a, to: b, lasts, stops } = beat;
    const pace = (b - a) / lasts || 0;
    Object.assign(this.now, {
      view: key,
      speed: stops ? 2 * pace * (1 - share) : pace,
      spins: works,
      storm,
      drill: this.#drills,
    });
    this.#veils.set(time, storm, place);
    this.#devil.set(time);
    aim(this.#stage, key, share);
    const camera = this.#camera;
    camera.near = 0.12;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#ground.look(camera);
    const high = camera.position.y - this.#floor.heightAt(camera.position.x, camera.position.z);
    this.#look.high.value = Math.max(0, high);
  }
  #drills = 0;

  /** m along the way where it dug itself in, the nearest one to this view. */
  #dug({ place }: DriveBeat): number {
    const { starts } = this.#way;
    let nearest = -1e9;
    this.#state.legs.forEach(({ trouble }, i) => {
      const at = starts[i + 1] ?? 0;
      if (trouble === 'sand' && Math.abs(at - place) < Math.abs(nearest - place)) nearest = at;
    });
    return nearest;
  }

  /** The head looks around, and the arm does its work. */
  #nod(beat: DriveBeat, share: number): void {
    const { key } = beat;
    const { head } = this.#rover;
    const time = this.#clock;
    head.visible = key !== 'photo' && key !== 'mast';
    const calm = beat.stops ? 1 : 0.35;
    head.rotation.set(
      0,
      glance(time * 0.38) * calm,
      -0.1 + 0.13 * glance(time * 0.38 + 40) * calm,
      'YXZ',
    );
    if (key === 'storm' || key === 'sleeps')
      head.rotation.set(0, 0.2, -0.55 * (key === 'sleeps' ? 1 : smooth(0.4, 0.9, share)), 'YXZ');
    this.#drills = 0;
    const { drilled, fresh } = this.#look;
    const order = this.#state.legs[beat.leg];
    // How much of its inside the stone has shown.
    const opened = order?.key === 'stare' ? 0 : order?.well === false ? 0.45 : 1;
    fresh.value = drilled.value.w > 0 && (key === 'photo' || key === 'stand') ? opened : 0;
    if (key !== 'work' || !order) {
      this.#rover.arm(0, 0);
      return;
    }
    if (order.key === 'stare' || order.key === 'wheel') {
      // Without a drill it looks for a long time, or scratches with what it has.
      this.#rover.arm(0, 0);
      fresh.value = opened * smooth(0.25, 0.8, share);
      if (order.key === 'wheel') this.#rover.steer(0.3 * Math.sin(time * 2.6), 0);
      head.rotation.set(0, 0.25 + 0.18 * Math.sin(time * 0.8), -0.62, 'YXZ');
      return;
    }
    // Down to the stone, in for as long as it takes, and up again.
    const down = smooth(0.0, 0.3, share);
    const cuts = smooth(0.34, 0.8, share);
    const up = smooth(0.84, 1, share);
    this.#drills = share > 0.32 && share < 0.82 ? 1 : 0;
    const deep = order.key === 'deep' ? 0.05 : 0.004;
    this.#rover.arm(this.#reach * down + deep * cuts - 0.16 * up, this.#drills * time * 26);
    fresh.value = opened * cuts;
    head.rotation.set(0, 0.35, -0.62, 'YXZ');
  }
  /** How far the arm of this rover has to go for its drill to touch the stone. */
  readonly #reach = 0.83;

  /** Light and air for the hour and the storm. */
  #air(storm: number): void {
    const look = this.#look;
    const up = Math.asin(look.marks.sun.value.y);
    const dusk = smooth(0.3, 0.09, up);
    look.dusk.value = dusk;
    look.storm.value = storm;
    look.thick.value = 2.4 + 200 * storm * storm;
    // The lower it stands, the more dust its light has to pass.
    const through = Math.exp(-0.17 / (Math.sin(up) + 0.09)) * (1 - 0.94 * storm);
    this.#sun.color.lerpColors(SUN, LATE, dusk).multiplyScalar(POWER * through);
    const sky = (0.62 + 0.38 * smooth(0, 0.6, up)) * (1 - 0.6 * dusk) * (1 - 0.35 * storm);
    this.#light.color.lerpColors(SKY, BLUE, 0.8 * dusk).multiplyScalar(1.7 * sky);
    this.#light.groundColor.copy(SOIL).multiplyScalar(1.05 * sky * (1 - 0.5 * dusk));
    this.#scene.environmentIntensity = 1.1 * sky;
    look.power.value = POWER * (1 - 0.42 * storm);
    this.#fog.density = 0.03 * storm * storm;
    this.#fog.color.setRGB(0.5, 0.275, 0.135).multiplyScalar(0.088 * look.power.value * 0.9);
    this.#bright = 0.55 + 0.33 * dusk + 0.05 * storm;
  }
  #bright = 0.55;

  /** Dust from the wheels, and much more of it from wheels that spin. */
  #blow(beat: DriveBeat, share: number, seconds: number): void {
    const { object, scale } = this.#rover;
    const { spins, speed } = this.now;
    const rate = spins > 0 ? 17 * spins : Math.min(1, speed) * 9;
    const strong = spins > 0 ? 0.95 * spins : 0.42 * Math.min(1, speed);
    this.#dust.mesh.visible = beat.key !== 'photo';
    this.#dust.blow(
      this.#clock,
      this.frozen ? 0 : seconds,
      this.#open > 0.2 && share > 0 ? rate : 0,
      strong,
      (out, i) => {
        const side = i % 2 ? 1 : -1;
        const place = [-1.3, -0.25, 0.8][i % 3] ?? 0;
        out.set(place * scale, 0, side * 0.98 * scale).applyAxisAngle(UP, object.rotation.y);
        out.x += object.position.x;
        out.z += object.position.z;
        out.y = this.#floor.heightAt(out.x, out.z);
      },
    );
  }

  /** The finest shadow, around the rover and what lies before it. */
  #focus(): void {
    const { shadow, target } = this.#sun;
    const sun = this.#look.marks.sun.value;
    const { rover, find, far } = this.#stage;
    const { view } = this.now;
    const wide =
      (view === 'photo' || view === 'work' ? 3.9 : 3.5) * Math.max(0.8, this.#rover.scale);
    target.position.copy(rover);
    if (!far && (view === 'photo' || view === 'work')) target.position.lerp(find, 0.42);
    if (far && view === 'photo' && this.#shield.visible)
      target.position.copy(this.#shield.position);
    target.position.y += 0.7;
    this.#sun.position.copy(sun).multiplyScalar(40).add(target.position);
    target.updateMatrixWorld();
    const { camera } = shadow;
    camera.left = camera.bottom = -wide;
    camera.right = camera.top = wide;
    // A low Sun throws the shadow far.
    camera.near = 40 - 8;
    camera.far = 40 + 5 + 3 / Math.max(0.05, sun.y);
    camera.updateProjectionMatrix();
    shadow.normalBias = 0.012;
    shadow.bias = -0.012 / (camera.far - camera.near);
  }

  /** Tells the sky where each dot of the picture looks. */
  #aimSky(): void {
    const camera = this.#camera;
    this.#unproject.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
  }

  /** A picture for the album is drawn into this, with the same settings as the picture on the screen. */
  #sheet(): WebGLRenderTarget {
    if (this.#paper) return this.#paper;
    const target = new WebGLRenderTarget(DRIVE_PHOTO.width * LARGER, DRIVE_PHOTO.height * LARGER, {
      samples: 4,
      colorSpace: SRGBColorSpace,
      stencilBuffer: false,
    });
    target.texture.internalFormat = 'RGBA8';
    this.#paper = Object.assign(target, { isXRRenderTarget: true });
    return this.#paper;
  }

  /** The film has got to its picture: whoever has asked for it gets it. */
  #develop(gl: WebGLRenderer): void {
    if (this.#beat.key !== 'photo' || this.#shades.length > 0) return;
    const at = this.#asked.findIndex(({ leg }) => leg === this.#beat.leg);
    const [one] = at < 0 ? [] : this.#asked.splice(at, 1);
    if (one) this.#take(gl, this.#beat, one.done);
  }

  /** Goes to the place of the first picture that is wanted and takes it, one small step for each call. */
  #visit(gl: WebGLRenderer): void {
    const first = this.#asked[0];
    if (!first) return;
    const beat = driveFilm(this.#state, first.leg, this.#way).beats.at(-1);
    if (!beat) {
      this.#asked.shift();
      first.done(null);
      return;
    }
    if (this.#here !== beat.place) {
      this.#prepare(beat.place);
      if (!this.#ground.step(6)) return;
    }
    if (this.#shown.place !== beat.place || this.#shown.hour !== beat.hour) {
      this.#settle(beat);
      return;
    }
    if (beat.key !== this.#beat.key || beat.leg !== this.#beat.leg) this.#settle(beat);
    this.#pose(beat, 0.5);
    const which = this.#shades.shift();
    if (which !== undefined) {
      this.#ground.shade(gl, this.#scene, [which]);
      return;
    }
    this.#dust.mesh.visible = false;
    this.#asked.shift();
    this.#take(gl, beat, first.done);
  }

  #take(gl: WebGLRenderer, beat: DriveBeat, done: (url: string | null) => void): void {
    const { width, height } = DRIVE_PHOTO;
    const camera = this.#camera;
    const before = camera.aspect;
    if (camera.view) camera.clearViewOffset();
    camera.aspect = width / height;
    this.#lay(beat);
    this.#pose(beat, 0.5);
    this.#focus();
    const paper = this.#sheet();
    gl.setRenderTarget(paper);
    gl.clear();
    gl.toneMappingExposure = this.#bright;
    this.#aimSky();
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, camera);
    gl.setRenderTarget(null);
    camera.aspect = before;
    const [w, h] = [paper.width, paper.height];
    const dots = new Uint8Array(w * h * 4);
    gl.readRenderTargetPixelsAsync(paper, 0, 0, w, h, dots)
      .then(() => print(dots, w, h))
      .then(done)
      .catch((error: unknown) => {
        console.error(error);
        done(null);
      });
  }

  /**
   * Works off all wishes for pictures while nothing is shown: for an album that covers the screen, or
   * without a film. As soon as the scene is drawn again it does that itself.
   */
  async develop(gl: WebGLRenderer): Promise<void> {
    let drawn = this.#drawn;
    while (this.#asked.length > 0 && !this.#gone) {
      await new Promise(requestAnimationFrame);
      if (drawn === this.#drawn && !this.#gone) {
        this.#open = 0;
        this.#visit(gl);
      }
      drawn = this.#drawn;
    }
  }
  #drawn = 0;
  #gone = false;

  dispose(): void {
    this.#gone = true;
    if (DriveScene.live === this) DriveScene.live = null;
    for (const { done } of this.#asked.splice(0)) done(null);
    this.#ground.dispose();
    this.#tracks.dispose();
    this.#heaps.dispose();
    this.#finds.dispose();
    this.#dust.dispose();
    this.#veils.dispose();
    this.#devil.dispose();
    this.#rover.dispose();
    this.#paint.dispose();
    this.#paper?.dispose();
    this.#scene.environment?.dispose();
    this.#sun.shadow.dispose();
    this.#shield.traverse((one) => {
      if (one instanceof Mesh) (one as Mesh).geometry.dispose();
    });
  }
}

/** Every picture is made once for as long as the page is open. */
const taken = new Map<string, Promise<string | null>>();
/** The same plan, the same orders: the same picture. */
export const nameOf = ({ plan, legs }: Pick<DriveState, 'plan' | 'legs'>, leg: number): string =>
  [
    plan.site,
    plan.dice.slice(0, 3).join(),
    plan.design.name,
    ...legs.slice(0, leg + 1).map(({ key }) => key),
  ].join(' ');
export const knownPhoto = (state: DriveState, leg: number) => taken.get(nameOf(state, leg));

/** From the dots of the chip, which begin below, to a small file. */
async function print(dots: Uint8Array, w: number, h: number): Promise<string | null> {
  const { width, height } = DRIVE_PHOTO;
  const line = w * 4;
  const turned = new Uint8ClampedArray(dots.length);
  for (let y = 0; y < h; y++)
    turned.set(dots.subarray(y * line, (y + 1) * line), (h - 1 - y) * line);
  for (let i = 3; i < turned.length; i += 4) turned[i] = 255;
  const large = await createImageBitmap(new ImageData(turned, w, h), {
    resizeWidth: width,
    resizeHeight: height,
    resizeQuality: 'high',
  });
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  canvas.getContext('2d')?.drawImage(large, 0, 0);
  large.close();
  return canvas.toDataURL('image/webp', 0.82);
}

const UP = new Vector3(0, 1, 0);
const HOLE = new Vector3();
const SUN = new Color(1, 0.955, 0.89);
const LATE = new Color(0.98, 0.93, 0.92);
const SKY = new Color(0.95, 0.66, 0.43);
const BLUE = new Color(0.62, 0.64, 0.78);
const SOIL = new Color(0.62, 0.33, 0.18);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** How high the Sun stands, and from where it shines, rad. 0 is from where the river comes. */
function sunAt(hour: number): { up: number; from: number } {
  const day = (hour - 6) / 12;
  return { up: Math.asin(0.695 * Math.sin(Math.PI * day)), from: 0.25 + day * (Math.PI - 0.5) };
}

/** What metal mirrors here: a dusty sky over red ground. */
function mirror(gl: WebGLRenderer): Texture {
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

/** The head looks at one place for a while, and then somewhere else, as eyes do. */
const looksTo = (n: number) => Math.sin(n * 2.4) * 0.9 + 0.35 * Math.sin(n * 5.1);
function glance(t: number): number {
  const [i, f] = [Math.floor(t), t - Math.floor(t)];
  return looksTo(i) + (looksTo(i + 1) - looksTo(i)) * smooth(0.72, 1, f);
}
