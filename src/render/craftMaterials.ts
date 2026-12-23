import {
  BackSide,
  Color,
  MeshStandardMaterial,
  RepeatWrapping,
  type Texture,
  TextureLoader,
} from 'three';

/** How each material of the model looks: colour, roughness, metal, and how crumpled it is. */
const LOOKS: Record<
  string,
  [color: number, rough: number, metal: number, crumple: number, size: number]
> = {
  'gold foil': [0xf3b85c, 0.33, 1, 0.8, 3.1],
  'silver foil': [0xe0e1e4, 0.31, 1, 0.9, 3.1],
  // The player's satellite is seen from close by, where deep creases would only flicker.
  'calm gold foil': [0xf3b256, 0.42, 0.9, 0.16, 1.7],
  'calm silver foil': [0xffffff, 0.52, 0.92, 0.2, 2.4],
  'craft paint': [0xf0efea, 0.45, 0, 0.006, 1],
  carbon: [0x17171a, 0.5, 0, 0.03, 5],
  steel: [0xa5a39e, 0.34, 1, 0.04, 3],
  bell: [0x75655a, 0.36, 1, 0.05, 4],
  'bell inside': [0x3a3431, 0.55, 0.6, 0.03, 4],
  glass: [0x0c2038, 0.05, 0.2, 0, 1],
  'solar cells': [0x101a3c, 0.22, 0.35, 0, 1],
  'old skin': [0x9a8f7c, 0.62, 0.35, 0.25, 2],
  stand: [0x34373c, 0.5, 0.2, 0.02, 2],
};

/** The cooling tubes that run down the main nozzle. They fade where they get finer than a pixel. */
const BELL_TUBES = /* glsl */ `
  float round = length(onCraft.xz);
  if (round < 0.7) {
    float turn = atan(onCraft.x, onCraft.z) * 30.0;
    float clear = 1.0 - smoothstep(0.7, 1.9, length(fwidth(onCraft)) * 30.0 / max(round, 0.05));
    float tube = sin(turn);
    vec3 around = vec3(onCraft.z, 0.0, -onCraft.x) / max(round, 0.05);
    normal = normalize(normal - normalize(normalMatrix * around) * sign(tube) * cos(turn) * 0.55 * clear);
    diffuseColor.rgb *= mix(1.0, 0.45 + 0.75 * abs(tube), clear);
  }`;

/** Finer folds between the big dents of the foil, and shade down in the creases. */
const FOIL_CREASES = /* glsl */ `
  vec3 finer = onCraft * 1.9;
  vec3 fx = crease(finer.zy + 0.3), fy = crease(finer.xz + 0.3), fz = crease(finer.xy + 0.3);
  vec3 fold = vec3(0.0, fx.y, fx.x) * share.x + vec3(fy.x, 0.0, fy.y) * share.y + vec3(fz.x, fz.y, 0.0) * share.z;
  normal = normalize(normal - (normalMatrix * fold) * 0.5);
  diffuseColor.rgb *= mix(1.12, 0.38, smoothstep(0.3, 1.15, length(push) + 0.6 * length(fold)));
`;

/** Dark blue cells with fine silver lines between them. */
const CELLS = /* glsl */ `
  vec3 grid = abs(fract(onCraft / 0.256) - 0.5);
  vec3 step_ = fwidth(onCraft / 0.256);
  vec3 line = smoothstep(vec3(0.47) - step_, vec3(0.485), grid) * (1.0 - smoothstep(0.2, 0.6, step_));
  float lines = share.x * max(line.y, line.z) + share.y * max(line.x, line.z) + share.z * max(line.x, line.y);
  vec3 cell = floor(onCraft / 0.256);
  float tint = fract(sin(dot(cell, vec3(12.9, 78.2, 37.7))) * 4375.5);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.5 * tint), vec3(0.42, 0.44, 0.48), lines * 0.8);
`;

/** The picture of crumpled foil that all craft materials share. */
export async function loadFolds(): Promise<Texture> {
  const folds = await new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}foil.webp`);
  folds.wrapS = folds.wrapT = RepeatWrapping;
  folds.anisotropy = 8;
  return folds;
}

/** Makes the material with this name. `folds` is a picture of crumpled foil. */
export function craftMaterial(name: string, folds: Texture | null): MeshStandardMaterial {
  const [color, roughness, metalness, crumple, size] = LOOKS[name] ?? [0x888888, 0.5, 0, 0, 1];
  const material = new MeshStandardMaterial({
    color: new Color(color),
    roughness,
    metalness,
    vertexColors: true,
  });
  if (name === 'bell inside') material.side = BackSide;
  // Creases in the foil and small unevenness in the paint, from the noise picture.
  material.onBeforeCompile = (shader) => {
    shader.uniforms['noiseMap'] = { value: folds };
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 onCraft;\nvarying vec3 craftNormal;\nvoid main() {')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nonCraft = position * vec3(length(modelMatrix[0].xyz));\ncraftNormal = normal;',
      );
    shader.fragmentShader = shader.fragmentShader
      // At the rim of a face the shading can overshoot, which shows as single coloured dots.
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= clamp(vColor.rgb, 0.0, 1.0);')
      .replace(
        'void main() {',
        /* glsl */ `
          uniform sampler2D noiseMap;
          varying vec3 onCraft;
          varying vec3 craftNormal;
          uniform mat3 normalMatrix;
          vec3 crease(vec2 at) {
            return vec3(texture2D(noiseMap, at).rg * 2.0 - 1.0, 0.0);
          }
          void main() {`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
          vec3 on = onCraft * ${(0.25 * size).toFixed(3)};
          vec3 share = pow(abs(craftNormal), vec3(4.0));
          share /= share.x + share.y + share.z;
          vec3 cx = crease(on.zy), cy = crease(on.xz), cz = crease(on.xy);
          vec3 push = vec3(0.0, cx.y, cx.x) * share.x + vec3(cy.x, 0.0, cy.y) * share.y + vec3(cz.x, cz.y, 0.0) * share.z;
          normal = normalize(normal - normalize(normalMatrix * push + 1e-6) * length(push) * ${crumple.toFixed(3)} * 1.5);
          ${name === 'bell' ? BELL_TUBES : name === 'solar cells' ? CELLS : name.startsWith('calm') ? '' : name.endsWith('foil') ? FOIL_CREASES : ''}`,
      );
  };
  material.customProgramCacheKey = () => name;
  return material;
}
