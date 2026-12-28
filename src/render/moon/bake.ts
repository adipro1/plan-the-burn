import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  type Texture,
} from 'three';
import { createRandom } from '../../sim/rng.ts';
import { crater } from './heights.ts';

/** Pictures that are worked out once while the scene loads: small craters, and the whole Moon. */
const TILE = 512;
const WIDE = 2048;
const HIGH = 1024;
const COARSE = 8;
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function finish(data: Uint8Array, wide: number, high: number, sharp: number): DataTexture {
  const texture = new DataTexture(data, wide, high);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = sharp;
  texture.needsUpdate = true;
  return texture;
}

/**
 * A piece of ground that repeats without a seam. Red and green hold how it leans, blue how bright
 * the dust is, alpha its height. The same picture serves every size, because the Moon looks alike
 * from every height.
 */
export async function bakeTile(): Promise<Texture> {
  const random = createRandom(29);
  const h = new Float32Array(TILE * TILE);
  const bright = new Float32Array(TILE * TILE);
  // Waves that fit, for soft unevenness.
  for (let n = 0; n < 26; n++) {
    const [a, b] = [Math.round((random() - 0.5) * 22), Math.round((random() - 0.5) * 22)];
    if (!a && !b) continue;
    const turn = random() * 6.28;
    const strong = 0.55 / Math.hypot(a, b) ** 1.25;
    const [u, v] = [(a * 2 * Math.PI) / TILE, (b * 2 * Math.PI) / TILE];
    // sin(a + b) from two short lists is much quicker than a sine for every dot.
    const across = Float32Array.from({ length: TILE * 2 }, (_, x) =>
      x < TILE ? Math.sin(x * u) : Math.cos((x - TILE) * u),
    );
    for (let y = 0; y < TILE; y++) {
      const [s, c] = [4 * strong * Math.sin(y * v + turn), 4 * strong * Math.cos(y * v + turn)];
      for (let x = 0; x < TILE; x++) {
        const at = y * TILE + x;
        h[at] = (h[at] ?? 0) + (across[x] ?? 0) * c + (across[x + TILE] ?? 0) * s;
      }
    }
  }
  await pause();
  for (let n = 0; n < 1500; n++) {
    // Many small ones and few large ones.
    const r = Math.min(46, 2.1 / Math.sqrt(1 - random() * 0.9985));
    const [cx, cy] = [random() * TILE, random() * TILE];
    const fresh = random() ** 2.2;
    const far = Math.ceil(r * 2.4);
    for (let y = -far; y <= far; y++)
      for (let x = -far; x <= far; x++) {
        const px = Math.floor(cx) + x;
        const py = Math.floor(cy) + y;
        const d = Math.sqrt((px - cx) ** 2 + (py - cy) ** 2) / r;
        if (d >= 2.4) continue;
        const at = (((py % TILE) + TILE) % TILE) * TILE + (((px % TILE) + TILE) % TILE);
        h[at] = (h[at] ?? 0) + r * crater(d, fresh);
        if (fresh > 0.5) bright[at] = (bright[at] ?? 0) + (fresh - 0.5) * Math.max(0, 1 - d / 2);
      }
  }
  // Grit, so that the ground near the camera is not made of wax.
  const grit = Float32Array.from(h, () => random() - 0.5);
  const data = new Uint8Array(TILE * TILE * 4);
  const at = (x: number, y: number) => {
    const i = ((y + TILE) % TILE) * TILE + ((x + TILE) % TILE);
    return (h[i] ?? 0) + 0.34 * (grit[i] ?? 0);
  };
  for (let y = 0; y < TILE; y++)
    for (let x = 0; x < TILE; x++) {
      const i = (y * TILE + x) * 4;
      const [dx, dy] = [(at(x + 1, y) - at(x - 1, y)) / 2, (at(x, y + 1) - at(x, y - 1)) / 2];
      data[i] = 127.5 + 127 * Math.max(-1, Math.min(1, dx));
      data[i + 1] = 127.5 + 127 * Math.max(-1, Math.min(1, dy));
      data[i + 2] = Math.max(
        0,
        Math.min(255, 118 + 70 * (bright[i / 4] ?? 0) + 26 * (grit[i / 4] ?? 0)),
      );
      data[i + 3] = Math.max(0, Math.min(255, 150 + 9 * (h[i / 4] ?? 0)));
    }
  return finish(data, TILE, TILE, 8);
}

/** The dark seas of the near side: latitude, longitude, and half their size in degrees. */
const SEAS: readonly (readonly [number, number, number, number])[] = [
  [33, -16, 19, 17],
  [28, 18, 11, 10],
  [8, 31, 13, 10],
  [17, 59, 7, 6],
  [-4, 51, 9, 11],
  [-15, 35, 6, 6],
  [20, -56, 17, 24],
  [-4, -46, 16, 13],
  [-21, -16, 13, 9],
  [-24, -39, 7, 6],
  [-10, -23, 9, 7],
  [57, 0, 30, 3.4],
  [13, 4, 6, 5],
  [2, 2, 8, 4],
  [27, 147, 6, 6],
  [-20, 129, 5, 5],
  [-35, 163, 13, 9],
];
/** Known craters: latitude, longitude, radius in km, and how far their rays go. */
const NAMED: readonly (readonly [number, number, number, number])[] = [
  [-43.3, -11.4, 43, 26],
  [9.6, -20, 47, 11],
  [8.1, -38, 16, 9],
  [23.7, -47.5, 20, 7],
  [51.6, -9.4, 50, 0],
  [-58.4, -14.4, 112, 0],
  [-9.3, -2, 77, 0],
  [-8.9, 60.9, 66, 0],
  [-13.4, -1.9, 54, 0],
  [16.1, 46.8, 14, 7],
  [29.7, -4, 41, 0],
  [-17.7, 61.4, 88, 0],
  [35, 102, 12, 14],
  [-20.4, 129.1, 90, 0],
  [5.5, 141, 60, 5],
  [-10, 179, 95, 0],
  [40, -135, 55, 9],
];
const KM = (2 * Math.PI * 1737.4) / WIDE;
/** Heights are exaggerated so much, or the ball would look like a billiard ball from far away. */
const HIGHER = 1.7;

/** The whole Moon as a map: how it leans to the east and to the north, how bright it is, its height. */
export async function bakeMoon(): Promise<Texture> {
  const random = createRandom(4);
  const h = new Float32Array(WIDE * HIGH);
  const light = new Float32Array(WIDE * HIGH).fill(1);
  const dark = new Float32Array(WIDE * HIGH);
  // Rough outlines for the seas, worked out on a coarse grid and drawn out over the fine one.
  const bumps = Array.from({ length: 24 }, (_, i) => {
    const size = 2.4 * 1.17 ** i;
    return [
      random() * size - size / 2,
      random() * size - size / 2,
      random() * size - size / 2,
      random() * 6.28,
    ] as const;
  });
  const [cw, ch] = [WIDE / COARSE, HIGH / COARSE + 1];
  const rough = new Float32Array(cw * ch);
  const seas = new Float32Array(cw * ch);
  for (let y = 0; y < ch; y++) {
    const lat = (y / (ch - 1) - 0.5) * Math.PI;
    const [s, c] = [Math.sin(lat), Math.cos(lat)];
    if (y % 32 === 31) await pause();
    for (let x = 0; x < cw; x++) {
      const lon = (x / cw - 0.5) * 2 * Math.PI;
      const [px, pz] = [c * Math.cos(lon), c * Math.sin(lon)];
      let sum = 0;
      bumps.forEach(([a, b, d, e], i) => {
        sum += Math.sin((px * a + s * b + pz * d) * 2.2 + e) / (1.6 + i * 0.32);
      });
      let sea = -9;
      for (const [la, lo, wide, tall] of SEAS) {
        const dy = (lat * 57.2958 - la) / tall;
        const dx = (((lon * 57.2958 - lo + 540) % 360) - 180) * (c / wide);
        sea = Math.max(sea, 1.08 - Math.hypot(dx, dy) - 0.21 * sum);
      }
      rough[y * cw + x] = sum;
      seas[y * cw + x] = sea;
    }
  }
  const between = (list: Float32Array, x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j];
    const [a, b] = [j * cw, Math.min(ch - 1, j + 1) * cw];
    const next = (i + 1) % cw;
    return (
      ((list[a + i] ?? 0) * (1 - u) + (list[a + next] ?? 0) * u) * (1 - v) +
      ((list[b + i] ?? 0) * (1 - u) + (list[b + next] ?? 0) * u) * v
    );
  };
  for (let y = 0; y < HIGH; y++) {
    if (y % 128 === 127) await pause();
    for (let x = 0; x < WIDE; x++) {
      const at = y * WIDE + x;
      const [u, v] = [x / COARSE, y / COARSE];
      const sum = between(rough, u, v);
      const sea = Math.min(1, Math.max(0, between(seas, u, v) / 0.5));
      const deep = sea * sea * (3 - 2 * sea);
      dark[at] = deep;
      light[at] = 1 + (0.035 + 0.075 * deep) * sum;
      h[at] = 0.9 * sum * (1 - 0.8 * deep) - 1.6 * deep;
    }
  }
  const stamp = (lat: number, lon: number, r: number, fresh: number, rays: number) => {
    const [cy, cx] = [(lat / 180 + 0.5) * HIGH, (lon / 360 + 0.5) * WIDE];
    const reach = Math.max(2.4, rays);
    const across = Math.max(0.06, Math.cos((lat * Math.PI) / 180));
    const [fy, fx] = [Math.ceil((r * reach) / KM), Math.ceil((r * reach) / KM / across)];
    const turn = random() * 6;
    for (let y = -fy; y <= fy; y++) {
      const py = Math.floor(cy) + y;
      if (py < 0 || py >= HIGH) continue;
      const wide = Math.max(0.02, Math.cos(((py + 0.5) / HIGH - 0.5) * Math.PI));
      for (let x = -Math.min(fx, WIDE / 2); x < Math.min(fx, WIDE / 2); x++) {
        const px = Math.floor(cx) + x;
        const [dx, dy] = [(px - cx) * wide * KM, (py - cy) * KM];
        const d = Math.sqrt(dx * dx + dy * dy) / r;
        if (d >= reach) continue;
        const at = py * WIDE + (((px % WIDE) + WIDE) % WIDE);
        // Large craters are flat inside, and often have a peak.
        let bowl = crater(d, fresh);
        if (r > 18 && d < 1)
          bowl =
            Math.max(bowl, -(0.05 + 0.1 * fresh)) +
            (r > 30 && d < 0.16 ? 0.05 * (1 - d / 0.16) : 0);
        const filled = 1 - 0.86 * (dark[at] ?? 0) * (fresh < 0.55 ? 1 : 0);
        h[at] = (h[at] ?? 0) + r * bowl * filled * 0.8;
        if (fresh > 0.6 && d < 2) light[at] = (light[at] ?? 1) + 0.34 * (fresh - 0.5) * (1 - d / 2);
        if (rays > 0 && d > 0.9) {
          const a = Math.atan2(dy, dx);
          const beam = Math.max(
            0,
            Math.sin(a * 5 + turn) * 0.5 +
              Math.sin(a * 9 - turn * 2) * 0.35 +
              Math.sin(a * 17 + turn * 3) * 0.32 -
              0.05,
          );
          light[at] =
            (light[at] ?? 1) + 0.42 * beam * (1 - d / rays) ** 1.3 + 0.2 * Math.max(0, 1 - d / 4);
        }
      }
    }
  };
  for (let n = 0; n < 9500; n++) {
    const r = Math.min(130, 8 / Math.sqrt(1 - random() * 0.9962));
    const lat = (Math.asin(random() * 2 - 1) * 180) / Math.PI;
    if (Math.abs(lat) > 84) continue;
    stamp(lat, random() * 360 - 180, r, random() ** 1.7 * (r > 50 ? 0.55 : 0.95), 0);
    if (n % 400 === 399) await pause();
  }
  for (const [lat, lon, r, rays] of NAMED) stamp(lat, lon, r, rays ? 0.95 : 0.6, rays);
  await pause();
  const data = new Uint8Array(WIDE * HIGH * 4);
  for (let y = 0; y < HIGH; y++) {
    const wide = Math.max(0.08, Math.cos(((y + 0.5) / HIGH - 0.5) * Math.PI));
    const [up, down] = [Math.min(HIGH - 1, y + 1) * WIDE, Math.max(0, y - 1) * WIDE];
    for (let x = 0; x < WIDE; x++) {
      const at = y * WIDE + x;
      const east =
        (h[y * WIDE + ((x + 1) % WIDE)] ?? 0) - (h[y * WIDE + ((x + WIDE - 1) % WIDE)] ?? 0);
      const north = (h[up + x] ?? 0) - (h[down + x] ?? 0);
      const tone = (light[at] ?? 1) * (1 - 0.56 * (dark[at] ?? 0));
      data[at * 4] = 127.5 + 127 * Math.max(-1, Math.min(1, (HIGHER * east) / (2 * KM * wide)));
      data[at * 4 + 1] = 127.5 + 127 * Math.max(-1, Math.min(1, (HIGHER * north) / (2 * KM)));
      data[at * 4 + 2] = Math.max(0, Math.min(255, 150 * tone));
      data[at * 4 + 3] = Math.max(0, Math.min(255, 128 + 13 * (h[at] ?? 0)));
    }
  }
  return finish(data, WIDE, HIGH, 8);
}
