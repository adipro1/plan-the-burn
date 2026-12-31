import { Group, Mesh } from 'three';
import { COAST, TRAINING } from '../../data/land.ts';
import { Kit, standing } from './Kit.ts';
import type { World } from './World.ts';
import { jib } from './Works.ts';
import { coastKit } from './own/comeback/Places.ts';
import { TrainingCentre } from './training/TrainingCentre.ts';
import type { Yard } from './yard/Yard.ts';
import { type YardView, yardNeeds } from './yard/place.ts';

/** What chapter 3 adds to the land. */
export interface LaterView {
  /** The picture of the training centre: 1 to 3 while it is built, 0 when it is done. */
  readonly centre: number | null;
  /** Whether somebody sits in the centrifuge, and in the simulator. */
  readonly spinning: boolean;
  readonly flying: boolean;
  /** The round field where first stages land. */
  readonly field: 'site' | 'done' | null;
  /** How many stones stand on the headland. */
  readonly stones: number;
  /** Chapter 4: the yard of red sand behind the hermit's hedge. */
  readonly yard: YardView | null;
}

/** The first stone, alone on the grass by the sea, and the way to the next one, m. */
const STONES = [286, -196] as const;
const APART = 3.6;
const REACH = 24;

/** Whether a plant stands in the way of any of it. */
export const roomFor =
  ({ centre, field, stones, yard }: LaterView) =>
  (x: number, z: number, wide: number): boolean =>
    (centre !== null &&
      Math.abs(x - TRAINING[0]) < 32 + wide &&
      z - TRAINING[1] > -23 - wide &&
      z - TRAINING[1] < 25 + wide) ||
    // The drive to the road.
    (centre !== null && x > 106 - wide && x < 122 && Math.abs(z - DRIVE) < 3.4 + wide) ||
    (field !== null && Math.hypot(x - COAST[0], z - COAST[1]) < REACH + wide) ||
    (stones > 0 && Math.abs(x - STONES[0]) < 7 + wide && Math.abs(z - STONES[1]) < 4 + wide) ||
    (yard !== null && yardNeeds(x, z, wide));

/** Where the drive of the centre leaves the road to the pad, m to the south. */
const DRIVE = -74;

/** Everything of it is made before it is first shown, and only things that change are made again. */
export class Later {
  readonly group = new Group();
  changed = false;
  readonly #centre = new TrainingCentre();
  readonly #place = new Group();
  readonly #field = new Group();
  readonly #stones = new Group();
  readonly #jib = jib().mesh('field crane');
  #shown = '';
  readonly #heightAt: World['heightAt'];
  #yard: Yard | null = null;
  #yardLoads = false;
  #yardView: YardView | null = null;

  constructor({ heightAt }: Pick<World, 'heightAt'>) {
    this.#heightAt = heightAt;
    this.group.name = 'chapter 3';
    const [x, z] = TRAINING;
    // The ground falls a little, so it stands on a bed of gravel as high as its highest corner.
    const high = Math.max(
      ...[-29, 0, 29].flatMap((a) => [-20, 20].map((b) => heightAt(x + a, z + b))),
    );
    this.#place.position.set(x, high + 0.05, z);
    const bed = new Kit().box([0, -2, 0], [61, 1.98, 43], 'gravel');
    const west = 108 - x;
    bed.box([(west - 30) / 2, -2, DRIVE - z], [-30 - west + 0.4, 1.99, 5.4], 'gravel');
    this.#place.add(standing(bed.shape(), 'training bed'), this.#centre.group);
    this.#field.name = 'landing field on the land';
    this.#field.position.set(COAST[0], heightAt(...COAST), COAST[1]);
    this.#stones.position.set(STONES[0], heightAt(...STONES), STONES[1]);
    this.#jib.position.set(-12, 0, -6);
    this.#jib.castShadow = false;
    for (const thing of [this.#place, this.#field, this.#stones]) thing.visible = false;
    this.group.add(this.#place, this.#field, this.#stones);
    // So that its paints are known before anybody sees it.
    this.#centre.show(0);
  }

  show(view: LaterView): void {
    const { centre, spinning, flying, field, stones } = view;
    this.#centre.spinning = spinning;
    this.#centre.flying = flying;
    this.#showYard(view.yard);
    const wanted = JSON.stringify([centre, field, stones]);
    if (wanted === this.#shown) return;
    this.#shown = wanted;
    this.changed = true;
    this.#place.visible = centre !== null;
    if (centre !== null) this.#centre.show(centre);
    this.#field.visible = field !== null;
    clear(this.#field);
    if (field === 'done') this.#field.add(standing(coastKit().shape(), 'landing field'));
    else if (field === 'site')
      this.#field.add(standing(fieldSite().shape(), 'landing field site'), this.#jib);
    this.#stones.visible = stones > 0;
    clear(this.#stones);
    if (stones > 0) this.#stones.add(standing(stoneKit(stones).shape(), 'stones'));
  }

  /** Only chapter 4 needs it, so it is fetched when there is something to see of it. */
  #showYard(view: YardView | null): void {
    this.#yardView = view;
    const yard = this.#yard;
    if (yard) {
      if (yard.group.visible !== (view !== null)) this.changed = true;
      yard.group.visible = view !== null;
      if (view) yard.show(view);
    } else if (view && !this.#yardLoads) {
      this.#yardLoads = true;
      import('./yard/Yard.ts')
        .then(async (made) => {
          const one = new made.Yard({ heightAt: this.#heightAt });
          one.show(this.#yardView ?? view);
          await this.prepare(one.group);
          this.#yard = one;
          this.group.add(one.group);
          this.#showYard(this.#yardView);
          this.changed = true;
        })
        .catch((error: unknown) => {
          console.error(error);
          this.#yardLoads = false;
        });
    }
  }
  /** Gets the graphics chip ready for something new before it is seen. The stage knows how. */
  prepare: (thing: Group) => Promise<unknown> = () => Promise.resolve();

  move(seconds: number, time: number): void {
    const yard = this.#yard;
    if (yard?.group.visible) {
      yard.move(seconds);
      if (yard.changed) {
        yard.changed = false;
        this.changed = true;
      }
    }
    if (this.#place.visible) {
      this.#centre.move(seconds);
      if (this.#centre.changed) {
        this.#centre.changed = false;
        this.changed = true;
      }
    }
    if (this.#field.visible) this.#jib.rotation.y = 0.4 + 1.3 * Math.sin(time * 0.08);
  }
}

function clear(group: Group): void {
  for (const part of group.children.slice()) {
    part.removeFromParent();
    if (part instanceof Mesh && part.name !== 'field crane') part.geometry.dispose();
  }
}

/** A ring of gravel, half of it under concrete already. */
function fieldSite(): Kit {
  const kit = new Kit();
  kit.tube([0, -1.2, 0], 20.6, 1.34, 'gravel', { sides: 48 });
  kit.box([-7, 0.14, 0], [13, 0.2, 26], 'concrete').box([7, 0.14, 0], [13, 0.1, 26], 'stone');
  for (let i = 0; i < 7; i++) kit.box([7, 0.24, -11 + i * 3.7], [12.6, 0.06, 0.08], 'steel');
  for (let i = 0; i < 4; i++) kit.box([1.2 + i * 3.8, 0.28, 0], [0.08, 0.06, 25], 'steel');
  kit
    .container([-26, 0, 8], 'orange')
    .crate([-25, 0, -6], [2, 1.4, 2])
    .barrel([-23, 0, -8], 'blue');
  return kit;
}

/** One stone for everybody who did not come back: a round top, a star, and flowers. */
function stoneKit(count: number): Kit {
  const kit = new Kit();
  kit.box([(count - 1) * APART * -0.5, -0.6, 1.6], [count * APART + 3, 0.68, 5.6], 'gravel');
  for (let i = 0; i < count; i++) {
    kit.at(-i * APART, 0);
    kit.box([0, 0, 0], [1.9, 0.34, 1], 'concrete').box([0, 0.3, 0], [1.4, 1.35, 0.42], 'stone');
    kit.tube([0, 1.64, -0.21], 0.7, 0.42, 'stone', { lying: 'z', sides: 28 });
    kit.ball([0, 1.55, 0.21], 0.2, 'foil', { flat: 0.3, sides: 6 });
    for (let k = 0; k < 5; k++) {
      const x = -0.7 + k * 0.34;
      kit.ball([x, 0.44, 0.62 + 0.1 * (k % 2)], 0.13, k % 2 ? 'white' : 'red', { sides: 6 });
      kit.ball([x + 0.1, 0.32, 0.7], 0.14, 'leaf', { sides: 6 });
    }
  }
  return kit.at(0, 0);
}
