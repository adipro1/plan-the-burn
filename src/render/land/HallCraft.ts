import { type BufferGeometry, Group, type Material, Mesh, type Object3D, Vector3 } from 'three';
import { LAND } from '../../data/land.ts';
import { BODIES } from '../../data/company/bodies.ts';
import { loadSatellite, openWings } from '../craft/Satellite.ts';
import type { SatelliteKit } from '../craft/Satellite.ts';

/** The satellite that the hall shows: what the player has built or ordered last. */
export interface HallShown {
  readonly body: string;
  readonly parts: Readonly<Record<string, string>>;
  readonly cargo: boolean;
  readonly pink?: boolean;
}

/** The top of the stand in the clean tent, m from the middle of the hall. */
const STAND = [-0.2, 0.865, 8.4] as const;
const SIZE = 0.86;
/** Nobody can tell one satellite from another from further away, m. */
const SEEN = 150;

/** The player's own satellite on the stand in the hall, instead of the one from the model. */
export class HallCraft {
  readonly group = new Group();
  #kit: SatelliteKit | null = null;
  readonly #paints = new Map<Material, Material>();
  #shown = '';
  readonly #at = new Vector3();

  constructor() {
    this.group.position.set(
      LAND.hall[0] + STAND[0],
      LAND.level + STAND[1],
      LAND.hall[1] + STAND[2],
    );
    // The front looks out through the gate, a little to the side.
    this.group.rotation.y = -Math.PI / 2 + 0.45;
    this.group.scale.setScalar(SIZE);
    this.group.name = 'hall craft';
  }

  async load(): Promise<void> {
    this.#kit = await loadSatellite();
  }

  show(craft: HallShown | null): void {
    const wanted = JSON.stringify(craft);
    if (!this.#kit || wanted === this.#shown) return;
    this.#shown = wanted;
    this.group.clear();
    if (!craft) return;
    const body = craft.body in BODIES ? craft.body : 'small-satellite';
    const made = this.#kit.body(body, craft.parts['cover'] !== undefined, craft.pink);
    made.door.visible = craft.parts['battery'] === undefined;
    this.group.add(made.object);
    if (craft.cargo) this.group.add(this.#kit.cargo());
    for (const [spot, key] of Object.entries(craft.parts)) {
      if (spot === 'cover') continue;
      const { object, wings } = this.#kit.part(key);
      if (spot === 'instrument-2') object.rotation.y = Math.PI;
      // There is room for one panel on each side. Longer wings stay folded.
      openWings(wings, (hinge) => (hinge === 0 ? 1 : 0));
      this.group.add(object);
    }
    this.group.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      part.castShadow = false;
      part.material = this.#inside(part.material as Material);
    });
  }

  /** In the hall there is less sky to mirror than outside. */
  #inside(paint: Material): Material {
    const known = this.#paints.get(paint);
    if (known) return known;
    const own = paint.clone();
    own.onBeforeCompile = paint.onBeforeCompile.bind(paint);
    own.customProgramCacheKey = paint.customProgramCacheKey.bind(paint);
    if ('envMapIntensity' in own) own.envMapIntensity = 0.75;
    this.#paints.set(paint, own);
    return own;
  }

  /** Set while everything is drawn once before the game starts. */
  warming = false;

  update(eye: Vector3): void {
    this.group.visible =
      this.group.children.length > 0 &&
      (this.warming || this.group.getWorldPosition(this.#at).distanceTo(eye) < SEEN);
  }
}

/** Takes the satellite that was built into the model of the hall off its stand. */
export function clearStand(hall: Object3D): void {
  hall.updateWorldMatrix(true, true);
  const at = new Vector3();
  const [c, s] = [Math.cos(0.5), Math.sin(0.5)];
  hall.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const shape = part.geometry as BufferGeometry;
    const place = shape.getAttribute('position');
    const { index } = shape;
    if (!index) return;
    const local = part.matrixWorld.clone().premultiply(hall.matrixWorld.clone().invert());
    const left: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const corners = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const middle = corners
        .reduce((sum, k) => sum.add(at.fromBufferAttribute(place, k)), new Vector3())
        .divideScalar(3)
        .applyMatrix4(local);
      const [x, y, z] = [middle.x - STAND[0], middle.y - STAND[1], -(middle.z - STAND[2])];
      // Along its wing and across it.
      const [along, across] = [x * c + z * s, z * c - x * s];
      const body = Math.hypot(x, z) < 0.74;
      const wing = along > 0.4 && along < 2.75 && Math.abs(across) < 0.08;
      if (y < 0.004 || y > 1.95 || !(body || wing)) left.push(...corners);
    }
    if (left.length < index.count) shape.setIndex(left);
  });
}
