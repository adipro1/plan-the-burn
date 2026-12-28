import type { MoonSite } from '../../game/company/rocket/moon.ts';
import { HOLE, MoonLand, PLACES } from './heights.ts';

/** What each photo from the orbit shows: its middle and its width, m. */
const FRAMES: Readonly<Record<MoonSite, { x: number; z: number; wide: number }>> = {
  plain: { x: 60, z: 0, wide: 900 },
  crater: { x: 2100, z: -700, wide: 9500 },
  tube: { x: HOLE.x - 30, z: HOLE.z + 25, wide: 330 },
};

/** The photo in dots. */
export const PHOTO = { width: 288, height: 150 } as const;
/** Milliseconds of work between two pictures of the film. */
const SLICE = 7;
const pause = () => new Promise((next) => setTimeout(next, 0));

/** Every photo is taken once. The first ones are developed while the crew still flies there. */
const taken = new Map<MoonSite, Promise<ImageData>>();
export const sitePhoto = (site: MoonSite): Promise<ImageData> => {
  let photo = taken.get(site);
  if (!photo) taken.set(site, (photo = develop(site)));
  return photo;
};
/** One after the other, so that the film does not stop. */
export async function prepareSites(): Promise<void> {
  for (const site of Object.keys(FRAMES) as MoonSite[]) await sitePhoto(site);
}

/** The ground of a place from above, in its own light. It is the same ground that the film shows. */
async function develop(site: MoonSite): Promise<ImageData> {
  const { width, height } = PHOTO;
  // Not by rows: where pictures of the film are slow, a photo must not wait for fifty of them.
  let until = performance.now() + SLICE;
  const { x, z, wide } = FRAMES[site];
  const land = new MoonLand(site, []);
  const step = wide / width;
  const high = new Float32Array(width * height);
  for (let j = 0; j < height; j++) {
    if (performance.now() > until) {
      await pause();
      until = performance.now() + SLICE;
    }
    for (let i = 0; i < width; i++)
      high[j * width + i] = land.heightAt(
        x + (i - width / 2) * step,
        z + (j - height / 2) * step,
        step,
      );
  }
  const { sun, from } = PLACES[site];
  // A photo is taken when the Sun stands a little higher, so that something can be seen.
  const up = Math.tan(((sun + 6) * Math.PI) / 180);
  const [sx, sz] = [-Math.cos(from), Math.sin(from)];
  const at = (i: number, j: number) =>
    high[
      Math.min(height - 1, Math.max(0, Math.round(j))) * width +
        Math.min(width - 1, Math.max(0, Math.round(i)))
    ] ?? 0;
  const picture = new ImageData(width, height);
  const long = Math.hypot(1, up);
  for (let j = 0; j < height; j++) {
    if (performance.now() > until) {
      await pause();
      until = performance.now() + SLICE;
    }
    for (let i = 0; i < width; i++) {
      const here = at(i, j);
      const [dx, dz] = [
        (at(i + 1, j) - at(i - 1, j)) / (2 * step),
        (at(i, j + 1) - at(i, j - 1)) / (2 * step),
      ];
      const toSun = (up - dx * sx - dz * sz) / (long * Math.hypot(1, dx, dz));
      let lit = Math.max(0, toSun);
      for (let k = 1; k < 46 && lit > 0; k++)
        if (at(i + sx * k, j + sz * k) > here + k * step * up + step * 0.15) lit *= 0.35;
      // As on the ground: dust is about as bright at its edge as in its middle.
      const light = 255 * Math.min(1, 1.55 * (lit / (lit + 0.62)) + 0.025) ** 0.62;
      const p = (j * width + i) * 4;
      picture.data[p] = light;
      picture.data[p + 1] = light * 0.985;
      picture.data[p + 2] = light * 0.955;
      picture.data[p + 3] = 255;
    }
  }
  return picture;
}
