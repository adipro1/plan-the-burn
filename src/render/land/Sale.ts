import {
  CanvasTexture,
  Group,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { LAND, PLOTS } from '../../data/land.ts';
import { landText } from '../../text/land.ts';
import { letGo } from './Kit.ts';
import type { Somebody } from './LifePeople.ts';
import { Flock, NEIGHBOUR, SIGN, neighbourLand, signPosts } from './Neighbours.ts';
import type { SaleView } from './Site.ts';
import { detail } from './far.ts';
import { makeOutdoor } from './outdoor.ts';

/** The land that the next neighbour could sell: the fence, what stands behind it, and a sign. */
export class Sale {
  readonly group = new Group();
  readonly #height: (x: number, z: number) => number;
  readonly #board: Mesh<PlaneGeometry, MeshLambertMaterial>;
  readonly #words: Readonly<Record<'waits' | 'ready', CanvasTexture>>;
  #land: Mesh | null = null;
  #posts: Mesh | null = null;
  #flock: Flock | null = null;
  #shown = '';
  /** Whoever stands at the gate. */
  owner: Somebody | null = null;

  constructor(height: (x: number, z: number) => number) {
    this.#height = height;
    this.#words = { waits: words(false), ready: words(true) };
    this.#board = new Mesh(
      new PlaneGeometry(1, 1),
      // The lamps over the board light it in the evening.
      makeOutdoor(new MeshLambertMaterial({ map: this.#words.waits }), {
        color: 'lampLight.y = 0.32 * smoothstep(-0.2, 1.0, vMapUv.y);',
      }),
    );
    this.#board.receiveShadow = true;
    this.group.add(this.#board);
    this.group.visible = false;
  }

  /** Returns whether anything has changed. */
  show(view: SaleView | null): boolean {
    const wanted = view ? `${String(view.plot)} ${String(view.ready)}` : '';
    if (wanted === this.#shown) return false;
    const plotBefore = this.#shown.split(' ')[0];
    this.#shown = wanted;
    this.group.visible = view !== null;
    this.owner = null;
    if (!view) return true;
    const [px, pz] = PLOTS[view.plot] ?? [0, 0];
    const base = view.plot < 4 ? LAND.level : this.#height(px, pz);
    this.group.position.set(px, base, pz);
    const ground = (x: number, z: number) =>
      view.plot < 4 && Math.abs(x) < 34 && Math.abs(z) < 24
        ? 0
        : this.#height(px + x, pz + z) - base;
    if (String(view.plot) !== plotBefore || !this.#land) {
      if (this.#land) {
        detail.remove(this.#land);
        letGo(this.#land);
      }
      this.#land = neighbourLand(view.plot, ground).mesh('neighbour');
      this.group.add(this.#land);
      detail.add(this.#land);
      if (this.#flock) letGo(this.#flock.mesh);
      this.#flock = view.plot === NEIGHBOUR.flock ? new Flock(ground) : null;
      if (this.#flock) this.group.add(this.#flock.mesh);
    }
    const state = view.ready ? 'ready' : 'waits';
    if (this.#posts) letGo(this.#posts);
    this.#posts = signPosts(view.ready, ground).mesh('sale sign');
    this.group.add(this.#posts);
    const { at, size, y } = SIGN[state];
    this.#board.material.map = this.#words[state];
    this.#board.scale.set(size[0], size[1], 1);
    this.#board.position.set(at[0], ground(at[0], at[1]) + y + size[1] / 2, at[1] + 0.03);
    const [x, z] = NEIGHBOUR.at;
    this.owner = {
      at: [px + x, base + ground(x, z) + 0.03, pz + z],
      turn: NEIGHBOUR.turn,
      // Whoever wants to sell waves at the people of the agency.
      act: view.ready ? 'wave' : 'stand',
    };
    return true;
  }

  update(time: number): void {
    if (this.group.visible) this.#flock?.update(time);
  }
}

/** The words on the board: painted on wood, or on gold once the land is for sale. */
function words(ready: boolean): CanvasTexture {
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
    page.fillText(ready ? landText.sign.ready : landText.sign.waits, 256, 134, 430);
    texture.needsUpdate = true;
  };
  paint();
  // Once more with the letters of the game, which may still be on their way.
  void document.fonts.load("800 84px 'Archivo'").then(paint, () => undefined);
  return texture;
}
