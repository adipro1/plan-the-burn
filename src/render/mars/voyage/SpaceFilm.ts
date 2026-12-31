import {
  type BufferGeometry,
  type Color,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Scene,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import type { MarsKind } from '../../../data/company/mars.ts';
import type { Room } from '../../land/LandStage.ts';
import type { Screen } from '../../land/Screen.ts';
import { spaceMirror } from '../../land/own/meet/effects.ts';
import { Yard } from '../../moon/craft.ts';
import type { Livery } from '../../rocket/looks.ts';
import { Sky } from '../Sky.ts';
import { air, ground } from '../air.ts';
import { Reel, type Shot } from './Reel.ts';
import { CELLS, type Voyager, buildVoyager } from './craft.ts';
import { type MarsPictures, marsPictures } from './pictures.ts';

/** How bright the Sun is for the ball of Mars, as in the landing. */
const POWER = 9;

export interface SpaceKit {
  readonly yard: Yard;
  readonly pictures: MarsPictures;
  readonly noise: Texture;
  readonly mirror: Texture;
}
export async function spaceKit(
  gl: WebGLRenderer,
  noise: Texture,
  livery: Livery,
): Promise<SpaceKit> {
  const pictures = await marsPictures();
  const yard = new Yard(pictures.kit.surface, livery, CELLS);
  return { yard, pictures, noise, mirror: spaceMirror(gl, noise) };
}

/** A craft between the planets, seen from near by: what the swing and the arrival share. */
export abstract class SpaceFilm<Key extends string> implements Room {
  readonly strict = true;
  on = false;
  readonly reel = new Reel<Key, Shot<Key>>();
  protected readonly scene = new Scene();
  protected readonly camera = new PerspectiveCamera(40, 16 / 9, 0.1, 6000);
  protected readonly sun = new DirectionalLight(0xffffff, 1);
  protected readonly light = new HemisphereLight(0xffffff, 0x000000, 1);
  protected readonly sky: Sky;
  protected readonly ship: Voyager;
  readonly #kit: SpaceKit;

  protected constructor(kit: SpaceKit, kind: MarsKind) {
    this.#kit = kit;
    this.claim();
    this.sky = new Sky(kit.pictures.map);
    this.ship = buildVoyager(kit.yard, kit.noise, kind);
    this.scene.environment = kit.mirror;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.radius = 1.6;
    this.scene.add(this.sun, this.sun.target, this.light, this.ship.object);
  }
  /** All films on Mars share one Sun and one pattern. Each takes them back when it draws. */
  protected claim(): void {
    ground.tile.value = this.#kit.pictures.tile;
    air.noise.value = this.#kit.noise;
    air.power.value = POWER;
  }

  /** The Sun from this side, for the craft and for the planets. */
  protected shine(from: Vector3, color: Color, strength: number): void {
    const { size, object } = this.ship;
    ground.sun.value.copy(from).normalize();
    this.ship.face(
      FROM.copy(ground.sun.value).applyQuaternion(TURN.copy(object.quaternion).invert()),
    );
    this.sun.color.copy(color).multiplyScalar(strength);
    const { shadow, target, position } = this.sun;
    target.position.copy(object.position);
    target.updateMatrixWorld();
    position.copy(target.position).addScaledVector(ground.sun.value, 40);
    const box = shadow.camera;
    box.left = box.bottom = -size;
    box.right = box.top = size;
    box.near = 40 - size * 1.6;
    box.far = 40 + size * 1.6;
    box.updateProjectionMatrix();
    shadow.normalBias = size * 0.0022;
    shadow.bias = -0.0003;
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
    this.claim();
    this.camera.aspect = width / Math.max(1, height) || 16 / 9;
    this.paint(gl, screen);
    this.reel.tell();
  }
  /** One picture of the moment that the reel shows. */
  protected abstract paint(gl: WebGLRenderer, screen: Screen): void;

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
    this.claim();
    // Twice in every view: some engines only burn in a part of it.
    for (const { start, lasts } of this.reel.shots)
      for (const share of [0.4, 0.55]) {
        this.reel.seconds = start + lasts * share;
        this.paint(gl, screen);
      }
    Object.assign(this.reel, { seconds, clock });
    all.forEach((count, shape) => (shape.drawRange.count = count));
    gl.setRenderTarget(null);
  }

  dispose(): void {
    this.sky.dispose();
    this.ship.dispose();
    this.#kit.yard.dispose();
    this.#kit.mirror.dispose();
    this.sun.shadow.dispose();
    this.scene.traverse((one) => {
      if (one instanceof Mesh) (one as Mesh).geometry.dispose();
    });
  }
}

const FROM = new Vector3();
const TURN = new Quaternion();
