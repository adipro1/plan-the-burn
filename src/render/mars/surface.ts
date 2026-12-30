import { MeshLambertMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { PARTS, layGround } from '../moon/regolith.ts';
import { AIR, air, airUniforms, ground } from './air.ts';

/** Ripples, gravel and dust that are too small for the mesh, as far as the eye can see each. */
/** The same dust as on the Moon, but finer, and partly lit like paint. No edge shines. */
const LIGHT = /* glsl */ `
  void RE_Direct_Mars(const in IncidentLight light, const in vec3 p, const in vec3 n, const in vec3 eye,
      const in vec3 coat, const in LambertMaterial material, inout ReflectedLight sum) {
    float toSun = dot(n, light.direction);
    float lit = mix(max(toSun, 0.0) * 1.35, dustLight(toSun, max(dot(n, eye), 0.3), dot(light.direction, eye)), 0.45);
    sum.directDiffuse += lit * light.color * groundShade * BRDF_Lambert(material.diffuseColor);
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Mars`;

const GROUND = /* glsl */ `
  vec3 up = normalize(upHere);
  vec2 q = onMoon.xz + groundMoved.xz;
  float dot_ = max(length(dFdx(onMoon.xz)), length(dFdy(onMoon.xz)));
  float wall = smoothstep(0.93, 0.80, up.y);
  // From high above the same pattern must not be seen twice, so larger ones take over.
  float high_ = smoothstep(1.2, 9.0, dot_);
  vec4 wide_ = texture2D(noiseMap, q / 53000.0), hilly = texture2D(noiseMap, q.yx / 9100.0 + 0.3);
  vec4 broad = mix(texture2D(noiseMap, q / 610.0) * 0.6 + hilly * 0.4, hilly * 0.45 + wide_ * 0.55, high_);
  vec4 near_ = mix(texture2D(noiseMap, q / 37.0), wide_.gbar, smoothstep(0.25, 1.6, dot_));
  vec4 close_ = texture2D(noiseMap, q / 2.3);
  // Sand gathers in patches, and in the dunes it is everywhere.
  float sandy = smoothstep(0.52 - 0.02 * high_ - 0.6 * sandHere, 0.86 - 0.18 * high_ - 0.5 * sandHere, broad.r * 0.62 + near_.g * 0.30 + close_.a * 0.08) * (1.0 - wall * (1.0 - sandHere));
  vec2 lean = vec2(0.0);
  // Ripples of the wind, each size as long as it is wider than a few dots.
  vec2 bend = vec2(near_.r, near_.b) * 0.9 + close_.rg * 0.10;
  float k1 = 15.0, k2 = 2.6;
  float p1 = (q.x + bend.x * 1.3 + q.y * 0.16) * k1, p2 = (q.x + bend.y * 3.1 - q.y * 0.22) * k2;
  lean += vec2(1.0, 0.16) * 0.17 * cos(p1 + 0.5 * sin(p1)) * sandy * smoothstep(0.16, 0.04, dot_);
  lean += vec2(1.0, -0.22) * 0.10 * cos(p2 + 0.5 * sin(p2)) * sandy * smoothstep(0.9, 0.2, dot_);
  // Gravel and small pits.
  // Each pattern is only looked up where the eye can see it. That is a third of the work of a picture.
  vec2 right_ = dFdx(q), down_ = dFdy(q);
  float bare = 1.0 - 0.85 * sandy;
  if (dot_ < 0.045) lean += (textureGrad(tileMap, q / 1.7, right_ / 1.7, down_ / 1.7).rg * 2.0 - 1.0) * 0.8 * bare * smoothstep(0.045, 0.01, dot_);
  if (dot_ < 0.14) lean += (textureGrad(tileMap, q.yx / 7.9 + 0.4, right_.yx / 7.9, down_.yx / 7.9).gr * 2.0 - 1.0) * 0.5 * bare * smoothstep(0.14, 0.03, dot_);
  if (dot_ < 0.4) lean += (textureGrad(tileMap, q / 41.0 + 0.2, right_ / 41.0, down_ / 41.0).rg * 2.0 - 1.0) * 0.16 * bare * smoothstep(0.4, 0.1, dot_);
  // From high above: old craters that are too small for the mesh out there, in three sizes.
  float hollow = 0.0;
  if (dot_ > 0.5) {
    float s1 = smoothstep(0.5, 1.5, dot_) * smoothstep(9.0, 3.0, dot_), s2 = smoothstep(1.0, 4.0, dot_) * smoothstep(60.0, 20.0, dot_);
    vec4 c1 = textureGrad(tileMap, q / 760.0 + 0.13, right_ / 760.0, down_ / 760.0);
    vec4 c2 = textureGrad(tileMap, q.yx / 5300.0 + 0.57, right_.yx / 5300.0, down_.yx / 5300.0);
    float open_ = 1.0 - 0.7 * sandHere;
    lean += ((c1.rg * 2.0 - 1.0) * 0.55 * s1 + (c2.gr * 2.0 - 1.0) * 0.5 * s2) * open_;
    hollow = ((c1.b - 0.46) * s1 + (c2.b - 0.46) * s2) * open_;
  }
  vec3 bumpy = normalize(up - vec3(lean.x, 0.0, lean.y));
  normal = normalize((viewMatrix * vec4(bumpy, 0.0)).xyz);
  groundShade = shadeAt(onMoon, up);
  // Pale dust, dark sand, and bare rock where it is too steep for both.
  vec3 dusty = mix(vec3(0.315, 0.138, 0.064), vec3(0.42, 0.205, 0.102), broad.g * 0.6 + near_.a * 0.4);
  vec3 dark = mix(vec3(0.165, 0.095, 0.060), vec3(0.235, 0.135, 0.082), near_.b);
  vec3 soil = mix(dusty, dark, sandy * 0.72);
  soil *= 1.0 + 0.28 * (close_.b - 0.5) * smoothstep(0.10, 0.02, dot_);
  vec2 layer = vec2(q.x * 0.0006 + q.y * 0.0004, onMoon.y * 0.031);
  vec2 layerX = dFdx(layer), layerY = dFdy(layer);
  if (wall > 0.0) {
    float layers = textureGrad(noiseMap, layer, layerX, layerY).r;
    vec3 rocky = mix(vec3(0.20, 0.105, 0.066), vec3(0.47, 0.285, 0.180), smoothstep(0.3, 0.7, layers));
    soil = mix(soil, rocky * (0.85 + 0.3 * near_.g), wall * (1.0 - 0.9 * sandHere));
  }
  // Gravel lies on it in darker and paler grains.
  if (dot_ < 0.02) {
    float grains = textureGrad(noiseMap, q * 1.9, right_ * 1.9, down_ * 1.9).b;
    soil *= 1.0 - 0.5 * bare * smoothstep(0.60, 0.72, grains) * smoothstep(0.02, 0.004, dot_);
  }
  soil *= 1.0 + 0.9 * hollow;
  // Where the engines blew, the pale dust is gone.
  float round_ = length(onMoon.xz);
  if (swept > 0.0 && round_ < 15.0) {
    float streak = textureLod(noiseMap, vec2(atan(onMoon.z, onMoon.x) * 0.95, round_ * 0.012), 0.0).g;
    soil = mix(soil, soil * vec3(0.62, 0.66, 0.70), swept * smoothstep(9.0, 1.0, round_ * (0.6 + 0.9 * streak)));
  }`;

const ROCK = /* glsl */ `
  vec3 up = normalize(upHere);
  vec3 side = abs(up);
  vec2 q = side.y > side.x && side.y > side.z ? onMoon.xz : side.x > side.z ? onMoon.zy : onMoon.xy;
  vec4 t = texture2D(tileMap, q * 0.55);
  vec4 fine = texture2D(tileMap, q * 2.9 + 0.3);
  vec2 lean = (t.rg * 2.0 - 1.0) * 0.5 + (fine.rg * 2.0 - 1.0) * 0.4;
  vec3 push = side.y > side.x && side.y > side.z ? vec3(lean.x, 0.0, lean.y) : side.x > side.z ? vec3(0.0, lean.y, lean.x) : vec3(lean, 0.0);
  normal = normalize((viewMatrix * vec4(normalize(up - push), 0.0)).xyz);
  groundShade = shadeAt(onMoon, up);
  // Dark lava, with dust on everything that looks up.
  vec4 kind = texture2D(noiseMap, floor(onMoon.xz * 0.7) * 0.137);
  vec3 soil = mix(vec3(0.135, 0.085, 0.065), vec3(0.30, 0.165, 0.105), kind.r) * (0.8 + 0.5 * t.b);
  soil = mix(soil, vec3(0.36, 0.165, 0.080), 0.75 * smoothstep(0.55, 0.95, up.y + 0.25 * (fine.b - 0.5)));`;

/** The material of the ground of Mars, or of the stones on it. */
export function marsSurface(rock: boolean): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ color: 0xffffff });
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    layGround(shader, ground);
    Object.assign(shader.uniforms, airUniforms, { noiseMap: air.noise, sandHere: air.sand });
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <lights_lambert_pars_fragment>',
        `#include <lights_lambert_pars_fragment>\nuniform sampler2D noiseMap;\nuniform float sandHere;\n${PARTS}\n${LIGHT}\n${AIR}`,
      )
      .replace('#include <normal_fragment_maps>', rock ? ROCK : GROUND)
      .replace(
        '#include <lights_lambert_fragment>',
        'diffuseColor.rgb = soil;\n#include <lights_lambert_fragment>',
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `#include <opaque_fragment>
        vec3 way_ = onMoon - cameraPosition;
        float far_ = length(way_);
        way_ /= max(far_, 1e-3);
        float hazy = dustTo(far_, way_.y);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, dustAt(way_, sunWay), hazy);
        gl_FragColor.a = 1.0;`,
      );
  };
  material.customProgramCacheKey = () => (rock ? 'mars rock' : 'mars ground');
  return material;
}
