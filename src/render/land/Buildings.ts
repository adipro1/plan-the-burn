import {
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  type Object3D,
  type Texture,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LAND } from '../../data/land.ts';
import { loadData, loadModel, loadPicture } from './load.ts';
import { makeOutdoor, outdoor } from './outdoor.ts';
import { alsoCompile, contactMaterial, MIRROR, vehicleMaterial } from './Paint.ts';

/** The colours and the light of a building come from two pictures that Blender made. */
export function bakedMaterial(color: Texture, light: Texture, rough = 0.72): MeshStandardMaterial {
  color.anisotropy = 4;
  return makeOutdoor(new MeshStandardMaterial({ map: color, roughness: rough, metalness: 0 }), {
    light,
  });
}

/** Fine grain on every surface, so that nothing looks like plastic from near by. */
const GRAIN = /* glsl */ `
  float grainAt(vec3 at, vec3 seen) {
    vec3 side = abs(normalize(cross(dFdx(at), dFdy(at))));
    vec2 p = side.y > 0.6 ? at.xz : side.x > side.z ? at.zy : at.xy;
    float near = exp(-distance(at, seen) / 60.0);
    float a = texture2D(detailMap, p / 2.7).r + texture2D(detailMap, p / 0.61).g;
    return 1.0 + (a - 1.0) * 0.34 * near;
  }`;

/** Large surfaces of a building: pictures, and how rough and metallic each part is. */
function wallMaterial(color: Texture, light: Texture): MeshStandardMaterial {
  color.anisotropy = 8;
  const material = makeOutdoor(new MeshStandardMaterial({ map: color, metalness: 1 }), {
    light,
    vertexHead: 'attribute vec3 gloss; varying vec2 surface;',
    vertex: 'surface = gloss.rg * gloss.rg;',
    head: `varying vec2 surface;${GRAIN}`,
    color: 'float grain = grainAt(onLand, cameraPosition); diffuseColor.rgb *= grain;',
  });
  return alsoCompile(material, 'wall', (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = clamp(surface.x * (1.5 - 0.5 * grain), 0.05, 1.0);',
      )
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = surface.y;');
  });
}

/** Small things: each corner carries its colour, its shine and its light, so they stay crisp. */
export function partsMaterial(): MeshStandardMaterial {
  const material = makeOutdoor(new MeshStandardMaterial({ vertexColors: true, metalness: 1 }), {
    vertexHead: 'attribute vec3 color_1; varying vec3 partLight; varying vec2 surface;',
    // The file holds the roots of the values, which keeps dark colours apart.
    vertex: 'vColor.rgb *= vColor.rgb; partLight = color_1; surface = uv;',
    head: `varying vec3 partLight; varying vec2 surface;${GRAIN}${MIRROR}`,
    color: `openSky = partLight.r * partLight.r;
      lampLight = partLight.gb * partLight.gb * 12.0;
      diffuseColor.rgb *= grainAt(onLand, cameraPosition);`,
    // Screens shine by themselves.
    glow: `if (surface.x > 1.5) outgoingLight += diffuseColor.rgb * 1.6;
      else outgoingLight = polished(outgoingLight, reflectedLight.indirectSpecular, normal,
        mix(vec3(0.05 + 0.33 * step(surface.x, 0.08)), diffuseColor.rgb, clamp(surface.y, 0.0, 1.0)), surface.x, partLight.r);`,
  });
  return alsoCompile(material, 'parts', (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        'float roughnessFactor = surface.x > 1.5 ? 0.3 : surface.x;',
      )
      .replace(
        '#include <metalnessmap_fragment>',
        'float metalnessFactor = clamp(surface.y, 0.0, 1.0);',
      );
  });
}

/**
 * Clear foil: milky where it is seen from the side, with soft folds. Both sides are drawn at once
 * (`forceSinglePass`). Otherwise Three.js sets the material up anew three times in every picture.
 */
const film = () =>
  makeOutdoor(
    new MeshStandardMaterial({
      color: 0xdfe9ee,
      roughness: 0.22,
      transparent: true,
      opacity: 0.2,
      side: DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
    }),
    {
      color: 'openSky = 0.35; lampLight.x = 0.9;',
      glow: `float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0);
        diffuseColor.a = clamp(0.13 + 0.45 * edge, 0.0, 0.7);`,
    },
  );

/** Two flags in the colours of the agency. The wind moves the cloth, more at the free end. */
/** 1 when the flags hang low and heavy after a loss. */
export const flagsLow = { value: 0 };
export const cloth = () =>
  makeOutdoor(new MeshStandardMaterial({ roughness: 0.9, side: DoubleSide }), {
    uniforms: { flagsLow },
    vertexHead: 'varying vec2 onCloth; uniform float flagsLow;',
    vertex: `onCloth = uv;
      {
        float free = uv.x, half_ = step(0.5, uv.y);
        float t = windTime * 5.2 + half_ * 2.0;
        float slope = 0.0;
        float reach = 0.0;
        for (int i = 1; i < 3; i++) {
          float k = float(i) * 5.5;
          reach += sin(free * k - t * float(i) * 0.8 + uv.y * 3.0) / float(i);
          slope += cos(free * k - t * float(i) * 0.8 + uv.y * 3.0) * 5.5;
        }
        vec3 lift = vec3(-0.10 * free * free, -0.16 * free * free, 0.13 * reach * sqrt(free)) / length(modelMatrix[0].xyz);
        transformed += lift * (1.0 - 0.6 * flagsLow);
        // Half way down the pole, and without wind.
        transformed += vec3(-1.45 * free, -1.7 - 1.05 * free, 0.0) * flagsLow / length(modelMatrix[0].xyz);
        vNormal = normalize(normalMatrix * vec3(-slope * 0.055 * sqrt(free), 0.12, 1.0));
      }`,
    head: 'varying vec2 onCloth;',
    color: `{
      float second = step(0.5, onCloth.y);
      vec2 at = vec2(onCloth.x * 2.4, fract(onCloth.y * 2.0) / 0.96 * 1.5) - vec2(1.2, 0.75);
      float disc = 1.0 - smoothstep(0.15, 0.17, length(at + vec2(0.04, 0.04)));
      vec2 tilt = vec2(at.x * 0.88 + at.y * 0.48, at.y * 0.88 - at.x * 0.48);
      float ring = 1.0 - smoothstep(0.018, 0.034, abs(length(tilt / vec2(0.46, 0.18)) - 1.0) * 0.18);
      vec3 blue = vec3(0.035, 0.10, 0.20), pale = vec3(0.62, 0.62, 0.60);
      diffuseColor.rgb = mix(mix(blue, pale, second), mix(pale, blue, second), max(disc, 0.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.70, 0.36, 0.03), ring * (1.0 - disc * 0.5));
    }`,
  });

const glass = () =>
  makeOutdoor(
    new MeshStandardMaterial({
      color: 0x0d1418,
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      envMapIntensity: 1.6,
    }),
    {
      // Glass mirrors more at a low angle, and what it mirrors hides the room behind.
      head: MIRROR,
      glow: `outgoingLight = polished(outgoingLight, reflectedLight.indirectSpecular, normal, vec3(0.20), 0.05, 1.0);
        float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        diffuseColor.a = clamp(0.30 + 0.6 * edge + dot(outgoingLight, vec3(0.3)), 0.0, 1.0);`,
    },
  );

const solar = () =>
  makeOutdoor(new MeshStandardMaterial({ color: 0x0a1230, roughness: 0.16, metalness: 0.2 }), {
    color: `vec2 cell = fract(onLand.xz * vec2(3.55, 4.4));
      float grid = max(smoothstep(0.05, 0.02, min(cell.x, 1.0 - cell.x)), smoothstep(0.05, 0.02, min(cell.y, 1.0 - cell.y)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.18, 0.22), grid * exp(-distance(onLand, cameraPosition) / 90.0) * 0.8);`,
  });

/** Diamond wire, drawn as a thin veil where it is too fine for the screen. */
const wire = () =>
  makeOutdoor(
    new MeshLambertMaterial({
      color: 0x31453a,
      transparent: true,
      side: DoubleSide,
      forceSinglePass: true,
      depthWrite: false,
      map: null,
    }),
    {
      vertexHead: 'varying vec2 onWire;',
      vertex: 'onWire = uv;',
      head: 'varying vec2 onWire;',
      color: `vec2 w = vec2(onWire.x + onWire.y, onWire.x - onWire.y) * 9.0;
        vec2 size = fwidth(w);
        vec2 line = abs(fract(w) - 0.5);
        float sharp = 1.0 - smoothstep(0.25, 0.8, max(size.x, size.y));
        float wires = max(smoothstep(0.42, 0.47, line.x), smoothstep(0.42, 0.47, line.y));
        diffuseColor.a = mix(0.16, wires * 0.85, sharp);`,
    },
  );

/** Lamps glow as strongly as their light: by day inside, in the evening outside too. */
const lampFace = new MeshBasicMaterial({ color: new Color(6, 5.4, 4.6) });

/** Street lamps and signs glow only when it gets dark. */
export const lampOutside = () =>
  alsoCompile(new MeshBasicMaterial({ color: 0xffffff }), 'lamp outside', (shader) => {
    shader.uniforms['lampsOutside'] = outdoor.lampsOutside;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float lampsOutside;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight = mix(vec3(0.42, 0.43, 0.42), vec3(7.0, 5.7, 4.0), lampsOutside);\n#include <opaque_fragment>',
      );
  });

/** Buildings with many small parts come zipped, which makes them four times smaller. */
const ZIPPED = new Set(['hall', 'office', 'yard', 'deck']);

async function loadZipped(name: string): Promise<Object3D> {
  const zipped = new Blob([await loadData(`${name}.model`)]);
  const open = zipped.stream().pipeThrough(new DecompressionStream('gzip'));
  return (await new GLTFLoader().parseAsync(await new Response(open).arrayBuffer(), '')).scene;
}

export async function loadBuilding(name: string): Promise<Object3D> {
  const [model, color, light] = await Promise.all([
    ZIPPED.has(name) ? loadZipped(name) : loadModel(name),
    loadPicture(name, { color: true }),
    loadPicture(`${name}-light`),
  ]);
  let body = bakedMaterial(color, light);
  // Buildings on the land also say how much each surface shines.
  const main = model.getObjectByName(name);
  if (main instanceof Mesh && main.geometry.hasAttribute('color')) {
    main.geometry.setAttribute('gloss', main.geometry.getAttribute('color'));
    main.geometry.deleteAttribute('color');
    body = wallMaterial(color, light);
  }
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const own = part.name.replace(/_/g, ' ').split(' ')[1] ?? '';
    part.castShadow = part.receiveShadow = true;
    if (own === 'glass') {
      part.material = glass();
      part.castShadow = false;
      part.renderOrder = 3;
    } else if (own === 'solar') part.material = solar();
    else if (own === 'wire') {
      part.material = wire();
      part.castShadow = false;
      part.renderOrder = 2;
    } else if (own === 'glow') {
      part.material = name === 'yard' ? lampOutside() : lampFace;
      part.castShadow = false;
    } else if (own === 'parts') part.material = partsMaterial();
    else if (own === 'vehicles') part.material = vehicleMaterial(false, true);
    else if (own === 'cloth') part.material = cloth();
    else if (own === 'film') {
      part.material = film();
      part.castShadow = false;
      part.renderOrder = 2;
    } else if (own === 'shade') {
      part.material = contactMaterial(0.62);
      part.castShadow = part.receiveShadow = false;
    } else part.material = body;
  });
  return model;
}

/** The hall, the office and the yard, each in its place. */
export async function loadLandBuildings(): Promise<{
  hall: Object3D;
  office: Object3D;
  yard: Object3D;
}> {
  const [hall, office, yard] = await Promise.all(['hall', 'office', 'yard'].map(loadBuilding));
  if (!hall || !office || !yard) throw new Error('A building is missing.');
  hall.position.set(LAND.hall[0], LAND.level, LAND.hall[1]);
  office.position.set(LAND.office[0], LAND.level, LAND.office[1]);
  yard.position.set(0, LAND.level, 0);
  return { hall, office, yard };
}
