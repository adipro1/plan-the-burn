import { Color, Matrix4 } from 'three';
import type { GuestKey } from '../../data/company/orbital.ts';
import type { Look } from '../rocket/looks.ts';
import type { Corner, Shape } from '../rocket/Shape.ts';

/** The heads of everybody who flies: skin, haircut, beard and what they never take off. */
type Hair =
  | 'short'
  | 'curls'
  | 'bun'
  | 'crest'
  | 'flat'
  | 'buzz'
  | 'plait'
  | 'long'
  | 'tower'
  | 'bald'
  | 'bob'
  | 'hood';
export interface Person {
  readonly skin: number;
  readonly hair: number;
  readonly cut: Hair;
  readonly beard?: 'short' | 'long' | 'moustache';
  readonly glasses?: number;
  /** Something on the head that is seen from far away. */
  readonly on?: 'cap' | 'band' | 'headset' | 'pointed' | 'bowler';
  readonly socks: number;
  /** How wide and how long the jaw is, and the nose, as they are drawn. */
  readonly jaw?: readonly [wide: number, long: number];
  readonly nose?: readonly [wide: number, long: number, out: number];
  /** Guests do not wear the blue of the agency. */
  readonly suit?: number;
  readonly trim?: number;
}

/** The colours are those of the portraits. */
export const DWELLERS: Readonly<Record<string, Person>> = {
  ines: {
    skin: 0xd9a075,
    jaw: [1.06, 1],
    nose: [0.7, 1.35, 1.1],
    hair: 0x3b2a26,
    cut: 'short',
    on: 'cap',
    socks: 0xf4f7fb,
  },
  bogdan: {
    skin: 0xefc09b,
    jaw: [0.94, 1.12],
    nose: [1.35, 1, 1.2],
    hair: 0xa9a39c,
    cut: 'short',
    socks: 0x6f2f33,
  },
  wanjiru: {
    skin: 0x6b4129,
    jaw: [0.9, 1],
    nose: [0.95, 0.8, 0.85],
    hair: 0x17100e,
    cut: 'curls',
    on: 'band',
    socks: 0xffcf5a,
  },
  emil: {
    skin: 0xf3c9a9,
    jaw: [0.96, 1],
    nose: [0.8, 1.4, 1.1],
    hair: 0xd9b06a,
    cut: 'short',
    glasses: 0x8a9bb0,
    socks: 0x3fae6a,
  },
  soledad: {
    skin: 0xa9683f,
    jaw: [1.05, 0.94],
    nose: [1.45, 0.9, 0.95],
    hair: 0x1b1413,
    cut: 'bun',
    socks: 0xe2502f,
  },
  kenji: {
    skin: 0xecc096,
    jaw: [0.94, 1.1],
    nose: [0.85, 0.8, 0.85],
    hair: 0x2a2a30,
    cut: 'short',
    socks: 0x8a5a9e,
  },
  priya: {
    skin: 0x9d6540,
    jaw: [0.95, 1],
    nose: [0.85, 1.35, 1.05],
    hair: 0x241614,
    cut: 'curls',
    socks: 0xff8a5a,
  },
  callum: {
    skin: 0xf4cdb0,
    jaw: [1.06, 1],
    nose: [1.3, 1, 1.15],
    hair: 0xc9502a,
    cut: 'crest',
    socks: 0xffb71b,
  },
  zofia: {
    skin: 0xf0c4a4,
    jaw: [1.07, 0.92],
    nose: [1.35, 0.95, 1.1],
    hair: 0x8c6f5a,
    cut: 'bun',
    socks: 0xd8432f,
  },
  obinna: {
    skin: 0x4f3022,
    beard: 'short',
    jaw: [0.95, 1.1],
    nose: [1.5, 1, 1],
    hair: 0x120d0c,
    cut: 'flat',
    glasses: 0xffcf5a,
    socks: 0x43d692,
  },
  maren: {
    skin: 0xeebf9e,
    jaw: [1.05, 1],
    nose: [0.85, 0.8, 0.9],
    hair: 0xb7a27c,
    cut: 'buzz',
    socks: 0x2a2f3a,
  },
  tariq: {
    skin: 0xc88f63,
    jaw: [0.98, 1.02],
    nose: [0.85, 1.4, 1.1],
    hair: 0x1f1a1b,
    cut: 'short',
    beard: 'short',
    on: 'headset',
    socks: 0xf4f7fb,
  },
  odile: {
    skin: 0xefcdb6,
    jaw: [0.9, 1],
    nose: [0.7, 1.3, 1.1],
    hair: 0xeceff3,
    cut: 'plait',
    socks: 0x5cc0ff,
  },
  davi: {
    skin: 0x8d5a3a,
    jaw: [0.98, 1],
    nose: [1.45, 0.95, 1],
    hair: 0x1a1211,
    cut: 'short',
    on: 'band',
    socks: 0xffcf5a,
  },
} satisfies Readonly<Record<string, Person>>;
export const VISITORS: Readonly<Record<GuestKey, Person>> = {
  opera: {
    skin: 0xf2c6a6,
    hair: 0x8e2f1c,
    cut: 'tower',
    socks: 0xffcf5a,
    suit: 0x6d2a63,
    trim: 0xe8b64a,
  },
  buttons: {
    skin: 0xf0bf98,
    hair: 0xb9b2a8,
    cut: 'bald',
    beard: 'moustache',
    socks: 0xd8432f,
    suit: 0x3d6b4c,
    trim: 0xf0d9a0,
  },
  critic: {
    skin: 0xe9c5a8,
    hair: 0x23201f,
    cut: 'flat',
    glasses: 0x15161a,
    socks: 0xf4f7fb,
    suit: 0x2b2d35,
    trim: 0xf4f7fb,
  },
  lifts: {
    skin: 0xd79c70,
    hair: 0xe3b657,
    cut: 'long',
    socks: 0x2f86c9,
    suit: 0xc8352a,
    trim: 0xf4f7fb,
  },
  gnomes: {
    skin: 0xf3c3a0,
    hair: 0xf2f0ea,
    cut: 'bald',
    beard: 'long',
    on: 'pointed',
    socks: 0xd8432f,
    suit: 0x5b7a3a,
    trim: 0xf0d9a0,
  },
  perfume: {
    skin: 0xf6d5bd,
    hair: 0x141217,
    cut: 'bob',
    socks: 0xf4f7fb,
    suit: 0xe58aa6,
    trim: 0xfbe6ec,
  },
  gambler: {
    skin: 0xc98d62,
    hair: 0x5d5854,
    cut: 'short',
    beard: 'moustache',
    on: 'bowler',
    socks: 0x43a86f,
    suit: 0x7a4a2a,
    trim: 0xffcf5a,
  },
  raincoats: {
    skin: 0xeec49c,
    hair: 0x1b1c26,
    cut: 'hood',
    socks: 0x2f86c9,
    suit: 0xf0b41c,
    trim: 0x2a2f3a,
  },
};

export const ball = (r: number, y = 0, flat = 1): Corner[] =>
  Array.from({ length: 13 }, (_, i): Corner => {
    const a = (i / 12) * Math.PI - Math.PI / 2;
    return [Math.max(0, Math.cos(a) * r), y + Math.sin(a) * r * flat];
  });
/** How large a skull is, m. */
export const HEAD = 0.168;
export const paint = (color: number, rough = 0.75, fold = 0): Look => ({
  color: new Color(color),
  rough,
  metal: 0,
  skin: 0,
  fold,
  tubes: 0,
  wear: 0.05,
});

const SKULL: readonly Corner[] = [
  [0, -0.016],
  [0.04, -0.012],
  [0.076, 0.002],
  [0.107, 0.024],
  [0.132, 0.052],
  [0.15, 0.085],
  [0.16, 0.125],
  [0.163, 0.165],
  [0.158, 0.21],
  [0.142, 0.255],
  [0.112, 0.297],
  [0.068, 0.328],
  [0.03, 0.341],
  [0, 0.344],
];

/** More corners on a soft line through these. */
const round = (line: readonly Corner[], steps: number): Corner[] => {
  const at = (i: number) => line[Math.min(line.length - 1, Math.max(0, i))] ?? [0, 0];
  return Array.from({ length: (line.length - 1) * steps + 1 }, (_, n): Corner => {
    const i = Math.min(line.length - 2, Math.floor(n / steps));
    const t = n / steps - i;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const mix = (k: 0 | 1) =>
      0.5 *
      (2 * b[k] +
        (c[k] - a[k]) * t +
        (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
        (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    return [Math.max(0, mix(0)), mix(1)];
  });
};

/** How a head is made: `live` leaves out what moves, `packed` presses the hair under a helmet. */
export interface HeadWay {
  readonly live?: boolean;
  readonly packed?: boolean;
}

export function addHead(
  s: Shape,
  { cut, beard, glasses, on, jaw = [1, 1], nose = [0.85, 1.1, 1] }: Person,
  { live = false, packed = false }: HeadWay = {},
): void {
  const y = 0.165;
  // One soft shape from the chin to the top. The jaw is as wide and as long as it is drawn.
  const skull = SKULL.map(([r, up]): Corner => {
    const low = Math.min(1, Math.max(0, (0.13 - up) / 0.07));
    return [
      r * (1 + (jaw[0] - 1) * low),
      up < 0.09 ? 0.09 - (0.09 - up) * (1 + (jaw[1] - 1) * 0.8) : up,
    ];
  });
  s.put(new Matrix4().makeScale(0.91, 1, 0.97), () =>
    s.lathe('cream', round(skull, 4), { sides: 40, soft: true }),
  );
  for (const x of [-1, 1]) {
    s.put(new Matrix4().makeScale(0.45, 1, 0.7).setPosition(x * 0.153, 0.15, -0.004), () =>
      s.lathe('cream', ball(0.038), { sides: 14, soft: true }),
    );
    if (live) continue;
    s.put(new Matrix4().makeScale(1, 1.1, 0.42).setPosition(x * 0.056, 0.178, 0.137), () =>
      s.lathe('white', ball(0.032), { sides: 16, soft: true }),
    );
    s.put(new Matrix4().makeScale(1, 1.1, 0.5).setPosition(x * 0.054, 0.177, 0.148), () =>
      s.lathe('dark', ball(0.0165), { sides: 12, soft: true }),
    );
    s.pipe(
      'bark',
      [
        [x * 0.024, 0.227, 0.147],
        [x * 0.056, 0.237, 0.14],
        [x * 0.092, 0.225, 0.121],
      ],
      0.0082,
      { sides: 7 },
    );
  }
  s.put(new Matrix4().makeScale(nose[0], nose[1], nose[2]).setPosition(0, 0.132, 0.158), () =>
    s.lathe('cream', ball(0.024), { sides: 14, soft: true }),
  );
  if (glasses !== undefined)
    for (const x of [-1, 1]) {
      s.put(new Matrix4().makeRotationX(Math.PI / 2).setPosition(x * 0.057, 0.177, 0.158), () =>
        s.lathe(
          'green',
          [
            [0.041, 0],
            [0.049, 0],
            [0.049, 0.009],
            [0.041, 0.009],
          ],
          { sides: 22, closed: true, bevel: 0.002 },
        ),
      );
      s.bar('green', [x * 0.104, 0.18, 0.156], [x * 0.155, 0.175, 0.01], 0.0045, 6);
    }
  if (glasses !== undefined) s.bar('green', [-0.012, 0.18, 0.166], [0.012, 0.18, 0.166], 0.0045, 6);
  /** Hair that covers the skull from this angle over the ears, a little larger than it. */
  const cover = (more: number, low: number, lean: number) =>
    s.put(new Matrix4().makeRotationX(lean).setPosition(0, y, -0.006), () =>
      s.put(new Matrix4().makeScale(0.93, 1.08, 0.98), () =>
        s.lathe(
          'bark',
          Array.from({ length: 11 }, (_, i): Corner => {
            const a = low + ((Math.PI / 2 - low) * i) / 10;
            return [Math.max(0, Math.cos(a) * HEAD * more), Math.sin(a) * HEAD * more];
          }),
          { sides: 28, soft: true },
        ),
      ),
    );
  const lock = (x: number, up: number, z: number, r: number, flat = 1) =>
    s.put(new Matrix4().makeScale(1, flat, 1).setPosition(x, up, z), () =>
      s.lathe('bark', ball(r), { sides: 14, soft: true }),
    );
  if (packed) {
    pack(cover, lock, cut);
    if (beard === 'short') shortBeard(lock);
    if (on === 'band') addBand(s);
    return;
  }
  switch (cut) {
    case 'short':
      cover(1.07, 0.14, -0.42);
      for (const [x, z] of [
        [-0.07, 0.115],
        [-0.02, 0.13],
        [0.04, 0.125],
        [0.085, 0.1],
      ] as const)
        lock(x, 0.292, z, 0.04, 0.75);
      break;
    case 'buzz':
      cover(1.08, 0.22, -0.4);
      break;
    case 'flat':
      cover(1.05, 0.2, -0.4);
      s.box('bark', [0, 0.315, -0.014], [0.245, 0.11, 0.235], 0.04);
      break;
    case 'bun':
      cover(1.06, 0.1, -0.44);
      lock(0, 0.35, -0.1, 0.072);
      break;
    case 'curls':
      cover(1.08, 0, -0.5);
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4;
        const h = 0.05 + 0.95 * (i / 25);
        const r = Math.sqrt(1 - h * h) * 0.185;
        const z = Math.sin(a) * r - 0.03;
        if (z > 0.1 && h < 0.55) continue;
        lock(Math.cos(a) * r, y + 0.02 + h * 0.175, z, 0.058);
      }
      break;
    case 'crest':
      cover(1.045, 0.25, -0.4);
      for (let i = 0; i < 6; i++) {
        const a = 0.5 + i * 0.36;
        lock(0, y + Math.sin(a) * 0.2, Math.cos(a) * 0.17, 0.05, 1.3);
      }
      break;
    case 'plait':
    case 'long': {
      cover(1.07, 0.06, -0.46);
      // Without weight it stands wherever it likes.
      const strands =
        cut === 'plait'
          ? [[0.03, 0.05]]
          : [
              [-0.09, 0],
              [-0.03, 0.05],
              [0.04, 0.02],
              [0.1, -0.02],
            ];
      for (const [i, [x = 0, up = 0]] of strands.entries())
        for (let k = 0; k < 8; k++)
          lock(
            x * (1 + k * 0.17) + 0.02 * Math.sin(k * 1.1 + i),
            live ? 0.2 - 0.042 * k : 0.27 + up + 0.035 * k,
            live ? -0.165 - 0.012 * Math.sin(k * 0.9) : -0.13 - 0.026 * k + 0.02 * Math.cos(k + i),
            (cut === 'plait' ? 0.046 : 0.05) * (1 - k * 0.07),
          );
      if (cut === 'long') lock(-0.05, 0.3, 0.1, 0.06, 0.6);
      if (cut === 'long') lock(0.05, 0.31, 0.095, 0.06, 0.6);
      break;
    }
    case 'tower':
      cover(1.08, 0.05, -0.46);
      for (let k = 0; k < 4; k++)
        lock(0.012 * k, 0.33 + k * 0.062, -0.03 - k * 0.012, 0.11 - k * 0.019, 0.7);
      for (const x of [-1, 1]) lock(x * 0.14, 0.16, 0.05, 0.034, 1.8);
      break;
    case 'bald':
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.06 + (i / 8) * 0.88);
        lock(Math.cos(a) * 0.15, 0.15 + 0.012 * (i % 2), -Math.sin(a) * 0.15, 0.036, 1.25);
      }
      break;
    case 'bob':
      cover(1.1, -0.35, -0.24);
      for (const x of [-1, 1]) {
        lock(x * 0.135, 0.11, 0.05, 0.062, 1.5);
        lock(x * 0.05, 0.285, 0.125, 0.056, 0.62);
      }
      break;
    case 'hood':
      // The hood of a raincoat, because one never knows.
      s.put(new Matrix4().makeRotationX(-0.95).setPosition(0, y, -0.012), () =>
        s.lathe(
          'paint',
          Array.from({ length: 12 }, (_, i): Corner => {
            const a = -0.12 + ((Math.PI / 2 + 0.12) * i) / 11;
            return [Math.max(0, Math.cos(a) * 0.205), Math.sin(a) * 0.215];
          }),
          { sides: 28, soft: true },
        ),
      );
      lock(-0.05, 0.29, 0.1, 0.055, 0.6);
      lock(0.045, 0.292, 0.1, 0.055, 0.6);
      break;
  }
  if (beard === 'short') shortBeard(lock);
  if (beard === 'long')
    for (let k = 0; k < 5; k++)
      for (const x of [-1, 0, 1])
        lock(x * (0.075 - k * 0.013), 0.045 - k * 0.045, 0.1 + k * 0.022, 0.052 - k * 0.006);
  if (beard === 'moustache' || beard === 'long')
    for (const x of [-1, 1])
      s.pipe(
        'bark',
        [
          [x * 0.004, 0.108, 0.158],
          [x * 0.035, 0.106, 0.156],
          [x * 0.076, 0.122, 0.138],
        ],
        0.0125,
        { sides: 8 },
      );
  switch (on) {
    case 'cap':
      s.put(new Matrix4().makeRotationX(-0.1).setPosition(0, 0.24, 0), () => {
        s.lathe(
          'dark',
          [
            [0.168, 0],
            [0.172, 0.045],
            [0.165, 0.05],
          ],
          { sides: 28 },
        );
        s.lathe(
          'white',
          [
            [0.17, 0.045],
            [0.195, 0.09],
            [0.15, 0.125],
            [0, 0.135],
          ],
          { sides: 28, soft: true },
        );
        s.put(new Matrix4().makeScale(1, 0.16, 0.6).setPosition(0, 0.006, 0.15), () =>
          s.lathe('dark', ball(0.13), { sides: 20, soft: true }),
        );
      });
      break;
    case 'band':
      addBand(s);
      break;
    case 'headset':
      s.pipe(
        'dark',
        [
          [-0.17, 0.16, 0],
          [-0.15, 0.31, 0],
          [0, 0.375, 0],
          [0.15, 0.31, 0],
          [0.17, 0.16, 0],
        ],
        0.012,
        { sides: 8 },
      );
      for (const x of [-1, 1])
        s.bar('dark', [x * 0.145, 0.155, 0], [x * 0.185, 0.155, 0], 0.042, 16, 0.01);
      break;
    case 'pointed':
      s.put(new Matrix4().makeRotationX(-0.22).setPosition(0, 0.225, 0), () => {
        s.lathe(
          'red',
          [
            [0.176, 0],
            [0.18, 0.03],
            [0.12, 0.16],
            [0.05, 0.31],
            [0, 0.38],
          ],
          { sides: 28, soft: true },
        );
        s.lathe(
          'white',
          [
            [0.172, -0.012],
            [0.19, -0.006],
            [0.19, 0.03],
            [0.17, 0.036],
          ],
          { sides: 28 },
        );
      });
      break;
    case 'bowler':
      s.put(new Matrix4().makeRotationX(-0.12).setPosition(0, 0.24, 0), () => {
        s.lathe(
          'dark',
          [
            [0.17, 0.004],
            [0.24, 0.014],
            [0.24, 0.026],
            [0.17, 0.02],
          ],
          { sides: 30, closed: true },
        );
        s.lathe(
          'dark',
          [
            [0.17, 0],
            [0.172, 0.07],
            [0.14, 0.13],
            [0.07, 0.155],
            [0, 0.16],
          ],
          { sides: 30, soft: true },
        );
        s.lathe(
          'red',
          [
            [0.171, 0.015],
            [0.177, 0.017],
            [0.177, 0.045],
            [0.171, 0.047],
          ],
          { sides: 30 },
        );
      });
      break;
    case undefined:
      break;
  }
}

type Lock = (x: number, up: number, z: number, r: number, flat?: number) => void;
const shortBeard = (lock: Lock): void => {
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.08 + (i / 8) * 0.84);
    lock(Math.cos(a) * 0.118, 0.055 - 0.028 * Math.sin(a), 0.03 + Math.sin(a) * 0.082, 0.032);
  }
};
function addBand(s: Shape): void {
  s.put(new Matrix4().makeRotationX(-0.2).setPosition(0, 0.235, 0), () =>
    s.lathe(
      'trim',
      [
        [0.16, -0.018],
        [0.176, -0.014],
        [0.174, 0.02],
        [0.158, 0.024],
      ],
      { sides: 30 },
    ),
  );
}
/** What still looks out of a helmet on the forehead. */
function pack(cover: (more: number, low: number, lean: number) => void, lock: Lock, cut: Hair) {
  cover(cut === 'buzz' || cut === 'crest' ? 1.08 : 1.06, 0.1, -0.44);
  const fringe: Readonly<Partial<Record<Hair, readonly (readonly [number, number, number])[]>>> = {
    short: [
      [-0.075, 0.288, 0.04],
      [-0.025, 0.296, 0.04],
      [0.03, 0.292, 0.038],
      [0.08, 0.28, 0.036],
    ],
    curls: [
      [-0.115, 0.255, 0.034],
      [-0.08, 0.282, 0.038],
      [-0.035, 0.294, 0.04],
      [0.015, 0.29, 0.038],
      [0.062, 0.29, 0.039],
      [0.105, 0.262, 0.036],
    ],
    crest: [
      [-0.018, 0.296, 0.04],
      [0.024, 0.302, 0.044],
    ],
    plait: [
      [-0.07, 0.286, 0.046],
      [0.02, 0.3, 0.046],
      [0.09, 0.27, 0.036],
    ],
  };
  for (const [x, up, r] of fringe[cut] ?? [])
    lock(x, up, 0.132 - 2.4 * x * x - (up - 0.28) * 0.6, r, 0.7);
}
