import { Group, Mesh, type Object3D } from 'three';
import { LAND } from '../../data/land.ts';
import { cutOut } from './cutOut.ts';

/** The barrier at the gate, as `land/buildings.py` has made it: its place, its hinge, its rest. */
const ROW = 62.8;
const HINGE = [6.6, 1.05] as const;
const REST = 0.75;
/** So much longer it is than in the model, so that its rest stands between the two lanes. */
const LONGER = 1.13;
/** Up, in radians, and the time that it takes, s. */
const UP = 1.42;
const SECONDS = 1.7;

/** The barrier beside the gatehouse. It opens for whoever drives in and closes behind them. */
export class Barrier {
  readonly group = new Group();
  readonly #arm = new Group();
  /** From 0, closed, to 1. */
  #open = 0;
  /** Whatever moves, for its shadow. */
  readonly parts: Mesh[] = [];

  /** Takes the arm and its rest out of the merged yard. */
  constructor(yard: Object3D) {
    const all = (low: number, high: number) =>
      cutOut(
        yard,
        ({ x, y, z }) =>
          Math.abs(z - ROW) < 0.12 &&
          x > 0.5 &&
          x < HINGE[0] + 0.05 &&
          y > LAND.level + low &&
          y < LAND.level + high,
      );
    const rest = new Group();
    rest.add(
      cutOut(
        yard,
        ({ x, y, z }) =>
          Math.abs(z - ROW) < 0.12 && Math.abs(x - REST) < 0.1 && y < LAND.level + 1.145,
      ),
    );
    const arm = all(0.95, 1.4);
    const [x, y] = [HINGE[0], LAND.level + HINGE[1]];
    arm.position.set(-x, -y, -ROW);
    this.#arm.add(arm);
    this.#arm.position.set(x, y, ROW);
    this.#arm.scale.x = LONGER;
    rest.position.x = x - x * LONGER;
    rest.scale.x = LONGER;
    this.group.add(this.#arm, rest);
    this.group.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.name = 'barrier';
      // Its shadow is a flat copy, as for everything that moves.
      part.castShadow = false;
      this.parts.push(part as Mesh);
    });
  }

  get isOpen(): boolean {
    return this.#open > 0.95;
  }

  update(open: boolean, seconds: number): void {
    const wanted = open ? 1 : 0;
    const step = seconds / SECONDS;
    this.#open += Math.max(-step, Math.min(step, wanted - this.#open));
    const soft = this.#open * this.#open * (3 - 2 * this.#open);
    this.#arm.rotation.z = -UP * soft;
    this.group.updateMatrixWorld();
  }
}
