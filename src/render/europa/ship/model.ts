import {
  Group,
  Mesh,
  MeshStandardMaterial,
  NoColorSpace,
  RepeatWrapping,
  type Texture,
  TextureLoader,
  type Vector3,
} from 'three';
import type { ShipDesign } from '../../../game/company/europa/ship.ts';
import { Yard } from '../../moon/craft.ts';
import type { Livery } from '../../rocket/looks.ts';
import { rocketSurface } from '../../rocket/surface.ts';
import {
  JOINT,
  NAME,
  NOZZLES,
  addBody,
  addDeck,
  addDish,
  addTank,
  addTool,
  addVault,
} from './parts.ts';
import { PANELS, Wings } from './wings.ts';

export { JOINT, NOZZLES, PANELS };

/**
 * The ship that goes to Europa. It flies along +x, its cells look at +y and its tools at -y. The
 * body is 6 m long and the wings span 30 m along z. Lengths in m, and its middle is at 0.
 */
export interface EuropaShip {
  readonly root: Group;
  /** Half the span, for the shadow. */
  readonly size: number;
  /** The plate that talks to the Earth. At rest it looks along +y. */
  readonly dish: Group;
  /** The large tank behind it, or null. It may be moved away. */
  readonly tank: Group | null;
  /** Unfolds the first or the second wing, 0 to 1. */
  setFirst(open: number): void;
  setWing(open: number): void;
  /** The end of the second wing stays crooked, 0 to 1. */
  bend(share: number): void;
  /** The long poles of the radar grow out of the wings, 0 to 1. */
  setAntenna(share: number): void;
  /** Both wings tremble, rad. */
  shake(size: number): void;
  /** Turns both wings around the long axis, rad. 0 looks at +y. */
  turnWings(angle: number): void;
  /** Where a place on a panel (0 is the inner one) of the second wing is, in the ship. */
  spot(into: Vector3, panel: number, x: number, y: number, z: number): Vector3;
  /** Small movements of a ship that is alive. `time` in s. */
  update(time: number): void;
  dispose(): void;
}
export interface ShipOptions {
  /** With the large tank and its engine behind it. */
  readonly tank?: boolean;
  /** How far the second wing is open. */
  readonly wing?: number;
  /** Whether the poles of the radar are out. */
  readonly antenna?: boolean;
  /** Colours of the agency. */
  readonly livery?: Livery;
}

const PLAIN: Livery = { hull: 'white', accent: 0xffb71b, stripes: 'bands', name: '' };

/** One material for all ships. Its pictures come by themselves, so nobody has to wait for them. */
let skin: { readonly surface: MeshStandardMaterial; readonly ready: Promise<void> } | null = null;
function surfaceOf() {
  if (skin) return skin;
  const loader = new TextureLoader();
  const waits: Promise<void>[] = [];
  const load = (name: string, sharp: number): Texture => {
    let picture: Texture | null = null;
    waits.push(
      new Promise((done) => {
        picture = loader.load(
          `${import.meta.env.BASE_URL}${name}.webp`,
          () => done(),
          undefined,
          // Without its picture a part is plain, and the film goes on.
          () => done(),
        );
      }),
    );
    const made = picture ?? ({} as Texture);
    made.wrapS = made.wrapT = RepeatWrapping;
    made.colorSpace = NoColorSpace;
    made.anisotropy = sharp;
    return made;
  };
  const surface = rocketSurface({
    skin: load('rocket/skin', 8),
    wear: load('rocket/wear', 4),
    folds: load('foil', 4),
  });
  skin = { surface, ready: Promise.all(waits).then(() => undefined) };
  return skin;
}
/** When the pictures of its foil and its paint are there. A film waits for it behind the dark. */
export const shipReady = (): Promise<void> => surfaceOf().ready;
/** What the ship is made of, for things beside it that should look the same. */
export const shipSurface = (): MeshStandardMaterial => surfaceOf().surface;

/** Letters are laid around an upright axis, and everything that carries them here lies down. */
function lying(made: Group): Group {
  for (const letters of made.children.slice(1)) letters.rotation.z = -Math.PI / 2;
  return made;
}

export function buildShip(design: ShipDesign, options: ShipOptions = {}): EuropaShip {
  const { tank: pushed = false, wing = 1, antenna = true, livery = PLAIN } = options;
  const yard = new Yard(shipSurface(), { ...livery, name: design.name });
  const root = new Group();
  root.add(
    lying(
      yard.make((s, d) => {
        addBody(s, d);
        addVault(s, design.armour);
        addDeck(s);
        design.tools.forEach((tool, i) => addTool(s, tool, i));
      }, 0.022),
    ),
  );
  const dish = new Group();
  dish.position.set(1.9, 1.12, 0);
  dish.add(yard.make(addDish, 0.03));
  root.add(dish);
  const wings = new Wings(yard);
  root.add(wings.object);
  let tank: Group | null = null;
  if (pushed) {
    tank = lying(yard.make(addTank, 0.05));
    const name = tank.children[1];
    if (name) {
      // The same letters on the other side, turned so that they are not upside down there.
      const other = new Group();
      other.add(name.clone());
      other.rotation.y = Math.PI;
      other.position.x = 2 * NAME;
      tank.add(other);
    }
    root.add(tank);
  }
  wings.poles(antenna ? 1 : 0);
  wings.set(1, wing);
  return {
    root,
    size: 15.2,
    dish,
    tank,
    setFirst: (open) => wings.set(0, open),
    setWing: (open) => wings.set(1, open),
    bend: (share) => wings.bend(share),
    setAntenna: (share) => wings.poles(share),
    shake: (size) => wings.shake(size),
    turnWings: (angle) => wings.turn(angle),
    spot: (into, panel, x, y, z) => wings.spot(into, panel, x, y, z),
    update: (time) => {
      dish.rotation.set(0.05 * Math.sin(time * 0.21), 0, 0.06 * Math.sin(time * 0.17));
    },
    dispose: () => {
      wings.dispose();
      yard.dispose();
      root.traverse((one) => {
        if (one instanceof Mesh) (one as Mesh).geometry.dispose();
      });
    },
  };
}
