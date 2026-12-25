import {
  Box3,
  BufferGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  type PerspectiveCamera,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { BuiltRocket } from '../../../game/company/rocket/hangar.ts';
import type { RocketModel } from '../../rocket/buildRocket.ts';
import type { Livery } from '../../rocket/looks.ts';
import { Blast, MOST_CLOUDS } from '../Blast.ts';
import { Flame } from '../Flame.ts';
import { createGlare } from '../Launcher.ts';
import type { LaunchView } from '../LaunchView.ts';
import { type Act, LifePeople, type Somebody } from '../LifePeople.ts';
import { type Puff, Puffs } from '../Puffs.ts';
import { MOVING_LAYER, type World } from '../World.ts';
import { outdoor } from '../outdoor.ts';
import { type OwnPad, shades } from './OwnPad.ts';
import { BENCH, BUNKER, BUTTON, buttonKit, capKit, handKit, holderKit } from './TestStand.ts';
import {
  COUGHS,
  type FiringBeat,
  type FiringFilm,
  type FiringMoment,
  RISES,
  firingFilm,
  firingMoment,
  skipFiring,
  thrustAt,
} from './firingPlan.ts';

const STEAM = 190;
/** Seconds that a ball of steam lives, and how many come in each. */
const STEAM_LIVES = 6.5;
const STEAM_RATE = STEAM / STEAM_LIVES;
const SMOKE = 110;
const SMOKE_LIVES = 9;
const SMOKE_RATE = SMOKE / SMOKE_LIVES;
const PUFFS = STEAM + SMOKE + MOST_CLOUDS;
/** More than the nozzles of one engine would let out: the hard firing asks for 110%. */
const HARD = 1.1;
/** The hand is down when the engines stop, and starts so long before, s. */
const REACH = 0.42;

/** Who sits in the bunker: m from its middle. */
const CREW: readonly (readonly [x: number, z: number])[] = [
  [-0.45, 0.2],
  [-1.3, -0.05],
  [1.95, 0.1],
];

const EYE = new Vector3();
const LOOK = new Vector3();
const PLACE = new Matrix4();
const ZERO = new Vector3();
const mix = (a: number, b: number, s: number) => a + (b - a) * s;
const ease = (s: number) => s * s * (3 - 2 * s);
const smooth = (from: number, to: number, x: number) =>
  ease(Math.min(1, Math.max(0, (x - from) / (to - from))));

interface Fire {
  readonly flame: Flame;
  /** Whether this one is in trouble. */
  readonly ill: boolean;
}

/** The first stage of the player's rocket is bolted down and fired. Everything follows from the plan. */
export class Firing {
  readonly #world: World;
  readonly #launch: LaunchView;
  readonly #pad: OwnPad;
  readonly #group = new Group();
  readonly #puffs: Puffs;
  readonly #pool: Puff[];
  /** The clouds of the bang in the small world of the stand. */
  readonly #clouds: Puff[];
  readonly #list: Puff[] = [];
  readonly #blast: Blast;
  readonly #glare = createGlare();
  readonly #people = new LifePeople(CREW.length);
  readonly #cap: Mesh;
  readonly #hand: Mesh;
  readonly #middle = new Vector3();
  #holder: Mesh | null = null;
  #rocket: RocketModel | null = null;
  /** The same stage after a bang. */
  #burnt: RocketModel | null = null;
  #fires: Fire[] = [];
  #jet: Flame | null = null;
  #ill = new Vector3();
  #wide = 0.6;
  #small = 0.3;
  #hard = false;
  #seen = '';
  film: FiringFilm | null = null;
  /** The share of the planned thrust in the picture that was drawn last, for the bar on the screen. */
  thrust = 0;

  constructor(
    world: World,
    launch: LaunchView,
    pad: OwnPad,
    pictures: ConstructorParameters<typeof Puffs>[1],
  ) {
    this.#world = world;
    this.#launch = launch;
    this.#pad = pad;
    const light = { sun: world.sunColor, sky: world.skyColor };
    this.#puffs = new Puffs(PUFFS, pictures, light);
    this.#blast = new Blast(light);
    // Nothing flies off a stage that is bolted down, so there is no second bang.
    this.#blast.single = true;
    this.#pool = Array.from({ length: STEAM + SMOKE }, (_, i) => blank(i));
    this.#clouds = Array.from({ length: MOST_CLOUDS }, (_, i) => blank(i));
    const button = buttonKit().mesh('red button');
    this.#cap = capKit().mesh('red button cap');
    this.#hand = handKit().mesh('hand');
    const desk = new Group();
    desk.position.set(...BUTTON);
    desk.add(button, this.#cap, this.#hand);
    this.#group.add(desk, this.#glare);
  }

  prepare(rocket: BuiltRocket, livery: Livery): FiringFilm | null {
    const last = rocket.firings?.at(-1);
    if (!last) return null;
    const film = firingFilm(last);
    this.film = film;
    this.#hard = last.how === 'hard';
    const pad = this.#pad;
    pad.filming = false;
    pad.showRocket(null);
    const model = pad.build(rocket.plan, livery);
    pad.filming = true;
    this.#rocket = model;
    this.#wide = pad.wide;
    this.#small = Math.min(0.3, 0.14 * Math.sqrt(pad.wide / 0.6));
    this.#middle.copy(pad.middle);
    this.#middle.x += BENCH.x;
    this.#middle.z += BENCH.z;
    this.#group.position.copy(this.#middle);
    // Balls that reach into the ground fade there, or the ground would cut them in a hard line.
    this.#puffs.setFloor(this.#middle.y - 0.2, 1.8);
    this.#bolt(model);
    if (film.end === 'exploded') {
      this.#burnt = pad.burnt(rocket.plan, livery);
      this.#bolt(this.#burnt);
    }
    this.#light(model, film.end === 'found');
    const engines = Math.max(0.5, -(lowest(model)?.at.y ?? -1));
    const [first] = rocket.plan.stages;
    this.#holder = holderKit(pad.wide, engines, engines + (first?.tank ?? 2)).mesh('own holder');
    this.#group.add(this.#holder);
    this.#group.traverse((part) => part.layers.enable(MOVING_LAYER));
    this.#world.scene.add(this.#group, this.#puffs.mesh, this.#blast.group, this.#people.group);
    const { group } = this.#blast;
    const k = this.#small;
    group.scale.setScalar(k);
    group.position.copy(this.#middle);
    this.#blast.flash = k * 0.7;
    this.#blast.set('fireball', AT.set(0, (BENCH.mount - 0.6) / k, 0), ZERO, 0);
    this.#seen = '';
    return film;
  }

  /** Everything goes back to where it was. */
  end(): void {
    const pad = this.#pad;
    this.#group.removeFromParent();
    this.#puffs.mesh.removeFromParent();
    this.#blast.group.removeFromParent();
    this.#people.group.removeFromParent();
    outdoor.fireColor.value.setRGB(0, 0, 0);
    if (this.#holder) {
      this.#holder.removeFromParent();
      this.#holder.geometry.dispose();
      this.#holder = null;
    }
    for (const flame of [...this.#fires.map((one) => one.flame), this.#jet]) {
      if (!flame) continue;
      flame.mesh.removeFromParent();
      flame.mesh.geometry.dispose();
      flame.mesh.material.dispose();
    }
    this.#fires = [];
    this.#jet = null;
    if (this.#rocket) {
      this.#rocket.removeFromParent();
      this.#rocket.traverse((part) => (part.visible = true));
      this.#rocket = null;
    }
    this.#burnt?.removeFromParent();
    this.#burnt?.dispose();
    this.#burnt = null;
    this.film = null;
    pad.filming = false;
    pad.showRocket(null);
    pad.changed = true;
    this.#world.openRoads(true);
    this.#world.showCrowds(true);
  }

  moment(seconds: number): FiringMoment | null {
    return this.film && firingMoment(this.film, seconds);
  }
  skipTo(seconds: number): number {
    return this.film ? skipFiring(this.film, seconds) : seconds;
  }

  /** Only the first stage hangs here. The nose and everything else stay in the hall. */
  #bolt(model: RocketModel): void {
    for (const { key, group } of model.pieces.values()) group.visible = key === 'stage-1';
    model.traverse((part) => (part.castShadow = shades(part)));
    model.visible = true;
    model.explode(0);
    model.rotation.set(0, 0.5, 0);
    model.position.set(0, BENCH.mount, 0);
    this.#group.add(model);
  }

  #light(model: RocketModel, faulty: boolean): void {
    const nozzles = model.nozzles.filter(({ piece }) => piece === 'stage-1');
    const holder = model.pieces.get('stage-1')?.group;
    const [first] = nozzles;
    if (!holder || !first) return;
    const wide = Math.max(...nozzles.map(({ at, r }) => Math.hypot(at.x, at.z) + r * 0.8));
    const add = (radius: number, x: number, y: number, z: number, ill: boolean) => {
      const flame = new Flame(this.#launch.noise, radius, false, 2.6);
      flame.mesh.position.set(x, y + 0.03, z);
      holder.add(flame.mesh);
      this.#fires.push({ flame, ill });
    };
    // The one in trouble is the one that the camera sees best.
    let ill = 0;
    let best = -Infinity;
    nozzles.forEach(({ at }, i) => {
      AT.copy(at).applyEuler(model.rotation);
      const near = AT.z - AT.x;
      if (near > best) [best, ill] = [near, i];
    });
    this.#ill
      .copy(nozzles[ill]?.at ?? ZERO)
      .add(holder.position)
      .applyEuler(model.rotation);
    this.#ill.y += BENCH.mount;
    if (this.#burnt) scorch(this.#burnt, ill);
    if (faulty || nozzles.length <= 3)
      nozzles.forEach(({ at, r }, i) => add(r * 0.92, at.x, at.y, at.z, faulty && i === ill));
    else add(wide, 0, first.at.y, 0, false);
    // The bucket turns the fire. It leaves along the ground, broader and a little weaker.
    const jet = new Flame(this.#launch.noise, Math.min(1.1, 0.26 + wide * 0.5), false, 2);
    jet.mesh.rotation.z = -Math.PI / 2;
    jet.mesh.position.set(1.1, BENCH.bucket, 0);
    this.#group.add(jet.mesh);
    this.#jet = jet;
  }

  draw(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    seconds: number,
    time: number,
    aspect: number,
  ): void {
    const { film } = this;
    const moment = this.moment(seconds);
    if (!film || !moment) return;
    const { beat, t, share } = moment;
    const rough = Math.sin(time * 47) * Math.sin(time * 19 + 1.3);
    const power = thrustAt(film, t, this.#hard ? HARD : 1, rough);
    this.thrust = power;
    const lost = film.end === 'exploded' ? t - film.at : -1;
    this.#swap(lost >= 0);
    this.#burn(power, film, t, time, beat);
    this.#press(film, t);
    this.#gather(beat);
    aim(beat, share, power * (this.#hard ? 1.35 : 1), lost, this.#wide);
    if (camera.view) camera.clearViewOffset();
    camera.position.copy(EYE).add(this.#middle);
    camera.up.set(0, 1, 0);
    camera.lookAt(LOOK.add(this.#middle));
    shake(camera, time);
    camera.fov = VIEW.fov;
    camera.aspect = aspect;
    camera.near = 0.12;
    camera.far = 700000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#bang(gl, camera, beat, lost, power);
    this.#smoke(camera, moment, film, lost, power);
    gl.toneMappingExposure = INSIDE.has(beat.key)
      ? 0.6
      : beat.key === 'again' && lost >= 0
        ? 0.32
        : 0.46;
    this.#launch.rest(camera);
    outdoor.clouds.value = 1;
    const world = this.#world;
    world.openRoads(false);
    world.showCrowds(false);
    this.#pad.update(time, 0.016, camera);
    world.setShadowPlace(this.#middle, 26, true);
    world.redrawShadows();
    world.update(gl, time, camera.position);
    gl.render(world.scene, camera);
    outdoor.fireColor.value.setRGB(0, 0, 0);
  }

  /** After a bang the stage still hangs there, black and without one of its engines. */
  #swap(burnt: boolean): void {
    if (this.#rocket) this.#rocket.visible = !burnt || !this.#burnt;
    if (this.#burnt) this.#burnt.visible = burnt;
  }

  #burn(power: number, film: FiringFilm, t: number, time: number, beat: FiringBeat): void {
    const hot = this.#hard ? 1.28 : 1;
    const floor = this.#middle.y + BENCH.bucket - 0.15;
    const trouble = film.end === 'found' && t > film.at - COUGHS;
    for (const { flame, ill } of this.#fires) {
      let own = Math.min(1.25, power * hot);
      if (trouble && ill) {
        const wild = Math.sin(time * 31) * Math.sin(time * 13.7);
        own *= Math.max(0.04, 0.34 + 0.6 * wild);
      }
      flame.set({ power: own, thin: 0, time }, floor);
    }
    // The fire needs a moment for the way through the bucket.
    const out = smooth(0.12, RISES, t) * power * hot;
    this.#jet?.set({ power: Math.min(1.3, out), thin: 0, time }, this.#middle.y + 0.02);
    const glare = this.#glare;
    glare.visible = power > 0.02 && beat.key !== 'button';
    if (glare.visible) {
      glare.position.set(-0.6, BENCH.mount - 1.9, 0);
      set(glare, 'power', power * hot * 0.24 * (0.94 + 0.06 * Math.sin(time * 47)));
      set(glare, 'size', 8 * (this.#wide / 0.6) ** 0.7);
      set(glare, 'least', 0.012);
    }
    outdoor.fireAt.value.copy(this.#middle);
    outdoor.fireAt.value.x -= 2.6;
    outdoor.fireAt.value.y += BENCH.mount - 2.4;
    outdoor.fireAt.value.z += 0.6;
    outdoor.fireColor.value
      .setRGB(1, 0.5, 0.2)
      .multiplyScalar(6.5 * (this.#wide / 0.6) * power * hot * (0.9 + 0.1 * Math.sin(time * 39)));
  }

  /** Somebody hits the red button. */
  #press(film: FiringFilm, t: number): void {
    const found = film.end === 'found';
    const s = found ? smooth(film.at - REACH, film.at - 0.04, t) : 0;
    const back = found ? smooth(film.at + 0.5, film.at + 1.1, t) * 0.25 : 0;
    const high = 0.34 * (1 - s ** 3) + 0.2 * back;
    this.#hand.visible = found;
    this.#hand.position.set(0.05 * (1 - s), 0.082 + high, 0.02 + 0.2 * (1 - s));
    this.#hand.rotation.x = -0.35 * (1 - s);
    this.#cap.position.y = -0.022 * (found && t >= film.at - 0.04 ? 1 : 0);
  }

  /** The people in the bunker. What they do changes only with the view. */
  #gather({ key }: FiringBeat): void {
    if (this.#seen === key) return;
    this.#seen = key;
    const act: Act = key === 'after' ? 'despair' : 'stand';
    const { x, y, z } = this.#middle;
    this.#people.show(
      INSIDE.has(key)
        ? CREW.slice(0, key === 'button' ? 2 : 3).map(([a, b], i): Somebody => ({
            at: [x + BUNKER.x + a, y, z + BUNKER.z + b],
            turn: Math.PI / 2 + (i - 1) * -0.12,
            act: i === 1 && key === 'after' ? 'stand' : act,
          }))
        : [],
    );
  }

  #bang(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    { key }: FiringBeat,
    lost: number,
    power: number,
  ): void {
    const k = this.#small;
    const shown = lost >= 0 && !LATER.has(key);
    const height = (gl.getRenderTarget()?.height ?? 720) * k;
    this.#blast.show(shown ? lost / Math.sqrt(k) : -1, camera.fov, height);
    const { fireAt, fireColor } = this.#puffs;
    if (!shown) {
      fireAt.copy(this.#middle);
      fireAt.x -= 3;
      fireAt.y += 1.4;
      fireColor.setRGB(1, 0.5, 0.2).multiplyScalar(8 * power);
      return;
    }
    const { middle, light, group } = this.#blast;
    fireAt.copy(middle).multiplyScalar(k).add(group.position);
    fireColor.copy(light).multiplyScalar(0.02 * k);
    outdoor.fireAt.value.copy(fireAt);
    outdoor.fireColor.value.copy(light).multiplyScalar(k * k * 0.5);
  }

  /** Steam out of the trench, black smoke from what went wrong, and the clouds of the bang. */
  #smoke(
    camera: PerspectiveCamera,
    { air, off, t, beat }: FiringMoment,
    film: FiringFilm,
    lost: number,
    power: number,
  ): void {
    const list = this.#list;
    list.length = 0;
    const { x, y, z } = this.#middle;
    const much = this.#hard ? 1.2 : 1;
    const wide = Math.sqrt(this.#wide / 0.6) * much;
    // The water runs a moment before the fire, and a while after it.
    const begins = -0.5;
    const newest = Math.floor((air - begins) * STEAM_RATE);
    for (let n = newest; n >= 0 && n > newest - STEAM; n--) {
      const born = begins + n / STEAM_RATE;
      if (born > off + 2.6) continue;
      const age = air - born;
      if (age > STEAM_LIVES) break;
      const puff = this.#pool[list.length];
      if (!puff) break;
      const own = (n * 0.618034) % 1;
      const other = (n * 0.754878) % 1;
      // Without fire the water only runs out of the trench as a little mist.
      const push = born < 0.1 ? 0.2 : born > off ? 0.36 : 1;
      const slow = (1 - Math.exp(-0.62 * age)) / 0.62;
      const speed = (9 + 8 * own) * push * much;
      const s = age / STEAM_LIVES;
      puff.x = x - 5.5 - 3.5 * other - speed * slow;
      puff.y = y + 0.7 + (0.5 + 1.5 * other) * slow * push + 0.16 * age * age;
      puff.z = z + (other - 0.5) * 2.4 + (own - 0.5) * 7 * slow * push + 0.3 * age;
      puff.size =
        (0.6 + 0.5 * own + (3.6 + 1.4 * other) * (1 - Math.exp(-age / 1.8)) * push) * wide;
      puff.turn = own * 6.3 + (own - 0.5) * age * 0.5;
      puff.cell = n % 4;
      puff.cover = 0.78 * (push < 1 ? 0.55 : 1) * Math.min(1, age * 5) * Math.min(1, (1 - s) * 2.2);
      puff.heat = push < 1 ? 0 : 0.5 * Math.exp(-age * 3.4) * Math.min(1, power + 0.2);
      puff.soot = 0;
      list.push(puff);
    }
    if (film.end !== 'clean') this.#soot(film, t, air, off, lost, wide);
    if (lost >= 0 && !LATER.has(beat.key)) {
      const { clouds, group } = this.#blast;
      const k = this.#small;
      for (let i = 0; i < clouds.length; i++) {
        const cloud = clouds[i];
        const puff = this.#clouds[i];
        if (!cloud || !puff) break;
        puff.x = group.position.x + cloud.x * k;
        puff.y = group.position.y + cloud.y * k;
        puff.z = group.position.z + cloud.z * k;
        puff.size = cloud.size * k;
        puff.turn = cloud.turn;
        puff.cell = cloud.cell;
        puff.cover = cloud.cover;
        puff.heat = cloud.heat;
        puff.soot = cloud.soot ?? 0;
        list.push(puff);
      }
    }
    this.#puffs.lightAbove.copy(this.#world.sunColor);
    this.#puffs.draw(list, camera);
  }
  /** Dark smoke rises from the engine that failed. */
  #soot(film: FiringFilm, t: number, air: number, off: number, lost: number, wide: number): void {
    const bad = film.end === 'exploded';
    const begins = bad ? 0.5 : -COUGHS;
    // Seconds since the engines stopped, in the time of the smoke.
    const now = t > film.at ? air - off : t - film.at;
    if (bad && lost < begins) return;
    const newest = Math.floor((now - begins) * SMOKE_RATE);
    const { x, y, z } = this.#middle;
    const list = this.#list;
    for (let n = newest, k = 0; n >= 0 && k < SMOKE; n--, k++) {
      const age = now - begins - n / SMOKE_RATE;
      if (age > SMOKE_LIVES) break;
      const puff = this.#pool[STEAM + k];
      if (!puff) break;
      const own = (n * 0.618034) % 1;
      const born = begins + n / SMOKE_RATE;
      const strong = bad ? Math.exp(-born / 14) : 0.5 * Math.exp(-Math.max(0, born) / 2.4);
      if (strong < 0.05) continue;
      const turn = n * 2.4;
      const s = age / SMOKE_LIVES;
      const out = 0.12 + 0.3 * age;
      // A burning engine blows its smoke down at first. Then the wind takes it.
      const down = !bad && born < 0 ? 1.5 * (1 - Math.exp(-age * 3)) : 0;
      puff.x = x + this.#ill.x - (bad ? 0.6 : 0) + Math.sin(turn) * out * 0.6 - 0.5 * age;
      puff.y = y + BENCH.mount - 0.2 - down + (bad ? 1.5 : 0.9) * age;
      puff.z = z + this.#ill.z + Math.cos(turn) * out * 0.6 + 0.12 * age;
      puff.size = (0.24 + 0.2 * own + (bad ? 0.62 : 0.3) * age) * wide;
      puff.turn = turn + age * (own - 0.5);
      puff.cell = n % 4;
      puff.cover = 0.85 * strong * Math.min(1, age * 5) * Math.min(1, (1 - s) * 1.6);
      puff.heat = (bad ? 0.55 : 0.4) * Math.exp(-age * 3) * strong;
      puff.soot = bad ? 0.9 : 0.62;
      list.push(puff);
    }
  }
}

const blank = (i: number): Puff => ({
  x: 0,
  y: 0,
  z: 0,
  size: 1,
  turn: 0,
  cell: i % 4,
  cover: 0,
  heat: 0,
  soot: 0,
  first: (i * 0.618) % 1,
});
const AT = new Vector3();
const INSIDE: ReadonlySet<string> = new Set(['watch', 'button', 'after']);
/** The clouds of the bang are gone by then, and only the engine smokes. */
const LATER: ReadonlySet<string> = new Set(['after', 'wreck']);
const VIEW = { fov: 40, shake: 0 };

/** A camera for every view, seen from the middle of the stand. */
function aim({ key }: FiringBeat, share: number, power: number, lost: number, half: number): void {
  const s = ease(share);
  const big = Math.sqrt(half / 0.6);
  VIEW.shake = 0;
  switch (key) {
    case 'watch':
      // Over the shoulders of the crew, through the slit.
      EYE.set(BUNKER.x + 0.5, 1.74, BUNKER.z + mix(2, 1.7, s));
      LOOK.set(-0.4, 4.3, 0);
      VIEW.fov = 50;
      break;
    case 'light':
      // Between the two front columns, just over the trench wall.
      EYE.set(mix(-3.1, -2.6, s) * big, 1.7, mix(9, 8.3, s));
      LOOK.set(-0.9, 4.3, 0);
      VIEW.fov = 42;
      VIEW.shake = 0.003 * power;
      break;
    case 'roar':
      EYE.set(mix(-19.5, -18, s), 2.7, mix(9.6, 8.8, s));
      LOOK.set(-3, 4.6, 0);
      VIEW.fov = 40;
      VIEW.shake = 0.0026 * power;
      break;
    case 'near':
      EYE.set(mix(-1.7, -1.3, s) * big, 3.3, mix(5.9, 5.2, s) * big);
      LOOK.set(-0.1, 4.9, 0);
      VIEW.fov = 42;
      VIEW.shake = 0.0055 * power;
      break;
    case 'cough':
      EYE.set(mix(-1.2, -1, s) * big, 3.6, mix(4.4, 4, s) * big);
      LOOK.set(-0.1, 4.7, 0);
      VIEW.fov = 42;
      VIEW.shake = 0.007;
      break;
    case 'button':
      // The hand in front, and the fire behind the glass.
      EYE.set(BUTTON[0] - 0.42, BUTTON[1] + 0.36, BUTTON[2] + 0.62);
      LOOK.set(BUTTON[0] - 0.11, BUTTON[1] + 0.25, BUTTON[2] - 0.2);
      VIEW.fov = 52;
      VIEW.shake = 0.0025 * power;
      break;
    case 'calm':
      EYE.set(mix(-14.6, -15.8, s), 2.9, mix(8.4, 9, s));
      LOOK.set(-3.8, 4.3, 0);
      VIEW.fov = 42;
      VIEW.shake = 0.002 * power;
      break;
    case 'bang':
      EYE.set(-25, 3, 12.6);
      LOOK.set(-1.4, 5.6, 0);
      VIEW.fov = 44;
      VIEW.shake = lost < 0 ? 0.0026 * power : 0.02 * Math.exp(-lost * 2.6);
      break;
    case 'again':
      EYE.set(mix(-15.4, -16.4, s), 1.5, mix(8.2, 8.8, s));
      LOOK.set(-0.8, 5.4, 0);
      VIEW.fov = 40;
      VIEW.shake = lost < 0 ? 0.001 : 0.006 * Math.exp(-lost * 3);
      break;
    case 'after':
      EYE.set(BUNKER.x + 0.5, 1.7, BUNKER.z + mix(1.7, 2, s));
      LOOK.set(-0.4, 4.3, 0);
      VIEW.fov = 50;
      break;
    case 'wreck':
      EYE.set(mix(-2.9, -3.5, s) * big, 3, mix(7, 7.6, s) * big);
      LOOK.set(0.2, 5.3, 0);
      VIEW.fov = 42;
  }
}

function shake(camera: PerspectiveCamera, time: number): void {
  const s = (VIEW.shake * VIEW.fov) / 40;
  if (s <= 0) return;
  camera.rotateX(s * (Math.sin(time * 41) + 0.6 * Math.sin(time * 67.3)));
  camera.rotateY(s * (Math.sin(time * 37.7) + 0.6 * Math.sin(time * 59.1)));
}

const set = (glare: ReturnType<typeof createGlare>, name: string, value: number) => {
  const uniform = glare.material.uniforms[name];
  if (uniform) uniform.value = value;
};

const lowest = (model: RocketModel) => model.nozzles.find(({ piece }) => piece === 'stage-1');

/** Takes the lost engine out of its place, and blackens what the fire has reached. */
function scorch(model: RocketModel, lost: number): void {
  model.pieces.get('stage-1')?.group.traverse((part) => {
    if (part instanceof InstancedMesh) {
      part.setMatrixAt(lost, PLACE.makeScale(0, 0, 0));
      part.instanceMatrix.needsUpdate = true;
      return;
    }
    if (!(part instanceof Mesh)) return;
    // Only burnt rockets have this shape. It may be here from the last time, black already.
    const shape: unknown = part.geometry;
    if (!(shape instanceof BufferGeometry) || shape.userData['burnt']) return;
    const color = shape.getAttribute('tint');
    const place = shape.getAttribute('position');
    if (!color) return;
    shape.userData['burnt'] = true;
    shape.computeBoundingBox();
    const { min, max } = shape.boundingBox ?? new Box3();
    for (let i = 0; i < color.count; i++) {
      const up = (place.getY(i) - min.y) / Math.max(0.1, max.y - min.y);
      const patchy = 0.14 * Math.sin(place.getX(i) * 9 + place.getZ(i) * 7);
      const left = 0.06 + 0.55 * smooth(0.4, 1.2, up + patchy);
      color.setXYZ(
        i,
        color.getX(i) * left,
        color.getY(i) * left * 0.94,
        color.getZ(i) * left * 0.88,
      );
    }
    color.needsUpdate = true;
  });
}
