import type { MapView, MapWords, Place, Way } from './sky.ts';

/** How far the table with the planets leans back. A circle becomes this much lower. */
const LEAN = 0.5;
/** The farthest that has to be seen: the way of Mars, with a little air around it. */
const REACH = 1.9;

export interface Frame {
  readonly wide: number;
  readonly high: number;
  /** Pixels at the top and at the bottom that panels cover. */
  readonly top: number;
  readonly bottom: number;
  /** Pixels at the left that the list of the craft covers. */
  readonly aside: number;
}
interface Table {
  readonly x: number;
  readonly y: number;
  readonly unit: number;
}

function tableIn({ wide, high, top, bottom, aside }: Frame): Table {
  const h = high - top - bottom;
  const unit = Math.max(60, Math.min((wide - aside) / 2 / REACH, h / 2 / (REACH * LEAN)));
  // In the middle, as long as no planet hides behind the list there.
  return { x: Math.max(wide / 2, aside + unit * REACH), y: top + h / 2, unit };
}
const onto =
  ({ x, y, unit }: Table) =>
  ([a, b]: Place): Place => [x + a * unit, y - b * unit * LEAN];

/** Pixels for one distance from the Earth to the Sun, beside the Earth. On the table it is about 270. */
const LOOP_SCALE = 4200;

const NIGHT = '#120b0b';
const RUST = '#e0713f';
const SKY = '#5cc0ff';
const FOIL = '#ffb71b';
const TAU = Math.PI * 2;

const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** What never moves: the dark, the stars, the light of the Sun, and the rings of the two ways. */
export function drawTable(ctx: CanvasRenderingContext2D, frame: Frame, view: MapView): void {
  const { wide, high } = frame;
  const table = tableIn(frame);
  const { x, y, unit } = table;
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, wide, high);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(255, 226, 200, ${(0.08 + seeded(i + 40) * 0.42).toFixed(2)})`;
    const size = seeded(i + 900) > 0.93 ? 2 : 1;
    ctx.fillRect(seeded(i) * wide, seeded(i + 300) * high, size, size);
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, LEAN);
  // The Sun lights the table, less and less towards its edge.
  const light = ctx.createRadialGradient(0, 0, unit * 0.06, 0, 0, unit * 2.3);
  light.addColorStop(0, 'rgba(255, 190, 96, 0.5)');
  light.addColorStop(0.14, 'rgba(232, 126, 58, 0.24)');
  light.addColorStop(0.5, 'rgba(150, 66, 38, 0.13)');
  light.addColorStop(1, 'rgba(60, 22, 16, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(-unit * 2.4, -unit * 2.4, unit * 4.8, unit * 4.8);
  // A ring with a mark for every ten degrees, as on an old instrument.
  ctx.strokeStyle = 'rgba(240, 190, 150, 0.32)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    const angle = (i / 72) * TAU;
    const far = unit * (i % 6 === 0 ? 1.86 : i % 2 === 0 ? 1.825 : 1.81);
    ctx.moveTo(Math.cos(angle) * unit * 1.79, Math.sin(angle) * unit * 1.79);
    ctx.lineTo(Math.cos(angle) * far, Math.sin(angle) * far);
  }
  ctx.stroke();
  ctx.restore();
  const ring = (at: (day: number) => Place, days: number, colour: string, width: number) => {
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) ctx.lineTo(...onto(table)(at((i / 180) * days)));
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  ring(view.sky.earth, 365.26, 'rgba(92, 192, 255, 0.5)', 1.8);
  ring(view.sky.mars, 687, 'rgba(224, 113, 63, 0.55)', 2);
  drawSun(ctx, table);
}

function drawSun(ctx: CanvasRenderingContext2D, { x, y, unit }: Table): void {
  const r = Math.max(13, unit * 0.075);
  const shine = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 4.2);
  shine.addColorStop(0, 'rgba(255, 214, 130, 0.7)');
  shine.addColorStop(0.35, 'rgba(255, 160, 70, 0.2)');
  shine.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = shine;
  ctx.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  const ball = ctx.createRadialGradient(x, y, 0, x, y, r);
  ball.addColorStop(0, '#fffbe9');
  ball.addColorStop(0.7, '#ffe08a');
  ball.addColorStop(1, '#ffb545');
  ctx.fillStyle = ball;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

/** Everything that moves. `day` has a fraction, so that nothing jumps from day to day. */
export function drawSky(
  ctx: CanvasRenderingContext2D,
  frame: Frame,
  view: MapView,
  day: number,
  words: MapWords,
  blink: number,
): void {
  const table = tableIn(frame);
  const put = onto(table);
  const big = Math.min(1.4, Math.max(0.78, table.unit / 270));
  const { sky, craft, best, atMars } = view;
  const [earth, mars] = [put(sky.earth(day)), put(sky.mars(day))];
  const sun: Place = [table.x, table.y];
  trail(ctx, (at) => put(sky.earth(at)), day, 62, SKY);
  trail(ctx, (at) => put(sky.mars(at)), day, 118, RUST);
  ctx.textAlign = 'center';
  ctx.lineCap = 'round';
  const taken: Place[] = [];
  const dots: Place[] = [];
  if (best)
    drawBest(
      ctx,
      best,
      put,
      day,
      words,
      big,
      sun,
      (at) => [earth, mars].some(([x, y]) => Math.hypot(x - at[0], y - at[1]) < 48 * big),
      [frame.aside + 8, frame.wide - 8],
    );
  for (const one of craft) drawWay(ctx, one.way, put, day, one.calls);
  // Whatever is farther back is drawn first.
  const balls: (readonly [Place, () => void])[] = [
    [earth, () => planet(ctx, earth, 13 * big, sun, '#2f86c9', '#5fb87a')],
    [
      mars,
      () => {
        planet(ctx, mars, 10.5 * big, sun, '#c8623a', '#8f3c24');
        if (atMars.orbiter) circling(ctx, mars, 18 * big, day * 0.9, '#f4f7fb');
        if (atMars.ground) dot(ctx, [mars[0] - 3 * big, mars[1] - 3 * big], 2 * big, '#fff');
      },
    ],
  ];
  for (const [, draw] of balls.toSorted((a, b) => a[0][1] - b[0][1])) draw();
  name(ctx, words.earth, [earth[0], earth[1] + 31 * big], '#bfe4ff', 13.5 * big, 650);
  name(ctx, words.mars, [mars[0], mars[1] + 28 * big], '#ffc4a3', 13.5 * big, 650);
  taken.push(earth, mars, [earth[0], earth[1] + 27 * big], [mars[0], mars[1] + 25 * big]);
  for (const one of craft) {
    // The wide loop would hide behind the ball of the Earth, so it is drawn so much larger.
    const wider = (when: number): Place => {
      const [a, c] = [sky.earth(when), one.way.at(when)];
      const from = put(sky.earth(day));
      return [
        from[0] + (c[0] - a[0]) * LOOP_SCALE * big,
        from[1] - (c[1] - a[1]) * LOOP_SCALE * big * LEAN,
      ];
    };
    if (one.loop) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.4;
      const last = Math.min(day + 60, one.way.from);
      stroke(
        ctx,
        Array.from({ length: 41 }, (_, i) => wider(day + ((last - day) * i) / 40)),
      );
    }
    let here = one.loop ? wider(day) : put(one.way.at(day));
    // Two that fly together are at the same place on this scale, so they are drawn side by side.
    while (dots.some(([a, b]) => Math.hypot(a - here[0], b - here[1]) < 9 * big))
      here = [here[0] + 11 * big, here[1]];
    dots.push(here);
    if (one.goal) rock(ctx, put(one.goal), 6 * big);
    if (one.calls) {
      ctx.beginPath();
      ctx.arc(...here, (9 + blink * 15) * big, 0, TAU);
      ctx.strokeStyle = `rgba(255, 183, 27, ${(1 - blink).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    dot(ctx, here, 4.6 * big, one.calls ? FOIL : '#ffffff');
    // Names keep out of each other's way.
    let label: Place = [here[0], here[1] - 15 * big];
    for (let k = 0; k < 6; k++) {
      const hit = taken.some(
        ([a, b]) => Math.abs(a - label[0]) < 84 * big && Math.abs(b - label[1]) < 17 * big,
      );
      if (!hit) break;
      label = [label[0], label[1] - 18 * big];
    }
    taken.push(label);
    name(ctx, one.name, label, one.calls ? '#ffd57a' : '#ffffff', 14.5 * big, 700);
  }
}

/** The way behind something, brightest where it is now. */
function trail(
  ctx: CanvasRenderingContext2D,
  at: (day: number) => Place,
  day: number,
  days: number,
  colour: string,
): void {
  const steps = 22;
  ctx.strokeStyle = colour;
  ctx.lineCap = 'butt';
  for (let i = 0; i < steps; i++) {
    ctx.globalAlpha = ((i + 1) / steps) ** 1.6;
    ctx.lineWidth = 1.5 + (i / steps) * 2.4;
    ctx.beginPath();
    ctx.moveTo(...at(day - days * (1 - i / steps)));
    ctx.lineTo(...at(day - days * (1 - (i + 1) / steps)));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function points(way: Way, from: number, to: number, put: (at: Place) => Place): Place[] {
  const steps = Math.max(2, Math.ceil((to - from) / 4));
  return Array.from({ length: steps + 1 }, (_, i) => put(way.at(from + ((to - from) * i) / steps)));
}
const stroke = (ctx: CanvasRenderingContext2D, line: readonly Place[]) => {
  ctx.beginPath();
  for (const one of line) ctx.lineTo(...one);
  ctx.stroke();
};

function drawWay(
  ctx: CanvasRenderingContext2D,
  way: Way,
  put: (at: Place) => Place,
  day: number,
  calls: boolean,
): void {
  const now = Math.min(way.to, Math.max(way.from, day));
  ctx.lineWidth = 2;
  ctx.strokeStyle = calls ? 'rgba(255, 183, 27, 0.75)' : 'rgba(255, 255, 255, 0.42)';
  ctx.setLineDash([2, 8]);
  if (now < way.to) stroke(ctx, points(way, now, way.to, put));
  ctx.setLineDash([]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = calls ? FOIL : '#ffffff';
  if (now > way.from) stroke(ctx, points(way, way.from, now, put));
}

/** From where the Earth will be to where Mars will be. The gap closes while the days pass. */
function drawBest(
  ctx: CanvasRenderingContext2D,
  way: Way,
  put: (at: Place) => Place,
  day: number,
  words: MapWords,
  big: number,
  sun: Place,
  /** Whether a planet stands there now, whose name would lie under these words. */
  crowded: (at: Place) => boolean,
  /** Pixels at the left and at the right between which the words have to stay. */
  [left, right]: Place,
): void {
  const line = points(way, way.from, way.to, put);
  const [from, to] = [line[0] ?? sun, line.at(-1) ?? sun];
  ctx.strokeStyle = FOIL;
  ctx.lineWidth = 2.6;
  ctx.setLineDash([1, 9]);
  stroke(ctx, line);
  ctx.setLineDash([]);
  for (const [at, r, text] of [
    [from, 13, words.leaves(Math.max(0, way.from - day))],
    [to, 10.5, words.arrives(way.to - way.from)],
  ] as const) {
    ctx.beginPath();
    ctx.arc(...at, r * big, 0, TAU);
    ctx.fillStyle = 'rgba(255, 183, 27, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = FOIL;
    ctx.stroke();
    if (crowded(at)) continue;
    // Outside of the ring and away from the Sun, where the picture is empty.
    const [dx, dy] = [at[0] - sun[0], (at[1] - sun[1]) / LEAN];
    const far = r * big + 9 * big;
    ctx.font = font(13.5 * big, 650);
    const ends = at[0] + Math.sign(dx) * (far + ctx.measureText(text).width);
    if (Math.abs(dy) > Math.abs(dx) * 1.3 || ends < left || ends > right)
      name(
        ctx,
        text,
        [at[0], at[1] + (dy < 0 ? -far - 2 : far + 13 * big)],
        '#ffd57a',
        13.5 * big,
        650,
      );
    else {
      ctx.textAlign = dx < 0 ? 'right' : 'left';
      name(ctx, text, [at[0] + Math.sign(dx) * far, at[1] + 5], '#ffd57a', 13.5 * big, 650);
    }
    ctx.textAlign = 'center';
  }
}

function planet(
  ctx: CanvasRenderingContext2D,
  [x, y]: Place,
  r: number,
  sun: Place,
  base: string,
  spots: string,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.clip();
  ctx.fillStyle = base;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.fillStyle = spots;
  for (const [a, b, wide, high] of [
    [-0.45, -0.25, 0.5, 0.3],
    [0.35, 0.05, 0.42, 0.42],
    [-0.15, 0.6, 0.55, 0.22],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x + a * r, y + b * r, wide * r, high * r, 0.4, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(x - r, y - r, r * 2, r * 0.26);
  // Day on the side of the Sun, night on the other.
  const away = Math.hypot(sun[0] - x, sun[1] - y) || 1;
  const [dx, dy] = [(sun[0] - x) / away, (sun[1] - y) / away];
  const night = ctx.createLinearGradient(x + dx * r, y + dy * r, x - dx * r, y - dy * r);
  night.addColorStop(0, 'rgba(255, 236, 200, 0.28)');
  night.addColorStop(0.42, 'rgba(10, 5, 8, 0.05)');
  night.addColorStop(0.72, 'rgba(10, 5, 8, 0.74)');
  night.addColorStop(1, 'rgba(10, 5, 8, 0.86)');
  ctx.fillStyle = night;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
}

function rock(ctx: CanvasRenderingContext2D, [x, y]: Place, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const far = r * (0.75 + seeded(i + 60) * 0.5);
    ctx.lineTo(x + Math.cos((i / 8) * TAU) * far, y + Math.sin((i / 8) * TAU) * far);
  }
  ctx.closePath();
  ctx.fillStyle = '#a3978b';
  ctx.fill();
}

function circling(
  ctx: CanvasRenderingContext2D,
  [x, y]: Place,
  r: number,
  angle: number,
  colour: string,
): void {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * LEAN, -0.3, 0, TAU);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  const [a, b] = [Math.cos(angle) * r, Math.sin(angle) * r * LEAN];
  dot(
    ctx,
    [x + a * Math.cos(0.3) + b * Math.sin(0.3), y - a * Math.sin(0.3) + b * Math.cos(0.3)],
    2.6,
    colour,
  );
}

function dot(ctx: CanvasRenderingContext2D, [x, y]: Place, r: number, colour: string): void {
  ctx.beginPath();
  ctx.arc(x, y, r + 2, 0, TAU);
  ctx.fillStyle = NIGHT;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = colour;
  ctx.fill();
}

const font = (size: number, weight: number) =>
  `${String(weight)} ${size.toFixed(1)}px Archivo, system-ui, sans-serif`;

function name(
  ctx: CanvasRenderingContext2D,
  text: string,
  [x, y]: Place,
  colour: string,
  size: number,
  weight: number,
): void {
  ctx.font = font(size, weight);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(18, 11, 11, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}
