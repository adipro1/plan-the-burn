import {
  CustomBlending,
  CylinderGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  ZeroFactor,
} from 'three';
import { GLOW } from '../../outdoor.ts';

/** Adds light to the picture. The last value only says how much it shines into its surroundings. */
const ADDED = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneMinusSrcAlphaFactor,
} as const;

/** The colour of hot air: dark red when it begins, then orange, and nearly white at its hottest. */
const HOT = /* glsl */ `
  vec3 hot(float h) {
    return vec3(1.0, 0.16 + 0.62 * h * h, 0.09 + 0.1 * h + 0.42 * pow(h, 4.0)) * h;
  }`;

const VERTEX = /* glsl */ `
  uniform float size;
  varying vec3 place;
  varying vec3 eye;
  void main() {
    place = position * size;
    eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

/**
 * The air in front of a falling capsule, added up along the line of sight in units of its half
 * width. It is squeezed into a glowing bowl below the shield, runs up along the walls and closes
 * behind the lid to a long tail.
 */
const FRAGMENT = /* glsl */ `
  #define STEPS 30
  uniform float power;
  uniform float time;
  uniform float torn;
  uniform float whole;
  uniform sampler2D noiseMap;
  varying vec3 place;
  varying vec3 eye;
  ${GLOW}
  ${HOT}
  float bodyAt(float y) {
    if (y < -0.26 || y > 1.72) return 0.0;
    if (y < 0.0) return sqrt(max(0.0, (y + 0.26) / 0.26)) * 0.98;
    return mix(1.0, 0.4, clamp(y / 1.38, 0.0, 1.0));
  }
  void main() {
    vec3 ray = normalize(place - eye);
    float a = max(dot(ray.xz, ray.xz), 1e-5);
    float b = dot(eye.xz, ray.xz);
    float c = dot(eye.xz, eye.xz) - 2.0 * 2.0;
    float root = sqrt(max(b * b - a * c, 0.0));
    float near = max((-b - root) / a, 0.0), far = (-b + root) / a;
    float up = 1.0 / (abs(ray.y) < 1e-4 ? 1e-4 : ray.y);
    float t1 = (-0.8 - eye.y) * up, t2 = (11.0 - eye.y) * up;
    near = max(near, min(t1, t2));
    far = min(far, max(t1, t2));
    if (far <= near) discard;
    float shift = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float stride = (far - near) / float(STEPS);
    vec3 light = vec3(0.0), here = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      vec3 p = eye + ray * (near + stride * (float(i) + shift));
      float r = length(p.xz);
      // What is behind the capsule cannot be seen.
      if (r < bodyAt(p.y)) {
        // The last step ends exactly at its wall, or the grain of the steps shows on it.
        float in0 = near + stride * (float(i) + shift), out0 = max(near, in0 - stride);
        for (int k = 0; k < 5; k++) {
          float half0 = 0.5 * (in0 + out0);
          vec3 q = eye + ray * half0;
          if (length(q.xz) < bodyAt(q.y)) in0 = half0; else out0 = half0;
        }
        light += here * (in0 - near - stride * float(i));
        break;
      }
      float turn = atan(p.x, p.z) * 0.318;
      float big = texture2D(noiseMap, vec2(turn, p.y * 0.07 - time * 1.1)).r - 0.5;
      float small = texture2D(noiseMap, vec2(turn * 2.0 + 0.3, p.y * 0.19 - time * 2.7)).g - 0.5;
      // The thin bright layer right in front of the shield.
      float shock = -0.42 + r * r * 0.36;
      float depth = p.y - shock;
      float bowl = exp(-pow(max(r - 0.82, 0.0) / 0.34, 2.0)) * smoothstep(-0.16, 0.2, depth) * exp(-max(depth, 0.0) * 3.6) * exp(-max(p.y + 0.15, 0.0) * 1.7);
      // It streams up around the wall and gets ragged there.
      float skin = r - bodyAt(p.y);
      float wraps = smoothstep(-0.2, 0.1, p.y) * exp(-pow(max(skin, 0.0) / (0.26 + 0.16 * p.y), 2.0)) * exp(-max(p.y, 0.0) * 0.62) * (0.72 + 2.2 * big + 1.4 * small);
      // The tail. Its rags lie across the picture, because around the middle they would meet in a line.
      vec2 flat0 = vec2(p.x * 0.21 + p.z * 0.17, p.y * 0.085);
      big = texture2D(noiseMap, flat0 - vec2(0.0, time * 0.9)).r - 0.5;
      small = texture2D(noiseMap, flat0 * vec2(2.3, 1.7) + vec2(0.4, -time * 2.1)).g - 0.5;
      float wide = 0.52 + 0.1 * p.y;
      float tail = smoothstep(0.7, 1.9, p.y) * exp(-pow(r / wide * (1.0 + big * 0.9), 2.0)) * exp(-max(p.y - 1.4, 0.0) * 0.3) * (0.55 + 1.9 * big + 1.5 * small);
      float rags = torn * smoothstep(0.9, 1.4, p.y) * exp(-pow(r / (0.8 + 0.2 * p.y), 2.0)) * smoothstep(0.05, 0.3, small + big * 0.6) * exp(-p.y * 0.16);
      here = (hot(power) * 3.4 * bowl + hot(power * 0.82) * 1.05 * max(wraps, 0.0)) * whole
        + mix(vec3(1.0, 0.24, 0.16), vec3(1.0, 0.5, 0.26), power) * power * 0.55 * max(tail, 0.0)
        + vec3(1.0, 0.55, 0.2) * rags * 2.6;
      light += here * stride;
    }
    // It ends softly at the ends of the space that is worked out.
    vec3 fire = max(light, 0.0) * (0.35 + 1.25 * power);
    gl_FragColor = vec4(fire, glowOf(fire));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** The fire around the capsule, in the directions of the capsule: its shield looks down. */
export class Plasma {
  readonly mesh: Mesh<CylinderGeometry, ShaderMaterial>;

  /** `wide` is half the width of the capsule, m. */
  constructor(noise: Texture, wide: number) {
    const geometry = new CylinderGeometry(2, 2, 11.8, 24, 1).translate(0, 5.1, 0);
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: {
          size: { value: 1 },
          power: { value: 0 },
          torn: { value: 0 },
          whole: { value: 1 },
          time: { value: 0 },
          noiseMap: { value: noise },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        ...ADDED,
      }),
    );
    this.mesh.scale.setScalar(wide);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
  }

  /**
   * How hot it is, 0 to 1, how much of the capsule itself flies along in burning pieces, and how
   * much of its shape is left.
   */
  set(power: number, time: number, torn: number, whole: number): void {
    this.mesh.visible = power > 0.004;
    put(this.mesh.material, 'power', power);
    put(this.mesh.material, 'time', time);
    put(this.mesh.material, 'torn', torn);
    put(this.mesh.material, 'whole', whole);
  }
}

/** What the window shows: black, then flames that lick up, then blue. */
const PANE = /* glsl */ `
  uniform float power;
  uniform float time;
  uniform float smut;
  uniform vec3 sky;
  uniform sampler2D noiseMap;
  varying vec2 at;
  ${GLOW}
  ${HOT}
  void main() {
    vec2 p = at * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    // Long tongues that run towards the lid, each at its own speed.
    vec2 q = vec2(p.x * 0.23 + p.y * 0.06, p.y * 0.1);
    float slow = texture2D(noiseMap, q + vec2(0.1, -time * 0.61)).r;
    float bend = (slow - 0.5) * 0.12;
    float a = texture2D(noiseMap, vec2(q.x * 1.9 + bend, q.y * 0.9 - time * 1.27)).g;
    float b = texture2D(noiseMap, vec2(q.x * 4.3 - bend, q.y * 1.7 - time * 2.3) + 0.4).b;
    float tongues = smoothstep(0.34, 0.78, a * 0.62 + b * 0.3 + slow * 0.2 + 0.1 * power);
    float flares = 0.75 + 0.5 * texture2D(noiseMap, vec2(time * 0.9, 0.31)).r;
    vec3 fire = hot(min(0.92, power * (0.3 + 0.75 * tongues))) * (0.45 + 3.0 * power * tongues) * flares * smoothstep(0.0, 0.08, power);
    vec3 color = sky * (1.0 - 0.8 * smoothstep(0.02, 0.3, power)) + fire;
    // Soot settles on the glass from the rim inwards.
    float dirt = smut * smoothstep(0.35, 1.05, r + (texture2D(noiseMap, p * 0.4).a - 0.5) * 0.7);
    color *= 1.0 - 0.85 * dirt;
    gl_FragColor = vec4(color, 1.0 - glowOf(color));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** The round window from inside. It lies in the plane of x and y and looks at +z. */
export function createPane(noise: Texture, wide: number): Mesh<PlaneGeometry, ShaderMaterial> {
  return new Mesh(
    new PlaneGeometry(wide * 2, wide * 2),
    new ShaderMaterial({
      uniforms: {
        power: { value: 0 },
        time: { value: 0 },
        smut: { value: 0 },
        sky: { value: [0, 0, 0] },
        noiseMap: { value: noise },
      },
      vertexShader:
        'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: PANE,
    }),
  );
}

/** A hole that burns itself through a wall: a glowing rim that grows, and fire behind it. */
const HOLE = /* glsl */ `
  uniform float grown;
  uniform float time;
  uniform sampler2D noiseMap;
  varying vec2 at;
  ${GLOW}
  ${HOT}
  void main() {
    vec2 p = at * 2.0 - 1.0;
    float r = length(p) + (texture2D(noiseMap, p * 0.35 + 0.2).r - 0.5) * 0.45;
    float edge = grown * 0.62;
    float inside = smoothstep(edge + 0.02, edge - 0.04, r);
    float rim = exp(-pow(max(r - edge, 0.0) / (0.05 + 0.24 * grown), 1.3));
    float roar = texture2D(noiseMap, p * 0.22 + vec2(time * 0.7, time * 1.9)).g;
    vec3 fire = hot(0.55 + 0.5 * roar) * 6.0 * inside + hot(0.62 * rim) * 2.2 * rim * (0.8 + 0.4 * roar);
    fire *= smoothstep(0.0, 0.05, grown) * smoothstep(1.0, 0.75, length(p));
    gl_FragColor = vec4(fire, glowOf(fire));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createHole(noise: Texture, wide: number): Mesh<PlaneGeometry, ShaderMaterial> {
  const hole = new Mesh(
    new PlaneGeometry(wide * 2, wide * 2),
    new ShaderMaterial({
      uniforms: { grown: { value: 0 }, time: { value: 0 }, noiseMap: { value: noise } },
      vertexShader:
        'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: HOLE,
      ...ADDED,
    }),
  );
  hole.renderOrder = 6;
  return hole;
}

export function put(material: ShaderMaterial, name: string, value: unknown): void {
  const uniform = material.uniforms[name];
  if (uniform) uniform.value = value;
}
