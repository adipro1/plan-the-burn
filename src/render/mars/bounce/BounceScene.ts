import {
  type BufferGeometry,
  Color,
  Euler,
  Group,
  Matrix4,
  Mesh,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { type BouncePlan, bounceAt } from '../../../game/company/mars/bounce.ts';
import { ARRIVES, MARS_GRAVITY, marsAt } from '../../../sim/mars/entry.ts';
import type { Screen } from '../../land/Screen.ts';
import { Canopy } from '../../land/own/home/Canopy.ts';
import { Ground } from '../../moon/Ground.ts';
import type { Livery } from '../../rocket/looks.ts';
import { air, ground as marks } from '../air.ts';
import { MARS_PLACES, MarsLand } from '../heights.ts';
import { marsSurface } from '../surface.ts';
import { mix, smooth } from '../voyage/Reel.ts';
import { SpaceFilm, type SpaceKit, spaceKit } from '../voyage/SpaceFilm.ts';
import { HitDust } from './HitDust.ts';
import { Bags, type Parcel, buildParcel, buildShell } from './craft.ts';
import { groundMirror } from './mirror.ts';
import { type BounceBeat, type BounceFilm, type BounceShot, bounceFilm } from './schedule.ts';

/** What the page reads for every picture, never through React. */
export interface BounceNow {
  beat: BounceBeat;
  /** m over the ground, and m/s. */
  height: number;
  speed: number;
  /** How often it has touched the ground, and how hard the last time, 0 to 1. */
  hits: number;
  hard: number;
  /** How many of the four bags are full. */
  bags: number;
}

const FULL = Math.PI * 2;
/** The parcel hangs so far below its shell, m. */
const ROPE = 6;
/** The middle of the closed parcel over its foot, for the scout, m. */
const MIDDLE = 0.4;
/** From one bag to the next while they blow up, s. */
const NEXT = 0.32;
/** m/s of a first hop that raises the most dust. */
const HARDEST = 14;
const SUN = new Color(1, 0.955, 0.89);
const SKY = new Color(0.95, 0.66, 0.43);
const SOIL = new Color(0.62, 0.33, 0.18);
const GLOBE = new Euler(0.1, 2.35, 0.12);
const HANGS: ReadonlySet<BounceBeat> = new Set(['hangs', 'puffs', 'hits']);
const LIES: ReadonlySet<BounceBeat> = new Set(['shrinks', 'opens', 'rises']);
/** It lies against a stone on this side, and leans away from it. */
const LEANS = new Vector3(-1, 0, 1).normalize();

/** The small landing: a ball of bags that bounces over Mars, and what comes out of it. */
export class BounceScene extends SpaceFilm<BounceBeat> {
  readonly now: BounceNow = { beat: 'near', height: 0, speed: 0, hits: 0, hard: 0, bags: 0 };
  readonly #ground = new Ground(marsSurface, marks);
  readonly #parcel: Parcel;
  readonly #bags: Bags;
  readonly #shell: Group;
  readonly #ropes: Group;
  readonly #canopy: Canopy;
  readonly #dust: HitDust;
  readonly #mirror: Texture;
  readonly #space: Texture;
  /** Holds the bags and the parcel. Its middle is that of the ball. */
  readonly #squash = new Group();
  readonly #tumble = new Group();
  readonly #ball = new Vector3();
  readonly #eye = new Vector3();
  readonly #look = new Vector3();
  #film: BounceFilm | null = null;
  #plan: BouncePlan | null = null;
  /** The ground on the screen and the one that is made behind it, by their names. */
  #place = '';
  #making = '';
  #shades: number[] = [];
  /** Dust goes on while the player thinks: seconds of the film that were spent waiting. */
  #waited = 0;
  #before = 0;
  #covered = false;
  #raised = 0;

  private constructor(gl: WebGLRenderer, kit: SpaceKit, rover: boolean) {
    super(kit, rover ? 'small-rover' : 'lander');
    const { yard } = kit;
    this.#parcel = buildParcel(yard, rover);
    this.#bags = new Bags(yard, this.#parcel);
    this.#shell = buildShell(yard, 1.12 * this.#parcel.large);
    this.#ropes = yard.make((s) => {
      for (const x of [-0.3, 0, 0.3]) s.bar('dull', [x * 0.3, 0, 0], [x, ROPE, x * 0.6], 0.012, 8);
    }, 0.02);
    // The same cloth as in the calculation.
    this.#canopy = new Canopy(Math.sqrt((rover ? 375 : 135) / Math.PI), yard.livery.accent);
    this.#dust = new HitDust(kit.noise);
    this.#mirror = groundMirror(gl);
    this.#space = kit.mirror;
    this.#tumble.add(this.#parcel.object, this.#bags.mesh, this.#bags.cloth);
    this.#squash.add(this.#tumble);
    this.scene.add(
      this.#ground.group,
      this.#squash,
      this.#shell,
      this.#ropes,
      this.#canopy.group,
      this.#dust.mesh,
    );
  }
  static async make(
    gl: WebGLRenderer,
    noise: Texture,
    livery: Livery,
    rover: boolean,
  ): Promise<BounceScene> {
    return new BounceScene(gl, await spaceKit(gl, noise, livery), rover);
  }

  get film(): BounceFilm | null {
    return this.#film;
  }
  /** A card covers the lower part of the picture, so everything moves up. */
  cover(on: boolean): void {
    this.#covered = on;
  }
  /** Begins. With answers from before, it goes on after the last one. */
  start(plan: BouncePlan, choices: readonly string[]): void {
    this.#plan = plan;
    this.choose(choices);
    this.reel.seconds = choices.length > 0 ? bounceFilm(plan, choices.slice(0, -1)).asks : 0;
  }
  choose(choices: readonly string[]): void {
    if (!this.#plan) return;
    this.#film = bounceFilm(this.#plan, choices);
    this.reel.set(this.#film.shots, this.#film.asks);
    this.#ahead();
  }

  #shot(): BounceShot | null {
    const { seconds } = this.reel;
    const { shots = [] } = this.#film ?? {};
    return shots.findLast(({ start }) => start <= seconds) ?? shots[0] ?? null;
  }
  #name(around: number): string {
    return `${this.#film?.flight.site ?? ''} ${around.toFixed(2)}`;
  }
  /** Begins with the ground that comes after this one, so that no cut has to wait for it. */
  #ahead(): void {
    const { shots = [] } = this.#film ?? {};
    const { seconds } = this.reel;
    const next = shots.find(
      ({ key, start, lasts, around }) =>
        key !== 'near' && start + lasts > seconds && this.#name(around) !== this.#place,
    );
    if (next) this.#prepare(next.around);
  }
  #prepare(around: number): void {
    const name = this.#name(around);
    const { site } = this.#film?.flight ?? {};
    if (!site || name === this.#making) return;
    this.#making = name;
    this.#ground.prepare(new MarsLand(site, []), { x: around, z: 0 }, 0);
  }
  #settle({ key, around }: BounceShot): void {
    const name = this.#name(around);
    if (this.#place !== name) {
      this.#prepare(around);
      this.#ground.show();
      [this.#place, this.#making] = [name, this.#place];
      this.#shades = [0, 1, 2];
      this.#ahead();
      this.#stone = -1;
    }
    const { story = 'soft', tilt = 0 } = this.#film?.flight.end ?? {};
    const leans = LIES.has(key) && (story === 'tilted' || story === 'stuck');
    // As large as the gap that it has to fill under the raised side.
    const stone = leans
      ? (0.62 * this.#parcel.large + 1.34) * 1.12 * Math.sin((tilt * Math.PI) / 180)
      : 0;
    if (stone === this.#stone) return;
    this.#stone = stone;
    this.#ground.foot(stone);
    if (!this.#shades.includes(0)) this.#shades.push(0);
  }
  #stone = 0;
  /** Whether the empty bags already lie on this ground. */
  #laid = false;
  protected paint(gl: WebGLRenderer, screen: Screen): void {
    const shot = this.#shot();
    const film = this.#film;
    if (!shot || !film) return;
    const { clock, seconds } = this.reel;
    const passed = clock - this.#before;
    this.#before = clock;
    if (seconds >= film.asks) this.#waited += passed;
    const towards = this.#covered ? 1 : -1;
    this.#raised = Math.min(1, Math.max(0, this.#raised + towards * passed * 2.2));
    const share = Math.min(1, Math.max(0, seconds - shot.start) / shot.lasts);
    const space = shot.key === 'near';
    this.now.beat = shot.key;
    this.camera.clearViewOffset();
    if (space) this.#near(share);
    else {
      this.#settle(shot);
      this.#pose(film, shot, share);
      this.#aim(film, shot, share);
    }
    this.ship.object.visible = space;
    this.#ground.group.visible = this.#squash.visible = !space;
    this.scene.environment = space ? this.#space : this.#mirror;
    // A question covers the lower part.
    const { camera } = this;
    const eased = smooth(0, 1, this.#raised);
    if (eased > 0) {
      camera.fov *= 1 + 0.2 * eased;
      camera.setViewOffset(camera.aspect, 1, 0, 0.17 * eased, camera.aspect, 1);
    }
    const shade = space ? undefined : this.#shades.shift();
    if (shade !== undefined) this.#ground.shade(gl, this.scene, [shade]);
    if (!space) {
      const { x, y, z } = camera.position;
      const high = Math.max(0, y - this.#ground.heightAt(x, z));
      air.high.value = high;
      camera.near = Math.min(3, Math.max(0.08, high * 0.05));
      camera.far = 420000;
      this.sky.toMars.set(0, -3389.5 - high / 1000, 0);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (!space) this.#ground.look(camera);
    screen.begin(gl, space);
    gl.toneMappingExposure = space ? 0.62 : 0.55;
    this.sky.draw(gl, camera, space ? this.now.height / 1000 : air.high.value / 1000, space);
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, camera);
    screen.end(gl);
    // What is left of a picture's time goes into the next ground.
    this.#ground.step(3.5);
  }

  /** The last days before the arrival. */
  #near(share: number): void {
    const { camera, ship } = this;
    const far = 26000 * (1 - share) ** 2 + 5200;
    const s = smooth(0, 1, share);
    this.#shell.visible = this.#ropes.visible = this.#dust.mesh.visible = false;
    this.#canopy.group.visible = false;
    ship.object.rotation.set(0.12 * Math.sin(this.reel.clock * 0.4), 0.2, -0.1);
    ship.fire(0, 0);
    this.shine(this.#eye.set(-0.74, 0.41, 0.53), SUN, 9);
    this.light.position.set(0, 1, 0);
    this.light.color.copy(SKY).multiplyScalar(0.2);
    this.light.groundColor.copy(SOIL).multiplyScalar(0.4);
    this.scene.environmentIntensity = 0.2;
    camera.up.set(0, 1, 0);
    camera.position
      .set(mix(-1.75, -1.5, s), mix(0.68, 0.58, s), mix(1.2, 1.08, s))
      .multiplyScalar(ship.far);
    camera.lookAt(0.6 * ship.far, mix(0.1, -0.04, s) * ship.far, -0.36 * ship.far);
    camera.fov = 42;
    camera.near = 0.2;
    camera.far = 4000;
    this.sky.toMars
      .set(0.86, -0.13, -0.5)
      .normalize()
      .multiplyScalar(3389.5 + far);
    this.sky.turn.setFromMatrix4(TURN.makeRotationFromEuler(GLOBE));
    Object.assign(this.now, { height: far * 1000, speed: ARRIVES, hits: 0, bags: 0 });
  }

  /** The ball where the calculation has it, over the ground as it is. */
  #pose({ flight }: BounceFilm, shot: BounceShot, share: number): void {
    const { path, times, hops, end } = flight;
    const { key, from, to, around } = shot;
    const { clock } = this.reel;
    const R = this.#parcel.ball;
    const t = mix(from, to, key === 'rolls' ? Math.min(1, share * 1.06) : share);
    const over = t - times.touch;
    const down = over >= 0;
    const height = (x: number) => this.#ground.heightAt(x - around, 0);
    const lies = LIES.has(key);

    // Where it is.
    const ball = this.#ball;
    if (down) {
      const { x, h } = bounceAt(flight, over);
      // From the ground of one contact to that of the next.
      let [a, b, s] = [x, x, 0];
      let start = 0;
      for (const hop of hops) {
        if (over >= hop.t && over < hop.t + hop.lasts)
          [a, b, s] = [start, start + hop.far, (over - hop.t) / hop.lasts];
        start += hop.far;
      }
      ball.set(x - around, Math.max(mix(height(a), height(b), s) + h, height(x)), 0);
      const then = bounceAt(flight, over + 0.04);
      this.now.height = h;
      this.now.speed = lies ? 0 : Math.hypot(then.x - x, then.h - h) / 0.04;
    } else {
      const m = marsAt(path, t);
      // Before the last question nobody knows where it touches the ground: it hangs over the middle.
      const goal = times.touch < Infinity ? marsAt(path, times.touch).x : (path.at(-1)?.x ?? m.x);
      const x = m.x - goal;
      ball.set(x - around, m.h + height(0), 0);
      this.now.height = m.h;
      this.now.speed = Math.hypot(m.vx, m.vh);
    }
    ball.y += R;

    // The last contacts, for the dust, the sound and the wobble.
    const hits = [];
    let count = 0;
    let since = 1e9;
    let strong = 0;
    if (down) {
      let x = 0;
      for (const hop of hops) {
        if (hop.t > over) break;
        count += 1;
        since = over - hop.t;
        strong = Math.min(1, (hop.lasts * MARS_GRAVITY) / 2 / HARDEST);
        hits.unshift({ x: x - around, y: height(x), z: 0, at: hop.t, strong });
        x += hop.far;
      }
    }
    const lost = end?.outcome === 'lost';
    if (key === 'gone')
      hits.unshift({ x: ball.x, y: ball.y - R, z: 0, at: to - 7 - times.touch, strong: 1 });
    this.#dust.set(over + this.#waited, hits);
    if (!down) this.#waited = 0;
    this.now.hits = count;
    this.now.hard = strong;

    // The bags: one after the other they are full, and at the end they are empty again.
    const film = this.reel.seconds - shot.start;
    const torn = end?.story === 'torn' || lost;
    let bags = 0;
    const full = [0, 1, 2, 3].map((i) => {
      if (key === 'hangs') return 0;
      if (key === 'puffs') {
        const s = Math.max(0, film - 0.25 - i * NEXT) / 0.42;
        if (s > 0) bags += 1;
        return s <= 0 ? 0 : 1 - Math.exp(-s * 4.5) * Math.cos(s * 7);
      }
      bags = 4;
      if (torn && down && (lost || i === 1)) return Math.max(0.12, Math.exp(-over * 5));
      if (key === 'shrinks') return 1 - smooth(0.06 + i * 0.14, 0.5 + i * 0.14, share);
      return lies ? 0 : 1;
    });
    this.now.bags = bags;
    const flat = key === 'shrinks' ? smooth(0.2, 0.98, share) : lies || key === 'gone' ? 1 : 0;
    const wobble = Math.exp(-since * 2.6) * strong;
    const puffs = key === 'puffs' ? 0.35 * Math.exp(-((film - 0.25) % NEXT) * 8) : 0;
    const slack = key === 'shrinks' ? 0.3 * (1 - flat) : torn && down && !lies ? 0.5 : 0;
    if (flat > 0.4 && !this.#laid) {
      const under = ball.y - R;
      this.#bags.settle((u, v) => this.#ground.heightAt(ball.x + u, ball.z + v) - under);
    }
    this.#laid = flat > 0.4;
    this.#bags.set(full, flat, Math.max(wobble, puffs, slack), clock, lies || key === 'gone');

    // Squashed by the ground, then long, then a ball again.
    const flatter = 1 - 0.36 * strong * Math.exp(-since * 4.2) * Math.cos(since * 17);
    this.#squash.scale.set(1 / Math.sqrt(flatter), flatter, 1 / Math.sqrt(flatter));
    this.#squash.position.set(ball.x, ball.y - R * (1 - flatter), ball.z);

    // It tumbles as it rolls, and comes to lie the right way up.
    const last = hops.reduce((sum, { far }) => sum + far, 0);
    const x = ball.x + around;
    const rolls = Math.max(0, (flight.roll?.far ?? 2) - 2);
    const round = Math.max(rolls > 0 ? 1 : 0, Math.round(rolls / R / FULL)) * FULL;
    const rolled = flight.roll && x > last ? (x - last) / flight.roll.far : 0;
    const angle = x <= last ? (last - x + 2) / R : mix(2 / R, -round, rolled);
    const turns = down && !lies && key !== 'gone';
    const sways = 0.07 * Math.sin(clock * 1.3) + 0.03 * Math.sin(clock * 2.9);
    // In the air before the first contact it only swings.
    this.#tumble.rotation.set(
      turns ? 0.5 * Math.sin(x * 0.05) * smooth(0, 12, last - x) : sways * 0.6,
      turns ? 0.8 * Math.sin(x * 0.035) * smooth(0, 12, last - x) : 0,
      turns ? angle * smooth(0, 0.5, over) : down ? 0 : sways,
    );
    const { large, object } = this.#parcel;
    const falls = lies ? flat : key === 'gone' ? 0.62 : 0;
    object.position.y = mix(-MIDDLE * large, -R + 0.03 + 0.07 * large, falls);
    const tilt = lies ? (((end?.tilt ?? 0) * Math.PI) / 180) * smooth(0.3, 1, flat) : 0;
    // One that is lost lies on its side.
    object.quaternion.setFromAxisAngle(LEANS, key === 'gone' ? 1.95 : tilt);
    object.position.y += Math.sin(tilt) * 0.62 * large;
    this.#parcel.petals(
      key === 'opens' ? share * 1.05 : key === 'rises' ? 1 : key === 'gone' ? 0.3 : 0,
    );
    this.#parcel.rise(key === 'rises' ? this.#rises(share) : 0, clock);

    this.#hang(t, times.cut, HANGS.has(key));
    this.#light(ball);
  }
  /** One that lies badly gets less far: its mast comes up, but a rover stays on its petal. */
  #rises(share: number): number {
    const { plan, end } = this.#film?.flight ?? {};
    const most = plan?.rover && end?.outcome === 'partial' ? 0.62 : 1;
    return Math.min(most, share * 1.12);
  }

  /** Shell and parachute over it. After they have let go, the wind takes them. */
  #hang(t: number, cut: number, there: boolean): void {
    const { group } = this.#canopy;
    this.#shell.visible = group.visible = there;
    const loose = Math.max(0, t - cut);
    this.#ropes.visible = there && loose === 0;
    if (!there) return;
    const { clock } = this.reel;
    const { x, y, z } = this.#ball;
    const lean = 0.05 * Math.sin(clock * 0.8);
    // While it falls away below them, they stay behind.
    const up = loose * 6 + 3 * loose ** 2;
    const aside = -2.4 * loose - 1.1 * loose ** 2;
    this.#ropes.position.set(x, y, z);
    this.#ropes.rotation.z = lean;
    this.#shell.position.set(x - Math.sin(lean) * ROPE + aside, y + ROPE * Math.cos(lean) + up, z);
    this.#shell.rotation.set(0, 0, lean + loose * 0.12);
    const lid = 1.12 * this.#parcel.large * 1.24;
    group.position.copy(this.#shell.position);
    group.position.y += lid;
    group.rotation.set(0.03 * Math.sin(clock * 0.6), clock * 0.06, lean * 0.7 + loose * 0.1);
    this.#canopy.set(loose > 0 ? Math.max(0.55, 1 - loose * 0.2) : 1, 0, 0, clock);
  }

  #light(ball: Vector3): void {
    const place = MARS_PLACES[this.#film?.flight.site ?? 'plain'];
    const up = (place.sun * Math.PI) / 180;
    const from = marks.sun.value.set(
      -Math.cos(up) * Math.cos(place.from),
      Math.sin(up),
      Math.cos(up) * Math.sin(place.from),
    );
    air.sand.value = place.sand;
    this.sun.color.copy(SUN).multiplyScalar(7.1);
    this.light.position.set(0, 1, 0);
    this.light.color.copy(SKY).multiplyScalar(1.85);
    this.light.groundColor.copy(SOIL).multiplyScalar(1.2);
    this.scene.environmentIntensity = 1.15;
    // The finest shadow: around it, and wide enough for the shell while that is near.
    const { shadow, target, position } = this.sun;
    const { ball: R } = this.#parcel;
    const wide = LIES.has(this.now.beat) ? R * 2.1 : this.now.beat === 'puffs' ? R * 3 : R * 5;
    target.position.copy(ball);
    target.updateMatrixWorld();
    position.copy(from).multiplyScalar(40).add(ball);
    const box = shadow.camera;
    box.left = box.bottom = -wide;
    box.right = box.top = wide;
    box.near = 4;
    // The shadow lies far ahead while it is high.
    box.far = 60 + Math.min(140, Math.max(0, this.now.height) / Math.max(0.12, from.y));
    box.updateProjectionMatrix();
    shadow.normalBias = 0.014;
    shadow.bias = -0.02 / (box.far - box.near);
  }

  /** Past the stone that it leans on, which would hide it. */
  get #round(): number {
    return this.#stone > 0 ? 1.1 : 0;
  }
  #aim({ flight }: BounceFilm, { key, around }: BounceShot, share: number): void {
    const { camera } = this;
    const [ball, eye, look] = [this.#ball, this.#eye, this.#look];
    const R = this.#parcel.ball;
    const s = smooth(0, 1, share);
    const small = this.#parcel.large;
    const stand = (x: number, z: number, high: number) =>
      eye.set(x, this.#ground.heightAt(x, z) + high, z);
    let fov = 42;
    switch (key) {
      case 'hangs': {
        // The whole parachute first, then the parcel that hangs from it.
        const away = mix(9 * R, 3.6 * R, s);
        eye.set(ball.x - away * 0.75, ball.y + mix(2.4 * R, 1.9 * R, s), ball.z + away);
        look.set(ball.x + mix(5, 1.5, s), ball.y + mix(4.4 * R, 0.4 * R, s), ball.z - 2);
        fov = mix(62, 46, s);
        break;
      }
      case 'puffs':
        eye.set(ball.x - 3 * R, ball.y + 1.5 * R, ball.z + 3.7 * R);
        look.set(ball.x + 0.4, ball.y - 0.1 * R, ball.z);
        fov = mix(44, 48, s);
        break;
      case 'hits': {
        // From the ground. It is near when it hits, and then the lens has to follow it.
        // The horizon stays in the picture, or nobody could see how high it jumps.
        stand(-around + 6 + 3 * R, 8.5 * R, 1.5);
        eye.x += 0.62 * Math.max(0, ball.x + around);
        const far = Math.hypot(eye.x - ball.x, eye.z - ball.z);
        const top = Math.atan((ball.y + 1.8 * R - eye.y) / far);
        const low = -0.16;
        const middle = (Math.max(top, 0.3) + low) / 2;
        look.set(ball.x, eye.y + Math.tan(middle) * far, ball.z);
        fov = Math.max(30, ((Math.max(top, 0.3) - low) * 180) / Math.PI);
        break;
      }
      case 'bounces': {
        // Beside it, as from a car that drives along.
        stand(ball.x + mix(-5, 6, s) * (R / 1.75), 8.6 * R, 2.4);
        eye.y = Math.max(eye.y, mix(eye.y, ball.y, 0.45));
        look.set(ball.x + 1.5, ball.y - 0.6, ball.z);
        fov = 40;
        break;
      }
      case 'hops':
      case 'rolls': {
        // It comes towards us, smaller and smaller hops, and stops in front of the lens.
        const { hops, roll } = flight;
        const ends = hops.reduce((sum, { far }) => sum + far, 0) + (roll?.far ?? 2) - around;
        const long = key === 'rolls' && (roll?.far ?? 0) > 3;
        stand((long ? ends : 0) + 4.2 * R, 2.3 * R, 1.25);
        look.set(ball.x, ball.y - 0.1 * R, ball.z);
        const far = eye.distanceTo(ball);
        fov = Math.min(44, Math.max(20, (Math.atan((R * 3) / far) * 360) / Math.PI));
        break;
      }
      case 'gone':
        stand(ball.x + 4 * R, 3.8 * R, 1.8);
        look.set(ball.x, ball.y - 0.5 * R, ball.z);
        fov = mix(44, 38, s);
        break;
      case 'shrinks':
        stand(ball.x + mix(3.4, 3, s) * R, 2.5 * R, 1.5);
        look.set(ball.x, ball.y - mix(0.1, 0.65, s) * R, 0);
        fov = 42;
        break;
      case 'opens': {
        const turn = mix(0.62, 0.95, s) + this.#round;
        const far = 4.1 * small;
        stand(ball.x + Math.cos(turn) * far, Math.sin(turn) * far, 1.7 * small);
        look.set(ball.x, ball.y - R + 0.45 * small, 0);
        fov = 42;
        break;
      }
      case 'rises': {
        // Low in front of it, so that it looks at us.
        const turn = mix(0.98, 1.2, s) + this.#round;
        const far = mix(3.7, 3.3, s) * small;
        const rover = flight.plan.rover;
        stand(ball.x + Math.cos(turn) * far, Math.sin(turn) * far, rover ? 0.95 : 1.05);
        look.set(ball.x, ball.y - R + (rover ? 0.55 : mix(0.55, 0.95, s)), rover ? 0.3 : 0);
        fov = 42;
        break;
      }
      default:
    }
    // Never inside of a dune.
    eye.y = Math.max(eye.y, this.#ground.heightAt(eye.x, eye.z) + 0.5);
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    camera.fov = fov;
    if (this.now.hits > 0 && !LIES.has(key)) {
      // The ground shakes a little where we stand.
      const shake = this.now.hard * 0.004 * (this.#squash.scale.x - 1);
      camera.rotateX(shake * Math.sin(this.reel.clock * 61));
    }
  }

  override rehearse(gl: WebGLRenderer, screen: Screen): void {
    const plan: BouncePlan = {
      dice: [0.5, 0.5, 0.2, 0.9, 0.5, 0.9, 0.9, 0.2, 0.2, 0.9, 0.2, 0.5, 0.5, 0.5],
      rover: false,
      known: { orbiter: false, air: false },
    };
    const all = new Map<BufferGeometry, number>();
    this.claim();
    this.start(plan, ['plain', 'low', 'stop']);
    this.scene.traverse((one) => {
      if (!(one instanceof Mesh)) return;
      const shape = one.geometry as BufferGeometry;
      if (!all.has(shape)) all.set(shape, shape.drawRange.count);
      shape.drawRange.count = 3;
    });
    // The ball of Mars, the parachute, the dust, and the open parcel.
    for (const key of ['near', 'hangs', 'hits', 'rises'] as const) {
      const shot = this.#film?.shots.find((one) => one.key === key);
      if (!shot) continue;
      // One ground is enough for all of them.
      this.#place = this.#name(shot.around);
      if (key === 'hangs') this.#place = '';
      this.reel.seconds = shot.start + shot.lasts * 0.4;
      this.paint(gl, screen);
      this.#ground.shade(gl, this.scene);
      // Right after those shadows the renderer counts no lights, so the next picture is another one.
      this.#shades = [];
      this.paint(gl, screen);
      this.paint(gl, screen);
    }
    all.forEach((count, shape) => (shape.drawRange.count = count));
    gl.setRenderTarget(null);
    this.#place = this.#making = '';
    this.#waited = this.#before = this.#stone = 0;
    this.#laid = false;
    this.#plan = this.#film = null;
    this.reel.seconds = this.reel.clock = 0;
  }

  override dispose(): void {
    this.#ground.dispose();
    this.#dust.dispose();
    this.#mirror.dispose();
    this.#bags.mesh.dispose();
    super.dispose();
  }
}

const TURN = new Matrix4();
