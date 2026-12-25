import {
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  type Object3D,
  Quaternion,
  type Texture,
  Vector3,
} from 'three';
import { kitOf } from '../../../../game/company/rocket/comeback.ts';
import type { RocketPlan } from '../../../../game/company/rocket/design.ts';
import type { RocketKit, RocketModel } from '../../../rocket/buildRocket.ts';
import { designOf } from '../../../rocket/fromPlan.ts';
import { type Livery, looksOf } from '../../../rocket/looks.ts';
import { shadeOf } from '../../../rocket/shade.ts';
import { Shape } from '../../../rocket/Shape.ts';
import { Flame } from '../../Flame.ts';

const FEET = 4;
/** A leg opens so far that its foot is this much below the engines, as a share of its reach. */
const CLEAR = 0.16;

/** What moves on it. */
export interface StagePose {
  /** 0 with the legs along the hull, 1 for standing on them. */
  readonly legs: number;
  /** This leg does not lock, and folds again by so much. */
  readonly weak?: number;
  /** 0 with the fins along the hull, 1 for steering, and how far they turn, -1 to 1. */
  readonly fins: number;
  readonly steer: number;
  /** Seconds, for the small corrections. */
  readonly time: number;
}

/**
 * A first stage with its four legs and its four fins, clean before the flight and black after it.
 * Its origin is where it stands: in the middle, on the ground.
 */
export class ComebackStage {
  readonly group = new Group();
  readonly #clean: RocketModel;
  readonly #used: RocketModel;
  readonly #legs: InstancedMesh;
  readonly #struts: InstancedMesh;
  readonly #fins: InstancedMesh;
  /** The fire of the engines it lands on, and of all that brake it higher up. */
  readonly #one: Flame;
  readonly #many: Flame;
  readonly #r: number;
  /** m from the ground to the mouth of the engines and to the plate they hang from. */
  readonly clear: number;
  readonly plate: number;
  /** m from the ground to its upper rim, and from its axis to a foot. */
  readonly tall: number;
  readonly foot: number;
  readonly #joint: number;
  readonly #leg: number;
  readonly #open: number;
  readonly #finAt: number;

  constructor(kit: RocketKit, plan: RocketPlan, livery: Livery, noise: Texture, length: number) {
    const design = designOf(plan, livery);
    this.#clean = kit.build({ ...design, boosters: null, soot: 0.1 }, 'hall');
    this.#used = kit.build({ ...design, boosters: null, soot: 1 }, 'hall');
    const [first] = design.stages;
    const r = (this.#r = (first?.diameter ?? 3) / 2);
    this.foot = kitOf(plan).foot;
    this.clear = this.foot * CLEAR;
    const engines = this.#clean.nozzles.filter(({ piece }) => piece.startsWith('stage-1'));
    const hangs = this.#clean.pieces.get('stage-1-tank')?.home.y ?? 1;
    this.plate = this.clear + hangs;
    this.tall = this.clear + length;
    for (const model of [this.#clean, this.#used]) {
      for (const { key, group } of model.pieces.values())
        if (!key.startsWith('stage-1')) group.removeFromParent();
      model.position.y = this.clear;
      model.traverse(shadow);
      this.group.add(model);
    }
    blacken(this.#used, length);
    // The leg turns around its joint low on the hull, and its foot has to reach the ground.
    this.#joint = this.plate + r * 0.32;
    const out = this.foot - r - 0.06;
    this.#leg = Math.hypot(out, this.#joint - 0.1);
    this.#open = Math.PI - Math.atan2(out, this.#joint - 0.1);
    const looks = looksOf(livery);
    const make = (add: (s: Shape) => void, reach: number) => {
      const shape = new Shape(looks, 0.6);
      add(shape);
      return shape.finish((p, n, i) => shadeOf(p, n, i, 0.03, reach));
    };
    const { surface } = kit;
    this.#legs = four(
      make((s) => addLeg(s, this.#leg, r), 0.4),
      surface,
    );
    this.#struts = four(
      make((s) => addStrut(s, r), 0.3),
      surface,
    );
    this.#fins = four(
      make((s) => addGridFin(s, r), 0.25),
      surface,
    );
    this.#finAt = this.plate + (first?.length ?? length) - r * 0.3;
    const mouth = engines.reduce((most, { r: one }) => Math.max(most, one), 0.1);
    const middle = engines.find(({ at }) => Math.hypot(at.x, at.z) < 0.01) ?? engines[0];
    this.#one = new Flame(noise, mouth * 0.92, false, 1.5);
    if (middle) {
      this.#one.mesh.position.set(middle.at.x, this.clear, middle.at.z);
      // An engine at the side turns, so that it pushes through the middle of the stage.
      this.#one.mesh.rotation.set(-middle.at.z / length, 0, middle.at.x / length);
    }
    const around = engines.reduce((most, { at }) => Math.max(most, Math.hypot(at.x, at.z)), 0);
    this.#many = new Flame(noise, Math.max(mouth, around * 0.6 + mouth * 0.6), false, 1.4);
    this.#many.mesh.position.y = this.clear;
    this.group.add(this.#legs, this.#struts, this.#fins, this.#one.mesh, this.#many.mesh);
    this.black = 0;
    this.pose({ legs: 0, fins: 0, steer: 0, time: 0 });
  }

  /** Before the fire it is clean, afterwards it is black. */
  set black(black: number) {
    this.#clean.visible = black < 0.5;
    this.#used.visible = black >= 0.5;
  }

  /** The fire below it. `many` for all engines that brake it, and `thin` for the air there. */
  burn(power: number, many: boolean, thin: number, time: number, floor = -1e9): void {
    this.#one.set({ power: many ? 0 : power, thin, time }, floor);
    this.#many.set({ power: many ? power : 0, thin, time }, floor);
  }

  pose({ legs, weak = 0, fins, steer, time }: StagePose): void {
    const r = this.#r;
    for (let i = 0; i < FEET; i++) {
      const turn = Math.PI / 4 + (i / FEET) * Math.PI * 2;
      // They do not open quite together.
      const late = Math.min(1, Math.max(0, legs * 1.18 - 0.06 * i));
      const own = late - (i === 0 ? weak : 0);
      const angle = 0.02 + (this.#open - 0.02) * own;
      SPIN.setFromAxisAngle(UP, turn);
      TILT.setFromAxisAngle(SIDE, angle);
      AT.set(0, this.#joint, r + 0.06).applyQuaternion(SPIN);
      this.#legs.setMatrixAt(i, MOVE.compose(AT, SPIN.multiply(TILT), ONE));
      // The strut slides out of the hull and holds the leg at two thirds of its length.
      const [a, b] = [this.#joint + this.#leg * 0.66, r + 0.02];
      const [y, z] = [
        this.#joint + Math.cos(angle) * this.#leg * 0.7,
        r + 0.06 + Math.sin(angle) * this.#leg * 0.7,
      ];
      const long = Math.max(0.05, Math.hypot(y - a, z - b));
      SPIN.setFromAxisAngle(UP, turn);
      TILT.setFromAxisAngle(SIDE, Math.atan2(z - b, y - a));
      AT.set(0, a, b).applyQuaternion(SPIN);
      this.#struts.setMatrixAt(i, MOVE.compose(AT, SPIN.multiply(TILT), SIZE.set(1, long, 1)));

      const at = (i / FEET) * Math.PI * 2;
      const twitch = fins * (0.42 * steer * Math.cos(at) + 0.05 * Math.sin(time * 9 + i * 2.2));
      SPIN.setFromAxisAngle(UP, at);
      TILT.setFromAxisAngle(SIDE, -(1 - fins) * 1.5);
      ROLL.setFromAxisAngle(FRONT, twitch);
      AT.set(0, this.#finAt, r + 0.02).applyQuaternion(SPIN);
      this.#fins.setMatrixAt(i, MOVE.compose(AT, SPIN.multiply(TILT).multiply(ROLL), ONE));
    }
    for (const mesh of [this.#legs, this.#struts, this.#fins])
      mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.#clean.dispose();
    this.#used.dispose();
    for (const mesh of [this.#legs, this.#struts, this.#fins]) {
      mesh.geometry.dispose();
      mesh.dispose();
    }
    for (const { mesh } of [this.#one, this.#many]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}

const shadow = (part: Object3D) => {
  if (!(part instanceof Mesh)) return;
  part.castShadow = !(part.material as MeshStandardMaterial).transparent;
  part.receiveShadow = true;
};
/**
 * Soot from the fire that it flew through tail first: thick below, in streaks up to the top, and a
 * pale band where the tank was so cold that ice kept it clean.
 */
function blacken(model: RocketModel, length: number): void {
  const base = model.pieces.get('stage-1-tank')?.home.y ?? 0;
  for (const { key, group, home } of model.pieces.values())
    for (const part of group.children) {
      if (!(part instanceof Mesh) || part instanceof InstancedMesh || !key.startsWith('stage-1'))
        continue;
      const old = (part as Mesh).geometry;
      if (!old.hasAttribute('coat')) continue;
      const shape = old.clone();
      model.own(shape);
      const place = shape.getAttribute('position');
      const soot = shape.getAttribute('coat');
      for (let i = 0; i < place.count; i++) {
        const share = (place.getY(i) + home.y - base) / length;
        const turn = Math.atan2(place.getX(i), place.getZ(i));
        const streak =
          0.5 +
          0.28 * Math.sin(turn * 5 + 1) +
          0.16 * Math.sin(turn * 11 + 2) +
          0.1 * Math.sin(turn * 23);
        const pale = share > 0.36 && share < 0.56 ? 0.45 : 1;
        const much = Math.max(0, 0.92 - 0.6 * Math.max(0, share)) * (0.5 + 0.75 * streak) * pale;
        soot.setY(i, Math.max(soot.getY(i), Math.min(1, much)));
      }
      (part as Mesh).geometry = shape;
    }
}

function four(shape: Mesh['geometry'], surface: MeshStandardMaterial): InstancedMesh {
  const mesh = new InstancedMesh(shape, surface, FEET);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** A leg that points up along the hull, its outside at +z. It is a shell with a foot at its end. */
function addLeg(s: Shape, long: number, r: number): void {
  const [low, high] = [r * 0.44, r * 0.2];
  s.turned(-Math.PI / 2, () => {
    s.at(0.05, 0, 0, () => {
      s.plate(
        'carbon',
        [
          [-low, 0],
          [low, 0],
          [low * 0.92, long * 0.3],
          [high, long * 0.95],
          [-high, long * 0.95],
          [-low * 0.92, long * 0.3],
        ],
        0.1,
        Array.from({ length: 6 }, () => 0.035),
      );
    });
  });
  // A ridge that keeps it stiff, a stripe in the colour of the agency, and its joint.
  s.along([0, 0.05, 0.1], [0, long * 0.94, 0.06], (l) => {
    s.box('dark', [0, l / 2, 0.03], [r * 0.13, l, 0.09], 0.02);
  });
  s.box('accent', [0, long * 0.8, 0.055], [high * 2.2, long * 0.045, 0.125], 0.01);
  s.bar('steel', [-low * 1.05, 0, 0], [low * 1.05, 0, 0], 0.06, 14);
  s.at(0, long, 0, () => {
    s.box('dull', [0, 0.02, -0.02], [r * 0.36, 0.16, r * 0.3], 0.03);
    s.box('rubber', [0, 0.11, -0.02], [r * 0.42, 0.05, r * 0.36], 0.02);
  });
}

/** One metre of the strut, along +y. */
function addStrut(s: Shape, r: number): void {
  s.bar('bright', [0, 0, 0], [0, 1, 0], r * 0.055, 14);
  s.bar('dull', [0, 0, 0], [0, 0.5, 0], r * 0.085, 14);
}

/** A fin like a grate. It reaches out along +z and the air goes through it along y. */
function addGridFin(s: Shape, r: number): void {
  const wide = r * 0.86;
  const long = r * 1.02;
  const chord = r * 0.17;
  const from = r * 0.22;
  const thin = Math.max(0.012, r * 0.016);
  s.bar('dull', [0, 0, -0.05], [0, 0, from], r * 0.075, 16);
  s.box('dark', [0, 0, 0.02], [r * 0.34, r * 0.3, 0.1], 0.02);
  for (const side of [-1, 1])
    s.box(
      'smooth',
      [(side * wide) / 2, 0, from + long / 2],
      [thin * 2.4, chord, long + thin * 2],
      0.006,
    );
  for (const end of [0, 1])
    s.box('smooth', [0, 0, from + end * long], [wide, chord, thin * 2.4], 0.006);
  // Slats in both diagonals, cut off at the frame.
  const gap = r * 0.2;
  for (const way of [-1, 1])
    for (let c = -wide / 2 + gap * 0.5; c < wide / 2 + long; c += gap) {
      // The line runs from the lower side upwards at 45 degrees: x = way * (c - z).
      const z0 = Math.max(0, c - wide / 2);
      const z1 = Math.min(long, c + wide / 2);
      if (z1 - z0 < 0.02) continue;
      s.along([way * (c - z0), 0, from + z0], [way * (c - z1), 0, from + z1], (l) => {
        s.box('smooth', [0, l / 2, 0], [thin, l, chord * 0.94], 0);
      });
    }
}

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);
const FRONT = new Vector3(0, 0, 1);
const ONE = new Vector3(1, 1, 1);
const AT = new Vector3();
const SIZE = new Vector3();
const SPIN = new Quaternion();
const TILT = new Quaternion();
const ROLL = new Quaternion();
const MOVE = new Matrix4();
