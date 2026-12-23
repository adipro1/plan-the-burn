import type { Material, WebGLProgramParametersWithUniforms } from 'three';
import { MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { makeOutdoor, outdoor } from './outdoor.ts';

/** Adds shader parts on top of those that a material already has. */
export function alsoCompile<T extends Material>(
  material: T,
  key: string,
  change: (shader: WebGLProgramParametersWithUniforms) => void,
): T {
  const before = material.onBeforeCompile.bind(material);
  const oldKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    change(shader);
  };
  material.customProgramCacheKey = () => `${oldKey()}|${key}`;
  return material;
}

/**
 * What a shining surface mirrors: the sky, a line of trees around the land, and the ground.
 * The blurred surroundings of Three.js have no such line, and paint without it looks like plastic.
 */
export const MIRROR = /* glsl */ `
  vec3 mirrored(vec3 side) {
    vec3 out_ = inverseTransformDirection(side, viewMatrix);
    vec3 ray = reflect(normalize(onLand - cameraPosition), out_);
    float turn = atan(ray.z, ray.x);
    float tops = 0.02 + 0.11 * texture2D(detailMap, vec2(turn * 0.09, 0.37), 3.5).r
      + 0.05 * texture2D(detailMap, vec2(turn * 0.4, 0.7), 3.5).g;
    vec3 above = skyIn(vec3(0.0, 1.0, 0.0));
    vec3 seen = mix(vec3(0.24, 0.30, 0.20) * above, skyIn(normalize(vec3(ray.x, max(ray.y, 0.02), ray.z))), smoothstep(tops - 0.02, tops + 0.06, ray.y));
    return mix(vec3(0.50, 0.46, 0.38) * above, seen, smoothstep(-0.05, 0.0, ray.y));
  }
  // Swaps the blurred reflection for a clear one, as far as the surface is smooth.
  vec3 polished(vec3 light, vec3 blurred, vec3 side, vec3 front, float rough, float open) {
    float shine = 1.0 - smoothstep(0.10, 0.34, rough);
    if (shine <= 0.0) return light;
    vec3 share = front + (1.0 - front) * pow(1.0 - clamp(dot(normalize(vViewPosition), side), 0.0, 1.0), 5.0);
    return light + (mirrored(side) * share * open - blurred) * shine;
  }`;

/**
 * The paint, glass, rubber and lamps of vehicles. The models have no pictures: each corner
 * carries its colour, and in place of a picture position its roughness and how metallic it is.
 * Small files hold the roots of the colours (`rooted`). A roughness of 2, 3 or 4 marks a front,
 * rear or side lamp, which glows in the evening.
 */
export function vehicleMaterial(lampsOn: boolean, rooted = false): MeshStandardMaterial {
  const material = makeOutdoor(
    new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 }),
    {
      onGround: true,
      head: `varying vec2 gloss;${MIRROR}`,
      glow: `outgoingLight = polished(outgoingLight, reflectedLight.indirectSpecular, normal,
        mix(vec3(0.14), diffuseColor.rgb, clamp(gloss.y, 0.0, 1.0)), gloss.x > 1.5 ? 0.1 : gloss.x, 1.0);`,
    },
  );
  return alsoCompile(material, `vehicle ${String(lampsOn)} ${String(rooted)}`, (shader) => {
    shader.uniforms['lampsOutside'] = outdoor.lampsOutside;
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec2 gloss;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\ngloss = uv;${rooted ? 'vColor.rgb *= vColor.rgb;' : ''}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = gloss.x > 1.5 ? 0.08 : gloss.x;',
      )
      .replace(
        '#include <metalnessmap_fragment>',
        'float metalnessFactor = clamp(gloss.y, 0.0, 1.0);',
      )
      .replace(
        '#include <opaque_fragment>',
        lampsOn
          ? `if (gloss.x > 1.5) {
              vec3 beam = gloss.x < 2.5 ? vec3(9.0, 8.2, 6.6) : gloss.x < 3.5 ? vec3(3.2, 0.10, 0.05) : vec3(2.2, 0.75, 0.05);
              outgoingLight += beam * lampsOutside;
            }
            #include <opaque_fragment>`
          : '#include <opaque_fragment>',
      );
  });
}

/** The soft dark patch where something stands on the ground. Its flat shape reaches from 0 to 1. */
export function contactMaterial(strength = 0.6): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: strength,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  return alsoCompile(material, 'contact', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec2 onPatch;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nonPatch = uv * 2.0 - 1.0;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'varying vec2 onPatch;\nvoid main() {')
      .replace(
        '#include <map_fragment>',
        `vec2 fall = 1.0 - smoothstep(vec2(0.35), vec2(1.0), abs(onPatch));
        diffuseColor.a *= fall.x * fall.y;`,
      );
  });
}
