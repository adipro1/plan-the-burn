import { type Camera, type Color, Group, Mesh, PlaneGeometry, type Texture, Vector3 } from 'three';
import { WIDTHS } from '../../../data/company/rockets.ts';
import { OWN_PAD } from '../../../data/land.ts';
import type { RocketPlan } from '../../../game/company/rocket/design.ts';
import { designOf } from '../../rocket/fromPlan.ts';
import { RocketKit, type RocketModel } from '../../rocket/buildRocket.ts';
import type { Livery } from '../../rocket/looks.ts';
import { contactMaterial } from '../Paint.ts';
import { jib } from '../Works.ts';
import { type Puff, Puffs } from '../Puffs.ts';
import {
  ROAD_LONG,
  STAND,
  TOWER,
  VENT,
  armKit,
  craneAt,
  padKit,
  pistonKit,
  raiserKit,
  roadAt,
  roadKit,
  siteKit,
  transporterKit,
} from './Pad.ts';

/** The rocket that can be seen on the land: on its way to the pad, or on it. */
export interface RocketOnLand {
  readonly plan: RocketPlan;
  readonly livery: Livery;
  readonly stage: 'rolling' | 'pad';
  /** How far it has come, 0 to 1. */
  readonly share: number;
}

export interface PadView {
  readonly level: number;
  /** The picture of the building site, 0 when it is done. */
  readonly stage: number;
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
    this.foot.set(x + STAND.x, this.middle.y + STAND.mount, z + STAND.z);
    this.#slab.position.copy(this.middle);
    this.#arm = armKit().mesh('own pad arm');
    this.#jib = jib().mesh('own pad crane');
    this.#slab.add(this.#arm, this.#jib);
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
    this.#arm.visible = this.#done;
    this.#jib.visible = false;
    if (!view) return;
    this.#road ??= roadKit(this.#height).mesh('own road');
    this.#road.castShadow = false;
    this.group.add(this.#road);
    const kit = this.#done ? padKit(view.level) : siteKit(view.stage);
    this.#model = kit.mesh('own pad');
    this.#slab.add(this.#model);
    const crane = this.#done ? null : craneAt(view.stage);
    if (crane) {
      this.#jib.visible = true;
      this.#jib.position.set(...crane);
    }
  }

  /** The same recipe always gives the same rocket, so it is only built when something changes. */
  build(plan: RocketPlan, livery: Livery, frost = 0.85): RocketModel {
    const recipe = JSON.stringify([plan, livery, frost]);
    if (this.rocket && recipe === this.#recipe) return this.rocket;
    const [first] = plan.stages;
    this.wide = first ? WIDTHS[first.width].across / 2 : 0.6;
    this.rocket?.removeFromParent();
    this.rocket?.dispose();
    this.#recipe = recipe;
    this.rocket = this.#rockets.build({ ...designOf(plan, livery), frost }, 'flight');
    return this.rocket;
  }

  /** The same rocket as black as after a fire. Whoever asks for it has to throw it away. */
  burnt(plan: RocketPlan, livery: Livery): RocketModel {
    return this.#rockets.build({ ...designOf(plan, livery), soot: 1 }, 'flight');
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
    shade.scale.set(3.4, 1, rocket.height + 6);
    shade.position.set(0, 0.03, 1.4);
    this.#truck.add(transporterKit(rocket.height).mesh('transporter'), rocket, shade);
    rocket.rotation.set(Math.PI / 2, 0, 0);
    rocket.position.set(0, 1.35 + Math.max(0.9, this.wide), -rocket.height / 2);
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
      this.#truck.traverse((part) => (part.castShadow = part instanceof Mesh && !isPatch(part)));
      this.#truck.visible = true;
    }
    this.#put(share);
    place.copy(this.#truck.position);
    way.copy(WAY).setY(0).normalize();
  }

  /** For the film: the rocket on its way up, 0 for lying and 1 for standing. */
  raise(up: number, seconds: number): void {
    const { rocket } = this;
    if (!rocket) return;
    const off = this.wide + 0.24;
    const [y, z] = [STAND.mount + 0.1, STAND.z + off];
    if (this.#filmed !== 'raise') {
      this.#filmed = 'raise';
      this.stand();
      this.#dismiss();
      const pistons = [-0.95, 0.95].map((side) => {
        const piston = pistonKit().mesh('own piston');
        piston.position.set(STAND.x + side, STAND.deck, z + 2.7);
        return piston;
      });
      this.#pistons = pistons;
      this.#raiser.add(raiserKit(rocket.height, this.wide).mesh('own raiser'), ...pistons);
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
    this.#truck.position.set(x + STAND.x, this.middle.y, middle + 1.5 + long / 2 + seconds * 0.9);
    this.#truck.rotation.y = 0;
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
    rocket.traverse((part) => (part.castShadow = part instanceof Mesh));
    rocket.rotation.set(0, 0, 0);
    rocket.position.set(STAND.x, STAND.mount, STAND.z);
    this.#slab.add(rocket);
    this.#arm.position.set(
      TOWER.x + TOWER.wide / 2,
      Math.min(STAND.mount + rocket.height * 0.66, TOWER.high - 1.4),
      TOWER.z,
    );
    this.#arm.scale.x = (STAND.x - TOWER.x - TOWER.wide / 2 - this.wide) / 1.86;
    this.arm = 0;
  }

  update(time: number, seconds: number, camera: Camera): void {
    if (!this.group.visible) return;
    this.#arm.rotation.y = this.arm * 1.75;
    if (this.#jib.visible)
      this.#jib.rotation.y = 0.4 + 1.3 * Math.sin(time * 0.17 + 0.6 * Math.sin(time * 0.29));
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
    this.#put(0.02 + 0.965 * this.#rolls);
  }
  #put(share: number): void {
    roadAt(share, PLACE, WAY);
    const y = this.ground(PLACE.x, PLACE.z);
    this.#truck.position.set(PLACE.x, y, PLACE.z);
    this.#truck.rotation.y = Math.atan2(WAY.x, WAY.z);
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
        puff.x = x + STAND.x + 0.55 + drift * 0.7;
        puff.y = y + STAND.mount + high * (low ? 0.3 : 0.62) - (low ? 0.8 : 0.35) * age;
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
    return STAND.mount + (this.rocket && this.#on === 'pad' ? this.rocket.height * 0.4 : 1.5);
  }
}

const mix = (a: number, b: number, s: number) => a + (b - a) * s;
/** The soft patch below something. */
const isPatch = (part: Mesh) => part.geometry === FLAT;
const FLAT = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const PLACE = new Vector3();
const WAY = new Vector3();
