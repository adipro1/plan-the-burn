import {
  AdditiveBlending,
  BackSide,
  Color,
  ConeGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  PMREMGenerator,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { stateAt } from '../sim/flight.ts';
import type { State } from '../sim/state.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { createNoise } from './noise.ts';
import { EARTH_RADIUS, KM } from './scale.ts';
import { SUN } from './sunlight.ts';

/** Metres in one scene unit. */
const METRES = 1e6;
/** From further away than this the craft is smaller than a pixel or two and only its mark is drawn, m. */
const FAR = 4000;
const PLUME_LENGTH = 30;
/** The middle of the craft along its axis, measured from the end of the nozzle, m. */
const MIDDLE = 3.2;

/** How each material of the model looks: colour, roughness, metal, and how crumpled it is. */
const LOOKS: Record<
  string,
  [color: number, rough: number, metal: number, crumple: number, size: number]
> = {
  'gold foil': [0xd9973a, 0.27, 1, 0.62, 0.62],
  'silver foil': [0xc9ccd0, 0.25, 1, 0.55, 0.75],
  'craft paint': [0xdcdcd8, 0.42, 0, 0.05, 2],
  carbon: [0x141416, 0.5, 0, 0.12, 5],
  steel: [0x8f8d88, 0.34, 1, 0.12, 3],
  bell: [0x6d5648, 0.36, 1, 0.16, 4],
  'bell inside': [0x2a2624, 0.55, 0.8, 0.1, 4],
};

const PLUME_VERTEX = /* glsl */ `
  varying vec3 place;
  varying vec3 eye;
  void main() {
    place = position;
    eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

/**
 * Exhaust in a vacuum: nothing holds it together, so it fans out wide and thins out fast.
 * The gas is added up along the line of sight. y = 0 is the end of the nozzle.
 */
const PLUME_FRAGMENT = /* glsl */ `
  uniform float power;
  uniform float flash;
  uniform float time;
  uniform sampler2D noiseMap;
  varying vec3 place;
  varying vec3 eye;
  void main() {
    vec3 ray = normalize(place - eye);
    float stop = distance(place, eye);
    // The mesh shows its far side. Start where the line of sight comes near the axis.
    float start = max(stop - ${(PLUME_LENGTH * 1.1).toFixed(1)}, 0.0);
    float stride = (stop - start) / 40.0;
    vec3 light = vec3(0.0);
    float shift = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
    for (int i = 0; i < 40; i++) {
      vec3 p = eye + ray * (start + stride * (float(i) + shift));
      float down = -p.y;
      if (down < -0.05 || down > ${PLUME_LENGTH.toFixed(1)}) continue;
      down = max(down, 0.0);
      float wide = 0.50 + down * 0.23 + 0.0035 * down * down;
      float out_ = length(p.xz) / wide;
      float thin = 0.27 / (wide * wide);
      float swirl = texture2D(noiseMap, vec2(atan(p.x, p.z) * 0.32, down * 0.05 - time * 1.7)).r;
      float end_ = pow(1.0 - down / ${PLUME_LENGTH.toFixed(1)}, 1.6);
      float gas = exp(-out_ * out_ * 3.4) * thin * (0.6 + 0.8 * swirl);
      float rim = exp(-pow((out_ - 1.0) / 0.16, 2.0)) * thin * 0.16;
      float core = exp(-pow(length(p.xz) / 0.30, 2.0)) * exp(-down * 0.55);
      light += (vec3(0.50, 0.66, 1.0) * gas * 3.0 + vec3(0.62, 0.70, 1.0) * rim + vec3(1.0, 0.80, 0.62) * core * 5.0) * end_;
    }
    light *= stride * power * (0.95 + 0.05 * sin(time * 91.0));
    gl_FragColor = vec4(light * (1.0 + flash * 5.0), 1.0);
  }`;

/** What the shiny parts mirror: black sky, the bright planet below and the thin blue edge. */
const MIRRORED = /* glsl */ `
  varying vec3 direction;
  uniform vec3 sun;
  uniform sampler2D noiseMap;
  void main() {
    vec3 d = normalize(direction);
    // From 200 km up the horizon lies 14 degrees below level.
    float over = d.y + 0.245;
    vec2 at = d.xz / max(0.12, -d.y);
    float clouds = smoothstep(0.42, 0.66, texture2D(noiseMap, at * 0.13).r);
    vec3 planet = mix(vec3(0.05, 0.11, 0.22), vec3(0.72, 0.75, 0.80), clouds) * 1.1;
    vec3 color = mix(planet, vec3(0.45, 0.65, 0.95), smoothstep(-0.12, 0.0, over));
    color = over > 0.0 ? vec3(0.25, 0.5, 1.0) * exp(-over * 42.0) : color;
    // The glare around the Sun.
    float near = max(dot(d, sun), 0.0);
    color += vec3(1.0, 0.94, 0.85) * (pow(near, 500.0) * 9.0 + pow(near, 40.0) * 0.4);
    gl_FragColor = vec4(color, 1.0);
  }`;

/** The spacecraft at its real size, drawn in metres over the picture of the planet. */
export class CraftView {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 0.5, 6000);
  readonly #ship = new Group();
  readonly #sun = new DirectionalLight(0xffffff, 1);
  readonly #fire = new PointLight(0xffc9a0, 0, 30, 1.6);
  readonly #plume: Mesh<ConeGeometry, ShaderMaterial>;
  readonly #noise = createNoise();
  readonly #place = new Vector3();
  readonly #up = new Vector3();
  readonly #nose = new Vector3();
  readonly #turn = new Quaternion();
  #rest = 1;
  #loaded = false;
  #time = 0;
  #wasBurning = false;
  #power = 0;
  #flash = 0;

  constructor() {
    const cone = new ConeGeometry(PLUME_LENGTH * 0.52, PLUME_LENGTH + 1.4, 40, 1);
    cone.translate(0, -PLUME_LENGTH / 2 + 0.7, 0);
    this.#plume = new Mesh(
      cone,
      new ShaderMaterial({
        uniforms: {
          power: { value: 0 },
          flash: { value: 0 },
          time: { value: 0 },
          noiseMap: { value: this.#noise },
        },
        vertexShader: PLUME_VERTEX,
        fragmentShader: PLUME_FRAGMENT,
        side: BackSide,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.#plume.frustumCulled = false;
    this.#fire.position.y = -1.2;
    this.#ship.add(this.#plume, this.#fire);
    this.#sun.position.copy(SUN);
    this.scene.add(this.#ship, this.#sun);
  }

  /** Prepares the reflections and loads the model. */
  async load(gl: WebGLRenderer): Promise<void> {
    this.#makeReflections(gl);
    const { scene } = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}craft.glb`);
    scene.traverse((part: Object3D) => {
      if (part instanceof Mesh)
        part.material = this.#material((part.material.name as string).replace(/\.\d+$/, ''));
    });
    // The craft turns around its middle, and the wall with the radiators faces the camera.
    scene.position.y = -MIDDLE;
    scene.rotation.y = 0.5;
    this.#plume.position.y = -MIDDLE;
    this.#fire.position.y = -MIDDLE - 1.2;
    this.#ship.add(scene);
    this.#loaded = true;
    await gl.compileAsync(this.scene, this.camera);
  }

  /** Distance from the camera, m. */
  away = Infinity;

  get visible(): boolean {
    return this.#loaded && this.#ship.visible;
  }

  /** Puts the craft where the simulation says, as seen by the camera of the big scene. */
  update(main: PerspectiveCamera, seconds: number): void {
    const { flown, planned, paused } = useFlight.getState();
    const trajectory = flown ?? planned;
    const { state } = stateAt(trajectory, clock.t);
    if (!paused) this.#time += seconds;
    this.#place.set(state.x * KM, state.y * KM, 0);
    const away = this.#place.distanceTo(main.position) * METRES;
    this.away = away;
    this.#ship.visible = away < FAR;
    if (!this.#ship.visible) return;

    // The difference is worked out in full precision, before the graphics card sees it.
    this.camera.position.copy(main.position).sub(this.#place).multiplyScalar(METRES);
    this.camera.quaternion.copy(main.quaternion);
    this.camera.fov = main.fov;
    this.camera.aspect = main.aspect;
    this.camera.near = Math.max(0.5, away * 0.05);
    this.camera.far = away * 4 + 100;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // The nose points along the path, because that is where the engine has to push.
    this.#nose.set(state.vx, state.vy, 0).normalize();
    this.#turn.setFromUnitVectors(UP, this.#nose);
    // When the engine has nothing left to do, the craft may turn. It shows its side to the camera.
    const resting = useGame.getState().stage === 'founded';
    this.#rest = resting ? this.#rest + seconds * 0.02 : 1;
    this.#up.set(state.x, state.y, 0).normalize();
    if (resting) this.#turn.premultiply(ASIDE.setFromAxisAngle(this.#up, this.#rest));
    this.#ship.quaternion.copy(this.#turn);

    this.#light(state);
    this.#burn(seconds);
  }

  #light(state: State): void {
    const size = Math.hypot(state.x, state.y);
    this.#up.set(state.x / size, state.y / size, 0);
    const sunHeight = this.#up.dot(SUN);
    // In the shadow of the planet only a little light from the air is left.
    const horizon = -Math.sqrt(1 - (EARTH_RADIUS / (size * KM)) ** 2);
    const day = smooth((sunHeight - horizon) / 0.05);
    this.#sun.intensity = 5.2 * day;
    this.#sun.color.setRGB(1, 0.6 + 0.38 * day, 0.35 + 0.58 * day);
    this.scene.environmentIntensity = 0.28 + 0.62 * smooth((sunHeight + 0.18) / 0.5);
    // The planet in the reflections stays below while the craft goes round.
    this.scene.environmentRotation.z = Math.atan2(-this.#up.x, this.#up.y);
  }

  #burn(seconds: number): void {
    const { flown } = useFlight.getState();
    const burning = flown?.burns.some((b) => b.ignition <= clock.t && clock.t < b.cutoff) ?? false;
    if (burning && !this.#wasBurning) this.#flash = 1;
    this.#wasBurning = burning;
    this.#flash *= Math.exp(-seconds * 9);
    this.#power +=
      ((burning ? 1 : 0) - this.#power) * (1 - Math.exp(-seconds * (burning ? 30 : 14)));
    const { uniforms } = this.#plume.material;
    if (uniforms['power']) uniforms['power'].value = this.#power;
    if (uniforms['flash']) uniforms['flash'].value = this.#flash;
    if (uniforms['time']) uniforms['time'].value = this.#time;
    this.#plume.visible = this.#power > 0.004;
    this.#fire.intensity = this.#power * (16 + 60 * this.#flash);
  }

  #makeReflections(gl: WebGLRenderer): void {
    const room = new Scene();
    const wall = new Mesh(
      new SphereGeometry(10, 32, 24),
      new ShaderMaterial({
        side: BackSide,
        uniforms: { sun: { value: SUN }, noiseMap: { value: this.#noise } },
        vertexShader: /* glsl */ `
          varying vec3 direction;
          void main() {
            direction = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: MIRRORED,
      }),
    );
    room.add(wall);
    const maker = new PMREMGenerator(gl);
    this.scene.environment = maker.fromScene(room, 0, 0.1, 100, { size: 256 }).texture;
    maker.dispose();
    wall.geometry.dispose();
    wall.material.dispose();
  }

  #material(name: string): MeshStandardMaterial {
    const [color, roughness, metalness, crumple, size] = LOOKS[name] ?? [0x888888, 0.5, 0, 0, 1];
    const material = new MeshStandardMaterial({ color: new Color(color), roughness, metalness });
    if (name === 'bell inside') material.side = BackSide;
    // Creases in the foil and small unevenness in the paint, from the noise picture.
    material.onBeforeCompile = (shader) => {
      shader.uniforms['noiseMap'] = { value: this.#noise };
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'varying vec3 onCraft;\nvarying vec3 craftNormal;\nvoid main() {')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nonCraft = position * vec3(length(modelMatrix[0].xyz));\ncraftNormal = normal;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          'void main() {',
          /* glsl */ `
          uniform sampler2D noiseMap;
          varying vec3 onCraft;
          varying vec3 craftNormal;
          uniform mat3 normalMatrix;
          vec3 crease(vec2 at) {
            const float d = 0.012;
            vec4 a = texture2D(noiseMap, at);
            vec4 b = texture2D(noiseMap, at + vec2(d, 0.0));
            vec4 c = texture2D(noiseMap, at + vec2(0.0, d));
            // Folded values give sharp ridges, like crumpled foil.
            return vec3(abs(b.r - 0.5) - abs(a.r - 0.5), abs(c.r - 0.5) - abs(a.r - 0.5), 0.0) / d * 0.11
              + vec3(b.g - a.g, c.g - a.g, 0.0) / d * 0.05;
          }
          void main() {`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          /* glsl */ `#include <normal_fragment_maps>
          vec3 on = onCraft * ${(0.22 * size).toFixed(3)};
          vec3 share = pow(abs(craftNormal), vec3(4.0));
          share /= share.x + share.y + share.z;
          vec3 cx = crease(on.zy), cy = crease(on.xz), cz = crease(on.xy);
          vec3 push = vec3(0.0, cx.y, cx.x) * share.x + vec3(cy.x, 0.0, cy.y) * share.y + vec3(cz.x, cz.y, 0.0) * share.z;
          normal = normalize(normal - normalize(normalMatrix * push + 1e-6) * length(push) * ${crumple.toFixed(3)} * 2.2);`,
        );
    };
    material.customProgramCacheKey = () => name;
    return material;
  }
}

const UP = new Vector3(0, 1, 0);
const ASIDE = new Quaternion();

function smooth(value: number): number {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}
