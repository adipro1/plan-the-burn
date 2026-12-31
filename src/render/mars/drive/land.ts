import type { Land } from '../../moon/Ground.ts';
import { hills, smooth } from '../../moon/heights.ts';
import { MarsLand } from '../heights.ts';
import type { Way } from './way.ts';

/** So close to the way the ground is smooth enough for wheels, and from here on it is wild, m. */
const EASY = 4.5;
const WILD = 13;

/**
 * The valley of the old river, seen from one place on the way. The driver goes around holes and steps,
 * so along the line there are none.
 */
export class DriveLand implements Land {
  readonly place;
  readonly #land = new MarsLand('river', []);
  readonly #way: Way;
  readonly #from: number;
  readonly #to: number;
  readonly #x: number;
  readonly #z: number;

  /** `middle` is m along the way. */
  constructor(way: Way, middle: number, stones = 9) {
    this.place = { stones };
    this.#way = way;
    this.#from = middle - 60;
    this.#to = middle + 60;
    const at = way.at(middle);
    [this.#x, this.#z] = [at.x, at.z];
  }

  heightAt(x: number, z: number, fine: number): number {
    const h = this.#land.heightAt(x, z, fine);
    if (Math.abs(x - this.#x) > 60 || Math.abs(z - this.#z) > 60) return h;
    const gap = this.#way.gap(x, z, this.#from, this.#to);
    if (gap > WILD) return h;
    const small =
      0.04 * hills(x / 2.1, z / 2.1, 31) + (fine < 0.5 ? 0.012 * hills(x / 0.6, z / 0.6, 32) : 0);
    const calm = this.#land.heightAt(x, z, 40) + (fine < 2 ? small : 0);
    // Far off nobody drives, and there the smooth strip ends softly.
    const near = 1 - smooth(42, 59, Math.max(Math.abs(x - this.#x), Math.abs(z - this.#z)));
    return h + (calm - h) * (1 - smooth(EASY, WILD, gap)) * near;
  }

  normalAt(x: number, z: number, fine: number): readonly [number, number, number] {
    const e = Math.max(0.15, fine);
    const dx = (this.heightAt(x + e, z, fine) - this.heightAt(x - e, z, fine)) / (2 * e);
    const dz = (this.heightAt(x, z + e, fine) - this.heightAt(x, z - e, fine)) / (2 * e);
    const long = Math.hypot(dx, 1, dz);
    return [-dx / long, 1 / long, -dz / long];
  }
}
