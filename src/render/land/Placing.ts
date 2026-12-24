import {
  type BufferGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  type Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { HOME, PLOTS, PLOT_SIZE } from '../../data/land.ts';
import type { BuildingKind } from '../../game/company/state.ts';
import { farCopy } from './far.ts';
import { plainBuilding } from './PlainBuildings.ts';

const [WIDE, DEEP] = PLOT_SIZE;
/** The frame lies a little inside its plot, m. */
const FRAME = [WIDE - 10, DEEP - 6] as const;
const MOST = PLOTS.length;

const frames = () =>
  new ShaderMaterial({
    uniforms: { time: { value: 0 }, shown: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float chosen;
      varying vec2 at;
      varying float lit;
      void main() {
        at = uv * vec2(${FRAME[0].toFixed(1)}, ${FRAME[1].toFixed(1)});
        lit = chosen;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform float shown;
      varying vec2 at;
      varying float lit;
      void main() {
        const vec2 size = vec2(${FRAME[0].toFixed(1)}, ${FRAME[1].toFixed(1)});
        vec2 q = abs(at - size * 0.5) - size * 0.5 + 3.0;
        // Distance to the round frame, below 0 inside.
        float away = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 3.0;
        float soft = max(fwidth(away), 0.02);
        float line = smoothstep(-0.9 - soft, -0.9, away) * (1.0 - smoothstep(-soft, 0.0, away));
        // Dashes that walk around the plot, until it is chosen.
        float along = abs(at.x - size.x * 0.5) > abs(at.y - size.y * 0.5) * size.x / size.y ? at.y : at.x;
        float dash = smoothstep(0.42, 0.5, abs(fract(along / 5.0 - time * 0.12) - 0.5) * 2.0);
        line *= mix(dash, 1.0, lit);
        float inside = 1.0 - smoothstep(-0.9, 0.0, away);
        float fill = inside * mix(0.10 + 0.05 * sin(time * 2.6), 0.26, lit);
        vec3 foil = vec3(1.0, 0.716, 0.106);
        gl_FragColor = vec4(mix(foil, vec3(1.0, 0.86, 0.5), lit * line), max(line * 0.95, fill) * shown);
      }`,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });

/** The free plots with a frame around each, and a model of what is to be built, under the mouse. */
export class Placing {
  readonly group = new Group();
  readonly #frames: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  readonly #chosen = new InstancedBufferAttribute(new Float32Array(MOST), 1);
  readonly #models = new Map<string, Mesh>();
  readonly #homes: (kind: keyof typeof HOME) => Object3D;
  readonly #height: (plot: number) => number;
  #plots: readonly number[] = [];
  #model: Mesh | null = null;
  readonly #goal = new Vector3();
  #size = 0;
  #shown = 0;
  #on = false;

  constructor(height: (plot: number) => number, homes: (kind: keyof typeof HOME) => Object3D) {
    this.#height = height;
    this.#homes = homes;
    const shape = new PlaneGeometry(...FRAME).rotateX(-Math.PI / 2);
    shape.setAttribute('chosen', this.#chosen);
    this.#frames = new InstancedMesh(shape, frames(), MOST);
    this.#frames.frustumCulled = false;
    this.#frames.count = 0;
    this.#frames.renderOrder = 2.5;
    this.group.add(this.#frames);
    this.group.visible = false;
  }

  /** Draws every model once, so that none is new when the player wants to build. */
  warm(): void {
    for (const kind of ['hall', 'office'] as const) this.#modelOf(kind);
    this.show('hall', [0]);
    this.#shown = 1;
    this.#size = 0.5;
  }

  get active(): boolean {
    return this.#on;
  }

  /** Starts or ends the choice of a plot. */
  show(kind: BuildingKind | null, plots: readonly number[]): void {
    this.#on = kind !== null && plots.length > 0;
    if (!this.#on || kind === null) return;
    this.#plots = plots;
    const at = new Matrix4();
    plots.forEach((plot, i) => {
      const [x, z] = PLOTS[plot] ?? [0, 0];
      this.#frames.setMatrixAt(i, at.makeTranslation(x, this.#height(plot) + 0.35, z));
      this.#chosen.setX(i, 0);
    });
    this.#frames.count = plots.length;
    this.#frames.instanceMatrix.needsUpdate = this.#chosen.needsUpdate = true;
    if (this.#model) this.#model.visible = false;
    this.#model = this.#modelOf(kind);
    this.#model.visible = true;
    this.#size = 0;
  }

  #modelOf(kind: BuildingKind): Mesh {
    let model = this.#models.get(kind);
    if (!model) {
      const plain = plainBuilding(kind, 1);
      if (plain) model = plain;
      else if (kind === 'hall' || kind === 'office') {
        const home = this.#homes(kind);
        const { visible } = home;
        const back = home.position.clone();
        home.visible = true;
        home.position.set(0, 0, 0);
        model = farCopy([home], 0.22);
        const [x, z] = PLOTS[HOME[kind]] ?? [0, 0];
        (model.geometry as BufferGeometry).translate(-x, -this.#height(HOME[kind]), -z);
        home.position.copy(back);
        home.visible = visible;
        home.updateMatrixWorld(true);
      } else model = new Mesh();
      model.castShadow = false;
      model.frustumCulled = false;
      this.#models.set(kind, model);
      this.group.add(model);
    }
    return model;
  }

  /** `under` is the ground below the mouse, or null while it is somewhere else. */
  update(time: number, seconds: number, hovered: number | null, under: Vector3 | null): void {
    const calm = 1 - Math.exp(-seconds * 9);
    this.#shown += ((this.#on ? 1 : 0) - this.#shown) * calm;
    this.group.visible = this.#shown > 0.02;
    if (!this.group.visible) return;
    const { time: clock, shown } = this.#frames.material.uniforms;
    if (clock) clock.value = time;
    if (shown) shown.value = this.#shown;
    const on = hovered !== null && this.#plots.includes(hovered) ? hovered : null;
    let changed = false;
    this.#plots.forEach((plot, i) => {
      const before = this.#chosen.getX(i);
      const wanted = plot === on ? 1 : 0;
      if (Math.abs(wanted - before) < 0.002) return;
      this.#chosen.setX(i, before + (wanted - before) * calm);
      changed = true;
    });
    if (changed) this.#chosen.needsUpdate = true;
    const model = this.#model;
    if (!model) return;
    // On a free plot it stands there in full size. On the way it is a small model in the hand.
    if (on !== null) {
      const [x, z] = PLOTS[on] ?? [0, 0];
      this.#goal.set(x, this.#height(on) + 0.3, z);
    } else if (under) this.#goal.copy(under).setY(under.y + 5);
    const size = !this.#on ? 0 : on !== null ? 1 : under ? 0.42 : 0;
    if (this.#size < 0.05) model.position.copy(this.#goal);
    model.position.lerp(this.#goal, 1 - Math.exp(-seconds * 14));
    this.#size += (size - this.#size) * calm;
    model.visible = this.#size > 0.02;
    model.scale.setScalar(Math.max(this.#size, 0.001));
    // It breathes a little, so that it does not look built yet.
    if (on !== null) model.position.y += 0.012 * Math.sin(time * 3);
  }
}

export interface Fit {
  readonly look: Vector3;
  readonly far: number;
  readonly level: number;
}

/** The nearest view from above that shows all places in the part of the picture without panels. */
export function viewOfAll(
  places: readonly (readonly [x: number, z: number])[],
  floor: number,
  size: readonly [width: number, height: number],
  free: {
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly below: number;
  },
  fov: number,
  level: number,
  turn: number,
): Fit {
  const [width, height] = size;
  const xs = places.map(([x]) => x);
  const zs = places.map(([, z]) => z);
  const look = new Vector3(
    (Math.min(...xs) + Math.max(...xs)) / 2,
    floor,
    (Math.min(...zs) + Math.max(...zs)) / 2,
  );
  const camera = new PerspectiveCamera(fov, width / height, 1, 5000);
  const spot = new Vector3();
  const middle = {
    x: (free.left + (width - free.right)) / 2,
    y: (free.top + (height - free.below)) / 2,
  };
  for (let far = 170; far <= 460; far += 10) {
    // Two rounds: first the distance, then the middle of the free part.
    for (let round = 0; round < 3; round++) {
      const flat = Math.cos(level) * far;
      camera.position
        .set(Math.sin(turn) * flat, Math.sin(level) * far, Math.cos(turn) * flat)
        .add(look);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      const box = [1e9, 1e9, -1e9, -1e9];
      for (const [x, z] of places)
        for (const [dx, dz] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const)
          for (const high of [0, 10]) {
            spot.set(x + (dx * WIDE) / 2, floor + high, z + (dz * DEEP) / 2).project(camera);
            const px = ((spot.x + 1) / 2) * width;
            const py = ((1 - spot.y) / 2) * height;
            box[0] = Math.min(box[0] ?? 0, px);
            box[1] = Math.min(box[1] ?? 0, py);
            box[2] = Math.max(box[2] ?? 0, px);
            box[3] = Math.max(box[3] ?? 0, py);
          }
      const [left = 0, top = 0, right = 0, below = 0] = box;
      if (
        left >= free.left &&
        right <= width - free.right &&
        top >= free.top &&
        below <= height - free.below
      )
        return { look, far, level };
      if (round === 2) break;
      // Metres on the ground for one dot of the screen, there and back.
      const metre = (2 * far * Math.tan((fov * Math.PI) / 360)) / height;
      const side = ((left + right) / 2 - middle.x) * metre;
      const deep = (((top + below) / 2 - middle.y) * metre) / Math.sin(level);
      look.x += side * Math.cos(turn) + deep * Math.sin(turn);
      look.z += deep * Math.cos(turn) - side * Math.sin(turn);
    }
  }
  return { look, far: 460, level };
}
