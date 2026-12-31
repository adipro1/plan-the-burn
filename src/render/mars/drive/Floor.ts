import {
  type BufferAttribute,
  type BufferGeometry,
  InstancedMesh,
  type Material,
  Mesh,
} from 'three';
import type { Ground } from '../../moon/Ground.ts';

/**
 * The ground as it is drawn, triangle by triangle. Wheels, tracks and stones stand on this and not on
 * the exact function, or they would hang a finger's width over it or sink into it.
 */
export class Floor {
  readonly #ground: Ground;
  #place: ArrayLike<number> = [];
  #around = 1;
  #first = 1;
  #grows = 1;
  #rings = 0;

  constructor(ground: Ground) {
    this.#ground = ground;
  }

  /** The stones on the ground that is on the screen: grains, near ones, wide ones. */
  get stones(): InstancedMesh[] {
    return this.#shown().filter((one) => one instanceof InstancedMesh);
  }
  #shown(): readonly unknown[] {
    return this.#ground.group.children.find(({ visible }) => visible)?.children ?? [];
  }

  /** What it is made of. */
  get material(): Material | Material[] {
    const mesh = this.#shown().find((one) => one instanceof Mesh);
    if (!mesh) throw new Error('There is no ground.');
    return (mesh as Mesh).material;
  }

  /** Reads the ground that is on the screen now. */
  read(): void {
    const mesh = this.#shown().find(
      (one) => one instanceof Mesh && !(one instanceof InstancedMesh),
    ) as Mesh<BufferGeometry> | undefined;
    if (!mesh) return;
    const { array, count } = mesh.geometry.getAttribute('position') as BufferAttribute;
    const far = (i: number) => Math.hypot(array[i * 3] ?? 0, array[i * 3 + 2] ?? 0);
    this.#place = array;
    this.#first = far(1);
    this.#around = 1;
    while (this.#around < count && far(1 + this.#around) < this.#first * 1.001) this.#around += 1;
    this.#grows = Math.log(far(1 + this.#around) / this.#first);
    this.#rings = (count - 1) / this.#around;
  }

  heightAt(x: number, z: number): number {
    const r = Math.hypot(x, z);
    const turn = Math.atan2(-z, x) / (2 * Math.PI);
    const a = (turn - Math.floor(turn)) * this.#around;
    const i = Math.floor(a);
    const u = a - i;
    if (r < this.#first) {
      const edge = this.#corner(0, i) * (1 - u) + this.#corner(0, i + 1) * u;
      return this.#place.length ? (edge * r) / this.#first : 0;
    }
    const b = Math.min(this.#rings - 1.001, Math.log(r / this.#first) / this.#grows);
    const j = Math.floor(b);
    const v = b - j;
    const [near, beside, out] = [
      this.#corner(j, i),
      this.#corner(j, i + 1),
      this.#corner(j + 1, i),
    ];
    if (u + v < 1) return near + u * (beside - near) + v * (out - near);
    const over = this.#corner(j + 1, i + 1);
    return over + (1 - u) * (out - over) + (1 - v) * (beside - over);
  }
  #corner(j: number, i: number): number {
    return this.#place[(1 + j * this.#around + (i % this.#around)) * 3 + 1] ?? 0;
  }
}
