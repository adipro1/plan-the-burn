import type { PlaceKind, Trouble } from '../../../game/company/europa/tour.ts';

/** The small picture of the radar, drawn column by column while the ship flies. No numbers in it. */
const [WIDE, HIGH] = [320, 112];
/** Where the ice begins in the picture. */
const TOP = 15;

const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const noise = (x: number): number => {
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  return hash(i) * (1 - s) + hash(i + 1) * s;
};

/** How strongly the ice at a depth (dots) answers, under a place of the way (columns). */
function echo(kind: PlaceKind, x: number, y: number, top: number): number {
  const deep = y - top;
  if (deep < 0) return 0;
  const surface = Math.exp(-((deep / 1.5) ** 2));
  const fades = Math.exp(-deep / (kind === 'plain' ? 46 : kind === 'crack' ? 30 : 25));
  let inside = 0;
  if (kind === 'plain') {
    // Smooth layers, one below the other, and the radar sees all of them.
    for (let i = 0; i < 6; i++) {
      const at = 9 + i * 13 + 5 * noise(x / 60 + i * 7) + 2 * noise(x / 17 + i * 3);
      inside += 0.75 * Math.exp(-(((deep - at) / 1.3) ** 2)) * (0.5 + 0.5 * noise(x / 23 + i * 11));
    }
  } else {
    // A crack throws the signal back from far to both sides: the bows that every radar sees.
    const step = kind === 'crack' ? 44 : 27;
    for (let k = -1; k <= 1; k++) {
      const cell = Math.floor(x / step) + k;
      const middle = (cell + 0.25 + 0.5 * hash(cell * 3.1)) * step;
      const from = 5 + 34 * hash(cell * 5.7);
      const bow = Math.sqrt(from * from + (x - middle) ** 2 * (kind === 'crack' ? 2.4 : 1.1));
      const wide = kind === 'crack' ? 1.3 : 2;
      inside +=
        0.95 * Math.exp(-(((deep - bow) / wide) ** 2)) * Math.exp(-Math.abs(x - middle) / 22);
    }
    if (kind === 'broken') inside += 0.35 * noise(x / 4 + deep * 1.7) * noise(x / 9 - deep / 5);
  }
  return Math.min(1, surface + (inside + 0.1 * hash(x * 7.3 + y * 31.7)) * fades * 1.25);
}

export class RadarStrip {
  readonly #canvas: HTMLCanvasElement;
  readonly #page: CanvasRenderingContext2D | null;
  readonly #sheet = document.createElement('canvas');
  readonly #ink: CanvasRenderingContext2D | null;
  readonly #column: ImageData | null;
  readonly #kind: PlaceKind;
  /** Columns that are drawn. */
  #at = 0;

  constructor(canvas: HTMLCanvasElement, kind: PlaceKind) {
    this.#kind = kind;
    this.#canvas = canvas;
    canvas.width = this.#sheet.width = WIDE;
    canvas.height = this.#sheet.height = HIGH;
    this.#page = canvas.getContext('2d');
    this.#ink = this.#sheet.getContext('2d');
    this.#column = this.#ink?.createImageData(1, HIGH) ?? null;
    if (this.#ink) {
      this.#ink.fillStyle = '#07101d';
      this.#ink.fillRect(0, 0, WIDE, HIGH);
    }
  }

  #draw(quality: number, specks: number): void {
    const [ink, column] = [this.#ink, this.#column];
    if (!ink || !column) return;
    const x = this.#at++;
    const rough = this.#kind === 'plain' ? 2 : this.#kind === 'crack' ? 5 : 4;
    const step = this.#kind === 'broken' && hash(Math.floor(x / 19) * 1.7) > 0.45 ? 5 : 0;
    const top = TOP + rough * (noise(x / 7) - 0.5) + 2 * noise(x / 31) - step;
    for (let y = 0; y < HIGH; y++) {
      const grain = hash(x * 13.7 + y * 3.1);
      let light =
        echo(this.#kind, x, y, top) * (0.3 + 0.7 * quality) + grain * (0.05 + 0.3 * (1 - quality));
      if (hash(x * 3.3 + y * 17.9) < specks) light = 1;
      const i = y * 4;
      column.data[i] = 8 + 226 * light ** 1.35;
      column.data[i + 1] = 17 + 228 * light ** 1.05;
      column.data[i + 2] = 32 + 223 * light ** 0.72;
      column.data[i + 3] = 255;
    }
    ink.putImageData(column, x % WIDE, 0);
  }

  /** One picture, drawn up to this column. Quality 0 to 1, `specks` is the share of white dots. */
  run(until: number, quality: number, specks: number): void {
    const page = this.#page;
    if (!page) return;
    while (this.#at < until) this.#draw(quality, specks);
    page.fillStyle = '#07101d';
    page.fillRect(0, 0, WIDE, HIGH);
    // The newest column is always on the right, where the ship is.
    const from = this.#at % WIDE;
    if (this.#at < WIDE) page.drawImage(this.#sheet, 0, 0, from, HIGH, WIDE - from, 0, from, HIGH);
    else {
      page.drawImage(this.#sheet, from, 0, WIDE - from, HIGH, 0, 0, WIDE - from, HIGH);
      if (from > 0) page.drawImage(this.#sheet, 0, 0, from, HIGH, WIDE - from, 0, from, HIGH);
    }
    page.fillStyle = 'rgb(92 192 255 / 0.85)';
    page.fillRect(WIDE - 2, 0, 2, HIGH);
  }

  /** What can be seen of a trouble, over the picture. `waits` in s, `bad` as the sign says. */
  sign(trouble: Trouble, bad: boolean, waits: number): void {
    const page = this.#page;
    if (!page) return;
    const grows = bad ? 1 - Math.exp(-waits / 5) : Math.exp(-waits / 3.5);
    page.save();
    if (trouble === 'blind') {
      const count = Math.round(bad ? 50 + 420 * grows : 30 + 300 * grows);
      const now = Math.floor(waits * 9);
      page.fillStyle = '#fff';
      for (let i = 0; i < count; i++) {
        const size = hash(i * 1.9 + now) > 0.86 ? 3 : 1.6;
        page.fillRect(hash(i + now * 7.7) * WIDE, hash(i * 2.3 + now * 3.1) * HIGH, size, size);
      }
    } else if (trouble === 'off') {
      // Our line, and the ship beside it: the gap grows, or it stays.
      page.fillStyle = 'rgb(7 16 29 / 0.93)';
      page.fillRect(0, 0, WIDE, HIGH);
      const reach = Math.min(1, 0.35 + waits / 7) * (WIDE - 40);
      const gap = (s: number) => (bad ? 12 + 56 * s ** 1.8 : 12 + 9 * Math.min(1, s * 4));
      page.lineWidth = 2.5;
      page.strokeStyle = 'rgb(163 181 204 / 0.75)';
      page.setLineDash([7, 6]);
      page.beginPath();
      page.moveTo(14, 26);
      page.lineTo(WIDE - 14, 26);
      page.stroke();
      page.setLineDash([]);
      page.lineWidth = 3.5;
      page.strokeStyle = bad ? '#ff6251' : '#5cc0ff';
      page.beginPath();
      for (let x = 0; x <= reach; x += 4) page.lineTo(14 + x, 26 + gap(x / (WIDE - 40)));
      page.stroke();
      page.fillStyle = '#f4f7fb';
      page.beginPath();
      page.arc(14 + reach, 26 + gap(reach / (WIDE - 40)), 5.5, 0, 7);
      page.fill();
    } else if (trouble === 'hot') {
      page.fillStyle = 'rgb(7 16 29 / 0.93)';
      page.fillRect(0, 0, WIDE, HIGH);
      // The memory as sixteen cells. They glow one after the other, or they calm down.
      const warm = bad ? 0.35 + 0.65 * grows : 0.3 + 0.4 * grows;
      for (let i = 0; i < 16; i++) {
        const heat = Math.max(
          0,
          Math.min(1, warm * 2.2 - (i % 8) * 0.16 - Math.floor(i / 8) * 0.2),
        );
        const flicker = 0.92 + 0.08 * Math.sin(waits * 9 + i * 2);
        page.fillStyle = `rgb(${String(Math.round(40 + 215 * heat * flicker))} ${String(Math.round(66 + 32 * heat))} ${String(Math.round(99 - 40 * heat))})`;
        page.beginPath();
        page.roundRect(18 + (i % 8) * 36, 16 + Math.floor(i / 8) * 42, 30, 36, 5);
        page.fill();
      }
    } else {
      page.fillStyle = 'rgb(7 16 29 / 0.97)';
      page.fillRect(0, 0, WIDE, HIGH);
      // It fills its bar. If it stumbles, the bar falls back and begins again.
      const round = bad ? (waits % 2.6) / 2.6 : Math.min(1, waits / 9);
      const full = bad ? Math.min(0.55, round * 0.8) : round;
      page.fillStyle = '#294263';
      page.beginPath();
      page.roundRect(40, 62, WIDE - 80, 12, 6);
      page.fill();
      page.fillStyle = bad ? '#ff6251' : '#5cc0ff';
      page.beginPath();
      page.roundRect(40, 62, Math.max(12, (WIDE - 80) * full), 12, 6);
      page.fill();
      page.lineWidth = 4;
      page.strokeStyle = '#f4f7fb';
      const turn = waits * 3.4;
      page.beginPath();
      page.arc(WIDE / 2, 34, 11, turn, turn + 4.4);
      page.stroke();
    }
    page.restore();
    this.#canvas.dataset['bad'] = String(bad);
  }
}
