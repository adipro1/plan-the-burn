import {
  Color,
  type Material,
  type Texture,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three';

/** Values that every outdoor surface reads. One place changes them for all. */
export const outdoor = {
  /** The sky as a small picture: across is the angle from the Sun, up is the height. */
  sky: { value: null as Texture | null },
  detail: { value: null as Texture | null },
  /** What the lamps shine on, seen from above. */
  stain: { value: null as Texture | null },
  sun: { value: new Vector3(0, 1, 0) },
  /** How fast far things fade into the air, per metre. */
  haze: { value: 0.000055 },
  /** How bright the lamps are: inside, outside. */
  lampsInside: { value: 1 },
  lampsOutside: { value: 0 },
  time: { value: 0 },
  /** Whether the shadows of clouds fall on things. Not in space. */
  clouds: { value: 1 },
  /** The fire of a launch lights everything around it. */
  fireAt: { value: new Vector3() },
  fireColor: { value: new Color(0, 0, 0) },
};

/** Reads the sky picture for a direction. */
export const SKY_LOOKUP = /* glsl */ `
  uniform sampler2D skyMap;
  uniform vec3 sunDirection;
  vec2 skyPlace(vec3 ray) {
    vec2 a = normalize(ray.xz + vec2(1e-5, 0.0));
    vec2 b = normalize(sunDirection.xz + vec2(1e-5, 0.0));
    float turn = acos(clamp(dot(a, b), -1.0, 1.0)) / 3.14159265;
    float up = asin(clamp(ray.y, -1.0, 1.0)) / 1.5707963;
    return vec2(turn, 0.5 + 0.5 * sign(up) * sqrt(abs(up)));
  }
  vec3 skyIn(vec3 ray) { return texture2D(skyMap, skyPlace(ray)).rgb; }`;

const HEAD = /* glsl */ `
  ${SKY_LOOKUP}
  uniform sampler2D detailMap;
  uniform float hazeAmount;
  uniform float lampsInside;
  uniform float lampsOutside;
  uniform float windTime;
  uniform float cloudAmount;
  uniform sampler2D groundLight;
  uniform vec3 fireAt;
  uniform vec3 fireColor;
  varying vec3 onLand;
  // Light of the engines, on the sides that face them.
  vec3 fireLight(vec3 side) {
    if (fireColor.r <= 0.0) return vec3(0.0);
    vec3 way = fireAt - onLand;
    float far2 = dot(way, way);
    float faced = dot((viewMatrix * vec4(way, 0.0)).xyz, side) / sqrt(far2 + 0.01);
    return fireColor * max(faced * 0.85 + 0.15, 0.0) / (1.0 + far2 / 180.0);
  }
  // Soft shadows of clouds that drift over the land.
  float cloudShade(vec3 at) {
    vec2 p = at.xz + sunDirection.xz / max(sunDirection.y, 0.15) * 900.0 + vec2(windTime * 9.0, windTime * 3.0);
    float n = texture2D(detailMap, p / 5200.0, 2.0).r * 0.7 + texture2D(detailMap, p / 1700.0, 2.0).g * 0.3;
    return mix(1.0, mix(0.52, 1.0, smoothstep(0.62, 0.50, n)), cloudAmount);
  }`;

const HAZE = /* glsl */ `
  {
    vec3 away = onLand - cameraPosition;
    float far = length(away);
    // Haze lies low, so less of it is in the way when looking from high up.
    float low = exp(-max(cameraPosition.y, 0.0) / 2600.0);
    float veil = 1.0 - exp(-far * hazeAmount * (0.35 + 0.65 * low));
    outgoingLight = mix(outgoingLight, skyIn(normalize(vec3(away.x, max(away.y, 0.0) + 0.02 * far, away.z))), veil);
  }`;

/** Width of the picture of the lamp light, m. */
export const STAIN_WIDTH = 224;
const ON_GROUND = /* glsl */ `
  vec2 stainAt = onLand.xz / ${STAIN_WIDTH.toFixed(1)} + 0.5;
  if (lampsOutside > 0.0 && abs(stainAt.x - 0.5) < 0.498 && abs(stainAt.y - 0.5) < 0.498) {
    vec3 stainHere = texture2D(groundLight, stainAt).rgb;
    lampLight = vec2(stainHere.b, stainHere.g * stainHere.g * 1.7);
  }`;

export interface OutdoorOptions {
  /** The baked light of a building: how much sky each spot sees, and its lamps. */
  readonly light?: Texture;
  /** Extra uniforms and shader parts. `color` runs after the colour has been read. */
  /** Lit by the lamps like the ground it stands on. */
  readonly onGround?: boolean;
  readonly uniforms?: Record<string, { value: unknown }>;
  readonly vertexHead?: string;
  readonly vertex?: string;
  readonly head?: string;
  readonly color?: string;
  readonly glow?: string;
  readonly shade?: string;
}

/** Adds haze, cloud shadows and baked light to one of Three.js's own materials. */
export function makeOutdoor<T extends Material>(material: T, options: OutdoorOptions = {}): T {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, {
      skyMap: outdoor.sky,
      detailMap: outdoor.detail,
      sunDirection: outdoor.sun,
      hazeAmount: outdoor.haze,
      lampsInside: outdoor.lampsInside,
      lampsOutside: outdoor.lampsOutside,
      windTime: outdoor.time,
      cloudAmount: outdoor.clouds,
      groundLight: outdoor.stain,
      fireAt: outdoor.fireAt,
      fireColor: outdoor.fireColor,
      ...options.uniforms,
    });
    if (options.light) shader.uniforms['lightMapBaked'] = { value: options.light };
    const lit = options.light !== undefined;
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `varying vec3 onLand; uniform float windTime; ${lit ? 'varying vec2 onLight;' : ''}\n${options.vertexHead ?? ''}\nvoid main() {${lit ? 'onLight = uv;' : ''}`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${options.vertex ?? ''}`)
      .replace(
        '#include <project_vertex>',
        /* glsl */ `#include <project_vertex>
        vec4 landPlace = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          landPlace = instanceMatrix * landPlace;
        #endif
        onLand = (modelMatrix * landPlace).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `${HEAD}\n${lit ? 'varying vec2 onLight; uniform sampler2D lightMapBaked;' : ''}\n${options.head ?? ''}\nvoid main() {\nfloat openSky = 1.0; vec2 lampLight = vec2(0.0);`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        ${lit ? 'vec3 bakedLight = texture2D(lightMapBaked, onLight).rgb; openSky = bakedLight.r; lampLight = bakedLight.gb * bakedLight.gb * 12.0;' : ''}
        ${options.onGround ? ON_GROUND : ''}
        ${options.color ?? ''}`,
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= openSky;
        reflectedLight.indirectSpecular *= openSky;
        ${options.shade ?? ''}
        reflectedLight.directDiffuse *= cloudShade(onLand);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * (fireLight(normal) + vec3(1.0, 0.93, 0.82) * lampLight.x * lampsInside + vec3(1.0, 0.80, 0.56) * lampLight.y * lampsOutside);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `${options.glow ?? ''}\n${HAZE}\n#include <opaque_fragment>`,
      );
  };
  // Materials with other shader parts must not share a program.
  material.customProgramCacheKey = () =>
    [
      options.light ? 1 : 0,
      options.onGround ? 1 : 0,
      options.vertex,
      options.color,
      options.glow,
      options.shade,
    ].join('|');
  return material;
}
