import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LatheGeometry,
  Matrix3,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { createRandom } from '../sim/rng.ts';
import { IGNITION, SEPARATION } from '../state/gameStore.ts';
import { AIR, SKY_FRAGMENT, SKY_VERTEX } from './launchSky.ts';

/**
 * The launch film. It is a film, not a simulation: the only place in the game where movement
 * is staged. Everything is drawn from shapes and formulas, so there is nothing to download.
 *
 * Lengths are in metres, with the rocket near the origin. The sky knows the height in km.
 */

const LIFT_OFF = 1.15;
/** Cuts between the three shots, s. */
const CLIMB = 3.1;
const SPACE = 6.2;
const UPPER_ENGINE = 7.5;

const SUN = new Vector3(0.55, 0.2, -0.62).normalize();
const BOOSTER_LENGTH = 30;
const RADIUS = 1.85;
const SMOKE_PUFFS = 54;

export class LaunchFilm {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.5, 6000);

  readonly #sky: ShaderMaterial;
  readonly #rocket = new Group();
  readonly #booster: Group;
  readonly #upper: Group;
  readonly #pad: Group;
  readonly #plume: Plume;
  readonly #upperPlume: Plume;
  readonly #smoke: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #light = new DirectionalLight('#ffe6cc', 3.4);
  readonly #fill = new AmbientLight('#8fa6c8', 0.7);
  readonly #turn = new Euler();
  readonly #target = new Vector3();
  readonly #view = new Matrix3();
  readonly #lens = new Vector2();

  constructor() {
    this.#sky = new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        height: { value: 0 },
        time: { value: 0 },
        travelled: { value: 0 },
        sun: { value: SUN },
        view: { value: this.#view },
        lens: { value: this.#lens },
      },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
    });
    const screen = new BufferGeometry();
    screen.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const sky = new Mesh(screen, this.#sky);
    sky.frustumCulled = false;
    sky.renderOrder = -1;

    this.#booster = createBooster();
    this.#upper = createUpperStage();
    this.#upper.position.y = BOOSTER_LENGTH;
    this.#plume = new Plume();
    this.#upperPlume = new Plume();
    this.#booster.add(this.#plume.mesh);
    this.#upper.add(this.#upperPlume.mesh);
    this.#rocket.add(this.#booster, this.#upper);
    this.#pad = createPad();
    this.#smoke = createSmoke();
    this.scene.add(sky, this.#rocket, this.#pad, this.#smoke, this.#light, this.#fill);
  }

  /** Sets everything to one moment of the film. */
  update(t: number, aspect: number): void {
    const { camera } = this;
    const tall = aspect < 1;
    camera.aspect = aspect;
    let height = 0.004;
    let throttle = t < IGNITION ? 0 : Math.min(1, (t - IGNITION) / 0.35);
    const onPad = t < CLIMB;
    this.#pad.visible = this.#smoke.visible = onPad;

    if (onPad) {
      const flying = Math.max(0, t - LIFT_OFF);
      const lift = 8.5 * flying ** 2;
      this.#rocket.position.set(0, 4 + lift, 0);
      this.#rocket.rotation.set(0, 0.4, 0);
      camera.fov = tall ? 52 : 38;
      camera.position.set(-34, 3.2, 74);
      this.#target.set(tall ? 0 : 5, 19 + lift * 0.86, 0);
      const shake = 0.12 * throttle * Math.exp(-flying * 0.4);
      this.#target.x += shake * Math.sin(t * 83);
      this.#target.y += shake * Math.sin(t * 97 + 1);
    } else if (t < SPACE) {
      const s = (t - CLIMB) / (SPACE - CLIMB);
      // The rocket leans over early and gains height faster and faster.
      height = 0.9 * 95 ** (s ** 0.9);
      this.#turn.set(0, 0.4, -0.15 - 0.85 * ease(s), 'ZYX');
      this.#rocket.position.set(0, 0, 0);
      this.#rocket.rotation.copy(this.#turn);
      const around = 0.5 - 0.5 * s;
      const away = (tall ? 112 : 88) - 12 * s;
      camera.fov = 40;
      camera.position.set(Math.sin(around) * away - 8, 24 + 20 * s, Math.cos(around) * away);
      this.#target.set(9 * ease(s) + (tall ? 0 : 6), 17 - 9 * s, 0);
      const shake = 0.13 * (1 - s) ** 2;
      this.#target.x += shake * Math.sin(t * 71);
      this.#target.y += shake * Math.sin(t * 89 + 2);
    } else {
      const s = t - SPACE;
      height = 105 + s * 32;
      // Seen from ahead and above, looking back past the booster to the planet.
      this.#turn.set(0, 0.4, -1.2, 'ZYX');
      this.#rocket.position.set(0, 0, 0);
      this.#rocket.rotation.copy(this.#turn);
      throttle = Math.max(0, 1 - (t - SEPARATION + 0.35) / 0.25);
      camera.fov = 42;
      const away = tall ? 1.35 : 1;
      camera.position.set((52 + 2 * s) * away, (30 + 1.5 * s) * away, (27 - 2 * s) * away);
      this.#target.set(tall ? 20 : 15, tall ? 2 : 6, 0);
    }

    // After separation the booster stays behind and slowly turns.
    const apart = Math.max(0, t - SEPARATION);
    this.#booster.position.y = -(5 * apart + 9 * apart ** 2);
    this.#booster.rotation.set(0.05 * apart ** 2, 0, 0.13 * apart ** 2);

    camera.lookAt(this.#target);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();

    // Film light: a warm lamp from the side of the camera, so the rocket never turns into
    // a silhouette in front of the low sun.
    this.#light.position.copy(SUN).multiplyScalar(0.55);
    this.#light.position.addScaledVector(camera.position, 0.9 / camera.position.length());
    this.#light.position.y += 0.25;

    const sky = this.#sky.uniforms;
    set(sky, 'height', height);
    set(sky, 'time', t);
    set(sky, 'travelled', onPad ? 0 : (t - CLIMB) ** 3 * 1.2);
    this.#view.setFromMatrix4(camera.matrixWorld);
    const lens = Math.tan((camera.fov * Math.PI) / 360);
    this.#lens.set(lens * aspect, lens);

    // Thin air lets the exhaust spread out, and no longer scatters blue light onto the rocket.
    const air = Math.exp(-height / AIR);
    this.#fill.intensity = 0.22 + 0.75 * air;
    // On the pad the flame ends where the concrete begins.
    const flame = onPad ? Math.min(34, this.#rocket.position.y - 2) : 34 + 30 * (1 - air);
    this.#plume.update(camera.position, t, throttle, 1 - air, flame, 1.7);
    const upper = Math.min(1, Math.max(0, (t - UPPER_ENGINE) / 0.25));
    this.#upperPlume.update(camera.position, t, upper, 1, 22, 0.8);
    set(this.#smoke.material.uniforms, 'time', t - IGNITION);
    set(this.#smoke.material.uniforms, 'fire', throttle * Math.exp(-Math.max(0, t - LIFT_OFF)));
  }

  dispose(): void {
    this.scene.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const mesh = part as Mesh<BufferGeometry, ShaderMaterial | MeshStandardMaterial>;
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
  }
}

function set(uniforms: ShaderMaterial['uniforms'], name: string, value: number): void {
  const uniform = uniforms[name];
  if (uniform) uniform.value = value;
}

function ease(x: number): number {
  return x * x * (3 - 2 * x);
}

const paint = (color: string, roughness = 0.55, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });

function ring(radius: number, height: number, at: number, material: MeshStandardMaterial): Mesh {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, height, 48, 1), material);
  mesh.position.y = at;
  return mesh;
}

function createNozzle(size: number, material: MeshStandardMaterial): Mesh {
  const outline = [0.32, 0.4, 0.62, 0.82, 0.95, 1].map(
    (radius, i) => new Vector2(radius * size, -i * 0.42 * size),
  );
  return new Mesh(new LatheGeometry(outline, 28), material);
}

function createBooster(): Group {
  const group = new Group();
  const white = paint('#dcdad4');
  const dark = paint('#23252a', 0.7);
  const seam = paint('#8d8c88');
  const metal = paint('#5b5a58', 0.35, 0.8);
  metal.side = DoubleSide;
  group.add(ring(RADIUS, BOOSTER_LENGTH - 4.5, (BOOSTER_LENGTH - 4.5) / 2 + 1.5, white));
  group.add(ring(RADIUS + 0.03, 3, BOOSTER_LENGTH - 1.5, dark));
  group.add(ring(RADIUS + 0.06, 1.7, 0.9, dark));
  for (const at of [7.5, 13, 18.5, 23]) group.add(ring(RADIUS + 0.015, 0.09, at, seam));
  // Four small fins and a cable duct break up the plain cylinder.
  for (let i = 0; i < 4; i++) {
    const holder = new Group();
    holder.rotation.y = (i * Math.PI) / 2 + 0.35;
    const fin = new Mesh(new BoxGeometry(1.7, 2.6, 0.14), dark);
    fin.position.set(RADIUS + 0.7, 2.1, 0);
    holder.add(fin);
    group.add(holder);
  }
  const duct = new Mesh(new BoxGeometry(0.32, BOOSTER_LENGTH - 6, 0.3), seam);
  duct.position.set(0, BOOSTER_LENGTH / 2, RADIUS);
  group.add(duct);
  for (let i = 0; i < 5; i++) {
    const nozzle = createNozzle(0.62, metal);
    const angle = (i / 4) * 2 * Math.PI;
    if (i < 4) nozzle.position.set(Math.cos(angle) * 1.1, 0.1, Math.sin(angle) * 1.1);
    group.add(nozzle);
  }
  return group;
}

function createUpperStage(): Group {
  const group = new Group();
  const white = paint('#e4e2dc');
  const dark = paint('#23252a', 0.7);
  const metal = paint('#6b6967', 0.35, 0.8);
  metal.side = DoubleSide;
  group.add(ring(RADIUS, 6.4, 3.2, white));
  group.add(ring(RADIUS + 0.02, 0.5, 6.4, dark));
  const nose: Vector2[] = [new Vector2(RADIUS, 6.6)];
  for (let i = 0; i <= 14; i++) {
    const s = i / 14;
    nose.push(new Vector2(RADIUS * Math.sqrt(1 - s ** 2.2) + 0.001, 9 + s * 5));
  }
  group.add(new Mesh(new LatheGeometry(nose, 48), white));
  const nozzle = createNozzle(1, metal);
  nozzle.position.y = 0;
  group.add(nozzle);
  return group;
}

function createPad(): Group {
  const group = new Group();
  const concrete = paint('#4c4d4e', 0.95);
  const steel = paint('#3a3d42', 0.8);
  const base = new Mesh(new BoxGeometry(17, 2.6, 17), concrete);
  base.position.y = 1.3;
  group.add(base);
  // A lattice tower next to the rocket.
  const tower = new Group();
  const beam = (from: Vector3, to: Vector3, thickness: number) => {
    const length = from.distanceTo(to);
    const mesh = new Mesh(new BoxGeometry(thickness, length, thickness), steel);
    mesh.position.lerpVectors(from, to, 0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
    tower.add(mesh);
  };
  const side = 2.1;
  const corners = [
    [-side, -side],
    [side, -side],
    [side, side],
    [-side, side],
  ] as const;
  const FLOORS = 11;
  const FLOOR = 4.6;
  for (const [i, [x, z]] of corners.entries()) {
    beam(new Vector3(x, 0, z), new Vector3(x, FLOORS * FLOOR, z), 0.4);
    const [x2, z2] = corners[(i + 1) % 4] ?? [0, 0];
    for (let floor = 0; floor < FLOORS; floor++) {
      const low = floor * FLOOR;
      const high = low + FLOOR;
      beam(new Vector3(x, high, z), new Vector3(x2, high, z2), 0.24);
      const [a, b] = floor % 2 ? [low, high] : [high, low];
      beam(new Vector3(x, a, z), new Vector3(x2, b, z2), 0.16);
    }
  }
  tower.position.set(-10.5, 2.6, -3);
  group.add(tower);
  for (const at of [16, 31]) {
    const arm = new Mesh(new BoxGeometry(5.4, 0.6, 1), steel);
    arm.position.set(-5.9, at, -1.8);
    group.add(arm);
  }
  return group;
}

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }`;

/** The exhaust of an engine: a soft flame on a card that always turns its face to the camera. */
class Plume {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #eye = new Vector3();
  readonly #place = new Vector3();
  readonly #turned = new Quaternion();

  constructor() {
    const material = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        time: { value: 0 },
        power: { value: 0 },
        spread: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 along;
        void main() {
          along = vec2(uv.x * 2.0 - 1.0, 1.0 - uv.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float time;
        uniform float power;
        uniform float spread;
        varying vec2 along;
        ${NOISE}
        void main() {
          float v = along.y;
          float wide = mix(0.16 + 0.1 * v, 0.12 + 0.85 * sqrt(v), spread);
          float u = along.x / wide;
          float ragged = noise(vec2(along.x * 5.0, v * 9.0 - time * 26.0));
          float body = exp(-u * u * 2.6) * pow(1.0 - v, mix(1.3, 2.6, spread));
          body *= mix(0.65 + 0.7 * ragged, 0.9 + 0.2 * ragged, spread);
          float core = exp(-u * u * 9.0) * exp(-v * mix(4.0, 14.0, spread)) * 1.6;
          vec3 color = mix(vec3(1.0, 0.52, 0.2), vec3(0.75, 0.8, 1.0), spread * 0.75);
          float light = body * mix(1.5, 0.55, spread);
          gl_FragColor = vec4((color * light + vec3(1.0, 0.93, 0.82) * core) * power, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const card = new PlaneGeometry(1, 1);
    card.translate(0, -0.5, 0);
    this.mesh = new Mesh(card, material);
    this.mesh.position.y = -0.7;
    this.mesh.frustumCulled = false;
  }

  update(eye: Vector3, t: number, power: number, spread: number, length: number, width: number) {
    const { mesh } = this;
    mesh.visible = power > 0.001;
    if (!mesh.visible) return;
    const flicker = 1 + 0.05 * Math.sin(t * 113) + 0.04 * Math.sin(t * 71);
    mesh.scale.set(width * (7 + 22 * spread), length * power * flicker, 1);
    set(mesh.material.uniforms, 'time', t);
    set(mesh.material.uniforms, 'power', power);
    set(mesh.material.uniforms, 'spread', spread);
    // Turn round the flame's own axis until the card faces the camera.
    const parent = mesh.parent;
    if (!parent) return;
    parent.updateWorldMatrix(true, false);
    parent.getWorldPosition(this.#place);
    parent.getWorldQuaternion(this.#turned).invert();
    this.#eye.copy(eye).sub(this.#place).applyQuaternion(this.#turned);
    mesh.rotation.y = Math.atan2(this.#eye.x, this.#eye.z);
  }
}

/** Steam and smoke that roll out from under the rocket. */
function createSmoke(): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const random = createRandom(11);
  const card = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.index = card.index;
  geometry.setAttribute('position', card.getAttribute('position'));
  geometry.setAttribute('uv', card.getAttribute('uv'));
  geometry.instanceCount = SMOKE_PUFFS;
  const puffs = new Float32Array(SMOKE_PUFFS * 4);
  for (let i = 0; i < SMOKE_PUFFS; i++) {
    // When it starts, which way it rolls, how fast, and a number to tell puffs apart.
    puffs.set([(i / SMOKE_PUFFS) * 1.9, random() * 2 * Math.PI, 0.5 + random(), random()], i * 4);
  }
  geometry.setAttribute('puff', new InstancedBufferAttribute(puffs, 4));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, fire: { value: 0 }, sun: { value: SUN } },
    vertexShader: /* glsl */ `
      attribute vec4 puff;
      uniform float time;
      varying vec2 place;
      varying float age;
      varying float id;
      varying float near;
      void main() {
        place = uv * 2.0 - 1.0;
        age = max(0.0, time - puff.x);
        id = puff.w;
        float way = 30.0 * puff.z * (1.0 - exp(-age * 1.1)) + 3.0;
        near = 1.0 - smoothstep(4.0, 22.0, way);
        float size = 5.0 + 11.0 * sqrt(age) * (0.7 + 0.6 * puff.w);
        vec3 centre = vec3(cos(puff.y) * way, 1.5 + size * 0.28 + age * age * 0.5, sin(puff.y) * way);
        vec4 seen = viewMatrix * vec4(centre, 1.0);
        float turn = puff.w * 6.28 + age * 0.35 * (puff.w - 0.5);
        mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
        seen.xy += position.xy * size * step(0.0001, age);
        place = spin * place;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      uniform float fire;
      varying vec2 place;
      varying float age;
      varying float id;
      varying float near;
      ${NOISE}
      void main() {
        float r = length(place);
        vec2 at = place * 2.1 + id * 40.0;
        float lumps = noise(at) * 0.6 + noise(at * 2.3 + age * 0.3) * 0.4;
        float alpha = smoothstep(1.0, 0.25, r + (lumps - 0.5) * 0.75);
        alpha *= min(1.0, age * 5.0) * 0.62 * exp(-age * 0.16);
        vec3 color = mix(vec3(0.34, 0.33, 0.37), vec3(0.95, 0.85, 0.77), lumps * 0.8 + 0.12);
        color += vec3(1.0, 0.5, 0.18) * near * fire * 0.7;
        gl_FragColor = vec4(color, alpha);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
}
