import {
  Color,
  CustomBlending,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  SrcAlphaFactor,
  Vector4,
  ZeroFactor,
} from 'three';
import { createRandom } from '../../sim/rng.ts';
import { SKY_LOOKUP, outdoor } from './outdoor.ts';

/**
 * Fireworks, fire, welding light, steam, confetti and rain. The place of every spark follows
 * from its number and the time, so nothing has to be moved or sent anywhere while it runs.
 */
const KIND = { burst: 0, tail: 1, flame: 2, ember: 3, weld: 4 } as const;
const BIT = { steam: 0, smoke: 1, confetti: 2, rain: 3, dust: 4 } as const;

const VIEW = /* glsl */ `
  attribute vec4 from; // where it starts, and what it is
  attribute vec4 lot; // numbers of its own
  attribute vec3 tint;
  uniform float lifeTime;
  uniform float show; // seconds since the party began
  varying vec2 at;
  varying vec3 color;
  varying float cover;
  varying float kind;
  vec4 hidden() { return vec4(0.0, 0.0, 9.0, 1.0); }
  // A square that always faces the camera, or that is drawn out along the way it flies.
  vec4 facing(vec3 place, vec2 size) {
    vec4 seen = viewMatrix * vec4(place, 1.0);
    seen.xy += position.xy * size;
    return projectionMatrix * seen;
  }
  vec4 drawn(vec3 place, vec3 way, float wide, float least) {
    vec4 a = viewMatrix * vec4(place, 1.0), b = viewMatrix * vec4(place - way, 1.0);
    vec2 along = a.xy - b.xy;
    float long_ = length(along);
    along = long_ > 1e-4 ? along / long_ : vec2(0.0, 1.0);
    wide = max(wide, -a.z * least);
    vec4 seen = mix(b, a, position.y * 0.5 + 0.5);
    seen.xy += vec2(along.y, -along.x) * position.x * wide + along * position.y * wide;
    return projectionMatrix * seen;
  }`;

const SPARK_VERTEX = /* glsl */ `
  ${VIEW}
  uniform vec4 weld; // where somebody welds now, and how strongly
  void main() {
    at = position.xy;
    kind = from.w;
    cover = 0.0;
    color = tint;
    if (kind < 1.5) {
      // from: where it bursts. lot: when, how far, and the direction as two angles.
      float t = show - lot.x;
      float rise = 1.25;
      vec3 way;
      if (kind > 0.5) {
        // The tail that climbs from the cliff.
        float s = t / rise + 1.0;
        if (s < 0.0 || s > 1.0) { gl_Position = hidden(); return; }
        float lag = lot.y * 0.22;
        float h = max(0.0, s - lag);
        float up = 1.0 - (1.0 - h) * (1.0 - h);
        vec3 place = vec3(from.x + (lot.z - 0.5) * lot.y * 1.6 + 5.0 * (1.0 - h) * sin(from.x), mix(20.0, from.y, up), from.z);
        cover = (1.0 - lot.y) * (1.0 - s * 0.6);
        color = vec3(1.0, 0.5, 0.15);
        gl_Position = facing(place, vec2(max(0.35, 0.0011 * distance(place, cameraPosition))));
        return;
      }
      float long_ = tint.r > 0.8 && tint.b < 0.2 ? 3.6 : 2.3; // gold hangs longest
      if (t < 0.0 || t > long_) { gl_Position = hidden(); return; }
      float a = lot.z * 6.2831853, z = lot.w * 2.0 - 1.0;
      vec3 out_ = vec3(sqrt(1.0 - z * z) * cos(a), z, sqrt(1.0 - z * z) * sin(a));
      float far = lot.y;
      // Some are drawn as a planet with its ring.
      if (far < 0.0) { out_ = normalize(vec3(cos(a), cos(a) * 0.35 + sin(a) * 0.36, sin(a))) * (1.55 + 0.1 * z); far = -far; }
      float drag = 1.0 - exp(-2.6 * t);
      vec3 place = from.xyz + out_ * far * drag - vec3(0.0, 2.6 * t * t, 0.0);
      way = (out_ * far * 2.6 * exp(-2.6 * t) - vec3(0.0, 5.2 * t, 0.0)) * 0.19;
      float s = t / long_;
      cover = (1.0 - s) * (1.0 - s) * (s > 0.55 ? 0.6 + 0.4 * sin(lifeTime * 31.0 + lot.z * 60.0) : 1.0);
      color = mix(vec3(1.0, 0.95, 0.85) * 1.6, tint * tint * 1.9 + tint * 0.12, smoothstep(0.0, 0.2, t));
      gl_Position = drawn(place, way, 0.34, 0.0011);
    } else if (kind < 2.5) {
      // Tongues of flame.
      float s = fract(lifeTime * (0.9 + lot.x * 0.7) + lot.y);
      vec3 place = from.xyz + vec3((lot.z - 0.5) * 1.3 * (1.0 - s), 0.25 + s * (1.5 + lot.x), (lot.w - 0.5) * 1.3 * (1.0 - s));
      place.x += 0.16 * sin(lifeTime * 5.0 + lot.y * 20.0) * s;
      cover = show >= 0.0 ? smoothstep(0.0, 0.12, s) * (1.0 - s) * smoothstep(0.0, 1.5, show) : 0.0;
      color = mix(vec3(0.62, 0.27, 0.05), vec3(0.34, 0.05, 0.005), s);
      gl_Position = facing(place, vec2(0.42, 0.62) * (1.0 - 0.55 * s));
    } else if (kind < 3.5) {
      float s = fract(lifeTime * (0.22 + lot.x * 0.2) + lot.y);
      vec3 place = from.xyz + vec3((lot.z - 0.5) * (0.6 + 4.0 * s) + sin(lifeTime * 2.0 + lot.x * 30.0) * 0.4 * s, 0.6 + s * 9.0, (lot.w - 0.5) * (0.6 + 4.0 * s));
      cover = show >= 0.0 ? (1.0 - s) * 0.9 : 0.0;
      color = vec3(1.4, 0.5, 0.1);
      gl_Position = facing(place, vec2(max(0.035, 0.0008 * distance(place, cameraPosition))));
    } else {
      // One star of welding light, and drops of hot metal that jump away from it.
      float burst = step(0.35, fract(lifeTime * 0.23)) * step(0.12, fract(lifeTime * 0.9));
      float flicker = 0.45 + 0.55 * fract(sin(floor(lifeTime * 24.0) * 12.9) * 4375.5);
      if (weld.w * burst <= 0.0) { gl_Position = hidden(); return; }
      if (lot.x < 0.02) {
        cover = flicker * weld.w;
        color = vec3(1.4, 2.0, 3.2);
        gl_Position = facing(weld.xyz, vec2(max(1.5, 0.009 * distance(weld.xyz, cameraPosition))));
      } else {
        float s = fract(lifeTime * 2.2 + lot.y);
        float a = lot.z * 6.2831853;
        vec3 way = vec3(cos(a) * 1.7, 1.2 + lot.w * 1.8, sin(a) * 1.7);
        vec3 place = weld.xyz + way * s - vec3(0.0, 4.4 * s * s, 0.0);
        cover = (1.0 - s) * weld.w;
        color = vec3(2.6, 1.3, 0.4);
        gl_Position = drawn(place, way * 0.06, 0.012, 0.0006);
      }
    }
  }`;

const SPARK_FRAGMENT = /* glsl */ `
  varying vec2 at;
  varying vec3 color;
  varying float cover;
  varying float kind;
  void main() {
    float r = length(at);
    float light = kind > 1.5 && kind < 2.5 ? smoothstep(1.0, 0.1, length(at * vec2(1.0, 0.85)))
      : kind > 3.5 && r < 1.0 ? 0.05 / (r * r + 0.03) * (1.0 - r) : smoothstep(1.0, 0.25, r);
    if (light * cover < 0.004) discard;
    gl_FragColor = vec4(color * light * cover, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.a = clamp(light * cover * 0.75, 0.0, 1.0);
  }`;

const BIT_VERTEX = /* glsl */ `
  ${VIEW}
  ${SKY_LOOKUP}
  uniform vec3 sunColor;
  uniform vec3 skyColor;
  uniform vec3 steam; // how much comes out: lab, tests, hall
  uniform vec4 dust; // where something new has landed, and how long ago
  void main() {
    at = position.xy;
    kind = from.w;
    cover = 0.0;
    vec3 day = sunColor * 0.16 + skyColor * 0.30;
    if (kind < 1.5) {
      bool fire = kind > 0.5;
      float power = fire ? step(0.0, show) * smoothstep(0.0, 3.0, show) : tint.x < 0.5 ? steam.x : tint.x < 1.5 ? steam.y : steam.z;
      float s = fract(lifeTime * (fire ? 0.12 : 0.17) + lot.x);
      if (power <= 0.01) { gl_Position = hidden(); return; }
      vec3 place = from.xyz + vec3(s * s * 7.0 + (lot.y - 0.5) * 1.6 * s, s * (fire ? 13.0 : 6.5), s * s * 2.2 + (lot.z - 0.5) * 1.6 * s);
      float size = mix(fire ? 0.7 : 0.42, fire ? 3.4 : 2.3, sqrt(s));
      cover = power * smoothstep(0.0, 0.08, s) * pow(1.0 - s, 1.5) * (fire ? 0.16 : 0.42);
      color = fire ? vec3(0.32, 0.30, 0.29) * day : vec3(0.92) * day;
      float a = lot.w * 6.28 + s * 1.5;
      vec4 seen = viewMatrix * vec4(place, 1.0);
      seen.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * size;
      gl_Position = projectionMatrix * seen;
      at = position.xy;
    } else if (kind < 2.5) {
      // Paper that is shot up and comes down turning over and over.
      float t = show - lot.x * 5.0;
      if (t < 0.0 || t > 9.0) { gl_Position = hidden(); return; }
      float a = lot.y * 6.2831853;
      vec3 push = vec3(cos(a) * (2.0 + 6.0 * lot.z), 11.0 + 7.0 * lot.w, sin(a) * (2.0 + 6.0 * lot.z));
      float drag = (1.0 - exp(-1.7 * t)) / 1.7;
      vec3 place = from.xyz + push * drag - vec3(0.0, 1.35 * max(0.0, t - 0.55), 0.0);
      place += vec3(sin(t * 2.3 + lot.w * 30.0), 0.0, cos(t * 1.9 + lot.z * 30.0)) * 0.35 * min(t, 2.0);
      if (place.y < from.y - 0.9) { place.y = from.y - 0.95; t = lot.w * 9.0; }
      float b = t * (5.0 + lot.z * 4.0), c = t * 2.2 + lot.w * 6.0;
      vec3 right = vec3(cos(c), 0.0, sin(c)), up = vec3(-sin(c) * sin(b), cos(b), cos(c) * sin(b));
      place += (right * position.x * 0.10 + up * position.y * 0.065) * 1.25;
      cover = 1.0;
      color = tint * (day * 1.4 + 0.10) * (0.62 + 0.55 * abs(cos(b)));
      gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
    } else if (kind > 3.5) {
      // Dust that is pushed out from under a new building, along the ground.
      float t = dust.w - lot.x * 0.12;
      float s = t / (1.5 + lot.y);
      if (s < 0.0 || s > 1.0) { gl_Position = hidden(); return; }
      float a = lot.z * 6.2831853;
      float far = 1.0 - exp(-3.2 * t);
      vec2 way = vec2(cos(a), sin(a));
      vec2 edge = way * min(from.x / max(abs(way.x), 0.01), from.z / max(abs(way.y), 0.01));
      vec3 place = dust.xyz + vec3(edge.x + way.x * far * 7.0, 0.7 + far * 1.4 * lot.w, edge.y + way.y * far * 7.0);
      cover = smoothstep(0.0, 0.06, s) * pow(1.0 - s, 1.4) * 0.5;
      color = vec3(0.86, 0.76, 0.60) * day;
      vec4 seen = viewMatrix * vec4(place, 1.0);
      float b = lot.w * 6.28 + s;
      seen.xy += mat2(cos(b), sin(b), -sin(b), cos(b)) * position.xy * mix(1.2, 4.2, sqrt(s));
      gl_Position = projectionMatrix * seen;
    } else {
      // Rain falls in a box around the camera, so there is always enough of it and never too much.
      float power = smoothstep(0.0, 1.5, show) * (1.0 - smoothstep(12.0, 15.0, show));
      if (show < 0.0 || lot.w > power) { gl_Position = hidden(); return; }
      vec3 box = vec3(90.0, 46.0, 90.0);
      vec3 ahead = -vec3(viewMatrix[0].z, 0.0, viewMatrix[2].z) * 46.0;
      vec3 middle = cameraPosition + ahead;
      vec3 place = lot.xyz * box + vec3(1.8, -26.0, 0.8) * show;
      place = mod(place - middle, box) - box * 0.5 + middle;
      color = skyColor * 0.20 + 0.03;
      cover = 0.42;
      gl_Position = drawn(place, vec3(0.065, -0.95, 0.03), 0.008, 0.00055);
    }
  }`;

const BIT_FRAGMENT = /* glsl */ `
  uniform sampler2D detailMap;
  varying vec2 at;
  varying vec3 color;
  varying float cover;
  varying float kind;
  void main() {
    float alpha = cover;
    if (kind < 1.5 || kind > 3.5) {
      float grain = texture2D(detailMap, at * 0.21 + 0.37).r + texture2D(detailMap, at * 0.5).g - 1.0;
      alpha *= smoothstep(1.0, 0.15, length(at) + grain * 0.55);
    } else if (kind > 2.5) alpha *= 1.0 - at.x * at.x;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

type Numbers = readonly [number, number, number, number];
interface Thing {
  readonly from: readonly [x: number, y: number, z: number];
  readonly kind: number;
  readonly lot: Numbers;
  readonly tint: readonly [number, number, number];
}

class Cloud {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #lists: Record<'from' | 'lot' | 'tint', InstancedBufferAttribute>;

  readonly #most: number;

  constructor(most: number, material: ShaderMaterial) {
    this.#most = most;
    const geometry = new InstancedBufferGeometry();
    const square = new PlaneGeometry(2, 2);
    geometry.setIndex(square.getIndex());
    geometry.setAttribute('position', square.getAttribute('position'));
    const make = (size: number) =>
      new InstancedBufferAttribute(new Float32Array(most * size), size);
    this.#lists = { from: make(4), lot: make(4), tint: make(3) };
    for (const [name, list] of Object.entries(this.#lists)) geometry.setAttribute(name, list);
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 6;
  }

  list(things: readonly Thing[]): void {
    const { from, lot, tint } = this.#lists;
    const count = Math.min(things.length, this.#most);
    for (let i = 0; i < count; i++) {
      const thing = things[i];
      if (!thing) continue;
      from.setXYZW(i, ...thing.from, thing.kind);
      lot.setXYZW(i, ...thing.lot);
      tint.setXYZ(i, ...thing.tint);
    }
    from.needsUpdate = lot.needsUpdate = tint.needsUpdate = true;
    this.mesh.geometry.instanceCount = count;
  }
}

const COLORS = [
  [1, 0.62, 0.12],
  [0.22, 0.62, 1],
  [1, 0.16, 0.12],
  [0.2, 0.95, 0.42],
  [0.85, 0.3, 1],
  [1, 0.9, 0.7],
] as const;
const PAPER = [
  [0.75, 0.36, 0.02],
  [0.08, 0.3, 0.62],
  [0.62, 0.62, 0.58],
  [0.55, 0.06, 0.05],
  [0.05, 0.42, 0.2],
] as const;

type Place = readonly [x: number, y: number, z: number];
/** When and where each rocket of the fireworks bursts: seconds, m, how wide, and its colour. */
const BURSTS = (() => {
  const random = createRandom(12);
  return Array.from({ length: 19 }, (_, i) => {
    // The last ones come all at once.
    const when = i < 13 ? 1.6 + i * 0.78 + random() * 0.3 : 12.1 + (i - 13) * 0.16;
    const side = i < 13 ? (random() - 0.5) * 190 : (i - 15.5) * 38;
    return {
      when,
      at: [side - 14, 70 + random() * 52, -232 - random() * 30] as Place,
      wide: 25 + random() * 17,
      color: COLORS[i % COLORS.length] ?? COLORS[0],
      planet: i % 5 === 2,
    };
  });
})();
/** What comes on top on the greatest evenings: wide ones from the first minute, and a golden end. */
const MORE_BURSTS: typeof BURSTS = (() => {
  const random = createRandom(31);
  return Array.from({ length: 24 }, (_, i) => {
    const end = i >= 14;
    const side = end ? (i - 18.5) * 26 : (i % 2 ? 1 : -1) * (30 + random() * 75);
    return {
      when: end ? 13.1 + Math.abs(i - 18.5) * 0.16 : 1.7 + i * 0.76 + random() * 0.25,
      at: [side - 14, (end ? 84 : 78) + random() * 44, -236 - random() * 30] as Place,
      wide: end ? 40 + random() * 10 : 34 + random() * 14,
      color: end ? COLORS[0] : (COLORS[(i * 2 + 1) % COLORS.length] ?? COLORS[0]),
      planet: !end && i % 3 === 1,
    };
  });
})();
export const GRAND_TIMES: readonly number[] = MORE_BURSTS.map(({ when }) => when);
/** The bursts of the fireworks, for their sound: seconds after the start of the party. */
export const BURST_TIMES: readonly number[] = BURSTS.map(({ when }) => when);

const ALL_BURSTS = [...BURSTS, ...MORE_BURSTS];
const SPARKS_EACH = 200;

export class LifeShow {
  readonly #uniforms = {
    lifeTime: outdoor.time,
    show: { value: -1 },
    weld: { value: [0, 0, 0, 0] as readonly number[] },
    steam: { value: [0, 0, 0] as readonly number[] },
    dust: { value: new Vector4(0, 0, 0, -1) },
    detailMap: outdoor.detail,
    skyMap: outdoor.sky,
    sunDirection: outdoor.sun,
    trueSun: outdoor.trueSun,
    sunColor: { value: new Color() },
    skyColor: { value: new Color() },
  };
  readonly #sparks: Cloud;
  readonly #bits: Cloud;
  #chimneys: readonly { readonly at: Place; readonly which: number }[] = [];
  #fire: Place;
  #kind: 'win' | 'loss' | null = null;

  constructor(light: { sun: Color; sky: Color }, fire: Place) {
    this.#fire = fire;
    this.#uniforms.sunColor.value = light.sun;
    this.#uniforms.skyColor.value = light.sky;
    this.#sparks = new Cloud(
      (BURSTS.length + MORE_BURSTS.length) * (SPARKS_EACH + 14) + 120,
      new ShaderMaterial({
        uniforms: this.#uniforms,
        vertexShader: SPARK_VERTEX,
        fragmentShader: SPARK_FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        // Colours stay colours in front of a bright sky, instead of all turning white.
        blendDst: OneMinusSrcAlphaFactor,
        // Less cover in the picture means more shine around it.
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
      }),
    );
    this.#bits = new Cloud(
      1100,
      new ShaderMaterial({
        uniforms: this.#uniforms,
        vertexShader: BIT_VERTEX,
        fragmentShader: BIT_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: 2,
        blending: CustomBlending,
        blendSrc: SrcAlphaFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: OneFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
      }),
    );
    this.#fill();
  }

  get meshes(): readonly Mesh[] {
    return [this.#bits.mesh, this.#sparks.mesh];
  }

  setChimneys(list: readonly { readonly at: Place; readonly which: number }[]): void {
    this.#chimneys = list;
    this.#fill();
  }

  setParty(kind: 'win' | 'loss' | null, grand = false): void {
    if (kind === this.#kind && grand === this.#grand) return;
    this.#grand = grand;
    this.#kind = kind;
    this.#fill();
  }

  #grand = false;
  get #bursts(): typeof BURSTS {
    return this.#grand ? ALL_BURSTS : BURSTS;
  }

  /** Writes the list of everything that can be seen until something else happens. */
  #fill(): void {
    const random = createRandom(77);
    const lot = (): Numbers => [random(), random(), random(), random()];
    const sparks: Thing[] = [];
    for (let i = 0; i < 26; i++)
      sparks.push({
        from: [0, 0, 0],
        kind: KIND.weld,
        lot: [i === 0 ? 0 : 1, random(), random(), random()],
        tint: [1, 1, 1],
      });
    const bits: Thing[] = this.#chimneys.flatMap(({ at, which }) =>
      Array.from({ length: 12 }, (_, i): Thing => {
        const [, b, c, d] = lot();
        return { from: at, kind: BIT.steam, lot: [i / 12, b, c, d], tint: [which, 0, 0] };
      }),
    );
    if (this.#kind === 'win') {
      for (const { when, at, wide, color, planet } of this.#bursts) {
        for (let i = 0; i < 14; i++)
          sparks.push({ from: at, kind: KIND.tail, lot: [when, i / 14, random(), 0], tint: color });
        for (let i = 0; i < SPARKS_EACH; i++) {
          const ring = planet && i % 5 < 2;
          sparks.push({
            from: at,
            kind: KIND.burst,
            lot: [
              when,
              (ring ? -0.8 : planet ? 0.62 : 0.86 + random() * 0.2) * wide,
              random(),
              random(),
            ],
            tint: ring ? COLORS[0] : color,
          });
        }
      }
      for (let i = 0; i < 44; i++)
        sparks.push({ from: this.#fire, kind: KIND.flame, lot: lot(), tint: [1, 1, 1] });
      for (let i = 0; i < 46; i++)
        sparks.push({ from: this.#fire, kind: KIND.ember, lot: lot(), tint: [1, 1, 1] });
      for (let i = 0; i < 12; i++) {
        const [, b, c, d] = lot();
        bits.push({ from: this.#fire, kind: BIT.smoke, lot: [i / 12, b, c, d], tint: [0, 0, 0] });
      }
      const [x, y, z] = this.#fire;
      for (let i = 0; i < 620; i++) {
        const side = i % 2 ? 1 : -1;
        bits.push({
          from: [x + side * 7.5, y + 1, z - 2.5],
          kind: BIT.confetti,
          lot: lot(),
          tint: PAPER[i % PAPER.length] ?? PAPER[0],
        });
      }
    }
    if (this.#half) {
      const [w, d] = this.#half;
      for (let i = 0; i < 56; i++) {
        const [a, b, , c] = lot();
        bits.push({
          from: [w, 0, d],
          kind: BIT.dust,
          lot: [a, b, (i + a) / 56, c],
          tint: [0, 0, 0],
        });
      }
    }
    if (this.#kind === 'loss')
      for (let i = 0; i < 1000; i++)
        bits.push({ from: [0, 0, 0], kind: BIT.rain, lot: lot(), tint: [0, 0, 0] });
    this.#sparks.list(sparks);
    this.#bits.list(bits);
  }

  /** Something new has landed here. `half` is half its width and half its depth, m. */
  land([x, y, z]: Place, [w, d]: readonly [number, number]): void {
    this.#uniforms.dust.value.set(x, y, z, 0);
    this.#half = [w, d];
    this.#fill();
  }
  #half: readonly [number, number] | null = null;
  settleDust(): void {
    if (this.#half) this.#uniforms.dust.value.w = 100;
  }

  /** `show` counts the seconds of the party, below 0 there is none. */
  update(show: number, weld: readonly number[], steam: readonly number[], seconds: number): void {
    const { value: dust } = this.#uniforms.dust;
    if (this.#half) {
      dust.w += seconds;
      if (dust.w > 3) {
        this.#half = null;
        dust.w = -1;
        this.#fill();
      }
    }
    this.#uniforms.show.value = show;
    this.#uniforms.weld.value = [...weld];
    this.#uniforms.steam.value = [...steam];
    // Without a party the lists are short, and without work nothing is drawn at all.
    this.#sparks.mesh.visible = show >= 0 || (weld[3] ?? 0) > 0.01;
    this.#bits.mesh.visible =
      show >= 0 || this.#half !== null || steam.some((power) => power > 0.01);
  }

  /** How bright the last burst still is over the land, and its colour. */
  flash(show: number, target: Color): number {
    let best = 0;
    for (const { when, color } of this.#bursts) {
      const t = show - when;
      const power = t < 0 ? 0 : Math.exp(-t * 3.4);
      if (power > best) {
        best = power;
        const [r, g, b] = color;
        target.setRGB(r, g, b);
      }
    }
    return best;
  }
}
