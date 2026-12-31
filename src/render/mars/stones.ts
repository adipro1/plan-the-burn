import { type BufferGeometry, Vector3 } from 'three';

/**
 * Broken stone has flat sides, but its corners are worn. Turns the light of every flat side towards
 * that of its neighbours: 0 keeps the sides hard, 1 makes the stone round. Costs nothing to draw.
 */
export function soften(shape: BufferGeometry, share: number): BufferGeometry {
  const [place, normal] = [shape.getAttribute('position'), shape.getAttribute('normal')];
  const names: string[] = [];
  const sums = new Map<string, Vector3>();
  for (let i = 0; i < place.count; i++) {
    const name = [place.getX(i), place.getY(i), place.getZ(i)]
      .map((v) => String(Math.round(v * 1e4)))
      .join();
    names.push(name);
    const sum = sums.get(name) ?? new Vector3();
    sums.set(name, sum.add(ONE.fromBufferAttribute(normal, i)));
  }
  names.forEach((name, i) => {
    const sum = sums.get(name);
    if (!sum) return;
    ONE.fromBufferAttribute(normal, i).lerp(MEAN.copy(sum).normalize(), share).normalize();
    normal.setXYZ(i, ONE.x, ONE.y, ONE.z);
  });
  return shape;
}

const ONE = new Vector3();
const MEAN = new Vector3();
