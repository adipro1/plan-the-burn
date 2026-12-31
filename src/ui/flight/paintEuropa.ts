/**
 * Europa as a photo from close up: white ice, long red-brown cracks and nearly no craters. Nobody
 * needs a file for it. It is worked out a few rows at a time, so that the page stays smooth.
 */

const fract = (x: number) => x - Math.floor(x);
const dice = (n: number) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
/** A number between 0 and 1 for every corner of a grid, always the same. */
function corner(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const [a, b, c] = [x - i, y - j, z - k];
  const [u, v, w] = [a * a * (3 - 2 * a), b * b * (3 - 2 * b), c * c * (3 - 2 * c)];
  const row = (q: number, r: number) => {
    const one = corner(i, q, r);
    return one + (corner(i + 1, q, r) - one) * u;
  };
  const near = row(j, k) + (row(j + 1, k) - row(j, k)) * v;
  const far = row(j, k + 1) + (row(j + 1, k + 1) - row(j, k + 1)) * v;
  return near + (far - near) * w;
}
const cloudy = (x: number, y: number, z: number): number =>
  noise(x, y, z) * 0.53 +
  noise(x * 2.1, y * 2.1, z * 2.1) * 0.3 +
  noise(x * 4.3, y * 4.3, z * 4.3) * 0.17;
const smooth = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

interface Crack {
  /** The plane that cuts the ball along it. */
  readonly n: readonly [number, number, number];
  readonly off: number;
  readonly wide: number;
  /** How much of it is there, and from where on, along the line. */
  readonly begin: readonly [number, number, number];
  readonly length: number;
  readonly dark: number;
}

/** A few broad ones, and many fine ones between them. */
const CRACKS: readonly Crack[] = Array.from({ length: 74 }, (_, i) => {
  const at = (k: number) => dice(i * 7 + k);
  const broad = i < 15;
  // Most of them run from the lower left to the upper right, as if somebody had pulled at the ice.
  const turn = (broad ? 0.9 : 1.6) * (at(1) - 0.5) + (i % 4 === 0 ? 2.2 : 0.95);
  const lean = (at(2) - 0.5) * 0.9;
  const n = [
    Math.sin(turn) * Math.cos(lean),
    Math.cos(turn) * Math.cos(lean),
    Math.sin(lean),
  ] as const;
  const to = at(4) * Math.PI * 2;
  return {
    n,
    off: (at(3) - 0.5) * 1.35,
    wide: broad ? 0.008 + at(5) * 0.012 : 0.0025 + at(5) * 0.0035,
    begin: [Math.cos(to), Math.sin(to), 0.75],
    length: broad ? 0.15 + at(6) * 0.5 : 0.45 + at(6) * 0.4,
    dark: broad ? 0.75 + at(0) * 0.25 : 0.3 + at(0) * 0.35,
  };
});

/** Paints until the rows are done or the time of this frame is up. Resolves when all are there. */
export function paintEuropa(canvas: HTMLCanvasElement, isGone: () => boolean): Promise<void> {
  const paint = canvas.getContext('2d');
  const size = canvas.width;
  if (!paint) return Promise.resolve();
  const picture = paint.createImageData(size, size);
  const r = size * 0.44;
  const [mx, my] = [size * 0.5, size * 0.5];
  let row = 0;
  // One row.
  const line = (j: number) => {
    for (let i = 0; i < size; i++) {
      const [x, y] = [(i + 0.5 - mx) / r, (my - j - 0.5) / r];
      const far = Math.hypot(x, y);
      // One soft step at the edge.
      const inside = Math.min(1, Math.max(0, (1 - far) * r + 0.5));
      if (inside === 0) continue;
      const z = Math.sqrt(Math.max(0, 1 - far * far));
      picture.data.set([...ice(x, y, z), 255 * inside], (j * size + i) * 4);
    }
  };
  return new Promise((resolve) => {
    const step = () => {
      if (isGone()) return resolve();
      const until = performance.now() + 7;
      while (row < size && performance.now() < until) line(row++);
      if (row < size) return void setTimeout(step, 4);
      paint.putImageData(picture, 0, 0);
      return resolve();
    };
    step();
  });
}

const SUN = [-0.62, 0.42, 0.66] as const;

function ice(x: number, y: number, z: number): [number, number, number] {
  // Everything is a little bent, because the ice has moved since.
  const bend = (cloudy(x * 2.3 + 9, y * 2.3, z * 2.3) - 0.5) * 0.13;
  const patch = smooth(0.46, 0.72, cloudy(x * 2.1, y * 2.1 + 4, z * 2.1 + 7));
  const fine = cloudy(x * 13, y * 13, z * 13 + 3) - 0.5;
  let red = 0;
  let bright = 0;
  for (const { n, off, wide, begin, length, dark } of CRACKS) {
    const d = Math.abs(x * n[0] + y * n[1] + z * n[2] - off + bend * (0.6 + off * off));
    if (d > wide * 3) continue;
    const along = x * begin[0] + y * begin[1] + z * begin[2];
    const there = smooth(-length, -length + 0.35, along) * dark;
    const edge = 1 - smooth(wide * 0.55, wide * (1.5 + fine), d);
    red = Math.max(red, edge * there);
    // Between two dark ridges lies a bright one.
    bright = Math.max(bright, (1 - smooth(0, wide * 0.4, d)) * there * (wide > 0.007 ? 0.75 : 0));
  }
  const spots = smooth(0.64, 0.74, noise(x * 7 + 3, y * 7, z * 7)) * patch * 0.5;
  const stain = Math.min(1, patch * 0.34 + spots + Math.max(0, fine) * 0.12);
  const mix = (white: number, tan: number, brown: number) => {
    const ground = white + (tan - white) * stain;
    const cracked = ground + (brown - ground) * red;
    return cracked + (white - cracked) * bright * 0.7;
  };
  const light = Math.max(0, x * SUN[0] + y * SUN[1] + z * SUN[2]);
  const day = light ** 0.72 * (1 + fine * 0.16);
  const shade = 0.012 + day * 1.08;
  return [
    Math.min(255, mix(238, 201, 134) * shade),
    Math.min(255, mix(243, 180, 72) * shade),
    Math.min(255, mix(248, 152, 48) * (shade + 0.012)),
  ];
}
