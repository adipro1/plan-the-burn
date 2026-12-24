import {
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
} from 'three';
import { Kit, type LookName } from '../../Kit.ts';
import { makeOutdoor } from '../../outdoor.ts';
import { boatKit } from '../Pad.ts';

/** Somebody who can throw up their arms. */
interface Fan {
  readonly group: Group;
  readonly arms: Mesh;
  /** When in the beat they jump. */
  readonly late: number;
}

const SHOULDER = 1.42;

function body(coat: LookName, hat: LookName, vest: boolean): Kit {
  const kit = new Kit();
  for (const side of [-0.1, 0.1]) {
    kit.tube([side, 0.06, 0], 0.085, 0.8, 'navy', { top: 0.095, sides: 10 });
    kit.box([side, 0, 0.05], [0.13, 0.1, 0.28], 'black');
  }
  kit.tube([0, 0.82, 0], 0.17, 0.62, coat, { top: 0.21, sides: 12 });
  kit.ball([0, 1.44, 0], 0.2, coat, { flat: 0.5, sides: 12 });
  if (vest) kit.tube([0, 0.9, 0], 0.215, 0.32, 'yellow', { top: 0.23, sides: 12 });
  kit.tube([0, 1.5, 0], 0.055, 0.1, 'sand', { sides: 8 });
  kit.ball([0, 1.69, 0], 0.125, 'sand', { flat: 1.15, sides: 12 });
  kit.dome([0, 1.72, -0.01], 0.14, hat, 12);
  if (hat === 'plank') kit.tube([0, 1.72, 0], 0.27, 0.025, hat, { sides: 16 });
  return kit;
}

/** Both arms, straight up, turning around the shoulders. */
function arms(coat: LookName): Kit {
  const kit = new Kit();
  for (const side of [-1, 1]) {
    kit.beam([side * 0.22, 0, 0], [side * 0.33, 0.3, 0.02], 0.12, coat, 8);
    kit.beam([side * 0.33, 0.3, 0.02], [side * 0.27, 0.58, 0.05], 0.1, coat, 8);
    kit.ball([side * 0.27, 0.62, 0.05], 0.06, 'sand', { sides: 8 });
  }
  return kit;
}

function person(coat: LookName, hat: LookName, late: number, vest = true): Fan {
  const group = new Group();
  const up = arms(coat).mesh('arms');
  up.position.y = SHOULDER;
  group.add(body(coat, hat, vest).mesh('person'), up);
  return { group, arms: up, late };
}

/** Hanging arms rise with the joy, 0 to 1. */
function wave({ group, arms: up, late }: Fan, joy: number, time: number, floor: number): void {
  const beat = time * 7.4 + late * 6;
  up.rotation.x = Math.PI * (1 - joy) * 0.97 + joy * 0.22 * Math.sin(beat);
  group.position.y = floor + joy * 0.17 * Math.max(0, Math.sin(beat * 0.5 + late * 3));
}

/** The boat that waits, with people on its deck, and everything that floats around the capsule. */
export class SeaPlace {
  readonly group = new Group();
  readonly #boat = new Group();
  readonly #fans: Fan[] = [];
  readonly #ring: Mesh<RingGeometry, MeshBasicMaterial>;
  readonly #dye: Mesh<CircleGeometry, MeshBasicMaterial>;

  constructor() {
    this.#boat.add(boatKit().mesh('boat'));
    const crew = [
      ['orange', 'yellow', 0.72, -3.25, 0.1],
      ['sky', 'navy', 0.86, -2.4, 0.45],
      ['orange', 'gloss', 0.9, -1.55, 0.8],
      ['red', 'navy', 0.92, -0.72, 0.3],
    ] as const;
    for (const [coat, hat, x, z, late] of crew) {
      const fan = person(coat, hat, late);
      fan.group.position.set(x, 0.82, z);
      // Towards the capsule, when the boat lies beside it.
      fan.group.rotation.y = 1.5 + late * 0.4;
      this.#fans.push(fan);
      this.#boat.add(fan.group);
    }
    this.#ring = new Mesh(
      new RingGeometry(0.74, 1, 56).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: 0xe4eef2, transparent: true, depthWrite: false }),
    );
    this.#dye = new Mesh(
      new CircleGeometry(1, 40).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: 0x4fd08a, transparent: true, depthWrite: false }),
    );
    this.#ring.renderOrder = this.#dye.renderOrder = 3;
    this.group.add(this.#boat, this.#ring, this.#dye);
    this.group.visible = false;
  }

  /**
   * `wet` is how long the capsule has been in the water, s, and `near` how close the boat has come.
   * `rough` lets the waves roll it more.
   */
  update(wet: number, near: number, joy: number, rough: number, time: number, boat: boolean): void {
    this.#boat.visible = boat;
    const k = 1 + rough * 1.6;
    this.#boat.position.set(
      12 - 6.4 * near,
      0.08 + 0.13 * k * Math.sin(time * 1.1),
      -13 + 8.2 * near,
    );
    this.#boat.rotation.set(
      0.03 * k * Math.sin(time * 0.9),
      -1.05 - (1.4 * Math.max(0, near - 0.35)) / 0.65,
      0.045 * k * Math.sin(time * 1.3),
    );
    for (const fan of this.#fans) wave(fan, joy, time, 0.82);
    this.#ring.visible = wet > 0 && wet < 6;
    if (this.#ring.visible) {
      this.#ring.scale.setScalar(0.8 + 3.4 * wet);
      this.#ring.position.y = 0.17;
      this.#ring.material.opacity = 0.55 * Math.exp(-wet * 0.9);
    }
    this.#dye.visible = wet > 1;
    if (!this.#dye.visible) return;
    this.#dye.position.set(0.3, 0.14, 0.1);
    this.#dye.scale.set(
      1 + 2.6 * (1 - Math.exp(-(wet - 1) * 0.35)),
      1,
      1 + 1.7 * (1 - Math.exp(-(wet - 1) * 0.35)),
    );
    this.#dye.material.opacity = 0.2 * Math.min(1, (wet - 1) / 2);
  }
}

/** A field with stubble in rows. The dust is as pale as the land that it lies in. */
const ROWS = /* glsl */ `
  float across = onLand.x * 0.93 + onLand.z * 0.37;
  vec2 stains = texture2D(detailMap, onLand.xz * 0.011).rg;
  float straw = texture2D(detailMap, vec2(across * 0.9, onLand.x * 0.06 - onLand.z * 0.15)).g;
  float far = clamp(distance(onLand, cameraPosition) / 260.0, 0.0, 1.0);
  float row = mix(0.5 + 0.5 * sin(across * 7.2 + stains.r * 2.0), 0.5, far);
  diffuseColor.rgb *= 0.58 + 0.34 * row * (0.6 + 0.8 * straw) + 0.34 * stains.g;
  // The fields behind belong to other people, and each grows something else.
  vec2 plot = floor((onLand.xz + 40.0 * sin(onLand.zx * 0.004)) / vec2(230.0, 170.0));
  float kind = fract(sin(dot(plot, vec2(12.98, 78.23))) * 4375.5);
  float beyond = smoothstep(80.0, 130.0, length(onLand.xz - vec2(9040.0, 9000.0)));
  diffuseColor.rgb *= mix(vec3(1.0), kind < 0.35 ? vec3(0.62, 0.86, 0.5) : kind < 0.6 ? vec3(0.78, 0.7, 0.62) : vec3(1.08, 1.0, 0.86), beyond);`;

/** Where the field lies, m: far out, so that the island is behind the horizon. */
export const FIELD = [9000, 3, 9000] as const;

/** The field of somebody who did not expect a visit. */
export class FieldPlace {
  readonly group = new Group();
  readonly #farmer: Fan;
  readonly #goats: Mesh[] = [];

  constructor() {
    const ground = new Mesh(
      new CircleGeometry(9000, 72, 0).rotateX(-Math.PI / 2),
      makeOutdoor(new MeshStandardMaterial({ color: new Color(0.35, 0.25, 0.11), roughness: 1 }), {
        color: ROWS,
      }),
    );
    ground.receiveShadow = true;
    const props = new Kit();
    tractor(props.at(9.5, -9, -0.75));
    for (const [x, z, turn] of [
      [-9, -16, 0.3],
      [-15, -26, 1.2],
      [18, -34, 0.8],
      [3, -44, 2],
      [-28, -52, 0.5],
      [36, -60, 1.6],
    ] as const) {
      props.at(x, z, turn).tube([0, 0.72, 0], 0.74, 1.2, 'sand', { lying: 'x', sides: 22 });
      for (const side of [-0.61, 0.61])
        props.tube([side, 0.72, 0], 0.5, 0.02, 'cream', { lying: 'x', sides: 18 });
    }
    // A small white house with olive trees around it.
    props.at(-34, -88, 0.35);
    props.box([0, 0, 0], [13, 3.6, 7], 'white').box([-3.4, 3.6, 0], [6, 2.7, 6.4], 'white');
    props.box([2.2, 0, 3.52], [1.1, 2.1, 0.08], 'blue');
    for (const x of [-4.4, -1.8, 4.8]) props.box([x, 1.3, 3.52], [0.9, 1.1, 0.06], 'glass');
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const r = 14 + ((i * 7.3) % 11);
      props.at(-34 + Math.sin(a) * r * 1.8, -92 + Math.cos(a) * r * 0.9);
      props.tube([0, 0, 0], 0.22, 1.7, 'plank', { top: 0.14, sides: 7 });
      props.bush([0, 1.4, 0], 1.5 + (i % 3) * 0.3, 'leaf').bush([0.8, 1.9, 0.4], 1.1, 'hedge');
    }
    // A long row of trees at the end of the field, against the empty horizon.
    for (let i = 0; i < 44; i++)
      props
        .at(-190 + i * 9.5, -175 - 14 * Math.sin(i * 0.8))
        .bush([0, 0.8, 0], 3 + (i % 4) * 0.7, i % 3 ? 'hedge' : 'leaf');
    props.at(0, 0);
    this.#farmer = person('blue', 'plank', 0.2, false);
    this.#farmer.group.position.set(4.3, 0, -3.6);
    this.#farmer.group.rotation.y = -0.75;
    this.group.add(ground, props.mesh('field'), this.#farmer.group);
    for (const [x, z, turn] of [
      [-3.9, -3.4, 0.9],
      [-5.6, -5.2, 0.5],
      [-2.7, -6.6, 0.2],
    ] as const) {
      const one = goat().mesh('goat');
      one.position.set(x, 0, z);
      one.rotation.y = turn;
      this.#goats.push(one);
      this.group.add(one);
    }
    this.group.position.set(...FIELD);
    this.group.visible = false;
  }

  /** The farmer is not sure what to think. The goats are. */
  update(since: number, time: number): void {
    // One hand goes up slowly.
    wave(this.#farmer, 0, time, 0);
    this.#farmer.group.rotation.y = -0.75 + 0.05 * Math.sin(time * 0.6);
    for (const [i, one] of this.#goats.entries()) {
      const chew = Math.max(0, Math.sin(time * 1.1 + i * 2));
      one.rotation.x = 0.05 * chew * (since > 1 ? 1 : 0);
      one.position.y =
        since > 0 && since < 0.9
          ? 0.35 * Math.max(0, Math.sin((since / 0.9) * Math.PI - i * 0.5))
          : 0;
    }
  }
}

function tractor(kit: Kit): void {
  kit.box([0, 0.75, 0.9], [0.85, 0.7, 1.9], 'red');
  kit.box([0, 0.78, 1.86], [0.72, 0.6, 0.06], 'dark');
  kit.box([0, 0.7, -0.6], [1, 0.5, 1.3], 'red');
  kit.box([0, 1.2, -0.7], [1.25, 0.12, 1.15], 'dark');
  for (const x of [-0.58, 0.58])
    for (const z of [-1.2, -0.12]) kit.beam([x, 1.2, z], [x * 0.93, 2.35, z], 0.07, 'dark', 6);
  kit.box([0, 2.33, -0.66], [1.35, 0.09, 1.45], 'red');
  kit.box([0, 1.3, -0.95], [0.5, 0.5, 0.14], 'black');
  kit.beam([0, 1.35, 0.02], [0, 1.72, -0.18], 0.05, 'black');
  kit.tube([0, 1.74, -0.2], 0.2, 0.03, 'black', { sides: 18 });
  kit.tube([0.3, 1.44, 1.2], 0.045, 0.85, 'dark', { sides: 10 });
  for (const side of [-1, 1]) {
    kit.tube([side * 0.75, 0.82, -0.66], 0.82, 0.4, 'black', { lying: 'x', sides: 28 });
    kit.tube([side * 0.79, 0.82, -0.66], 0.42, 0.4, 'yellow', { lying: 'x', sides: 20 });
    kit.tube([side * 0.6, 0.45, 1.45], 0.45, 0.25, 'black', { lying: 'x', sides: 24 });
    kit.tube([side * 0.63, 0.45, 1.45], 0.22, 0.25, 'yellow', { lying: 'x', sides: 16 });
    kit.ball([side * 0.27, 1.3, 1.9], 0.08, 'gloss', { sides: 10 });
  }
}

function goat(): Kit {
  const kit = new Kit();
  kit.ball([0, 0.56, 0], 0.2, 'gloss', { flat: 0.95, sides: 14 });
  kit.ball([0, 0.56, -0.25], 0.19, 'gloss', { sides: 14 });
  kit.ball([0, 0.58, 0.2], 0.17, 'gloss', { sides: 14 });
  for (const x of [-0.1, 0.1])
    for (const z of [-0.33, 0.24])
      kit.tube([x, 0, z], 0.028, 0.45, 'dark', { top: 0.04, sides: 7 });
  kit.beam([0, 0.62, 0.28], [0, 0.88, 0.42], 0.13, 'gloss', 8);
  kit.ball([0, 0.93, 0.47], 0.095, 'gloss', { sides: 12 });
  kit.beam([0, 0.92, 0.48], [0, 0.86, 0.63], 0.09, 'cream', 8);
  for (const side of [-1, 1]) {
    kit.beam([side * 0.05, 1, 0.45], [side * 0.09, 1.17, 0.36], 0.03, 'dark', 6);
    kit.beam([side * 0.07, 0.95, 0.44], [side * 0.19, 0.91, 0.42], 0.045, 'sand', 6);
    kit.ball([side * 0.075, 0.95, 0.53], 0.017, 'black', { sides: 6 });
  }
  kit.beam([0, 0.8, 0.6], [0, 0.72, 0.58], 0.035, 'cream', 6);
  kit.beam([0, 0.64, -0.42], [0, 0.74, -0.5], 0.05, 'gloss', 6);
  return kit;
}

/** Three bags that keep the capsule upright on the water. They fill with a bang of their own. */
export function createBags(): Mesh {
  const kit = new Kit();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.55;
    kit.ball([Math.sin(a) * 0.3, 1.12, Math.cos(a) * 0.3], 0.25, 'orange', { sides: 20 });
    kit.beam(
      [Math.sin(a) * 0.2, 0.85, Math.cos(a) * 0.2],
      [Math.sin(a) * 0.29, 1, Math.cos(a) * 0.29],
      0.03,
      'dark',
    );
  }
  return kit.mesh('bags');
}
