import { Float32BufferAttribute, Group, type Material, Mesh, type Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { MissionId } from '../data/missions.ts';
import type { Design, EngineId, TankId } from '../data/parts.ts';
import { craftMaterial, loadFolds } from './craftMaterials.ts';

/** Height of the equipment ring for each tank, m. These come from `film/parts.py`. */
export const RING: Readonly<Record<TankId, number>> = { s: 2.63, m: 3.6, l: 4.33, xl: 6.18 };
/** The top of the ring, above its lower edge. */
export const DECK = 1.02;
/** Where the nozzle of each engine ends, and how wide it is there, m. */
export const NOZZLE: Readonly<Record<EngineId, { end: number; radius: number }>> = {
  a: { end: -1.45, radius: 0.64 },
  b: { end: -2.45, radius: 1.05 },
  c: { end: -2.98, radius: 0.97 },
};
/** Where the solar wings are hinged, m. */
const HINGE = { x: 1.31, y: 0.52 };
/** From the deck to the tip of the highest payload, m. */
const PAYLOAD = 2.8;

export type Piece = 'engine' | 'tank' | 'body' | 'ring' | 'guidance' | 'power' | 'payload';

/** The pieces a design is made of: which model stands where. */
export function piecesOf(
  design: Design,
  mission: MissionId,
): Record<Piece, { model: string; height: number }> {
  const ring = RING[design.tank];
  return {
    engine: { model: `engine-${design.engine}`, height: 0 },
    tank: { model: `tank-${design.tank}`, height: 0 },
    body: { model: `body-${design.frame}-${design.tank}`, height: 0 },
    ring: { model: `ring-${design.frame}`, height: ring },
    guidance: { model: `guidance-${design.guidance}`, height: ring + DECK },
    power: { model: design.power === 'solar' ? 'wing' : 'power-battery', height: ring },
    payload: { model: `payload-${mission}`, height: ring + DECK },
  };
}

/** From the end of the nozzle to the tip, m. */
export function sizeOf(design: Design): { low: number; high: number } {
  return { low: NOZZLE[design.engine].end, high: RING[design.tank] + DECK + PAYLOAD };
}

/** All parts of the workshop, loaded once. */
export class ShipParts {
  readonly #models = new Map<string, Object3D>();

  static #all: Promise<ShipParts> | null = null;

  /** Everybody who asks gets the same parts. */
  static load(): Promise<ShipParts> {
    ShipParts.#all ??= ShipParts.#read();
    return ShipParts.#all;
  }

  static async #read(): Promise<ShipParts> {
    const [{ scene }, folds] = await Promise.all([
      new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}parts.glb`),
      loadFolds(),
    ]);
    const parts = new ShipParts();
    const materials = new Map<string, Material>();
    scene.updateMatrixWorld(true);
    for (const model of scene.children) {
      const root = new Group();
      model.traverse((part) => {
        if (!(part instanceof Mesh)) return;
        const name = (part.material.name as string).replace(/\.\d+$/, '');
        let material = materials.get(name);
        if (!material) materials.set(name, (material = craftMaterial(name, folds)));
        const mesh = new Mesh(unpacked(part), material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        root.add(mesh);
      });
      parts.#models.set(model.name, root);
    }
    return parts;
  }

  /** A copy that shares its shapes and materials with the others. */
  copy(name: string): Object3D {
    const model = this.#models.get(name);
    if (!model) throw new Error(`There is no part called ${name}.`);
    if (name !== 'wing') return model.clone();
    const both = new Group();
    for (const side of [1, -1]) {
      const wing = model.clone();
      wing.position.set(side * HINGE.x, HINGE.y, 0);
      if (side < 0) wing.rotation.y = Math.PI;
      wing.name = 'wing';
      both.add(wing);
    }
    return both;
  }

  /** The whole craft. y = 0 is where the engine is fixed. */
  build(design: Design, mission: MissionId): Group {
    const ship = new Group();
    for (const { model, height } of Object.values(piecesOf(design, mission))) {
      const part = this.copy(model);
      part.position.y = height;
      ship.add(part);
    }
    return ship;
  }
}

/** Positions in metres around the axis of the craft. The file stores them packed, each mesh in its own way. */
function unpacked(mesh: Mesh) {
  const geometry = mesh.geometry.clone();
  const packed = geometry.getAttribute('position');
  const place = new Vector3();
  const positions = new Float32Array(packed.count * 3);
  for (let i = 0; i < packed.count; i++)
    place
      .fromBufferAttribute(packed, i)
      .applyMatrix4(mesh.matrixWorld)
      .toArray(positions, i * 3);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}
