import {
  AdditiveBlending,
  DirectionalLight,
  HemisphereLight,
  type PerspectiveCamera,
  type Scene,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { dipAt } from '../../../../sim/meeting.ts';
import type { Planet } from '../../Planet.ts';
import { SUN_POWER, sunlightAt } from '../../light.ts';

export const soft = (x: number) => {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
};
export const between = (low: number, high: number, x: number) => soft((x - low) / (high - low));

const WAY = new Vector3();
/** The Sun stands a little to the side of the way, so that everything has a light and a dark side. */
const ASIDE = 0.5;

/** Sun, Earthshine and moonlight in an orbit, for everything that stays at one place in it. */
export class OrbitSky {
  readonly sun = new Vector3(0, 1, 0);
  readonly light = new DirectionalLight(0xffffff, 1);
  readonly #ground = new HemisphereLight(0xffffff, 0x000000, 1);
  readonly #moon = new DirectionalLight(0x9fc0ff, 0);
  readonly #flare: Sprite;
  readonly #scene: Scene;
  readonly altitude: number;
  /** 1 in full sunlight, 0 in the shadow of the Earth. */
  day = 1;

  constructor(scene: Scene, halo: Texture, altitude = 410) {
    this.#scene = scene;
    this.altitude = altitude;
    scene.add(this.light, this.light.target, this.#ground, this.#moon);
    this.#moon.position.set(0.35, 0.75, 1);
    this.light.castShadow = true;
    this.light.shadow.mapSize.set(2048, 2048);
    this.light.shadow.radius = 1.6;
    this.#flare = new Sprite(
      new SpriteMaterial({
        map: halo,
        color: 0xfff3dc,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        toneMapped: false,
      }),
    );
    this.#flare.renderOrder = 20;
    scene.add(this.#flare);
  }

  /** Where the Sun stands: rad from the horizon ahead, over the top. */
  set(angle: number): void {
    const { sun } = this;
    sun.set(Math.cos(angle) * Math.cos(ASIDE), Math.sin(angle) * Math.cos(ASIDE), Math.sin(ASIDE));
    const dip = Math.sin((dipAt(this.altitude) * Math.PI) / 180);
    this.day = between(-dip - 0.035, -dip + 0.03, sun.y);
    this.light.color
      .setRGB(...sunlightAt(this.altitude / 1000, sun.y))
      .multiplyScalar(SUN_POWER * Math.PI * 0.56);
    this.light.intensity = this.day;
    const shine = between(-0.3, 0.7, sun.y);
    const night = 1 - this.day;
    this.#ground.color.setRGB(0.11 - 0.03 * shine, 0.14 - 0.02 * shine, 0.21 - 0.01 * shine);
    this.#ground.groundColor.setRGB(0.55, 0.8, 1.15).multiplyScalar(0.035 + 2.2 * shine);
    this.#moon.intensity = 1.5 * night;
    this.#ground.color.multiplyScalar(1 + night);
    this.#ground.groundColor.multiplyScalar(1 + 2.4 * night);
    this.#scene.environmentIntensity = 0.03 + 0.97 * between(-0.35, 0.55, sun.y);
  }
  get exposure(): number {
    return 1.75 + (0.66 - 1.75) * between(-0.42, 0.05, this.sun.y);
  }

  /** What the shadows have to reach: a ball around this place, m. */
  shade(x: number, y: number, z: number, r: number): void {
    const { shadow, target, position } = this.light;
    target.position.set(x, y, z);
    target.updateMatrixWorld();
    position.copy(target.position).addScaledVector(this.sun, 40);
    const box = shadow.camera;
    box.left = box.bottom = -r;
    box.right = box.top = r;
    box.near = 1;
    box.far = 80;
    box.updateProjectionMatrix();
    shadow.normalBias = r * 0.0022;
    shadow.bias = -0.0003;
  }

  drawPlanet(
    gl: WebGLRenderer,
    planet: Planet,
    camera: PerspectiveCamera,
    downrange: number,
    place: { latitude: number; longitude: number },
  ): void {
    camera.getWorldDirection(WAY);
    const into = Math.max(0, WAY.dot(this.sun)) ** 6 * this.day;
    this.#flare.visible = into > 0.02;
    this.#flare.position.copy(camera.position).addScaledVector(this.sun, 20);
    this.#flare.scale.setScalar(15);
    this.#flare.material.opacity = into * 0.6;
    const { stars, moon } = planet;
    planet.stars = 0.35 + 0.65 * (1 - this.day);
    planet.moon = 0.5;
    planet.draw(gl, camera, this.altitude, downrange, this.sun, place);
    planet.stars = stars;
    planet.moon = moon;
  }
  dispose(): void {
    this.#flare.material.dispose();
    this.light.dispose();
  }
}
