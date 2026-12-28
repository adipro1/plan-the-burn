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
  'calm gold foil': [0xffb236, 0.22, 0.9, 0, 1],
  'calm silver foil': [0xf6f5f2, 0.19, 0.95, 0, 1],
  'calm pink': [0xf0609c, 0.36, 0.3, 0, 1],
  'craft paint': [0xf0efea, 0.45, 0, 0.006, 1],
  carbon: [0x17171a, 0.5, 0, 0.03, 5],
  steel: [0xa5a39e, 0.34, 1, 0.04, 3],
  bell: [0x75655a, 0.36, 1, 0.05, 4],
  'bell inside': [0x3a3431, 0.55, 0.6, 0.03, 4],
  glass: [0x0c2038, 0.05, 0.2, 0, 1],
  'solar cells': [0x14265e, 0.14, 0.45, 0, 1],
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

/**
 * Insulating foil from near by: one loose blanket on each side of the body, with long creases that
 * mirror the room in soft bands, held at the rim and across the middle by smooth tape and buttons.
 */
const CRINKLED = /* glsl */ `
  float flat_ = smoothstep(0.97, 0.995, max(max(abs(craftNormal.x), abs(craftNormal.y)), abs(craftNormal.z)));
  vec2 sheet = share.x > 0.5 ? onCraft.zy : share.y > 0.5 ? onCraft.xz : onCraft.xy;
  float side_ = share.x > 0.5 ? sign(craftNormal.x) * 0.31 : share.y > 0.5 ? 0.17 : sign(craftNormal.z) * 0.43;
  vec3 folded = texture2D(crinkleMap, sheet * 0.62 + side_).rgb;
  float pixel_ = max(length(fwidth(onCraft)), 1e-5);
  // A strip of tape runs across the middle of the upright sides, with buttons above and below.
  float seam = share.y > 0.5 ? abs(sheet.x) : abs(sheet.y - 0.6);
  float tape = (1.0 - smoothstep(0.016, 0.016 + pixel_, seam)) * flat_;
  float under = exp(-max(seam - 0.016, 0.0) * 55.0) * (1.0 - tape) * flat_;
  vec2 tilted = (folded.rg - 0.5) * mix(CREASED, 0.12, tape);
  // The foil is pulled in towards the tape.
  tilted -= (share.y > 0.5 ? vec2(sign(sheet.x), 0.0) : vec2(0.0, sign(sheet.y - 0.6))) * under * 0.32;
  vec2 at_ = vec2(fract(sheet.x / 0.26 + 0.5) - 0.5, (abs(sheet.y - (share.y > 0.5 ? 0.0 : 0.6)) - 0.27) / 0.26) * 0.26;
  float far_ = length(at_);
  float button = BUTTONS * (1.0 - smoothstep(0.013, 0.013 + pixel_, far_)) * flat_;
  // Small folds run together at each button.
  float star = exp(-far_ * 24.0) * (1.0 - button) * flat_;
  tilted -= at_ / max(far_, 0.004) * star * 0.55;
  tilted += vec2(-at_.y, at_.x) / max(far_, 0.004) * sin(atan(at_.y, at_.x) * 7.0) * star * 0.3;
  vec3 tilt3 = share.x > 0.5 ? vec3(0.0, tilted.y, tilted.x) : share.y > 0.5 ? vec3(tilted.x, 0.0, tilted.y) : vec3(tilted, 0.0);
  normal = normalize(normal - normalMatrix * tilt3 * (1.0 - button));
  diffuseColor.rgb *= (1.0 - 0.4 * under) * (1.0 - 0.45 * star);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9), button);
`;

/** Dark blue cells with fine silver lines between them. */
const CELLS = /* glsl */ `
  vec3 grid = abs(fract(onCraft / 0.256) - 0.5);
  vec3 step_ = fwidth(onCraft / 0.256);
  vec3 line = smoothstep(vec3(0.47) - step_, vec3(0.485), grid) * (1.0 - smoothstep(0.2, 0.6, step_));
  float lines = share.x * max(line.y, line.z) + share.y * max(line.x, line.z) + share.z * max(line.x, line.y);
  vec3 cell = floor(onCraft / 0.256);
  float tint = fract(sin(dot(cell, vec3(12.9, 78.2, 37.7))) * 4375.5);
  // Thin silver fingers across each cell, and no two cells lie quite the same, so they glint one by one.
  vec3 fingers = abs(fract(onCraft / 0.0256) - 0.5);
  float thin = max(share.x, share.z) * smoothstep(0.40, 0.48, fingers.y) * (1.0 - smoothstep(0.15, 0.4, step_.y * 10.0));
  vec3 lean_ = fract(sin(cell.xyz * 57.3 + cell.yzx * 113.1) * 4375.5) - 0.5;
  normal = normalize(normal + normalMatrix * lean_ * 0.07);
  diffuseColor.rgb = mix(diffuseColor.rgb * (0.7 + 0.7 * tint), vec3(0.42, 0.44, 0.48), max(lines * 0.85, thin * 0.28));
`;

/** The facets of foil that is seen from near by. See `land/crinkle.py`. */
const CLOSE: { crinkle: { value: Texture | null } } = { crinkle: { value: null } };

/** The picture of crumpled foil that all craft materials share. */
export async function loadFolds(): Promise<Texture> {
  const folds = await new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}foil.webp`);
  folds.wrapS = folds.wrapT = RepeatWrapping;
  folds.anisotropy = 8;
  const { crinkle } = CLOSE;
  crinkle.value ??= await new TextureLoader().loadAsync(`${import.meta.env.BASE_URL}crinkle.webp`);
  crinkle.value.wrapS = crinkle.value.wrapT = RepeatWrapping;
  crinkle.value.anisotropy = 4;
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
  // Thin foil throws back almost all light, more than the soft picture of the room holds.
  if (name.startsWith('calm')) material.envMapIntensity = name === 'calm pink' ? 1 : 2.3;
  if (name === 'bell inside') material.side = BackSide;
  // Creases in the foil and small unevenness in the paint, from the noise picture.
  material.onBeforeCompile = (shader) => {
    shader.uniforms['noiseMap'] = { value: folds };
    if (name.startsWith('calm')) shader.uniforms['crinkleMap'] = CLOSE.crinkle;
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
          uniform sampler2D crinkleMap;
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
          ${
            name === 'bell'
              ? BELL_TUBES
              : name === 'solar cells'
                ? CELLS
                : name.startsWith('calm')
                  ? CRINKLED.replace('CREASED', name === 'calm pink' ? '0.5' : '1.1').replace(
                      'BUTTONS',
                      name === 'calm pink' ? '0.0' : '1.0',
                    )
                  : name.endsWith('foil')
                    ? FOIL_CREASES
                    : ''
          }`,
      );
  };
  material.customProgramCacheKey = () =>
    name.startsWith('calm') && name !== 'calm pink' ? 'calm' : name;
  return material;
}
