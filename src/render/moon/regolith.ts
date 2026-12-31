import {
  Matrix4,
  MeshLambertMaterial,
  type Texture,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three';

/**
 * How the dust of the Moon takes the light. It is not like paint: it throws light back to where it
 * came from, so it looks flat and even towards the Sun's side, and a pale ring lies around the
 * shadow of whoever looks at it. There is no air, so nothing gets paler with distance.
 */
export const regolith = {
  tile: { value: null as Texture | null },
  /** Towards the Sun. */
  sun: { value: new Vector3(0, 1, 0) },
  /** Shadows of the ground: a fine picture around the lander, and two for everything further out. */
  shades: [{ value: null }, { value: null }, { value: null }] as { value: Texture | null }[],
  toShade: { value: [new Matrix4(), new Matrix4(), new Matrix4()] },
  /** m on the ground for one dot of each. */
  dots: { value: new Vector3(1, 1, 1) },
  /** Where the ground is centred, for the pattern of the dust. */
  moved: { value: new Vector3() },
  /** How strongly the tracks of the plume show, and where they are. */
  swept: { value: 0 },
};

export type Regolith = typeof regolith;
/** The same values for another world, so that two of them never mix. */
export const createRegolith = (): Regolith => ({
  tile: { value: null },
  sun: { value: new Vector3(0, 1, 0) },
  shades: [{ value: null }, { value: null }, { value: null }],
  toShade: { value: [new Matrix4(), new Matrix4(), new Matrix4()] },
  dots: { value: new Vector3(1, 1, 1) },
  moved: { value: new Vector3() },
  swept: { value: 0 },
});

/** Out to here each picture of the shadows is used, m. */
export const REACH = [120, 2300, 42000] as const;
export const ALBEDO = 0.2;

export const DUST_LIGHT = /* glsl */ `
  // Lommel and Seeliger: how a deep layer of dust throws light back.
  float dustLight(float toSun, float toEye, float between) {
    float seen = 2.0 * toSun / max(toSun + toEye, 1e-3);
    // Straight back it is brighter still, because no grain hides behind its own shadow.
    float back = 0.62 + 0.38 * between + 0.55 * exp((between - 1.0) * 34.0) + 0.2 * exp((between - 1.0) * 6.0);
    return toSun > 0.0 ? seen * back : 0.0;
  }`;

/** Shadows of the ground, and how dust takes the light. For every kind of ground. */
export const PARTS = /* glsl */ `
  uniform sampler2D tileMap;
  uniform vec3 sunWay;
  uniform highp sampler2DShadow shade0;
  uniform highp sampler2DShadow shade1;
  uniform highp sampler2DShadow shade2;
  uniform mat4 toShade[3];
  uniform vec3 shadeDots;
  uniform vec3 groundMoved;
  uniform float swept;
  varying vec3 onMoon;
  varying vec3 upHere;
  float groundShade;
  ${DUST_LIGHT}
  float shadeIn(highp sampler2DShadow map, mat4 to, vec3 at) {
    vec4 p = to * vec4(at, 1.0);
    vec3 q = p.xyz / p.w;
    if (any(greaterThan(abs(q.xy - 0.5), vec2(0.497)))) return 1.0;
    float dot_ = 1.0 / 2048.0;
    return (texture(map, q + vec3(-0.6, -1.1, 0.0) * dot_) + texture(map, q + vec3(1.1, -0.6, 0.0) * dot_)
      + texture(map, q + vec3(0.6, 1.1, 0.0) * dot_) + texture(map, q + vec3(-1.1, 0.6, 0.0) * dot_)) * 0.25;
  }
  // The shadow that hills, rims and stones throw, from the finest picture that reaches here.
  float shadeAt(vec3 at, vec3 up) {
    float far = length(at.xz);
    if (far < ${REACH[0].toFixed(1)}) return shadeIn(shade0, toShade[0], at + up * shadeDots.x * 1.6);
    if (far < ${REACH[1].toFixed(1)}) return shadeIn(shade1, toShade[1], at + up * shadeDots.y * 1.6);
    if (far < ${REACH[2].toFixed(1)}) return shadeIn(shade2, toShade[2], at + up * shadeDots.z * 1.6);
    return 1.0;
  }
  void RE_Direct_Moon(const in IncidentLight light, const in vec3 p, const in vec3 n, const in vec3 eye,
      const in vec3 coat, const in LambertMaterial material, inout ReflectedLight sum) {
    float lit = dustLight(dot(n, light.direction), dot(n, eye), dot(light.direction, eye));
    sum.directDiffuse += lit * light.color * groundShade * BRDF_Lambert(material.diffuseColor);
  }
  #undef RE_Direct
  #define RE_Direct RE_Direct_Moon`;

/** Craters and grit that are too small for the mesh, each size as far as the eye can see it. */
const GROUND_NORMAL = /* glsl */ `
  vec3 up = normalize(upHere);
  vec2 q = onMoon.xz + groundMoved.xz;
  // On a wall the pattern runs down it, and layers of old lava show.
  float wall = smoothstep(0.78, 0.55, up.y);
  if (up.y < 0.66) q = vec2(dot(onMoon.xz, normalize(vec2(-up.z, up.x) + 1e-4)), onMoon.y * 1.7);
  float far = length(onMoon.xz);
  float dot_ = max(length(dFdx(onMoon.xz)), length(dFdy(onMoon.xz)));
  vec2 lean = vec2(0.0);
  float tone = -0.75 * wall * (0.7 + 0.6 * texture2D(tileMap, vec2(q.x * 0.004, onMoon.y * 0.09)).b);
  float size = 0.86;
  mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
  // The mesh itself has everything that is larger than a thirtieth of the distance.
  float mesh_ = max(0.35, far * 0.03);
  for (int i = 0; i < 6; i++) {
    float seen = smoothstep(1.1, 0.2, dot_ / (size * 0.05)) * smoothstep(9.0, 2.0, size * 0.09 / mesh_);
    vec4 t = texture2D(tileMap, q / size);
    lean = turn * lean + (t.rg * 2.0 - 1.0) * seen;
    tone += (t.b - 0.46) * smoothstep(1.4, 0.3, dot_ / (size * 0.05));
    // Back in the order in which the ground was turned.
    q = turn * q + 3.7;
    size *= 7.3;
  }
  // Back into the directions of the ground: the last pattern was turned five times.
  for (int i = 0; i < 5; i++) lean = lean * turn;
  vec3 dusty = normalize(up - vec3(lean.x, 0.0, lean.y) * 0.62);
  normal = normalize((viewMatrix * vec4(dusty, 0.0)).xyz);
  groundShade = shadeAt(onMoon, up);`;

const ROCK_NORMAL = /* glsl */ `
  vec3 up = normalize(upHere);
  vec3 side = abs(up);
  vec2 q = side.y > side.x && side.y > side.z ? onMoon.xz : side.x > side.z ? onMoon.zy : onMoon.xy;
  vec4 t = texture2D(tileMap, q * 0.55);
  vec4 fine = texture2D(tileMap, q * 2.9 + 0.3);
  vec2 lean = (t.rg * 2.0 - 1.0) * 0.5 + (fine.rg * 2.0 - 1.0) * 0.4;
  vec3 push = side.y > side.x && side.y > side.z ? vec3(lean.x, 0.0, lean.y) : side.x > side.z ? vec3(0.0, lean.y, lean.x) : vec3(lean, 0.0);
  float tone = (t.b - 0.46) * 0.8 + (fine.a - 0.55) * 0.5;
  normal = normalize((viewMatrix * vec4(normalize(up - push), 0.0)).xyz);
  groundShade = shadeAt(onMoon, up);`;

/** Gives a shader the shadows of the ground, and tells it where on the ground each dot lies. */
export function layGround(shader: WebGLProgramParametersWithUniforms, marks: Regolith): void {
  Object.assign(shader.uniforms, {
    tileMap: marks.tile,
    sunWay: marks.sun,
    shade0: marks.shades[0],
    shade1: marks.shades[1],
    shade2: marks.shades[2],
    toShade: marks.toShade,
    shadeDots: marks.dots,
    groundMoved: marks.moved,
    swept: marks.swept,
  });
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', 'varying vec3 onMoon;\nvarying vec3 upHere;\nvoid main() {')
    .replace(
      '#include <project_vertex>',
      /* glsl */ `#include <project_vertex>
        vec4 there = vec4(transformed, 1.0);
        vec3 leans = objectNormal;
        #ifdef USE_INSTANCING
          there = instanceMatrix * there;
          mat3 turned = mat3(instanceMatrix);
          leans = turned * (leans / vec3(dot(turned[0], turned[0]), dot(turned[1], turned[1]), dot(turned[2], turned[2])));
        #endif
        onMoon = (modelMatrix * there).xyz;
        upHere = normalize(leans);`,
    );
}

/** The material of the ground, or of the stones on it. */
export function moonSurface(rock: boolean): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ color: 0xffffff });
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    layGround(shader, regolith);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <lights_lambert_pars_fragment>',
        `#include <lights_lambert_pars_fragment>\n${PARTS}`,
      )
      .replace('#include <normal_fragment_maps>', rock ? ROCK_NORMAL : GROUND_NORMAL)
      .replace(
        '#include <lights_lambert_fragment>',
        /* glsl */ `
          float bright_ = ${ALBEDO.toFixed(3)} * (1.0 + 0.62 * tone) ${rock ? '* 1.25' : ''};
          ${
            rock
              ? ''
              : `// The gas has blown the finest dust away, and what lies under it is paler.
          float round_ = length(onMoon.xz);
          float streak = texture2D(tileMap, vec2(atan(onMoon.z, onMoon.x) * 0.95, round_ * 0.004)).b;
          bright_ *= 1.0 + swept * 0.3 * smoothstep(17.0, 1.5, round_ * (0.75 + 1.1 * (1.0 - streak)));`
          }
          diffuseColor.rgb = bright_ * vec3(1.03, 1.0, 0.955);
          #include <lights_lambert_fragment>`,
      )
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 1.0;');
  };
  material.customProgramCacheKey = () => (rock ? 'moon rock' : 'moon ground');
  return material;
}
