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
import { LAND } from '../../data/land.ts';
import { loadModel, loadPicture } from './load.ts';
import { makeOutdoor } from './outdoor.ts';

/** The colours and the light of a building come from two pictures that Blender made. */
export function bakedMaterial(color: Texture, light: Texture, rough = 0.72): MeshStandardMaterial {
  color.anisotropy = 4;
  return makeOutdoor(new MeshStandardMaterial({ map: color, roughness: rough, metalness: 0 }), {
    light,
  });
}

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
      glow: `float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
        diffuseColor.a = clamp(0.30 + 0.6 * edge + dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.25)), 0.0, 1.0);`,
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

export async function loadBuilding(name: string): Promise<Object3D> {
  const [model, color, light] = await Promise.all([
    loadModel(name),
    loadPicture(name, { color: true }),
    loadPicture(`${name}-light`),
  ]);
  const body = bakedMaterial(color, light);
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
      part.material = lampFace;
      part.castShadow = false;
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
