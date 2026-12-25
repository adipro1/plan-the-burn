import {
  AddEquation,
  CustomBlending,
  DstColorFactor,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  OneFactor,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SrcColorFactor,
  Vector3,
  ZeroFactor,
} from 'three';
import { regolith } from './regolith.ts';

const MOST = 220;
export type PrintKind = 'left' | 'right' | 'track';

/**
 * Prints of boots and wheels. They make the ground below them darker and brighter, so every shadow
 * that falls on the ground falls on them too.
 */
export class Prints {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  readonly #kinds = new InstancedBufferAttribute(new Float32Array(MOST), 1);
  #count = 0;

  constructor() {
    const shape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    shape.setAttribute('kind', this.#kinds);
    const material = new ShaderMaterial({
      uniforms: { sun: regolith.sun },
      vertexShader: /* glsl */ `
        attribute float kind;
        varying vec2 at;
        varying float what;
        varying vec2 light;
        uniform vec3 sun;
        void main() {
          at = uv * 2.0 - 1.0;
          what = kind;
          vec3 along = normalize(instanceMatrix[0].xyz), across = normalize(instanceMatrix[2].xyz);
          light = vec2(dot(sun, along), dot(sun, across));
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 at;
        varying float what;
        varying vec2 light;
        // How deep the ground is pressed here, 0 to 1.
        float deep(vec2 p) {
          if (what > 1.5) {
            float tread = 0.55 + 0.45 * smoothstep(-0.2, 0.2, sin(p.x * 9.42));
            return smoothstep(0.98, 0.78, abs(p.y)) * tread;
          }
          p.y *= what > 0.5 ? -1.0 : 1.0;
          // Heel and ball of the foot, a little bent inwards.
          p.y -= 0.12 * p.x * p.x - 0.05;
          float wide = mix(0.6, 0.86, smoothstep(-0.5, 0.35, p.x)) * sqrt(max(0.0, 1.0 - pow(abs(p.x) / 0.96, 5.0)));
          float sole = smoothstep(wide, wide - 0.13, abs(p.y));
          return sole * (0.52 + 0.48 * smoothstep(-0.25, 0.25, sin(p.x * 21.0)));
        }
        void main() {
          float e = 0.03;
          vec2 lean = vec2(deep(at + vec2(e, 0.0)) - deep(at - vec2(e, 0.0)), deep(at + vec2(0.0, e)) - deep(at - vec2(0.0, e))) / (2.0 * e);
          float here = deep(at);
          // The plane's second side runs against the picture.
          float lit = dot(lean, vec2(light.x, -light.y)) * (what > 1.5 ? 0.10 : 0.13);
          float tone = 0.5 * (1.0 - 0.2 * here) + 0.5 * clamp(lit, -0.55, 0.4);
          gl_FragColor = vec4(vec3(tone), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: DstColorFactor,
      blendDst: SrcColorFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    });
    this.mesh = new InstancedMesh(shape, material, MOST);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  clear(): void {
    this.#count = this.mesh.count = 0;
  }
  /** One print, looking along `turn` (rad, 0 is +x), on ground that leans as `up` says. */
  add(
    kind: PrintKind,
    x: number,
    y: number,
    z: number,
    turn: number,
    up: readonly [number, number, number],
  ): void {
    if (this.#count >= MOST) return;
    UP.set(...up);
    AT.set(x, y, z).addScaledVector(UP, 0.012);
    LEAN.setFromUnitVectors(Y, UP);
    TURN.setFromAxisAngle(Y, turn).premultiply(LEAN);
    if (kind === 'track') SIZE.set(0.21, 1, 0.115);
    else SIZE.set(0.35, 1, 0.21);
    this.mesh.setMatrixAt(this.#count, PLACE.compose(AT, TURN, SIZE));
    this.#kinds.setX(this.#count, kind === 'left' ? 0 : kind === 'right' ? 1 : 2);
    this.#count += 1;
    this.mesh.count = this.#count;
    this.mesh.instanceMatrix.needsUpdate = this.#kinds.needsUpdate = true;
  }
  /** Shows only the first ones. */
  show(count: number): void {
    this.mesh.count = Math.min(this.#count, Math.max(0, Math.floor(count)));
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
const Y = new Vector3(0, 1, 0);
const UP = new Vector3();
const AT = new Vector3();
const SIZE = new Vector3();
const LEAN = new Quaternion();
const TURN = new Quaternion();
const PLACE = new Matrix4();
