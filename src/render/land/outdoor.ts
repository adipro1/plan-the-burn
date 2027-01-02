import {
  Color,
  type Material,
  ShaderChunk,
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
  /** Where the light on the land comes from: the Sun, or the Moon at night. */
  sun: { value: new Vector3(0, 1, 0) },
  /** Where the Sun really is, also below the horizon. The sky and everything in space need it. */
  trueSun: { value: new Vector3(0, 1, 0) },
  /** 0 by day, 1 when it is really dark. */
  night: { value: 0 },
  /** The share of windows with light behind them. */
  windows: { value: 0 },
  /** How dark the flat shadows of people and trucks are. */
  shade: { value: 0.5 },
  /** How fast far things fade into the air, per metre. */
  haze: { value: 0.000055 },
  /** How bright the lamps are: inside, outside. */
  lampsInside: { value: 1 },
  lampsOutside: { value: 0 },
  /** 1 on the last evening of the story: no Moon and no thin clouds, only stars. */
  clear: { value: 0 },
  /** 1 when somebody has switched off everything that shines by itself, on that evening. */
  dark: { value: 0 },
  time: { value: 0 },
  /** The colour of the meadows in this month, as a factor. */
  season: { value: new Color(1, 1, 1) },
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
  uniform vec3 trueSun;
  vec2 skyPlace(vec3 ray) {
    vec2 a = normalize(ray.xz + vec2(1e-5, 0.0));
    vec2 b = normalize(trueSun.xz + vec2(1e-5, 0.0));
    float turn = acos(clamp(dot(a, b), -1.0, 1.0)) / 3.14159265;
    float up = asin(clamp(ray.y, -1.0, 1.0)) / 1.5707963;
    return vec2(turn, 0.5 + 0.5 * sign(up) * sqrt(abs(up)));
  }
  vec3 skyIn(vec3 ray) { return texture2D(skyMap, skyPlace(ray)).rgb; }`;

/**
 * How strongly something glows, for the shine around bright things. It is written where a picture
 * has its cover, as 1 minus the glow, so smoke in front of a flame hides its shine too.
 */
export const GLOW = /* glsl */ `
  float glowOf(vec3 c) {
    #ifdef TONE_MAPPING
      return clamp((max(c.r, max(c.g, c.b)) * toneMappingExposure - 3.0) / 9.0, 0.0, 1.0);
    #else
      return 0.0;
    #endif
  }`;

/**
 * The Sun has two shadow pictures: a fine one around the place the camera looks at, and a coarse
 * one for the whole land. The edges are smoothed with fixed weights, so they show no grain.
 */
const SHADOW = /* glsl */ `
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
  // Nine reads that each mix four spots, weighted like a soft round brush five spots wide.
  float softShadow(sampler2DShadow map, float size, vec3 at) {
    vec2 uv = at.xy * size;
    vec2 base = floor(uv + 0.5);
    vec2 st = uv + 0.5 - base;
    base = (base - 0.5) / size;
    vec2 w0 = 4.0 - 3.0 * st, w1 = vec2(7.0), w2 = 1.0 + 3.0 * st;
    vec2 o0 = ((3.0 - 2.0 * st) / w0 - 2.0) / size, o1 = ((3.0 + st) / w1) / size, o2 = (st / w2 + 2.0) / size;
    float s = w0.x * w0.y * texture(map, vec3(base + o0, at.z));
    s += w1.x * w0.y * texture(map, vec3(base + vec2(o1.x, o0.y), at.z));
    s += w2.x * w0.y * texture(map, vec3(base + vec2(o2.x, o0.y), at.z));
    s += w0.x * w1.y * texture(map, vec3(base + vec2(o0.x, o1.y), at.z));
    s += w1.x * w1.y * texture(map, vec3(base + o1, at.z));
    s += w2.x * w1.y * texture(map, vec3(base + vec2(o2.x, o1.y), at.z));
    s += w0.x * w2.y * texture(map, vec3(base + vec2(o0.x, o2.y), at.z));
    s += w1.x * w2.y * texture(map, vec3(base + vec2(o1.x, o2.y), at.z));
    s += w2.x * w2.y * texture(map, vec3(base + o2, at.z));
    return s / 144.0;
  }
  // One read that mixes four spots. Enough for leaves, and for everything far away.
  float plainShadow(sampler2DShadow map, vec3 at) { return texture(map, at); }
  float landShadow() {
    #ifdef PLAIN_SHADOW
      bool plain = true;
    #else
      vec3 fromEye = onLand - cameraPosition;
      bool plain = dot(fromEye, fromEye) > 40000.0;
    #endif
    vec3 near = vDirectionalShadowCoord[0].xyz;
    vec2 rim = abs(near.xy - 0.5) * 2.0;
    float out_ = smoothstep(0.86, 0.98, max(rim.x, rim.y));
    float shadow = 1.0;
    if (out_ < 1.0 && near.z < 1.0) {
      near.z += directionalLightShadows[0].shadowBias;
      shadow = plain ? plainShadow(directionalShadowMap[0], near) : softShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize.x, near);
    }
    if (out_ > 0.0) {
      vec3 far = vDirectionalShadowCoord[1].xyz;
      vec2 edge = abs(far.xy - 0.5);
      float wide = 1.0;
      if (max(edge.x, edge.y) < 0.5 && far.z < 1.0) {
        far.z += directionalLightShadows[1].shadowBias;
        wide = plain ? plainShadow(directionalShadowMap[1], far) : softShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize.x, far);
      }
      shadow = mix(shadow, wide, out_);
    }
    return shadow;
  }
  #endif`;

/** Three.js would ask one shadow picture per light. Here one Sun asks both. */
const LIGHTS = ShaderChunk.lights_fragment_begin.replace(
  /#if \( NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\s*#endif/,
  /* glsl */ `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
    getDirectionalLightInfo( directionalLights[ 0 ], directLight );
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
      // Sides that face away from the Sun are dark without asking. Leaves let light through.
      #ifdef DOUBLE_SIDED
        if ( receiveShadow ) directLight.color *= landShadow();
      #else
        if ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) directLight.color *= landShadow();
      #endif
    #endif
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  #endif`,
);

const HEAD = /* glsl */ `
  ${SKY_LOOKUP}
  ${GLOW}
  varying vec3 onLand;
  ${SHADOW}
  uniform sampler2D detailMap;
  uniform float hazeAmount;
  uniform float lampsInside;
  uniform float lampsOutside;
  uniform float windTime;
  uniform vec3 season;
  uniform float cloudAmount;
  uniform sampler2D groundLight;
  uniform vec3 fireAt;
  uniform vec3 fireColor;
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
    if (cloudAmount <= 0.0) return 1.0;
    vec2 p = at.xz + sunDirection.xz / max(sunDirection.y, 0.15) * 900.0 + vec2(windTime * 9.0, windTime * 3.0);
    vec2 both = texture2D(detailMap, p / 4300.0, 2.0).rg;
    float n = both.r * 0.7 + both.g * 0.3;
    return mix(1.0, mix(0.52, 1.0, smoothstep(0.62, 0.50, n)), cloudAmount);
  }`;

const HAZE = /* glsl */ `
  {
    vec3 away = onLand - cameraPosition;
    float far = length(away);
    // Haze lies low, so less of it is in the way when looking from high up.
    float low = exp(-max(cameraPosition.y, 0.0) / 2600.0);
    float veil = 1.0 - exp(-far * hazeAmount * (0.35 + 0.65 * low));
    // Close things need no haze, and so no look at the sky.
    veil = max(veil - 0.006, 0.0);
    if (veil > 0.0) outgoingLight = mix(outgoingLight, skyIn(normalize(vec3(away.x, max(away.y, 0.0) + 0.02 * far, away.z))), veil);
  }`;

/** Width of the picture of the lamp light, m. */
export const STAIN_WIDTH = 224;
const ON_GROUND = /* glsl */ `
  vec2 stainAt = onLand.xz / ${STAIN_WIDTH.toFixed(1)} + 0.5;
  if (lampsOutside > 0.0 && abs(stainAt.x - 0.5) < 0.498 && abs(stainAt.y - 0.5) < 0.498) {
    vec3 stainHere = texture2D(groundLight, stainAt).rgb;
    lampLight = vec2(stainHere.b, stainHere.g * stainHere.g * 1.7);
  }`;

/** For things that shine by themselves and are not lit. */
export function addGlow(material: Material): void {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${GLOW}\nvoid main() {`)
      .replace(
        '#include <opaque_fragment>',
        '#include <opaque_fragment>\ngl_FragColor.a = 1.0 - glowOf(outgoingLight);',
      );
  };
  material.customProgramCacheKey = () => 'glow';
}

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
      trueSun: outdoor.trueSun,
      hazeAmount: outdoor.haze,
      lampsInside: outdoor.lampsInside,
      lampsOutside: outdoor.lampsOutside,
      windTime: outdoor.time,
      season: outdoor.season,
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
        #if NUM_DIR_LIGHTS > 0
          // The sky is brighter around the Sun, so sides in the shade are not all the same.
          reflectedLight.indirectDiffuse *= 0.84 + 0.28 * smoothstep(-1.0, 1.0, dot(normal, directionalLights[0].direction));
        #endif
        ${options.shade ?? ''}
        reflectedLight.directDiffuse *= cloudShade(onLand);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * (fireLight(normal) + vec3(1.0, 0.93, 0.82) * lampLight.x * lampsInside + vec3(1.0, 0.80, 0.56) * lampLight.y * lampsOutside);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `${options.glow ?? ''}\n${HAZE}\n#include <opaque_fragment>
        #ifdef OPAQUE
          gl_FragColor.a = 1.0 - glowOf(outgoingLight);
        #endif`,
      )
      .replace('#include <lights_fragment_begin>', LIGHTS);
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
