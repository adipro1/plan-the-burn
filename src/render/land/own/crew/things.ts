import type { Corner, Shape, Spot } from '../../../rocket/Shape.ts';

/**
 * What each of them brings along. It hangs on a string in the capsule and floats when it can. All of
 * them are about 7 cm large around their middle.
 */
const ball = (r: number, flat = 1): Corner[] =>
  Array.from({ length: 11 }, (_, i): Corner => {
    const a = (i / 10) * Math.PI - Math.PI / 2;
    return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r * flat];
  });
const sheet = (s: Shape, w: number, h: number, look: 'cream' | 'yellow' | 'white') =>
  s.box(look, [0, 0, 0], [w, h, 0.0016], 0.0005);

export const THINGS: Readonly<Record<string, (s: Shape) => void>> = {
  // A whistle of brass with its pea.
  ines(s) {
    s.along([-0.02, 0, -0.012], [-0.02, 0, 0.012], (l) =>
      s.lathe(
        'brass',
        [
          [0, 0],
          [0.021, 0],
          [0.021, l],
          [0, l],
        ],
        { sides: 36, bevel: 0.002 },
      ),
    );
    s.box('brass', [0.016, 0.012, 0], [0.056, 0.016, 0.019], 0.003);
    s.box('dark', [-0.008, 0.021, 0], [0.012, 0.003, 0.014], 0.001);
    s.bar('steel', [-0.041, 0.012, 0], [-0.052, 0.018, 0], 0.003, 10);
  },
  // A ticket with a punched hole.
  bogdan(s) {
    sheet(s, 0.074, 0.036, 'cream');
    s.box('red', [0, 0.012, 0.0012], [0.064, 0.005, 0.0008], 0);
    for (const x of [-0.02, -0.004, 0.012])
      s.box('dark', [x, -0.004, 0.0012], [0.012, 0.003, 0.0008], 0);
    s.bar('dark', [0.028, -0.008, -0.001], [0.028, -0.008, 0.0014], 0.004, 14, 0);
  },
  wanjiru(s) {
    s.bar('cream', [0, -0.052, 0], [0, 0.05, 0], 0.0011, 8);
    for (let i = 0; i < 26; i++) {
      const y = -0.026 + i * 0.0029;
      const w = 0.016 * Math.sin(Math.PI * Math.min(1, 0.12 + i / 27)) + 0.002;
      for (const side of [-1, 1])
        s.along([0, y, 0], [side * w, y + 0.012, 0.0025], (l) =>
          s.box(i > 18 ? 'dark' : 'white', [0, l / 2, 0], [0.0031, l, 0.0009], 0),
        );
    }
  },
  emil(s) {
    sheet(s, 0.082, 0.06, 'white');
    // The rocket, the Sun, and a house that is larger than both.
    s.box('blue', [-0.022, -0.004, 0.0012], [0.008, 0.026, 0.0008], 0);
    s.box('red', [-0.022, 0.012, 0.0014], [0.005, 0.008, 0.0008], 0);
    s.bar('yellow', [0.026, 0.017, 0], [0.026, 0.017, 0.0018], 0.007, 18, 0);
    s.box('green', [0, -0.021, 0.0012], [0.07, 0.004, 0.0008], 0);
    s.box('red', [0.014, -0.009, 0.0012], [0.02, 0.018, 0.0008], 0);
  },
  soledad(s) {
    const ring: Spot[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      ring.push([Math.sin(a) * (0.017 + 0.004 * Math.cos(a)), Math.cos(a) * 0.034, 0]);
    }
    s.pipe('red', ring, 0.0042, { sides: 12 });
    s.bar('steel', [0.018, -0.02, 0], [0.019, 0.02, 0], 0.0036, 12);
  },
  kenji(s) {
    s.bar('steel', [0, -0.05, 0], [0, -0.014, 0], 0.0032, 14);
    s.pipe(
      'steel',
      [
        [-0.011, 0.05, 0],
        [-0.011, 0, 0],
        [-0.006, -0.012, 0],
        [0.006, -0.012, 0],
        [0.011, 0, 0],
        [0.011, 0.05, 0],
      ],
      0.0034,
      { sides: 12 },
    );
    s.lathe(
      'steel',
      ball(0.0055).map(([r, y]): Corner => [r, y - 0.052]),
      { sides: 16, soft: true },
    );
  },
  priya(s) {
    s.lathe('crust', ball(0.026, 0.72), { sides: 9, soft: true });
    s.at(0.009, 0.006, 0.006, () => s.lathe('blanket', ball(0.019, 0.8), { sides: 7, soft: true }));
  },
  callum(s) {
    s.lathe(
      'bright',
      [
        [0, -0.006],
        [0.029, -0.008],
        [0.031, -0.008],
        [0.029, 0.004],
        [0.018, 0.016],
        [0, 0.02],
      ],
      { sides: 40, soft: true },
    );
    s.bar('dark', [0, -0.018, 0], [0, 0.024, 0], 0.004, 12);
    s.box('steel', [0.034, -0.008, 0], [0.026, 0.004, 0.008], 0.001);
  },
  zofia(s) {
    s.bar('bright', [0, -0.056, 0], [0, 0.02, 0], 0.0028, 12);
    s.at(0, 0.036, 0, () => s.lathe('bright', ball(0.0155, 1.35), { sides: 28, soft: true }));
  },
  obinna(s) {
    s.bar('yellow', [0, -0.04, 0], [0, 0.036, 0], 0.0042, 6, 0);
    s.lathe(
      'cream',
      [
        [0.0042, 0.036],
        [0.0014, 0.047],
      ],
      { sides: 12 },
    );
    s.lathe(
      'dark',
      [
        [0.0014, 0.047],
        [0, 0.052],
      ],
      { sides: 10 },
    );
    s.bar('steel', [0, -0.047, 0], [0, -0.04, 0], 0.0046, 14);
    s.bar('red', [0, -0.055, 0], [0, -0.047, 0], 0.0042, 14);
  },
  maren(s) {
    s.pipe(
      'blue',
      [
        [-0.036, -0.012, 0],
        [-0.016, 0.018, 0.012],
        [0.004, -0.014, -0.01],
        [0.02, 0.016, 0.006],
        [0.036, -0.004, 0],
      ],
      0.0026,
      { sides: 10 },
    );
    s.box('white', [0.004, -0.02, -0.008], [0.03, 0.013, 0.0014], 0.0004);
    for (const x of [-0.004, 0.006]) s.box('dark', [x, -0.02, -0.0066], [0.007, 0.003, 0.001], 0);
    for (const x of [-0.037, 0.037])
      s.bar('copper', [x, -0.008, 0], [x * 1.16, -0.008, 0], 0.0014, 8);
  },
  tariq(s) {
    s.pipe(
      'dark',
      [
        [-0.034, -0.012, 0],
        [-0.034, 0.016, 0],
        [-0.016, 0.038, 0],
        [0.016, 0.038, 0],
        [0.034, 0.016, 0],
        [0.034, -0.012, 0],
      ],
      0.0034,
      { sides: 10 },
    );
    for (const side of [-1, 1])
      s.bar('rubber', [side * 0.026, -0.016, 0], [side * 0.042, -0.016, 0], 0.0145, 24, 0.003);
    s.pipe(
      'steel',
      [
        [-0.036, -0.022, 0.004],
        [-0.026, -0.036, 0.022],
        [-0.008, -0.037, 0.03],
      ],
      0.0016,
      { sides: 8 },
    );
  },
  odile(s) {
    sheet(s, 0.052, 0.052, 'yellow');
    for (const y of [0.01, 0.001, -0.008]) s.box('dark', [0, y, 0.0016], [0.034, 0.002, 0.0008], 0);
  },
  davi(s) {
    s.box('green', [0, -0.012, 0], [0.036, 0.036, 0.014], 0.006);
    s.box('white', [0, -0.036, 0], [0.038, 0.014, 0.017], 0.004);
    for (let i = 0; i < 4; i++)
      s.bar(
        'green',
        [-0.0135 + i * 0.009, 0.004, 0],
        [-0.016 + i * 0.0107, 0.032 - Math.abs(i - 1.4) * 0.003, 0],
        0.0052,
        12,
        0.002,
      );
    s.bar('green', [0.015, -0.012, 0], [0.032, 0.006, 0], 0.0056, 12, 0.002);
  },
};
