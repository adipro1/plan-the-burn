import { Color, Group, Matrix4, type Texture, type Vector3 } from 'three';
import type { MarsKind } from '../../../data/company/mars.ts';
import type { Yard } from '../../moon/craft.ts';
import type { Look } from '../../rocket/looks.ts';
import type { Corner, Shape } from '../../rocket/Shape.ts';
import { Jet } from '../Jet.ts';

/**
 * The craft on their long way. All fly along +x and have their middle at 0. Lengths in m. The
 * orbiter turns its engine forward to brake.
 */
export interface Voyager {
  readonly object: Group;
  /** Half its largest size, for the shadow, and how far away the cameras stay. */
  readonly size: number;
  readonly far: number;
  /** The plate that talks to the Earth. */
  readonly dish: Group;
  /** Turns the cells towards the Sun. `sun` as the craft sees it. */
  face(sun: Vector3): void;
  /** The big engine, 0 to 1. */
  fire(power: number, time: number): void;
  dispose(): void;
}

/** Cells are dark glass that shows what is around them. The blue of the rockets is paint. */
export const CELLS: { readonly blue: Look } = {
  blue: {
    color: new Color(0x203d72),
    rough: 0.28,
    metal: 0.35,
    skin: 0,
    fold: 0,
    tubes: 0,
    wear: 0.25,
  },
};

const down = (outline: readonly Corner[]): Corner[] => outline.toReversed();
/** A lathe that lies along the flight, so that its upper end looks ahead. */
const AHEAD = new Matrix4().makeRotationZ(-Math.PI / 2);

const ball = (r: number): Corner[] =>
  Array.from({ length: 17 }, (_, i): Corner => {
    const a = (i / 16) * Math.PI - Math.PI / 2;
    return [Math.max(0, Math.cos(a) * r), Math.sin(a) * r];
  });

/** One panel of cells, flat in x and z, with its middle at 0. */
function panel(s: Shape, wide: number, long: number): void {
  s.box('dark', [0, 0, 0], [wide, 0.035, long], 0.008);
  s.box('silver', [0, -0.02, 0], [wide * 0.97, 0.012, long * 0.97], 0.003);
  const [columns, rows] = [Math.round(wide / 0.28), Math.round(long / 0.28)];
  const [w, l] = [(wide - 0.08) / columns, (long - 0.08) / rows];
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++)
      s.box(
        'blue',
        [-wide / 2 + 0.04 + w * (i + 0.5), 0.02, -long / 2 + 0.04 + l * (j + 0.5)],
        [w - 0.018, 0.012, l - 0.018],
        0.002,
      );
}

/** Two wings that catch the Sun, each of some panels on an arm. */
function wings(s: Shape, from: number, wide: number, long: number, panels: number): void {
  for (const side of [-1, 1]) {
    s.bar('dull', [0, 0, side * (from - 0.1)], [0, 0, side * (from + 0.42)], 0.05, 16);
    s.bar('dark', [0, 0, side * from], [0, 0, side * (from + 0.1)], 0.1, 20);
    for (const x of [-1, 1])
      s.bar(
        'dull',
        [0, 0, side * (from + 0.12)],
        [x * wide * 0.36, 0, side * (from + 0.46)],
        0.024,
        10,
      );
    for (let i = 0; i < panels; i++)
      s.at(0, 0, side * (from + 0.46 + (long + 0.05) * (i + 0.5)), () => {
        panel(s, wide, long);
      });
  }
}

function dishOf(yard: Yard, r: number): Group {
  return yard.make((s) => {
    const bowl = Array.from({ length: 10 }, (_, i): Corner => {
      const t = (i / 9) * r;
      return [t, (t * t) / (r * 3.1)];
    });
    s.lathe('white', down(bowl).concat(bowl.map(([x, y]): Corner => [x, y - 0.03])), {
      sides: 64,
      bevel: 0.003,
    });
    // The small mirror in front, on three legs.
    for (const turn of [0, 2.094, 4.189])
      s.turned(turn, () => {
        s.bar('dull', [0, (r * 0.62) / 3.1 + 0.02, r * 0.62], [0, r * 0.62, 0.06], 0.016, 8);
      });
    s.at(0, r * 0.62, 0, () => {
      s.lathe('silver', [
        [0, -0.05],
        [r * 0.13, 0],
        [r * 0.13, 0.03],
        [0, 0.04],
      ]);
    });
    s.bar('foil', [0, 0.02, 0], [0, 0.2, 0], r * 0.07, 18);
    s.bar('dark', [0, -0.03, 0], [0, -0.22, 0], r * 0.16, 20);
  }, 0.014);
}

/** The flame of an engine that looks back. */
function engine(object: Group, noise: Texture, r: number, x: number) {
  const jet = new Jet(noise, r, 0.31, true);
  jet.mesh.position.set(x, 0, 0);
  // It looks down by itself, and here down is behind.
  jet.mesh.rotation.z = -Math.PI / 2;
  object.add(jet.mesh);
  return {
    fire: (power: number, time: number) => jet.set(power, time, -1e9),
    dispose: () => {
      jet.mesh.geometry.dispose();
      jet.mesh.material.dispose();
    },
  };
}

function buildOrbiter(yard: Yard, noise: Texture): Voyager {
  const object = new Group();
  object.add(
    yard.make((s) => {
      s.box('foil', [0, 0, 0], [1.7, 1.35, 1.35], 0.05);
      // Frames, radiators and boxes over the foil.
      for (const x of [-0.84, 0.84]) {
        for (const y of [-0.66, 0.66]) s.box('dull', [x, y, 0], [0.07, 0.07, 1.4], 0.01);
        for (const z of [-0.66, 0.66]) s.box('dull', [x, 0, z], [0.07, 1.4, 0.07], 0.01);
      }
      for (const z of [-1, 1]) {
        s.box('white', [0.05, 0.08, z * 0.692], [1.1, 0.8, 0.02], 0.006);
        s.box('accent', [0.05, 0.6, z * 0.69], [1.5, 0.07, 0.016], 0.004);
      }
      s.box('dark', [0.35, 0.72, 0.38], [0.42, 0.14, 0.3], 0.015);
      s.box('silver', [-0.4, 0.72, -0.36], [0.5, 0.12, 0.34], 0.015);
      // The tank looks out behind, and the engine sits in it.
      s.put(AHEAD, () => {
        s.at(0, -0.9, 0, () => {
          s.lathe('silver', ball(0.52));
        });
        s.lathe(
          'dull',
          [
            [0.5, -1.02],
            [0.56, -1.0],
            [0.56, -0.88],
            [0.5, -0.86],
          ],
          { sides: 40 },
        );
        s.lathe('bell', [
          [0.3, -1.98],
          [0.27, -1.82],
          [0.19, -1.6],
          [0.09, -1.45],
          [0.1, -1.36],
          [0, -1.34],
        ]);
        s.lathe(
          'inside',
          down([
            [0.29, -1.975],
            [0.255, -1.82],
            [0.17, -1.6],
            [0.07, -1.45],
            [0, -1.42],
          ]),
        );
        s.ring(4, 0.62, -1.02, () => {
          s.lathe('bell', [
            [0.06, -0.12],
            [0.03, 0],
            [0, 0],
          ]);
        });
      });
      // The big camera and two small ones look down at the ground.
      s.bar('white', [0.42, -0.62, 0.16], [0.42, -1.24, 0.16], 0.24, 36);
      s.bar('accent', [0.42, -1.12, 0.16], [0.42, -1.18, 0.16], 0.246, 36);
      s.bar('dark', [0.42, -1.236, 0.16], [0.42, -1.25, 0.16], 0.215, 36);
      s.bar('glass', [0.42, -1.246, 0.16], [0.42, -1.256, 0.16], 0.18, 32);
      for (const x of [-0.25, -0.55]) {
        s.box('dull', [x, -0.76, -0.2], [0.2, 0.2, 0.24], 0.015);
        s.bar('dark', [x, -0.84, -0.2], [x, -0.96, -0.2], 0.075, 20);
        s.bar('glass', [x, -0.95, -0.2], [x, -0.966, -0.2], 0.058, 18);
      }
      // A long arm for the magnetometer.
      s.bar('dull', [-0.5, 0.7, 0.4], [-2.1, 1.7, 0.9], 0.022, 10);
      s.box('white', [-2.13, 1.72, 0.91], [0.2, 0.1, 0.1], 0.015);
    }, 0.016),
  );
  const cells = yard.make((s) => {
    wings(s, 0.72, 1.45, 1.5, 3);
  }, 0.016);
  object.add(cells);
  const dish = dishOf(yard, 1.05);
  dish.position.set(0.1, 0.98, 0);
  object.add(dish);
  return {
    object,
    size: 6.2,
    far: 6.2,
    dish,
    face: ({ x, y }) => {
      cells.rotation.z = Math.atan2(-x, y);
    },
    ...engine(object, noise, 0.27, -1.96),
  };
}

/** A lander packed in its shell, behind the ring that brings it to Mars. */
function buildPacked(yard: Yard, noise: Texture, wide: number): Voyager {
  const object = new Group();
  const k = wide / 2.25;
  object.add(
    yard.make((s) => {
      s.put(AHEAD, () => {
        s.scaled(k, () => {
          s.lathe(
            'shield',
            [
              [2.25, 0.35],
              [2.23, 0.42],
              [2.16, 0.49],
              [1.05, 0.96],
              [0.6, 1.07],
              [0.3, 1.112],
              [0, 1.125],
            ],
            { sides: 90 },
          );
          s.lathe(
            'lining',
            [
              [0, -2.35],
              [1.02, -2.35],
              [1.2, -1.95],
              [2.02, -1.1],
              [2.2, 0.22],
              [2.25, 0.32],
              [2.23, 0.37],
            ],
            { sides: 80 },
          );
          s.lathe('accent', [
            [2.09, -0.62],
            [2.14, -0.38],
            [2.13, -0.38],
          ]);
          // The ring: cells that look back to the Sun, and tanks between them.
          s.lathe(
            'dull',
            [
              [0.9, -2.72],
              [2.02, -2.72],
              [2.02, -2.36],
              [0.9, -2.36],
            ],
            { sides: 60 },
          );
          s.lathe(
            'silver',
            [
              [0, -2.6],
              [0.9, -2.6],
              [0.9, -2.5],
              [0, -2.5],
            ],
            { sides: 40 },
          );
          s.ring(10, 1.47, -2.735, () => {
            s.box('dark', [0, 0, 0], [0.82, 0.03, 0.96], 0.006);
            for (let i = 0; i < 3; i++)
              for (let j = 0; j < 4; j++)
                s.box(
                  'blue',
                  [-0.25 + i * 0.25, -0.018, -0.35 + j * 0.235],
                  [0.22, 0.012, 0.21],
                  0.002,
                );
          });
          s.ring(8, 2.05, -2.54, () => {
            s.box('foil', [0, 0, 0.03], [0.5, 0.26, 0.1], 0.02);
          });
          // The engine for the push beside the Earth.
          s.lathe('bell', [
            [0.2, -3.03],
            [0.16, -2.84],
            [0.07, -2.68],
            [0.1, -2.6],
            [0, -2.58],
          ]);
          s.lathe(
            'inside',
            down([
              [0.19, -3.027],
              [0.145, -2.84],
              [0.05, -2.7],
              [0, -2.68],
            ]),
          );
          for (const turn of [0.4, 3.54])
            s.turned(turn, () => {
              s.at(0, -2.54, 2.16, () => {
                s.box('dark', [0, 0, 0], [0.2, 0.2, 0.12], 0.015);
                for (const y of [-0.12, 0.12]) s.bar('bell', [0, y / 2, 0], [0, y, 0.1], 0.05, 14);
              });
            });
        });
      });
    }, 0.02),
  );
  const dish = new Group();
  object.add(dish);
  return {
    object,
    size: wide * 1.35,
    far: wide * 3,
    dish,
    // Its cells sit on the ring and look back to the Sun all the time.
    face: () => undefined,
    ...engine(object, noise, 0.17 * k, -3.02 * k),
  };
}

/** What the player has sent, as it looks between the planets. */
export const buildVoyager = (yard: Yard, noise: Texture, kind: MarsKind): Voyager =>
  kind === 'orbiter'
    ? buildOrbiter(yard, noise)
    : buildPacked(yard, noise, kind === 'rover' ? 2.25 : 1.35);
