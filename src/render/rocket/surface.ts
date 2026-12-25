import {
  type CanvasTexture,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  type Texture,
  TextureLoader,
} from 'three';

/** The pictures that every rocket part shares. */
export interface Sheets {
  readonly skin: Texture;
  readonly wear: Texture;
  readonly folds: Texture;
}

export async function loadSheets(): Promise<Sheets> {
  const base = import.meta.env.BASE_URL;
  const load = async (name: string, sharp: number) => {
    const picture = await new TextureLoader().loadAsync(`${base}${name}.webp`);
    picture.wrapS = picture.wrapT = RepeatWrapping;
    picture.colorSpace = NoColorSpace;
    picture.anisotropy = sharp;
    return picture;
  };
  const [skin, wear, folds] = await Promise.all([
    load('rocket/skin', 8),
    load('rocket/wear', 4),
    load('foil', 4),
  ]);
  return { skin, wear, folds };
}

/**
 * The one material of all rocket parts. What each spot is made of comes with the mesh, so that a
 * whole stage is a single draw call.
 */
export function rocketSurface(sheets: Sheets): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      skinMap: { value: sheets.skin },
      wearMap: { value: sheets.wear },
      foldMap: { value: sheets.folds },
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        /* glsl */ `
          attribute vec4 tint;
          attribute vec4 surface;
          attribute vec4 coat;
          varying vec4 vTint;
          varying vec4 vSurface;
          varying vec4 vCoat;
          varying vec2 vSheet;
          varying vec3 vOn;
          varying vec3 vOnNormal;
          void main() {`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
          vTint = tint;
          vSurface = surface;
          vCoat = coat;
          vSheet = uv;
          vOn = position;
          vOnNormal = normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        /* glsl */ `
          uniform sampler2D skinMap;
          uniform sampler2D wearMap;
          uniform sampler2D foldMap;
          uniform mat3 normalMatrix;
          varying vec4 vTint;
          varying vec4 vSurface;
          varying vec4 vCoat;
          varying vec2 vSheet;
          varying vec3 vOn;
          varying vec3 vOnNormal;
          vec2 folds(vec2 at) { return texture2D(foldMap, at).rg * 2.0 - 1.0; }
          // Cloth with padding below it, sewn in lozenges: how it leans, and how dark its seams are.
          vec3 padded(vec2 at) {
            vec2 p = vec2(at.x + at.y, at.x - at.y) * PADS;
            float clear = 1.0 - smoothstep(0.12, 0.5, max(fwidth(p.x), fwidth(p.y)));
            vec2 q = fract(p) * 2.0 - 1.0;
            vec2 rise = sign(q) * pow(abs(q), vec2(3.0)) * clear;
            float seam = smoothstep(0.8, 1.0, max(abs(q.x), abs(q.y))) * clear;
            return vec3(rise.x + rise.y, rise.x - rise.y, seam);
          }
          void main() {`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
          float open_ = vTint.a;
          vec3 skin = texture2D(skinMap, vSheet).rgb;
          vec3 wear = texture2D(wearMap, vSheet * vec2(1.0, 0.5)).rgb;
          vec3 wide = texture2D(wearMap, vSheet * 0.23 + 0.37).rgb;
          diffuseColor.rgb = vTint.rgb;
          // No two plates of the hull come out of the paint shop quite the same.
          vec2 plate = floor(vec2(vSheet.x * 2.0, vSheet.y));
          float shade_ = fract(sin(dot(plate, vec2(12.98, 78.23))) * 4375.5);
          diffuseColor.rgb *= 1.0 - vSurface.z * (0.07 * shade_ + 0.62 * (1.0 - skin.b));
          // Streaks where rain and fuel ran down, and grime that gathers where nobody wipes.
          diffuseColor.rgb *= 1.0 - vCoat.w * 0.3 * smoothstep(0.5, 0.9, wear.g) * smoothstep(0.3, 0.7, wide.r);
          diffuseColor.rgb *= mix(vec3(1.0), vec3(0.50, 0.46, 0.42), vCoat.w * 0.75 * smoothstep(0.75, 0.25, open_) * smoothstep(0.25, 0.65, wear.r));
          // Soot licks up in tongues.
          float smut = vCoat.y > 0.004 ? smoothstep(0.3, 0.95, vCoat.y * 1.3 + (wear.g - 0.5) * 0.3 + (wide.g - 0.5) * 0.35) : 0.0;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.019, 0.017), sqrt(smut) * 0.95);
          float ice = vCoat.x > 0.004 ? smoothstep(0.5, 0.72, vCoat.x * 0.9 + (texture2D(wearMap, vSheet * vec2(0.5, 0.31)).b - 0.5) * 1.1) : 0.0;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.92, 0.97), ice * 0.88);
          float tubes_ = 0.0;
          float tubeClear = 0.0;
          if (vCoat.z > 0.02) {
            float across_ = vSheet.x * TUBES;
            tubeClear = vCoat.z * (1.0 - smoothstep(0.25, 0.75, fwidth(across_)));
            tubes_ = fract(across_) * 2.0 - 1.0;
            diffuseColor.rgb *= mix(1.0, 1.12 - 0.72 * pow(abs(tubes_), 6.0), tubeClear);
            diffuseColor.rgb *= mix(1.0, 0.82 + 0.3 * wide.g, vCoat.z);
          }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `
          float roughnessFactor = vSurface.x;
          roughnessFactor += vCoat.w * (1.0 - 0.75 * vSurface.y) * ((wear.r - 0.5) * 0.26 + (wide.r - 0.5) * 0.16);
          roughnessFactor = mix(roughnessFactor, 0.8, vSurface.z * (1.0 - skin.b) * 0.7);
          roughnessFactor = clamp(mix(roughnessFactor, 0.92, max(smut, ice)), 0.05, 1.0);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        'float metalnessFactor = vSurface.y * (1.0 - max(smut * smut, ice));',
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `
          vec3 px = dFdx(vViewPosition), py = dFdy(vViewPosition);
          vec2 sx = dFdx(vSheet), sy = dFdy(vSheet);
          vec3 qx = cross(py, normal), qy = cross(normal, px);
          vec3 tu = qx * sx.x + qy * sy.x, tv = qx * sx.y + qy * sy.y;
          float size_ = inversesqrt(max(max(dot(tu, tu), dot(tv, tv)), 1e-12));
          // vViewPosition points from the spot to the eye, so both directions are turned around.
          tu *= -size_ * faceDirection; tv *= -size_ * faceDirection;
          vec2 tilt = (skin.rg - 0.5) * vSurface.z * (1.0 - 0.8 * ice);
          tilt += (wear.rb - 0.5) * vec2(0.05, 0.04) * vCoat.w;
          tilt += (texture2D(wearMap, vSheet * 2.7).rb - 0.5) * 0.6 * ice;
          tilt.x -= sign(tubes_) * pow(abs(tubes_), 1.5) * 0.62 * tubeClear;
          normal = normalize(normal - tu * tilt.x - tv * tilt.y);
          if (vSurface.w > 0.02 && vSurface.w < 0.2) {
            vec3 share = pow(abs(vOnNormal), vec3(6.0));
            share /= share.x + share.y + share.z;
            vec3 cx = padded(vOn.zy), cy = padded(vOn.xz), cz = padded(vOn.xy);
            vec3 push = vec3(0.0, cx.y, cx.x) * share.x + vec3(cy.x, 0.0, cy.y) * share.y + vec3(cz.x, cz.y, 0.0) * share.z;
            // A few soft creases, because somebody wears it.
            vec2 crease = folds(vOn.xy * 0.45 + vOn.z * 0.3);
            push += vec3(crease, 0.0) * 0.22;
            normal = normalize(normal + normalMatrix * push * 0.24);
            diffuseColor.rgb *= 1.0 - 0.17 * dot(vec3(cx.z, cy.z, cz.z), share);
          }
          if (vSurface.w >= 0.2) {
            vec3 on = vOn * 1.35;
            vec3 share = pow(abs(vOnNormal), vec3(4.0));
            share /= share.x + share.y + share.z;
            vec2 fx = folds(on.zy) + 0.5 * folds(on.zy * 2.7), fy = folds(on.xz) + 0.5 * folds(on.xz * 2.7), fz = folds(on.xy) + 0.5 * folds(on.xy * 2.7);
            vec3 push = vec3(0.0, fx.y, fx.x) * share.x + vec3(fy.x, 0.0, fy.y) * share.y + vec3(fz.x, fz.y, 0.0) * share.z;
            normal = normalize(normal - normalMatrix * push * vSurface.w * 0.62);
            diffuseColor.rgb *= mix(1.0, mix(1.1, 0.5, smoothstep(0.25, 1.1, length(push))), vSurface.w);
          }`,
      )
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `
          reflectedLight.indirectDiffuse *= open_;
          // Shiny things in a corner mirror the corner, not the lamps.
          reflectedLight.indirectSpecular *= smoothstep(0.0, 0.75, open_) * 0.86 + 0.14;
          reflectedLight.directDiffuse *= mix(0.45, 1.0, smoothstep(0.1, 0.6, open_));
          reflectedLight.directSpecular *= smoothstep(0.1, 0.55, open_);`,
      )
      .replaceAll('TUBES', TUBES.toFixed(1))
      .replaceAll('PADS', PADS.toFixed(1));
  };
  material.customProgramCacheKey = () => 'rocket';
  return material;
}

/** Cooling tubes for each time that the picture goes around a bell. */
export const TUBES = 12;

/** Lozenges on a metre of padded cloth, each way. */
const PADS = 9;

/** Letters, badges and stripes that lie on the hull. */
export function decalSurface(picture: CanvasTexture): MeshStandardMaterial {
  return new MeshStandardMaterial({
    map: picture,
    transparent: true,
    roughness: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}
