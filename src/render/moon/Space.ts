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
import { EARTH, MOON } from '../../data/bodies.ts';
import { GLOW } from '../land/outdoor.ts';
import { ALBEDO, DUST_LIGHT, regolith } from './regolith.ts';

/**
 * Everything that is far away in one picture: stars, the Sun, the Earth and the Moon as a ball. Each
 * dot of the screen asks whether its line of sight meets one of them, so both are perfectly round
 * from every distance. Lengths in km.
 */
const VERTEX = /* glsl */ `
  uniform mat4 unproject;
  varying vec3 way;
  void main() {
    vec4 far = unproject * vec4(position.xy, 1.0, 1.0);
    way = far.xyz / far.w;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }`;

const FRAGMENT = /* glsl */ `
  uniform vec3 sun;
  uniform vec3 toMoon;
  uniform vec3 toEarth;
  /** The height of the eye over the ground of the Moon, km. Below 0 the ball is not drawn. */
  uniform float moonHigh;
  uniform mat3 moonTurn;
  uniform mat3 earthTurn;
  uniform float starlight;
  uniform float glare;
  uniform float sunPower;
  uniform sampler2D moonMap;
  uniform sampler2D tileMap;
  uniform sampler2D dayMap;
  uniform sampler2D cloudMap;
  uniform sampler2D nightMap;
  uniform float drift;
  varying vec3 way;
  const float MOON = ${MOON.radius.toFixed(1)};
  const float EARTH = ${EARTH.radius.toFixed(1)};
  ${GLOW}
  ${DUST_LIGHT}

  vec3 stars(vec3 ray) {
    vec3 q = abs(ray);
    vec2 flat_ = q.y > q.x && q.y > q.z ? ray.xz / q.y : q.x > q.z ? ray.yz / q.x + 7.0 : ray.xy / q.z + 13.0;
    vec2 grid = flat_ * 52.0, cell = floor(grid);
    vec3 dice = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
    float size = max(length(fwidth(ray)) * 58.0, 0.02);
    float star = smoothstep(size, 0.0, length(fract(grid) - 0.25 - 0.5 * dice.xy)) * (pow(dice.z, 8.0) * 1.3 + 0.07 * step(0.55, dice.z));
    return mix(vec3(1.0, 0.88, 0.76), vec3(0.78, 0.88, 1.0), dice.x) * star * starlight;
  }

  // The leaning of the small craters of one size, seen from the three sides of space.
  vec3 leanAt(vec3 p, vec3 share, float size, float lod, out float tone) {
    vec4 a = textureLod(tileMap, p.zy / size, lod), b = textureLod(tileMap, p.xz / size + 0.31, lod), c = textureLod(tileMap, p.xy / size + 0.67, lod);
    tone = dot(vec3(a.b, b.b, c.b), share) - 0.46;
    vec2 u = a.rg * 2.0 - 1.0, v = b.rg * 2.0 - 1.0, w = c.rg * 2.0 - 1.0;
    return vec3(0.0, u.y, u.x) * share.x + vec3(v.x, 0.0, v.y) * share.y + vec3(w.x, w.y, 0.0) * share.z;
  }
  float highAt(vec3 p, int side, float size, float lod) {
    return textureLod(tileMap, side == 0 ? p.zy / size : side == 1 ? p.xz / size + 0.31 : p.xy / size + 0.67, lod).a;
  }

  vec3 moonAt(vec3 ray, float t, vec3 there) {
    vec3 up = normalize(there);
    vec3 p = moonTurn * there, n = normalize(p), s = moonTurn * sun;
    float lon = atan(n.z, n.x), lat = asin(clamp(n.y, -1.0, 1.0));
    float facing = max(0.04, dot(up, -ray));
    float dot_ = t * length(fwidth(ray)) * 0.7;
    float wide = dot_ / sqrt(facing);
    vec4 map = textureLod(moonMap, vec2(lon / 6.2831853 + 0.5, lat / 3.14159265 + 0.5), log2(max(1.0, wide / 5.33)));
    vec3 east = normalize(vec3(-n.z, 0.0, n.x)), north = cross(east, n);
    north *= sign(north.y + 1e-6);
    float close_ = 1.0 - 0.3 * smoothstep(60.0, 10.0, dot_ * 10.0);
    vec3 lean = (east * (map.r * 2.0 - 1.0) + north * (map.g * 2.0 - 1.0)) * close_;
    float sea = smoothstep(0.52, 0.36, map.b);
    float bright = map.b * 1.7 * ${ALBEDO.toFixed(3)};
    vec3 share = pow(abs(n), vec3(7.0));
    share /= share.x + share.y + share.z;
    float flat_ = dot(n, s);
    float lit = 1.0;
    int side = share.x > share.y && share.x > share.z ? 0 : share.y > share.z ? 1 : 2;
    float size = 420.0;
    for (int i = 0; i < 4; i++) {
      float seen = smoothstep(1.3, 0.25, wide / (size * 0.022));
      if (seen <= 0.0) break;
      float lod = log2(max(1.0, wide * 512.0 / size));
      float tone;
      vec3 one = leanAt(p, share, size, lod, tone);
      float strong = seen * (i == 0 ? 0.42 : 0.5) * (1.0 - 0.55 * sea * (i < 2 ? 1.0 : 0.3));
      lean += one * strong;
      bright *= 1.0 + 0.5 * tone * seen;
      // Rims throw shadows into their craters: a walk towards the Sun over the heights of the tile.
      if (flat_ > 0.0 && flat_ < 0.62) {
        float dots = size / 512.0;
        float here = highAt(p, side, size, lod) * 28.3;
        float rise = flat_ / max(0.05, sqrt(1.0 - flat_ * flat_)) / strong;
        vec3 along = normalize(s - n * flat_) * dots;
        for (int k = 1; k <= 7; k++) {
          float far = float(k * k) * 0.62 + 0.8;
          float there_ = highAt(p + along * far, side, size, lod) * 28.3;
          lit = min(lit, 1.0 - smoothstep(0.0, 0.7, there_ - here - far * rise) * seen);
        }
      }
      size /= 7.7;
    }
    vec3 leaning = normalize(n - lean + n * dot(lean, n));
    vec3 eye = moonTurn * -ray;
    float toSun = dot(leaning, s);
    // Behind the edge of day nothing is lit, whichever way it leans.
    float day = smoothstep(-0.03, 0.035, flat_);
    float light = dustLight(toSun, max(0.02, dot(leaning, eye)), dot(s, eye)) * day * lit;
    return vec3(1.03, 1.0, 0.955) * bright * light * sunPower / 3.14159265;
  }

  vec3 earthAt(vec3 ray, vec3 up, float dot_) {
    vec3 n = earthTurn * up;
    float lon = atan(-n.z, n.x), lat = asin(clamp(n.y, -1.0, 1.0));
    vec2 at = vec2(lon / 6.2831853 + 0.5, lat / 3.14159265 + 0.5);
    float lod = log2(max(1.0, dot_ * 2048.0 / 6.2831853 / EARTH));
    vec3 ground = textureLod(dayMap, at, lod).rgb;
    float clouds = textureLod(cloudMap, at + vec2(drift, 0.0), lod).r;
    float toSun = dot(up, sun);
    float day = smoothstep(-0.06, 0.12, toSun) * max(toSun + 0.05, 0.0);
    vec3 half_ = normalize(sun - ray);
    float sea = smoothstep(0.02, 0.12, ground.b - ground.r);
    ground = ground * 0.8 + vec3(0.0, 0.004, 0.02);
    vec3 color = mix(ground, vec3(0.82), smoothstep(0.08, 0.85, clouds));
    float facing = max(0.0, dot(up, -ray));
    color += vec3(1.0, 0.9, 0.72) * sea * pow(max(dot(up, half_), 0.0), 60.0) * 0.55 * (1.0 - clouds);
    vec3 air = vec3(0.20, 0.42, 1.0) * (0.07 + 0.62 * pow(1.0 - facing, 3.2));
    color = (color * (1.0 - 0.4 * pow(1.0 - facing, 3.0)) + air) * day * sunPower * 0.36;
    // The edge of day glows in the colours of a sunset.
    color += vec3(1.0, 0.42, 0.16) * 0.014 * exp(-abs(toSun) * 22.0) * sunPower * 0.3;
    float dark = smoothstep(0.02, -0.14, toSun);
    color += vec3(1.0, 0.68, 0.36) * pow(textureLod(nightMap, at, lod).r, 1.4) * dark * 0.5;
    return color;
  }

  void main() {
    vec3 ray = normalize(way);
    float thin = length(fwidth(ray));
    vec3 color = stars(ray);
    float cover = 0.0;

    // The Earth, with the thin line of its air.
    float far = dot(toEarth, ray);
    vec3 off = toEarth - ray * far;
    float miss = length(off);
    float dot_ = max(far, 1.0) * thin * 0.75;
    if (far > 0.0) {
      float edge = clamp((EARTH - miss) / dot_ + 0.5, 0.0, 1.0);
      if (edge > 0.0) {
        float deep = sqrt(max(EARTH * EARTH - miss * miss, 0.0));
        vec3 up = normalize(ray * (far - deep) - toEarth);
        color = mix(color, earthAt(ray, up, dot_), edge);
        cover = edge;
      }
      float over = max(miss - EARTH, 0.0);
      vec3 rim = -normalize(off + 1e-3);
      float lit = smoothstep(-0.25, 0.35, dot(rim, sun));
      color += vec3(0.24, 0.52, 1.0) * exp(-over / max(38.0, dot_ * 0.8)) * (1.0 - edge) * lit * sunPower * 0.13;
    }

    // The Moon. Its height is given apart, because the difference of two large numbers is too coarse.
    if (moonHigh > 0.0) {
      float ahead = dot(toMoon, ray);
      float outside = moonHigh * (2.0 * MOON + moonHigh);
      float root = ahead * ahead - outside;
      vec3 beside = toMoon - ray * ahead;
      float gap = MOON - length(beside);
      float step_ = max(ahead, 1.0) * thin * 0.75;
      float edge = clamp(gap / step_ + 0.5, 0.0, 1.0);
      if (ahead > 0.0 && edge > 0.0) {
        float t = outside / (ahead + sqrt(max(root, 0.0)));
        vec3 there = ray * t - toMoon;
        color = mix(color, moonAt(ray, t, there), edge);
        cover = max(cover, edge);
      }
    }

    // The Sun has no air to shine into. Only the lens makes something of it.
    float r = acos(clamp(dot(ray, sun), -1.0, 1.0));
    color += (1.0 - cover) * vec3(1.0, 0.97, 0.92) * (smoothstep(0.0062, 0.0044, r) * 60.0 + glare * (0.0008 / (r * r + 0.0008) + 0.05 * exp(-r * 8.0)));
    gl_FragColor = vec4(color, 1.0 - glowOf(color));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export interface Sight {
  /** km from the eye to the middle of each, in the directions of the scene. */
  readonly toMoon: Vector3;
  readonly toEarth: Vector3;
  /** km over the ground of the Moon, or -1 when the ground is drawn as a mesh. */
  high: number;
  stars: number;
  glare: number;
}

/** Pictures of the Earth, already loaded. */
export interface EarthMaps {
  readonly day: Texture;
  readonly clouds: Texture;
  readonly night: Texture;
}

export class Space {
  readonly #scene = new Scene();
  readonly #material: ShaderMaterial;
  readonly #unproject = new Matrix4();
  readonly #turned = new Matrix4();
  readonly sight: Sight = {
    toMoon: new Vector3(0, -1800, 0),
    toEarth: new Vector3(0, 0, -390000),
    high: -1,
    stars: 1,
    glare: 1,
  };
  /** From the scene to the map of each. */
  readonly moonTurn = new Matrix3();
  readonly earthTurn = new Matrix3();

  constructor(moon: Texture, tile: Texture, earth: EarthMaps, sunPower: number) {
    this.#material = new ShaderMaterial({
      uniforms: {
        unproject: { value: this.#unproject },
        sun: regolith.sun,
        toMoon: { value: this.sight.toMoon },
        toEarth: { value: this.sight.toEarth },
        moonHigh: { value: -1 },
        moonTurn: { value: this.moonTurn },
        earthTurn: { value: this.earthTurn },
        starlight: { value: 1 },
        glare: { value: 1 },
        sunPower: { value: sunPower },
        moonMap: { value: moon },
        tileMap: { value: tile },
        dayMap: { value: earth.day },
        cloudMap: { value: earth.clouds },
        nightMap: { value: earth.night },
        drift: { value: 0 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
    });
    const page = new Mesh(new PlaneGeometry(2, 2), this.#material);
    page.frustumCulled = false;
    this.#scene.add(page);
  }

  /** Fills the picture. Whatever comes after it lies in front. */
  draw(gl: WebGLRenderer, camera: PerspectiveCamera): void {
    // Only the direction of the camera counts. Its place is the origin of `sight`.
    this.#unproject
      .copy(this.#turned.extractRotation(camera.matrixWorld))
      .multiply(camera.projectionMatrixInverse);
    const { uniforms } = this.#material;
    for (const [name, value] of [
      ['moonHigh', this.sight.high],
      ['starlight', this.sight.stars],
      ['glare', this.sight.glare],
    ] as const) {
      const uniform = uniforms[name];
      if (uniform) uniform.value = value;
    }
    gl.render(this.#scene, camera);
    gl.clearDepth();
  }

  dispose(): void {
    this.#material.dispose();
  }
}
