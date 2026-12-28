import { BufferAttribute, BufferGeometry, Group, Mesh, type Object3D, Vector3 } from 'three';

/** Takes the triangles whose middle is `inside` out of a merged model, and returns them as a group. */
export function cutOut(yard: Object3D, inside: (at: Vector3) => boolean): Group {
  const group = new Group();
  yard.updateMatrixWorld(true);
  const at = new Vector3();
  const meshes: Mesh[] = [];
  yard.traverse((part) => {
    if (part instanceof Mesh) meshes.push(part);
  });
  for (const mesh of meshes) {
    const shape = mesh.geometry as BufferGeometry;
    const place = shape.getAttribute('position');
    const index = shape.index?.array ?? Array.from({ length: place.count }, (_, i) => i);
    const taken: number[] = [];
    const left: number[] = [];
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i] ?? 0, index[i + 1] ?? 0, index[i + 2] ?? 0];
      at.set(0, 0, 0);
      for (const corner of corners) {
        at.x += place.getX(corner) / 3;
        at.y += place.getY(corner) / 3;
        at.z += place.getZ(corner) / 3;
      }
      at.applyMatrix4(mesh.matrixWorld);
      (inside(at) ? taken : left).push(...corners);
    }
    if (taken.length === 0) continue;
    const piece = new Mesh(withCorners(shape, taken), mesh.material);
    piece.castShadow = mesh.castShadow;
    piece.receiveShadow = mesh.receiveShadow;
    piece.renderOrder = mesh.renderOrder;
    mesh.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
    group.add(piece);
    mesh.geometry = withCorners(shape, left);
  }
  return group;
}

/** The same corners with fewer triangles. */
function withCorners(shape: BufferGeometry, corners: readonly number[]): BufferGeometry {
  const part = new BufferGeometry();
  for (const [name, attribute] of Object.entries(shape.attributes))
    part.setAttribute(name, attribute);
  part.setIndex(new BufferAttribute(new Uint32Array(corners), 1));
  part.boundingSphere = shape.boundingSphere?.clone() ?? null;
  if (!part.boundingSphere) part.computeBoundingSphere();
  return part;
}
