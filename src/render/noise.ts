import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';
import { createRandom } from '../sim/rng.ts';

const SIZE = 256;

/** A small seamless picture of random shapes. Each colour holds another pattern. */
export function createNoise(): DataTexture {
  const data = new Uint8Array(SIZE * SIZE * 4);
  const random = createRandom(11);
  for (let channel = 0; channel < 4; channel++) {
    const sum = new Float32Array(SIZE * SIZE);
    let strength = 1;
    for (let cells = 6; cells < SIZE; cells *= 2) {
      const grid = Float32Array.from({ length: cells * cells }, () => random());
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const i = y * SIZE + x;
          sum[i] = (sum[i] ?? 0) + strength * between(grid, cells, x, y);
        }
      }
      strength *= 0.56;
    }
    const low = sum.reduce((a, b) => Math.min(a, b), Infinity);
    const high = sum.reduce((a, b) => Math.max(a, b), -Infinity);
    sum.forEach((value, i) => {
      data[i * 4 + channel] = Math.round(((value - low) / (high - low)) * 255);
    });
  }
  const texture = new DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/** A soft value between the four nearest grid points. The edges meet without a seam. */
function between(grid: Float32Array, cells: number, x: number, y: number): number {
  const u = (x / SIZE) * cells;
  const v = (y / SIZE) * cells;
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const soft = (t: number) => t * t * (3 - 2 * t);
  const fx = soft(u - x0);
  const fy = soft(v - y0);
  const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)] ?? 0;
  const top = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
  const bottom = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
  return top * (1 - fy) + bottom * fy;
}
