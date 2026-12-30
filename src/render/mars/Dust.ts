import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { air, airUniforms, ground } from './air.ts';

/** Clouds that the engines blow up. Here is air, so they roll, rise and hang around for a while. */
const PUFFS = 46;
const SPREAD = [0.618034, 0.754878, 0.569841, 0.819173] as const;

const VERTEX = /* glsl */ `
  uniform float time;
  uniform float power;
  uniform float stopped;
  uniform float burst;
  attribute vec4 dice;
  varying vec2 at;
  varying float cover;
  varying float seed;
  void main() {
    float lasts = mix(2.6, 5.2, dice.y);
    float age = fract(time / lasts + dice.x) * lasts;
    float born = time - age;
    float strong = power;
    if (burst > 0.5) {
      age = max(0.0, time - stopped);
      lasts = mix(4.0, 9.0, dice.y);
      born = stopped - 1.0;
      strong = smoothstep(lasts, 0.0, age) * 1.25;
    }
    float share = age / lasts;
    float turn = dice.z * 37.0;
    // Fast at first, then the air holds it back.
    float r = 1.2 + (burst > 0.5 ? 15.0 : 23.0) * (1.0 - exp(-age * 0.85)) * mix(0.5, 1.0, dice.w);
    float size = mix(1.1, 5.4, sqrt(share)) * mix(0.75, 1.3, dice.y);
    float high = size * 0.36 + share * share * (burst > 0.5 ? 19.0 * dice.w : 3.6 * dice.w);
    // The wind takes it along.
    vec4 world = modelMatrix * vec4(cos(turn) * r + age * age * 0.12, high, -sin(turn) * r, 1.0);
    cover = strong * step(born, stopped) * smoothstep(0.0, 0.14, share) * smoothstep(1.0, 0.35, share);
    seed = dice.x * 7.0 + dice.z;
    at = position.xy;
    vec4 seen = viewMatrix * world;
    // What is right in front of the lens fades away.
    cover *= smoothstep(1.5, 7.0, -seen.z);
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
    float lit = 0.62 + 0.38 * dot(at, side.xy) + 0.5 * (b - 0.5);
    gl_FragColor = vec4(vec3(0.60, 0.345, 0.195) * airPower * 0.17 * lit, body * min(0.72, cover * 0.6));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Dust {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #values = {
    time: { value: 0 },
    power: { value: 0 },
    stopped: { value: 1e9 },
    burst: { value: 0 },
  };

  constructor() {
    const shape = new InstancedBufferGeometry();
    const page = new PlaneGeometry(2, 2);
    shape.setAttribute('position', page.getAttribute('position'));
    shape.setIndex(page.getIndex());
    const dice = new Float32Array(PUFFS * 4);
    for (let i = 0; i < PUFFS; i++)
      for (let k = 0; k < 4; k++) dice[i * 4 + k] = (i * (SPREAD[k] ?? 0.5) + k * 0.31) % 1;
    shape.setAttribute('dice', new InstancedBufferAttribute(dice, 4));
    shape.instanceCount = PUFFS;
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        uniforms: { ...this.#values, ...airUniforms, sun: ground.sun, noiseMap: air.noise },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.renderOrder = 5;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** `power` is how much is blown up, `stopped` when it ended. */
  set(power: number, time: number, stopped: number, burst = false): void {
    this.mesh.visible = burst || (power > 0.004 && time < stopped + 6);
    this.#values.power.value = power;
    this.#values.time.value = time;
    this.#values.stopped.value = stopped;
    this.#values.burst.value = burst ? 1 : 0;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
