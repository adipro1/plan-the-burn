import { type Group, Mesh, type MeshStandardMaterial, type Object3D } from 'three';
import { buildAstronaut } from '../../../moon/person.ts';
import { Yard } from '../../../moon/craft.ts';
import type { Livery } from '../../../rocket/looks.ts';
import { weld } from './weld.ts';

export type SuitPose = 'climb' | 'work' | 'hold' | 'drift' | 'tape' | 'wave' | 'float' | 'pull';

/** Bends of the joints, rad: arms and legs as forwards, outwards, and the bend of elbow or knee. */
interface Bends {
  readonly arms: readonly [Limb, Limb];
  readonly legs: readonly [Limb, Limb];
  readonly chest: number;
  readonly head: number;
}
type Limb = readonly [ahead: number, out: number, bend: number];
const BENDS: Readonly<Record<SuitPose, Bends>> = {
  climb: {
    arms: [
      [1.75, 0.25, 0.4],
      [1.75, 0.25, 0.4],
    ],
    legs: [
      [0.45, 0.12, 0.8],
      [0.45, 0.12, 0.8],
    ],
    chest: -0.08,
    head: 0.22,
  },
  work: {
    arms: [
      [1.25, 0.2, 0.55],
      [1.42, 0.22, 0.4],
    ],
    legs: [
      [0.7, 0.16, 1.1],
      [0.42, 0.18, 0.9],
    ],
    chest: -0.14,
    head: -0.08,
  },
  hold: {
    arms: [
      [1.35, 0.35, 0.75],
      [0.55, 0.45, 0.7],
    ],
    legs: [
      [0.75, 0.16, 1.0],
      [0.35, 0.16, 0.7],
    ],
    chest: -0.04,
    head: 0.02,
  },
  float: {
    arms: [
      [0.7, 0.55, 0.7],
      [0.75, 0.55, 0.75],
    ],
    legs: [
      [0.55, 0.16, 0.8],
      [0.3, 0.16, 0.6],
    ],
    chest: -0.05,
    head: 0.05,
  },
  drift: {
    arms: [
      [1.9, 0.9, 0.3],
      [1.5, 1.2, 0.35],
    ],
    legs: [
      [0.7, 0.35, 0.5],
      [0.05, 0.4, 0.9],
    ],
    chest: 0.06,
    head: 0.1,
  },
  tape: {
    arms: [
      [1.15, 0.1, 0.95],
      [1.3, 0.1, 0.9],
    ],
    legs: [
      [0.7, 0.16, 1.05],
      [0.45, 0.16, 0.9],
    ],
    chest: -0.16,
    head: -0.25,
  },
  wave: {
    arms: [
      [1.1, 0.35, 0.7],
      [0.4, 2.3, 0.25],
    ],
    legs: [
      [0.6, 0.16, 0.9],
      [0.3, 0.16, 0.7],
    ],
    chest: 0,
    head: 0.05,
  },
  pull: {
    arms: [
      [1.55, 0.2, 0.2],
      [1.6, 0.2, 0.15],
    ],
    legs: [
      [1.25, 0.2, 0.9],
      [1.3, 0.2, 0.95],
    ],
    chest: -0.2,
    head: -0.1,
  },
};

const joints = (group: Object3D | undefined): Object3D[] =>
  (group?.children ?? []).filter((one) => !one.children.some((child) => child instanceof Mesh));

/** Somebody in the thick suit without any ground under the boots. The middle of the body is at 0. */
export class Spacewalker {
  readonly object: Group;
  readonly #chest: Object3D | undefined;
  readonly #head: Object3D | undefined;
  readonly #arms: readonly (readonly [Object3D | undefined, Object3D | undefined])[];
  readonly #legs: readonly (readonly [Object3D | undefined, Object3D | undefined])[];
  readonly #yard: Yard;
  readonly gloves: readonly (Object3D | undefined)[];
  readonly helmet: Object3D | undefined;
  pose: SuitPose = 'hold';
  /** Where the head turns to, rad. */
  looks = 0;
  #settled = false;

  constructor(surface: MeshStandardMaterial, livery: Livery) {
    this.#yard = new Yard(surface, livery);
    const made = buildAstronaut(this.#yard, true, 'moon');
    this.object = made.object;
    const hips = made.object.children[0];
    if (hips) hips.position.y = -0.28;
    const [chest, ...thighs] = joints(hips);
    const [head, ...arms] = joints(chest);
    this.#chest = chest;
    this.#head = this.helmet = head;
    this.#arms = arms.map((arm) => [arm, joints(arm)[0]] as const);
    this.#legs = thighs.map((thigh) => [thigh, joints(thigh)[0]] as const);
    this.gloves = this.#arms.map(([, fore]) => fore);
    weld(made.object);
  }

  update(seconds: number, clock: number): void {
    const bends = BENDS[this.pose];
    const k = this.#settled ? 1 - Math.exp(-seconds * 4.2) : 1;
    this.#settled = true;
    const to = (one: Object3D | undefined, x: number, y: number, z: number) => {
      if (!one) return;
      const { rotation } = one;
      rotation.set(
        rotation.x + (x - rotation.x) * k,
        rotation.y + (y - rotation.y) * k,
        rotation.z + (z - rotation.z) * k,
      );
    };
    const { pose } = this;
    for (const i of [0, 1] as const) {
      const side = i === 0 ? -1 : 1;
      let [ahead, out, bend] = bends.arms[i];
      const own = clock * 2.6 + i * Math.PI;
      if (pose === 'climb') {
        ahead += 0.5 * Math.sin(own);
        bend += 0.35 * Math.max(0, -Math.sin(own));
      }
      if (pose === 'work' && i === 1) {
        bend += 0.2 * Math.sin(clock * 5.2);
        ahead += 0.08 * Math.sin(clock * 5.2 + 0.6);
      }
      if (pose === 'pull') {
        bend += 0.12 * Math.sin(clock * 3.1);
        ahead += 0.04 * Math.sin(clock * 23);
      }
      if (pose === 'drift') {
        ahead += 0.55 * Math.sin(clock * 2.3 + i * 2);
        out += 0.3 * Math.sin(clock * 1.9 + i);
      }
      if (pose === 'tape' && i === 1) {
        ahead += 0.16 * Math.sin(clock * 3.6);
        out += 0.16 * Math.cos(clock * 3.6);
      }
      if (pose === 'wave' && i === 1) bend += 0.4 * Math.sin(clock * 5.6);
      to(this.#arms[i]?.[0], -side * out, 0, ahead + 0.025 * Math.sin(clock * 0.9 + i));
      to(this.#arms[i]?.[1], 0, 0, bend);
      const [hip, spread, knee] = bends.legs[i];
      const kick =
        pose === 'climb'
          ? 0.2 * Math.sin(own + 1)
          : pose === 'drift'
            ? 0.35 * Math.sin(clock * 2.1 + i * 2.6)
            : 0.05 * Math.sin(clock * 0.7 + i * 2);
      to(this.#legs[i]?.[0], -side * spread, 0, hip + kick);
      to(this.#legs[i]?.[1], 0, 0, -(knee + kick * 0.6));
    }
    to(this.#chest, 0, 0, bends.chest + 0.012 * Math.sin(clock * 1.5));
    to(this.#head, 0, this.looks, bends.head + 0.03 * Math.sin(clock * 0.5));
  }
  dispose(): void {
    this.#yard.dispose();
  }
}
