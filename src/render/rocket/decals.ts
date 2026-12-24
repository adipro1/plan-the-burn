import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
} from 'three';
import type { Livery } from './looks.ts';

/** One picture holds every letter and badge of a rocket, so that they are one draw call. */
const SIZE = 1024;
type Area = readonly [x: number, y: number, w: number, h: number];
const AREAS = {
  name: [0, 0, 1024, 176],
  badge: [0, 180, 400, 400],
  one: [410, 180, 150, 190],
  two: [565, 180, 150, 190],
  three: [720, 180, 150, 190],
  hazard: [410, 380, 600, 60],
  marks: [410, 450, 600, 130],
  arrow: [880, 180, 130, 190],
  plate: [0, 590, 260, 130],
} as const satisfies Record<string, Area>;
export type DecalKey = keyof typeof AREAS;

export interface DecalSheet {
  readonly picture: CanvasTexture;
  /** How wide the name is for its height. */
  readonly nameShape: number;
}

/** Draws the letters and badges of one livery. */
export function drawDecals({ hull, accent, name }: Livery): DecalSheet {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const page = canvas.getContext('2d');
  const color = `#${accent.toString(16).padStart(6, '0')}`;
  const ink = hull === 'night' ? '#f4f7fb' : '#13233b';
  let nameShape = 0;
  if (page) {
    // The see-through parts carry the ink as well, or the letters would get a dark rim.
    page.fillStyle = ink;
    page.globalAlpha = 0.004;
    page.fillRect(0, 0, SIZE, SIZE);
    page.globalAlpha = 1;
    page.textBaseline = 'middle';
    page.textAlign = 'left';
    const text = name.trim();
    if (text) {
      let size = 190;
      const font = () => `800 ${String(size)}px 'Archivo', system-ui, sans-serif`;
      page.font = font();
      const wide = page.measureText(text).width;
      if (wide > 1000) {
        size = Math.floor((size * 1000) / wide);
        page.font = font();
      }
      page.fillText(text, 10, 94);
      nameShape = Math.min(1024, page.measureText(text).width + 20) / 176;
    }
    badge(page, AREAS.badge, color, ink, hull === 'night');
    page.textAlign = 'center';
    page.font = "800 200px 'Archivo', system-ui, sans-serif";
    // The numbers stand on the skirt, which has the other shade.
    page.fillStyle = hull === 'night' ? '#13233b' : '#f4f7fb';
    for (const [i, key] of (['one', 'two', 'three'] as const).entries()) {
      const [x, y, w, h] = AREAS[key];
      page.fillText(String(i + 1), x + w / 2, y + h / 2 + 12);
    }
    // A strip of slanted bars, for places where nobody should step.
    const [hx, hy, hw, hh] = AREAS.hazard;
    page.save();
    page.beginPath();
    page.rect(hx, hy, hw, hh);
    page.clip();
    page.fillStyle = '#ffb71b';
    page.fillRect(hx, hy, hw, hh);
    page.fillStyle = '#15171b';
    for (let x = hx - hh; x < hx + hw; x += 60) {
      page.beginPath();
      page.moveTo(x, hy + hh);
      page.lineTo(x + hh, hy);
      page.lineTo(x + hh + 30, hy);
      page.lineTo(x + 30, hy + hh);
      page.fill();
    }
    page.restore();
    // Measuring crosses that cameras follow.
    const [mx, my] = AREAS.marks;
    for (let i = 0; i < 4; i++) {
      const [cx, cy] = [mx + 70 + i * 145, my + 65];
      page.fillStyle = ink;
      page.beginPath();
      page.arc(cx, cy, 55, 0, Math.PI * 2);
      page.fill();
      page.fillStyle = hull === 'night' ? '#13233b' : '#f4f7fb';
      for (const from of [0, Math.PI]) {
        page.beginPath();
        page.moveTo(cx, cy);
        page.arc(cx, cy, 46, from, from + Math.PI / 2);
        page.fill();
      }
    }
    const [ax, ay, aw, ah] = AREAS.arrow;
    page.fillStyle = color;
    page.beginPath();
    page.moveTo(ax + aw / 2, ay + 8);
    page.lineTo(ax + aw - 6, ay + 88);
    page.lineTo(ax + aw - 42, ay + 88);
    page.lineTo(ax + aw - 42, ay + ah - 8);
    page.lineTo(ax + 42, ay + ah - 8);
    page.lineTo(ax + 42, ay + 88);
    page.lineTo(ax + 6, ay + 88);
    page.fill();
    // A small metal plate with printed lines, too small to read.
    const [px, py, pw, ph] = AREAS.plate;
    page.fillStyle = '#c9ccd0';
    page.fillRect(px + 4, py + 4, pw - 8, ph - 8);
    page.fillStyle = '#20242b';
    for (let i = 0; i < 6; i++) page.fillRect(px + 20, py + 20 + i * 16, 90 + ((i * 53) % 110), 7);
    page.fillStyle = color;
    page.fillRect(px + pw - 48, py + 16, 30, 30);
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.minFilter = LinearMipmapLinearFilter;
  picture.anisotropy = 8;
  return { picture, nameShape };
}

/** The agency's badge: a planet's edge, an orbit around it, and the rocket on its way. */
function badge(
  page: CanvasRenderingContext2D,
  [x, y, w]: Area,
  color: string,
  ink: string,
  night: boolean,
): void {
  const r = w / 2 - 6;
  const [cx, cy] = [x + w / 2, y + w / 2];
  const disc = (radius: number, fill: string) => {
    page.fillStyle = fill;
    page.beginPath();
    page.arc(cx, cy, radius, 0, Math.PI * 2);
    page.fill();
  };
  disc(r, night ? '#f4f7fb' : ink);
  disc(r * 0.93, color);
  disc(r * 0.86, night ? '#0f1c30' : '#16294a');
  page.save();
  page.beginPath();
  page.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
  page.clip();
  page.fillStyle = '#5cc0ff';
  page.beginPath();
  page.arc(cx - r * 0.1, cy + r * 1.2, r * 0.98, 0, Math.PI * 2);
  page.fill();
  page.fillStyle = '#f4f7fb';
  for (const [sx, sy, size] of [
    [-0.45, -0.35, 0.03],
    [-0.2, -0.6, 0.022],
    [0.5, -0.05, 0.022],
    [-0.62, 0.02, 0.02],
    [0.12, -0.2, 0.018],
  ] as const) {
    page.beginPath();
    page.arc(cx + sx * r, cy + sy * r, size * r, 0, Math.PI * 2);
    page.fill();
  }
  // The path climbs from the planet and gets wider like a trail of light.
  page.strokeStyle = color;
  page.lineCap = 'round';
  for (let i = 0; i < 40; i++) {
    const t = (s: number) => [
      cx + r * (-0.62 + 1.12 * s),
      cy + r * (0.42 - 0.16 * s - 0.8 * s * s),
    ];
    const [a, b] = [t(i / 40), t((i + 1) / 40)];
    page.lineWidth = r * (0.09 - 0.055 * (i / 40));
    page.beginPath();
    page.moveTo(a[0] ?? 0, a[1] ?? 0);
    page.lineTo(b[0] ?? 0, b[1] ?? 0);
    page.stroke();
  }
  page.translate(cx + r * 0.53, cy - r * 0.58);
  page.rotate(0.5);
  page.fillStyle = '#f4f7fb';
  page.beginPath();
  page.moveTo(0, -r * 0.2);
  page.quadraticCurveTo(r * 0.09, -r * 0.04, r * 0.07, r * 0.12);
  page.lineTo(-r * 0.07, r * 0.12);
  page.quadraticCurveTo(-r * 0.09, -r * 0.04, 0, -r * 0.2);
  page.fill();
  page.restore();
}

/** Collects the decals of one part of the rocket. */
export class DecalShape {
  readonly #place: number[] = [];
  readonly #normal: number[] = [];
  readonly #sheet: number[] = [];
  readonly #index: number[] = [];

  /** Height of the part that is being made, over the foot of its piece. */
  lift = 0;

  get empty(): boolean {
    return this.#index.length === 0;
  }

  /**
   * Lays a piece of the picture around a wall. `radius` says how far the wall is from the axis at a
   * height. `up` turns it so that its left end is at the bottom.
   */
  wrap(
    key: DecalKey,
    radius: (y: number) => number,
    angle: number,
    y: number,
    width: number,
    height: number,
    { up = false, part = 1 }: { up?: boolean; part?: number } = {},
  ): void {
    const [ax, ay, aw, ah] = AREAS[key];
    const across = Math.max(2, Math.ceil(width / (radius(y) * 0.09)));
    const rows = 6;
    const first = this.#place.length / 3;
    for (let j = 0; j <= rows; j++) {
      const v = j / rows;
      const h = y + (v - 0.5) * height;
      const r = radius(h) + 0.0025;
      const slope = (radius(h + 0.01) - radius(h - 0.01)) / 0.02;
      for (let i = 0; i <= across; i++) {
        const u = i / across;
        const turn = angle + ((u - 0.5) * width) / r;
        const [s, k] = [Math.sin(turn), Math.cos(turn)];
        const long = Math.hypot(1, slope);
        this.#place.push(s * r, h + this.lift, k * r);
        this.#normal.push(s / long, -slope / long, k / long);
        const [pu, pv] = up ? [v, u] : [u, 1 - v];
        this.#sheet.push((ax + pu * aw * part) / SIZE, 1 - (ay + pv * ah) / SIZE);
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < across; i++) {
        const a = first + j * (across + 1) + i;
        const c = a + across + 1;
        this.#index.push(a, a + 1, c + 1, a, c + 1, c);
      }
  }

  finish(): BufferGeometry {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(Float32Array.from(this.#place), 3));
    geometry.setAttribute('normal', new BufferAttribute(Float32Array.from(this.#normal), 3));
    geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(this.#sheet), 2));
    geometry.setIndex(this.#index);
    return geometry;
  }
}
