import {
  CanvasTexture,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { NEIGHBOURS, PLOT_ORDER } from '../../data/company/buildings.ts';
import { LAND, PLOTS } from '../../data/land.ts';
import { landText } from '../../text/land.ts';
import { type Ahead, type Steps, finish } from './Ahead.ts';
import { Farewell } from './Farewell.ts';
import { letGo } from './Kit.ts';
import type { Somebody } from './LifePeople.ts';
import {
  Flock,
  type Ground,
  NEIGHBOUR,
  type NeighbourLand,
  SIGN,
  neighbourLand,
  signPosts,
} from './Neighbours.ts';
import type { SaleView } from './Site.ts';
import { detail } from './far.ts';
import { upload } from './Upload.ts';
import { makeOutdoor } from './outdoor.ts';

/** The land of one neighbour, ready to be put on its plot. */
interface Prepared {
  readonly plot: number;
  readonly base: number;
  readonly ground: Ground;
  readonly land: NeighbourLand;
  readonly flock: Flock | null;
}

/**
 * The land that the next neighbour could sell: the fence, what stands behind it, and a sign. The
 * one after that is prepared in quiet moments, so that nothing stutters when it comes.
 */
export class Sale {
  readonly group = new Group();
  readonly #height: (x: number, z: number) => number;
  readonly #board: Mesh<PlaneGeometry, MeshLambertMaterial>;
  readonly #words: Readonly<Record<'waits' | 'ready' | 'sold', CanvasTexture>>;
  readonly #posts = {
    waits: signPosts(false, () => 0).mesh('sale sign'),
    ready: signPosts(true, () => 0).mesh('sale sign'),
  };
  /** The board with its posts, which turns when the land is sold. */
  readonly #sign = new Group();
  readonly #ahead: Ahead;
  readonly #ready = new Map<number, Prepared>();
  #here: Prepared | null = null;
  #view: SaleView | null = null;
  #wanted: SaleView | null = null;
  #farewell: Farewell | null = null;
  /** Whoever stands at the gate. */
  owner: Somebody | null = null;

  constructor(height: (x: number, z: number) => number, ahead: Ahead) {
    this.#height = height;
    this.#ahead = ahead;
    this.#words = {
      waits: words(landText.sign.waits, false),
      ready: words(landText.sign.ready, true),
      sold: words(landText.sign.sold, true),
    };
    this.#board = new Mesh(
      new PlaneGeometry(1, 1),
      // The lamps over the board light it in the evening.
      makeOutdoor(new MeshLambertMaterial({ map: this.#words.waits }), {
        color: 'lampLight.y = 0.32 * smoothstep(-0.2, 1.0, vMapUv.y);',
      }),
    );
    this.#board.receiveShadow = true;
    this.#sign.add(this.#posts.waits, this.#posts.ready, this.#board);
    this.group.add(this.#sign);
    this.group.visible = false;
  }

  /** Returns whether anything has changed. `now` does not wait until the land is prepared. */
  show(view: SaleView | null, now = false): boolean {
    this.#wanted = view;
    // Whoever has sold leaves first.
    if (this.#farewell && !now) return false;
    return this.#settle(now);
  }

  /** Puts there what is wanted, as soon as it is ready. */
  #settle(now = false): boolean {
    const view = this.#wanted;
    if (view?.plot === this.#view?.plot && view?.ready === this.#view?.ready) return false;
    if (view && !this.#ready.has(view.plot)) {
      if (now) finish(this.#prepare(view.plot));
      else {
        this.#ahead.add(this.#prepare(view.plot));
        // What is there now belongs to somebody who has sold, or to another game.
        return this.#clear();
      }
    }
    this.#clear();
    this.#view = view;
    const here = view && this.#ready.get(view.plot);
    if (!here) return true;
    this.#here = here;
    const { plot, base, ground, land, flock } = here;
    const [px, pz] = PLOTS[plot] ?? [0, 0];
    this.group.visible = true;
    this.group.position.set(px, base, pz);
    this.group.add(land.mesh);
    detail.add(land.mesh);
    if (flock) this.group.add(flock.mesh);
    const state = view.ready ? 'ready' : 'waits';
    const { at, size, y } = SIGN[state];
    this.#sign.position.set(at[0], ground(at[0], at[1]), at[1]);
    this.#posts.waits.visible = !view.ready;
    this.#posts.ready.visible = view.ready;
    this.#board.material.map = this.#words[state];
    this.#board.scale.set(size[0], size[1], 1);
    this.#board.position.set(0, y + size[1] / 2, 0.03);
    const [x, z] = NEIGHBOUR.at;
    this.owner = {
      at: [px + x, base + ground(x, z) + 0.03, pz + z],
      turn: NEIGHBOUR.turn,
      // Whoever wants to sell waves at the people of the agency.
      act: view.ready ? 'wave' : 'stand',
    };
    const next = PLOT_ORDER[PLOT_ORDER.indexOf(plot) + 1];
    if (next !== undefined && !this.#ready.has(next)) this.#ahead.add(this.#prepare(next));
    return true;
  }

  /** Prepares the land of the first two, for whoever begins a new game. */
  prepareFirst(): void {
    const first = PLOT_ORDER.length - NEIGHBOURS.length;
    for (const plot of PLOT_ORDER.slice(first, first + 2)) this.#ahead.add(this.#prepare(plot));
  }

  /** Takes everything down that is there now. */
  #clear(): boolean {
    const was = this.group.visible;
    if (this.#here) {
      const { land, flock } = this.#here;
      detail.remove(land.mesh);
      land.mesh.removeFromParent();
      flock?.mesh.removeFromParent();
    }
    this.#here = null;
    this.#view = null;
    this.owner = null;
    this.group.visible = false;
    return was;
  }

  *#prepare(plot: number): Steps {
    if (this.#ready.has(plot) || PLOT_ORDER.indexOf(plot) < PLOT_ORDER.length - NEIGHBOURS.length)
      return;
    const [px, pz] = PLOTS[plot] ?? [0, 0];
    const base = plot < 4 ? LAND.level : this.#height(px, pz);
    const ground: Ground = (x, z) =>
      plot < 4 && Math.abs(x) < 34 && Math.abs(z) < 24 ? 0 : this.#height(px + x, pz + z) - base;
    const land = yield* neighbourLand(plot, ground);
    if (this.#ready.has(plot)) return;
    const flock = plot === NEIGHBOUR.flock ? new Flock(ground) : null;
    // Three at most are kept: this one, the next, and one that another game may ask for.
    for (const [old, { land: gone, flock: sheep }] of this.#ready) {
      if (this.#ready.size < 3) break;
      if (old === this.#here?.plot || old === this.#wanted?.plot) continue;
      this.#ready.delete(old);
      letGo(gone.mesh);
      sheep?.dispose();
    }
    this.#ready.set(plot, { plot, base, ground, land, flock });
  }

  /** The player has bought the land: the board says so, and everybody leaves. */
  sell(): boolean {
    if (!this.#here || !this.#view?.ready || this.#farewell) return false;
    const { land, flock, ground } = this.#here;
    this.#farewell = new Farewell({
      group: this.group,
      sign: this.#sign,
      board: this.#board,
      sold: this.#words.sold,
      land,
      flock,
      ground,
    });
    return true;
  }

  /** The plot that is being left, how far its flag is up, and whether dust rises just now. */
  get leaving(): Farewell | null {
    return this.#farewell;
  }

  /** Whatever still leaves is gone at once. */
  end(): boolean {
    if (!this.#farewell) return false;
    this.#farewell.end();
    this.#farewell = null;
    // The same neighbour can come back in another game, so everything starts from the beginning.
    this.#view = null;
    this.#clear();
    this.#settle();
    return true;
  }

  /** Returns whether anything has changed. */
  update(time: number): boolean {
    if (this.#farewell) return this.#farewell.update(time) ? false : this.end();
    if (this.#here) this.#here.flock?.update(time);
    if (!this.#wanted || !this.#ready.has(this.#wanted.plot) || upload.busy) return false;
    return this.#settle();
  }
}

/** The words on the board: painted on wood, or on gold once the land is for sale. */
function words(text: string, ready: boolean): CanvasTexture {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [512, 256];
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const paint = () => {
    const page = canvas.getContext('2d');
    if (!page) return;
    page.fillStyle = ready ? '#f0a92b' : '#8a6a45';
    page.fillRect(0, 0, 512, 256);
    // The grain of the wood shows through the paint.
    page.fillStyle = ready ? 'rgb(120 70 0 / 0.10)' : 'rgb(40 20 0 / 0.16)';
    for (let y = 6; y < 256; y += 13) page.fillRect(0, y + 4 * Math.sin(y), 512, 2 + (y % 3));
    page.strokeStyle = ready ? '#2a1c05' : '#e9dcc0';
    page.lineWidth = 7;
    page.strokeRect(17, 17, 478, 222);
    page.fillStyle = page.strokeStyle;
    page.textAlign = 'center';
    page.textBaseline = 'middle';
    page.font = "800 84px 'Archivo', sans-serif";
    page.fillText(text, 256, 134, 430);
    texture.needsUpdate = true;
  };
  paint();
  // Once more with the letters of the game, which may still be on their way.
  void document.fonts.load("800 84px 'Archivo'").then(paint, () => undefined);
  return texture;
}
