import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Points,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { stoneShape } from './Rubble.ts';

/**
 * What flies up at the touch. Nothing pulls it back: here a stone that is thrown flies on until it
 * hits something, so every piece keeps its way and its speed.
 */
const CHIPS = 520;
const DUST = 900;

const lot = (i: number, k: number): number => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

export class Spray {
  readonly group = new Group();
  readonly #chips: InstancedMesh;
  readonly #dust: Points<BufferGeometry, ShaderMaterial>;

  constructor() {
    this.#chips = new InstancedMesh(
      stoneShape(0, 77),
      new MeshLambertMaterial({ color: 0x565350 }),
      CHIPS,
    );
    this.#chips.castShadow = this.#chips.receiveShadow = true;
    this.#chips.frustumCulled = false;
    for (let i = 0; i < CHIPS; i++)
      this.#chips.setColorAt(i, SHADE.setScalar(0.55 + 0.9 * lot(i, 9)));
    const shape = new BufferGeometry();
    const own = new Float32Array(DUST * 3);
    for (let i = 0; i < DUST; i++) own.set([lot(i, 21), lot(i, 22), lot(i, 23)], i * 3);
    shape.setAttribute('position', new BufferAttribute(own, 3));
    this.#dust = new Points(
      shape,
      new ShaderMaterial({
        uniforms: { since: { value: 0 }, strong: { value: 1 }, high: { value: 900 } },
        vertexShader: /* glsl */ `
          uniform float since;
          uniform float strong;
          uniform float high;
          varying float thin;
          void main() {
            float turn = position.x * 6.2831853, late = position.z * 0.9;
            float s = max(0.0, since - late);
            float out_ = (0.10 + 0.55 * position.y) * strong, up = (0.05 + 0.5 * position.z * position.y) * strong;
            vec3 p = vec3(cos(turn) * (0.26 + out_ * s), 0.03 + up * s, sin(turn) * (0.26 + out_ * s));
            vec4 seen = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * seen;
            float wide = 0.05 + 0.11 * s;
            gl_PointSize = min(120.0, wide * projectionMatrix[1][1] * high * 0.5 / max(0.4, -seen.z));
            thin = step(0.001, s) * 0.09 * exp(-s * 0.42);
          }`,
        fragmentShader: /* glsl */ `
          varying float thin;
          void main() {
            vec2 p = gl_PointCoord * 2.0 - 1.0;
            float a = thin * exp(-2.6 * dot(p, p)) * smoothstep(1.0, 0.7, length(p));
            gl_FragColor = vec4(vec3(0.34, 0.33, 0.31), a);
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.#dust.frustumCulled = false;
    this.#dust.renderOrder = 5;
    this.group.add(this.#chips, this.#dust);
  }

  /**
   * `since` is s after the touch, `away` s after the engines have pushed the craft up again (they
   * blow a second time). `strong` 0 to 1. `high`: dots of the picture from below to above.
   */
  set(since: number, away: number, strong: number, high: number): void {
    this.group.visible = since > 0;
    if (since <= 0) return;
    const count = Math.round(CHIPS * (0.55 + 0.45 * strong));
    this.#chips.count = count;
    for (let i = 0; i < count; i++) {
      const second = i % 3 === 0;
      const s = (second ? away : since) - 0.8 * lot(i, 1) ** 2;
      if (s <= 0) {
        this.#chips.setMatrixAt(i, NOWHERE);
        continue;
      }
      const turn = lot(i, 2) * 6.283;
      const [b, c] = [lot(i, 3), lot(i, 4)];
      const from = second ? 0.4 + 0.9 * b : 0.2 + 0.16 * b;
      const pace = (0.35 + 0.65 * strong) * (0.06 + 0.62 * b * b);
      // Low ones fly far, and those that go steeply up are few.
      const lift = 0.12 + 1.3 * c * c;
      const out = from + pace * s;
      AT.set(Math.cos(turn) * out, 0.02 + pace * lift * s, Math.sin(turn) * out);
      TURN.setFromAxisAngle(AXIS.set(c - 0.5, b - 0.5, 0.3).normalize(), i + s * (0.6 + 3 * c));
      const size = 0.007 + 0.05 * lot(i, 5) ** 4;
      this.#chips.setMatrixAt(i, PLACE.compose(AT, TURN, SIZE.setScalar(size)));
    }
    this.#chips.instanceMatrix.needsUpdate = true;
    const { uniforms } = this.#dust.material;
    const put = (name: string, value: number) => {
      const uniform = uniforms[name];
      if (uniform) uniform.value = value;
    };
    put('since', since);
    put('strong', 0.5 + 0.5 * strong);
    put('high', high);
  }

  dispose(): void {
    this.#chips.geometry.dispose();
    (this.#chips.material as MeshLambertMaterial).dispose();
    this.#chips.dispose();
    this.#dust.geometry.dispose();
    this.#dust.material.dispose();
  }
}

const NOWHERE = new Matrix4().makeScale(0, 0, 0);
const SHADE = new Color();
const AT = new Vector3();
const AXIS = new Vector3();
const SIZE = new Vector3();
const TURN = new Quaternion();
const PLACE = new Matrix4();
