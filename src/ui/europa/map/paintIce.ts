/**
 * The whole of Europa as a flat map, for the globe at Jupiter: white ice, stained ground, a few
 * hundred cracks that run all around, and nearly no craters. Lines are circles on the ball, so they
 * bend on the map as they really would. Painted once.
 */

const TAU = Math.PI * 2;
const seeded = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
export const MAP = { wide: 2048, high: 1024 } as const;

/** A line that gets wider and thinner, as one shape. */
function ribbon(
  ctx: CanvasRenderingContext2D,
  run: readonly (readonly [x: number, y: number, full: number])[],
  width: number,
): void {
  if (run.length < 2) return;
  const sides = run.map(([x, y, full], i) => {
    const [a, b] = [run[Math.max(0, i - 1)], run[Math.min(run.length - 1, i + 1)]];
    const [dx, dy] = [(b?.[0] ?? x) - (a?.[0] ?? x), (b?.[1] ?? y) - (a?.[1] ?? y)];
    const far = (width * full) / 2 / Math.max(1e-6, Math.hypot(dx, dy));
    return [x - dy * far, y + dx * far, x + dy * far, y - dx * far] as const;
  });
  ctx.beginPath();
  for (const [x, y] of sides) ctx.lineTo(x, y);
  for (const [, , x, y] of sides.toReversed()) ctx.lineTo(x, y);
  ctx.fill();
}

export function paintIce(): ImageData | null {
  const canvas = document.createElement('canvas');
  const { wide, high } = MAP;
  canvas.width = wide;
  canvas.height = high;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = '#e6eef3';
  ctx.fillRect(0, 0, wide, high);
  // The poles are bluer and brighter, the middle is stained.
  const fall = ctx.createLinearGradient(0, 0, 0, high);
  fall.addColorStop(0, 'rgba(186, 212, 232, 0.55)');
  fall.addColorStop(0.28, 'rgba(226, 226, 220, 0.2)');
  fall.addColorStop(0.5, 'rgba(206, 176, 140, 0.3)');
  fall.addColorStop(0.72, 'rgba(226, 226, 220, 0.2)');
  fall.addColorStop(1, 'rgba(186, 212, 232, 0.55)');
  ctx.fillStyle = fall;
  ctx.fillRect(0, 0, wide, high);
  const blot = (x: number, y: number, r: number, colour: string, share: number) => {
    for (const shift of [-wide, 0, wide]) {
      if (x + shift + r < 0 || x + shift - r > wide) continue;
      const spot = ctx.createRadialGradient(x + shift, y, 0, x + shift, y, r);
      spot.addColorStop(0, `rgba(${colour}, ${share.toFixed(3)})`);
      spot.addColorStop(0.55, `rgba(${colour}, ${(share * 0.55).toFixed(3)})`);
      spot.addColorStop(1, `rgba(${colour}, 0)`);
      ctx.fillStyle = spot;
      ctx.fillRect(x + shift - r, y - r, r * 2, r * 2);
    }
  };
  for (let i = 0; i < 90; i++)
    blot(
      seeded(i) * wide,
      high * (0.5 + (seeded(i + 100) - 0.5) * 0.85),
      26 + seeded(i + 200) * 150,
      i % 3 === 0 ? '246, 250, 252' : '176, 122, 82',
      0.08 + seeded(i + 300) * 0.16,
    );

  // Real dark ground: the broken places, where they are on the moon.
  for (const [north, east, r, share] of [
    [9, 87, 62, 0.5],
    [-47, 179, 46, 0.6],
    [-10, -75, 110, 0.46],
    [20, 40, 120, 0.2],
    [30, 150, 110, 0.18],
    [-25, 89, 24, 0.5],
  ] as const) {
    const [x, y] = [((east + 180) / 360) * wide, ((90 - north) / 180) * high];
    blot(x, y, r * 1.5, '150, 88, 54', share);
    for (let i = 0; i < 46; i++) {
      const [angle, far] = [seeded(i + r) * TAU, Math.sqrt(seeded(i + r + 50)) * r * 0.8];
      const size = 3 + seeded(i + r + 90) * r * 0.1;
      ctx.save();
      ctx.translate(x + Math.cos(angle) * far, y + Math.sin(angle) * far * 0.75);
      ctx.rotate(seeded(i + r + 130) * TAU);
      ctx.fillStyle = `rgba(232, 236, 236, ${(0.25 + seeded(i + r + 170) * 0.5).toFixed(2)})`;
      ctx.fillRect(-size, -size * 0.6, size * 2, size * 1.2);
      ctx.restore();
    }
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < 360; i++) {
    const broad = i < 26;
    const middle = i < 110;
    // A circle that cuts the ball: its axis, how far it lies from the middle, and which part is there.
    const axis = Math.acos(1 - 2 * seeded(i + 1000));
    const round = seeded(i + 1400) * TAU;
    const off = (seeded(i + 1800) - 0.5) * (broad ? 0.9 : 1.5);
    const from = seeded(i + 2200) * TAU;
    const long = (broad ? 1.1 : 0.35) + seeded(i + 2600) * (broad ? 2.4 : 1.5);
    const r = Math.sqrt(Math.max(0, 1 - off * off));
    const [sa, ca, sr, cr] = [Math.sin(axis), Math.cos(axis), Math.sin(round), Math.cos(round)];
    const runs: [x: number, y: number, full: number][][] = [[]];
    const steps = Math.ceil(long * 46);
    for (let k = 0; k <= steps; k++) {
      const t = from + (long * k) / steps;
      const wave = off + Math.sin(t * 9 + i) * (broad ? 0.006 : 0.012);
      const [a, b] = [r * Math.cos(t), r * Math.sin(t)];
      // Turned onto its axis.
      const x = a * ca * cr - b * sr + wave * sa * cr;
      const y = a * ca * sr + b * cr + wave * sa * sr;
      const z = -a * sa + wave * ca;
      const px = (Math.atan2(y, x) / TAU + 0.5) * wide;
      const py = (0.5 - Math.asin(Math.max(-1, Math.min(1, z))) / Math.PI) * high;
      const before = runs.at(-1)?.at(-1);
      if (before && Math.abs(px - before[0]) > wide / 3) runs.push([]);
      // It begins and ends as a hair.
      runs.at(-1)?.push([px, py, Math.min(1, (5 * Math.min(k, steps - k)) / steps) ** 0.7]);
    }
    const draw = (colour: string, width: number) => {
      ctx.fillStyle = colour;
      for (const run of runs) ribbon(ctx, run, width);
    };
    const wideness = broad ? 4 + seeded(i + 3000) * 5 : middle ? 2.2 : 1.1;
    const tint = seeded(i + 3400);
    const brown = `${String(Math.round(126 + tint * 34))}, ${String(Math.round(64 + tint * 30))}, ${String(Math.round(34 + tint * 26))}`;
    if (broad) draw(`rgba(${brown}, 0.16)`, wideness * 2.6);
    draw(`rgba(${brown}, ${(broad ? 0.62 : middle ? 0.5 : 0.36).toFixed(2)})`, wideness);
    // Between two dark ridges lies a bright one.
    if (middle) draw(`rgba(240, 240, 234, ${broad ? '0.62' : '0.4'})`, wideness * 0.3);
  }
  // One young crater with its rays, for everybody who looks for one.
  const [px, py] = [((89 + 180) / 360) * wide, ((90 + 25) / 180) * high];
  ctx.strokeStyle = 'rgba(250, 252, 252, 0.5)';
  for (let i = 0; i < 34; i++) {
    const angle = seeded(i + 5000) * TAU;
    const far = 16 + seeded(i + 5100) * 62;
    ctx.lineWidth = 0.8 + seeded(i + 5200) * 1.8;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(angle) * far, py + Math.sin(angle) * far);
    ctx.stroke();
  }
  ctx.fillStyle = '#7d4a30';
  ctx.beginPath();
  ctx.arc(px, py, 5, 0, TAU);
  ctx.fill();
  return ctx.getImageData(0, 0, wide, high);
}

/** Jupiter for the background: bands that are torn at their edges, and the large red storm. */
export function paintJupiter(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  if (!ctx) return;
  const r = size * 0.49;
  const [cx, cy] = [size / 2, size / 2];
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.clip();
  ctx.fillStyle = '#e6cda8';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);
  const bands = [
    [-0.94, 0.16, '#9a8272'],
    [-0.74, 0.08, '#c7a684'],
    [-0.56, 0.1, '#b98a66'],
    [-0.36, 0.2, '#a9633f'],
    [-0.08, 0.05, '#dcb88c'],
    [0.16, 0.2, '#b0714a'],
    [0.42, 0.06, '#d3ab82'],
    [0.56, 0.1, '#bd9370'],
    [0.74, 0.09, '#a98a74'],
    [0.9, 0.16, '#8f7c70'],
  ] as const;
  for (const [n, [at, high, colour]] of bands.entries()) {
    // Many thin sheets, each a little different, so that no edge is clean.
    for (let k = 0; k < 7; k++) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = colour;
      ctx.beginPath();
      const s = n * 31 + k * 7;
      const top = at - high / 2 + (seeded(s) - 0.5) * high * 0.5;
      const low = at + high / 2 + (seeded(s + 1) - 0.5) * high * 0.5;
      const edge = (x: number, y: number, seed: number) =>
        (y +
          0.07 * (1 - x * x) * Math.sign(y || 1) * Math.abs(y) +
          Math.sin(x * 9 + seed) * 0.007 +
          Math.sin(x * 23 + seed * 3) * 0.006 +
          Math.sin(x * 51 + seed * 7) * 0.003) *
        r;
      for (let i = 0; i <= 90; i++) ctx.lineTo((i / 45 - 1) * r, edge(i / 45 - 1, top, s));
      for (let i = 90; i >= 0; i--) ctx.lineTo((i / 45 - 1) * r, edge(i / 45 - 1, low, s + 4));
      ctx.fill();
    }
  }
  // Fine threads in the wind.
  for (let i = 0; i < 150; i++) {
    const y = (seeded(i + 60) - 0.5) * 1.8;
    const from = seeded(i + 260) * 1.8 - 1;
    ctx.globalAlpha = 0.1 + seeded(i + 360) * 0.16;
    ctx.strokeStyle = i % 2 ? '#fff3dc' : '#7d452c';
    ctx.lineWidth = size * (0.001 + seeded(i + 460) * 0.003);
    ctx.beginPath();
    for (let k = 0; k <= 16; k++) {
      const x = from + (k / 16) * (0.3 + seeded(i + 560) * 0.5);
      ctx.lineTo(x * r, (y + Math.sin(x * 17 + i) * 0.007) * r);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // The storm: no clean rings, but threads that are wound up.
  for (const [wide, high, colour, share] of [
    [0.2, 0.108, '#ecd2ae', 0.9],
    [0.16, 0.084, '#cc7650', 0.9],
    [0.135, 0.07, '#bf5e3e', 0.75],
  ] as const) {
    ctx.globalAlpha = share;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.ellipse(-0.2 * r, 0.335 * r, wide * r, high * r, 0, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 46; i++) {
    const wide = seeded(i + 700) ** 0.6 * 0.155;
    const from = seeded(i + 760) * TAU;
    ctx.globalAlpha = 0.2 + seeded(i + 820) * 0.3;
    ctx.strokeStyle = i % 3 === 0 ? '#f0b48c' : i % 3 === 1 ? '#a8452b' : '#d98a62';
    ctx.lineWidth = wide * r * 0.05 + 1;
    ctx.beginPath();
    ctx.ellipse(
      -0.2 * r,
      0.335 * r,
      wide * r,
      wide * 0.52 * r,
      0,
      from,
      from + 1 + seeded(i + 880) * 2.4,
    );
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  // The Sun comes from the left.
  const night = ctx.createRadialGradient(
    cx - r * 0.5,
    cy - r * 0.3,
    r * 0.2,
    cx - r * 0.34,
    cy - r * 0.2,
    r * 1.36,
  );
  night.addColorStop(0, 'rgba(255, 244, 220, 0.14)');
  night.addColorStop(0.5, 'rgba(6, 10, 24, 0.1)');
  night.addColorStop(0.8, 'rgba(5, 9, 20, 0.72)');
  night.addColorStop(1, 'rgba(5, 9, 20, 0.97)');
  ctx.globalCompositeOperation = 'source-atop';
  ctx.fillStyle = night;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
}
