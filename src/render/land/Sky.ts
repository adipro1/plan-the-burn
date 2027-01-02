import {
  BackSide,
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PMREMGenerator,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { SUNLIGHT } from '../sunlight.ts';
import { GLOW, SKY_LOOKUP, outdoor } from './outdoor.ts';

const FILL_VERTEX = /* glsl */ `
  varying vec2 at;
  void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Works out the light of the air for every direction once, into a small picture. */
const FILL_FRAGMENT = /* glsl */ `
  #define STEPS 20
  uniform vec3 sun;
  uniform float eyeHeight;
  varying vec2 at;
  ${SUNLIGHT}
  void main() {
    float turn = at.x * 3.14159265;
    float v = at.y * 2.0 - 1.0;
    float up = sign(v) * v * v * 1.5707963;
    vec3 ray = vec3(cos(turn) * cos(up), sin(up), sin(turn) * cos(up));
    float level = sqrt(max(1.0 - sun.y * sun.y, 0.0));
    vec3 toSun = vec3(level, sun.y, 0.0);
    vec3 eye = vec3(0.0, SURFACE + max(eyeHeight, 0.00002), 0.0);
    float middle = -eye.y * ray.y;
    float shell = SURFACE + 0.11;
    float far = middle + sqrt(max(shell * shell - eye.y * eye.y + middle * middle, 0.0));
    float ground = SURFACE * SURFACE - eye.y * eye.y + middle * middle;
    // From high up the horizon lies below level, so not every line that goes down meets the sea.
    bool meets = ground > 0.0 && ray.y < 0.0;
    if (meets) far = middle - sqrt(ground);
    vec3 added, left;
    // Most of the air is near the eye, so the way is cut into a short and a long piece.
    float near = min(far, 0.03);
    vec3 more, rest;
    addAir(eye, ray, 0.0, near, toSun, added, left);
    if (far > near) {
      addAir(eye, ray, near, far, toSun, more, rest);
      added += more * left;
    }
    // The sea below the horizon is dark blue behind the haze.
    if (meets) added += left * vec3(0.010, 0.026, 0.045) * SUN_POWER * max(sun.y, 0.0);
    // After sunset the high air still glows, and the night is never quite black.
    float dusk = smoothstep(-0.32, 0.02, sun.y) * (1.0 - smoothstep(0.0, 0.25, sun.y));
    float height = max(ray.y, 0.0);
    // Where the Sun is, the low sky burns. On the other side the blue shadow of the Earth rises.
    float side = 0.5 + 0.5 * cos(turn);
    vec3 glow = vec3(0.028, 0.052, 0.118) + vec3(0.020, 0.024, 0.030) * exp(-height * 3.0);
    glow += vec3(0.62, 0.20, 0.050) * pow(side, 2.6) * exp(-height * 9.0);
    glow += vec3(0.20, 0.085, 0.085) * pow(side, 1.4) * exp(-height * 4.0);
    glow += vec3(0.065, 0.030, 0.050) * (1.0 - side) * exp(-pow((height - 0.17) / 0.10, 2.0));
    added += dusk * glow;
    float dark = 1.0 - smoothstep(-0.1, 0.1, sun.y);
    added += dark * mix(vec3(0.0050, 0.0095, 0.0215), vec3(0.0135, 0.0225, 0.0420), exp(-height * 4.5));
    // Light that has bounced more than once makes a real sky brighter and bluer.
    gl_FragColor = vec4(added * vec3(1.12, 1.24, 1.42), 1.0);
  }`;

const DOME_FRAGMENT = /* glsl */ `
  ${SKY_LOOKUP}
  ${GLOW}
  uniform sampler2D detailMap;
  uniform float windTime;
  uniform float veil;
  uniform vec3 sunColor;
  uniform float night;
  uniform float starlight;
  uniform float clear_;
  varying vec3 direction;
  void main() {
    vec3 ray = normalize(direction);
    vec3 color = skyIn(ray);
    float near = max(dot(ray, sunDirection), 0.0);
    if (veil > 0.0 && ray.y > 0.015) {
      // Thin ice clouds, very high and pulled out by the wind.
      vec2 p = ray.xz / (ray.y + 0.12);
      vec2 drift = vec2(windTime * 0.00025, 0.0);
      float bend = texture2D(detailMap, p * 0.05 + drift).r - 0.5;
      float a = texture2D(detailMap, vec2(p.x * 0.10 + p.y * 0.05, p.y * 0.42 - p.x * 0.12) + bend * 0.02 + drift).r;
      float b = texture2D(detailMap, vec2(p.x * 0.31 + p.y * 0.1, p.y * 1.25 - p.x * 0.3) + bend * 0.02 + drift * 2.0).g;
      float where_ = smoothstep(0.42, 0.68, texture2D(detailMap, p * 0.035 + 0.3).r);
      float thin = smoothstep(0.36, 0.92, a * 0.86 + b * 0.14) * where_ * smoothstep(0.015, 0.16, ray.y) * veil * (1.0 - clear_);
      color += (sunColor * (0.018 + 0.10 * pow(near, 8.0)) + color * 0.22) * thin;
    }
    if (night > 0.0 && ray.y > -0.01) {
      // Stars: one in most cells of a grid around the sky, some bright and most faint.
      vec3 a = abs(ray);
      vec2 flat_ = a.y > a.x && a.y > a.z ? ray.xz / a.y : a.x > a.z ? ray.yz / a.x + 7.0 : ray.xy / a.z + 13.0;
      vec2 grid = flat_ * 62.0, cell = floor(grid);
      vec3 dice = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
      float size = max(length(fwidth(ray)) * 56.0, 0.03);
      float star = smoothstep(size, 0.0, length(fract(grid) - 0.25 - 0.5 * dice.xy));
      float bright = pow(dice.z, 9.0) * 1.1 + 0.09 * step(0.45, dice.z);
      color += mix(vec3(1.0, 0.86, 0.72), vec3(0.75, 0.86, 1.0), dice.x) * star * bright * (1.0 + 0.7 * clear_) * night * smoothstep(0.0, 0.22, ray.y) * starlight;
      // The Moon, with its dark seas and a soft ring of light.
      float m = acos(clamp(dot(ray, sunDirection), -1.0, 1.0));
      vec3 off = ray - sunDirection;
      float seas = texture2D(detailMap, off.xy * 14.0 + 0.2).r;
      color += (1.0 - clear_) * night * vec3(0.92, 0.95, 1.0) * (smoothstep(0.0135, 0.0125, m) * (1.15 + 0.9 * smoothstep(0.35, 0.65, seas)) + 0.028 / (1.0 + m * m * 900.0) + 0.012 * exp(-m * 5.0));
    }
    // The Sun and the glare around it.
    float r = night > 0.5 ? 3.0 : acos(min(near, 1.0));
    color += night > 0.5 ? vec3(0.0) : sunColor * (smoothstep(0.0062, 0.0046, r) * 14.0 + 0.0011 / (r * r + 0.0011) * 0.10);
    gl_FragColor = vec4(color, 1.0 - glowOf(color));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** The sky over the land: its picture, the dome that shows it, and what shiny things mirror. */
export class Sky {
  readonly dome: Mesh<SphereGeometry, ShaderMaterial>;
  readonly #target = new WebGLRenderTarget(192, 192, {
    type: HalfFloatType,
    format: RGBAFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    wrapS: ClampToEdgeWrapping,
    wrapT: ClampToEdgeWrapping,
    depthBuffer: false,
  });
  readonly #fill = new ShaderMaterial({
    uniforms: { sun: { value: new Vector3() }, eyeHeight: { value: 0 } },
    vertexShader: FILL_VERTEX,
    fragmentShader: FILL_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  readonly #page = new Scene();
  readonly #flat = new OrthographicCamera();
  readonly #mirrored = new Scene();
  #mirror: WebGLRenderTarget | null = null;
  /** Kept, because making its shaders anew stops the picture for a moment. */
  #maker: PMREMGenerator | null = null;
  readonly #doneSun = new Vector3();
  #doneHeight = Number.NaN;
  readonly sunColor = new Color();

  constructor() {
    outdoor.sky.value = this.#target.texture;
    const page = new Mesh(new PlaneGeometry(2, 2), this.#fill);
    page.frustumCulled = false;
    this.#page.add(page);
    this.dome = new Mesh(
      new SphereGeometry(1, 48, 32),
      new ShaderMaterial({
        uniforms: {
          skyMap: outdoor.sky,
          detailMap: outdoor.detail,
          sunDirection: outdoor.sun,
          trueSun: outdoor.trueSun,
          windTime: outdoor.time,
          veil: { value: 1 },
          night: outdoor.night,
          starlight: { value: 1 },
          clear_: outdoor.clear,
          sunColor: { value: this.sunColor },
        },
        vertexShader: /* glsl */ `
          varying vec3 direction;
          void main() {
            direction = position;
            vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
            gl_Position = p.xyww;
          }`,
        fragmentShader: DOME_FRAGMENT,
        side: BackSide,
        depthWrite: false,
      }),
    );
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    const copy = new Mesh(this.dome.geometry, this.dome.material);
    copy.frustumCulled = false;
    this.#mirrored.add(copy);
  }

  /** `height` of the eye in metres. Works only when the Sun or the eye has moved enough to see it. */
  update(gl: WebGLRenderer, height: number): void {
    const moved = Math.abs(height - this.#doneHeight);
    if (moved < 4 + height * 0.01 && this.#doneSun.equals(outdoor.trueSun.value)) return;
    this.#doneSun.copy(outdoor.trueSun.value);
    this.#doneHeight = height;
    const { sun, eyeHeight } = this.#fill.uniforms;
    if (sun) (sun.value as Vector3).copy(outdoor.trueSun.value);
    if (eyeHeight) eyeHeight.value = height / 1e6;
    const before = gl.getRenderTarget();
    gl.setRenderTarget(this.#target);
    gl.render(this.#page, this.#flat);
    gl.setRenderTarget(before);
  }

  /** What shiny surfaces mirror. Only needed when the light has changed. */
  mirror(gl: WebGLRenderer): Texture {
    this.#maker ??= new PMREMGenerator(gl);
    const made = this.#maker.fromScene(this.#mirrored, 0, 0.1, 100, { size: 128 });
    this.#mirror?.dispose();
    this.#mirror = made;
    return made.texture;
  }
}

/** A single grey pixel, for places where a picture has not arrived yet. */
export function blank(): DataTexture {
  const texture = new DataTexture(new Uint8Array([128, 128, 128, 128]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}
