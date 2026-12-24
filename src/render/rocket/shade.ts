/** Directions spread evenly over a ball. */
const COUNT = 40;
const RAYS = Float64Array.from({ length: COUNT }, (_, i) => i).reduce(
  (rays, i) => {
    const y = 1 - (2 * (i + 0.5)) / COUNT;
    const r = Math.sqrt(1 - y * y);
    const turn = i * 2.399963;
    rays.set([Math.cos(turn) * r, y, Math.sin(turn) * r], i * 3);
    return rays;
  },
  new Float64Array(COUNT * 3),
);
const MOST_CELLS = 1_600_000;

/**
 * How much of the open sky each corner sees, 0 to 1. The shape is filled into small cells, and rays
 * walk through them. That takes a few hundredths of a second where real rays would take seconds.
 */
export function shadeOf(
  place: Float32Array,
  normal: Float32Array,
  index: Uint32Array,
  /** Smallest side of a cell, and how far a ray walks, m. */
  fine = 0.012,
  reach = 0.55,
): Float32Array {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < place.length; i++) {
    const v = place[i] ?? 0;
    const axis = i % 3;
    if (v < (low[axis] ?? 0)) low[axis] = v;
    if (v > (high[axis] ?? 0)) high[axis] = v;
  }
  const size = low.map((v, i) => (high[i] ?? 0) - v + 0.01);
  const [sx = 1, sy = 1, sz = 1] = size;
  const cell = Math.max(fine, Math.cbrt((sx * sy * sz) / MOST_CELLS));
  const [nx, ny, nz] = [sx, sy, sz].map((s) => Math.ceil(s / cell) + 3) as [number, number, number];
  const [ox = 0, oy = 0, oz = 0] = low.map((v) => v - cell * 1.5);
  const full = new Uint8Array(nx * ny * nz);
  const cellAt = (x: number, y: number, z: number) =>
    Math.floor((x - ox) / cell) +
    nx * (Math.floor((y - oy) / cell) + ny * Math.floor((z - oz) / cell));
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [(index[i] ?? 0) * 3, (index[i + 1] ?? 0) * 3, (index[i + 2] ?? 0) * 3];
    const [ax, ay, az] = [place[a] ?? 0, place[a + 1] ?? 0, place[a + 2] ?? 0];
    const [ux, uy, uz] = [(place[b] ?? 0) - ax, (place[b + 1] ?? 0) - ay, (place[b + 2] ?? 0) - az];
    const [vx, vy, vz] = [(place[c] ?? 0) - ax, (place[c + 1] ?? 0) - ay, (place[c + 2] ?? 0) - az];
    const long = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz));
    const other = Math.min(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz));
    const steps = Math.ceil(long / (cell * 0.8));
    const few = Math.max(1, Math.ceil(other / (cell * 0.8)));
    const [n, m] = Math.hypot(ux, uy, uz) >= other + 1e-9 ? [steps, few] : [few, steps];
    const [p, q] = n * m > 0 ? [n, Math.max(m, few)] : [1, 1];
    for (let s = 0; s <= p; s++) {
      const e = s / p;
      const reachable = Math.ceil(q * (1 - e));
      for (let t = 0; t <= reachable; t++) {
        const f = reachable ? ((1 - e) * t) / reachable : 0;
        full[cellAt(ax + ux * e + vx * f, ay + uy * e + vy * f, az + uz * e + vz * f)] = 1;
      }
    }
  }
  const count = place.length / 3;
  const open = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const [nX, nY, nZ] = [normal[i * 3] ?? 0, normal[i * 3 + 1] ?? 0, normal[i * 3 + 2] ?? 0];
    const x = (place[i * 3] ?? 0) + nX * cell * 1.8;
    const y = (place[i * 3 + 1] ?? 0) + nY * cell * 1.8;
    const z = (place[i * 3 + 2] ?? 0) + nZ * cell * 1.8;
    let seen = 0;
    let total = 0;
    for (let k = 0; k < COUNT * 3; k += 3) {
      const dx = RAYS[k] ?? 0;
      const dy = RAYS[k + 1] ?? 0;
      const dz = RAYS[k + 2] ?? 0;
      const up = dx * nX + dy * nY + dz * nZ;
      if (up < 0.12) continue;
      total += up;
      let free = 1;
      let far = cell * 0.6;
      while (far < reach) {
        const cx = Math.floor((x + dx * far - ox) / cell);
        const cy = Math.floor((y + dy * far - oy) / cell);
        const cz = Math.floor((z + dz * far - oz) / cell);
        if (cx < 0 || cy < 0 || cz < 0 || cx >= nx || cy >= ny || cz >= nz) break;
        if (full[cx + nx * (cy + ny * cz)]) {
          // Things far away darken less.
          free = 0.55 * (far / reach);
          break;
        }
        far += Math.max(cell * 0.95, far * 0.16);
      }
      seen += up * free;
    }
    open[i] = 0.06 + 0.94 * (total ? seen / total : 1);
  }
  return open;
}
