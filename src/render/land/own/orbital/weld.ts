import {
  type BufferGeometry,
  Float32BufferAttribute,
  Group,
  type Material,
  Matrix4,
  Mesh,
  type Object3D,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Everything that never moves becomes one mesh for each material. */
export function flatten(object: Object3D): Group {
  object.updateMatrixWorld(true);
  const back = new Matrix4().copy(object.matrixWorld).invert();
  const lists = new Map<Material, BufferGeometry[]>();
  const shadows = new Map<Material, boolean>();
  const rest: Object3D[] = [];
  object.traverse((one) => {
    if (!(one instanceof Mesh)) {
      if (one.type === 'Sprite') rest.push(one);
      return;
    }
    const material = one.material as Material;
    const shape = (one.geometry as BufferGeometry).clone();
    const plain = shape.index ? shape.toNonIndexed() : shape;
    plain.applyMatrix4(new Matrix4().multiplyMatrices(back, one.matrixWorld));
    lists.set(material, [...(lists.get(material) ?? []), plain]);
    shadows.set(material, one.castShadow);
  });
  const group = new Group();
  for (const [material, shapes] of lists) {
    const names = new Set(Object.keys(shapes[0]?.attributes ?? {}));
    for (const shape of shapes)
      for (const name of names) if (!shape.hasAttribute(name)) names.delete(name);
    for (const shape of shapes)
      for (const name of Object.keys(shape.attributes))
        if (!names.has(name)) shape.deleteAttribute(name);
    const mesh = new Mesh(mergeGeometries(shapes), material);
    mesh.castShadow = shadows.get(material) ?? false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  for (const one of rest) {
    one.applyMatrix4(new Matrix4().multiplyMatrices(back, one.parent?.matrixWorld ?? back));
    group.add(one);
  }
  return group;
}

/**
 * A figure of stiff parts on joints becomes one mesh that is drawn at once. The joints stay where
 * they are and move it as before.
 */
export function weld(figure: Object3D): SkinnedMesh {
  const joints: Object3D[] = [];
  const shapes: BufferGeometry[] = [];
  const old: Mesh[] = [];
  let material: Material | undefined;
  figure.traverse((one) => {
    if (one instanceof Mesh) old.push(one);
  });
  for (const mesh of old) {
    const { parent } = mesh;
    if (!parent) continue;
    material ??= mesh.material as Material;
    const joint = joints.push(parent) - 1;
    mesh.updateMatrix();
    const shape = (mesh.geometry as BufferGeometry).clone().applyMatrix4(mesh.matrix);
    const { count } = shape.getAttribute('position');
    const [which, weight] = [new Uint16Array(count * 4), new Float32Array(count * 4)];
    for (let i = 0; i < count; i++) {
      which[i * 4] = joint;
      weight[i * 4] = 1;
    }
    shape.setAttribute('skinIndex', new Uint16BufferAttribute(which, 4));
    shape.setAttribute('skinWeight', new Float32BufferAttribute(weight, 4));
    shapes.push(shape);
    parent.remove(mesh);
  }
  const whole = new SkinnedMesh(mergeGeometries(shapes), material);
  const still = joints.map(() => new Matrix4());
  // The joints are plain groups. All that is asked of them is where they are.
  whole.bind(new Skeleton(joints as never[], still), new Matrix4());
  whole.castShadow = whole.receiveShadow = true;
  whole.frustumCulled = false;
  figure.add(whole);
  return whole;
}
