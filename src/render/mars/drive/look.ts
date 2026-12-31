import {
  MeshLambertMaterial,
  ShaderMaterial,
  type Texture,
  Vector4,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { GLOW } from '../../land/outdoor.ts';
import { createRegolith } from '../../moon/regolith.ts';
import { AIR, FADES, SKY_THICK } from '../air.ts';
import { marsSurface } from '../surface.ts';

/**
 * The light and the air of the drive. The landing shows one hour of a clear day. Here the days go by:
 * morning, a blue evening, and storms that take the light away. The values are apart from those of the
 * landing, so both can be in memory at the same time.
 */
export const createLook = () => ({
  marks: createRegolith(),
  power: { value: 9 },
  high: { value: 2 },
  sand: { value: 0.35 },
  noise: { value: null as Texture | null },
  /** How much more dust than on a clear day. */
  thick: { value: 2 },
  /** 1 when the Sun is at the horizon. */
  dusk: { value: 0 },
  storm: { value: 0 },
  /** Where the drill went in, and how wide the hole is, m. `w` is 0 where nobody has drilled. */
  drilled: { value: new Vector4() },
  /** How far it has got, 0 to 1. */
  fresh: { value: 0 },
});
export type DriveLook = ReturnType<typeof createLook>;

const uniformsOf = (look: DriveLook) => ({
  airHigh: look.high,
  airPower: look.power,
  airThick: look.thick,
  airDusk: look.dusk,
  airStorm: look.storm,
});

/** Takes the place of the air of the landing, with the same two functions. */
export const DRIVE_AIR = /* glsl */ `
  uniform float airHigh;
  uniform float airPower;
  uniform float airThick;
  uniform float airDusk;
  uniform float airStorm;
  vec3 dustAt(vec3 ray, vec3 sun) {
    float c = dot(ray, sun);
    float rise = clamp(ray.y, 0.0, 1.0);
    vec3 color = mix(vec3(0.72, 0.475, 0.30), vec3(0.88, 0.64, 0.44), 0.5 + 0.5 * c);
    // Higher up there is less of it, so the sky gets deeper.
    color *= 1.22 - 0.42 * smoothstep(0.02, 0.8, rise);
    vec3 late = mix(vec3(0.42, 0.265, 0.185), vec3(0.62, 0.47, 0.39), smoothstep(-0.4, 0.9, c));
    late *= 1.0 - 0.5 * smoothstep(0.0, 0.6, rise);
    color = mix(color, late, airDusk);
    // Fine dust throws only blue straight ahead. In the evening the light has a long way through it.
    vec3 blue = vec3(0.40, 0.52, 0.72) * (0.55 * exp((c - 1.0) * 26.0) + 1.1 * exp((c - 1.0) * 160.0));
    vec3 wide = vec3(0.30, 0.52, 0.86) * (0.62 * exp((c - 1.0) * 9.0) + 1.0 * exp((c - 1.0) * 42.0) + 1.5 * exp((c - 1.0) * 300.0));
    color = mix(color, color * vec3(0.72, 0.86, 1.0), airDusk * exp((c - 1.0) * 5.0)) + mix(blue, wide, airDusk);
    color = mix(color, vec3(0.50, 0.275, 0.135) * (0.8 + 0.25 * c), airStorm * 0.96);
    return color * airPower * 0.088 * smoothstep(-0.12, 0.3, sun.y);
  }
  float dustTo(float far, float rise) {
    float mean = exp(-max(airHigh, 0.0) / ${FADES.toFixed(1)});
    float climbs = far * rise / ${FADES.toFixed(1)};
    float along = abs(climbs) < 0.01 ? 1.0 : (1.0 - exp(-climbs)) / climbs;
    return 1.0 - exp(-far * mean * along * airThick * ${(SKY_THICK / FADES).toExponential(4)} * 0.72);
  }`;

/** The ground or the stones of the landing in this air. */
export const driveSurface =
  (look: DriveLook) =>
  (rock: boolean): MeshLambertMaterial => {
    const material = marsSurface(rock);
    dress(material, look, rock ? 'drive rock' : 'drive ground');
    return material;
  };

/**
 * The landing looks at the ground from the height of a house, the drive from the height of a wheel.
 * So near, the small pits that it shares with the Moon would be wrong: here the air burns up what makes
 * them. Wind, gravel and crusts take their place.
 */
const nearer = (code: string): string =>
  code
    // A number between -1 and 1 for both directions, from patterns that know nothing of each other.
    .replace(
      'uniform sampler2D noiseMap;',
      `uniform sampler2D noiseMap;
      vec2 rough(vec2 p) { return texture2D(noiseMap, p).rb * 2.0 - 1.0; }
      // Turned against each other, two patterns repeat so rarely that nobody sees it.
      const mat2 ASIDE = mat2(0.829, 0.559, -0.559, 0.829);
      const mat2 ACROSS = mat2(0.374, -0.927, 0.927, 0.374);`,
    )
    .replace(
      '(texture2D(tileMap, q / 1.7).rg * 2.0 - 1.0) * 0.8',
      '(rough(ASIDE * q * 0.83) * 0.22 + rough(ACROSS * q * 2.71) * 0.42)',
    )
    .replace(
      '(texture2D(tileMap, q.yx / 7.9 + 0.4).gr * 2.0 - 1.0) * 0.5',
      'rough(q.yx * 0.31 + 0.4) * 0.16',
    )
    .replace(
      '(texture2D(tileMap, q / 41.0 + 0.2).rg * 2.0 - 1.0) * 0.16',
      '(texture2D(tileMap, q / 41.0 + 0.2).rg * 2.0 - 1.0) * 0.10',
    )
    .replace(
      'float grains = texture2D(noiseMap, q * 1.9).b;',
      `// Only the grains and not the clouds they come from: the sharp pattern without the soft one.
       vec2 g1 = ASIDE * q * 1.13, g2 = ACROSS * q * 2.71;
       float grains = 0.5 + texture2D(noiseMap, g1).b - texture2D(noiseMap, g1, 4.0).b
         + 0.6 * (texture2D(noiseMap, g2).a - texture2D(noiseMap, g2, 4.0).a);`,
    )
    .replace(
      /soil \*= 1\.0 - 0\.5 \* bare \* smoothstep\(0\.60, 0\.72, grains\).*;/,
      `float close2 = smoothstep(0.010, 0.0025, dot_);
       soil *= 1.0 + close2 * bare * (0.16 * smoothstep(0.50, 0.42, grains) - 0.30 * smoothstep(0.57, 0.66, grains));`,
    )
    // Stones: worn by sand, not pitted.
    .replace('vec4 t = texture2D(tileMap, q * 0.55);', 'vec4 t = texture2D(noiseMap, q * 0.8);')
    .replace(
      'vec4 fine = texture2D(tileMap, q * 2.9 + 0.3);',
      'vec4 fine = texture2D(noiseMap, q * 4.3 + 0.3);',
    )
    // Real pictures of the place are less orange than people think.
    .replace('diffuseColor.rgb = soil;', 'diffuseColor.rgb = soil * vec3(0.94, 1.03, 1.14);')
    .replace(
      'gl_FragColor.rgb = mix(gl_FragColor.rgb, dustAt(way_, sunWay), hazy);',
      'if (hazy > 0.003) gl_FragColor.rgb = mix(gl_FragColor.rgb, dustAt(way_, sunWay), hazy);',
    );

function dress(
  material: MeshLambertMaterial,
  look: DriveLook,
  key: string,
  change: (code: string) => string = (code) => code,
  more: Record<string, { value: unknown }> = {},
): void {
  const before = material.onBeforeCompile.bind(material);
  const { marks } = look;
  // The haze is in the shader already.
  material.fog = false;
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, gl) => {
    before(shader, gl);
    Object.assign(shader.uniforms, uniformsOf(look), {
      noiseMap: look.noise,
      sandHere: look.sand,
      tileMap: marks.tile,
      sunWay: marks.sun,
      shade0: marks.shades[0],
      shade1: marks.shades[1],
      shade2: marks.shades[2],
      toShade: marks.toShade,
      shadeDots: marks.dots,
      groundMoved: marks.moved,
      swept: marks.swept,
      ...more,
    });
    shader.fragmentShader = change(nearer(shader.fragmentShader.replace(AIR, DRIVE_AIR)));
  };
  material.customProgramCacheKey = () => key;
}

/** What the finds are made of. The number tells the one shader which. */
export const STUFF = { stone: 0, layers: 1, clay: 2, salt: 3, river: 4, pebble: 5 } as const;
export type Stuff = keyof typeof STUFF;

/** Stone that water has laid down, one program for all kinds. */
export function findSurface(look: DriveLook, stuff: Stuff): MeshLambertMaterial {
  const material = marsSurface(true);
  dress(
    material,
    look,
    'drive find',
    (code) =>
      code
        .replace(
          'uniform float sandHere;',
          'uniform float sandHere;\nuniform float stuff;\nuniform vec4 drilled;\nuniform float fresh;',
        )
        .replace(
          '(t.rg * 2.0 - 1.0) * 0.5 + (fine.rg * 2.0 - 1.0) * 0.4',
          '(t.rg * 2.0 - 1.0) * 0.12 + (fine.rg * 2.0 - 1.0) * 0.38',
        )
        .replace(
          'diffuseColor.rgb = soil *',
          /* glsl */ `
          float roof = smoothstep(0.62, 0.9, up.y);
          vec4 blot = texture2D(noiseMap, onMoon.xz * 0.21 + onMoon.y * 0.13);
          vec4 crumb = texture2D(noiseMap, q * 1.3);
          vec3 veil = vec3(0.34, 0.165, 0.085);
          if (stuff > 0.5) {
            // Fine lines, one for every flood. Crossed ones were laid down by water that ran.
            float steep = stuff > 3.5 ? 0.34 * sin(floor(onMoon.y * 7.0) * 2.4) : 0.04;
            float y = onMoon.y + steep * (onMoon.x + onMoon.z * 0.7) + 0.018 * (blot.g - 0.5);
            float fines = texture2D(noiseMap, vec2(y * 4.3, 0.37)).r;
            float thin = texture2D(noiseMap, vec2(y * 15.0, 0.71 + blot.r * 0.02)).g;
            float line_ = smoothstep(0.34, 0.66, fines) * 0.65 + smoothstep(0.35, 0.65, thin) * 0.35;
            vec3 pale = vec3(0.335, 0.205, 0.135), deep = vec3(0.155, 0.088, 0.062);
            if (stuff > 1.5 && stuff < 2.5) { pale = vec3(0.265, 0.235, 0.172); deep = vec3(0.165, 0.152, 0.120); }
            if (stuff > 2.5 && stuff < 3.5) { pale = vec3(0.31, 0.172, 0.108); deep = vec3(0.18, 0.098, 0.066); }
            if (stuff > 3.5 && stuff < 4.5) { pale = vec3(0.30, 0.205, 0.150); deep = vec3(0.15, 0.100, 0.078); }
            if (stuff > 4.5) {
              vec3 dice = fract(sin(vec3(dot(floor(onMoon * 9.0), vec3(12.9, 78.2, 37.7))) + vec3(0.0, 2.1, 4.3)) * 43758.5);
              soil = mix(vec3(0.13, 0.10, 0.092), vec3(0.33, 0.25, 0.20), dice.x) * (0.86 + 0.28 * crumb.g);
              soil = mix(soil, veil, 0.30 * roof * blot.b);
            } else {
              soil = mix(deep, pale, mix(line_, 0.62 + 0.3 * (crumb.r - 0.5), roof)) * (0.80 + 0.42 * crumb.g);
              float dusty_ = roof * smoothstep(0.42, 0.72, blot.r + 0.22 * (crumb.b - 0.5));
              soil = mix(soil, veil, (stuff > 1.5 && stuff < 3.5 ? 0.7 : 0.72) * dusty_);
            }
            if (stuff > 1.5 && stuff < 2.5) {
              // Mud that dried: cracks between plates as wide as a hand.
              vec2 g = onMoon.xz * 6.4 + 1.3 * (blot.rg - 0.5) + 0.35 * (crumb.rg - 0.5), c = floor(g), f = g - c;
              float a = 9.0, b = 9.0;
              for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
                vec2 n = vec2(i, j), p = c + n;
                vec2 at_ = n + 0.18 + 0.64 * fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5) - f;
                float d = length(at_);
                if (d < a) { b = a; a = d; } else b = min(b, d);
              }
              // Some gape, and some are full of dust again.
              float open_ = 0.03 + 0.09 * smoothstep(0.35, 0.65, blot.b);
              float crack = smoothstep(open_, open_ * 0.25, b - a) * roof;
              soil = mix(soil, mix(veil * 0.75, vec3(0.085, 0.058, 0.044), smoothstep(0.4, 0.55, blot.b)), crack * 0.8) * (1.0 + 0.16 * (a - 0.4));
            }
            if (stuff > 2.5 && stuff < 3.5) {
              // Salt that came out of the water fills the cracks.
              float v1 = abs(texture2D(noiseMap, q * 0.31 + 0.13).g - 0.5 + 0.10 * (crumb.r - 0.5));
              float v2 = abs(texture2D(noiseMap, q * 0.52 + 0.47).a - 0.5);
              float vein = max(smoothstep(0.015, 0.004, v1), 0.7 * smoothstep(0.008, 0.002, v2));
              float crust = smoothstep(0.60, 0.70, blot.b + 0.2 * (crumb.g - 0.5));
              soil = mix(soil, vec3(0.60, 0.53, 0.46), max(vein, 0.72 * crust));
            }
          }
          if (drilled.w > 0.0) {
            // Inside it is not red. The powder of the drill lies around the hole.
            float r_ = length(onMoon.xz - drilled.xz);
            float ring_ = r_ * (0.80 + 0.45 * crumb.g);
            soil = mix(soil, vec3(0.27, 0.315, 0.35) * (0.86 + 0.3 * crumb.b), fresh * roof * smoothstep(drilled.w * 4.6, drilled.w * 2.9, ring_));
            soil *= mix(1.0, 0.07, fresh * roof * smoothstep(drilled.w * 1.06, drilled.w * 0.94, r_));
          }
          diffuseColor.rgb = soil *`,
        ),
    {
      stuff: { value: STUFF[stuff] },
      drilled: look.drilled,
      fresh: look.fresh,
    },
  );
  return material;
}

/** The whole sky as one page behind everything: dust, the small Sun, and at dusk the first stars. */
export function skyPaint(look: DriveLook, unproject: { value: unknown }): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniformsOf(look), sun: look.marks.sun, unproject, noiseMap: look.noise },
    vertexShader: /* glsl */ `
      uniform mat4 unproject;
      varying vec3 way;
      void main() {
        vec4 far = unproject * vec4(position.xy, 1.0, 1.0);
        way = far.xyz / far.w;
        // Behind everything, so only the open part of the picture has to be worked out.
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sun;
      uniform sampler2D noiseMap;
      varying vec3 way;
      ${GLOW}
      ${DRIVE_AIR}
      void main() {
        vec3 ray = normalize(way);
        vec3 color = dustAt(normalize(vec3(ray.x, max(ray.y, 0.0), ray.z)), sun);
        // Long thin clouds of ice, high up.
        float rise = max(ray.y, 0.02);
        vec2 up = ray.xz / (rise + 0.12);
        float thin = texture2D(noiseMap, up * vec2(0.035, 0.11) + 0.2).r * 0.6 + texture2D(noiseMap, up * vec2(0.09, 0.31)).g * 0.4;
        float cloud = smoothstep(0.52, 0.80, thin) * smoothstep(0.03, 0.22, ray.y) * (1.0 - airStorm);
        color += cloud * mix(vec3(0.13, 0.11, 0.10), vec3(0.16, 0.19, 0.24), airDusk) * airPower * 0.09;
        // Never even: it hangs in veils.
        color *= 1.0 + 0.10 * airStorm * (texture2D(noiseMap, up * 0.09).b - 0.5) * 2.0;
        float r = acos(clamp(dot(ray, sun), -1.0, 1.0));
        float through = (1.0 - airStorm * 0.97) * mix(1.0, 0.20, airDusk);
        vec3 disc = mix(vec3(1.0, 0.97, 0.94), vec3(0.86, 0.94, 1.0), airDusk);
        color += through * disc * (smoothstep(0.0062, 0.0046, r) * 40.0 + 0.0004 / (r * r + 0.0006));
        gl_FragColor = vec4(color, 1.0 - glowOf(color) * (1.0 - airStorm));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
  });
}
