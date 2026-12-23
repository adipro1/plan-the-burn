import {
  CustomBlending,
  OneFactor,
  ZeroFactor,
  BackSide,
  ConeGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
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
import type { Mission } from '../data/missions.ts';
import type { Design } from '../data/parts.ts';
import { type Trajectory, stateAt } from '../sim/flight.ts';
import type { State } from '../sim/state.ts';
import { clock, useFlight } from '../state/flightStore.ts';
import { useGame } from '../state/gameStore.ts';
import { craftMaterial, loadFolds } from './craftMaterials.ts';
import { createNoise } from './noise.ts';
import { EARTH_RADIUS, KM } from './scale.ts';
import { NOZZLE, ShipParts, sizeOf } from './shipParts.ts';
import { SUN } from './sunlight.ts';

/** Metres in one scene unit. */
const METRES = 1e6;
/** From further away than this the craft is smaller than a pixel or two and only its mark is drawn, m. */
const FAR = 4000;
const PLUME_LENGTH = 30;
/** The middle of the craft along its axis, measured from the end of the nozzle, m. */
const MIDDLE = 3.2;

/** Turns the best side of the craft to the camera, rad. */
const FACING = 0.5 + Math.PI;

/** Height of the craft on the screen, m. The camera stays far enough away to show all of it. */
export const craftSize = { now: 2 * MIDDLE };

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
    // The samples crowd where the line of sight comes nearest to the axis, because the gas is
    // hottest there, and spread out to the edge of the fan.
    float flat_ = max(dot(ray.xz, ray.xz), 0.02);
    float middle = -dot(eye.xz, ray.xz) / flat_;
    float nearest = clamp(-(eye.y + ray.y * middle), 0.0, ${PLUME_LENGTH.toFixed(1)});
    float reach = 2.6 * (0.50 + nearest * 0.36) / sqrt(flat_);
    vec3 light = vec3(0.0);
    // Even noise from the place on the screen: it hides the steps without looking grainy.
    float shift = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    for (int i = 0; i < 48; i++) {
      float u = (float(i) + shift) / 24.0 - 1.0;
      float t = middle + reach * u * (0.2 + 0.8 * u * u);
      float stride = reach * (0.2 + 2.4 * u * u) / 24.0;
      if (t < 0.0) continue;
      vec3 p = eye + ray * t;
      float down = -p.y;
      if (down < 0.0 || down > ${PLUME_LENGTH.toFixed(1)}) continue;
      float wide = 0.50 + down * 0.36;
      float r = length(p.xz);
      float out_ = r / wide;
      float streak = texture2D(noiseMap, vec2(atan(p.x, p.z) * 0.48, down * 0.012 - time * 0.9)).r;
      float end_ = pow(1.0 - down / ${PLUME_LENGTH.toFixed(1)}, 2.0);
      // The fan of thin gas, a brighter edge where it turns, and the hot core.
      float fan = exp(-out_ * out_ * 2.2) * 0.25 / (wide * wide) * (0.35 + 1.3 * streak);
      float inner = exp(-pow(r / (0.34 + down * 0.10), 2.0)) * exp(-down * 0.28);
      float core = exp(-pow(r / (0.36 + down * 0.02), 2.0)) * exp(-down * 1.15);
      light += (vec3(0.42, 0.60, 1.0) * fan * 1.1 + vec3(0.62, 0.72, 1.0) * inner * 0.42 + vec3(1.0, 0.74, 0.48) * core * 7.0) * end_ * stride * (1.0 - smoothstep(0.7, 1.0, r / (0.497 * (down + 1.4))));
    }
    light *= power * (0.96 + 0.04 * sin(time * 91.0));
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
    float clouds = (0.3 + 0.5 * smoothstep(0.2, 0.85, texture2D(noiseMap, at * 0.05).r));
    vec3 planet = mix(vec3(0.22, 0.30, 0.42), vec3(0.95, 0.97, 1.0), clouds) * 1.25;
    vec3 color = mix(planet, vec3(0.45, 0.65, 0.95), smoothstep(-0.12, 0.0, over));
    color = over > 0.0 ? vec3(0.25, 0.5, 1.0) * exp(-over * 42.0) + vec3(0.09, 0.095, 0.11) : color;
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
  /** Light that the lit air sends round the edge of the planet, before and after the Sun is up. */
  readonly #dawn = [
    new DirectionalLight(0xffa15c, 0),
    new DirectionalLight(0xff9a55, 0),
    new DirectionalLight(0xff9a55, 0),
  ];
  readonly #fill = new HemisphereLight(0x5d7fb8, 0x223047, 0);
  readonly #fire = new PointLight(0xffc9a0, 0, 30, 1.6);
  readonly #plume: Mesh<ConeGeometry, ShaderMaterial>;
  readonly #noise = createNoise();
  readonly #place = new Vector3();
  readonly #up = new Vector3();
  readonly #nose = new Vector3();
  readonly #turn = new Quaternion();
  #first: Object3D | null = null;
  #model: Object3D | null = null;
  #built: Design | null = null;
  #job: Mission | null = null;
  #rest = 1;
  /** How far the craft has turned round for a burn against its flight. */
  #flip = 0;
  #seen = false;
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
        // It adds light, and covers nothing of the planet behind it.
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
      }),
    );
    this.#plume.frustumCulled = false;
    this.#fire.position.y = -1.2;
    this.#ship.add(this.#plume, this.#fire);
    this.#sun.position.copy(SUN);
    // The bright band of air is long, so its light comes from both sides of the Sun too.
    const along = new Vector3(0, 0, 1).cross(SUN).normalize();
    this.#dawn.forEach((light, i) =>
      light.position.copy(SUN).addScaledVector(along, [0, 1.3, -1.3][i] ?? 0),
    );
    this.scene.add(this.#ship, this.#sun, ...this.#dawn, this.#fill);
  }

  /** Prepares the reflections and loads the model. */
  async load(gl: WebGLRenderer): Promise<void> {
    this.#makeReflections(gl);
    const [{ scene }, foil] = await Promise.all([
      new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}craft.glb`),
      loadFolds(),
    ]);
    scene.traverse((part: Object3D) => {
      if (part instanceof Mesh)
        part.material = craftMaterial((part.material.name as string).replace(/\.\d+$/, ''), foil);
    });
    // The wall with the radiators faces the camera.
    scene.rotation.y = FACING;
    this.#first = scene;
    this.#show(scene, MIDDLE, 1);
    this.#loaded = true;
    await gl.compileAsync(this.scene, this.camera);
  }

  /** Puts another craft into place. It turns around its middle, `middle` metres above the nozzle. */
  #show(model: Object3D, middle: number, wide: number): void {
    if (this.#model) this.#ship.remove(this.#model);
    this.#model = model;
    model.position.y = -middle;
    this.#plume.position.y = -middle;
    this.#plume.scale.setScalar(wide);
    this.#fire.position.y = -middle - 1.2 * wide;
    this.#ship.add(model);
  }

  /** The first flight has its own model, which loads fast. Every other craft is built from parts. */
  #build(): void {
    const { mission, design } = useFlight.getState();
    const wanted = mission.placedBurn !== undefined ? null : design;
    if (!this.#loaded || !this.#first || (wanted === this.#built && mission === this.#job)) return;
    this.#built = wanted;
    this.#job = mission;
    if (!wanted) {
      craftSize.now = 2 * MIDDLE;
      this.#show(this.#first, MIDDLE, 1);
      return;
    }
    void ShipParts.load().then((parts) => {
      if (this.#built !== wanted || this.#job !== mission) return;
      const { low, high } = sizeOf(wanted);
      const ship = parts.build(wanted, mission.id);
      ship.rotation.y = FACING;
      // The heights of the parts count from the engine mount, not from the nozzle.
      const model = new Group();
      ship.position.y = -low;
      model.add(ship);
      craftSize.now = high - low;
      this.#show(model, (high - low) / 2, NOZZLE[wanted.engine].radius / NOZZLE.a.radius);
    });
  }

  /** Distance from the camera, m. */
  away = Infinity;

  get visible(): boolean {
    return this.#loaded && this.#ship.visible;
  }

  /** Puts the craft where the simulation says, as seen by the camera of the big scene. */
  update(main: PerspectiveCamera, seconds: number): void {
    this.#build();
    const { flown, planned, paused } = useFlight.getState();
    const trajectory = flown ?? planned;
    const { state } = stateAt(trajectory, clock.t);
    if (!paused) this.#time += seconds;
    this.#place.set(state.x * KM, state.y * KM, 0);
    const away = this.#place.distanceTo(main.position) * METRES;
    this.away = away;
    this.#ship.visible = away < FAR;
    if (!this.#ship.visible) {
      this.#seen = false;
      return;
    }

    // The difference is worked out in full precision, before the graphics card sees it.
    this.camera.position.copy(main.position).sub(this.#place).multiplyScalar(METRES);
    this.camera.quaternion.copy(main.quaternion);
    this.camera.fov = main.fov;
    this.camera.aspect = main.aspect;
    this.camera.view = main.view;
    this.camera.near = Math.max(0.5, away * 0.05);
    this.camera.far = away * 4 + 100;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();

    // The nose points where the engine has to push: along the path, or against it.
    this.#nose.set(state.vx, state.vy, 0).normalize();
    const back = this.#pushesBack(trajectory) ? Math.PI : 0;
    this.#flip = this.#seen
      ? this.#flip + (back - this.#flip) * (1 - Math.exp(-seconds * 2.5))
      : back;
    this.#nose.applyAxisAngle(ORBIT_AXIS, this.#flip);
    this.#turn.setFromUnitVectors(UP, this.#nose);
    // When the engine has nothing left to do, the craft may turn. It shows its side to the camera.
    const resting = useGame.getState().stage === 'founded';
    this.#rest = resting ? this.#rest + seconds * 0.02 : 1.05;
    this.#up.set(state.x, state.y, 0).normalize();
    if (resting) this.#turn.premultiply(ASIDE.setFromAxisAngle(this.#up, this.#rest));
    this.#ship.quaternion.copy(this.#turn);
    this.#seen = true;

    this.#light(state);
    this.#burn(seconds);
  }

  /** Whether the engine fires against the direction of flight, now or in the next burn. */
  #pushesBack({ burns: made }: Trajectory): boolean {
    const { burns } = useFlight.getState();
    const next = made.find((burn) => clock.t < burn.cutoff) ?? made.at(-1);
    return next !== undefined && (burns[next.node]?.push ?? 0) < 0;
  }

  #light(state: State): void {
    const size = Math.hypot(state.x, state.y);
    this.#up.set(state.x / size, state.y / size, 0);
    const sunHeight = this.#up.dot(SUN);
    // In the shadow of the planet only a little light from the air is left.
    const horizon = -Math.sqrt(1 - (EARTH_RADIUS / (size * KM)) ** 2);
    const day = smooth((sunHeight - horizon) / 0.05);
    this.#sun.intensity = 5.2 * day;
    this.#sun.color.setRGB(1, 0.6 + 0.36 * day, 0.35 + 0.55 * day);
    this.scene.environmentIntensity = 0.62 + 0.28 * smooth((sunHeight + 0.18) / 0.5);
    const dawn = smooth((sunHeight - horizon + 0.22) / 0.2) * (1 - 0.94 * day);
    for (const light of this.#dawn) light.intensity = 3 * dawn;
    this.#fill.intensity = 0.25 + 2.2 * dawn + 0.5 * day;
    this.#fill.position.copy(this.#up).negate();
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
}

const UP = new Vector3(0, 1, 0);
const ASIDE = new Quaternion();
const ORBIT_AXIS = new Vector3(0, 0, 1);

function smooth(value: number): number {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}
