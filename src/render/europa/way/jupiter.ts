import {
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  NoBlending,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  Vector4,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { GLOW } from '../../land/outdoor.ts';

/**
 * Jupiter, painted by code. The storms are not drawn: a first picture of plain bands is carried
 * along by winds that blow to the east and to the west in turns, and around the large storms. That
 * happens once on the graphics chip. Afterwards the ball is one picture and a little light.
 */

const [WIDE, HIGH] = [2048, 1024];
/** Degrees north, and the colour of the clouds there. */
const BANDS: readonly (readonly [latitude: number, color: number])[] = [
  [-90, 0x6d6a6e],
  [-68, 0x807a77],
  [-58, 0x9a8d80],
  [-50, 0xa79a88],
  [-45, 0x94826f],
  [-41, 0xc4b59e],
  [-36, 0xb8a58c],
  [-33, 0xa08568],
  [-29.5, 0x9a7a5c],
  [-27, 0xd9c9ad],
  [-22, 0xeee3cf],
  [-19.5, 0xd8b893],
  [-17.5, 0x96694c],
  [-13, 0xa67a5c],
  [-10.5, 0xb58d6e],
  [-8, 0x8d6448],
  [-5.5, 0xe2cdac],
  [-2, 0xeddfc6],
  [0, 0xdcc4a2],
  [3, 0xf0e5d2],
  [6, 0xe6d2b4],
  [7.5, 0xa07150],
  [10, 0x8a5c42],
  [14, 0x916449],
  [17, 0xa67958],
  [19, 0xe0ccae],
  [23, 0xe9dbc2],
  [25, 0xc4a07c],
  [28, 0xab8363],
  [31, 0xd6c3a5],
  [35, 0xc8b697],
  [38, 0x9f8871],
  [42, 0xb9a88f],
  [47, 0x9c8d7d],
  [56, 0x908679],
  [68, 0x7b7877],
  [90, 0x676872],
];

const PAGE = /* glsl */ `
  varying vec2 at;
  void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const NOISE = /* glsl */ `
  const float PI = 3.14159265;
  float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.x + p.y) * p.z);
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z) * 2.0 - 1.0;
  }
  vec3 ballAt(vec2 p) {
    float lon = p.x * 2.0 * PI, lat = (p.y - 0.5) * PI;
    return vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon));
  }
  /** East and north in degrees from a storm, the short way around. */
  vec2 from(vec2 p, vec2 storm) {
    float east = fract(p.x - storm.x / 360.0 + 0.5) - 0.5;
    return vec2(east * 360.0 * cos((p.y - 0.5) * PI), (p.y - 0.5) * 180.0 - storm.y);
  }
  // The Great Red Spot, and where it is.
  const vec2 SPOT = vec2(118.0, -22.5);
  const vec2 SPOT_SIZE = vec2(10.4, 6.1);`;

/** The wind at a place: degrees a step to the east and to the north. */
const WIND = /* glsl */ `
  varying vec2 at;
  ${NOISE}
  float flow(vec2 p) {
    vec3 b = ballAt(p);
    vec3 q = b * vec3(1.0, 2.6, 1.0);
    float lat = abs((p.y - 0.5) * 180.0);
    // Small swirls where belts and zones rub against each other, many of them near the poles.
    float rough = mix(0.75, 1.5, smoothstep(34.0, 60.0, lat));
    return (1.1 * noise(q * 7.0) + 0.62 * noise(q * 15.0 + 7.0) + 0.3 * noise(q * 31.0 + 3.0)) * rough;
  }
  vec2 swirl(vec2 p, vec2 storm, vec2 size, float fast) {
    vec2 d = from(p, storm) / size;
    float r = length(d);
    // Fast at the rim, calm in the middle, and nothing far away.
    float v = fast * r * exp(-pow(r, 3.0) * 0.55);
    return vec2(-d.y * size.x, d.x * size.y) / max(r, 0.05) * v / max(size.x, size.y);
  }
  void main() {
    float lat = (at.y - 0.5) * 180.0;
    float jets = 1.5 * sin(lat * 0.205 + 1.35) * exp(-pow(lat / 44.0, 2.0)) + 0.9 * exp(-pow((lat - 7.0) / 3.0, 2.0)) - 0.8 * exp(-pow((lat + 17.5) / 2.4, 2.0));
    vec2 e = vec2(0.4 / 360.0, 0.4 / 180.0);
    vec2 wind = vec2(flow(at + vec2(0.0, e.y)) - flow(at - vec2(0.0, e.y)), flow(at - vec2(e.x, 0.0)) - flow(at + vec2(e.x, 0.0))) * vec2(1.15, 0.72);
    wind.x += jets;
    // Around the large storms the wind of the belts has to give way.
    float calm = smoothstep(1.0, 2.1, length(from(at, SPOT) / SPOT_SIZE));
    wind *= mix(0.1, 1.0, calm);
    wind += swirl(at, SPOT, SPOT_SIZE * 0.92, 1.15);
    for (int i = 0; i < 7; i++) {
      float k = float(i);
      wind += swirl(at, vec2(20.0 + k * 47.0 + 11.0 * sin(k * 7.3), -33.5 - 1.2 * sin(k * 3.1)), vec2(3.1, 2.1), 0.9);
      wind -= swirl(at, vec2(41.0 + k * 53.0 + 14.0 * sin(k * 4.7), 15.6 + 1.4 * sin(k * 2.2)), vec2(4.2, 1.7), 0.6);
      wind -= swirl(at, vec2(8.0 + k * 51.0 + 12.0 * sin(k * 5.9), 41.0 + 3.0 * sin(k * 9.1)), vec2(3.0, 2.0), 0.7);
    }
    gl_FragColor = vec4(wind, 0.0, 1.0);
  }`;

const PAINT = /* glsl */ `
  uniform sampler2D wind;
  uniform sampler2D bands;
  varying vec2 at;
  ${NOISE}
  vec3 cloudsAt(vec2 at) {
    vec2 p = at;
    float slow = 0.42;
    for (int i = 0; i < 52; i++) {
      float stretch = max(0.18, cos((p.y - 0.5) * PI));
      vec2 w = textureLod(wind, p, 0.0).xy * slow;
      p -= vec2(w.x / stretch / 360.0, w.y / 180.0);
    }
    vec3 b = ballAt(p), here = ballAt(at);
    float lat = (p.y - 0.5) * 180.0;
    // Threads that the wind has drawn long, from coarse to fine.
    vec3 q = b * vec3(3.0, 34.0, 3.0);
    float threads = noise(q) * 0.5 + noise(q * 2.3 + 5.0) * 0.32 + noise(q * vec3(5.0, 4.6, 5.0) + 9.0) * 0.24;
    float puffs = noise(b * 26.0) * 0.5 + noise(b * 55.0 + 4.0) * 0.3 + noise(b * 120.0) * 0.2;
    vec3 color = texture2D(bands, vec2(0.5, clamp(p.y + (threads * 1.15 + puffs * 0.5) / 180.0, 0.002, 0.998))).rgb;
    color *= color;
    color *= 1.0 + 0.22 * threads + 0.15 * puffs;
    // Brown belts are ragged and darker in places.
    float belt = exp(-pow((lat - 12.0) / 5.0, 2.0)) + 0.85 * exp(-pow((lat + 13.0) / 5.5, 2.0));
    color = mix(color, color * vec3(0.68, 0.57, 0.50), belt * 0.62 * smoothstep(-0.05, 0.6, noise(b * vec3(6.0, 16.0, 6.0) + 2.0) + 0.45 * puffs));
    color = mix(color, vec3(0.80, 0.68, 0.52), belt * 0.5 * smoothstep(0.24, 0.75, noise(b * vec3(9.0, 24.0, 9.0) + 11.0) + 0.3 * threads));
    // Blue-grey plumes that hang from the northern belt into the bright middle.
    float teeth = sin(p.x * 2.0 * PI * 12.0 + 2.2 * noise(b * 3.0) + lat * 0.5);
    float plume = smoothstep(0.35, 1.0, teeth + 0.3 * puffs) * exp(-pow((lat - 5.6) / 2.3, 2.0));
    color = mix(color, vec3(0.23, 0.26, 0.33), plume * 0.72);
    // White ovals in a row in the south, dark ones in the north.
    for (int i = 0; i < 7; i++) {
      float k = float(i);
      float r = length(from(at, vec2(20.0 + k * 47.0 + 11.0 * sin(k * 7.3), -33.5 - 1.2 * sin(k * 3.1))) / vec2(2.5, 1.7));
      color = mix(color, vec3(0.90, 0.85, 0.76) * (0.94 + 0.1 * puffs), smoothstep(1.05, 0.62, r) * 0.9);
      color *= 1.0 - 0.34 * exp(-pow((r - 1.18) / 0.17, 2.0));
      r = length(from(at, vec2(41.0 + k * 53.0 + 14.0 * sin(k * 4.7), 15.6 + 1.4 * sin(k * 2.2))) / vec2(3.4, 1.15));
      color = mix(color, vec3(0.24, 0.115, 0.066), smoothstep(1.1, 0.5, r) * 0.72);
    }
    // The spot: brick red, a paler ring, and a hollow in the belt above it.
    vec2 d = from(at, SPOT) / SPOT_SIZE;
    float r = length(d) + 0.05 * noise(here * 16.0) + 0.02 * noise(here * 60.0);
    float a = atan(d.y, d.x);
    float turns = noise(vec3(cos(a - r * 2.6) * 1.1, sin(a - r * 2.6) * 1.1, r * 9.0) + 3.0) * 0.55 + noise(vec3(cos(a - r * 3.4) * 2.6, sin(a - r * 3.4) * 2.6, r * 24.0)) * 0.45;
    vec3 red = mix(vec3(0.56, 0.155, 0.072), vec3(0.72, 0.30, 0.155), smoothstep(0.1, 0.95, r) + 0.45 * turns);
    red *= 1.0 + 0.2 * turns;
    float hollow = smoothstep(1.55, 1.1, r + 0.16 * threads);
    color = mix(color, vec3(0.80, 0.70, 0.56) * (1.0 + 0.2 * threads + 0.24 * turns), hollow * 0.86);
    color *= 1.0 - 0.2 * exp(-pow((r - 1.5) / 0.14, 2.0)) * smoothstep(-0.2, 0.7, d.y);
    color = mix(color, red, smoothstep(1.06, 0.88, r));
    color *= 1.0 - 0.3 * exp(-pow((r - 1.0) / 0.055, 2.0));
    return clamp(color, 0.0, 1.0);
  }
  void main() {
    // Four places for every dot, because the threads are finer than one.
    vec2 dot_ = 0.42 / vec2(2048.0, 1024.0);
    vec3 sum = cloudsAt(at + dot_ * vec2(-1.0, -1.0)) + cloudsAt(at + dot_ * vec2(1.0, -1.0)) + cloudsAt(at + dot_ * vec2(-1.0, 1.0)) + cloudsAt(at + dot_);
    gl_FragColor = vec4(sum * 0.25, 1.0);
  }`;

const BALL_VERTEX = /* glsl */ `
  varying vec2 at;
  varying vec3 up;
  varying vec3 place;
  void main() {
    at = uv;
    up = mat3(modelMatrix) * normal;
    vec4 world = modelMatrix * vec4(position, 1.0);
    place = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const BALL_FRAGMENT = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 sun;
  uniform float power;
  uniform float drift;
  uniform vec4 shadow;
  varying vec2 at;
  varying vec3 up;
  varying vec3 place;
  ${GLOW}
  void main() {
    vec3 n = normalize(up), ray = normalize(place - cameraPosition);
    float facing = clamp(dot(n, -ray), 0.0, 1.0), height = dot(n, sun);
    // The belts pass each other, slowly enough that nothing ever tears.
    float lat = (at.y - 0.5) * 180.0;
    vec2 p = vec2(at.x + drift * sin(lat * 0.205 + 1.35) * exp(-lat * lat / 2200.0), at.y);
    vec3 color = texture2D(map, p).rgb;
    // From near by, the same clouds once more, much smaller.
    float wide = length(fwidth(at)) * 2048.0;
    float near_ = 1.0 - smoothstep(0.5, 1.1, wide);
    if (near_ > 0.0) color *= 1.0 + near_ * 1.1 * (textureLod(map, p * vec2(7.0, 9.0), 0.0).g - textureLod(map, p * vec2(7.0, 9.0), 5.0).g);
    // Deep clouds: dark towards the rim, and a soft warm line where the day ends.
    float lit = max(0.0, height);
    float day = pow(lit, 0.86) * pow(max(facing, 0.03), 0.34);
    vec3 warm = mix(vec3(1.0, 0.56, 0.32), vec3(1.0), smoothstep(0.0, 0.34, lit));
    vec3 light = color * warm * day;
    light += vec3(0.50, 0.55, 0.66) * pow(1.0 - facing, 4.0) * smoothstep(-0.03, 0.45, height) * 0.13;
    if (shadow.w > 0.0) {
      float r = length(n - normalize(shadow.xyz));
      light *= smoothstep(shadow.w * 0.72, shadow.w * 1.2, r) * (1.0 - step(0.0, -dot(n, shadow.xyz))) + step(0.0, -dot(n, shadow.xyz));
    }
    light *= power;
    gl_FragColor = vec4(light, 1.0 - glowOf(light));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export interface Jupiter {
  /** The ball, with its north at +y. Move, turn and scale it as you like. */
  readonly mesh: Mesh<SphereGeometry, ShaderMaterial>;
  /** From where the Sun shines, in the world. Length 1. */
  readonly sun: Vector3;
  /** The shadow of a moon: its way out from the middle, and its size as a share of the radius. 0 is none. */
  readonly shadow: Vector4;
  /** How bright it is. 1.6 by itself, for an exposure of about 0.7. */
  power(strength: number): void;
  /** Lets the belts pass each other. Turns, useful from 0 to 0.02. */
  drift(turns: number): void;
  /** Paints it now. Otherwise that happens when it is drawn for the first time. */
  bake(gl: WebGLRenderer): void;
  dispose(): void;
}

/** The colour of the clouds from the south pole to the north pole. */
function ramp(): DataTexture {
  const count = 512;
  const data = new Uint8Array(count * 4);
  const [a, b] = [new Color(), new Color()];
  for (let i = 0; i < count; i++) {
    const lat = ((i + 0.5) / count) * 180 - 90;
    const next = Math.max(
      1,
      BANDS.findIndex(([one]) => one >= lat),
    );
    const [from, to] = [BANDS[next - 1], BANDS[next]];
    if (!from || !to) continue;
    const t = (lat - from[0]) / (to[0] - from[0]);
    a.setHex(from[1]).lerp(b.setHex(to[1]), t * t * (3 - 2 * t));
    data.set(
      [a.r, a.g, a.b].map((v) => Math.round(Math.sqrt(v) * 255)),
      i * 4,
    );
    data[i * 4 + 3] = 255;
  }
  const made = new DataTexture(data, 1, count);
  made.minFilter = made.magFilter = LinearFilter;
  made.wrapT = ClampToEdgeWrapping;
  made.needsUpdate = true;
  return made;
}

/** `gl` paints the picture. It stays for as long as one ball is left that shows it. */
const shared: { picture: WebGLRenderTarget | null; gl: WebGLRenderer | null; users: number } = {
  picture: null,
  gl: null,
  users: 0,
};

const make = (fragmentShader: string, uniforms = {}) =>
  new ShaderMaterial({
    uniforms,
    vertexShader: PAGE,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
    toneMapped: false,
  });

function paint(gl: WebGLRenderer): Texture {
  if (shared.picture && shared.gl === gl) return shared.picture.texture;
  shared.picture?.dispose();
  const plain = { depthBuffer: false, wrapS: RepeatWrapping, wrapT: ClampToEdgeWrapping } as const;
  const wind = new WebGLRenderTarget(1024, 512, {
    ...plain,
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  });
  const picture = new WebGLRenderTarget(WIDE, HIGH, {
    ...plain,
    colorSpace: SRGBColorSpace,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    anisotropy: 4,
  });
  const bands = ramp();
  const scene = new Scene();
  const flat = new OrthographicCamera();
  const [first, second] = [
    make(WIND),
    make(PAINT, {
      wind: { value: wind.texture },
      bands: { value: bands },
    }),
  ];
  const page = new Mesh(new PlaneGeometry(2, 2), first);
  page.frustumCulled = false;
  scene.add(page);
  const before = gl.getRenderTarget();
  const { autoClear } = gl;
  const shadows = gl.shadowMap.needsUpdate;
  gl.autoClear = false;
  gl.shadowMap.needsUpdate = false;
  gl.setRenderTarget(wind);
  gl.render(scene, flat);
  page.material = second;
  gl.setRenderTarget(picture);
  gl.render(scene, flat);
  gl.setRenderTarget(before);
  gl.autoClear = autoClear;
  gl.shadowMap.needsUpdate = shadows;
  page.geometry.dispose();
  first.dispose();
  second.dispose();
  bands.dispose();
  wind.dispose();
  Object.assign(shared, { picture, gl });
  return picture.texture;
}

/** Stands in until the real one is painted. */
function blank(): DataTexture {
  const one = new DataTexture(new Uint8Array([150, 120, 95, 255]), 1, 1);
  one.minFilter = one.magFilter = NearestFilter;
  one.needsUpdate = true;
  return one;
}

/** `radius` in whatever the scene counts. 1 is 71492 km. */
export function buildJupiter(radius: number): Jupiter {
  const sun = new Vector3(1, 0, 0);
  const shadow = new Vector4(0, 0, 1, 0);
  const empty = blank();
  const uniforms = {
    map: { value: empty as Texture },
    sun: { value: sun },
    power: { value: 1.6 },
    drift: { value: 0 },
    shadow: { value: shadow },
  };
  // A little flat, because it spins around once in ten hours.
  const shape = new SphereGeometry(radius, 224, 144).scale(1, 0.935, 1);
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({ uniforms, vertexShader: BALL_VERTEX, fragmentShader: BALL_FRAGMENT }),
  );
  shared.users++;
  const bake = (gl: WebGLRenderer) => {
    uniforms.map.value = paint(gl);
  };
  mesh.onBeforeRender = (gl) => {
    if (uniforms.map.value === empty || shared.gl !== gl) bake(gl as WebGLRenderer);
  };
  let gone = false;
  return {
    mesh,
    sun,
    shadow,
    power: (strength) => (uniforms.power.value = strength),
    drift: (turns) => (uniforms.drift.value = turns),
    bake,
    dispose: () => {
      if (gone) return;
      gone = true;
      shape.dispose();
      mesh.material.dispose();
      empty.dispose();
      if (--shared.users > 0) return;
      shared.picture?.dispose();
      shared.picture = shared.gl = null;
    },
  };
}
