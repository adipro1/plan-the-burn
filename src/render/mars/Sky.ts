import {
  Matrix3,
  Matrix4,
  Mesh,
  type PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { GLOW } from '../land/outdoor.ts';
import { AIR, FADES, SKY_THICK, airUniforms, ground } from './air.ts';

/**
 * Everything that is far away in one picture: stars, the Sun, the planet as a ball, and its air. Each
 * dot of the screen asks what lies on its line of sight. Lengths in km.
 */
const FRAGMENT = /* glsl */ `
  uniform vec3 sun;
  uniform vec3 toMars;
  /** Height of the eye over the ball, km. */
  uniform float high;
  /** 0 where the ground is a mesh. Then the ball is only dust behind it. */
  uniform float ball;
  uniform mat3 turn;
  uniform float starlight;
  uniform sampler2D map;
  uniform sampler2D tileMap;
  varying vec3 way;
  const float R = 3389.5;
  const float H = ${(FADES / 1000).toFixed(2)};
  ${GLOW}
  ${AIR}
  vec3 stars(vec3 ray) {
    vec3 q = abs(ray);
    vec2 flat_ = q.y > q.x && q.y > q.z ? ray.xz / q.y : q.x > q.z ? ray.yz / q.x + 7.0 : ray.xy / q.z + 13.0;
    vec2 grid = flat_ * 52.0, cell = floor(grid);
    vec3 dice = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
    float size = max(length(fwidth(ray)) * 58.0, 0.02);
    float star = smoothstep(size, 0.0, length(fract(grid) - 0.25 - 0.5 * dice.xy)) * (pow(dice.z, 8.0) * 1.3 + 0.07 * step(0.55, dice.z));
    return mix(vec3(1.0, 0.88, 0.76), vec3(0.78, 0.88, 1.0), dice.x) * star * starlight;
  }
  vec3 marsAt(vec3 ray, float t, vec3 there) {
    vec3 n = normalize(turn * there), s = turn * sun, up = normalize(there);
    float facing = max(0.03, dot(up, -ray));
    float wide = t * length(fwidth(ray)) * 0.7 / sqrt(facing);
    vec2 at = vec2(atan(-n.z, n.x) / 6.2831853 + 0.5, asin(clamp(n.y, -1.0, 1.0)) / 3.14159265 + 0.5);
    vec3 color = textureLod(map, at, log2(max(1.0, wide / 10.4))).rgb;
    color = pow(color, vec3(1.08)) * vec3(0.86, 0.98, 1.0);
    // Craters and hills that the map is too coarse for.
    vec3 share = pow(abs(n), vec3(7.0));
    share /= share.x + share.y + share.z;
    vec3 p = n * R, lean = vec3(0.0);
    float size = 610.0;
    for (int i = 0; i < 3; i++) {
      float seen = smoothstep(1.3, 0.25, wide / (size * 0.022));
      if (seen <= 0.0) break;
      float lod = log2(max(1.0, wide * 512.0 / size));
      vec4 a = textureLod(tileMap, p.zy / size, lod), b = textureLod(tileMap, p.xz / size + 0.31, lod), c = textureLod(tileMap, p.xy / size + 0.67, lod);
      vec2 u = a.rg * 2.0 - 1.0, v = b.rg * 2.0 - 1.0, w = c.rg * 2.0 - 1.0;
      lean += (vec3(0.0, u.y, u.x) * share.x + vec3(v.x, 0.0, v.y) * share.y + vec3(w.x, w.y, 0.0) * share.z) * seen * 0.26;
      color *= 1.0 + 0.55 * (dot(vec3(a.b, b.b, c.b), share) - 0.46) * seen;
      size /= 6.1;
    }
    float flat_ = dot(n, s);
    vec3 leaning = normalize(n - lean + n * dot(lean, n));
    float lit = max(0.0, dot(leaning, s)) * smoothstep(-0.03, 0.08, flat_);
    vec3 seen_ = color * lit * airPower / 3.14159265;
    // Its air: a pale veil that gets thicker towards the edge.
    float veil = 1.0 - exp(-${(SKY_THICK * 0.3).toFixed(3)} / max(facing, 0.045));
    vec3 dust = mix(vec3(0.72, 0.47, 0.30), vec3(0.72, 0.60, 0.50), pow(1.0 - facing, 8.0)) * airPower * 0.09 * smoothstep(-0.12, 0.35, flat_);
    return mix(seen_, dust, veil);
  }
  void main() {
    vec3 ray = normalize(way);
    vec3 color = stars(ray);
    float cover = 0.0;
    float ahead = dot(toMars, ray);
    vec3 beside = toMars - ray * ahead;
    float gap = R - length(beside);
    float outside = high * (2.0 * R + high);
    float root = ahead * ahead - outside;
    float dot_ = max(ahead, 1.0) * length(fwidth(ray)) * 0.75;
    float edge = ahead > 0.0 ? clamp(gap / dot_ + 0.5, 0.0, 1.0) : 0.0;
    vec3 upEye = -normalize(toMars);
    float rise = dot(ray, upEye);
    if (ball > 0.5) {
      float t = outside / (ahead + sqrt(max(root, 0.0)));
      if (edge > 0.0) {
        color = mix(color, marsAt(ray, t, ray * t - toMars), edge);
        cover = edge;
      }
      // The thin line of air over the edge of the planet.
      float low = ahead > 0.0 ? max(-gap, 0.0) : high;
      vec3 rim = -normalize(beside + 1e-3);
      float glow = (1.0 - exp(-5.5 * exp(-low / H))) * (1.0 - edge) * smoothstep(-0.2, 0.3, dot(rim, sun));
      vec3 tint = mix(vec3(0.72, 0.52, 0.38), vec3(0.50, 0.62, 0.82), smoothstep(8.0, 30.0, low));
      color += tint * glow * airPower * 0.07;
    } else {
      float mean = exp(-high / H);
      // Under the horizon there is only the dust in front of the mesh.
      float path = rise > 0.0 ? mean / (rise + 0.0457) : 21.9;
      float full = 1.0 - exp(-${SKY_THICK.toFixed(3)} * 1.15 * path);
      color = color * (1.0 - full) + dustAt(normalize(ray + upEye * max(0.0, -rise)), sun) * full;
    }
    float r = acos(clamp(dot(ray, sun), -1.0, 1.0));
    color += (1.0 - cover) * vec3(1.0, 0.97, 0.94) * (smoothstep(0.0046, 0.0030, r) * 40.0 + 0.0004 / (r * r + 0.0006));
    gl_FragColor = vec4(color, 1.0 - glowOf(color));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Sky {
  readonly #scene = new Scene();
  readonly #material: ShaderMaterial;
  readonly #unproject = new Matrix4();
  readonly #turned = new Matrix4();
  readonly toMars = new Vector3(0, -3400, 0);
  /** From the scene to the map. */
  readonly turn = new Matrix3();

  constructor(map: Texture) {
    this.#material = new ShaderMaterial({
      uniforms: {
        ...airUniforms,
        unproject: { value: this.#unproject },
        sun: ground.sun,
        toMars: { value: this.toMars },
        high: { value: 100 },
        ball: { value: 1 },
        turn: { value: this.turn },
        starlight: { value: 0.3 },
        map: { value: map },
        tileMap: ground.tile,
      },
      vertexShader: /* glsl */ `
        uniform mat4 unproject;
        varying vec3 way;
        void main() {
          vec4 far = unproject * vec4(position.xy, 1.0, 1.0);
          way = far.xyz / far.w;
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
    });
    const page = new Mesh(new PlaneGeometry(2, 2), this.#material);
    page.frustumCulled = false;
    this.#scene.add(page);
  }

  /** Fills the picture. Whatever comes after it lies in front. `high` in km. */
  draw(gl: WebGLRenderer, camera: PerspectiveCamera, high: number, ball: boolean): void {
    this.#unproject
      .copy(this.#turned.extractRotation(camera.matrixWorld))
      .multiply(camera.projectionMatrixInverse);
    const { uniforms } = this.#material;
    const put = (name: string, value: number) => {
      const uniform = uniforms[name];
      if (uniform) uniform.value = value;
    };
    put('high', Math.max(0.001, high));
    put('ball', ball ? 1 : 0);
    put('starlight', ball ? 0.22 : 0.22 * Math.exp(-6 * Math.exp((-high * 1000) / FADES)));
    gl.render(this.#scene, camera);
    gl.clearDepth();
  }

  dispose(): void {
    this.#material.dispose();
  }
}
