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
    float low = exp(-max(ray.y, 0.0) * 3.0);
    added += dusk * mix(vec3(0.045, 0.082, 0.185), vec3(0.165, 0.135, 0.170), low);
    added += vec3(0.020, 0.030, 0.056) * (1.0 - smoothstep(-0.1, 0.1, sun.y));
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
      float a = texture2D(detailMap, vec2(p.x * 0.10 + p.y * 0.05, p.y * 0.42 - p.x * 0.12) + bend * 0.05 + drift).r;
      float b = texture2D(detailMap, vec2(p.x * 0.31 + p.y * 0.1, p.y * 1.25 - p.x * 0.3) + bend * 0.09 + drift * 2.0).g;
      float where_ = smoothstep(0.42, 0.68, texture2D(detailMap, p * 0.035 + 0.3).r);
      float thin = smoothstep(0.40, 0.85, a * 0.72 + b * 0.28) * where_ * smoothstep(0.015, 0.16, ray.y) * veil;
      color += (sunColor * (0.018 + 0.10 * pow(near, 8.0)) + color * 0.22) * thin;
    }
    // The Sun and the glare around it.
    float r = acos(min(near, 1.0));
    color += sunColor * (smoothstep(0.0062, 0.0046, r) * 14.0 + 0.0011 / (r * r + 0.0011) * 0.10);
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
          windTime: outdoor.time,
          veil: { value: 1 },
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
    if (moved < 4 + height * 0.01 && this.#doneSun.equals(outdoor.sun.value)) return;
    this.#doneSun.copy(outdoor.sun.value);
    this.#doneHeight = height;
    const { sun, eyeHeight } = this.#fill.uniforms;
    if (sun) (sun.value as Vector3).copy(outdoor.sun.value);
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
