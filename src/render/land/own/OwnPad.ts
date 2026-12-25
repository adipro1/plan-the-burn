import {
  Box3,
  type BufferGeometry,
  type Camera,
  type Color,
  DoubleSide,
  Group,
  type Material,
  Mesh,
  type Object3D,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector3,
} from 'three';
import { WIDTHS } from '../../../data/company/rockets.ts';
import { OWN_PAD } from '../../../data/land.ts';
import type { CapsuleDesign } from '../../../game/company/rocket/capsule.ts';
import type { RocketPlan } from '../../../game/company/rocket/design.ts';
import { designOf } from '../../rocket/fromPlan.ts';
import { RocketKit, type RocketModel } from '../../rocket/buildRocket.ts';
import type { Livery } from '../../rocket/looks.ts';
import { contactMaterial } from '../Paint.ts';
import { jib } from '../Works.ts';
import { type Puff, Puffs } from '../Puffs.ts';
import { CrewTop } from './crew/OnTop.ts';
import {
  type Lying,
  type PadSize,
  ROAD_LONG,
  STAND,
  VENT,
  armKit,
  craneAt,
  curtainShape,
  growingCrane,
  growingKit,
  lyingHigh,
  padKit,
  pistonKit,
  raiserKit,
  roadAt,
  roadKit,
  siteKit,
  sizeOf,
  tableKit,
  transporterKit,
} from './Pad.ts';

/** The rocket that can be seen on the land: on its way to the pad, or on it. */
export interface RocketOnLand {
  readonly plan: RocketPlan;
  readonly livery: Livery;
  readonly stage: 'rolling' | 'pad';
  /** How far it has come, 0 to 1. */
  readonly share: number;
  /** The crew capsule that stands on it in the place of a nose. */
  readonly capsule?: CapsuleDesign;
}

export interface PadView {
  readonly level: number;
  /** The picture of the building site, 0 when it is done. */
  readonly stage: number;
  /** The pad is there and in use, and is made larger. */
  readonly larger?: boolean;
}

const VAPOUR = 30;
/** The slab stands a little out of the grass, which slopes down to the sea. */
const OVER = 0.12;

/** The launch pad on the headland with its road, and the player's rocket on both. */
export class OwnPad {
  readonly group = new Group();
  /** Everything around the middle of the slab. */
  readonly #slab = new Group();
  readonly #arm: Mesh;
  /** The lower arm, which only a large pad has. */
  readonly #second: Mesh;
  readonly #curtain: Mesh<BufferGeometry, ShaderMaterial>;
  #table: Mesh | null = null;
  #tableFor = '';
  /** The measures of the pad that stands here. */
  size: PadSize = sizeOf(1);
  #level = 0;
  readonly #jib: Mesh;
  readonly #truck = new Group();
  readonly #shade = contactMaterial();
  readonly #rockets: RocketKit;
  readonly vapour: Puffs;
  readonly #puffs: Puff[];
  #model: Mesh | null = null;
  #road: Mesh | null = null;
  #shown = '';
  #recipe = '';
  rocket: RocketModel | null = null;
  /** Half the width of its first stage, m. */
  wide = 0.6;
  /** Half of what it needs to the left and right on the road, with boosters and fins, m. */
  broad = 0.9;
  #lying: Lying = { long: 5, wide: 0.6, low: 0.9, free: 0 };
  /** How much water falls in front of the fire, 0 to 1. */
  water = 0;
  #rolls = 0;
  #aim = 0;
  #on: RocketOnLand['stage'] | null = null;
  #done = false;
  /** Whether a film uses the rocket now. */
  filming = false;
  /** 0 with the arm at the rocket, 1 when it has swung away. */
  arm = 0;
  /** Something has moved that throws a shadow. */
  changed = false;
  /** The middle of the slab, and where the nozzles of the rocket are, m. */
  readonly middle = new Vector3();
  readonly foot = new Vector3();
  readonly #height: (x: number, z: number) => number;

  constructor(
    rockets: RocketKit,
    height: (x: number, z: number) => number,
    pictures: { a: Texture; b: Texture },
    light: { sun: Color; sky: Color },
  ) {
    this.#rockets = rockets;
    this.#height = height;
    const [x, z] = OWN_PAD.at;
    const [w, d] = OWN_PAD.size;
    let top = -Infinity;
    for (const a of [-0.5, 0, 0.5])
      for (const b of [-0.5, 0, 0.5]) top = Math.max(top, height(x + a * w, z + b * d));
    this.middle.set(x, top + OVER, z);
    this.#foot();
    this.#slab.position.copy(this.middle);
    this.#arm = armKit().mesh('own pad arm');
    this.#second = new Mesh(this.#arm.geometry, this.#arm.material);
    this.#second.castShadow = true;
    this.#jib = jib().mesh('own pad crane');
    this.#curtain = new Mesh(curtainShape(sizeOf(2)), curtainMaterial(light));
    this.#curtain.visible = false;
    this.#curtain.renderOrder = 3;
    this.#slab.add(this.#arm, this.#second, this.#jib, this.#curtain);
    this.vapour = new Puffs(VAPOUR, pictures, light);
    this.vapour.mesh.visible = false;
    this.#puffs = Array.from({ length: VAPOUR }, (_, i) => ({
      x: 0,
      y: 0,
      z: 0,
      size: 1,
      turn: i * 2.4,
      cell: i % 4,
      cover: 0,
      heat: 0,
      soot: 0,
      first: i,
    }));
    this.group.add(this.#slab, this.#truck, this.vapour.mesh);
    this.group.visible = false;
  }

  static async load(
    height: (x: number, z: number) => number,
    pictures: { a: Texture; b: Texture },
    light: { sun: Color; sky: Color },
  ): Promise<OwnPad> {
    return new OwnPad(await RocketKit.load(), height, pictures, light);
  }

  /** What stands on the headland. Null for an empty meadow. */
  show(view: PadView | null): void {
    const wanted = JSON.stringify(view);
    if (wanted === this.#shown) return;
    this.#shown = wanted;
    this.changed = true;
    this.group.visible = view !== null;
    if (this.#model) {
      this.#model.removeFromParent();
      this.#model.geometry.dispose();
      this.#model = null;
    }
    this.#done = view !== null && view.level > 0;
    this.#level = view?.level ?? 0;
    this.size = sizeOf(this.#level);
    this.#foot();
    this.#arm.visible = this.#done;
    this.#second.visible = this.#done && this.#level >= 2;
    this.#setTable();
    this.#jib.visible = false;
    if (!view) return;
    this.#road ??= roadKit(this.#height).mesh('own road');
    this.#road.castShadow = false;
    this.group.add(this.#road);
    const grows = this.#done && view.larger === true && view.stage > 0;
    const kit = grows
      ? growingKit(view.stage, view.level)
      : this.#done
        ? padKit(view.level)
        : siteKit(view.stage);
    this.#model = kit.mesh('own pad');
    this.#slab.add(this.#model);
    const crane = grows ? growingCrane(view.stage) : this.#done ? null : craneAt(view.stage);
    if (crane) {
      this.#jib.visible = true;
      this.#jib.position.set(...crane);
    }
  }

  #foot(): void {
    const { x, y, z } = this.middle;
    this.foot.set(x + STAND.x, y + this.size.mount, z + STAND.z);
  }

  /** The table fits the rocket that is there, and the last one until another comes. */
  #setTable(): void {
    const wanted = this.#done ? `${String(this.#level)} ${this.wide.toFixed(2)}` : '';
    if (wanted === this.#tableFor) return;
    this.#tableFor = wanted;
    this.changed = true;
    if (this.#table) {
      this.#table.removeFromParent();
      this.#table.geometry.dispose();
      this.#table = null;
    }
    if (!wanted) return;
    this.#table = tableKit(this.size, this.wide).mesh('own table');
    this.#slab.add(this.#table);
  }

  /** The same recipe always gives the same rocket, so it is only built when something changes. */
  build(plan: RocketPlan, livery: Livery, frost = 0.85): RocketModel {
    const recipe = JSON.stringify([plan, livery, frost]);
    if (this.rocket && recipe === this.#recipe) return this.rocket;
    const [first] = plan.stages;
    this.wide = first ? WIDTHS[first.width].across / 2 : 0.6;
    const last = plan.stages.at(-1);
    this.#top = last ? WIDTHS[last.width].across / 2 : this.wide;
    this.wear(null, livery);
    this.rocket?.removeFromParent();
    this.rocket?.dispose();
    this.#recipe = recipe;
    const design = designOf(plan, livery);
    this.rocket = this.#rockets.build({ ...design, frost }, 'flight');
    BOX.setFromObject(this.rocket);
    const low = Math.max(this.wide, -BOX.min.z, BOX.max.z);
    this.broad = Math.max(low, BOX.max.x, -BOX.min.x);
    const boosters = this.rocket.pieces.get('booster-1');
    const long = this.rocket.height;
    let free = 0;
    if (boosters) free = BOX.setFromObject(boosters.group).max.y / long;
    this.#lying = { long, wide: this.wide, low, free };
    this.#sides = design.boosters?.count === 2;
    this.#setTable();
    return this.rocket;
  }

  /** The crew capsule on the rocket, if people are to fly with it. */
  crewTop: CrewTop | null = null;
  #worn = '';
  /** Puts a crew capsule on the rocket, or its own nose back on it. */
  wear(design: CapsuleDesign | null, livery: Livery): void {
    const wanted = design && this.rocket ? JSON.stringify([design, livery]) : '';
    if (wanted === this.#worn) return;
    this.#worn = wanted;
    this.changed = true;
    this.crewTop?.dispose();
    this.crewTop =
      design && this.rocket
        ? new CrewTop(this.rocket, this.#rockets.surface, livery, design, this.#top)
        : null;
  }

  /** Whether a booster stands where the lower arm would come. */
  #sides = false;

  /** The same rocket as black as after a fire. Whoever asks for it has to throw it away. */
  burnt(plan: RocketPlan, livery: Livery): RocketModel {
    return this.#rockets.build({ ...designOf(plan, livery), soot: 1 }, 'flight');
  }

  /** The paint of all rockets, for whatever they carry. */
  get surface() {
    return this.#rockets.surface;
  }

  showRocket(view: RocketOnLand | null): void {
    if (this.filming) return;
    if (!view) {
      if (this.#on) this.changed = true;
      this.#on = null;
      this.#truck.visible = false;
      if (this.rocket) this.rocket.visible = false;
      return;
    }
    const rocket = this.build(view.plan, view.livery);
    this.wear(view.capsule ?? null, view.livery);
    this.crewTop?.set(-1, 0, 0);
    rocket.visible = true;
    rocket.explode(0);
    if (view.stage === 'pad') {
      if (this.#on !== 'pad') this.changed = true;
      this.#on = 'pad';
      this.#truck.visible = false;
      this.stand();
      return;
    }
    if (this.#on !== 'rolling') {
      this.#rolls = view.share;
      this.#mount(rocket);
      // It moves, so its shadow is the soft patch below it and no real one.
      this.#truck.traverse((part) => (part.castShadow = false));
      this.changed = true;
    }
    this.#on = 'rolling';
    this.#aim = view.share;
    this.#truck.visible = true;
  }

  /** Lays the rocket on its transporter, the nose in front. */
  #mount(rocket: RocketModel): void {
    for (const old of this.#truck.children)
      if (old instanceof Mesh && old.name === 'transporter') old.geometry.dispose();
    this.#truck.clear();
    const shade = new Mesh(FLAT, this.#shade);
    shade.scale.set(Math.max(3.4, this.broad * 2 + 1.2), 1, rocket.height + 6);
    shade.position.set(0, 0.03, 1.4);
    this.#truck.add(transporterKit(this.#lying).mesh('transporter'), rocket, shade);
    rocket.rotation.set(Math.PI / 2, 0, 0);
    rocket.position.set(0, lyingHigh(this.#lying), -rocket.height / 2);
  }

  readonly roadLong = ROAD_LONG;
  #filmed: 'road' | 'raise' | null = null;
  /** The arm that raises the rocket. It comes for the film and goes with it. */
  readonly #raiser = new Group();
  #pistons: Mesh[] = [];

  /** For the film: the transporter at a place of the road. Writes where it is and where it goes. */
  drive(share: number, place: Vector3, way: Vector3): void {
    const { rocket } = this;
    if (!rocket) return;
    if (this.#filmed !== 'road') {
      this.#filmed = 'road';
      this.#raiser.visible = false;
      rocket.visible = true;
      this.#mount(rocket);
      this.#truck.traverse((part) => (part.castShadow = shades(part)));
      this.#truck.visible = true;
    }
    this.#put(share);
    place.copy(this.#truck.position);
    way.copy(WAY).setY(0).normalize();
    this.#driven = share;
  }
  #driven = 0;
  /** A place on the road, m in front of the middle of the transporter. */
  along(ahead: number, place: Vector3, way: Vector3): void {
    roadAt(this.#driven + ahead / ROAD_LONG, place, way);
    way.setY(0).normalize();
  }

  /** For the film: the rocket on its way up, 0 for lying and 1 for standing. */
  raise(up: number, seconds: number): void {
    const { rocket } = this;
    if (!rocket) return;
    const { mount, deck, half } = this.size;
    const off = this.#lying.low + 0.24;
    const [y, z] = [mount + 0.1, STAND.z + off];
    if (this.#filmed !== 'raise') {
      this.#filmed = 'raise';
      this.stand();
      this.#dismiss();
      const pistons = [-0.95, 0.95].map((side) => {
        const piston = pistonKit().mesh('own piston');
        piston.position.set(STAND.x + side, deck, z + (half > 6 ? 1.4 : 2.7));
        return piston;
      });
      this.#pistons = pistons;
      this.#raiser.add(raiserKit(this.#lying).mesh('own raiser'), ...pistons);
      this.#slab.add(this.#raiser);
      this.#raiser.visible = this.#truck.visible = true;
    }
    const [frame] = this.#raiser.children;
    const turn = (1 - up) * (Math.PI / 2);
    // The rocket turns with the arm, around its joint.
    rocket.rotation.set(turn, 0, 0);
    rocket.position.set(STAND.x, y - 0.1 * up + off * Math.sin(turn), z - off * Math.cos(turn));
    frame?.position.set(STAND.x, y, z);
    frame?.rotation.set(turn, 0, 0);
    const reach = Math.max(1.9, rocket.height * 0.36);
    for (const piston of this.#pistons) {
      PLACE.set(piston.position.x, y + Math.cos(turn) * reach, z + Math.sin(turn) * reach);
      WAY.copy(PLACE).sub(piston.position);
      piston.scale.z = WAY.length();
      piston.rotation.x = -Math.atan2(WAY.y, WAY.z);
    }
    // Its load is gone, so the transporter makes room.
    const long = Math.max(4.6, rocket.height + 0.5);
    const { x, z: middle } = this.middle;
    this.#truck.position.set(
      x + STAND.x,
      this.middle.y,
      middle + (half > 6 ? 4 : 1.5) + long / 2 + seconds * 0.9,
    );
    this.#truck.rotation.set(0, 0, 0);
  }

  /** The film of the way is over. */
  endRoad(): void {
    this.#filmed = this.#on = null;
    this.#dismiss();
    this.#raiser.removeFromParent();
    this.#truck.visible = false;
  }
  #dismiss(): void {
    for (const part of this.#raiser.children) if (part instanceof Mesh) part.geometry.dispose();
    this.#raiser.clear();
    this.#pistons = [];
  }

  /** Puts the rocket upright on its table. */
  stand(): void {
    const { rocket } = this;
    if (!rocket) return;
    rocket.traverse((part) => (part.castShadow = shades(part)));
    rocket.rotation.set(0, 0, 0);
    const { mount, tower } = this.size;
    rocket.position.set(STAND.x, mount, STAND.z);
    this.#slab.add(rocket);
    const edge = tower.x + tower.wide / 2;
    const reach = (hull: number) => (STAND.x - edge - hull) / ARM_LONG;
    const { pieces, height } = rocket;
    const shells = pieces.get('fairing-a')?.home.y;
    const highest = tower.high - 1.4;
    if (this.#level < 2) {
      this.#arm.position.set(edge, Math.min(mount + height * 0.66, highest), STAND.z);
      this.#arm.scale.x = reach(this.wide);
    } else {
      // One arm for the top, just below the nose, and one for the first stage.
      const next = pieces.get('stage-2')?.home.y;
      const up = shells === undefined ? height * 0.66 : shells - 1.1;
      this.#arm.position.set(edge, Math.min(mount + up, highest), STAND.z);
      this.#arm.scale.x = reach(this.#top);
      const low = this.#sides ? this.#lying.free * height + 0.2 : (next ?? 0) * 0.62;
      this.#two = next !== undefined && up - low > 2.5;
      this.#second.position.set(edge, mount + (this.#two ? low : 2.2), STAND.z);
      this.#second.scale.x = reach(this.wide);
    }
    this.arm = 0;
  }

  /** Whether the lower arm has something to hold, and half the width of the top stage. */
  #two = false;
  #top = 0.6;
  get topWide(): number {
    return this.#top;
  }

  update(time: number, seconds: number, camera: Camera): void {
    if (!this.group.visible) return;
    this.#arm.rotation.y = this.arm * 1.75;
    // Without anything to hold, the lower arm stays folded back.
    this.#second.rotation.y = this.#two ? this.arm * 1.75 : 1.75;
    this.#curtain.visible = this.water > 0.01 && this.#level >= 2;
    if (this.#curtain.visible) {
      const { uniforms } = this.#curtain.material;
      if (uniforms['time']) uniforms['time'].value = time;
      if (uniforms['much']) uniforms['much'].value = this.water;
    }
    if (this.#jib.visible) {
      const swing = Math.sin(time * 0.17 + 0.6 * Math.sin(time * 0.29));
      // While a rocket may stand here, the crane stays on its own side.
      this.#jib.rotation.y = this.#done ? 0.6 * swing - 2.1 : 0.4 + 1.3 * swing;
    }
    if (this.#on === 'rolling' && !this.filming) {
      // It never arrives before its time, and it never jumps.
      this.#rolls += (this.#aim - this.#rolls) * (1 - Math.exp(-seconds * 1.6));
      this.#drive();
    }
    const steams = this.#done && !this.filming;
    this.vapour.mesh.visible = steams;
    if (steams) this.#steam(time, camera);
  }

  #drive(): void {
    // From in front of the hall to the foot of the podium.
    // A long transporter has to stop earlier, or its tractor would stand in the podium.
    const ahead = Math.max(0, this.#lying.long / 2 - 9) / ROAD_LONG;
    this.#put(0.02 + (0.965 - ahead) * this.#rolls);
  }
  /** Its first and its last wheels are on the road, as with every long load in a bend. */
  #put(share: number): void {
    const apart = Math.min(0.35 * this.#lying.long, 19) / ROAD_LONG;
    roadAt(share - apart, REAR, WAY);
    roadAt(share + apart, PLACE, WAY);
    REAR.y = this.ground(REAR.x, REAR.z);
    PLACE.y = this.ground(PLACE.x, PLACE.z);
    WAY.subVectors(PLACE, REAR).normalize();
    this.#truck.position.addVectors(PLACE, REAR).multiplyScalar(0.5);
    this.#truck.rotation.set(-Math.asin(WAY.y), Math.atan2(WAY.x, WAY.z), 0, 'YXZ');
  }
  /** The height of the road and of the slab. The road climbs to the edge of the slab. */
  ground(x: number, z: number): number {
    const edge = OWN_PAD.at[1] + OWN_PAD.size[1] / 2 + 1;
    const on = x > 100 ? Math.min(1, Math.max(0, (edge + 7 - z) / 7)) : 0;
    return on >= 1 ? this.middle.y : mix(this.#height(x, z) + 0.1, this.middle.y, on);
  }

  /** Cold oxygen steams out of the tank, and out of the rocket when it is full. */
  #steam(time: number, camera: Camera): void {
    const full = this.#on === 'pad' && this.rocket !== null;
    const { x, y, z } = this.middle;
    const high = this.rocket?.height ?? 5;
    this.#puffs.forEach((puff, i) => {
      const own = full && i >= 10;
      const life = own ? 3.4 : 2.6;
      const age = (time * 0.8 + i * 1.37) % life;
      const s = age / life;
      const drift = 0.9 * age + 0.25 * age * age;
      const wave = Math.sin(i * 12.9 + Math.floor((time * 0.8 + i * 1.37) / life) * 4.1);
      if (own) {
        const low = i % 3 === 0;
        puff.x = x + STAND.x + this.wide * 0.92 + drift * 0.7;
        puff.y = y + this.size.mount + high * (low ? 0.3 : 0.62) - (low ? 0.8 : 0.35) * age;
        puff.z = z + STAND.z + wave * 0.45 + 0.35;
        puff.size = 0.22 + s * 1.15;
        puff.cover = 0.34 * Math.min(1, s * 6) * (1 - s);
      } else {
        const seen = i < 10;
        puff.x = x + VENT[0] + drift;
        puff.y = y + VENT[1] + age * 0.5 + wave * 0.1;
        puff.z = z + VENT[2] + wave * 0.3;
        puff.size = 0.2 + s * 1.1;
        puff.cover = seen ? 0.3 * Math.min(1, s * 6) * (1 - s) : 0;
      }
      puff.turn = i * 2.4 + age * 0.3;
    });
    this.vapour.draw(this.#puffs, camera);
  }

  /** Where the camera looks when the player visits the pad: at the rocket, m over the slab. */
  get heart(): number {
    return this.size.mount + (this.rocket && this.#on === 'pad' ? this.rocket.height * 0.4 : 1.5);
  }
}

/** The length of the arm as it is built, m. */
const ARM_LONG = 1.86;
/** Falling water: white threads that never stand still. */
const curtainMaterial = (light: { sun: Color; sky: Color }) =>
  new ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      much: { value: 0 },
      sun: { value: light.sun },
      sky: { value: light.sky },
    },
    vertexShader: /* glsl */ `
      varying vec2 at;
      void main() {
        at = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform float much;
      uniform vec3 sun;
      uniform vec3 sky;
      varying vec2 at;
      float dice(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      float soft(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(dice(i), dice(i + vec2(1, 0)), f.x),
          mix(dice(i + vec2(0, 1)), dice(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        // It falls faster further down, and the front of it comes down first.
        float fall = sqrt(max(1.0 - at.y, 0.0));
        float down = fall * 2.2 - time * 3.4;
        float thread = soft(vec2(at.x * 9.0, down * 2.0)) * 0.6 + soft(vec2(at.x * 23.0, down * 5.0)) * 0.4;
        float cover = smoothstep(0.25, 0.75, thread) * 0.62 + 0.2;
        cover *= smoothstep(1.0 - much * 1.05, 1.08 - much * 1.05, at.y) * min(1.0, much * 3.0);
        cover = max(cover, 0.0);
        vec3 color = (sun * 0.16 + sky * 0.5) * (0.62 + 0.5 * thread);
        gl_FragColor = vec4(color, cover);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });

const mix = (a: number, b: number, s: number) => a + (b - a) * s;
/** Letters and the soft patch on the ground throw no shadow. */
export const shades = (part: Object3D) =>
  part instanceof Mesh && part.geometry !== FLAT && !(part.material as Material).transparent;
const FLAT = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const BOX = new Box3();
const PLACE = new Vector3();
const WAY = new Vector3();
const REAR = new Vector3();
