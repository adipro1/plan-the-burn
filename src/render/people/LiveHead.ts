import { Color, Group, Matrix4, Mesh, type MeshStandardMaterial } from 'three';
import { LOOKS, type Look, type LookName, looksOf } from '../rocket/looks.ts';
import { shadeOf } from '../rocket/shade.ts';
import { type Corner, Shape } from '../rocket/Shape.ts';
import { DWELLERS, addHead, ball, paint } from './heads.ts';

/** How somebody feels, as it shows in the face. */
export type Feeling = 'calm' | 'happy' | 'glad' | 'worried' | 'amazed';

/** Brows: how far up and how much they lean, the lids, and which mouth. */
const FACES: Readonly<
  Record<Feeling, { up: number; lean: number; lid: number; mouth: keyof typeof MOUTHS }>
> = {
  calm: { up: 0, lean: 0, lid: 0.07, mouth: 'smile' },
  happy: { up: 0.007, lean: 0, lid: 0.1, mouth: 'smile' },
  glad: { up: 0.012, lean: -0.04, lid: 0.08, mouth: 'grin' },
  worried: { up: 0.006, lean: 0.34, lid: 0, mouth: 'wavy' },
  amazed: { up: 0.018, lean: 0.02, lid: 0, mouth: 'open' },
};

const lips = (bend: number, wide = 0.042) => {
  return (s: Shape) =>
    s.pipe(
      'crust',
      [-1, -0.5, 0, 0.5, 1].map(
        (x) => [x * wide, 0.085 - bend * (1 - x * x), 0.146 - 0.014 * x * x] as const,
      ),
      0.0068,
      { sides: 10 },
    );
};
const blob = (
  s: Shape,
  look: LookName,
  r: number,
  at: readonly [number, number, number],
  size: readonly [number, number, number],
) =>
  s.put(new Matrix4().makeScale(...size).setPosition(...at), () =>
    s.lathe(look, ball(r), { sides: 24, soft: true }),
  );
const MOUTHS = {
  smile: lips(0.024),
  wavy: (s: Shape) =>
    s.pipe(
      'crust',
      [-2, -1, 0, 1, 2].map(
        (i) => [i * 0.017, 0.08 + (i % 2 ? 0.006 : -0.006), 0.148 - 0.0035 * i * i] as const,
      ),
      0.0062,
      { sides: 10 },
    ),
  grin(s: Shape) {
    // Open from ear to ear, with the upper teeth and a tongue.
    blob(s, 'scorched', 0.046, [0, 0.0765, 0.1325], [1, 0.52, 0.42]);
    blob(s, 'white', 0.035, [0, 0.0905, 0.1465], [1, 0.19, 0.2]);
    blob(s, 'copper', 0.024, [0, 0.0625, 0.1435], [1, 0.3, 0.34]);
  },
  open: (s: Shape) => blob(s, 'scorched', 0.021, [0, 0.074, 0.139], [1, 1.15, 0.45]),
} as const;
const EYES = 0.056;
/** The face is round, so each eye lies in it a little turned to its side. How deep, m, and how far, rad. */
const DEEP = 0.1335;
const ASIDE = 0.4;
/** Half the size of the white ball of an eye, m. */
const BALL = [0.036, 0.0403, 0.0137] as const;

/** How large the helmet is around a head, m, and how wide it opens, rad from the front. */
const SHELL = 0.224;
const OPENS = 1.0;

/** A piece of a circle, turned round to make a shell. */
const arc = (r: number, from: number, to: number, steps: number): Corner[] =>
  Array.from({ length: steps + 1 }, (_, i): Corner => {
    const a = from + ((to - from) * i) / steps;
    return [Math.max(0, Math.sin(a) * r), Math.cos(a) * r];
  });

/** A helmet with its visor pushed up. The head is in its middle, 0.165 m over the neck. */
export function addOpenHelmet(s: Shape): void {
  s.put(new Matrix4().makeRotationX(Math.PI / 2 - 0.05).setPosition(0, 0.168, -0.012), () => {
    s.lathe('white', arc(SHELL, Math.PI, OPENS, 22), { sides: 64, soft: true });
    s.lathe('lining', arc(SHELL - 0.014, OPENS, Math.PI, 14), { sides: 40, soft: true });
    const [r, z] = [Math.sin(OPENS) * SHELL, Math.cos(OPENS) * SHELL];
    s.lathe(
      'dull',
      [
        [r - 0.016, z - 0.012],
        [r + 0.004, z - 0.014],
        [r + 0.004, z + 0.006],
        [r - 0.016, z + 0.008],
      ],
      { sides: 64, closed: true, bevel: 0.003 },
    );
  });
  // The visor waits over the forehead.
  const wide = 0.176;
  const over = (more: number): Corner[] =>
    Array.from({ length: 13 }, (_, i): Corner => {
      const x = -wide + (i / 12) * 2 * wide;
      return [Math.sqrt((SHELL + more) ** 2 - x * x), x];
    });
  s.put(new Matrix4().makeRotationZ(-Math.PI / 2).setPosition(0, 0.168, -0.012), () => {
    s.lathe('glass', over(0.01), { sides: 60, soft: true, from: VISOR, arc: 0.78 });
    for (const at of [VISOR - 0.03, VISOR + 0.77])
      s.lathe('dull', over(0.013), { sides: 60, soft: true, from: at, arc: 0.045 });
  });
  for (const x of [-1, 1])
    s.bar('dull', [x * 0.205, 0.17, 0.02], [x * 0.236, 0.17, 0.02], 0.033, 28, 0.005);
}
const VISOR = -1.86;

/**
 * The head of an astronaut with eyes that look and blink, brows and a mouth. It looks along +z, and
 * the neck is at y = 0. In a helmet the hair lies flat.
 */
export class LiveHead {
  readonly object = new Group();
  feels: Feeling = 'calm';
  /** Where the eyes look: to its left and up, -1 to 1. */
  readonly gaze = { x: 0, y: 0 };
  readonly #eyes: Group[] = [];
  readonly #lids: Group[] = [];
  readonly #brows: Group[] = [];
  readonly #mouths = new Map<string, Mesh>();
  readonly #own: number;

  constructor(
    surface: MeshStandardMaterial,
    key: string,
    { helmet = false, quality = 1 }: { helmet?: boolean; quality?: number } = {},
  ) {
    const who = DWELLERS[key] ?? DWELLERS['ines'];
    if (!who) throw new Error(`Nobody has drawn ${key}.`);
    this.#own = [...key].reduce((sum, one) => sum + one.charCodeAt(0), 0) % 17;
    const skin = new Color(who.skin);
    const looks: Record<LookName, Look> = {
      ...looksOf({ hull: 'white', accent: 0xffb71b, stripes: 'none', name: '' }),
      ...LOOKS,
      cream: paint(who.skin, 0.6),
      bark: paint(who.hair, 0.8),
      dark: paint(0x161417, 0.18),
      bright: paint(0xffffff, 0.3),
      white: paint(0xfaf8f2, 0.3),
      crust: paint(skin.clone().lerp(new Color(0x6b1f1c), 0.72).getHex(), 0.5),
      scorched: paint(0x4a1514, 0.6),
      copper: paint(0xe8776c, 0.5),
      trim: paint(who.socks, 0.9),
      green: paint(who.glasses ?? 0x15161a, 0.35),
      paint: paint(who.suit ?? 0x2f6fb3, 0.8),
    };
    const cook = (parent: Group, add: (s: Shape) => void, small = true): Mesh => {
      const shape = new Shape(looks, quality);
      add(shape);
      const mesh = new Mesh(
        shape.finish(small ? undefined : (p, n, i) => shadeOf(p, n, i, 0.01, 0.09)),
        surface,
      );
      mesh.castShadow = !small;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    cook(
      this.object,
      (s) => {
        addHead(s, who, { live: true, packed: helmet });
        s.bar('cream', [0, -0.05, 0], [0, 0.06, 0], 0.056, 24);
        for (const x of [-EYES, EYES])
          s.put(new Matrix4().makeRotationY(Math.sign(x) * ASIDE).setPosition(x, 0.178, DEEP), () =>
            blob(s, 'white', 0.036, [0, 0, 0], [1, 1.12, 0.38]),
          );
      },
      false,
    );
    if (helmet) {
      const shape = new Shape({ ...looks, white: LOOKS.white, bright: LOOKS.bright }, quality);
      addOpenHelmet(shape);
      const shell = new Mesh(
        shape.finish((p, n, i) => shadeOf(p, n, i, 0.012, 0.16)),
        surface,
      );
      shell.castShadow = shell.receiveShadow = true;
      this.object.add(shell);
    }
    for (const x of [-EYES, EYES]) {
      const socket = new Group();
      socket.position.set(x, 0.178, DEEP);
      socket.rotation.y = Math.sign(x) * ASIDE;
      const eye = new Group();
      cook(eye, (s) => {
        blob(s, 'dark', 0.0205, [0, 0, 0.0105], [1, 1.1, 0.2]);
        blob(s, 'bright', 0.0062, [0.006, 0.009, 0.0142], [1, 1, 0.24]);
      });
      const lid = new Group();
      lid.position.y = 0.0415;
      cook(lid, (s) => blob(s, 'cream', 0.0395, [0, -0.0415, 0], [1, 1.12, 0.46]));
      socket.add(eye, lid);
      this.object.add(socket);
      this.#eyes.push(eye);
      const brow = new Group();
      brow.position.set(x, 0.24, 0.139);
      const side = Math.sign(x);
      cook(brow, (s) =>
        s.pipe(
          'bark',
          [
            [-side * 0.034, -0.004, 0.006],
            [0, 0.007, 0.002],
            [side * 0.038, -0.004, -0.018],
          ],
          0.0078,
          { sides: 10 },
        ),
      );
      this.object.add(brow);
      this.#lids.push(lid);
      this.#brows.push(brow);
    }
    for (const [name, add] of Object.entries(MOUTHS))
      this.#mouths.set(name, cook(this.object, add));
    this.update(0);
  }

  /** What the face does at this moment. */
  update(time: number): void {
    const { up: raised, lean, lid, mouth } = FACES[this.feels];
    const t = time + this.#own * 1.7;
    // The eyes jump from one place to the next, as eyes do, and rest there.
    const beat = Math.floor(t * 0.62);
    const jump = (i: number) => Math.sin(beat * 12.9898 + i * 78.233 + this.#own) * 0.22;
    const { x, y } = this.gaze;
    const [across, high] = [
      Math.max(-1, Math.min(1, x + jump(0))),
      Math.max(-1, Math.min(1, y + jump(1) * 0.6)),
    ];
    // The dark part slides over the ball and turns with it, so that it never stands out of the eye.
    this.#eyes.forEach((eye, i) => {
      // Both look at the same place, though each sits on its own side.
      const side = across - (i === 0 ? -1 : 1) * 0.3;
      // Farther than this it would leave the white of the eye.
      const far = Math.max(1, Math.hypot(side, high));
      const [own, up] = [side / far, high / far];
      const [px, py] = [own * 0.0145, up * 0.0145];
      // As deep as the ball is there, so that it neither sinks into the white nor stands off it.
      const sinks = BALL[2] * (1 - Math.sqrt(1 - (px / BALL[0]) ** 2 - (py / BALL[1]) ** 2));
      eye.position.set(px - own * 0.0021, py - up * 0.0021, 0.0002 * (own * own + up * up) - sinks);
      eye.rotation.set(-up * 0.2, own * 0.2, 0);
    });
    const rest = (t * 0.27) % 1;
    const blink = Math.max(0, 1 - Math.abs(rest - 0.02) / 0.02);
    const closed = Math.max(lid + Math.max(0, -y) * 0.14, blink);
    for (const one of this.#lids) one.scale.set(1, Math.max(0.01, closed), 1);
    for (const [i, one] of this.#brows.entries()) {
      one.position.y = 0.246 + raised + 0.004 * Math.max(0, y);
      one.rotation.z = (i === 0 ? 1 : -1) * lean;
    }
    for (const [name, mesh] of this.#mouths) mesh.visible = name === mouth;
  }
}
