import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { DRIVE_AIR, type DriveLook } from './look.ts';

const airOf = (look: DriveLook) => ({
  sun: look.marks.sun,
  noiseMap: look.noise,
  airHigh: look.high,
  airPower: look.power,
  airThick: look.thick,
  airDusk: look.dusk,
  airStorm: look.storm,
});
const CLOUD = /* glsl */ `
  uniform sampler2D noiseMap;
  uniform vec3 sun;
  uniform float time;
  varying vec2 at;
  varying float cover;
  varying float seed;
  varying float lift;
  varying vec3 there;
  ${DRIVE_AIR}
  void main() {
    float r = length(at);
    if (r > 1.0 || lift < 0.0) discard;
    vec2 q = at * 0.17 + seed;
    float a = texture2D(noiseMap, q + time * 0.015).r, b = texture2D(noiseMap, q * 2.6 - time * 0.03).g;
    float body = smoothstep(1.0, 0.2, r + (a - 0.5) * 1.1 + (b - 0.5) * 0.5) * smoothstep(1.0, 0.65, r);
    vec3 side = (viewMatrix * vec4(sun, 0.0)).xyz;
    float lit = 0.72 + 0.30 * dot(at, side.xy) + 0.4 * (b - 0.5);
    vec3 color = mix(vec3(0.66, 0.385, 0.215), vec3(0.50, 0.38, 0.32), airDusk) * airPower * 0.15 * lit * smoothstep(-0.12, 0.3, sun.y) * mix(1.0, 0.95, airStorm);
    gl_FragColor = vec4(color, body * min(0.8, cover) * smoothstep(0.0, 1.0, lift));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function sheets(count: number): InstancedBufferGeometry {
  const shape = new InstancedBufferGeometry();
  const page = new PlaneGeometry(2, 2);
  shape.setAttribute('position', page.getAttribute('position'));
  shape.setIndex(page.getIndex());
  shape.instanceCount = count;
  return shape;
}

const PUFFS = 40;
/** What the wheels throw up. It hangs for two seconds, and the wind takes it along. */
export class WheelDust {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #born = new InstancedBufferAttribute(new Float32Array(PUFFS * 4).fill(-1e3), 4);
  readonly #strong = new InstancedBufferAttribute(new Float32Array(PUFFS), 1);
  readonly #time = { value: 0 };
  #next = 0;
  #owed = 0;

  constructor(look: DriveLook) {
    const shape = sheets(PUFFS);
    shape.setAttribute('born', this.#born);
    shape.setAttribute('strong', this.#strong);
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        uniforms: { ...airOf(look), time: this.#time },
        vertexShader: /* glsl */ `
          uniform float time;
          attribute vec4 born;
          attribute float strong;
          varying vec2 at;
          varying float cover;
          varying float seed;
          varying float lift;
          varying vec3 there;
          void main() {
            lift = 1.0;
            float age = time - born.w;
            float lasts = 1.5 + 1.1 * min(1.0, strong);
            float share = clamp(age / lasts, 0.0, 1.0);
            float size = (0.10 + 0.62 * sqrt(share)) * (0.6 + 0.6 * strong);
            vec4 world = modelMatrix * vec4(born.xyz, 1.0);
            world.xyz += vec3(-0.42 * age, size * 0.36 + 0.16 * share, 0.16 * age);
            cover = 0.34 * strong * smoothstep(0.0, 0.12, share) * smoothstep(1.0, 0.25, share) * step(age, lasts);
            seed = fract(born.w * 3.7) * 9.0;
            at = position.xy;
            there = world.xyz;
            vec4 seen = viewMatrix * world;
            cover *= smoothstep(0.5, 2.0, -seen.z);
            seen.xy += position.xy * size * vec2(1.4, 0.9);
            gl_Position = cover > 0.004 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: CLOUD,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  /** After a cut nothing of the last place hangs in the air. */
  clear(): void {
    this.#owed = 0;
    for (let i = 0; i < PUFFS; i++) this.#born.setW(i, -1e3);
    this.#born.needsUpdate = true;
  }
  /** `rate` puffs a second. `from` says where the next one rises. */
  blow(
    time: number,
    seconds: number,
    rate: number,
    strong: number,
    from: (out: Vector3, i: number) => void,
  ): void {
    this.#time.value = time;
    this.#owed = Math.min(4, this.#owed + rate * seconds);
    while (this.#owed >= 1) {
      this.#owed -= 1;
      from(AT, this.#next);
      const i = this.#next % PUFFS;
      this.#born.setXYZW(i, AT.x, AT.y, AT.z, time - this.#owed * 0.02);
      this.#strong.setX(i, strong * (0.65 + 0.7 * ((this.#next * 0.618) % 1)));
      this.#next += 1;
      this.#born.needsUpdate = this.#strong.needsUpdate = true;
    }
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
const AT = new Vector3();

// Each one is large and see-through, and that is what a small graphics chip is slowest at.
const VEILS = 24;
/** Veils of dust that run over the ground: hardly any on a calm day, and all of them in a storm. */
export class Veils {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #values = { time: { value: 0 }, blows: { value: 0 }, middle: { value: new Vector3() } };

  constructor(look: DriveLook) {
    const shape = sheets(VEILS);
    const dice = Float32Array.from({ length: VEILS * 4 }, (_, i) => {
      const k = i % 4;
      return (((i - k) / 4) * ([0.618034, 0.754878, 0.569841, 0.819173][k] ?? 0.5)) % 1;
    });
    shape.setAttribute('dice', new InstancedBufferAttribute(dice, 4));
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        uniforms: { ...airOf(look), ...this.#values },
        vertexShader: /* glsl */ `
          uniform float time;
          uniform float blows;
          uniform vec3 middle;
          attribute vec4 dice;
          varying vec2 at;
          varying float cover;
          varying float seed;
          varying float lift;
          varying vec3 there;
          void main() {
            // On a calm day only the low thin ones.
            float low = step(dice.w, 0.45);
            float fast = mix(4.5, 13.0, blows) * (0.7 + 0.6 * dice.y);
            float long_ = 44.0;
            float x = fract(dice.x - time * fast / long_);
            vec3 p = middle + vec3((x - 0.5) * long_, 0.0, (dice.z - 0.5) * 34.0 + 3.0 * sin(time * 0.6 + dice.x * 20.0));
            float size = mix(mix(1.0, 2.2, dice.y), mix(2.4, 6.5, dice.y), blows * (1.0 - low));
            p.y += low > 0.5 ? 0.12 : size * 0.4 + 2.5 * dice.w * blows;
            cover = (low > 0.5 ? mix(0.10, 0.46, blows) : 0.6 * blows) * smoothstep(0.0, 0.2, x) * smoothstep(1.0, 0.8, x);
            // They come in gusts.
            cover *= mix(smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(time * 0.55 + dice.z * 5.0)), 1.0, blows);
            seed = dice.x * 7.0 + dice.z;
            at = position.xy;
            there = p;
            vec4 seen = viewMatrix * vec4(p, 1.0);
            cover *= smoothstep(1.5, 6.0, -seen.z);
            float high = low > 0.5 ? 0.22 : 0.8;
            seen.xy += position.xy * size * vec2(low > 0.5 ? 2.8 : 1.8, high);
            // Where it reaches the ground it has to fade, or the ground would cut it off in a line.
            lift = (p.y - middle.y + viewMatrix[1][1] * position.y * size * high) / (size * high * 0.8);
            gl_Position = cover > 0.004 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: CLOUD,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }
  set(time: number, blows: number, middle: Vector3): void {
    this.#values.time.value = time;
    this.#values.blows.value = blows;
    this.#values.middle.value.copy(middle);
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** m: how tall it is, and how wide the sheet on which it is painted. */
const TALL = 78;
const BROAD = 74;
/** A whirl of warm air that walks over the plain and takes dust along. One sheet that looks at us. */
export class Devil {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #time = { value: 0 };

  constructor(look: DriveLook) {
    this.mesh = new Mesh(
      new PlaneGeometry(1, 1),
      new ShaderMaterial({
        uniforms: { ...airOf(look), time: this.#time },
        vertexShader: /* glsl */ `
          varying vec2 at;
          varying vec3 there;
          void main() {
            at = vec2(position.x * 2.0, position.y + 0.5);
            vec3 foot = modelMatrix[3].xyz;
            vec3 to = normalize(vec3(cameraPosition.x - foot.x, 0.0, cameraPosition.z - foot.z));
            there = foot + vec3(to.z, 0.0, -to.x) * position.x * ${BROAD.toFixed(1)} + vec3(0.0, at.y * ${TALL.toFixed(1)}, 0.0);
            gl_Position = projectionMatrix * viewMatrix * vec4(there, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D noiseMap;
          uniform vec3 sun;
          uniform float time;
          varying vec2 at;
          varying vec3 there;
          ${DRIVE_AIR}
          void main() {
            float h = at.y;
            // It leans, bends slowly, and opens at the top.
            float middle = -0.20 * h * h + 0.10 * sin(h * 3.4 + time * 0.5) * h + 0.07 * h;
            float wide = 0.055 + 0.20 * pow(h, 1.5) + 0.10 * exp(-h * 26.0);
            float x = (at.x - middle) / wide;
            if (abs(x) > 1.7) discard;
            // The picture runs around it, faster in the middle of the sheet than at its edges.
            float turn = asin(clamp(x / 1.7, -1.0, 1.0));
            float a = texture2D(noiseMap, vec2(turn * 0.16 - time * 0.10, h * 0.55 - time * 0.035)).r;
            float b = texture2D(noiseMap, vec2(turn * 0.42 - time * 0.23, h * 1.7 - time * 0.09)).g;
            float body = exp(-x * x * 1.5) * (0.55 + 0.9 * (a - 0.35) + 0.6 * (b - 0.5));
            float foot = exp(-h * 22.0) * exp(-pow(at.x / 0.30, 2.0)) * (0.5 + b);
            float cover = clamp(body * mix(1.35, 0.5, smoothstep(0.0, 1.0, h)) + 0.75 * foot, 0.0, 0.9) * smoothstep(1.0, 0.65, h);
            vec3 way_ = there - cameraPosition;
            float far_ = length(way_);
            float side = dot(normalize(cross(vec3(0.0, 1.0, 0.0), way_)), sun);
            vec3 color = vec3(0.86, 0.60, 0.40) * airPower * 0.15 * (0.95 - 0.35 * x * side);
            color = mix(color, dustAt(way_ / far_, sun), dustTo(far_, way_.y / far_));
            gl_FragColor = vec4(color, cover);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
  }
  set(time: number): void {
    this.#time.value = time;
  }
  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
