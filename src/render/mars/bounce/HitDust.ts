import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector4,
} from 'three';
import { airUniforms, ground } from '../air.ts';

/** So many hits are still in the air at the same time, and the clouds of each. */
const HITS = 4;
const CLOUDS = 22;
const SPREAD = [0.618034, 0.754878, 0.569841, 0.819173] as const;

const VERTEX = /* glsl */ `
  uniform float time;
  // Where each hit was, and when. Then how strong it was, 0 to 1.
  uniform vec4 hits[${String(HITS)}];
  uniform float strong[${String(HITS)}];
  attribute vec4 dice;
  attribute float which;
  varying vec2 at;
  varying float cover;
  varying float seed;
  void main() {
    int i = int(which + 0.5);
    float s = strong[i];
    float age = time - hits[i].w;
    float lasts = mix(1.6, 4.6, dice.y) * mix(0.6, 1.0, s);
    float share = clamp(age / lasts, 0.0, 1.0);
    float turn = dice.z * 6.2832 + which;
    // A ring that shoots out low, and some that rise in the middle.
    float r = mix(1.3, 2.1, s) + mix(1.6, 8.5, s) * (1.0 - exp(-age * 2.1)) * mix(0.35, 1.0, dice.w);
    float size = mix(0.5, 2.9, sqrt(share)) * mix(0.45, 1.0, s) * mix(0.75, 1.3, dice.y);
    float high = size * 0.38 + share * mix(0.3, 2.6, s) * (1.0 - dice.w);
    vec4 world = vec4(hits[i].xyz + vec3(cos(turn) * r + age * age * 0.10, high, -sin(turn) * r), 1.0);
    cover = step(0.0, age) * mix(0.55, 1.15, s) * smoothstep(0.0, 0.05, share) * (1.0 - smoothstep(0.25, 1.0, share));
    seed = dice.x * 7.0 + dice.z + which;
    at = position.xy;
    vec4 seen = viewMatrix * world;
    cover *= smoothstep(1.0, 4.0, -seen.z);
    seen.xy += position.xy * size * vec2(1.35, 0.95);
    gl_Position = cover > 0.01 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const FRAGMENT = /* glsl */ `
  uniform sampler2D noiseMap;
  uniform float airPower;
  uniform vec3 sun;
  uniform float time;
  varying vec2 at;
  varying float cover;
  varying float seed;
  void main() {
    float r = length(at);
    if (r > 1.0) discard;
    vec2 q = at * 0.19 + seed;
    float a = texture2D(noiseMap, q + time * 0.012).r, b = texture2D(noiseMap, q * 2.7 - time * 0.02).g;
    float body = smoothstep(1.0, 0.25, r + (a - 0.5) * 1.1 + (b - 0.5) * 0.5) * smoothstep(1.0, 0.7, r);
    vec3 side = (viewMatrix * vec4(sun, 0.0)).xyz;
    float lit = 0.66 + 0.4 * dot(at, side.xy) + 0.5 * (b - 0.5);
    gl_FragColor = vec4(vec3(0.62, 0.35, 0.195) * airPower * 0.18 * lit, body * min(0.75, cover * 0.7));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Red dust where something hits the ground. The large clouds under an engine are `Dust`. */
export class HitDust {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #hits = Array.from({ length: HITS }, () => new Vector4(0, 0, 0, 1e9));
  readonly #strong = Array.from({ length: HITS }, () => 0);
  readonly #time = { value: 0 };

  constructor(noise: Texture) {
    const count = HITS * CLOUDS;
    const shape = new InstancedBufferGeometry();
    const page = new PlaneGeometry(2, 2);
    shape.index = page.index;
    shape.setAttribute('position', page.getAttribute('position'));
    shape.instanceCount = count;
    // Every hit gets the same clouds, spread evenly over the ring.
    const dice = Float32Array.from({ length: count * 4 }, (_, i) => {
      const cloud = Math.floor(i / 4 / HITS) + 1;
      return (cloud * (SPREAD[i % 4] ?? 0.6)) % 1;
    });
    shape.setAttribute('dice', new InstancedBufferAttribute(dice, 4));
    const which = Float32Array.from({ length: count }, (_, i) => i % HITS);
    shape.setAttribute('which', new InstancedBufferAttribute(which, 1));
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        uniforms: {
          ...airUniforms,
          noiseMap: { value: noise },
          sun: ground.sun,
          time: this.#time,
          hits: { value: this.#hits },
          strong: { value: this.#strong },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.renderOrder = 5;
    this.mesh.frustumCulled = false;
  }

  /** The hits that are still seen, the last ones. `strong` 0 to 1. */
  set(
    time: number,
    hits: readonly { x: number; y: number; z: number; at: number; strong: number }[],
  ): void {
    this.#time.value = time;
    let seen = false;
    for (let i = 0; i < HITS; i++) {
      const hit = hits[i];
      this.#hits[i]?.set(hit?.x ?? 0, hit?.y ?? 0, hit?.z ?? 0, hit?.at ?? 1e9);
      this.#strong[i] = hit?.strong ?? 0;
      if (hit && time >= hit.at && time < hit.at + 5) seen = true;
    }
    this.mesh.visible = seen;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
