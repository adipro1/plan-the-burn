import { BoxGeometry, CylinderGeometry } from 'three';
import { Kit } from '../Kit.ts';
import type { YardView } from './place.ts';

/** The twin of the rover, by its drawing. It looks along +x and stands on y = 0. Lengths in m. */
type Design = NonNullable<YardView['twin']>;

const SIZE = { small: 0.66, large: 1.08 } as const;
/** Where its wheels are before it is scaled, and how large they are. */
const WHEEL = { r: 0.29, soft: 0.36, hard: 0.2, out: 0.86, along: [-1.02, 0, 1.02] } as const;
const DECK = 0.98;

export const scaleOf = ({ size }: Design): number => SIZE[size];
export const wheelOf = (design: Design) => {
  const size = scaleOf(design);
  return {
    r: WHEEL.r * size,
    wide: WHEEL[design.wheels] * size,
    out: WHEEL.out * size,
    along: WHEEL.along.map((x) => x * size),
  };
};

/** Everything but the wheels and the head. */
export function bodyKit(design: Design): Kit {
  const { power } = design;
  const kit = new Kit().at(0, 0, 0, scaleOf(design));
  kit
    .box([0, 0.56, 0], [1.7, 0.42, 1.1], 'white')
    .box([0, 0.5, 0], [1.5, 0.08, 0.94], 'sheet')
    .box([0, DECK, 0], [1.84, 0.05, 1.22], 'gloss')
    .box([0.86, 0.66, 0], [0.03, 0.18, 0.8], 'foil');
  for (const side of [-1, 1]) {
    kit.box([-0.05, 0.8, side * 0.555], [1.3, 0.07, 0.02], 'foil');
    // Its long legs, one joint in the middle and one between the wheels behind.
    const z = side * 0.72;
    kit
      .beam([0.12, 0.72, z], [1.02, 0.32, z], 0.09, 'steel')
      .beam([0.12, 0.72, z], [-0.52, 0.46, z], 0.09, 'steel')
      .beam([-0.52, 0.46, z], [-1.02, 0.32, z], 0.08, 'steel')
      .beam([-0.52, 0.46, z], [0, 0.32, z], 0.08, 'steel')
      .ball([0.12, 0.72, z], 0.1, 'dark', { sides: 8 });
  }
  if (power === 'sun') {
    // Wings of dark cells to both sides.
    for (const side of [-1, 1]) {
      kit.box([-0.18, DECK + 0.08, side * 0.62], [1.5, 0.04, 1.12], 'cell');
      for (const x of [-0.9, -0.42, 0.06, 0.55])
        kit.box([x, DECK + 0.1, side * 0.62], [0.03, 0.03, 1.12], 'steel');
      kit.box([-0.18, DECK + 0.1, side * 1.17], [1.52, 0.03, 0.04], 'steel');
    }
  } else {
    // The warm battery, with fins, leaning out at the back.
    kit.add(
      () => new CylinderGeometry(0.2, 0.2, 0.72, 12).rotateZ(0.95).translate(-1.12, 1.02, 0),
      'dark',
    );
    for (let k = 0; k < 6; k++)
      kit.add(
        () =>
          new BoxGeometry(0.04, 0.68, 0.66)
            .rotateY((k * Math.PI) / 6)
            .rotateZ(0.95)
            .translate(-1.12, 1.02, 0),
        'sheet',
      );
    kit.box([-0.3, DECK + 0.05, 0.3], [0.44, 0.13, 0.36], 'foil');
    kit.box([-0.35, DECK + 0.05, -0.32], [0.3, 0.1, 0.3], 'sheet');
  }
  // The plate that would talk to the Earth, and the post for the eyes.
  kit
    .tube([-0.62, DECK + 0.05, 0.36], 0.03, 0.42, 'steel', { sides: 6 })
    .dish([-0.62, DECK + 0.45, 0.36], 0.26, 0.5)
    .tube([0.66, DECK, -0.3], 0.05, 0.84, 'white', { sides: 8 });
  // The arm lies folded over its chest.
  return kit
    .beam([0.9, 0.78, 0.4], [1.36, 0.94, 0.4], 0.09, 'white', 8)
    .beam([1.36, 0.94, 0.4], [1.3, 0.62, -0.24], 0.075, 'white', 8)
    .ball([1.36, 0.94, 0.4], 0.075, 'dark', { sides: 8 })
    .tube([1.29, 0.6, -0.28], 0.11, 0.24, 'dark', { lying: 'z', sides: 10 });
}

/** Two eyes on a post. It turns around its own middle. */
export function headKit(design: Design): Kit {
  const kit = new Kit().at(0, 0, 0, scaleOf(design));
  kit
    .box([0.02, 0, 0], [0.22, 0.24, 0.56], 'gloss')
    .box([0.02, 0.24, 0], [0.26, 0.04, 0.6], 'foil');
  for (const z of [-0.18, 0.18])
    kit.add(
      () =>
        new CylinderGeometry(0.08, 0.08, 0.06, 12).rotateZ(Math.PI / 2).translate(0.15, 0.12, z),
      'black',
    );
  return kit;
}
export const headAt = (design: Design) => {
  const size = scaleOf(design);
  return [0.66 * size, 1.82 * size, -0.3 * size] as const;
};

/** One wheel around its own axle, which lies along z. The spokes show that it turns. */
export function wheelKit(design: Design): Kit {
  const { r, wide } = wheelOf(design);
  const kit = new Kit();
  const soft = design.wheels === 'soft';
  kit.add(
    () => new CylinderGeometry(r, r, wide, 20, 1, true).rotateX(Math.PI / 2),
    soft ? 'sheet' : 'dark',
  );
  for (const side of [-1, 1])
    kit.add(
      () =>
        new CylinderGeometry(r * 0.94, r * 0.94, 0.01, 20)
          .rotateX(Math.PI / 2)
          .translate(0, 0, side * wide * 0.36),
      'black',
    );
  const bars = soft ? 5 : 3;
  for (let k = 0; k < bars; k++)
    kit.add(
      () => new BoxGeometry(r * 1.86, r * 0.15, wide * 0.8).rotateZ((k * Math.PI) / bars),
      soft ? 'steel' : 'sheet',
    );
  // Hard wheels have teeth, soft ones a net of wire.
  const teeth = soft ? 10 : 16;
  for (let k = 0; k < teeth; k++)
    kit.add(
      () =>
        new BoxGeometry(r * 0.09, r * 0.12, wide * 1.02)
          .translate(0, r, 0)
          .rotateZ((k * Math.PI * 2) / teeth),
      soft ? 'steel' : 'black',
    );
  return kit;
}
