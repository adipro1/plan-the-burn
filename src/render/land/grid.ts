/** The ground: for each corner its place (east, up, south, m) and its slope (4 whole numbers). */
export interface Grid {
  /** Corners along one side. */
  readonly n: number;
  readonly places: Float32Array<ArrayBuffer>;
  readonly slopes: Int8Array<ArrayBuffer>;
}

/** Undoes `scripts/pack-ground.mjs`: every value is the difference to its neighbours. */
export function readGround(file: ArrayBuffer): Grid {
  const [n = 0, steps = 1] = new Uint32Array(file, 0, 2);
  const lines = new Float32Array(file, 8, 2 * n);
  const bytes = new Uint8Array(file, 8 + 8 * n);
  const count = n * n;
  const heights = new Int32Array(count);
  const places = new Float32Array(count * 3);
  const slopes = new Int8Array(count * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * n + i;
      const step = (((bytes[k] ?? 0) | ((bytes[count + k] ?? 0) << 8)) << 16) >> 16;
      const west = i > 0 ? (heights[k - 1] ?? 0) : 0;
      const north = j > 0 ? (heights[k - n] ?? 0) : 0;
      const corner = i > 0 && j > 0 ? (heights[k - n - 1] ?? 0) : 0;
      const height = (heights[k] = step + west + north - corner);
      places[k * 3] = lines[i] ?? 0;
      places[k * 3 + 1] = height / steps;
      places[k * 3 + 2] = lines[n + j] ?? 0;
      for (let axis = 0; axis < 3; axis++)
        slopes[k * 4 + axis] =
          (bytes[count * (2 + axis) + k] ?? 0) + (i > 0 ? (slopes[k * 4 - 4 + axis] ?? 0) : 0);
    }
  return { n, places, slopes };
}
