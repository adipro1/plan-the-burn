import type { MarsSite } from '../../game/company/rocket/mars.ts';
import { MARS_PLACES, MarsLand } from './heights.ts';

/** What each photo from the orbit shows: its middle and its width, m. */
const FRAMES: Readonly<Record<MarsSite, { x: number; z: number; wide: number }>> = {
  plain: { x: 60, z: 0, wide: 1300 },
  dunes: { x: 60, z: 0, wide: 900 },
  river: { x: 230, z: -60, wide: 1150 },
};
export const MARS_PHOTO = { width: 288, height: 150 } as const;
/** Milliseconds of work between two pictures of the film. */
const SLICE = 7;
const pause = () => new Promise((next) => setTimeout(next, 0));

const taken = new Map<MarsSite, Promise<ImageData>>();
/** Every photo is taken once, from the same ground that the film shows. */
export const marsPhoto = (site: MarsSite): Promise<ImageData> => {
  let photo = taken.get(site);
  if (!photo) taken.set(site, (photo = develop(site)));
  return photo;
};
/** One after the other, so that the film does not stop. */
export async function prepareMarsPhotos(): Promise<void> {
  for (const site of Object.keys(FRAMES) as MarsSite[]) await marsPhoto(site);
}

async function develop(site: MarsSite): Promise<ImageData> {
  const { width, height } = MARS_PHOTO;
  let until = performance.now() + SLICE;
  const breathe = async () => {
    if (performance.now() < until) return;
    await pause();
    until = performance.now() + SLICE;
  };
  const { x, z, wide } = FRAMES[site];
  const land = new MarsLand(site, []);
  const step = wide / width;
  const high = new Float32Array(width * height);
  for (let j = 0; j < height; j++) {
    await breathe();
    for (let i = 0; i < width; i++)
      high[j * width + i] = land.heightAt(
        x + (i - width / 2) * step,
        z + (j - height / 2) * step,
        step,
      );
  }
  const { sun, from, sand } = MARS_PLACES[site];
  const up = Math.tan((sun * Math.PI) / 180);
  const [sx, sz] = [-Math.cos(from), Math.sin(from)];
  const at = (i: number, j: number) =>
    high[
      Math.min(height - 1, Math.max(0, Math.round(j))) * width +
        Math.min(width - 1, Math.max(0, Math.round(i)))
    ] ?? 0;
  const picture = new ImageData(width, height);
  const long = Math.hypot(1, up);
  for (let j = 0; j < height; j++) {
    await breathe();
    for (let i = 0; i < width; i++) {
      const here = at(i, j);
      const dx = (at(i + 1, j) - at(i - 1, j)) / (2 * step);
      const dz = (at(i, j + 1) - at(i, j - 1)) / (2 * step);
      let lit = Math.max(0, (up - dx * sx - dz * sz) / (long * Math.hypot(1, dx, dz)));
      for (let k = 1; k < 30 && lit > 0.02; k++)
        if (at(i + sx * k, j + sz * k) > here + k * step * up + step * 0.15) lit *= 0.5;
      const light = Math.min(1, 0.16 + 1.35 * lit);
      const p = (j * width + i) * 4;
      picture.data[p] = 255 * light ** 0.8 * (0.94 - 0.2 * sand);
      picture.data[p + 1] = 255 * light ** 0.95 * (0.64 - 0.16 * sand);
      picture.data[p + 2] = 255 * light * (0.45 - 0.11 * sand);
      picture.data[p + 3] = 255;
    }
  }
  return picture;
}
