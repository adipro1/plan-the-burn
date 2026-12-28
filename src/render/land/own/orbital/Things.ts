import {
  Group,
  Matrix4,
  Mesh,
  type MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import type { StationEvent } from '../../../../game/company/orbital/state.ts';
import type { GuestKey } from '../../../../data/company/orbital.ts';
import { Build } from '../meet/kit.ts';

/** What floats beside people while something happens. Each is one small mesh. */
export type ThingKey =
  | 'cake'
  | 'guitar'
  | 'tomato'
  | 'screwdriver'
  | 'feather'
  | 'spoon'
  | 'toolbag'
  | 'gnome'
  | 'cards'
  | 'knife'
  | 'photo';

const MAKERS: Readonly<Record<ThingKey, (b: Build) => void>> = {
  cake: (b) => {
    const up = new Matrix4().makeRotationZ(Math.PI / 2);
    b.put(up, () => {
      b.smooth(
        'craft paint',
        [
          [-0.06, 0],
          [-0.06, 0.13],
          [0.03, 0.13],
          [0.05, 0.1],
          [0.05, 0],
        ],
        0x8a5030,
        22,
      );
      b.smooth(
        'craft paint',
        [
          [0.025, 0.134],
          [0.045, 0.13],
          [0.062, 0.1],
          [0.064, 0],
        ],
        0xf7eef0,
        22,
      );
      for (let i = 0; i < 5; i++) {
        const [y, z] = [Math.cos(i * 1.257) * 0.07, Math.sin(i * 1.257) * 0.07];
        b.bar(
          'craft paint',
          [0.06, y, z],
          [0.13, y, z],
          0.008,
          0.008,
          [0x5cc0ff, 0xff8a6a, 0x43d692][i % 3],
          7,
        );
        // Without weight a flame is a small ball.
        b.ball('craft paint', 0.016, [0.147, y, z], 0xffe08a);
      }
    });
  },
  guitar: (b) => {
    b.add(
      'craft paint',
      new SphereGeometry(0.15, 22, 14).scale(1, 0.95, 0.33).translate(0, -0.14, 0),
      0xc07a35,
    );
    b.add(
      'craft paint',
      new SphereGeometry(0.115, 22, 14).scale(1, 0.95, 0.42).translate(0, 0.02, 0),
      0xc07a35,
    );
    b.add('craft paint', new TorusGeometry(0.045, 0.01, 6, 20).translate(0, -0.05, 0.05), 0x3a2416);
    b.add(
      'craft paint',
      new SphereGeometry(0.043, 16, 8).scale(1, 1, 0.1).translate(0, -0.05, 0.05),
      0x1c120c,
    );
    b.box('craft paint', [0.042, 0.46, 0.025], [0, 0.3, 0.03], 0x5d3a20);
    b.box('craft paint', [0.062, 0.1, 0.022], [0, 0.56, 0.025], 0x3a2416);
    b.box('craft paint', [0.1, 0.018, 0.02], [0, -0.2, 0.05], 0x3a2416);
    for (const x of [-0.013, -0.004, 0.005, 0.014])
      b.box('craft paint', [0.002, 0.74, 0.002], [x, 0.17, 0.056], 0xf0efe8);
  },
  tomato: (b) => {
    b.add('craft paint', new SphereGeometry(0.06, 20, 14).scale(1.08, 0.92, 1.08), 0xd8301f);
    for (let i = 0; i < 5; i++)
      b.put(new Matrix4().makeRotationY(i * 1.257), () =>
        b.box('craft paint', [0.05, 0.006, 0.014], [0.024, 0.055, 0], 0x3f8f3c),
      );
    b.bar('craft paint', [0, 0.05, 0], [0.01, 0.085, 0], 0.006, 0.005, 0x3f8f3c, 6);
  },
  screwdriver: (b) => {
    b.bar('craft paint', [0, -0.14, 0], [0, -0.02, 0], 0.024, 0.02, 0xd8432f, 10);
    b.bar('craft paint', [0, -0.02, 0], [0, 0.17, 0], 0.007, 0.007, 0xc9ced6, 8);
  },
  feather: (b) => {
    b.bar('craft paint', [0, -0.13, 0], [0.03, 0.14, 0], 0.004, 0.002, 0xf7f4ea, 5);
    for (let i = 0; i < 12; i++)
      for (const side of [-1, 1])
        b.put(
          new Matrix4()
            .makeTranslation(0.004 + i * 0.0021, -0.07 + i * 0.0175, 0)
            .multiply(new Matrix4().makeRotationZ(side * -0.7)),
          () =>
            b.box(
              'craft paint',
              [0.05 * Math.sin(((i + 2) / 14) * Math.PI) + 0.012, 0.011, 0.002],
              [side * 0.02, 0, 0],
              0xfaf8f2,
            ),
        );
  },
  spoon: (b) => {
    b.bar('craft paint', [0, -0.1, 0], [0, 0.05, 0], 0.006, 0.005, 0xc9ced6, 6);
    b.add(
      'craft paint',
      new SphereGeometry(0.026, 14, 10).scale(1, 1.4, 0.35).translate(0, 0.08, 0),
      0xd5dae2,
    );
  },
  toolbag: (b) => {
    b.box('craft paint', [0.32, 0.2, 0.17], [0, 0, 0], 0xf2a81d);
    b.box('craft paint', [0.33, 0.045, 0.18], [0, 0.06, 0], 0x2b3440);
    b.bar('craft paint', [-0.08, 0.1, 0], [0.08, 0.1, 0], 0.014, 0.014, 0x2b3440, 8);
  },
  gnome: (b) => {
    const up = new Matrix4().makeRotationZ(Math.PI / 2);
    b.put(up, () => {
      b.smooth(
        'craft paint',
        [
          [-0.16, 0],
          [-0.16, 0.085],
          [-0.03, 0.08],
          [0.02, 0.05],
        ],
        0x2f6fb3,
        18,
      );
      b.smooth(
        'craft paint',
        [
          [0.1, 0.066],
          [0.16, 0.045],
          [0.25, 0.004],
        ],
        0xd8301f,
        18,
      );
    });
    b.ball('craft paint', 0.058, [0, 0.065, 0], 0xf0b98d);
    b.add(
      'craft paint',
      new SphereGeometry(0.052, 14, 10).scale(1, 1.3, 0.7).translate(0, 0.0, 0.045),
      0xf4f1e8,
    );
    b.ball('craft paint', 0.014, [0, 0.065, 0.06], 0xe08a6a);
    for (const x of [-0.04, 0.04])
      b.box('craft paint', [0.05, 0.035, 0.09], [x, -0.17, 0.02], 0x3a2416);
  },
  cards: (b) => {
    for (let i = 0; i < 7; i++)
      b.put(
        new Matrix4()
          .makeTranslation(
            Math.sin(i * 2.4) * 0.17,
            Math.cos(i * 1.7) * 0.15,
            Math.sin(i * 4) * 0.08,
          )
          .multiply(new Matrix4().makeRotationZ(i * 1.3)),
        () => {
          b.box('craft paint', [0.062, 0.088, 0.003], [0, 0, 0], 0xf7f5ef);
          b.box('craft paint', [0.02, 0.02, 0.005], [0, 0, 0], i % 2 ? 0xd8301f : 0x1a1a20);
        },
      );
  },
  knife: (b) => {
    b.box('craft paint', [0.018, 0.1, 0.012], [0, -0.06, 0], 0x5d3a20);
    b.box('craft paint', [0.02, 0.13, 0.003], [0, 0.055, 0], 0xd5dae2);
  },
  photo: (b) => {
    b.box('craft paint', [0.16, 0.2, 0.012], [0, 0, 0], 0x8a5a34);
    b.box('craft paint', [0.12, 0.16, 0.014], [0, 0, 0], 0xe8dcc4);
    b.ball('craft paint', 0.03, [0, 0.02, 0.004], 0xd9a075, 1);
    b.box('craft paint', [0.08, 0.05, 0.02], [0, -0.045, 0], 0x7a3f52);
  },
};
export const THINGS_OF: Partial<Record<StationEvent['key'], ThingKey>> = {
  hiss: 'feather',
  birthday: 'cake',
  screwdriver: 'screwdriver',
  tomatoes: 'tomato',
  guitar: 'guitar',
  quarrel: 'spoon',
};
export const LUGGAGE: Partial<Record<GuestKey, ThingKey>> = {
  buttons: 'photo',
  critic: 'knife',
  gambler: 'cards',
};
export function buildThing(key: ThingKey, material: MeshStandardMaterial): Group {
  const b = new Build();
  MAKERS[key](b);
  const group = b.done({ material: () => material });
  for (const one of group.children)
    if (one instanceof Mesh) one.castShadow = one.receiveShadow = false;
  return group;
}
