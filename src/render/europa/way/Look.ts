import { Color, Vector3, type WebGLRenderer } from 'three';
import type { Screen } from '../../land/Screen.ts';
import type { ShipOptions } from '../ship/model.ts';
import { planetMirror } from './Deep.ts';
import { WHITE_SUN, WayFilm, type WayKit, aim } from './WayFilm.ts';
import { type Jupiter, buildJupiter } from './jupiter.ts';

/** For the lab page only: the ship or Jupiter, from any side. */
export class Look extends WayFilm<'look'> {
  readonly #jupiter: Jupiter;
  readonly #what: string;
  /** Degrees around and up, distance in m (or in radii), and where it looks. */
  readonly view = { around: 35, up: 20, far: 24, x: 0, y: 0, z: 0, fov: 40 };
  constructor(kit: WayKit, what: string, options: ShipOptions) {
    super(kit, options);
    this.#what = what;
    this.#jupiter = this.own(buildJupiter(1));
    this.scene.add(this.#jupiter.mesh);
    this.scene.environment = this.own(
      planetMirror(kit.gl, new Color(0.9, 0.62, 0.42), new Vector3(0, -1, 0), SUN),
    );
    this.reel.set([{ key: 'look', start: 0, lasts: 1e9 }]);
  }
  protected paint(gl: WebGLRenderer, screen: Screen): void {
    const { around, up, far, x, y, z, fov } = this.view;
    const [a, b] = [(around * Math.PI) / 180, (up * Math.PI) / 180];
    const ball = this.#what === 'jupiter';
    this.ship.root.visible = !ball;
    this.#jupiter.mesh.visible = ball;
    EYE.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(far);
    LOOK.set(x, y, z);
    aim(this.camera, EYE.add(LOOK), LOOK, UP, fov);
    this.shine(SUN, WHITE_SUN, 9, LOOK, this.ship.size + 4);
    this.#jupiter.sun.copy(SUN);
    this.light.color.setRGB(0.12, 0.13, 0.17);
    this.light.groundColor.setRGB(0.5, 0.36, 0.25);
    screen.begin(gl, true);
    gl.toneMappingExposure = 0.66;
    this.deep.draw(gl, this.camera, screen.drawn(true)[1], 0.6);
    gl.shadowMap.needsUpdate = true;
    gl.render(this.scene, this.camera);
    screen.end(gl);
  }
}
const SUN = new Vector3(0.35, 0.72, 0.6).normalize();
const EYE = new Vector3();
const LOOK = new Vector3();
const UP = new Vector3(0, 1, 0);
