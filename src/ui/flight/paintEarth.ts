/** Draws the Earth as a photo from far away, out of the same maps that the flight uses. */
export async function paintEarth(
  canvas: HTMLCanvasElement,
  middle: { latitude: number; longitude: number },
): Promise<void> {
  const [ground, clouds] = await Promise.all([pixels('day-2048'), pixels('clouds-2048')]);
  const paint = canvas.getContext('2d');
  if (!paint) return;
  const size = canvas.width;
  const picture = paint.createImageData(size, size);
  const lat = (middle.latitude * Math.PI) / 180;
  const lon = (middle.longitude * Math.PI) / 180;
  const [sinLat, cosLat] = [Math.sin(lat), Math.cos(lat)];
  // The globe leaves a rim for the shine of the air.
  const r = size * 0.485;
  const sun = [-0.42, 0.34, 0.84] as const;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = (i + 0.5 - size / 2) / r;
      const y = (size / 2 - j - 0.5) / r;
      const far = Math.hypot(x, y);
      const at = (j * size + i) * 4;
      if (far >= 1) {
        const shine =
          Math.exp(-(far - 1) * 95) * Math.max(0, 0.55 + 0.6 * (x * sun[0] + y * sun[1]));
        picture.data.set([105, 170, 255, 255 * Math.min(1, shine)], at);
        continue;
      }
      const z = Math.sqrt(1 - far * far);
      const up = Math.asin(y * cosLat + z * sinLat);
      const east = lon + Math.atan2(x, z * cosLat - y * sinLat);
      const u = (((east / (2 * Math.PI) + 0.5) % 1) + 1) % 1;
      const v = 0.5 - up / Math.PI;
      const light = Math.max(0, x * sun[0] + y * sun[1] + z * sun[2]);
      const day = Math.min(1, light * 1.25) ** 0.8;
      const cloud = Math.min(1, read(clouds, u, v, 0) ** 1.1 * 1.15);
      // The air makes everything bluer towards the rim.
      const air = (1 - z) ** 3;
      // Ice is brighter than all else on the map. Less of it, so that it keeps its shape.
      const bright = (read(ground, u, v, 0) + read(ground, u, v, 1)) / 2;
      const ice = 1 - 0.36 * Math.min(1, Math.max(0, (bright - 0.45) / 0.4));
      for (let c = 0; c < 3; c++) {
        const land = read(ground, u, v, c) ** 0.82 * 1.16 * ice;
        const seen = land * (1 - cloud) + cloud * 0.94;
        const sky = [0.36, 0.62, 1][c] ?? 1;
        picture.data[at + c] =
          255 * Math.min(1, day * (seen * (1 - air * 0.75) + sky * air * 0.95) + 0.008);
      }
      picture.data[at + 3] = 255 * Math.min(1, (1 - far) * r + 0.35);
    }
  paint.putImageData(picture, 0, 0);
}

async function pixels(name: string): Promise<ImageData> {
  const image = new Image();
  image.src = `./earth/${name}.webp`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const paint = canvas.getContext('2d', { willReadFrequently: true });
  if (!paint) throw new Error('This browser cannot read pictures.');
  paint.drawImage(image, 0, 0);
  return paint.getImageData(0, 0, canvas.width, canvas.height);
}

/** One colour of the map, mixed from the four pixels around a place, 0 to 1. */
function read({ data, width, height }: ImageData, u: number, v: number, colour: number): number {
  const x = u * width - 0.5;
  const y = Math.min(height - 1.001, Math.max(0, v * height - 0.5));
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j];
  const pick = (a: number, b: number) =>
    (data[(b * width + ((a + width) % width)) * 4 + colour] ?? 0) / 255;
  return (
    (pick(i, j) * (1 - f) + pick(i + 1, j) * f) * (1 - g) +
    (pick(i, j + 1) * (1 - f) + pick(i + 1, j + 1) * f) * g
  );
}
