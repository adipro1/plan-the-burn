import type { BufferGeometry } from 'three';
import type { Corner } from '../../rocket/Shape.ts';
import { mix, smooth } from '../voyage/Reel.ts';

/** The empty bags as one round cloth, before it is crumpled. From the rim to the middle. */
export const CLOTH_RINGS: readonly Corner[] = Array.from({ length: 31 }, (_, i): Corner => [
  1 - i / 30,
  0,
]);
/** m from the middle to the rim, for the scout. The rim is ragged. */
const WIDE = 1.95;
/** From the middle to the sides of the large triangle that the open petals make, m. */
const PETALS = 0.78;

/** One fold: a sharp back between two soft valleys, 0 to 1. */
const fold = (x: number): number => (1 - Math.abs(Math.sin(x))) ** 1.25;

/** How high the cloth lies at a place, m, for the scout. `r` is 1 at the rim. */
function heightAt(x: number, z: number, r: number): number {
  const a = Math.atan2(x, z);
  // Folds that run outwards and split, and others across them where it has slumped.
  const runs = fold(a * 7 + 1.3 * Math.sin(r * 5.2 + a * 2) + 0.8 * Math.sin(a * 3 + 1));
  const across = fold(r * 11 + 1.5 * Math.sin(a * 4 + 0.6) + 0.7 * Math.sin(a * 7));
  const small = fold(x * 7.1 + 2 * Math.sin(z * 3.3)) * fold(z * 6.3 - 1.7 * Math.sin(x * 2.9));
  // Here and there some air is left.
  const lumps = 0.5 + 0.5 * Math.sin(a * 3 + 0.9) * Math.sin(r * 5 + a);
  const high =
    0.04 + 0.12 * runs * (0.4 + 0.6 * lumps) + 0.09 * across + 0.07 * small + 0.04 * lumps;
  // Below the petals it is pressed flat.
  let out = -1;
  for (let i = 0; i < 3; i++) {
    const turn = (i / 3) * Math.PI * 2;
    out = Math.max(out, -(x * Math.sin(turn) + z * Math.cos(turn)));
  }
  const free = smooth(PETALS - 0.02, PETALS + 0.24, out);
  return mix(0.3 * high + 0.02, 0.68 * high, free) * smooth(1, 0.86, r) - 0.09 * smooth(0.88, 1, r);
}

const DUST = [0.42, 0.21, 0.115] as const;

/** Lays the round cloth in folds. `large` is the size compared to the scout. */
export function crumple(shape: BufferGeometry, large: number): void {
  const [place, normal, tint] = ['position', 'normal', 'tint'].map((name) =>
    shape.getAttribute(name),
  );
  if (!place || !normal || !tint) return;
  for (let i = 0; i < place.count; i++) {
    const [u, v] = [place.getX(i), place.getZ(i)];
    const r = Math.hypot(u, v);
    const a = Math.atan2(u, v);
    const rim = 1 + 0.1 * Math.sin(a * 3 + 0.5) + 0.06 * Math.sin(a * 7) + 0.035 * Math.sin(a * 17);
    const [x, z] = [u * WIDE * rim, v * WIDE * rim];
    const h = heightAt(x, z, r);
    const near = 0.03;
    const dx = (heightAt(x + near, z, r) - h) / near;
    const dz = (heightAt(x, z + near, r) - h) / near;
    const long = Math.hypot(dx, 1, dz);
    place.setXYZ(i, x * large, h * large, z * large);
    normal.setXYZ(i, -dx / long, 1 / long, -dz / long);
    // Red dust sticks to it, most of all at the rim and in the valleys, where little light comes.
    const top = smooth(0.0, 0.16, h);
    const dust = Math.min(0.85, 0.14 + 0.26 * (1 - top) + 0.4 * smooth(0.72, 1, r));
    DUST.forEach((red, k) => tint.setComponent(i, k, mix(tint.getComponent(i, k), red, dust)));
    tint.setW(i, 0.42 + 0.58 * top);
  }
}
