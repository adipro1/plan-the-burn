import {
  BoxGeometry,
  type BufferGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
} from 'three';
import { letGo, standing } from '../Kit.ts';
import { MIRROR } from '../Paint.ts';
import { jib } from '../Works.ts';
import { makeOutdoor } from '../outdoor.ts';
import {
  armKit,
  CABIN,
  cabinKit,
  centreKit,
  CRANE,
  DONE,
  glassShape,
  ROUND,
  rubber,
  WATER,
} from './centreKit.ts';

/** The fastest that the arm turns, rad/s. Its cabin then weighs nearly twice as much. */
const SPIN = 1.35;
/** How fast it gets there, and how long the last turns take. */
const GATHERS = 0.35;

/** The cabin stands at an angle, so that one sees its screens and its door. */
const TURNED = 0.62;

/** Clearer than the windows of other houses, because what moves behind it is the point of it. */
const clear = () =>
  makeOutdoor(
    new MeshStandardMaterial({
      color: 0x0d1418,
      roughness: 0.06,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
    }),
    {
      head: MIRROR,
      glow: `outgoingLight = polished(outgoingLight, reflectedLight.indirectSpecular, normal, vec3(0.12), 0.05, 1.0);
        float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        diffuseColor.a = clamp(0.10 + 0.55 * edge + 0.5 * dot(outgoingLight, vec3(0.3)), 0.0, 0.85);`,
    },
  );

/** Blue water with light that wanders in it. In the evening its lamps shine through. */
const water = () =>
  makeOutdoor(
    new MeshStandardMaterial({
      color: 0x1583b8,
      roughness: 0.12,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
    }),
    {
      color: 'lampLight.x = 0.5;',
      glow: `vec2 drift = vec2(windTime * 0.021, windTime * -0.016);
        vec2 on = onLand.xz + onLand.y;
        float a = texture2D(detailMap, on / 7.0 + drift).r;
        float b = texture2D(detailMap, on / 5.0 - drift).r;
        float web = pow(1.0 - min(1.0, abs(a - b) * 7.0), 5.0);
        outgoingLight += vec3(0.10, 0.42, 0.55) * web * 0.55;`,
    },
  );

/**
 * The training centre on the land. `group` goes to the middle of its place. `show` says which
 * picture of the building work is seen: 1 to 3, or 0 when it is done. `move` in every picture turns
 * the arm and rocks the simulator. When `changed` is true the shadows have to be drawn again.
 */
export class TrainingCentre {
  readonly group = new Group();
  changed = false;
  /** Whether somebody sits in the centrifuge, and in the simulator. */
  spinning = true;
  flying = true;
  #step = -1;
  #still: Mesh | null = null;
  readonly #arm: Mesh;
  readonly #cabin: Mesh;
  readonly #jib: Mesh;
  /** Only there when it is finished. */
  readonly #inside: Object3D[];
  #speed = 0;
  #rocks = 0;
  #time = 0;

  constructor() {
    this.group.name = 'training centre';
    this.#arm = armKit().mesh('centrifuge arm');
    this.#arm.position.set(ROUND.x, ROUND.hub, ROUND.z);
    this.#cabin = cabinKit().mesh('simulator');
    this.#cabin.position.set(...CABIN);
    this.#jib = jib().mesh('training crane');
    this.#jib.position.set(...CRANE);
    // Shadows are drawn seldom, so nothing that moves may throw one.
    for (const mesh of [this.#arm, this.#cabin, this.#jib]) mesh.castShadow = false;
    const panes = this.#pane(glassShape(), clear(), 'training glass', 2);
    const { x, y, z, w, h, d } = WATER;
    const pool = this.#pane(
      new BoxGeometry(w - 0.04, h, d - 0.04).translate(x, y + h / 2, z),
      water(),
      'training water',
      1,
    );
    this.#inside = [this.#arm, this.#cabin, panes, pool];
    this.group.add(...this.#inside, this.#jib);
  }

  /** The water is drawn before the glass in front of it. */
  #pane(shape: BufferGeometry, paint: MeshStandardMaterial, name: string, order: number): Mesh {
    const mesh = new Mesh(shape, paint);
    mesh.name = name;
    mesh.renderOrder = 2 + order;
    return mesh;
  }

  show(step: number): void {
    if (step === this.#step) return;
    this.#step = step;
    if (this.#still) letGo(this.#still);
    this.#still = standing(rubber(centreKit(step === 0 ? DONE : step).shape()), 'training halls');
    this.group.add(this.#still);
    for (const thing of this.#inside) thing.visible = step === 0;
    this.#jib.visible = step > 1;
    this.changed = true;
  }

  move(seconds: number): void {
    this.#time += seconds;
    const t = this.#time;
    if (this.#step !== 0) {
      this.#jib.rotation.y = 0.5 + 1.1 * Math.sin(t * 0.07);
      return;
    }
    const wanted = this.spinning ? SPIN : 0;
    const gap = wanted - this.#speed;
    this.#speed += Math.sign(gap) * Math.min(Math.abs(gap), GATHERS * seconds);
    this.#arm.rotation.y = (this.#arm.rotation.y + this.#speed * seconds) % (Math.PI * 2);
    this.#rocks += ((this.flying ? 1 : 0) - this.#rocks) * (1 - Math.exp(-seconds * 1.5));
    this.#cabin.rotation.set(
      this.#rocks * 0.09 * Math.sin(t * 0.9) * Math.sin(t * 0.37),
      TURNED + this.#rocks * 0.06 * Math.sin(t * 0.53),
      this.#rocks * 0.11 * Math.sin(t * 0.71 + 1),
    );
    this.#cabin.position.y = CABIN[1] + this.#rocks * 0.16 * Math.sin(t * 1.1);
  }
}
