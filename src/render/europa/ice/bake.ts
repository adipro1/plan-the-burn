import {
  type BufferGeometry,
  CustomBlending,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SrcAlphaFactor,
  type Texture,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
  ZeroFactor,
} from 'three';
import { LAKE_GLSL, type Terrain, cratersOf, linesOf, platesOf, sizeOf } from './terrain.ts';

/** Noise that meets itself at the edges of the piece. */
const NOISE = /* glsl */ `
  uniform vec2 size;
  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 x, vec2 round_) {
    vec2 i = floor(x), f = fract(x);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    vec2 a = mod(i, round_), b = mod(i + 1.0, round_);
    return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
  }
  /** -1 to 1. \`cell\` in km. */
  float hills(vec2 p, float cell, int count) {
    vec2 many = max(vec2(1.0), floor(size / cell + 0.5));
    float sum = 0.0, all = 0.0, strong = 1.0;
    for (int i = 0; i < count; i++) {
      sum += strong * (noise(p / size * many + float(i) * 17.0, many) * 2.0 - 1.0);
      all += strong;
      strong *= 0.52;
      many *= 2.0;
    }
    return sum / all * 1.6;
  }`;

const FLAT = /* glsl */ `
  uniform vec2 size;
  in vec2 at;
  in vec4 line;
  in vec4 look;
  out vec2 p;
  out vec4 l;
  out vec4 k;
  void main() {
    p = at;
    l = line;
    k = look;
    gl_Position = vec4(at / size * 2.0 - 1.0, 0.0, 1.0);
  }`;
const PAGE = /* glsl */ `
  uniform vec2 size;
  out vec2 p;
  void main() {
    p = (position.xy * 0.5 + 0.5) * size;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;
/** Two pictures at once: height in m, and how brown and bright. Each has its own cover. */
const OUT = /* glsl */ `
  layout(location = 0) out vec4 high;
  layout(location = 1) out vec4 tint;`;

const GROUND = /* glsl */ `
  uniform int kind;
  in vec2 p;
  ${OUT}
  ${NOISE}
  void main() {
    float h = 0.0, dirt = 0.0, bright = 0.0;
    if (kind == 3) {
      h = hills(p, 2.4, 6) * 26.0 + abs(hills(p + 5.0, 0.9, 4)) * 10.0;
      bright = hills(p, 1.7, 5) * 0.34;
      dirt = smoothstep(0.25, 0.8, hills(p + 3.0, 3.0, 5)) * 0.3;
    } else if (kind == 4) {
      float rough = hills(p, 2.2, 6);
      h = hills(p, 18.0, 6) * 120.0 + rough * 50.0;
      dirt = 0.95 + 0.25 * hills(p + 9.0, 14.0, 5);
      bright = -0.55 + 0.2 * rough;
    } else if (kind == 2) {
      // Smooth ice: long soft swells, and hollows where it has sunk.
      float domes = smoothstep(0.42, 0.75, hills(p + 60.0, 7.0, 2));
      h = 75.0 * domes + hills(p, 21.0, 3) * 46.0 + hills(p + 9.0, 5.0, 4) * 9.0 - 34.0 * smoothstep(0.34, 0.62, hills(p + 4.0, 11.0, 3));
      bright = 0.2 + hills(p, 26.0, 5) * 0.2;
      dirt = 0.16 * smoothstep(0.1, 0.9, hills(p + 31.0, 18.0, 6));
    } else {
      h = hills(p, 15.0, 6) * 55.0 + hills(p + 3.0, 1.9, 5) * 17.0;
      bright = hills(p, 12.0, 6) * 0.22;
      dirt = 0.12 + 0.3 * smoothstep(-0.2, 0.9, hills(p + 51.0, 34.0, 7));
    }
    high = vec4(h, 0.0, 0.0, 1.0);
    tint = vec4(dirt, bright, 0.0, 1.0);
  }`;

const LINES = /* glsl */ `
  in vec2 p;
  in vec4 l;
  in vec4 k;
  ${OUT}
  ${NOISE}
  float n(float u) { return noise(vec2(u, l.w * 7.3), vec2(1e5)) * 2.0 - 1.0; }
  void main() {
    float u = l.y, wide = l.z, style = k.x;
    // Nothing on ice is straight for long: its edges slump and its crest goes up and down.
    float fray = (n(u / wide * 1.1) * 0.5 + n(u / wide * 3.7) * 0.3 + n(u / wide * 9.0) * 0.2);
    float side = sign(l.x);
    float v = l.x + 0.1 * fray;
    float c = abs(v);
    c += 0.07 * (noise(vec2(u / wide * 5.0, side * 3.0 + l.w), vec2(1e5)) - 0.5);
    float crest = 0.78 + 0.45 * n(u / wide * 0.6 + 40.0) + 0.14 * n(u / wide * 6.0);
    float h = 0.0, a = 0.0, d = k.z, b = k.w, da = 0.0;
    if (style < 0.5) {
      h = k.y * crest * exp(-c * c * 9.0);
      a = 1.0 - smoothstep(0.35, 0.95, c);
      da = a * 0.5;
    } else if (style < 1.5) {
      float top = exp(-pow((c - 0.24) / 0.1, 2.0)), foot = exp(-pow(c / 0.44, 2.0) * 1.6);
      h = k.y * (crest * (0.72 * top + 0.42 * foot) - 0.34 * exp(-pow(c / 0.1, 2.0)));
      a = 1.0 - smoothstep(0.42, 0.66, c);
      // The brown lies at its feet and in its middle, and its tops are clean.
      float spots = 0.72 + 0.5 * n(u / wide * 1.3 + 9.0) + 0.3 * (noise(p * 1.7, vec2(1e5)) - 0.5);
      da = clamp((1.0 - smoothstep(0.35, 1.0, c)) * spots * 1.25, 0.0, 1.0) * clamp(k.z * 2.2, 0.0, 1.0);
      d *= 1.0 - 0.6 * top;
      b += 0.34 * top - 0.1 * (1.0 - top);
    } else if (style < 2.5) {
      // New ice came up in the middle, so both halves have the same stripes.
      float s = c * wide * 0.5;
      float stripes = noise(vec2(s * 2.1, l.w), vec2(1e5)) + 0.6 * noise(vec2(s * 5.2, l.w + 9.0), vec2(1e5)) - 0.8;
      float rim = exp(-pow((c - 0.9) / 0.045, 2.0));
      h = k.y * (stripes * 0.9 + 0.5 * rim) + 7.0 * n(u * 0.7);
      a = 1.0 - smoothstep(0.93, 0.98, c);
      da = a * 0.85;
      b += stripes * 0.42 + 0.2 * rim;
      d += stripes * 0.3;
    } else if (style < 3.5) {
      a = (1.0 - smoothstep(0.3, 0.9, c)) * 0.9;
      h = -k.y * (0.7 + 0.3 * crest);
      da = a * 0.7;
      b -= 0.3;
    } else {
      float s = (v * 0.5 + 0.5) * wide;
      float sway = s + 0.5 * n(u / 11.0);
      float rows = abs(fract(sway / 1.7 + 0.15 * n(floor(sway / 1.7) + 3.0)) * 2.0 - 1.0);
      float fine = abs(fract(sway / 0.62) * 2.0 - 1.0);
      rows *= 0.55 + 0.6 * noise(vec2(u / 5.0, floor(sway / 1.7)), vec2(1e5));
      h = k.y * (rows * 0.75 + 0.25 * fine + 0.3 * crest) - 60.0;
      // No border is straight: the old ground reaches into the lanes, and their ends run out.
      vec2 rim = vec2(u, side * 9.0 + l.w * 7.3);
      float ragged = 0.3 * noise(rim * vec2(0.13, 1.0), vec2(1e5)) + 0.13 * noise(rim * vec2(0.6, 1.0) + 31.0, vec2(1e5)) + 0.07 * noise(p * 2.3, vec2(1e5));
      a = (1.0 - smoothstep(0.8, 0.96, c + ragged * 0.75)) * smoothstep(4.0, 34.0, k.y + 16.0 * n(p.x * 0.7 + p.y));
      da = a;
      b += 0.3 * rows - 0.2;
      d += 0.35 * (1.0 - rows);
    }
    high = vec4(h, 0.0, 0.0, clamp(a, 0.0, 1.0));
    tint = vec4(d, b, 0.0, clamp(da, 0.0, 1.0));
  }`;

/** What is left where the ice has broken: low, lumpy and brown. */
const MATRIX = /* glsl */ `
  in vec2 p;
  ${OUT}
  ${NOISE}
  void main() {
    float edge = ${LAKE_GLSL};
    float a = 1.0 - smoothstep(0.96, 1.0, edge + 0.3 * hills(p, 13.0, 5));
    float lumps = hills(p, 1.9, 6), large = hills(p + 7.0, 6.0, 4);
    float tops = pow(abs(hills(p + 21.0, 1.3, 4)), 0.8);
    high = vec4(-135.0 + 62.0 * lumps + 30.0 * large + 62.0 * tops, 0.0, 0.0, a);
    tint = vec4(0.78 + 0.28 * large - 0.35 * tops, -0.16 + 0.3 * lumps + 0.25 * tops, 0.0, a);
  }`;

const PLATES = /* glsl */ `
  uniform sampler2D oldHigh;
  uniform sampler2D oldTint;
  in vec2 p;
  in vec4 l;
  in vec4 k;
  ${OUT}
  ${NOISE}
  void main() {
    float bite = 0.35 + 0.34 * hills(p + l.y * 3.0, 1.6, 4);
    if (l.x < bite * 0.8) discard;
    vec2 from = l.zw / size;
    float h = texture(oldHigh, from).r;
    vec2 t = texture(oldTint, from).rg;
    // A wall all around, with what fell from it at its foot.
    float wall = smoothstep(bite * 0.8, bite * 0.8 + 0.16, l.x);
    high = vec4(mix(-95.0, h * 0.85 + k.x, wall), 0.0, 0.0, 1.0);
    tint = vec4(mix(0.5, t.x * 0.75, wall), t.y + 0.12, 0.0, 1.0);
  }`;

const CRATERS = /* glsl */ `
  uniform float fresh;
  in vec2 p;
  in vec4 l;
  in vec4 k;
  ${OUT}
  ${NOISE}
  void main() {
    float turn = atan(l.y, l.x);
    float r = length(l.xy) * (1.0 + 0.022 * sin(turn * 3.0 + l.w) + 0.008 * sin(turn * 7.0 + l.w * 2.0));
    float bowl = k.x * (r < 1.0 ? -1.0 + 1.55 * pow(r, 3.2) : 0.55 * exp(-(r - 1.0) * 3.4));
    float peak = l.z > 1.6 ? k.x * 0.45 * exp(-r * r * 26.0) : 0.0;
    float a = 1.0 - smoothstep(1.0, 2.6, r);
    float rays = pow(0.5 + 0.5 * noise(vec2(turn * 5.0 + 20.0, l.w), vec2(1e5)), 2.0);
    high = vec4(bowl + peak, 0.0, 0.0, a * (r < 1.1 ? 0.95 : 0.6));
    tint = vec4(0.05, fresh * (0.5 - 0.2 * step(r, 0.9)), 0.0, clamp((1.0 - smoothstep(0.9, 3.8, r * (1.3 - 0.6 * rays))) * 0.85, 0.0, 1.0));
  }`;

/** From heights to slopes, to how high the ice stands between a place and the Sun, and to colour. */
const FINISH = /* glsl */ `
  uniform sampler2D oldHigh;
  uniform sampler2D oldTint;
  uniform vec2 sun;
  uniform vec2 dots;
  uniform int kind;
  in vec2 p;
  layout(location = 0) out vec4 lean;
  layout(location = 1) out vec4 color;
  ${NOISE}
  float at(vec2 q) { return texture(oldHigh, q / size).r; }
  void main() {
    vec2 one = size / dots;
    float here = at(p);
    vec2 slope = vec2(at(p + vec2(one.x, 0.0)) - at(p - vec2(one.x, 0.0)), at(p + vec2(0.0, one.y)) - at(p - vec2(0.0, one.y))) / (2000.0 * one);
    float horizon = -0.2;
    float far = one.x * 1.2;
    for (int i = 0; i < 46; i++) {
      horizon = max(horizon, (at(p + sun * far) - here) / (far * 1000.0));
      far = far * 1.085 + one.x * 0.25;
    }
    float around = 0.0;
    for (int i = 0; i < 10; i++) {
      float turn = float(i) * 0.6283;
      vec2 way = vec2(cos(turn), sin(turn));
      around += at(p + way * one.x * 5.0) + at(p + way * one.x * 14.0);
    }
    float open = clamp(1.0 - (around / 20.0 - here) / (one.x * 2600.0), 0.35, 1.12);
    float grain = hash(p * 913.7) - 0.5;
    lean = vec4(0.5 + slope / 1.6 + grain / 255.0, (horizon + 0.2) / 1.0 + grain / 255.0, 0.0);
    vec2 t = texture(oldTint, p / size).rg;
    float dirt = clamp(t.x + 0.12 * hills(p, 0.7, 3) * t.x, 0.0, 1.0), bright = t.y;
    vec3 ice = vec3(0.80, 0.815, 0.835) + bright * vec3(0.24, 0.23, 0.21);
    vec3 brown = mix(vec3(0.50, 0.30, 0.185), vec3(0.31, 0.16, 0.09), smoothstep(0.4, 1.0, dirt)) + bright * 0.1;
    if (kind == 4) {
      ice = vec3(0.60, 0.585, 0.56) + bright * 0.25;
      brown = vec3(0.30, 0.265, 0.235) + bright * 0.15;
    }
    vec3 c = mix(ice, brown, pow(dirt, 0.85) * 0.94);
    lean.a = clamp(0.5 + 0.5 * bright, 0.0, 1.0);
    color = vec4(sqrt(clamp(c, 0.0, 1.0)), clamp(open * 0.85, 0.0, 1.0));
  }`;

const KINDS: Readonly<Record<Terrain, number>> = {
  crack: 0,
  broken: 1,
  plain: 2,
  detail: 3,
  grooves: 4,
};

/** One piece of ice as two pictures: slopes with the height towards the Sun, and colours. */
export interface Ground {
  readonly lean: Texture;
  readonly color: Texture;
  dispose(): void;
}

const wraps = {
  wrapS: RepeatWrapping,
  wrapT: RepeatWrapping,
  depthBuffer: false,
  count: 2,
} as const;

/**
 * Draws a piece of ice once. `sun` is the way to the Sun over the ground, of length 1. Takes some
 * milliseconds of the graphics chip, behind the dark.
 */
export function bakeGround(gl: WebGLRenderer, kind: Terrain, sun: Vector2, wide: number): Ground {
  const size = sizeOf(kind);
  const high = Math.round((wide * size.y) / size.x);
  const space = { value: new Vector2(size.x, size.y) };
  const rough = () =>
    new WebGLRenderTarget(wide, high, {
      ...wraps,
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
    });
  const flat = new OrthographicCamera();
  const scene = new Scene();
  const gone: { dispose(): void }[] = [];
  const paint = (
    to: WebGLRenderTarget,
    shape: BufferGeometry | null,
    fragmentShader: string,
    more: Record<string, { value: unknown }> = {},
  ) => {
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      uniforms: { size: space, kind: { value: KINDS[kind] }, ...more },
      vertexShader: shape ? FLAT : PAGE,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      side: 2,
      transparent: shape !== null || fragmentShader === MATRIX,
      toneMapped: false,
      blending: CustomBlending,
      blendSrc: fragmentShader === FINISH ? OneFactor : SrcAlphaFactor,
      blendDst: fragmentShader === FINISH ? ZeroFactor : OneMinusSrcAlphaFactor,
    });
    const mesh = new Mesh(shape ?? new PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    gl.setRenderTarget(to);
    gl.render(scene, flat);
    scene.remove(mesh);
    gone.push(mesh.geometry, material);
  };
  const before = { target: gl.getRenderTarget(), clears: gl.autoClear };
  gl.autoClear = false;
  const old = rough();
  paint(old, null, GROUND);
  paint(old, linesOf(kind), LINES);
  let last = old;
  if (kind === 'broken') {
    const broken = rough();
    const from = { oldHigh: { value: old.textures[0] }, oldTint: { value: old.textures[1] } };
    paint(broken, null, COPY, from);
    paint(broken, null, MATRIX);
    paint(broken, platesOf(), PLATES, from);
    gone.push(broken);
    last = broken;
  }
  paint(last, cratersOf(kind), CRATERS, { fresh: { value: kind === 'grooves' ? 1 : 0.5 } });
  const done = new WebGLRenderTarget(wide, high, {
    ...wraps,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    anisotropy: 8,
  });
  paint(done, null, FINISH, {
    oldHigh: { value: last.textures[0] },
    oldTint: { value: last.textures[1] },
    sun: { value: sun },
    dots: { value: new Vector2(wide, high) },
  });
  gl.setRenderTarget(before.target);
  gl.autoClear = before.clears;
  old.dispose();
  for (const one of gone) one.dispose();
  const [lean, color] = done.textures;
  if (!lean || !color) throw new Error('Two pictures were asked for.');
  return { lean, color, dispose: () => done.dispose() };
}

const COPY = /* glsl */ `
  uniform sampler2D oldHigh;
  uniform sampler2D oldTint;
  uniform vec2 size;
  in vec2 p;
  ${OUT}
  void main() {
    high = vec4(texture(oldHigh, p / size).rgb, 1.0);
    tint = vec4(texture(oldTint, p / size).rgb, 1.0);
  }`;
