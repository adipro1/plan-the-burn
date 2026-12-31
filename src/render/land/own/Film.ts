import {
  type BufferGeometry,
  Box3,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  type PerspectiveCamera,
  Scene,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { EARTH } from '../../../data/bodies.ts';
import { flightOfReport } from '../../../game/company/rocket/agency.ts';
import { goalOf } from '../../../game/company/rocket/design.ts';
import type { RocketReport } from '../../../game/company/rocket/hangar.ts';
import { airDensity } from '../../../sim/ascent.ts';
import type { RocketFlight, RocketGoal } from '../../../sim/rocketAscent.ts';
import { createRandom } from '../../../sim/rng.ts';
import { NOSES } from '../../../data/company/rockets.ts';
import { join } from './join.ts';
import { Whole } from './Whole.ts';
import { FOLDED, type HomeCraftModel, buildCraft } from './home/Craft.ts';
import { type SatelliteKit, openWings } from '../../craft/Satellite.ts';
import type { RocketModel } from '../../rocket/buildRocket.ts';
import type { Livery } from '../../rocket/looks.ts';
import { Blast, MOST_CLOUDS } from '../Blast.ts';
import { Flame } from '../Flame.ts';
import { createGlare } from '../Launcher.ts';
import type { LaunchView } from '../LaunchView.ts';
import { type Puff, Puffs } from '../Puffs.ts';
import { MOVING_LAYER, type World } from '../World.ts';
import { SUN_POWER, daylight, sunlightAt } from '../light.ts';
import { outdoor } from '../outdoor.ts';
import { aimAt, type Seen } from './cameras.ts';
import { boatKit } from './Pad.ts';
import { Chute } from './Chute.ts';
import { BURST, type Emit, type Vents, vent } from './Vapour.ts';
import type { OwnPad } from './OwnPad.ts';
import { type Part, type Partings, letGo, partingsOf, partsOf } from './Apart.ts';
import { climbFilm } from './crew/schedule.ts';
import { failuresOf, filmOf } from './orbitPlan.ts';
import { type OwnFilm, type OwnMoment, momentAt, skipTo, stateOf, touchesAt } from './schedule.ts';

/** Where the nose comes down: open water with nothing but the horizon behind it, m. */
const SEA = new Vector3(3500, 0, -4600);
/** The longest trail, and how many of its balls are seen at once. */
const TRAIL = 5200;
const TRAIL_SEEN = 250;
const STEAM = 170;
const SPRAY = 34;
const PUFFS = Math.max(TRAIL_SEEN + STEAM + SPRAY, TRAIL_SEEN + MOST_CLOUDS) + 40;
/** The length of the rocket that the burst was made for, m. */
const BIG = 47;

type Moment = ReturnType<typeof momentAt>;

interface Fire {
  readonly flame: Flame;
  readonly stage: number;
  readonly booster: boolean;
  /** Its number among the engines of the stage, or -1 for all of them together. */
  readonly engine: number;
  /** Many engines have both: one flame each for the views from close by, and one for all. */
  readonly crowd: number;
}

/** An engine that gets weak or stops, and where it sits. */
interface Fault {
  readonly weak: boolean;
  readonly stage: number;
  /** Seconds of the flight. */
  readonly at: number;
  /** Which engine of its stage it is, and the end of its nozzle in the rocket, m. */
  engine: number;
  readonly nozzle: Vector3;
}
/** Seconds that an engine needs to die, and how often its smoke is let out. */
const DYING = 1.3;
const FUME = 0.06;
const FUMES = 96;
/** Where the camera stands when an engine is in trouble, seen from the rocket. */
export const TROUBLE_SIDE = 0.7;

/** The film of an own rocket. Everything in it follows from the flight and the second that is shown. */
/** Views in which only the payload is left. */
const FAR: ReadonlySet<string> = new Set(['round', 'sunrise']);

/** The job whose capsule comes back to the ground. */
const HOMEWARD = 'there-and-back';

export class Film {
  readonly #world: World;
  readonly #launch: LaunchView;
  readonly #pad: OwnPad;
  readonly #front = new Scene();
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #sky = new HemisphereLight(0xffffff, 0x000000, 1);
  readonly #sunHere = new Vector3();
  readonly #spaceSun = new Color();
  readonly #spaceSky = new Color(...SPACE_SKY);
  readonly #puffs: Puffs;
  readonly #burstPuffs: Puffs;
  readonly #pool: Puff[];
  readonly #fumes: Puff[];
  readonly #smoking: Puff[] = [];
  #faults: Fault[] = [];
  readonly #list: Puff[] = [];
  readonly #blast: Blast;
  readonly #burst: Blast;
  readonly #glare = createGlare();
  readonly #chute = new Chute();
  readonly #boat: Mesh;
  /** The rocket hangs in this, so that it can lean around its foot. */
  readonly #body = new Group();
  #fires: Fire[] = [];
  #flight: RocketFlight | null = null;
  #goal: RocketGoal | null = null;
  #parts: Part[] = [];
  /** Where the nose begins, and how long it is, m. */
  #topAt = 0;
  #topLong = 1;
  #rocket: RocketModel | null = null;
  /** For a flight to an orbit: when everything lets go, or null. */
  #apart: Partings | null = null;
  /** The payload, with its hinges, its size and the place where it stands. */
  readonly #cargo = new Group();
  readonly #satellites: SatelliteKit;
  #capsule: HomeCraftModel | null = null;
  #joined: BufferGeometry[] = [];
  #wings: Parameters<typeof openWings>[0] = [];
  #cargoLong = 1.6;
  /** The lowest point of what is left when a stage has gone, m, from the ground up. */
  #lows: number[] = [];
  /** The upper rims of the stages, m. */
  #joints: number[] = [];
  #whole: Whole | null = null;
  /** Which way it flies, seen from above: 0 to the east, a quarter turn to the south. */
  #heading = 0;
  #vents: Vents | null = null;
  film: OwnFilm | null = null;
  /** Trail and steam: where and when each ball was left behind. */
  readonly #trail = new Float32Array(TRAIL * 5);
  #trails = 0;
  readonly #steam = new Float32Array(STEAM * 7);
  readonly #seen: Seen;
  /** How fast it turns over at the end of the calculation, rad/s. */
  #turning = 0;
  #small = 0.4;
  #high = false;
  readonly #lossAt = new Vector3();
  readonly #lossSpeed = new Vector3();

  constructor(
    world: World,
    launch: LaunchView,
    pad: OwnPad,
    pictures: ConstructorParameters<typeof Puffs>[1],
    satellites: SatelliteKit,
  ) {
    this.#satellites = satellites;
    this.#world = world;
    this.#launch = launch;
    this.#pad = pad;
    const light = { sun: world.sunColor, sky: world.skyColor };
    const space = { sun: this.#spaceSun, sky: this.#spaceSky };
    this.#puffs = new Puffs(PUFFS, pictures, light);
    this.#burstPuffs = new Puffs(FUMES, pictures, space);
    this.#blast = new Blast(light);
    this.#burst = new Blast(space);
    this.#puffs.mesh.visible = this.#burstPuffs.mesh.visible = false;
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
    this.#fumes = this.#pool.slice(0, FUMES).map((one) => ({ ...one }));
    this.#boat = boatKit().mesh('boat');
    this.#boat.visible = false;
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.4;
    this.#front.add(
      this.#sun,
      this.#sun.target,
      this.#sky,
      this.#burst.group,
      this.#burstPuffs.mesh,
    );
    this.#body.add(this.#glare);
    this.#seen = {
      share: 0,
      time: 0,
      at: new Vector3(),
      nose: new Vector3(),
      middle: new Vector3(),
      foot: pad.foot,
      sea: SEA,
      long: 5,
      power: 0,
      lean: 0,
      left: 0,
      joint: new Vector3(),
      cargo: new Vector3(),
      cargoLong: 1.6,
      whole: 5,
      wide: 0.6,
    };
  }

  /** Works out the flight and everything that will be shown of it. */
  prepare(report: RocketReport, livery: Livery): OwnFilm {
    const flight = flightOfReport(report);
    const goal = goalOf(report.goal);
    this.#heading = goal.polar === true ? -Math.PI / 2 : 0;
    const whole = filmOf(flight, goal, this.#dawn(flight));
    const film = report.capsule ? climbFilm(whole) : whole;
    this.#flight = flight;
    this.film = film;
    this.#goal = goal;
    this.#apart = goal.kind === 'orbit' ? partingsOf(flight, film.release) : null;
    const pad = this.#pad;
    pad.filming = false;
    pad.showRocket({
      plan: report.plan,
      livery,
      stage: 'pad',
      share: 1,
      ...(report.capsule && { capsule: report.capsule }),
    });
    pad.filming = true;
    const rocket = pad.build(report.plan, livery);
    this.#rocket = rocket;
    this.#body.add(rocket);
    rocket.position.set(0, 0, 0);
    rocket.visible = true;
    this.#world.scene.add(
      this.#body,
      this.#puffs.mesh,
      this.#blast.group,
      this.#chute.group,
      this.#boat,
    );
    for (const thing of [rocket, pad.group, this.#chute.group])
      thing.traverse((part) => part.layers.enable(MOVING_LAYER));
    const long = rocket.height;
    this.#seen.long = this.#seen.whole = long;
    this.#seen.wide = pad.wide;
    this.#chute.paint(livery.accent);
    this.#small = Math.min(1, Math.max(0.24, (long / BIG) * 2.4));
    this.#faults = faultsOf(flight);
    this.#whole?.dispose();
    this.#whole = new Whole(rocket);
    this.#light(rocket);
    this.#parts = partsOf(rocket);
    this.#measure(rocket);
    this.#pack(rocket, report, livery);
    this.#vents = this.#apart && this.#ventsOf(rocket, report, flight, film);
    this.#topAt = this.#parts.find(({ kind }) => kind === 'top')?.piece.home.y ?? 0;
    this.#topLong = long - this.#topAt;
    const { samples } = flight;
    const [a, b] = [samples.at(-6), samples.at(-1)];
    this.#turning =
      a && b && b.t > a.t ? Math.min(2.4, Math.max(-2.4, -(b.nose - a.nose) / (b.t - a.t))) : 0;
    this.#leaveTrail();
    this.#plan();
    return film;
  }

  /** Where the engines and the rims of all stages are. */
  #measure(rocket: RocketModel): void {
    this.#lows = [];
    for (const { piece, at } of rocket.nozzles) {
      const number = Number(/^stage-(\d)/.exec(piece)?.[1] ?? 0) - 1;
      const home = rocket.pieces.get(piece)?.home.y ?? 0;
      if (number >= 0) this.#lows[number] = home + at.y;
    }
    const homes = this.#parts
      .filter(({ kind }) => kind === 'stage')
      .toSorted((a, b) => a.number - b.number)
      .map(({ piece }) => piece.home.y);
    // The next one begins a little above the rim that it stands on.
    this.#joints = homes.slice(1).map((y, i) => Math.min(y, (this.#lows[i + 1] ?? y) + 0.4));
  }

  /** Where something can come out of this rocket on this flight. */
  #ventsOf(
    rocket: RocketModel,
    { plan }: RocketReport,
    flight: RocketFlight,
    film: OwnFilm,
  ): Vents | null {
    const apart = this.#apart;
    if (!apart) return null;
    const leak = failuresOf(flight).find(({ kind }) => kind === 'leak');
    const solid = film.why === 'booster-explosion';
    // The booster that burns through is the one that the replay sees best.
    let hole = new Vector3(0, 0.3 + (this.#lows[flight.failures.at(-1)?.stage ?? 0] ?? 0), 0);
    let best = -Infinity;
    if (solid)
      for (const { kind, piece } of this.#parts) {
        const { x, y, z } = piece.home;
        const near = x * Math.sin(BURST) + z * Math.cos(BURST);
        if (kind !== 'booster' || near <= best) continue;
        best = near;
        hole = new Vector3(x + 0.4 * Math.sin(BURST), y + 1.1, z + 0.4 * Math.cos(BURST));
      }
    const foot = rocket.pieces.get('fairing-a')?.home.y ?? rocket.height * 0.8;
    return {
      apart,
      leak: leak?.t ?? Infinity,
      leaksIn: leak?.stage ?? 0,
      bursts: film.loss === 'exploded' ? film.lossAt : Infinity,
      hole,
      solid,
      wide: this.#seen.wide,
      joints: this.#joints,
      nose: foot,
      noseWide: (NOSES[plan.nose]?.across ?? 1.2) / 2,
      noseLong: rocket.height - foot,
    };
  }

  /** Puts the payload on its stand, folded up as small as the nose needs it. */
  #pack(rocket: RocketModel, report: RocketReport, livery: Livery): void {
    const cargo = this.#cargo;
    cargo.removeFromParent();
    cargo.clear();
    this.#capsule?.dispose();
    this.#capsule = null;
    const stand = rocket.pieces.get('load')?.group;
    if (!stand) return;
    const { crewTop } = this.#pad;
    if (crewTop) {
      // People sit up there, and nothing covers them.
      this.#cargoLong = crewTop.high * 0.62;
      crewTop.set(-1, 0, 0);
      stand.traverse((part) => part.layers.enable(MOVING_LAYER));
      return;
    }
    // One job wants its payload back, so a capsule flies there.
    // It is the same one that the player sees from close by on its way home.
    this.#capsule = report.job === HOMEWARD ? buildCraft(this.#pad.surface, livery) : null;
    const capsule = this.#capsule?.body;
    const kit = this.#satellites;
    const names = capsule ? [] : ['folding-panel', 'rod-antenna', 'earth-camera', 'star-tracker'];
    const parts = names.map((key) => kit.part(key));
    this.#wings = parts.flatMap(({ wings }) => wings);
    openWings(this.#wings, () => 0);
    cargo.scale.setScalar(1);
    cargo.position.set(0, 0, 0);
    if (this.#capsule && capsule) {
      this.#capsule.burnt.removeFromParent();
      this.#capsule.wings.scale.x = FOLDED;
      capsule.traverse((part) => part.layers.enable(MOVING_LAYER));
      cargo.add(capsule);
    } else
      cargo.add(kit.body('small-satellite', false).object, ...parts.map(({ object }) => object));
    for (const old of this.#joined) old.dispose();
    this.#joined = capsule ? [] : join(cargo, this.#wings.flat());
    const box = new Box3().setFromObject(cargo);
    const nose = NOSES[report.plan.nose];
    const room = (nose?.across ?? 1.2) * 0.4;
    const wide = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) * 1.1;
    const high = box.max.y - box.min.y;
    const size = Math.min(
      room / wide,
      ((nose?.length ?? 2.5) * 0.62) / high,
      capsule ? 1 : 0.75 * (report.payload / 45) ** (1 / 3),
    );
    cargo.scale.setScalar(size);
    this.#cargoLong = high * size;
    cargo.userData['foot'] = 0.42 - box.min.y * size;
    stand.add(cargo);
  }

  /** The angle from the pad at which a flight at this height sees the Sun rise, rad. */
  #dawn({ orbit, samples }: RocketFlight): number | undefined {
    const last = samples.at(-1);
    if (!orbit || !last) return undefined;
    const sun = this.#sunAt(0);
    const dip = Math.acos(EARTH.radius / (EARTH.radius + orbit.perigee));
    const from = Math.atan2(last.y, last.x) + 0.4;
    const height = (angle: number) => sun.x * Math.sin(angle) + sun.y * Math.cos(angle);
    for (let a = from; a < from + 2 * Math.PI; a += 0.02)
      if (height(a) < -Math.sin(dip) && height(a + 0.02) >= -Math.sin(dip)) return a;
    return undefined;
  }

  /** The Sun as the flight sees it: x along its way, y up, after so many rad around the Earth. */
  #sunAt(downrange: number): Vector3 {
    return this.#sunHere
      .copy(outdoor.trueSun.value)
      .applyAxisAngle(UPWARD, -this.#heading)
      .applyAxisAngle(SOUTH, downrange);
  }

  /** Everything goes back to where it was. */
  end(): void {
    const pad = this.#pad;
    this.#body.removeFromParent();
    for (const thing of [this.#puffs.mesh, this.#blast.group, this.#chute.group, this.#boat])
      thing.removeFromParent();
    this.#rocket?.removeFromParent();
    this.#cargo.removeFromParent();
    this.#rocket?.explode(0);
    for (const { piece, turn } of this.#parts) piece.group.quaternion.copy(turn);
    this.#launch.planet.heading = 0;
    this.#whole?.dispose();
    this.#whole = null;
    this.#rocket?.traverse((part) => (part.visible = true));
    outdoor.fireColor.value.setRGB(0, 0, 0);
    this.#front.environment = null;
    for (const { flame } of this.#fires) {
      flame.mesh.removeFromParent();
      flame.mesh.geometry.dispose();
      flame.mesh.material.dispose();
    }
    this.#fires = [];
    this.film = null;
    pad.filming = false;
    pad.arm = pad.water = 0;
    pad.showRocket(null);
    pad.changed = true;
    this.#world.openRoads(true);
    this.#world.showCrowds(true);
  }

  /** How strongly the engines burn in the picture that was drawn last. */
  get power(): number {
    return this.#seen.power;
  }
  /** The second at which the nose meets the water. */
  get touches(): number {
    const beat = this.film?.beats.find(({ key }) => key === 'splash');
    return beat ? beat.start + touchesAt(beat) * beat.lasts : Infinity;
  }

  /** Seconds that are drawn once behind the dark, so that nothing is new later. */
  marks(): number[] {
    const { film } = this;
    if (!film) return [];
    return film.beats.flatMap(({ key, start, lasts }) => [
      start + lasts * 0.75,
      ...(VENTED.has(key) ? [start + lasts * 0.5] : []),
      start + 0.02,
    ]);
  }

  /** The number of the view at this second. */
  beatAt(seconds: number): number {
    const { film } = this;
    return film ? film.beats.indexOf(this.moment(seconds).beat) : 0;
  }

  skipTo(seconds: number): number {
    return this.film ? skipTo(this.film, seconds) : seconds;
  }

  /** One flame for each engine, or a single one where many burn side by side. */
  #light(rocket: RocketModel): void {
    const pieces = new Map<string, RocketModel['nozzles'][number][]>();
    for (const one of rocket.nozzles) {
      const list = pieces.get(one.piece);
      if (list) list.push(one);
      else pieces.set(one.piece, [one]);
    }
    for (const [key, nozzles] of pieces) {
      const booster = key.startsWith('booster');
      const stage = booster ? 0 : Number(/\d+/.exec(key)?.[0] ?? 1) - 1;
      const holder = rocket.pieces.get(key)?.group;
      const [first] = nozzles;
      if (!holder || !first) continue;
      const upper = stage > 0;
      const make = (radius: number, x: number, y: number, z: number, engine: number, crowd = 0) => {
        const flame = new Flame(this.#launch.noise, radius, upper, upper ? 1.5 : 5);
        flame.mesh.position.set(x, y, z);
        holder.add(flame.mesh);
        this.#fires.push({ flame, stage, booster, engine, crowd });
      };
      const faults = booster ? [] : this.#faults.filter((one) => one.stage === stage);
      if (faults.length > 0) {
        // The ones that fail are the ones that the camera sees best.
        const near = ({ at }: (typeof nozzles)[number]) =>
          at.x * Math.sin(TROUBLE_SIDE) + at.z * Math.cos(TROUBLE_SIDE);
        const order = nozzles
          .map((one, i) => ({ i, one }))
          .toSorted((a, b) => near(b.one) - near(a.one));
        for (const [k, fault] of faults.entries()) {
          const seen = order[k % order.length];
          if (!seen) continue;
          fault.engine = seen.i;
          fault.nozzle.copy(holder.position).add(seen.one.at);
        }
      }
      const crowd = nozzles.length > 3 ? nozzles.length : 0;
      nozzles.forEach(({ at, r }, engine) => {
        make(r * 0.92, at.x, at.y + 0.03, at.z, engine, crowd);
      });
      if (crowd > 0) {
        const wide = Math.max(...nozzles.map(({ at, r }) => Math.hypot(at.x, at.z) + r * 0.8));
        make(wide, 0, first.at.y + 0.03, 0, -1, crowd);
      }
    }
  }

  /** The way of the rocket through the air, as balls of smoke that stay behind. */
  #leaveTrail(): void {
    const { film } = this;
    const flight = this.#flight;
    const goal = this.#goal;
    if (!film || !flight || !goal) return;
    const until = Math.min(film.cutoff, film.lossAt, flight.time);
    const top = 24000;
    const random = createRandom(41);
    const wide = this.#pad.wide / 0.6;
    let [x, y, count, owed] = [0, 0, 0, 0];
    let first = true;
    for (let t = 0; t <= until && count < TRAIL; t += 0.02) {
      const { altitude, downrange } = this.#state(t);
      const [px, py] = [downrange * (EARTH.radius + altitude) * 1000, altitude * 1000];
      if (py > top) break;
      if (first) [x, y, first] = [px, py, false];
      const gap = (0.62 + Math.min(py, 14000) * 0.0006) * wide;
      const [dx, dy] = [px - x, py - y];
      const way = Math.hypot(dx, dy);
      owed += way;
      [x, y] = [px, py];
      while (owed > gap && count < TRAIL) {
        owed -= gap;
        const back = way > 0 ? owed / way : 0;
        const k = count * 5;
        this.#trail[k] = px - dx * back + (random() - 0.5) * 0.3 * wide;
        this.#trail[k + 1] = py - dy * back;
        this.#trail[k + 2] = t;
        this.#trail[k + 3] = gap;
        this.#trail[k + 4] = random();
        count++;
      }
    }
    this.#trails = count;
    const { half, trench } = this.#pad.size;
    // Out of both ends of the trench, as long as the fire reaches it.
    const [from, to] = film.cutoff < 30 && flight.end === 'no-liftoff' ? [-1.6, 4.4] : [-1.6, 3.6];
    for (let i = 0; i < STEAM; i++) {
      const k = i * 7;
      const side = i % 2 ? 1 : -1;
      const wild = random();
      const speed = (6 + 8 * random()) * Math.sqrt(wide);
      const turn = (random() - 0.5) * 0.7;
      this.#steam.set(
        [
          side * (half + 0.1 + random() * 2),
          0.5 + random() * 0.8,
          (random() - 0.5) * trench * 1.5,
          side * speed * Math.cos(turn),
          speed * Math.sin(turn),
          from + (to - from) * ((i + wild) / STEAM),
          wild,
        ],
        k,
      );
    }
  }

  /** Where and how it ends, if it ends badly. */
  #plan(): void {
    const { film } = this;
    this.#atSea = this.#high = false;
    if (!film?.loss) return;
    const at = film.lossAt;
    const state = this.#state(at);
    this.#atSea = film.loss === 'impact' && state.downrange * EARTH.radius * 1000 > 90;
    this.#high = film.beats.find(({ key }) => key === 'loss')?.space ?? false;
    const k = this.#small;
    if (this.#high) {
      this.#burst.flash = k;
      const low = this.#apart ? (this.#lows[state.stage] ?? 0) : 0;
      const middle = (low + this.#seen.whole) / 2;
      LOCAL.set(Math.sin(state.lean), Math.cos(state.lean), 0).multiplyScalar(middle);
      this.#burst.set('burst', LOCAL, ZERO, state.lean);
      return;
    }
    this.#place(state, this.#lossAt, at, this.#atSea);
    const before = this.#place(this.#state(Math.max(0, at - 0.2)), WAY, at - 0.2, this.#atSea);
    this.#lossSpeed
      .copy(this.#lossAt)
      .sub(before)
      .multiplyScalar(1 / 0.2);
    if (film.loss === 'impact') this.#lossSpeed.multiplyScalar(0.06);
    // The burst was made for a large rocket. A small one is the same in small, and quicker.
    const long = this.#seen.long * 0.5;
    this.#lossAt.x += Math.sin(state.lean) * long;
    this.#lossAt.y += Math.cos(state.lean) * long;
    const ground = this.#atSea ? 0 : this.#pad.middle.y;
    const { group } = this.#blast;
    group.scale.setScalar(k);
    group.position.set(this.#lossAt.x, ground, this.#lossAt.z);
    this.#blast.flash = k;
    LOCAL.set(0, Math.max(0.6, this.#lossAt.y - ground) / k, 0);
    this.#blast.set(
      film.loss === 'broke-up' ? 'breakup' : 'fireball',
      LOCAL,
      SPEED.copy(this.#lossSpeed).multiplyScalar(1 / Math.sqrt(k)),
      state.lean,
    );
  }

  /** Whether it falls into the sea, far from the pad. */
  #atSea = false;

  /** The calculated state, and beyond its end the same movement going on. */
  #state(t: number): Moment['state'] {
    const flight = this.#flight;
    const goal = this.#goal;
    if (!flight || !goal) throw new Error('No flight.');
    const state = stateOf(flight, goal, t);
    const over = t - flight.time;
    if (over <= 0 || flight.end !== 'tipped-over') return state;
    const { speed } = state;
    // It goes on where its engines push it, and turns faster and faster.
    const lean = state.lean + this.#turning * over + 0.9 * Math.sign(state.lean || 1) * over * over;
    const along = speed * over + 0.006 * over * over;
    return {
      ...state,
      t,
      lean,
      altitude: state.altitude + along * Math.cos(state.lean) * 0.55,
      downrange: state.downrange + (along * Math.sin(state.lean + 0.5)) / EARTH.radius,
    };
  }

  /** The foot of the rocket, m: over the land, or over the open sea where it really comes down. */
  #place(state: Moment['state'], to: Vector3, t: number, far: boolean): Vector3 {
    const end = far ? this.#state(this.film?.lossAt ?? t) : null;
    if (end) to.set(SEA.x, 0, SEA.z);
    else to.copy(this.#pad.foot);
    if (t <= 0) return to;
    to.x += (state.downrange - (end?.downrange ?? 0)) * (EARTH.radius + state.altitude) * 1000;
    to.y = Math.max(end ? 0 : this.#pad.middle.y, to.y + state.altitude * 1000);
    return to;
  }

  moment(seconds: number): Moment {
    const { film } = this;
    if (!film || !this.#flight || !this.#goal) throw new Error('No film.');
    return momentAt(film, this.#flight, this.#goal, seconds);
  }

  /** Draws one moment. `time` is a clock for everything that only flickers. */
  draw(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    seconds: number,
    time: number,
    aspect: number,
  ) {
    const { film } = this;
    const rocket = this.#rocket;
    if (!film || !rocket) return;
    const moment = this.moment(seconds);
    const { beat, share, t } = moment;
    const seen = this.#seen;
    const state = this.#state(Math.max(0, t));
    const { space } = beat;
    const lost = t - film.lossAt;
    const along = !space && FOLLOWS.has(beat.key);
    const down = beat.key === 'chute' || beat.key === 'splash';
    seen.share = share;
    seen.time = time;
    seen.lean = state.lean;
    const far = this.#atSea && (beat.key === 'impact' || beat.key === 'loss');
    if (space) seen.at.set(0, 0, 0);
    else if (down) this.#sink(moment, seen.at);
    else if (beat.key === 'fall') seen.at.set(SEA.x, moment.altitude * 1000, SEA.z);
    else this.#place(state, seen.at, t, far);
    const alone = beat.key === 'fall' && this.#parts.length > 1 && !this.#apart;
    if (alone) {
      // Without its engine the light nose turns into the wind.
      const later = this.#state(Math.max(0, t) + 0.5);
      seen.lean = Math.atan2(
        (later.downrange - state.downrange) * EARTH.radius,
        later.altitude - state.altitude,
      );
    }
    seen.nose.set(Math.sin(seen.lean), Math.cos(seen.lean), 0);
    seen.middle.copy(seen.at);
    if (alone) seen.middle.addScaledVector(seen.nose, this.#topLong * 0.5);
    else if (this.#apart) this.#follow(moment);
    else if (!down) seen.middle.addScaledVector(seen.nose, seen.long * 0.5);

    // The rocket and what has come off it.
    const front = space || along;
    const home = front ? this.#front : this.#world.scene;
    if (this.#body.parent !== home) home.add(this.#body);
    this.#body.position.copy(seen.at);
    this.#body.rotation.set(0, 0, down ? 0 : -seen.lean);
    this.#dress(moment, state, down, lost);
    this.#whole?.update();
    seen.power = this.#burn(moment, state, time, lost, front);
    this.#lose(gl, lost, camera, space);
    this.#pad.arm = smooth(-1.1, 0.5, t);
    // Water in front of the fire, from just before it is lit until the rocket is gone.
    this.#pad.water = smooth(-4.4, -2.9, t) * (1 - smooth(7, 10, t));
    this.#pad.update(time, 0.016, camera);
    this.#chute.show(down ? moment : null, film.opens, touchesAt(beat), time);
    this.#chute.group.position.copy(seen.at);

    aimAt(beat.key, camera, seen);
    camera.aspect = aspect;
    if (camera.view) camera.clearViewOffset();
    const height = Math.max(0, moment.altitude);
    gl.toneMappingExposure = space ? 1 : beat.key === 'ignite' || beat.key === 'away' ? 0.44 : 0.47;
    outdoor.clouds.value = space || height > 1 ? 0 : 1;
    this.#smoulder(moment);
    if (space) {
      this.#sunAt(state.downrange);
      this.#launch.planet.heading = this.#heading;
      camera.near = 0.2;
      camera.far = 6000;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      this.#launch.planet.draw(gl, camera, height, state.downrange, this.#sunHere);
    } else {
      this.#sunHere.copy(outdoor.sun.value);
      this.#drawLand(gl, camera, moment, time, along, lost);
    }
    if (front) this.#drawFront(gl, camera, moment, height, time);
    outdoor.fireColor.value.setRGB(0, 0, 0);
  }

  /** What the camera looks at: the part of the rocket that flies on, or in the end its payload. */
  #follow({ beat, t }: OwnMoment): void {
    const seen = this.#seen;
    const apart = this.#apart;
    const { nose, middle, at, whole } = seen;
    const { film } = this;
    if (!apart || !film) return;
    // It is measured at the start of a view, so that nothing jumps in the middle of one.
    const then = beat.key === 'why' || beat.key === 'again' ? t : beat.from + 0.02;
    const gone = apart.stages.filter((one) => one < then).length;
    const top = this.#rocket?.pieces.get('load');
    const cargo = (top?.home.y ?? whole) + 0.42;
    const low = this.#lows[gone] ?? 0;
    const high = then > apart.shell ? cargo + this.#cargoLong : whole;
    seen.long = high - low;
    middle.copy(at).addScaledVector(nose, (low + high) / 2);
    seen.joint
      .copy(at)
      .addScaledVector(nose, this.#joints[Math.min(gone, this.#joints.length - 1)] ?? 0);
    const { why } = film;
    if (beat.key === 'why') {
      // The place that decided it.
      const up =
        why === 'stuck-fairing'
          ? (this.#rocket?.pieces.get('fairing-a')?.home.y ?? whole) + 1
          : why === 'leak'
            ? ((gone > 0 ? this.#joints[gone - 1] : 0) ?? 0) + seen.wide * 1.6
            : why === 'stuck-joint'
              ? (this.#joints[gone] ?? 0)
              : low + 0.4;
      seen.joint.copy(at).addScaledVector(nose, up);
    }
    seen.cargoLong = this.#cargoLong;
    seen.cargo.copy(at).addScaledVector(nose, cargo + this.#cargoLong / 2 + this.#floats(t));
  }
  /** How far the payload has drifted off, m. Later nobody sees how far it is. */
  #floats(t: number): number {
    const since = Math.max(0, t - (this.#apart?.release ?? Infinity));
    return Math.min(60, 0.5 * since);
  }

  /** The payload in its place, on its own, and with its wings open. */
  #carry({ beat, share, t }: OwnMoment): void {
    const cargo = this.#cargo;
    const apart = this.#apart;
    const wing = beat.key === 'sunrise' ? 1 : beat.key === 'round' ? smooth(0.1, 0.55, share) : 0;
    if (apart) this.#pad.crewTop?.set(t - apart.shell, this.#floats(t), wing);
    if (!apart || !cargo.parent) return;
    cargo.visible = t > Math.min(apart.shell, apart.stiff) - 0.2;
    const since = Math.max(0, t - apart.release);
    cargo.position.set(0, Number(cargo.userData['foot']) + this.#floats(t), 0);
    // A capsule turns its side to the camera, not its dark shield.
    const side = this.#capsule && FAR.has(beat.key) ? -1.2 : 0;
    cargo.rotation.set(0, 0.6 + 0.03 * Math.min(since, 30), side);
    if (this.#capsule) {
      const { wings } = this.#capsule;
      const open = beat.key === 'sunrise' ? 1 : beat.key === 'round' ? smooth(0.1, 0.55, share) : 0;
      wings.visible = open > 0;
      wings.scale.x = FOLDED + (1 - FOLDED) * open;
    }
    const wide = beat.key === 'sunrise' ? 1 : beat.key === 'round' ? share * 1.5 - 0.1 : 0;
    openWings(this.#wings, (hinge) => wide * 2.4 - hinge * 0.55);
  }

  /** Under the parachute, and then on the water. */
  #sink({ altitude, beat, share }: OwnMoment, to: Vector3): void {
    to.copy(SEA);
    to.y = altitude * 1000;
    if (beat.key === 'splash') {
      const after = share * beat.lasts - touchesAt(beat) * beat.lasts;
      // It dives, comes up again and rocks on the waves.
      if (after > 0)
        to.y = -0.9 * Math.exp(-after * 1.7) * Math.sin(Math.min(after * 4.2, 9)) - 0.12;
    }
  }

  /** Shows the pieces that are still there, and lets go of the others. */
  #dress(moment: Moment, state: Moment['state'], down: boolean, lost: number): void {
    const rocket = this.#rocket;
    const flight = this.#flight;
    if (!rocket || !flight) return;
    const { t, beat } = moment;
    const again = beat.key === 'again' && lost < 0;
    const whole = lost < 0 || again;
    const { nose } = this.#blast;
    const flies = !whole && !this.#high && nose.whole;
    // The nose lets go near the top, so that it can come down on its own.
    const top = this.film?.opens === Infinity ? Infinity : timeOf(flight, 'highest');
    const apart = Math.max(0, t - top - 1.5);
    this.#glare.visible = false;
    if (this.#apart && whole) {
      const { stages, jammed, jam } = this.#apart;
      const joint = this.#joints[jam < Infinity ? jammed : 0] ?? 0;
      for (const part of this.#parts)
        part.piece.group.visible = letGo(
          part,
          t,
          this.#apart,
          part.kind === 'stage' ? (this.#joints[part.number] ?? joint) : joint,
          this.#seen.wide,
        );
      // Its stage is far behind by then.
      const alone = t > this.#apart.release + 60;
      if (alone)
        for (const { piece, kind, number } of this.#parts)
          if (kind === 'stage' && number >= stages.length) piece.group.visible = false;
      this.#carry(moment);
      return;
    }
    for (const { piece, kind, number, shell } of this.#parts) {
      const { group, home } = piece;
      const upper = kind === 'top';
      group.position.copy(home);
      group.rotation.z = group.rotation.x = 0;
      if (down) {
        group.visible = upper;
        // The parachute holds it by its foot, so its tip points down.
        const lies = beat.key === 'splash' ? smooth(0, 1, (moment.share - touchesAt(beat)) * 4) : 0;
        group.position.set(0, 0, 0);
        group.rotation.z = Math.PI - lies * 1.25;
        continue;
      }
      if (!whole) {
        group.visible = flies && upper;
        continue;
      }
      if (beat.key === 'fall' && flight.end !== 'orbit') {
        group.visible = upper;
        if (upper) group.position.set(0, home.y - this.#topAt, 0);
        continue;
      }
      group.visible = true;
      if (upper) {
        group.position.y += 0.34 * apart;
        group.rotation.z = 0.012 * apart;
        const open = t - timeOf(flight, 'fairing-away');
        if (open > 0 && shell !== 0) {
          const turn = 1.75 + (shell < 0 ? Math.PI : 0);
          group.position.x += Math.sin(turn) * 1.5 * open;
          group.position.z += Math.cos(turn) * 1.5 * open;
          group.position.y -= 0.5 * open * open;
          group.visible = open < 40;
        }
      } else if (kind === 'stage') {
        const gone = number < state.stage;
        if (gone) {
          const since = t - timeOf(flight, 'separation', number + 1);
          group.position.y -= 1.2 * since + 0.6 * Math.max(0, since - 1.5) ** 2;
          group.rotation.z = 0.02 * since;
          group.visible = since < 45;
        } else if (apart > 0) group.rotation.z = -0.02 * apart;
      } else if (!state.boosters) {
        const since = t - timeOf(flight, 'boosters-away');
        const out = Math.hypot(home.x, home.z) || 1;
        group.position.x += (home.x / out) * 2.4 * since;
        group.position.z += (home.z / out) * 2.4 * since;
        group.position.y -= 5 * since * since;
        group.visible = since < 12;
      }
    }
    if (flies) {
      this.#body.position.copy(nose.at).multiplyScalar(this.#small).add(this.#blast.group.position);
      this.#body.quaternion.copy(nose.turn);
      for (const { piece, kind } of this.#parts)
        if (kind === 'top') piece.group.position.y -= this.#topAt;
    }
  }

  /** Lets the engines burn as the calculation says, and returns how strongly, 0 to 1. */
  #burn(
    moment: Moment,
    state: Moment['state'],
    time: number,
    lost: number,
    front: boolean,
  ): number {
    const { film } = this;
    const flight = this.#flight;
    if (!film || !flight) return 0;
    const { t } = moment;
    const before = smooth(film.ignition, film.ignition + 1, t);
    const never = flight.end === 'no-liftoff';
    const burning = never
      ? before * (1 - smooth(film.cutoff - 0.6, film.cutoff, t)) * 0.8
      : t < 0
        ? before * 0.85
        : (t < flight.time && state.phase === 'burn') || (lost < 0 && flight.end === 'tipped-over')
          ? 0.4 + 0.6 * Math.max(0.05, state.throttle)
          : 0;
    const close = CLOSE.has(moment.beat.key);
    const thin = 1 - Math.min(1, (airDensity(Math.max(0, moment.altitude)) / 1.225) ** 0.42 * 1.02);
    const power =
      lost >= 0 || moment.beat.key === 'chute' || moment.beat.key === 'splash' ? 0 : burning;
    const floor = front ? -1e9 : this.#pad.middle.y + 0.25;
    for (const { flame, stage, booster, engine, crowd } of this.#fires) {
      let own = stage === state.stage || t < 0 ? power : 0;
      if (t < 0 && stage > 0) own = 0;
      if (crowd > 0) {
        // Close by each engine is lit on its own, one after the other. Later they are one fire.
        if (engine >= 0 !== close) own = 0;
        else if (engine >= 0 && t < 0.4) {
          const late = film.ignition + 0.16 * (engine === 0 ? 0 : 1 + ((engine - 1) % 4));
          own *= smooth(late, late + 0.18, t) * (1 + 1.4 * Math.exp(-Math.max(0, t - late) * 6));
        }
      }
      // Solid fuel cannot be switched off again, so it is lit last.
      if (booster) own = state.boosters ? power * smooth(-0.3, 0, t) : 0;
      if (!booster && lost < 0)
        for (const fault of this.#faults) {
          if (fault.stage !== stage) continue;
          const since = t - fault.at;
          if (engine < 0 && since > 0) own *= 1 - (fault.weak ? 0.3 : 1) / crowd;
          if (fault.engine !== engine) continue;
          const wild = Math.sin(time * 47) * Math.sin(time * 19);
          // It coughs before it gives up.
          if (since <= -0.9) continue;
          if (since <= 0) own *= 0.72 + 0.28 * wild;
          else if (fault.weak) own *= Math.max(0.03, 0.13 + 0.13 * wild);
          else if (since >= DYING) own = 0;
          // A few last tongues of fire, each one smaller. The others may be off already.
          else own = Math.max(0, (1 - since / DYING) * (0.42 + 0.58 * Math.sin(since * 21 + wild)));
        }
      flame.set({ power: own, thin: stage > 0 ? Math.max(thin, 0.9) : thin, time }, floor);
    }
    const glare = this.#glare;
    glare.visible = power > 0.01 && !front;
    if (glare.visible) {
      glare.position.y = -this.#pad.wide * 1.4;
      set(
        glare,
        'power',
        power *
          (0.62 - 0.5 * Math.min(1, thin * 1.25)) *
          (0.94 + 0.06 * Math.sin(time * 47)) *
          // The long lens from the ground looks straight into the fire.
          (moment.beat.key === 'wobble' ? 0.45 : 1),
      );
      set(glare, 'size', 7.5 * (this.#pad.wide / 0.6));
      set(glare, 'least', 0.012);
      outdoor.fireAt.value.copy(this.#body.position);
      outdoor.fireAt.value.y -= 0.8;
      outdoor.fireColor.value
        .setRGB(1, 0.5, 0.2)
        .multiplyScalar(9 * (this.#pad.wide / 0.6) * power * (0.92 + 0.08 * Math.sin(time * 39)));
    }
    return power;
  }

  /** Dark smoke out of an engine that is in trouble, in the view that is close enough to see it. */
  #smoulder(moment: Moment): void {
    const list = this.#smoking;
    list.length = 0;
    const { t, beat } = moment;
    if (this.#vents && VENTED.has(beat.key)) this.#vent(moment);
    const near = beat.key === 'cough' || beat.key === 'proud';
    if (!near && !(beat.key === 'why' && this.#faults.length > 0)) return;
    const { at, nose, lean } = this.#seen;
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    for (const { weak, at: broke, nozzle } of this.#faults) {
      const begins = broke - 0.5;
      const newest = Math.floor((t - begins) / FUME);
      for (let n = newest; n >= 0 && n > newest - FUMES && list.length < FUMES; n--) {
        const puff = this.#fumes[list.length];
        if (!puff) break;
        const age = t - begins - n * FUME;
        const after = Math.max(0, n * FUME - 0.5);
        const own = (n * 0.618) % 1;
        const turn = n * 2.4;
        const wide = 0.1 + (weak ? 0.6 : 0.42) * age;
        const back = 1.6 * age + 2.6 * age * age;
        puff.x = at.x + nozzle.x * c + nozzle.y * s - nose.x * back + Math.sin(turn) * wide;
        puff.y = at.y - nozzle.x * s + nozzle.y * c - nose.y * back;
        puff.z = at.z + nozzle.z + Math.cos(turn) * wide;
        puff.size = 0.15 + 0.12 * own + 0.7 * age;
        puff.turn = turn + age * (own - 0.5) * 2;
        puff.cell = n % 4;
        // An engine that has stopped smokes on for a while.
        const much = weak ? 0.95 : Math.max(0.3, Math.exp(-after / 1.6));
        puff.cover = much * Math.min(1, age * 14) * Math.exp(-age * 0.75);
        puff.heat = 0.4 * Math.exp(-age * 9) * (weak ? 1 : Math.exp(-after / 0.5));
        puff.soot = 0.85;
        list.push(puff);
      }
    }
  }

  /** Gas, leaks and fire that come out where they should not. */
  #vent(moment: Moment): void {
    const vents = this.#vents;
    if (!vents) return;
    const { t, beat } = moment;
    if (beat.key === 'glow') this.#glow(moment);
    else vent(beat.key, t, vents, this.#emit);
  }
  /** Puts one ball from its place on the rocket into the scene. */
  readonly #emit: Emit = (x, y, z, size, n, cover, heat, soot) => {
    const puff = this.#fumes[this.#smoking.length];
    if (!puff || cover < 0.004) return;
    const { at, lean } = this.#seen;
    const [c, s] = [Math.cos(lean), Math.sin(lean)];
    puff.x = at.x + x * c + y * s;
    puff.y = at.y - x * s + y * c;
    puff.z = at.z + z;
    puff.size = size;
    puff.turn = n * 2.4;
    puff.cell = n % 4;
    puff.cover = cover;
    puff.heat = heat;
    puff.soot = soot;
    this.#smoking.push(puff);
  };
  /** The air heats what comes back too fast, until it breaks. */
  #glow({ t, share, state }: Moment): void {
    const { x, y, vx, vy } = state;
    const [r, v] = [Math.hypot(x, y), Math.hypot(vx, vy)];
    const climb = (vx * x + vy * y) / r / v;
    const ahead = (vy * x - vx * y) / r / v;
    const { middle, long } = this.#seen;
    const grown = 0.15 + 0.85 * share;
    for (let n = 0; n < FUMES; n++) {
      const puff = this.#fumes[this.#smoking.length];
      if (!puff) break;
      const own = (n * 0.618034) % 1;
      const age = (t * 1.9 + n * 0.7548) % 1;
      const along = (own - 0.5) * long * 0.9;
      const back = age * long * (0.35 + 1.1 * grown);
      const wild = Math.sin(n * 7.7 + Math.floor(t * 1.9 + n * 0.7548) * 2.1);
      puff.x = middle.x + this.#seen.nose.x * along - ahead * back;
      puff.y = middle.y + this.#seen.nose.y * along - climb * back + wild * 0.3 * age * long * 0.4;
      puff.z = middle.z + Math.cos(n * 2.4) * (this.#seen.wide + age * long * 0.12);
      puff.size = this.#seen.wide * (0.5 + 1.5 * age);
      puff.turn = n * 2.4 + age;
      puff.cell = n % 4;
      puff.cover = 0.8 * grown * Math.min(1, age * 9) * (1 - age);
      puff.heat = (0.6 + 0.8 * grown) * (1 - 0.75 * age);
      // Without soot the Sun up here would bleach the glow.
      puff.soot = 0.96;
      this.#smoking.push(puff);
    }
  }

  #lose(gl: WebGLRenderer, lost: number, camera: PerspectiveCamera, space: boolean): void {
    const pixels = (gl.getRenderTarget()?.height ?? 720) * this.#small;
    const quick = lost / Math.sqrt(this.#small);
    this.#blast.show(lost >= 0 && !space && !this.#high ? quick : -1, camera.fov, pixels);
    this.#burst.show(lost >= 0 && this.#high ? lost : -1, camera.fov, pixels / this.#small);
    this.#burst.group.scale.setScalar(1);
    this.#burstPuffs.mesh.visible = lost >= 0 && this.#high;
    if (lost < 0 || this.#high) {
      this.#seen.left = 0;
      return;
    }
    this.#seen.left = lost;
    const { middle, light, group } = this.#blast;
    const k = this.#small;
    this.#seen.middle.copy(middle).multiplyScalar(k).add(group.position);
    outdoor.fireAt.value.copy(this.#seen.middle);
    outdoor.fireColor.value.copy(light).multiplyScalar(k * k * 0.5);
  }

  /** All balls of smoke that are there now. */
  #smoke(camera: PerspectiveCamera, moment: Moment, lost: number): void {
    const list = this.#list;
    list.length = 0;
    const { t, beat, altitude } = moment;
    const { foot, middle } = this.#pad;
    const wide = this.#pad.wide / 0.6;
    const next = (): Puff | null => {
      const puff = this.#pool[list.length];
      if (puff) list.push(puff);
      return puff ?? null;
    };
    const far = this.#atSea && (beat.key === 'impact' || beat.key === 'loss');
    if (beat.key !== 'chute' && beat.key !== 'splash' && !far) {
      // The last balls of the trail that are old enough to have left the fire.
      let [low, high] = [0, this.#trails];
      while (low < high) {
        const half = (low + high) >> 1;
        if ((this.#trail[half * 5 + 2] ?? 0) <= t) low = half + 1;
        else high = half;
      }
      const [ax, ay] = [this.#seen.at.x - foot.x, this.#seen.at.y - foot.y];
      const fire = 4.4 * wide;
      // Close by every ball is there. Further away one large ball stands for several.
      for (let i = low - 1, k = 0; i >= 0; k++) {
        const past = low - 1 - i;
        const step = past < 110 ? 1 : past < 380 ? 3 : past < 1300 ? 9 : 27;
        if (k >= TRAIL_SEEN) break;
        const puff = next();
        if (!puff) break;
        const at = i * 5;
        const x = this.#trail[at] ?? 0;
        const y = this.#trail[at + 1] ?? 0;
        const then = this.#trail[at + 2] ?? 0;
        const gap = (this.#trail[at + 3] ?? 1) * step;
        const own = this.#trail[at + 4] ?? 0;
        const age = t - then;
        const s = 1 - Math.exp(-age / 2.6);
        const away = Math.hypot(ax - x, ay - y) - fire;
        puff.x = foot.x + x + 1.1 * age * (0.5 + own);
        puff.y = foot.y + y - 0.9 * wide - 2.2 * s;
        puff.z = foot.z + (own - 0.5) * 2.4 * s;
        puff.size = 0.34 * wide + gap * (0.5 + 0.2 * s) + 1.5 * wide * s + age * 0.12;
        puff.turn = own * 6.3 + age * 0.2 * (own - 0.5);
        puff.cell = i % 4;
        puff.cover =
          0.62 *
          Math.exp(-Math.max(y - 9000, 0) / 6000) *
          smooth(0, 5 * wide, away) *
          Math.min(1, (TRAIL_SEEN - k) / 40) *
          Math.exp(-age / 60);
        puff.heat = 0.5 * Math.exp(-Math.max(0, away) / 5);
        puff.soot = 0.04;
        // Always the same balls stand for the others, so nothing flickers.
        i = Math.floor((i - 1) / step) * step;
        if (i <= 0) break;
      }
      if (altitude < 3)
        for (let i = 0; i < STEAM; i++) {
          const at = i * 7;
          const age = t - (this.#steam[at + 5] ?? 0);
          if (age <= 0 || age > 26) continue;
          const x = this.#steam[at] ?? 0;
          const y = this.#steam[at + 1] ?? 0;
          const z = this.#steam[at + 2] ?? 0;
          const vx = this.#steam[at + 3] ?? 0;
          const vz = this.#steam[at + 4] ?? 0;
          const own = this.#steam[at + 6] ?? 0;
          const puff = next();
          if (!puff) break;
          const slow = (1 - Math.exp(-0.75 * age)) / 0.75;
          puff.x = foot.x + x + vx * slow + 0.8 * age;
          puff.y = middle.y + y + 0.55 * age + 1.4 * slow * own;
          puff.z = foot.z + z + vz * slow;
          puff.size =
            (0.7 + own * 0.5 + 2.7 * (1 - Math.exp(-age / 2.4)) + age * 0.13) * Math.sqrt(wide);
          puff.turn = own * 6.3 + (own - 0.5) * age * 0.3;
          puff.cell = i % 4;
          puff.cover = 0.8 * Math.min(1, age * 5) * Math.min(1, (26 - age) / 14);
          puff.heat = 0.45 * Math.exp(-age * 4);
          puff.soot = 0;
        }
    }
    if (beat.key === 'splash') {
      const after = (moment.share - touchesAt(beat)) * beat.lasts;
      if (after > 0 && after < 3)
        for (let i = 0; i < SPRAY; i++) {
          const puff = next();
          if (!puff) break;
          const a = i * 2.399;
          const own = (i * 0.618) % 1;
          const up = 2.6 + 4.2 * own;
          const out = (1 + 2.1 * (1 - own)) * after;
          puff.x = SEA.x + Math.sin(a) * (0.4 + out);
          puff.z = SEA.z + Math.cos(a) * (0.4 + out);
          puff.y = Math.max(0.05, up * after - 4.9 * after * after);
          puff.size = 0.24 + 0.7 * after * (0.6 + own);
          puff.turn = a;
          puff.cell = i % 4;
          puff.cover = 0.75 * Math.min(1, after * 14) * Math.max(0, 1 - after / (0.9 + 0.9 * own));
          puff.heat = 0;
          puff.soot = 0;
        }
    }
    if (lost >= 0 && !this.#high) {
      const { clouds, group, light } = this.#blast;
      const k = this.#small;
      for (const cloud of clouds) {
        const puff = next();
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
      this.#puffs.fireAt.copy(this.#seen.middle);
      this.#puffs.fireColor.copy(light).multiplyScalar(0.02 * k);
    } else {
      this.#puffs.fireAt.copy(this.#seen.at);
      this.#puffs.fireAt.y -= 1.6;
      this.#puffs.fireColor.setRGB(1, 0.5, 0.2).multiplyScalar(9 * this.#seen.power);
    }
    if (!FOLLOWS.has(beat.key))
      for (const one of this.#smoking) {
        const puff = next();
        if (puff) Object.assign(puff, one);
      }
    this.#puffs.lightAbove.copy(this.#world.sunColor);
    this.#puffs.draw(list, camera);
  }

  #drawLand(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    moment: Moment,
    time: number,
    along: boolean,
    lost: number,
  ): void {
    const world = this.#world;
    const down = moment.beat.key === 'chute' || moment.beat.key === 'splash';
    camera.near = along ? 3 : 0.4;
    camera.far = 700000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.#launch.rest(camera);
    outdoor.clouds.value = moment.altitude > 1 ? 0 : 1;
    this.#smoke(camera, moment, lost);
    this.#boat.visible = down;
    if (down) this.#sail(moment, time);
    world.openRoads(false);
    world.showCrowds(false);
    if (down) world.setShadowPlace(DECK.copy(SEA), 26, true);
    else world.setShadowPlace(this.#pad.middle, 34, true);
    if (moment.altitude < 0.2) world.redrawShadows();
    world.update(gl, time, camera.position);
    gl.render(world.scene, camera);
  }

  /** The boat has waited, and comes when the nose is down. */
  #sail({ share, beat }: OwnMoment, time: number): void {
    const s = beat.key === 'splash' ? share : 0;
    this.#boat.position.set(
      SEA.x + 17 - 5 * s,
      0.1 + 0.14 * Math.sin(time * 1.1),
      SEA.z - 15 + 3 * s,
    );
    this.#boat.rotation.set(0.035 * Math.sin(time * 0.9), -1.1, 0.05 * Math.sin(time * 1.3));
  }

  #drawFront(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    moment: Moment,
    height: number,
    time: number,
  ): void {
    const { space } = moment.beat;
    const sun = this.#sunHere;
    // Over the dark side of the Earth little is left to mirror. The Moon and the lamps keep a craft visible.
    const day = space ? 0.32 + 0.68 * smooth(-0.32, 0.12, sun.y) : 1;
    this.#front.environmentIntensity = day;
    if (space) {
      this.#sun.color
        .setRGB(...sunlightAt(height / 1000, sun.y))
        .multiplyScalar(SUN_POWER * Math.PI);
      this.#sky.color.setRGB(0.05, 0.07, 0.1).multiplyScalar(0.9 + 0.1 * day);
      this.#sky.groundColor
        .setRGB(0.55, 0.8, 1.15)
        .multiplyScalar(2.4 * Math.max(sun.y, 0.08) * day);
      this.#front.environment = this.#launch.mirror;
    } else {
      daylight(sun.y, this.#sun.color, this.#sky.color);
      this.#sky.groundColor.copy(this.#sky.color).multiplyScalar(0.35);
      this.#front.environment = this.#world.scene.environment;
    }
    const cargo = moment.beat.key === 'round' || moment.beat.key === 'sunrise';
    const r = cargo ? this.#cargoLong * 3 : this.#seen.long * 0.8 + 1;
    const { shadow, target } = this.#sun;
    target.position.copy(cargo ? this.#seen.cargo : this.#seen.middle);
    this.#sun.position.copy(target.position).addScaledVector(sun, r * 3);
    target.updateMatrixWorld();
    shadow.camera.left = shadow.camera.bottom = -r;
    shadow.camera.right = shadow.camera.top = r;
    shadow.camera.near = 0.5;
    shadow.camera.far = r * 6;
    shadow.camera.updateProjectionMatrix();
    shadow.normalBias = r * 0.0014;
    shadow.bias = -0.0004;
    camera.near = 0.2;
    camera.far = 6000;
    camera.updateProjectionMatrix();
    if (this.#smoking.length > 0) {
      this.#spaceSun.copy(this.#sun.color);
      if (space) this.#spaceSky.setRGB(...SPACE_SKY).multiplyScalar(day);
      else this.#spaceSky.copy(this.#sky.color);
      this.#burstPuffs.fireColor.setRGB(0, 0, 0);
      this.#burstPuffs.draw(this.#smoking, camera);
    } else if (this.#burstPuffs.mesh.visible) {
      this.#spaceSky.setRGB(...SPACE_SKY);
      this.#spaceSun.copy(this.#sun.color);
      this.#burstPuffs.fireAt.copy(this.#burst.at);
      this.#burstPuffs.fireColor.copy(this.#burst.light).multiplyScalar(0.3);
      this.#burstPuffs.draw(this.#burst.clouds, camera);
    }
    gl.shadowMap.needsUpdate = true;
    gl.clearDepth();
    gl.render(this.#front, camera);
    outdoor.time.value = time;
  }
}

/** Views in which the camera flies along, so that the rocket is drawn over the land. */
const FOLLOWS: ReadonlySet<string> = new Set([
  'beside',
  'climb',
  'cough',
  'cutoff',
  'part',
  'rise',
  'line',
  'up',
  'highest',
  'fall',
  'thin',
  'strap',
  'split',
  'jam',
  'shell',
  'stiff',
  'leak',
  'proud',
  'push',
  'coast',
  'dry',
  'why',
]);
/** Views that are close enough to see every engine on its own. */
const CLOSE: ReadonlySet<string> = new Set(['ignite', 'cough', 'proud', 'again', 'why', 'stuck']);
/** Views in which small clouds come out of the rocket. */
const VENTED: ReadonlySet<string> = new Set([
  'strap',
  'split',
  'jam',
  'shell',
  'stiff',
  'leak',
  'again',
  'why',
  'glow',
]);

const timeOf = (flight: RocketFlight, kind: string, stage?: number): number => {
  for (const event of flight.events)
    if (event.kind === kind && (stage === undefined || event.stage === stage)) return event.t;
  return Infinity;
};
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
const set = (glare: ReturnType<typeof createGlare>, name: string, value: number) => {
  const uniform = glare.material.uniforms[name];
  if (uniform) uniform.value = value;
};
/** The engines that fail in this flight without breaking the rocket. */
const faultsOf = (flight: RocketFlight): Fault[] => {
  const times = flight.events.filter(({ kind }) => kind === 'failure');
  return flight.failures.flatMap(({ kind, stage }, i) =>
    kind === 'engine-stop' || kind === 'weak-engine'
      ? [
          {
            weak: kind === 'weak-engine',
            stage,
            at: times[i]?.t ?? Infinity,
            engine: 0,
            nozzle: new Vector3(),
          },
        ]
      : [],
  );
};
const SPACE_SKY = [0.12, 0.16, 0.24] as const;
const SOUTH = new Vector3(0, 0, 1);
const UPWARD = new Vector3(0, 1, 0);
const ZERO = new Vector3();
const LOCAL = new Vector3();
const SPEED = new Vector3();
const WAY = new Vector3();
const DECK = new Vector3();
