import {
  BoxGeometry,
  type BufferGeometry,
  CylinderGeometry,
  Euler,
  Group,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, kitMaterial, letGo, standing } from '../Kit.ts';
import { LifePeople, type Somebody } from '../LifePeople.ts';
import type { World } from '../World.ts';
import { outdoor } from '../outdoor.ts';
import {
  BOULDERS,
  RAMP,
  boulderShape,
  floorAt,
  heapShape,
  sandAt,
  sandShape,
  tracksShape,
  twinAt,
} from './ground.ts';
import { FENCE, LANE, SAND, YARD_AT, type YardView } from './place.ts';
import { bodyKit, headAt, headKit, wheelKit, wheelOf } from './twin.ts';

const [HALF_X, HALF_Z] = [FENCE.wide / 2, FENCE.deep / 2];
/** Where the shed is, and its size. */
const SHED = { x: 19.4, z: 14.4, w: 5.2, d: 3.6, h: 2.7 } as const;

/**
 * The yard of red sand behind the hermit's hedge. `move` in every picture drives the twin around.
 * When `changed` is true the shadows have to be drawn again.
 */
export class Yard {
  readonly group = new Group();
  changed = false;
  readonly #people = new LifePeople(3);
  readonly #twin = new Group();
  readonly #head = new Group();
  readonly #shade: ShaderMaterial;
  #still: Mesh[] = [];
  #wheels: Mesh[] = [];
  #shadow: Mesh | null = null;
  #view: YardView | null = null;
  #drawn = '';
  #time = 0;
  /** The seconds in which it has really driven. */
  #driven = 0;

  constructor({ heightAt }: Pick<World, 'heightAt'>) {
    const [x, z] = YARD_AT;
    const high = Math.max(
      ...[-HALF_X, 0, HALF_X].flatMap((a) => [-HALF_Z, HALF_Z].map((b) => heightAt(x + a, z + b))),
    );
    this.group.name = 'red yard';
    this.group.position.set(x, high + 0.04, z);
    this.#shade = shadeMaterial();
    this.group.add(this.#twin, this.#people.group);
  }

  show(view: YardView): void {
    const drawn = JSON.stringify([view.step, view.twin]);
    this.#view = view;
    if (drawn !== this.#drawn) {
      this.#drawn = drawn;
      this.#build(view);
      this.changed = true;
    }
    this.#watch(view);
  }

  #build({ step, twin }: YardView): void {
    for (const mesh of [...this.#still, ...this.#wheels]) letGo(mesh);
    if (this.#shadow) letGo(this.#shadow);
    [this.#still, this.#wheels, this.#shadow] = [[], [], null];
    this.#twin.clear();
    this.#head.traverse((part) => part instanceof Mesh && (part as Mesh).geometry.dispose());
    this.#head.clear();
    const ready = step === 0;
    const sand: BufferGeometry[] = [];
    if (ready || step > 1) sand.push(sandShape(step === 2 ? 0.55 : 1));
    if (step === 2) sand.push(heapShape(9.5, 2, 3), heapShape(14.5, 7, 2.2));
    if (ready || step === 3) sand.push(boulderShape());
    if (ready && twin) {
      const { out, wide } = wheelOf(twin);
      sand.push(tracksShape(out, wide));
    }
    const things = ready ? yardKit(twin !== null) : siteKit(step);
    this.#still.push(standing(things.shape(), 'yard'));
    if (sand.length > 0) {
      const whole = mergeGeometries(sand);
      for (const one of sand) one.dispose();
      this.#still.push(standing(whole, 'red sand'));
    }
    this.group.add(...this.#still);
    this.#twin.visible = ready && twin !== null;
    if (ready && twin) this.#make(twin);
  }

  #make(twin: NonNullable<YardView['twin']>): void {
    const body = new Mesh(bodyKit(twin).shape(), kitMaterial());
    body.receiveShadow = true;
    const head = new Mesh(headKit(twin).shape(), kitMaterial());
    this.#head.position.set(...headAt(twin));
    this.#head.add(head);
    const { r, out, along } = wheelOf(twin);
    const wheel = wheelKit(twin).shape();
    this.#wheels = along.flatMap((x) =>
      [-1, 1].map((side) => {
        const one = new Mesh(wheel, kitMaterial());
        one.position.set(x, r, side * out);
        return one;
      }),
    );
    this.#twin.add(body, this.#head, ...this.#wheels);
    // Shadows of the land are drawn seldom, so what moves pushes its own one onto the sand.
    this.#shadow = new Mesh(body.geometry, this.#shade);
    this.#shadow.renderOrder = 1;
    this.#shadow.frustumCulled = false;
    this.#twin.add(this.#shadow);
    this.move(0);
  }

  /** Two or three people at the edge. On the building site there is one with a plan. */
  #watch({ step, twin, drives }: YardView): void {
    const people: Somebody[] =
      step > 0
        ? [stands(4, HALF_Z - 2.2, 1.7, 'point'), stands(5.4, HALF_Z - 2.6, 2.2, 'talk')]
        : twin === null
          ? [stands(12.6, HALF_Z - 1.8, 1.9, 'stand')]
          : drives
            ? [
                stands(3.6, HALF_Z - 1.9, 1.5, 'work'),
                stands(4.9, HALF_Z - 1.7, 1.75, 'point'),
                stands(-7.4, HALF_Z - 1.8, 1.2, 'film'),
              ]
            : [stands(3.6, HALF_Z - 1.9, 1.5, 'stand'), stands(4.8, HALF_Z - 1.7, 2.1, 'talk')];
    this.#people.show(people);
  }

  move(seconds: number): void {
    const view = this.#view;
    if (!view?.twin || view.step > 0) return;
    this.#time += seconds;
    if (view.drives) this.#driven += seconds;
    const now = twinAt(this.#driven);
    const { x, z, heading } = now;
    const reach = wheelOf(view.twin);
    const [c, s] = [Math.cos(heading), Math.sin(heading)];
    const long = reach.along[2] ?? 1;
    const ahead = floorAt(x + c * long, z - s * long);
    const behind = floorAt(x - c * long, z + s * long);
    const left = floorAt(x - s * reach.out, z - c * reach.out);
    const right = floorAt(x + s * reach.out, z + c * reach.out);
    this.#twin.position.set(x, (ahead + behind) / 2, z);
    this.#twin.rotation.copy(
      LEANS.set(
        Math.atan2(left - right, reach.out * 2),
        heading,
        Math.atan2(ahead - behind, long * 2),
        'YZX',
      ),
    );
    for (const wheel of this.#wheels) wheel.rotation.z = -now.rolled / reach.r;
    // It looks ahead, and at a stone it looks closely and nods.
    let [turn, nod] = [0.35 * Math.sin(this.#time * 0.5), 0];
    if (now.stone !== null) {
      const [bx = 0, bz = 0] = BOULDERS[now.stone] ?? [];
      const wanted = Math.atan2(-(bz - z), bx - x) - heading;
      const held = Math.min(1, 4 * now.share, 4 * (1 - now.share));
      const eased = held * held * (3 - 2 * held);
      turn += (Math.atan2(Math.sin(wanted), Math.cos(wanted)) - turn) * eased;
      nod = -eased * (0.25 + 0.16 * Math.sin(this.#time * 2.1));
    }
    this.#head.rotation.set(0, turn, nod, 'YZX');
    this.#twin.updateMatrix();
    // The way of the light in the eyes of the leaning rover, and the ground below it.
    const { sun } = outdoor;
    TURN.copy(this.#twin.quaternion).invert();
    const { light, up, dark } = this.#shade.uniforms as unknown as ShadeValues;
    light.value.copy(sun.value).applyQuaternion(TURN);
    up.value.set(0, 1, 0).applyQuaternion(TURN);
    dark.value = outdoor.shade.value * Math.min(1, Math.max(0, sun.value.y * 6));
  }
}

interface ShadeValues {
  readonly light: { value: Vector3 };
  readonly up: { value: Vector3 };
  readonly dark: { value: number };
}
const stands = (x: number, z: number, turn: number, act: Somebody['act']): Somebody => ({
  at: [x, 0.1, z],
  turn,
  act,
});
const LEANS = new Euler();
const TURN = new Quaternion();

/** Pushes a shape down along the light until it lies flat. Every place gets dark only once. */
const shadeMaterial = () =>
  new ShaderMaterial({
    uniforms: {
      light: { value: new Vector3(0, 1, 0) },
      up: { value: new Vector3(0, 1, 0) },
      dark: { value: 0.5 },
    },
    vertexShader: /* glsl */ `
      uniform vec3 light;
      uniform vec3 up;
      void main() {
        float high = max(position.y - 0.05, 0.0);
        vec3 p = position - light * high / max(light.y, 0.16);
        p.y = 0.05;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float dark;
      void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, dark); }`,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

/** The ground around the sand, its edge of boards, the lane, and the posts of the fence. */
function edge(kit: Kit, step: number): void {
  kit.box([0, -1.6, 0], [FENCE.wide, 1.66, FENCE.deep], 'gravel');
  kit.box(
    [(HALF_X + LANE.to) / 2 - 0.3, -1.6, LANE.z],
    [LANE.to - HALF_X + 0.6, 1.67, LANE.wide],
    'gravel',
  );
  if (step === 1) return;
  const [x, z] = [SAND.wide / 2 + 0.1, SAND.deep / 2 + 0.1];
  for (const side of [-1, 1]) {
    kit.box([0, 0, side * z], [x * 2 + 0.2, 0.5, 0.2], 'wood');
    kit.box([side * x, 0, 0], [0.2, 0.5, z * 2], 'wood');
    for (let k = -x + 0.3; k <= x; k += 3.9)
      kit.box([k, 0, side * (z + 0.14)], [0.16, 0.62, 0.12], 'plank');
  }
}

function fence(kit: Kit, whole: boolean): void {
  const [x, z] = [HALF_X - 0.4, HALF_Z - 0.4];
  // In the east it stays open for the lane.
  const gate = [LANE.z - 2.4, LANE.z + 2.4] as const;
  const sides: (readonly [number, number, number, number])[] = [
    [-x, z, x, z],
    [-x, -z, x, -z],
    [-x, -z, -x, z],
  ];
  if (whole) sides.push([x, -z, x, gate[0]], [x, gate[1], x, z]);
  for (const [ax, az, bx, bz] of sides) {
    const long = Math.hypot(bx - ax, bz - az);
    const posts = Math.max(1, Math.round(long / 3.6));
    for (let k = 0; k <= posts; k++) {
      const s = k / posts;
      kit.box([ax + (bx - ax) * s, 0, az + (bz - az) * s], [0.13, 1.25, 0.13], 'white');
    }
    for (const y of [0.52, 1.02])
      kit.box(
        [(ax + bx) / 2, y, (az + bz) / 2],
        [Math.max(0.06, bx - ax), 0.11, Math.max(0.06, bz - az)],
        'white',
      );
  }
}

function ramp(kit: Kit): void {
  const { x, z, long, top, high, wide } = RAMP;
  const run = (long - top) / 2;
  const lean = Math.atan2(high, run);
  const slope = Math.hypot(high, run);
  for (const side of [-1, 1])
    kit.add(
      () =>
        new BoxGeometry(slope + 0.08, 0.1, wide)
          .rotateZ(-side * lean)
          .translate(x + side * (top / 2 + run / 2), 0.35 + high / 2, z),
      'plank',
    );
  kit.box([x, 0.3 + high, z], [top + 0.05, 0.1, wide], 'plank');
  for (const side of [-1, 1])
    for (const at of [-1, 1])
      kit.box(
        [x + (at * top) / 2, 0, z + side * (wide / 2 - 0.15)],
        [0.16, high + 0.3, 0.16],
        'wood',
      );
  // Yellow edges, so that whoever drives sees them.
  for (const side of [-1, 1])
    kit.box([x, 0.4 + high, z + side * (wide / 2 - 0.06)], [top, 0.05, 0.12], 'yellow');
}

/** The shed for the twin, with a desk under a small roof for whoever drives. */
function shed(kit: Kit): void {
  const { x, z, w, d, h } = SHED;
  kit.at(x, z);
  kit.box([0, 0, 0], [w + 0.4, 0.2, d + 0.4], 'concrete').box([0, 0.2, 0], [w, h, d], 'red');
  for (let k = -w / 2 + 0.2; k < w / 2; k += 0.52)
    for (const side of [-1, 1]) kit.box([k, 0.2, (side * d) / 2], [0.05, h, 0.06], 'dark');
  kit
    .tilted([0, h + 0.52, 0], [w + 0.9, 0.14, d + 1], 'dark', 0.13)
    .door([-1.6, 0.2, d / 2 + 0.05], 'white')
    .windows(-0.4, 2.1, 1.1, d / 2 + 0.03, 0.95, 1.2)
    .tube([w / 2 - 0.5, h + 0.4, -d / 2 + 0.5], 0.04, 2.2, 'steel', { sides: 6 })
    .dish([w / 2 - 1.3, h + 1.1, -0.4], 0.5, 0.5);
  kit.at(0, 0);
}

const wave = (s: number) => 0.24 * s * Math.sin(s * 6.2 + 0.5);
/** A flag that the wind has caught, in the colour of the place. */
function flag(kit: Kit, x: number, z: number): void {
  kit
    .tube([x, 0, z], 0.07, 8.4, 'white', { top: 0.045, sides: 10 })
    .ball([x, 8.45, z], 0.11, 'foil');
  const [parts, long, high] = [8, 3, 1.75];
  for (let k = 0; k < parts; k++) {
    const [a, b] = [k / parts, (k + 1) / parts];
    const [za, zb] = [wave(a), wave(b)];
    const wide = long / parts;
    kit.add(
      () =>
        new BoxGeometry(Math.hypot(wide, zb - za) + 0.02, high, 0.03)
          .rotateY(-Math.atan2(zb - za, wide))
          .translate(
            x + 0.08 + ((a + b) / 2) * long,
            7.3 - 0.12 * ((a + b) / 2),
            z + (za + zb) / 2,
          ),
      'orange',
    );
    kit.add(
      () =>
        new BoxGeometry(Math.hypot(wide, zb - za) + 0.02, high * 0.24, 0.05)
          .rotateY(-Math.atan2(zb - za, wide))
          .translate(
            x + 0.08 + ((a + b) / 2) * long,
            7.3 - 0.12 * ((a + b) / 2),
            z + (za + zb) / 2,
          ),
      'gloss',
    );
  }
}

function yardKit(drawn: boolean): Kit {
  const kit = new Kit();
  edge(kit, 0);
  fence(kit, true);
  ramp(kit);
  shed(kit);
  flag(kit, -HALF_X + 1.6, HALF_Z - 1.6);
  // A table with a screen, where the driver stands.
  const [x, z] = [4.2, HALF_Z - 2.9];
  kit
    .box([x, 0.86, z], [1.9, 0.07, 0.7], 'gloss')
    .box([x - 0.3, 0.93, z], [0.62, 0.42, 0.05], 'dark');
  kit.box([x - 0.3, 0.97, z + 0.03], [0.54, 0.34, 0.03], 'screen');
  for (const side of [-0.85, 0.85]) kit.box([x + side, 0.06, z], [0.06, 0.82, 0.6], 'steel');
  if (!drawn) covered(kit, -1.4, 7.2);
  return kit;
}

/** Something waits under a cloth until the rover has been drawn. */
function covered(kit: Kit, x: number, z: number): void {
  const y = sandAt(x, z);
  const cloth = new CylinderGeometry(1.15, 2.1, 1.35, 14, 3);
  const place = cloth.getAttribute('position');
  for (let i = 0; i < place.count; i++) {
    const [a, b, c] = [place.getX(i), place.getY(i), place.getZ(i)];
    const turn = Math.atan2(c, a);
    const fold = 1 + 0.07 * Math.sin(turn * 7) * (b < 0 ? 1 : 0.2);
    place.setXYZ(i, a * fold, b + 0.12 * Math.sin(turn * 2 + 1) * (b > 0 ? 1 : 0), c * 0.72 * fold);
  }
  cloth.computeVertexNormals();
  kit
    .add(() => cloth.translate(x, y + 0.66, z), 'sky')
    .ball([x + 0.55, y + 1.34, z - 0.18], 0.34, 'sky', { sides: 10 });
  for (const [a, b] of [
    [-2.2, 0.7],
    [2.1, 0.9],
    [1.7, -1.3],
    [-1.8, -1.2],
  ] as const)
    kit.box([x + a, y - 0.05, z + b], [0.42, 0.26, 0.3], 'stone');
}

/** The building site: 1 is a hole, 2 brings the sand, 3 the fence and the ramp. */
function siteKit(step: number): Kit {
  const kit = new Kit();
  edge(kit, step);
  if (step === 1) {
    // Pegs and a cord show how large it will be.
    const [x, z] = [SAND.wide / 2, SAND.deep / 2];
    for (const [a, b, c, d] of [
      [-x, -z, x, -z],
      [-x, z, x, z],
      [-x, -z, -x, z],
      [x, -z, x, z],
    ] as const) {
      kit.beam([a, 0.6, b], [c, 0.6, d], 0.04, 'white', 4);
      for (const [px, pz] of [
        [a, b],
        [c, d],
      ] as const)
        kit.box([px, 0, pz], [0.12, 0.8, 0.12], 'orange');
    }
    kit.box([-2, 0.06, -1], [30, 0.03, 20], 'plank');
    for (const [a, b, r] of [
      [-14, -9, 3.6],
      [-9, -11, 2.8],
      [-17, -5, 2.4],
    ] as const)
      kit.ball([a, -0.3, b], r, 'plank', { flat: 0.55, sides: 12 });
  }
  if (step === 2)
    kit.crate([-22, 0.06, 8], [1.6, 1.2, 1.6]).crate([-22, 0.06, 5.6], [1.6, 0.9, 1.6]);
  if (step === 3) {
    fence(kit, false);
    ramp(kit);
    shedFrame(kit);
  }
  if (step === 3) kit.container([-13, 0.06, 17], 'white');
  else kit.container([18, 0.06, 15.6], 'orange');
  digger(
    kit,
    step === 1 ? -4 : step === 2 ? 5.6 : -21,
    step === 1 ? 2 : step === 2 ? 9 : 11,
    step === 3 ? 1.5 : 0.5,
  );
  for (let k = 0; k < 4; k++) kit.box([8 + k * 0.5, 0.06, HALF_Z - 1.7], [0.3, 0.2, 2.4], 'wood');
  return kit;
}

function shedFrame(kit: Kit): void {
  const { x: middle, z, w, d, h } = SHED;
  kit.at(middle, z).box([0, 0, 0], [w, 0.2, d], 'concrete');
  for (const x of [-w / 2 + 0.1, 0, w / 2 - 0.1])
    for (const side of [-1, 1]) kit.box([x, 0.2, side * (d / 2 - 0.1)], [0.14, h, 0.14], 'wood');
  for (const side of [-1, 1]) kit.box([0, h + 0.1, side * (d / 2 - 0.1)], [w, 0.14, 0.14], 'wood');
  kit.at(0, 0);
}

/** A small digger with its shovel on the ground. */
function digger(kit: Kit, x: number, z: number, turn: number): void {
  kit.at(x, z, turn, 1, 0.1);
  for (const side of [-1, 1])
    kit
      .box([0, 0, side * 0.95], [3, 0.75, 0.5], 'black')
      .box([0, 0.18, side * 1.22], [2.4, 0.36, 0.04], 'dark');
  kit
    .box([0, 0.7, 0], [2, 0.3, 1.6], 'dark')
    .box([-0.6, 1, 0], [1.9, 0.95, 2], 'yellow')
    .box([0.55, 1, -0.5], [1.25, 1.75, 1], 'yellow')
    .box([0.62, 1.55, -0.5], [1.16, 0.95, 1.03], 'glass')
    .beam([0.7, 1.4, 0.5], [2.7, 3.2, 0.5], 0.3, 'yellow', 8)
    .beam([2.7, 3.2, 0.5], [4.1, 1.2, 0.5], 0.24, 'yellow', 8)
    .box([4, 0.3, 0.5], [0.85, 0.85, 1], 'dark');
  kit.at(0, 0);
}
