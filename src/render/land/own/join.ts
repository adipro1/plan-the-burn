import {
  type BufferGeometry,
  type Material,
  Matrix4,
  Mesh,
  type Object3D,
  type Sphere,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const size = (one: Mesh) => (one.geometry.boundingSphere as Sphere | null)?.radius ?? 0;

/**
 * Makes one mesh of everything that has the same material and moves together, so that a satellite
 * of sixty small parts takes a few steps to draw. The `hinges` keep moving on their own. Returns the
 * new shapes, which whoever asked has to throw away.
 */
export function join(root: Object3D, hinges: readonly Object3D[]): BufferGeometry[] {
  root.updateMatrixWorld(true);
  const made: BufferGeometry[] = [];
  const moving = new Set(hinges);
  for (const parent of [root, ...hinges]) {
    const shapes = new Map<Material, BufferGeometry[]>();
    const old: Mesh[] = [];
    const inside = new Matrix4().copy(parent.matrixWorld).invert();
    const look = (part: Object3D) => {
      if (part instanceof Mesh && !Array.isArray(part.material)) {
        const shape = (part.geometry as BufferGeometry).clone();
        shape.applyMatrix4(new Matrix4().multiplyMatrices(inside, part.matrixWorld));
        const material = part.material as Material;
        const list = shapes.get(material);
        if (list) list.push(shape);
        else shapes.set(material, [shape]);
        old.push(part);
      }
      for (const child of part.children) if (!moving.has(child)) look(child);
    };
    look(parent);
    let largest: Mesh | null = null;
    const fresh: Mesh[] = [];
    let whole = true;
    for (const [material, list] of shapes) {
      const shape = mergeGeometries(list);
      for (const one of list) one.dispose();
      if (!shape) {
        whole = false;
        break;
      }
      made.push(shape);
      const mesh = new Mesh(shape, material);
      mesh.receiveShadow = true;
      // Of a wing only its panel is large enough for a shadow that anybody would see.
      mesh.castShadow = parent === root;
      fresh.push(mesh);
      shape.computeBoundingSphere();
      if (!largest || size(mesh) > size(largest)) largest = mesh;
    }
    // Parts that do not fit together stay as they are.
    if (!whole) continue;
    if (largest) largest.castShadow = true;
    for (const part of old) part.visible = false;
    for (const part of old) if (part.children.length === 0) part.removeFromParent();
    for (const mesh of fresh) mesh.layers.mask = old[0]?.layers.mask ?? 1;
    if (fresh.length > 0) parent.add(...fresh);
  }
  return made;
}
