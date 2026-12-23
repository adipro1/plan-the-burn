import {
  CustomBlending,
  CylinderGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  type Texture,
  ZeroFactor,
} from 'three';
import { GLOW } from './outdoor.ts';

const VERTEX = /* glsl */ `
  uniform float reach;
  uniform float width;
  varying vec3 place;
  varying vec3 eye;
  varying vec3 downwards;
  void main() {
    place = vec3(position.x * width, position.y * reach, position.z * width);
    eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    // The height above the sea, written in the flame's own directions.
    downwards = vec3(modelMatrix[0].y, modelMatrix[1].y, modelMatrix[2].y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }`;

/**
 * Burning gas, added up along the line of sight. y = 0 is the end of the nozzles.
 * In thick air the jet stays narrow and burns orange. The thinner the air, the wider it fans
 * out and the paler it gets.
 */
const FRAGMENT = /* glsl */ `
  #define STEPS 30
  uniform float reach;
  uniform float width;
  uniform float radius;
  uniform float thin;
  uniform float power;
  uniform float clean;
  uniform float time;
  uniform float floorAt;
  uniform float strength;
  uniform sampler2D noiseMap;
  varying vec3 place;
  varying vec3 eye;
  varying vec3 downwards;
  ${GLOW}
  void main() {
    vec3 ray = normalize(place - eye);
    // Where the line of sight leaves the cylinder around the flame.
    float a = max(dot(ray.xz, ray.xz), 1e-5);
    float b = dot(eye.xz, ray.xz);
    float c = dot(eye.xz, eye.xz) - width * width;
    float root = sqrt(max(b * b - a * c, 0.0));
    float near = max((-b - root) / a, 0.0);
    float far = (-b + root) / a;
    float up = 1.0 / (abs(ray.y) < 1e-4 ? 1e-4 : ray.y);
    float t1 = -eye.y * up, t2 = (-reach - eye.y) * up;
    near = max(near, min(t1, t2));
    far = min(far, max(t1, t2));
    // Nothing burns below the ground.
    float sink = dot(ray, downwards);
    if (sink < -1e-4) far = min(far, (floorAt - cameraPosition.y) / sink);
    if (far <= near) discard;
    float shift = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float stride = (far - near) / float(STEPS);
    vec3 light = vec3(0.0);
    for (int i = 0; i < STEPS; i++) {
      vec3 p = eye + ray * (near + stride * (float(i) + shift));
      float down = -p.y;
      float share = down / reach;
      if (share < 0.0 || share > 1.0) continue;
      // Swirls that run down with the gas.
      float turn = atan(p.x, p.z) * 0.318;
      float run = time * mix(7.0, 2.2, thin);
      float big = texture2D(noiseMap, vec2(turn, down * 0.035 / radius - run * 0.23)).r - 0.5;
      float small = texture2D(noiseMap, vec2(turn * 2.0 + 0.3, down * 0.11 / radius - run * 0.8)).g - 0.5;
      float wild = smoothstep(0.03, 0.5, share) * (1.0 - thin);
      float wide = radius * mix(0.96 + 0.55 * sqrt(share), 1.0 + down * (0.30 + 0.12 * clean) / radius * (0.4 + 0.6 * thin), thin);
      float r = length(p.xz) / wide * (1.0 + (big * 0.9 + small * 0.55) * wild);
      float body = exp(-pow(r, mix(4.0, 2.0, thin)) * mix(1.2, 2.4, thin));
      float end_ = pow(1.0 - share, mix(1.25, 2.4, thin));
      // The same gas spread over more room shines less.
      float dense = pow(radius / wide, 1.7);
      float heat = end_ * (1.0 + (small + big) * 0.9 * wild);
      vec3 thick_ = mix(vec3(1.0, 0.34, 0.07), vec3(1.0, 0.74, 0.40), smoothstep(0.35, 0.95, heat * body));
      // The gas from nine engines at once: dark lines between the jets, close to the nozzles.
      float jets = 1.0 - 0.45 * exp(-down / (radius * 2.2)) * (0.5 + 0.5 * sin(turn * 25.13)) * step(0.3, r) * (1.0 - clean);
      vec3 low = thick_ * body * heat * jets * 1.25;
      vec3 pale = mix(vec3(1.0, 0.62, 0.36), vec3(0.42, 0.60, 1.0), clean);
      vec3 high = pale * body * dense * end_ * (0.65 + 0.7 * (big + 0.5));
      high += vec3(1.0, 0.80, 0.58) * exp(-pow(length(p.xz) / (radius * 0.86), 4.0)) * exp(-down / (radius * 2.6)) * mix(2.0, 0.8, clean);
      light += mix(low, high * mix(0.16, 0.55, clean), thin) * stride / radius;
    }
    // Added to the picture. The last value only says how much it shines into its surroundings.
    vec3 fire = light * power * strength;
    gl_FragColor = vec4(fire, glowOf(fire));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export interface FlameState {
  /** How strongly the engines burn, 0 to 1. */
  readonly power: number;
  /** 0 in the thick air at the sea, 1 where there is none. */
  readonly thin: number;
  readonly time: number;
}

/** The fire under a rocket. It hangs below its own origin and has no floor in space. */
export class Flame {
  readonly mesh: Mesh<CylinderGeometry, ShaderMaterial>;
  readonly #radius: number;

  constructor(noise: Texture, radius: number, clean: boolean, strength: number) {
    this.#radius = radius;
    const geometry = new CylinderGeometry(1, 1, 1, 28, 1);
    geometry.translate(0, -0.5, 0);
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: {
          reach: { value: 1 },
          width: { value: 1 },
          radius: { value: radius },
          thin: { value: 0 },
          power: { value: 0 },
          clean: { value: clean ? 1 : 0 },
          time: { value: 0 },
          floorAt: { value: -1e9 },
          strength: { value: strength },
          noiseMap: { value: noise },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  set({ power, thin, time }: FlameState, floor = -1e9): void {
    this.mesh.visible = power > 0.002;
    const r = this.#radius;
    const reach = r * (21 * (1 - thin) * (0.35 + 0.65 * power) + 46 * thin);
    const wide = r * (2.4 * (1 - thin)) + thin * (r * 1.6 + reach * 0.46);
    const values: Record<string, number> = {
      reach,
      width: wide,
      thin,
      power,
      time,
      floorAt: floor,
    };
    for (const [name, value] of Object.entries(values)) {
      const uniform = this.mesh.material.uniforms[name];
      if (uniform) uniform.value = value;
    }
  }
}
