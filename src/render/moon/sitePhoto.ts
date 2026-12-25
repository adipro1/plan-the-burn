import type { MoonSite } from '../../game/company/rocket/moon.ts';
import { HOLE, MoonLand, PLACES } from './heights.ts';

/** What each photo from the orbit shows: its middle and its width, m. */
const FRAMES: Readonly<Record<MoonSite, { x: number; z: number; wide: number }>> = {
  plain: { x: 60, z: 0, wide: 900 },
  crater: { x: 2100, z: -700, wide: 9500 },
  tube: { x: HOLE.x - 30, z: HOLE.z + 25, wide: 330 },
};

const ROWS = 3;

/** The ground of a place from above, in its own light. It is the same ground that the film shows. */
export async function drawSite(canvas: HTMLCanvasElement, site: MoonSite): Promise<void> {
  const page = canvas.getContext('2d');
  if (!page) return;
  const { width, height } = canvas;
  const { x, z, wide } = FRAMES[site];
  const land = new MoonLand(site, []);
  const step = wide / width;
  const high = new Float32Array(width * height);
  for (let j = 0; j < height; j++) {
    // A few rows for every picture of the film, so that nothing stops.
    if (j % ROWS === 0) await new Promise((next) => setTimeout(next, 12));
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
  const picture = page.createImageData(width, height);
  const long = Math.hypot(1, up);
  for (let j = 0; j < height; j++)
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
  page.putImageData(picture, 0, 0);
}
