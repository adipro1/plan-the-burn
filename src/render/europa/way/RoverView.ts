import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DirectionalLight,
  HemisphereLight,
  Matrix4,
  Mesh,
  OneFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector3,
  type WebGLRenderer,
  ZeroFactor,
} from 'three';
import type { RoverDesign } from '../../../game/company/mars/rover.ts';
import { createRandom } from '../../../sim/rng.ts';
import type { Screen } from '../../land/Screen.ts';
import { createLook, driveSurface, skyPaint } from '../../mars/drive/look.ts';
import { type DriveRover, buildDriveRover } from '../../mars/drive/rover.ts';
import { MarsLand } from '../../mars/heights.ts';
import { mix, smooth } from '../../mars/voyage/Reel.ts';
import type { MarsPictures } from '../../mars/voyage/pictures.ts';
import { Ground } from '../../moon/Ground.ts';
import type { Livery } from '../../rocket/looks.ts';
import { aim } from './WayFilm.ts';

/** The old rover on its last evenings: on the photo from above, asleep, or as it looks up. */
export type RoverMood = 'photo' | 'sleeps' | 'dusk' | 'star';
const POWER = 9;
/** Rad of the Sun over the ground, and from where it shines. */
const SUNS: Readonly<Record<RoverMood, readonly [up: number, from: number]>> = {
  photo: [0.3, 0.9],
  sleeps: [0.2, 0.5],
  dusk: [0.052, -2.42],
  star: [0.052, -2.42],
};
const SUN = new Color(1, 0.955, 0.89);
const LATE = new Color(0.98, 0.9, 0.86);
const SKY = new Color(0.95, 0.66, 0.43);
const BLUE = new Color(0.62, 0.64, 0.78);
const SOIL = new Color(0.62, 0.33, 0.18);
/** Where the star comes up, and where it goes down, as far away as the sky. */
const RISES = new Vector3(0.66, 0.25, -0.72).normalize();
const SETS = new Vector3(0.85, 0.49, 0.1).normalize();

export class RoverView {
  readonly #look = createLook();
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(40, 16 / 9, 0.1, 420_000);
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #light = new HemisphereLight(0xffffff, 0xffffff, 1);
  readonly #ground: Ground;
  readonly #rover: DriveRover;
  readonly #unproject = new Matrix4();
  readonly #paint: ShaderMaterial;
  readonly #stars: Points<BufferGeometry, ShaderMaterial>;
  /** From where the Sun shines on the ground that has its shadows, and which of them are missing. */
  #lit = NaN;
  #shades: number[] = [];

  constructor(
    pictures: MarsPictures,
    noise: Texture,
    mirror: Texture,
    livery: Livery,
    design: RoverDesign,
  ) {
    const look = this.#look;
    look.marks.tile.value = pictures.tile;
    look.noise.value = noise;
    this.#ground = new Ground(driveSurface(look), look.marks);
    this.#ground.prepare(new MarsLand('river', []), { x: 0, z: 0 }, 0);
    this.#rover = buildDriveRover(pictures.kit.surface, livery, design);
    this.#paint = skyPaint(look, { value: this.#unproject });
    const page = new Mesh(new PlaneGeometry(2, 2), this.#paint);
    page.frustumCulled = false;
    page.renderOrder = 1;
    this.#stars = evening();
    this.#sun.castShadow = true;
    this.#sun.shadow.mapSize.set(2048, 2048);
    this.#sun.shadow.radius = 1.6;
    this.#scene.environment = mirror;
    this.#scene.add(
      page,
      this.#sun,
      this.#sun.target,
      this.#light,
      this.#ground.group,
      this.#rover.object,
      this.#stars,
    );
  }

  /** The ground takes a third of a second, so it is made behind the dark before the film. */
  make(): void {
    this.#ground.show();
  }

  /** `at once` also makes all shadows, for a single picture. Otherwise it is dark for a moment. */
  draw(
    gl: WebGLRenderer,
    screen: Screen,
    aspect: number,
    mood: RoverMood,
    share: number,
    clock: number,
    atOnce: boolean,
  ): void {
    const [up, from] = SUNS[mood];
    const look = this.#look;
    const sun = look.marks.sun.value;
    sun.set(-Math.cos(up) * Math.cos(from), Math.sin(up), Math.cos(up) * Math.sin(from));
    if (this.#lit !== up) {
      this.#lit = up;
      this.#shades = [0, 1, 2];
    }
    this.#pose(mood, share, clock);
    this.#air(up);
    const camera = this.#camera;
    camera.aspect = aspect;
    this.#aim(mood, share);
    let open = 1;
    if (this.#shades.length > 0) {
      const which = atOnce ? this.#shades.splice(0) : this.#shades.splice(0, 1);
      this.#ground.shade(gl, this.#scene, which);
      open = this.#shades.length > 0 ? 0 : 1;
    }
    this.#ground.look(camera);
    look.high.value = Math.max(0, camera.position.y);
    this.#unproject.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    this.#sky(mood, share, screen.drawn(true)[1], clock);
    const dark = mood === 'dusk' ? smooth(0, 0.12, share) : 1;
    gl.toneMappingExposure = (up < 0.1 ? 0.92 : 0.6) * open * dark;
    gl.shadowMap.needsUpdate = true;
    gl.render(this.#scene, camera);
  }

  #pose(mood: RoverMood, share: number, clock: number): void {
    const rover = this.#rover;
    rover.stand(
      { x: 0, z: 0, turn: mood === 'photo' ? 0.7 : -0.25 },
      (x, z) => this.#ground.heightAt(x, z),
      0,
      0.015,
    );
    rover.arm(0, 0);
    // Asleep it lets its head hang. In the evening it lifts it, slowly, and follows the star.
    const wakes = mood === 'dusk' ? smooth(0.3, 0.85, share) : mood === 'star' ? 1 : 0;
    const follows = mood === 'star' ? smooth(0.1, 0.95, share) : 0;
    rover.head.rotation.set(
      0,
      mix(0.1, mix(0.62, -0.2, follows), wakes) + 0.01 * Math.sin(clock * 0.9),
      mix(-0.55, mix(0.26, 0.5, follows), wakes),
      'YXZ',
    );
  }

  #air(up: number): void {
    const look = this.#look;
    const dusk = 1 - smooth(0.09, 0.3, up);
    look.dusk.value = dusk;
    look.power.value = POWER;
    look.thick.value = 2.4;
    const through = Math.exp(-0.17 / (Math.sin(up) + 0.09));
    this.#sun.color.lerpColors(SUN, LATE, dusk).multiplyScalar(POWER * through);
    const sky = (0.62 + 0.38 * smooth(0, 0.6, up)) * (1 - 0.6 * dusk);
    this.#light.color.lerpColors(SKY, BLUE, 0.8 * dusk).multiplyScalar(1.7 * sky);
    this.#light.groundColor.copy(SOIL).multiplyScalar(1.05 * sky * (1 - 0.5 * dusk));
    this.#scene.environmentIntensity = 0.9 * sky;
    // The fine shadow lies around the rover. A low Sun throws it far.
    const { target, shadow } = this.#sun;
    target.position.set(0, this.#ground.heightAt(0, 0) + 0.7, 0);
    target.updateMatrixWorld();
    this.#sun.position.copy(look.marks.sun.value).multiplyScalar(40).add(target.position);
    const { camera } = shadow;
    camera.left = camera.bottom = -3.5;
    camera.right = camera.top = 3.5;
    camera.near = 32;
    camera.far = 45 + 3 / Math.max(0.05, look.marks.sun.value.y);
    camera.updateProjectionMatrix();
    shadow.normalBias = 0.012;
    shadow.bias = -0.012 / (camera.far - camera.near);
  }

  #aim(mood: RoverMood, share: number): void {
    const camera = this.#camera;
    const s = smooth(0, 1, share);
    const floor = this.#ground.heightAt(0, 0);
    UP.set(0, 1, 0);
    camera.near = 0.12;
    if (mood === 'photo') {
      EYE.set(-36, 92, 30);
      LOOK.set(1.5, 0, -1);
      camera.near = 20;
      aim(camera, EYE, LOOK, UP, 11);
    } else if (mood === 'sleeps') {
      EYE.set(mix(-9, -6.4, s), floor + mix(9.5, 5.8, s), mix(9.5, 6.9, s));
      LOOK.set(0.8, floor + 0.6, -0.4);
      aim(camera, EYE, LOOK, UP, 38);
    } else {
      // From behind its shoulder, low, with much sky.
      const t = mood === 'dusk' ? 0.5 * s : 0.5 + 0.5 * s;
      EYE.set(mix(-5.2, -4.5, t), 0, mix(2.5, 3.2, t));
      EYE.y = this.#ground.heightAt(EYE.x, EYE.z) + mix(1.25, 0.95, t);
      LOOK.set(2.2, floor + mix(1.75, 2.9, t), mix(-0.9, -0.5, t));
      aim(camera, EYE, LOOK, UP, 46);
    }
  }

  /** The first stars, and one that moves. */
  #sky(mood: RoverMood, share: number, high: number, clock: number): void {
    const { uniforms } = this.#stars.material;
    this.#stars.visible = mood === 'dusk' || mood === 'star';
    this.#stars.position.copy(this.#camera.position);
    const put = (name: string, value: unknown) => {
      const one = uniforms[name];
      if (one) one.value = value;
    };
    const t = mood === 'star' ? mix(0.04, 0.9, share) : 0;
    const star = uniforms['star']?.value as Vector3;
    star.copy(RISES).lerp(SETS, t).normalize();
    put('bright', mood === 'star' ? smooth(0, 0.14, share) : 0);
    put('dots', high / 1080);
    put('clock', clock);
  }

  dispose(): void {
    this.#ground.dispose();
    this.#rover.dispose();
    this.#paint.dispose();
    this.#stars.material.dispose();
    this.#sun.shadow.dispose();
    this.#scene.traverse((one) => {
      if (one instanceof Mesh || one instanceof Points) (one.geometry as BufferGeometry).dispose();
    });
  }
}

function evening(): Points<BufferGeometry, ShaderMaterial> {
  const dice = createRandom(77);
  const places: number[] = [];
  const shades: number[] = [];
  for (let i = 0; i < 260; i++) {
    const [turn, rise] = [dice() * 6.283, 0.12 + 0.86 * dice()];
    const flat = Math.sqrt(1 - rise * rise);
    places.push(Math.cos(turn) * flat, rise, Math.sin(turn) * flat);
    shades.push(0.12 + 0.8 * dice() ** 4);
  }
  // The last one is the ship.
  places.push(0, 1, 0);
  shades.push(-1);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute('shade', new BufferAttribute(new Float32Array(shades), 1));
  const points = new Points(
    shape,
    new ShaderMaterial({
      uniforms: {
        star: { value: new Vector3(0, 1, 0) },
        bright: { value: 0 },
        dots: { value: 1 },
        clock: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute float shade;
        uniform vec3 star;
        uniform float bright;
        uniform float dots;
        uniform float clock;
        varying vec4 color;
        void main() {
          bool ship = shade < 0.0;
          vec3 at = ship ? star : position;
          // Near the ground the dust swallows them.
          float seen = ship ? bright : shade * smoothstep(0.1, 0.6, at.y) * (0.85 + 0.15 * sin(clock * 3.0 + position.x * 90.0));
          color = vec4(ship ? vec3(1.0, 0.95, 0.86) : vec3(0.85, 0.92, 1.0), ship ? 1.0 : 0.0);
          color.rgb *= seen;
          gl_PointSize = (ship ? 64.0 : 3.0) * dots;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(at * 3000.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 color;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float point = color.a > 0.5 ? 6.0 * smoothstep(0.115, 0.03, r) + 0.28 * exp(-r * 7.0) * smoothstep(1.0, 0.6, r) : 1.3 * smoothstep(1.0, 0.1, r);
          gl_FragColor = vec4(color.rgb * point, 0.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      // The stars only add light. They leave the glow of the sky as it is.
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      transparent: true,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 2;
  return points;
}

const EYE = new Vector3();
const LOOK = new Vector3();
const UP = new Vector3(0, 1, 0);
