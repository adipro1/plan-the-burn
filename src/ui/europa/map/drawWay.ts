import {
  earthOn,
  JUPITER_AWAY,
  jupiterOn,
  MARS_AWAY,
  marsOn,
  type Point,
  shipOn,
  WAY,
} from '../../../sim/europa/way.ts';

/** Draws the long way: the table of the planets, and the ship on the line that it really flies. */

/** How far the table leans back, and the farthest that has to be seen, in distances Earth to Sun. */
const LEAN = 0.5;
const REACH = JUPITER_AWAY * 1.06;
const TAU = Math.PI * 2;
const NIGHT = '#070d1b';
const ICE = '#d9eefb';
const FOIL = '#ffb71b';

export interface Table {
  readonly x: number;
  readonly y: number;
  readonly unit: number;
  readonly wide: number;
  readonly high: number;
}
/** The two rounds near home: how far they reach, and how far their middle lies beside the Sun. */
const INNER = { reach: 2.05, beside: 0.8 } as const;
/** `near` goes from 0, the whole table, to 1, only the planets inside. */
export function tableIn(
  wide: number,
  high: number,
  top: number,
  bottom: number,
  near: number,
): Table {
  const room = high - top - bottom;
  const fit = (reach: number) =>
    Math.max(40, Math.min(wide / 2 / (reach + 0.25), room / 2 / (reach * LEAN + 0.2)));
  // Steps of the same factor, so that it looks even from begin to end.
  const unit = fit(REACH) * (fit(INNER.reach) / fit(REACH)) ** near;
  return { x: wide / 2 + INNER.beside * unit * near, y: top + room / 2, unit, wide, high };
}
const putX = (table: Table, at: Point) => table.x + at[0] * table.unit;
const putY = (table: Table, at: Point) => table.y - at[1] * table.unit * LEAN;

/** The whole way, worked out once: a place for every few days. */
const STEP = 5;
const LINE: readonly Point[] = Array.from(
  { length: Math.floor((WAY.jupiter - WAY.leaves) / STEP) + 1 },
  (_, i) => shipOn(WAY.leaves + i * STEP),
);

const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** What never moves: the dark, the stars, the light of the Sun and the rings of the planets. */
export function drawTable(ctx: CanvasRenderingContext2D, table: Table): void {
  const { x, y, unit, wide, high } = table;
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, wide, high);
  // A pale band of stars across the corner, as on a clear night.
  ctx.save();
  ctx.translate(wide * 0.5, high * 0.45);
  ctx.rotate(-0.42);
  for (let i = 0; i < 26; i++) {
    const at = (seeded(i + 11) - 0.5) * wide * 1.3;
    const r = high * (0.12 + seeded(i + 31) * 0.16);
    const cloud = ctx.createRadialGradient(at, 0, 0, at, 0, r);
    cloud.addColorStop(0, 'rgba(86, 122, 178, 0.07)');
    cloud.addColorStop(1, 'rgba(86, 122, 178, 0)');
    ctx.fillStyle = cloud;
    ctx.fillRect(at - r, -r, r * 2, r * 2);
  }
  ctx.restore();
  for (let i = 0; i < 620; i++) {
    const bright = seeded(i + 40) ** 3;
    const size = 0.5 + bright * 1.3;
    ctx.fillStyle = `rgba(${seeded(i + 77) > 0.7 ? '255, 226, 196' : '205, 226, 255'}, ${(0.14 + bright * 0.75).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(seeded(i) * wide, seeded(i + 700) * high, size, 0, TAU);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, LEAN);
  const light = ctx.createRadialGradient(0, 0, unit * 0.05, 0, 0, unit * 4);
  light.addColorStop(0, 'rgba(255, 208, 130, 0.42)');
  light.addColorStop(0.12, 'rgba(246, 168, 92, 0.17)');
  light.addColorStop(0.45, 'rgba(112, 120, 170, 0.07)');
  light.addColorStop(1, 'rgba(60, 90, 150, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(-unit * 4, -unit * 4, unit * 8, unit * 8);
  for (const [r, colour, width] of [
    [1, 'rgba(92, 192, 255, 0.42)', 1.4],
    [MARS_AWAY, 'rgba(232, 128, 84, 0.42)', 1.4],
    [JUPITER_AWAY, 'rgba(226, 178, 128, 0.34)', 1.6],
  ] as const) {
    ctx.beginPath();
    ctx.arc(0, 0, r * unit, 0, TAU);
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
  const r = Math.max(11, unit * 0.11);
  const shine = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 4.6);
  shine.addColorStop(0, 'rgba(255, 222, 150, 0.75)');
  shine.addColorStop(0.3, 'rgba(255, 176, 90, 0.2)');
  shine.addColorStop(1, 'rgba(255, 150, 70, 0)');
  ctx.fillStyle = shine;
  ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = '#fff3cf';
  ctx.fill();
}

export interface WayPicture {
  /** The day on the calendar of the way, with a fraction. */
  readonly day: number;
  readonly left: boolean;
  /** It waits for an answer. */
  readonly calls: boolean;
  /** Where the next thing happens, and its words. */
  readonly stop: { readonly day: number; readonly words: string } | null;
  readonly names: readonly [earth: string, mars: string, jupiter: string];
  /** The name of the ship. */
  readonly name: string;
  /** Goes round from 0 to 1, for whatever blinks. */
  readonly beat: number;
  /** A panel lies there, and no name can be read under it. */
  readonly covered: Box | null;
  /** A radio call is on its way home. */
  readonly radio: boolean;
}

/** Everything that moves. */
export function drawWay(ctx: CanvasRenderingContext2D, table: Table, see: WayPicture): void {
  const { day, left, stop } = see;
  const big = Math.min(1.5, Math.max(0.8, table.unit / 120));
  const [earth, mars, jupiter] = [earthOn(day), marsOn(day), jupiterOn(day)];
  const ship = shipOn(day);
  const labels: Label[] = [];
  trail(ctx, table, earthOn, day, 60, '#5cc0ff');
  trail(ctx, table, marsOn, day, 110, '#e88054');
  trail(ctx, table, jupiterOn, day, 700, '#e2b280');
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // What lies ahead is dotted, and what has been flown is drawn through.
  const flown = left ? Math.max(0, Math.min(LINE.length - 1, (day - WAY.leaves) / STEP)) : 0;
  ctx.strokeStyle = left ? 'rgba(217, 238, 251, 0.5)' : 'rgba(255, 213, 122, 0.62)';
  ctx.lineWidth = 2;
  ctx.setLineDash([1, 7]);
  ctx.beginPath();
  if (left) ctx.moveTo(putX(table, ship), putY(table, ship));
  for (let i = Math.ceil(flown); i < LINE.length; i++) {
    const at = LINE[i];
    if (at) ctx.lineTo(putX(table, at), putY(table, at));
  }
  ctx.stroke();
  ctx.setLineDash([]);
  if (left && flown > 0) {
    for (const [width, colour] of [
      [9, 'rgba(150, 214, 255, 0.13)'],
      [3, ICE],
    ] as const) {
      ctx.beginPath();
      for (let i = 0; i <= flown; i++) {
        const at = LINE[i];
        if (at) ctx.lineTo(putX(table, at), putY(table, at));
      }
      ctx.lineTo(putX(table, ship), putY(table, ship));
      ctx.lineWidth = width;
      ctx.strokeStyle = colour;
      ctx.stroke();
    }
    for (const met of [WAY.mars, WAY.earth])
      if (day > met + 12) ring(ctx, table, shipOn(met), 4 * big, ICE, 2);
  }

  if (stop) {
    const at = shipOn(stop.day);
    const r = (stop.day >= WAY.jupiter - 10 ? 25 : 13) * big;
    ctx.globalAlpha = 0.5 + 0.5 * Math.cos(see.beat * TAU);
    ring(ctx, table, at, r + 4 * big, FOIL, 2);
    ctx.globalAlpha = 1;
    ring(ctx, table, at, r, FOIL, 2);
    labels.push({
      words: stop.words,
      at: [putX(table, at), putY(table, at)],
      r: r + 5 * big,
      colour: '#ffd57a',
      size: 14 * big,
    });
  }

  ball(ctx, table, earth, 10 * big, 'earth');
  ball(ctx, table, mars, 7.5 * big, 'mars');
  if (!isOut(table, jupiter)) ball(ctx, table, jupiter, 21 * big, 'jupiter');
  if (see.radio && left) {
    const [x, y] = [putX(table, ship), putY(table, ship)];
    const [ex, ey] = [putX(table, earth), putY(table, earth)];
    const far = Math.hypot(ex - x, ey - y);
    if (far > 40 * big) {
      ctx.strokeStyle = 'rgba(217, 238, 251, 0.13)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + (ex - x) * see.beat, y + (ey - y) * see.beat, 2.2 * big, 0, TAU);
      ctx.fillStyle = `rgba(217, 238, 251, ${(0.9 * Math.sin(see.beat * Math.PI)).toFixed(2)})`;
      ctx.fill();
    }
  }
  const dock = !left || day < WAY.leaves + 1;
  const [x, y] = [
    putX(table, ship) + (dock ? 17 * big : 0),
    putY(table, ship) - (dock ? 15 * big : 0),
  ];
  const to = shipOn(day + 4);
  const turn = dock
    ? -0.3
    : Math.atan2(putY(table, to) - putY(table, ship), putX(table, to) - putX(table, ship));
  if (see.calls) {
    ctx.beginPath();
    ctx.arc(x, y, (12 + see.beat * 20) * big, 0, TAU);
    ctx.strokeStyle = `rgba(255, 183, 27, ${(1 - see.beat).toFixed(2)})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  craft(ctx, x, y, turn, 1.15 * big, see.calls ? FOIL : '#ffffff');
  const [a, b, c] = see.names;
  const on = (at: Point): readonly [number, number] => [putX(table, at), putY(table, at)];
  const sun = Math.max(11, table.unit * 0.11);
  const taken: Box[] = [
    ...(see.covered ? [see.covered] : []),
    [table.x - sun, table.y - sun, table.x + sun, table.y + sun],
    [x - 14 * big, y - 14 * big, x + 14 * big, y + 14 * big],
  ];
  // The ship comes first, then what happens next, and the planets take what is left.
  place(
    ctx,
    [
      {
        words: see.name,
        at: [x, y],
        r: 16 * big,
        colour: see.calls ? '#ffd57a' : '#ffffff',
        size: 15 * big,
        above: true,
      },
      ...labels,
      { words: a, at: on(earth), r: 12 * big, colour: '#bfe4ff', size: 13 * big },
      { words: b, at: on(mars), r: 10 * big, colour: '#ffc4a3', size: 13 * big },
      { words: c, at: on(jupiter), r: 24 * big, colour: '#f3d3ac', size: 13 * big },
    ],
    taken,
  );
  if (isOut(table, jupiter)) farAway(ctx, table, on(jupiter), c, big, taken);
}

interface Label {
  readonly words: string;
  readonly at: readonly [x: number, y: number];
  /** Of whatever it belongs to. */
  readonly r: number;
  readonly colour: string;
  readonly size: number;
  /** It stands above it if it can. */
  readonly above?: boolean;
}
export type Box = readonly [left: number, top: number, right: number, bottom: number];

/** Every name beside its own thing, where nothing else is. A name without a place stays away. */
function place(ctx: CanvasRenderingContext2D, labels: readonly Label[], taken: Box[]): void {
  for (const { words, at, r, colour, size, above } of labels) {
    ctx.font = fontOf(size);
    const wide = ctx.measureText(words).width;
    const [x, y] = at;
    const under: Box = [x - wide / 2, y + r + 2, x + wide / 2, y + r + 2 + size];
    const over: Box = [x - wide / 2, y - r - 2 - size, x + wide / 2, y - r - 2];
    const beside = (left: number): Box => [left, y - size / 2, left + wide, y + size / 2];
    // Far enough for a ship that flies past it.
    const aside = r + size * 0.7;
    const sides = [beside(x + aside), beside(x - aside - wide)];
    const box = (above ? [over, under, ...sides] : [under, over, ...sides]).find((one) =>
      taken.every(
        (other) =>
          one[0] > other[2] + 3 ||
          one[2] < other[0] - 3 ||
          one[1] > other[3] + 1 ||
          one[3] < other[1] - 1,
      ),
    );
    if (!box) continue;
    taken.push(box);
    word(ctx, words, box[0], box[3] - size * 0.15, colour, size, 'left');
  }
}

/** It would be cut off at the edge, or lie behind the bar on top. */
const isOut = (table: Table, at: Point): boolean => {
  const [x, y] = [putX(table, at), putY(table, at)];
  return x < -30 || x > table.wide + 30 || y < 60 || y > table.high;
};
/** As long as Jupiter lies outside of the picture, a small arrow says where it is. */
function farAway(
  ctx: CanvasRenderingContext2D,
  table: Table,
  [x, y]: readonly [number, number],
  words: string,
  big: number,
  taken: Box[],
): void {
  const [cx, cy] = [table.x - INNER.beside * table.unit, table.y];
  const [dx, dy] = [(x - cx) / table.unit, (y - cy) / table.unit / LEAN];
  const far = Math.hypot(dx, dy);
  const shows = Math.max(0, Math.min(1, (table.unit / 120 - 0.9) * 2));
  const [px, py] = [
    cx + (dx / far) * INNER.reach * 1.1 * table.unit,
    cy + (dy / far) * INNER.reach * 1.1 * table.unit * LEAN,
  ];
  ctx.globalAlpha = shows;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(y - py, x - px));
  ctx.beginPath();
  ctx.moveTo(8 * big, 0);
  ctx.lineTo(-4 * big, 6 * big);
  ctx.lineTo(-4 * big, -6 * big);
  ctx.fillStyle = '#f3d3ac';
  ctx.fill();
  ctx.restore();
  place(ctx, [{ words, at: [px, py], r: 11 * big, colour: '#f3d3ac', size: 13 * big }], taken);
  ctx.globalAlpha = 1;
}

/** The way behind a planet, brightest where it is now. */
function trail(
  ctx: CanvasRenderingContext2D,
  table: Table,
  at: (day: number) => Point,
  day: number,
  days: number,
  colour: string,
): void {
  const steps = 24;
  ctx.strokeStyle = colour;
  ctx.lineCap = 'butt';
  let from = at(day - days);
  for (let i = 1; i <= steps; i++) {
    const to = at(day - days * (1 - i / steps));
    ctx.globalAlpha = (i / steps) ** 1.7;
    ctx.lineWidth = 1.3 + (i / steps) * 2.2;
    ctx.beginPath();
    ctx.moveTo(putX(table, from), putY(table, from));
    ctx.lineTo(putX(table, to), putY(table, to));
    ctx.stroke();
    from = to;
  }
  ctx.globalAlpha = 1;
}

function ring(
  ctx: CanvasRenderingContext2D,
  table: Table,
  at: Point,
  r: number,
  colour: string,
  width: number,
): void {
  ctx.beginPath();
  ctx.arc(putX(table, at), putY(table, at), r, 0, TAU);
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.stroke();
}

/** Seen from above: two long wings and a body, so that it is a ship also at twenty pixels. */
function craft(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  turn: number,
  size: number,
  colour: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.scale(size, size);
  ctx.fillStyle = NIGHT;
  ctx.fillRect(-7.5, -14.5, 15, 29);
  ctx.fillStyle = '#7fb4ff';
  ctx.fillRect(-2.4, -13, 4.8, 9);
  ctx.fillRect(-2.4, 4, 4.8, 9);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(6.5, 0);
  ctx.lineTo(2, 3.4);
  ctx.lineTo(-5, 3.4);
  ctx.lineTo(-5, -3.4);
  ctx.lineTo(2, -3.4);
  ctx.fill();
  ctx.restore();
}

const LOOKS = {
  earth: ['#2f86c9', '#5fb87a'],
  mars: ['#c8623a', '#8f3c24'],
  jupiter: ['#e5bd8c', '#b1704a'],
} as const;
function ball(
  ctx: CanvasRenderingContext2D,
  table: Table,
  at: Point,
  r: number,
  kind: keyof typeof LOOKS,
): void {
  const [x, y] = [putX(table, at), putY(table, at)];
  const [base, spots] = LOOKS[kind];
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r + 2, 0, TAU);
  ctx.fillStyle = NIGHT;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = spots;
  if (kind === 'jupiter') {
    for (const [from, high] of [
      [-0.62, 0.16],
      [-0.28, 0.24],
      [0.2, 0.26],
      [0.62, 0.14],
    ] as const)
      ctx.fillRect(x - r, y + from * r, r * 2, high * r);
    ctx.fillStyle = '#c94f35';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.35, y + r * 0.45, r * 0.22, r * 0.12, 0, 0, TAU);
    ctx.fill();
  } else {
    for (const [a, b, wide, high] of [
      [-0.45, -0.2, 0.5, 0.32],
      [0.35, 0.1, 0.42, 0.42],
      [-0.15, 0.65, 0.55, 0.22],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(x + a * r, y + b * r, wide * r, high * r, 0.4, 0, TAU);
      ctx.fill();
    }
  }
  // Day on the side of the Sun, night on the other.
  const away = Math.hypot(table.x - x, table.y - y) || 1;
  const [dx, dy] = [(table.x - x) / away, (table.y - y) / away];
  const night = ctx.createLinearGradient(x + dx * r, y + dy * r, x - dx * r, y - dy * r);
  night.addColorStop(0, 'rgba(255, 240, 210, 0.3)');
  night.addColorStop(0.45, 'rgba(4, 8, 20, 0.04)');
  night.addColorStop(0.75, 'rgba(4, 8, 20, 0.72)');
  night.addColorStop(1, 'rgba(4, 8, 20, 0.86)');
  ctx.fillStyle = night;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

const fontOf = (size: number) => `680 ${size.toFixed(1)}px Archivo, system-ui, sans-serif`;
function word(
  ctx: CanvasRenderingContext2D,
  words: string,
  x: number,
  y: number,
  colour: string,
  size: number,
  align: CanvasTextAlign = 'center',
): void {
  ctx.font = fontOf(size);
  ctx.textAlign = align;
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(7, 13, 27, 0.85)';
  ctx.strokeText(words, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(words, x, y);
}
