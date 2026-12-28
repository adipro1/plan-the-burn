import { Group, type MeshStandardMaterial, type Object3D } from 'three';
import type { CapsuleDesign } from '../../../../game/company/rocket/capsule.ts';
import { Yard } from '../../../moon/craft.ts';
import type { RocketModel } from '../../../rocket/buildRocket.ts';
import type { Livery } from '../../../rocket/looks.ts';
import { type CapsuleSize, type CrewCapsule, buildCrewCapsule, towerTop } from './Capsule.ts';

/** How far the rim of the shield stands over the foot of the ring, m. */
export const ringHigh = ({ low, size }: CrewCapsule): number => low + 0.2 * size.r - 0.02;

/** The ring between the rocket, which is so wide, and the capsule. */
export function buildRing(yard: Yard, { r }: CapsuleSize, low: number, wide: number): Group {
  return yard.make((s) => {
    // Up to the wall of the service part, so that no engine can be seen.
    const top = low - 0.72 * r;
    s.lathe(
      'paint',
      [
        [wide, 0],
        [wide + 0.01, 0.04],
        [r * 0.97, top - 0.05],
        [r * 0.97, top],
      ],
      { every: 0.12, around: 4, bevel: 0.01 },
    );
    s.bolts(40, r * 0.972, top - 0.04, 0.012, true);
    s.lathe(
      'accent',
      [
        [r * 0.974, top - 0.16],
        [r * 0.98, top - 0.155],
        [r * 0.98, top - 0.09],
        [r * 0.974, top - 0.085],
      ],
      { bevel: 0.003 },
    );
  });
}

/** The crew capsule on an own rocket, in the place of its nose. */
export class CrewTop {
  /** From the foot of the ring to the point of the escape rocket, or to the lid, m. */
  readonly high: number;
  readonly #group = new Group();
  readonly #craft: CrewCapsule;
  readonly #away: { readonly from: Object3D; readonly part: Object3D }[] = [];

  constructor(
    rocket: RocketModel,
    surface: MeshStandardMaterial,
    livery: Livery,
    design: CapsuleDesign,
    wide: number,
  ) {
    const yard = new Yard(surface, livery);
    const craft = buildCrewCapsule(yard, design);
    this.#craft = craft;
    const { size, body } = craft;
    body.position.y = ringHigh(craft);
    // The hatch looks at the tower.
    body.rotation.y = Math.PI * 0.75;
    this.high = body.position.y + (design.escape ? towerTop(size) : size.lid);
    this.#group.add(buildRing(yard, size, craft.low, wide), body);
    const [load, foot] = [rocket.pieces.get('load'), rocket.pieces.get('fairing-a')];
    for (const key of ['fairing-a', 'fairing-b', 'load', 'nose']) {
      const from = rocket.pieces.get(key)?.group;
      for (const part of from?.children.slice() ?? []) {
        if (!from) continue;
        this.#away.push({ from, part });
        part.removeFromParent();
      }
    }
    if (load) {
      load.group.add(this.#group);
      this.#group.position.y = (foot?.home.y ?? load.home.y) - load.home.y;
    }
    this.set(-1, 0, 0);
  }

  /**
   * `since` the escape rocket has left, s, how far the capsule has drifted off, m, and how far its
   * solar cells are open, 0 to 1.
   */
  set(since: number, off: number, open: number): void {
    const { body, tower, wings } = this.#craft;
    const s = Math.max(0, since);
    tower.visible = s < 6;
    tower.position.set(0.7 * s, 5 * s + 5 * s * s, 0);
    tower.rotation.z = -0.12 * s;
    body.position.y = ringHigh(this.#craft) + off;
    wings.visible = open > 0.01;
    wings.scale.x = 0.05 + 0.95 * open;
  }

  /** The rocket gets its nose back. */
  dispose(): void {
    this.#group.traverse((part) => {
      const { geometry } = part as { geometry?: { dispose(): void } };
      geometry?.dispose();
    });
    this.#group.removeFromParent();
    for (const { from, part } of this.#away) from.add(part);
  }
}
