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
import { GLOW } from '../land/outdoor.ts';

/**
 * The gas of a small engine in thin air. It fans out, so it is a soft cone around a straight line.
 * Where a line of sight passes closest to that line, a few places tell the whole sum. The flame of
 * the rockets adds up thirty places for every dot, and four of those cost more than all of Mars.
 */
const VERTEX = /* glsl */ `
  uniform float reach;
  uniform float radius;
  varying vec3 place;
  varying vec3 eye;
  varying vec3 downwards;
  void main() {
    float wide = radius * 1.9 + reach * OPENS * -position.y * 1.9;
    place = vec3(position.x * wide, position.y * reach, position.z * wide);
    eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    downwards = vec3(modelMatrix[0].y, modelMatrix[1].y, modelMatrix[2].y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(place, 1.0);
  }`;
const FRAGMENT = /* glsl */ `
  uniform float reach;
  uniform float radius;
  uniform float power;
  uniform float time;
  uniform float floorAt;
  uniform float seed;
  uniform sampler2D noiseMap;
  varying vec3 place;
  varying vec3 eye;
  varying vec3 downwards;
  ${GLOW}
  void main() {
    vec3 ray = normalize(place - eye);
    float across = max(dot(ray.xz, ray.xz), 0.02);
    float middle = -dot(eye.xz, ray.xz) / across;
    float thick_ = 1.0 / sqrt(across);
    float down0 = clamp(-(eye.y + ray.y * middle), 0.0, reach);
    float wide0 = radius + down0 * OPENS;
    vec3 light = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      vec3 p = eye + ray * (middle + (float(i) - 1.0) * wide0 * thick_ * 0.8);
      float down = -p.y, share = down / reach;
      // Nothing burns below the ground.
      float over = cameraPosition.y + dot(p - eye, downwards) - floorAt;
      if (share < 0.0 || share > 1.0 || over < 0.0) continue;
      float wide = radius + down * OPENS;
      float r = length(p.xz) / wide;
      float turn = atan(p.x, p.z) * 0.318;
      // Threads that run down with the gas.
      float thread = texture2D(noiseMap, vec2(turn * 1.5 + seed, share * 0.22 - time * 1.7)).r
        + 0.6 * texture2D(noiseMap, vec2(turn * 4.0 + seed, share * 0.5 - time * 3.1)).g - 0.8;
      float ends = 1.0 - share;
      float gas = exp(-2.3 * r * r) * ends * ends * pow(radius / wide, 1.25) * (1.0 + 0.95 * thread * smoothstep(0.0, 0.2, share));
      // Knots of light where the gas bounces inside the jet, close to the nozzle.
      float knots = 0.62 + KNOTS * cos(down / radius * 2.6);
      float core = exp(-3.6 * dot(p.xz, p.xz) / (radius * radius)) * exp(-down / (radius * 4.2)) * knots;
      vec3 color = mix(vec3(1.0, 0.47, 0.17), vec3(1.0, 0.66, 0.40), clamp(gas * 1.6, 0.0, 1.0));
      light += (color * gas * 1.15 + vec3(1.0, 0.88, 0.74) * core * 3.4) * thick_ * 0.55;
    }
    vec3 fire = light * power;
    gl_FragColor = vec4(fire, glowOf(fire));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
/** m that the jet gets wider on every m. */
const OPENS = '0.27';

export class Jet {
  readonly mesh: Mesh<CylinderGeometry, ShaderMaterial>;
  readonly #radius: number;
  readonly #values = {
    reach: { value: 1 },
    power: { value: 0 },
    time: { value: 0 },
    floorAt: { value: -1e9 },
  };

  /** `empty` is for space: without air around it nothing makes the gas bounce, so it has no knots. */
  constructor(noise: Texture, radius: number, seed: number, empty = false) {
    this.#radius = radius;
    const geometry = new CylinderGeometry(1, 1, 1, 20, 1);
    geometry.translate(0, -0.5, 0);
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: {
          ...this.#values,
          radius: { value: radius },
          seed: { value: seed },
          noiseMap: { value: noise },
        },
        vertexShader: VERTEX.replaceAll('OPENS', OPENS),
        fragmentShader: FRAGMENT.replaceAll('OPENS', OPENS).replace(
          'KNOTS',
          empty ? '0.0' : '0.38',
        ),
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

  /** `power` from 0 to 1. `floor` is the height of the ground in the scene. */
  set(power: number, time: number, floor: number): void {
    this.mesh.visible = power > 0.002;
    this.#values.reach.value = this.#radius * (18 + 24 * power);
    this.#values.power.value = power;
    this.#values.time.value = time;
    this.#values.floorAt.value = floor;
  }
}
