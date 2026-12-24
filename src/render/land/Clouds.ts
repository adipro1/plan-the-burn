import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector3,
} from 'three';
import { PAD } from '../../data/land.ts';
import { createRandom } from '../../sim/rng.ts';
import { SKY_LOOKUP, outdoor } from './outdoor.ts';

/**
 * The light on a cloud is worked out once per corner instead of once per pixel. `side0` to
 * `side5` are the colours that come from the six sides of the picture: right, left, top, low,
 * front, back.
 */
const VERTEX = /* glsl */ `
  attribute vec4 spot;
  attribute vec4 look;
  uniform vec3 sunColor;
  uniform vec3 skyColor;
  uniform float hazeAmount;
  ${SKY_LOOKUP}
  varying vec2 onSheet;
  varying vec2 grainAt;
  varying float cover;
  varying vec3 side0, side1, side2, side3, side4, side5;
  varying vec4 veiled;
  void main() {
    vec3 way = cameraPosition - spot.xyz;
    float far = length(way);
    float steep = abs(way.y) / far;
    // Low in the sky a cloud stands upright and shows its side. From above it lies flat.
    float flat_ = smoothstep(0.30, 0.44, steep);
    bool lying = look.x > 0.5;
    cover = lying ? flat_ : 1.0 - flat_;
    vec3 across = lying ? vec3(1.0, 0.0, 0.0) : normalize(vec3(way.z, 0.0, -way.x));
    vec3 upwards = lying ? vec3(0.0, 0.0, -1.0) : vec3(0.0, 1.0, 0.0);
    vec3 towards = lying ? vec3(0.0, sign(way.y), 0.0) : normalize(vec3(way.x, 0.0, way.z));
    across *= look.z;
    vec3 place = spot.xyz + (across * position.x + upwards * position.y * 0.5) * spot.w;
    if (lying) place.y += 0.1 * spot.w;
    gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
    if (cover < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    vec2 cell = vec2(mod(look.y, 2.0), 3.0 - 2.0 * floor(look.y / 2.0) - look.x);
    onSheet = (cell + 0.5 + position.xy * 0.496) * vec2(0.5, 0.25);
    grainAt = position.xy * vec2(1.0, 0.5) * spot.w / 520.0 + look.y * 0.37 + spot.x * 0.001;

    vec3 s = vec3(dot(sunDirection, across), dot(sunDirection, upwards), dot(sunDirection, towards));
    vec3 u = vec3(0.0, upwards.y, towards.y);
    vec3 s2 = s * s, u2 = u * u;
    vec3 sunLight = sunColor * 0.95 / 3.14159;
    vec3 skyLight = skyColor / 3.14159;
    // Every side also gets some light from the sky around it, and a little from the sea below.
    side0 = sunLight * s2.x * step(0.0, s.x) + skyLight * 0.13;
    side1 = sunLight * s2.x * step(s.x, 0.0) + skyLight * 0.13;
    side2 = sunLight * s2.y * step(0.0, s.y) + skyLight * (0.13 + 0.55 * u2.y);
    side3 = sunLight * s2.y * step(s.y, 0.0) + skyLight * 0.10;
    side4 = sunLight * s2.z * step(0.0, s.z) + skyLight * (0.13 + 0.55 * u2.z);
    side5 = sunLight * s2.z * step(s.z, 0.0) + skyLight * 0.13;

    vec3 ray = (place - cameraPosition) / max(distance(place, cameraPosition), 1.0);
    float thick = 0.35 + 0.65 * exp(-max(cameraPosition.y, 0.0) / 2600.0);
    veiled.a = 1.0 - exp(-far * hazeAmount * thick * 0.8);
    veiled.rgb = skyIn(normalize(vec3(ray.x, max(ray.y, 0.02), ray.z)));
  }`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D sheetA;
  uniform sampler2D sheetB;
  uniform sampler2D detailMap;
  varying vec2 onSheet;
  varying vec2 grainAt;
  varying float cover;
  varying vec3 side0, side1, side2, side3, side4, side5;
  varying vec4 veiled;
  void main() {
    vec4 a = texture2D(sheetA, onSheet);
    if (a.a * cover < 0.004) discard;
    vec3 b = texture2D(sheetB, onSheet).rgb;
    // The rim is torn into wisps finer than the picture has them.
    float grain = texture2D(detailMap, grainAt).r * 0.6 + texture2D(detailMap, grainAt * 3.1).g * 0.4 - 0.5;
    float alpha = clamp(a.a + grain * 2.6 * a.a * (1.0 - a.a), 0.0, 1.0);
    vec3 color = a.r * side0 + a.g * side1 + a.b * side2 + b.r * side3 + b.g * side4 + b.b * side5;
    color *= 1.0 + grain * 0.22;
    gl_FragColor = vec4(mix(color, veiled.rgb, veiled.a), alpha * cover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

interface Cloud {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Half its width, m. */
  readonly size: number;
  readonly cell: number;
  readonly mirrored: number;
  far: number;
  /** Clouds with a high number are the first to go on a clear day. */
  readonly order: number;
}

/** Fair weather clouds in loose groups over the sea, all with their feet at one height. */
function fairWeather(): Cloud[] {
  const random = createRandom(12);
  const out: Cloud[] = [];
  for (let k = 0; k < 46; k++) {
    const turn = random() * Math.PI * 2;
    const far = 5200 + random() ** 0.8 * 25000;
    const count = 1 + Math.floor(random() * 4);
    const big = 380 + random() ** 2 * 1100;
    for (let i = 0; i < count; i++) {
      const x = Math.cos(turn) * far + (i ? (random() - 0.5) * big * 6 : 0);
      const z = Math.sin(turn) * far - 1500 + (i ? (random() - 0.5) * big * 4 : 0);
      const size = big * (i ? 0.22 + 0.5 * random() : 1);
      // The sky over the pad stays free, so that the climb can be seen.
      if (Math.hypot(x - PAD.at[0], z - PAD.at[1]) < 4200 + size) continue;
      out.push({
        x,
        // The picture has its foot at an eighth of its height.
        y: 1180 + random() * 70 + size * 0.37,
        z,
        size,
        cell: Math.floor(random() * 4),
        mirrored: random() < 0.5 ? -1 : 1,
        far: 0,
        order: (k * 0.618) % 1,
      });
    }
  }
  return out;
}

/** The clouds, sorted again only when the camera has moved. */
export class Clouds {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #all = fairWeather();
  readonly #spot: InstancedBufferAttribute;
  readonly #look: InstancedBufferAttribute;
  readonly #seenFrom = new Vector3(1e9, 0, 0);
  /** How many of all clouds are there today, 0 to 1. */
  share = 1;
  #shared = 1;

  constructor(pictures: { a: Texture; b: Texture }, light: { sun: Color; sky: Color }) {
    const geometry = new InstancedBufferGeometry();
    const square = new PlaneGeometry(2, 2);
    geometry.setIndex(square.getIndex());
    geometry.setAttribute('position', square.getAttribute('position'));
    const count = this.#all.length * 2;
    this.#spot = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.#look = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    for (const attribute of [this.#spot, this.#look]) attribute.setUsage(DynamicDrawUsage);
    geometry.setAttribute('spot', this.#spot);
    geometry.setAttribute('look', this.#look);
    geometry.instanceCount = count;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: {
          skyMap: outdoor.sky,
          sunDirection: outdoor.sun,
          trueSun: outdoor.trueSun,
          hazeAmount: outdoor.haze,
          detailMap: outdoor.detail,
          sheetA: { value: pictures.a },
          sheetB: { value: pictures.b },
          sunColor: { value: light.sun },
          skyColor: { value: light.sky },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    // Before the smoke of the launch, which is always nearer.
    this.mesh.renderOrder = 4;
  }

  /** `eye` is the place of the camera. */
  sort(eye: Vector3): void {
    if (this.#seenFrom.distanceToSquared(eye) < 40 * 40 && this.share === this.#shared) return;
    this.#shared = this.share;
    this.#seenFrom.copy(eye);
    for (const c of this.#all) c.far = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z);
    this.#all.sort(farFirst);
    this.#all.forEach((c, i) => {
      for (const lying of [0, 1]) {
        this.#spot.setXYZW(i * 2 + lying, c.x, c.y, c.z, c.order < this.share ? c.size : 0);
        this.#look.setXYZW(i * 2 + lying, lying, c.cell, c.mirrored, 0);
      }
    });
    this.#spot.needsUpdate = this.#look.needsUpdate = true;
  }
}

const farFirst = (a: Cloud, b: Cloud) => b.far - a.far;
