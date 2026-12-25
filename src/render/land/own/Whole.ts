import {
  type BufferGeometry,
  type Material,
  InstancedMesh,
  Matrix4,
  Mesh,
  type Object3D,
  Quaternion,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Piece, RocketModel } from '../../rocket/buildRocket.ts';
import { MOVING_LAYER } from '../World.ts';

interface Place {
  readonly piece: Piece;
  readonly turn: Quaternion;
}

/**
 * A rocket as one mesh for each material, for as long as nothing of it has come off. A large one
 * with boosters has twenty meshes, and at the launch the pad and the people have to be drawn too.
 */
export class Whole {
  readonly #meshes: Mesh[] = [];
  readonly #parts: Object3D[] = [];
  readonly #places: Place[];

  constructor(rocket: RocketModel) {
    const pieces = [...rocket.pieces.values()];
    this.#places = pieces.map((piece) => ({ piece, turn: piece.group.quaternion.clone() }));
    const shapes = new Map<Material, BufferGeometry[]>();
    const [place, one] = [new Matrix4(), new Matrix4()];
    for (const { key, group } of pieces) {
      group.updateMatrix();
      for (const part of group.children) {
        if (!(part instanceof Mesh) || Array.isArray(part.material)) continue;
        this.#parts.push(part);
        // The stand of the payload is out of sight until the nose opens.
        if (key === 'load') continue;
        part.updateMatrix();
        place.multiplyMatrices(group.matrix, part.matrix);
        const material = part.material as Material;
        const list = shapes.get(material) ?? [];
        shapes.set(material, list);
        const many = part instanceof InstancedMesh ? part : null;
        for (let i = 0; i < (many?.count ?? 1); i++) {
          one.identity();
          many?.getMatrixAt(i, one);
          list.push((part.geometry as BufferGeometry).clone().applyMatrix4(one.premultiply(place)));
        }
      }
    }
    for (const [material, list] of shapes) {
      const shape = mergeGeometries(list);
      for (const old of list) old.dispose();
      const mesh = new Mesh(shape, material);
      mesh.name = 'own rocket';
      mesh.castShadow = !material.transparent;
      mesh.receiveShadow = true;
      mesh.layers.enable(MOVING_LAYER);
      this.#meshes.push(mesh);
    }
    rocket.add(...this.#meshes);
  }

  /** Looks at the pieces of this picture and draws them in the cheapest way. */
  update(): void {
    let whole = true;
    for (const { piece, turn } of this.#places) {
      const { group, home } = piece;
      if (
        !group.visible ||
        group.position.distanceToSquared(home) > 1e-8 ||
        Math.abs(group.quaternion.dot(turn)) < 1 - 1e-9
      ) {
        whole = false;
        break;
      }
    }
    for (const mesh of this.#meshes) mesh.visible = whole;
    for (const part of this.#parts) part.visible = !whole;
  }

  dispose(): void {
    for (const mesh of this.#meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    for (const part of this.#parts) part.visible = true;
  }
}
