import {
  BufferGeometry,
  type CanvasTexture,
  type Group,
  Mesh,
  type MeshLambertMaterial,
  type PlaneGeometry,
} from 'three';
import {
  type Flock,
  HINGE,
  type Ground,
  NEIGHBOUR,
  type NeighbourLand,
  type Piece,
  wayOut,
} from './Neighbours.ts';
import { kitMaterial } from './Kit.ts';

/** When everything happens after the land has been sold, s. */
export const FAREWELL = {
  /** The golden board turns round and says so. */
  turn: 0.55,
  /** The gate swings open. */
  gate: [0.05, 0.6],
  /** The house and the beds jump up one after the other and are gone. */
  things: [0.45, 1.9],
  jump: 0.5,
  /** The fence sinks into the ground, and dust rises around it. */
  fence: [1.9, 2.7],
  /** The meadow becomes a plot. */
  mown: [1.9, 2.8],
  /** The board leaves, and the flag of the agency goes up in its place. */
  board: [2.35, 2.75],
  flag: [2.55, 3.2],
  end: 3.7,
  /** Sheep take longer than a hut. */
  sheep: 5.8,
} as const;

/** The shadows of the leaving things are drawn again at most this often, s. */
const SHADOWS_EVERY = 0.3;

const share = (time: number, [from, to]: readonly [number, number]) =>
  Math.min(1, Math.max(0, (time - from) / (to - from)));
const soft = (x: number) => x * x * (3 - 2 * x);

interface Leaves {
  readonly group: Group;
  readonly sign: Group;
  readonly board: Mesh<PlaneGeometry, MeshLambertMaterial>;
  readonly sold: CanvasTexture;
  readonly land: NeighbourLand;
  readonly flock: Flock | null;
  readonly ground: Ground;
}

/** How a neighbour leaves the land that the player has just bought. */
export class Farewell {
  readonly #all: Leaves;
  /** Each piece is drawn on its own as long as it takes to leave. They all share their corners. */
  readonly #pieces: { mesh: Mesh; piece: Piece; at: number }[];
  #from = Number.NaN;
  #dusted = false;
  /** True for one picture: dust rises along the fence. */
  dust = false;
  /** True for one picture: shadows have to be drawn again, because something has left them. */
  shadows = false;
  /** Shadows of things that are gone still lie there, since when they were drawn, s. */
  #stale = false;
  #drawn = Number.NEGATIVE_INFINITY;
  /** How far the meadow has become a plot, and how far the flag is up, from 0 to 1. */
  mown = 0;
  flag = 0;
  /** The neighbour, on the way out: around the middle of the plot, and how large. */
  readonly walker = { x: 0, y: 0, z: 0, turn: 0, size: 1 };

  constructor(all: Leaves) {
    this.#all = all;
    const { attributes } = all.land.mesh.geometry;
    const [first, last] = FAREWELL.things;
    const { pieces } = all.land;
    this.#pieces = pieces.map((piece, i) => {
      const shape = new BufferGeometry();
      for (const [name, list] of Object.entries(attributes)) shape.setAttribute(name, list);
      shape.setDrawRange(piece.from, piece.count);
      const mesh = new Mesh(shape, kitMaterial());
      // Nobody has worked out how large a single piece is.
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      all.group.add(mesh);
      const at =
        first + ((last - FAREWELL.jump - first) * (i - 2)) / Math.max(1, pieces.length - 3);
      return { mesh, piece, at };
    });
    all.land.mesh.visible = false;
  }

  /** Returns whether anybody is still there. */
  update(time: number): boolean {
    if (Number.isNaN(this.#from)) this.#from = time;
    const t = time - this.#from;
    const { sign, board, sold, flock, ground } = this.#all;
    // The board shows its other side once it is seen from its edge.
    const turned = soft(Math.min(1, t / FAREWELL.turn));
    if (turned > 0.5) board.material.map = sold;
    sign.rotation.y = turned < 0.5 ? turned * Math.PI : (turned - 1) * Math.PI;
    const gone = soft(share(t, FAREWELL.board));
    sign.scale.setScalar(Math.max(0.001, 1 - gone));
    for (const [i, { mesh, piece, at }] of this.#pieces.entries()) {
      if (i < 2) {
        const down = soft(share(t, FAREWELL.fence));
        this.#shade(mesh, down < 0.3);
        mesh.position.y = -2.4 * down;
        mesh.visible = down < 1;
        if (i === 1) {
          // Everything of it turns around the hinge, not around the middle of the plot.
          const open = -1.7 * soft(share(t, FAREWELL.gate));
          const [x, z] = HINGE;
          const [c, s] = [Math.cos(open), Math.sin(open)];
          mesh.rotation.y = open;
          mesh.position.x = x - (x * c + z * s);
          mesh.position.z = z - (z * c - x * s);
        }
        continue;
      }
      const s = share(t, [at, at + FAREWELL.jump]);
      // Whatever has left the ground throws no shadow any more.
      this.#shade(mesh, s < 0.3);
      // It crouches, jumps, and is gone at the top.
      const crouch = s < 0.3 ? Math.sin((s / 0.3) * Math.PI) * 0.14 : 0;
      const up = Math.max(0, (s - 0.3) / 0.7);
      const size = Math.max(0.001, 1 - up * up);
      const [x, y, z] = piece.foot;
      const [wide, high] = [size * (1 + crouch * 0.5), size * (1 - crouch)];
      mesh.scale.set(wide, high, wide);
      mesh.position.set(
        x * (1 - wide),
        y * (1 - high) + 5 * Math.sin((up * Math.PI) / 2),
        z * (1 - wide),
      );
      mesh.visible = s < 1;
    }
    flock?.leave(time, t);
    const end = flock ? FAREWELL.sheep : FAREWELL.end;
    const { walker } = this;
    const [x, z] = NEIGHBOUR.at;
    const walked = 3.4 * Math.max(0, t - 0.7);
    wayOut(x, z, 1.4, walked, walker);
    walker.y = ground(walker.x, walker.z) + 0.03;
    walker.size = Math.max(0.001, Math.min(1, (end - t) / 0.35));
    this.mown = soft(share(t, FAREWELL.mown));
    this.flag = share(t, FAREWELL.flag);
    this.dust = !this.#dusted && t >= FAREWELL.fence[0];
    if (this.dust) this.#dusted = true;
    // All shadows are drawn again each time, so this happens only now and then.
    this.shadows = this.#stale && t - this.#drawn >= SHADOWS_EVERY;
    if (this.shadows) [this.#stale, this.#drawn] = [false, t];
    return t < end;
  }

  #shade(mesh: Mesh, on: boolean): void {
    if (mesh.castShadow === on) return;
    mesh.castShadow = on;
    this.#stale = true;
  }

  /** Everything is put back as it was before, because the same things are used again. */
  end(): void {
    const { sign, land } = this.#all;
    for (const { mesh } of this.#pieces) {
      mesh.removeFromParent();
      // The corners stay, because the whole land still uses them.
      mesh.geometry.deleteAttribute('position');
      for (const name of Object.keys(mesh.geometry.attributes)) mesh.geometry.deleteAttribute(name);
      mesh.geometry.dispose();
    }
    land.mesh.visible = true;
    sign.rotation.y = 0;
    sign.scale.setScalar(1);
  }
}
