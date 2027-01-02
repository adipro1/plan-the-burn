import {
  type BufferGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  Scene,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { ShipDesign } from '../../../game/company/europa/ship.ts';
import type { Room } from '../../land/LandStage.ts';
import type { Planet } from '../../land/Planet.ts';
import type { Screen } from '../../land/Screen.ts';
import { Jet } from '../../mars/Jet.ts';
import { Reel, type Shot } from '../../mars/voyage/Reel.ts';
import type { Livery } from '../../rocket/looks.ts';
import { type EuropaShip, NOZZLES, type ShipOptions, buildShip, shipReady } from '../ship/model.ts';
import { Deep } from './Deep.ts';

/** What every film on the way to Jupiter gets. */
export interface WayKit {
  readonly gl: WebGLRenderer;
  readonly noise: Texture;
  readonly livery: Livery;
  readonly design: ShipDesign;
  /** The Earth as it is seen from an orbit. The stage of the land has one. */
  readonly planet: Planet;
  readonly deep: Deep;
}
export async function wayKit(
  gl: WebGLRenderer,
  space: { readonly noise: Texture; readonly planet: Planet },
  livery: Livery,
  design: ShipDesign,
): Promise<WayKit> {
  const [deep] = await Promise.all([
    Deep.load(),
    shipReady(),
    // The name of the ship is painted on its tank.
    document.fonts.load("800 60px 'Archivo'"),
  ]);
  return { gl, design, livery, deep, ...space };
}

/** The ship in empty space: what all films on the way share. The film is over after its last view. */
export abstract class WayFilm<
  Key extends string,
  Take extends Shot<Key> = Shot<Key>,
> implements Room {
  readonly strict = true;
  on = false;
  readonly reel = new Reel<Key, Take>();
  readonly ship: EuropaShip;
  protected readonly scene = new Scene();
  protected readonly camera = new PerspectiveCamera(40, 16 / 9, 0.2, 4000);
  protected readonly sun = new DirectionalLight(0xffffff, 1);
  protected readonly light = new HemisphereLight(0xffffff, 0x000000, 1);
  protected readonly deep: Deep;
  protected readonly jet: Jet;
  protected readonly tankJet: Jet | null = null;
  readonly #owned: { dispose(): void }[] = [];

  protected constructor(kit: WayKit, options: ShipOptions = {}) {
    this.deep = kit.deep;
    this.ship = buildShip(kit.design, { livery: kit.livery, ...options });
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 1.6;
    this.scene.add(this.sun, this.sun.target, this.light, this.ship.root);
    this.jet = this.#engine(kit.noise, NOZZLES.ship, this.ship.root, 0.31);
    if (this.ship.tank) this.tankJet = this.#engine(kit.noise, NOZZLES.tank, this.ship.tank, 0.77);
  }
  #engine(
    noise: Texture,
    at: { x: number; r: number },
    on: { add(one: Mesh): unknown },
    seed: number,
  ) {
    const jet = new Jet(noise, at.r, seed, true);
    jet.mesh.position.set(at.x + 0.05, 0, 0);
    // It looks down by itself, and here down is behind.
    jet.mesh.rotation.z = -Math.PI / 2;
    on.add(jet.mesh);
    this.own(jet.mesh.geometry);
    this.own(jet.mesh.material);
    return jet;
  }
  /** Whatever a film makes for itself goes with it. */
  protected own<T extends { dispose(): void }>(thing: T): T {
    this.#owned.push(thing);
    return thing;
  }

  /** The Sun from this side, with shadows on a ball of `r` m around a place. */
  protected shine(from: Vector3, color: Color, strength: number, at: Vector3, r: number): void {
    this.sun.color.copy(color).multiplyScalar(strength);
    const { shadow, target, position } = this.sun;
    target.position.copy(at);
    target.updateMatrixWorld();
    position.copy(at).addScaledVector(from, 60);
    const box = shadow.camera;
    box.left = box.bottom = -r;
    box.right = box.top = r;
    box.near = 60 - r * 1.8;
    box.far = 60 + r * 1.8;
    box.updateProjectionMatrix();
    shadow.normalBias = r * 0.0022;
    shadow.bias = -0.0003;
    this.deep.sun.copy(from);
  }

  skip(): void {
    this.reel.skip();
  }
  setHour(): void {
    // There is no day between the planets.
  }
  turn(): void {
    // The film chooses its own views.
  }

  draw(gl: WebGLRenderer, screen: Screen, seconds: number, width: number, height: number): void {
    this.reel.run(seconds);
    this.camera.aspect = width / Math.max(1, height) || 16 / 9;
    this.paint(gl, screen, seconds);
    this.reel.tell();
  }
  /** One picture of the moment that the reel shows. */
  protected abstract paint(gl: WebGLRenderer, screen: Screen, seconds: number): void;

  /** Draws all that can ever be seen, behind the dark. One triangle of each shape is enough. */
  rehearse(gl: WebGLRenderer, screen: Screen): void {
    const all = new Map<BufferGeometry, number>();
    this.scene.traverse((one) => {
      if (!(one instanceof Mesh)) return;
      const shape = one.geometry as BufferGeometry;
      if (!all.has(shape)) all.set(shape, shape.drawRange.count);
      shape.drawRange.count = 3;
    });
    const { seconds, clock } = this.reel;
    for (const { start, lasts } of this.reel.shots)
      for (const share of [0.15, 0.55]) {
        this.reel.seconds = start + lasts * share;
        this.paint(gl, screen, 0);
      }
    Object.assign(this.reel, { seconds, clock });
    all.forEach((count, shape) => (shape.drawRange.count = count));
    gl.setRenderTarget(null);
  }

  dispose(): void {
    this.ship.dispose();
    this.deep.dispose();
    this.sun.shadow.dispose();
    for (const one of this.#owned) one.dispose();
    this.scene.traverse((one) => {
      if (one instanceof Mesh) (one as Mesh).geometry.dispose();
    });
  }
}

/** A camera that stands at `eye` and looks at `look`, both in m. */
export function aim(
  camera: PerspectiveCamera,
  eye: Vector3,
  look: Vector3,
  up: Vector3,
  fov: number,
): void {
  camera.position.copy(eye);
  camera.up.copy(up);
  camera.lookAt(look);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
export const WHITE_SUN = new Color(1, 0.965, 0.91);
