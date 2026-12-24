import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Mesh,
  MeshStandardMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PMREMGenerator,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
} from 'three';

const MOST = 420;

/** Cold gas from the small thrusters, sparks and frost: soft dots, drawn in one go. */
export class Puffs {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly #place = new BufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage);
  readonly #shade = new BufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage);
  readonly #size = new BufferAttribute(new Float32Array(MOST), 1).setUsage(DynamicDrawUsage);
  readonly #speed = new Float32Array(MOST * 3);
  /** Seconds left, all seconds, size at birth, growth. */
  readonly #life = new Float32Array(MOST * 4);
  readonly #color = new Float32Array(MOST * 4);
  #next = 0;
  /** How much light falls on the gas. */
  light = 1;

  constructor() {
    const shape = new BufferGeometry();
    shape.setAttribute('position', this.#place);
    shape.setAttribute('shade', this.#shade);
    shape.setAttribute('size', this.#size);
    this.points = new Points(
      shape,
      new ShaderMaterial({
        uniforms: { high: { value: 700 } },
        vertexShader: /* glsl */ `
          attribute vec4 shade;
          attribute float size;
          uniform float high;
          varying vec4 color;
          void main() {
            color = shade;
            vec4 at = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * at;
            gl_PointSize = shade.a <= 0.0 && shade.g <= 0.0 ? 0.0 : min(260.0, max(1.2, size * high * projectionMatrix[1][1] / -at.z));
          }`,
        fragmentShader: /* glsl */ `
          varying vec4 color;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            float soft = 1.0 - smoothstep(0.0, 1.0, r);
            gl_FragColor = color * soft * soft;
          }`,
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
  }

  /** One dot. `glow` 0 is lit by the Sun, 1 shines by itself. */
  add(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    seconds: number,
    size: number,
    grow: number,
    r: number,
    g: number,
    b: number,
    alpha: number,
  ): void {
    const i = this.#next;
    this.#next = (i + 1) % MOST;
    this.#place.setXYZ(i, x, y, z);
    this.#speed.set([vx, vy, vz], i * 3);
    this.#life[i * 4] = this.#life[i * 4 + 1] = seconds;
    this.#life[i * 4 + 2] = size;
    this.#life[i * 4 + 3] = grow;
    this.#color[i * 4] = r;
    this.#color[i * 4 + 1] = g;
    this.#color[i * 4 + 2] = b;
    this.#color[i * 4 + 3] = alpha;
  }

  /** A short jet from a nozzle. `to` is the way of the gas. */
  jet(from: Vector3, to: Vector3, strength: number): void {
    const count = Math.round(5 + 7 * strength);
    for (let i = 0; i < count; i++) {
      const fast = (1.6 + 2.4 * Math.random()) * (0.6 + 0.5 * strength);
      const wide = 0.34;
      this.add(
        from.x + to.x * 0.05,
        from.y + to.y * 0.05,
        from.z + to.z * 0.05,
        to.x * fast + (Math.random() - 0.5) * wide,
        to.y * fast + (Math.random() - 0.5) * wide,
        to.z * fast + (Math.random() - 0.5) * wide,
        0.3 + Math.random() * 0.4,
        0.05,
        0.75,
        0.8 * this.light,
        0.88 * this.light,
        this.light,
        0.1,
      );
    }
  }

  sparks(at: Vector3, count: number, speed: number): void {
    for (let i = 0; i < count; i++)
      this.add(
        at.x,
        at.y,
        at.z,
        (Math.random() - 0.5) * speed,
        (Math.random() - 0.5) * speed,
        (Math.random() - 0.5) * speed,
        0.4 + Math.random() * 0.8,
        0.02 + Math.random() * 0.03,
        0,
        1,
        0.86,
        0.6,
        0,
      );
  }

  clear(): void {
    this.#life.fill(0);
  }

  update(seconds: number, high: number): void {
    const uniform = this.points.material.uniforms['high'];
    if (uniform) uniform.value = high / 2;
    const life = this.#life;
    for (let i = 0; i < MOST; i++) {
      const left = (life[i * 4] ?? 0) - seconds;
      life[i * 4] = Math.max(0, left);
      if (left <= 0) {
        this.#shade.setXYZW(i, 0, 0, 0, 0);
        this.#size.setX(i, 0);
        continue;
      }
      const all = life[i * 4 + 1] ?? 1;
      const share = left / all;
      this.#place.setXYZ(
        i,
        this.#place.getX(i) + (this.#speed[i * 3] ?? 0) * seconds,
        this.#place.getY(i) + (this.#speed[i * 3 + 1] ?? 0) * seconds,
        this.#place.getZ(i) + (this.#speed[i * 3 + 2] ?? 0) * seconds,
      );
      const age = all - left;
      this.#size.setX(i, (life[i * 4 + 2] ?? 0) + (life[i * 4 + 3] ?? 0) * age);
      // Gas thins out as it spreads.
      const thin = share * share * 0.55;
      this.#shade.setXYZW(
        i,
        (this.#color[i * 4] ?? 0) * thin,
        (this.#color[i * 4 + 1] ?? 0) * thin,
        (this.#color[i * 4 + 2] ?? 0) * thin,
        (this.#color[i * 4 + 3] ?? 0) * thin,
      );
    }
    this.#place.needsUpdate = this.#shade.needsUpdate = this.#size.needsUpdate = true;
  }
}

/** The pale flame of the main engine. In empty space it fans out and is hardly seen. */
export class Flame {
  readonly mesh: Mesh<ConeGeometry, ShaderMaterial>;
  constructor() {
    this.mesh = new Mesh(
      // The tip sits in the nozzle, and the gas goes to -x.
      new ConeGeometry(1, 1, 40, 12, true).rotateZ(-Math.PI / 2).translate(-0.5, 0, 0),
      new ShaderMaterial({
        uniforms: { power: { value: 0 }, time: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec3 at;
          varying vec3 side;
          varying vec3 view;
          void main() {
            at = position;
            side = normalize(normalMatrix * normal);
            vec4 seen = modelViewMatrix * vec4(position, 1.0);
            view = normalize(-seen.xyz);
            gl_Position = projectionMatrix * seen;
          }`,
        fragmentShader: /* glsl */ `
          uniform float power;
          uniform float time;
          varying vec3 at;
          varying vec3 side;
          varying vec3 view;
          void main() {
            float down = -at.x;
            float facing = abs(dot(side, view));
            float core = pow(facing, 2.2) * exp(-down * 3.6);
            float shocks = 0.7 + 0.3 * sin(down * 46.0 - time * 21.0) * exp(-down * 7.0);
            vec3 color = mix(vec3(0.25, 0.42, 1.0), vec3(1.0, 0.82, 0.66), exp(-down * 9.0));
            gl_FragColor = vec4(color * core * shocks * power * 1.5, 1.0);
          }`,
        blending: AdditiveBlending,
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
  }
  set(power: number, time: number): void {
    const { power: now, time: clock } = this.mesh.material.uniforms;
    if (now) now.value = power;
    if (clock) clock.value = time;
    this.mesh.visible = power > 0.005;
  }
}

const RINGS = 9;
const RAYS = 18;
type Fold = (rho: number, turn: number) => readonly [x: number, y: number, z: number];

/** The net: packed in its tube, flying open, and wrapped around what it has caught. */
export class Net {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;

  /** `r` is the size of the thing, m. */
  constructor(r: number) {
    const wide = Math.max(1.15, r * 2.3);
    const open: Fold = (rho, turn) => [
      0.5 * rho * rho - 0.2 + 0.05 * Math.cos(turn * 4) * rho,
      Math.cos(turn) * rho * wide * (1 + 0.12 * Math.cos(turn * 4)),
      Math.sin(turn) * rho * wide * (1 + 0.12 * Math.cos(turn * 4)),
    ];
    const packed: Fold = (rho, turn) => [
      0.12 * Math.sin(turn * 5 + rho * 9),
      Math.cos(turn) * rho * 0.2,
      Math.sin(turn) * rho * 0.2,
    ];
    const wrapped: Fold = (rho, turn) => {
      // The middle lies on the side that we see, and the rim closes behind the thing.
      const around = rho * 2.85;
      const loose = r * (1.05 + 0.07 * Math.sin(turn * 5 + rho * 11));
      return [
        -Math.cos(around) * loose,
        Math.sin(around) * Math.cos(turn) * loose,
        Math.sin(around) * Math.sin(turn) * loose,
      ];
    };
    const shapes = [open, packed, wrapped].map((fold) => cords(fold));
    const [first, second, third] = shapes;
    const geometry = new BufferGeometry();
    if (first && second && third) {
      geometry.setAttribute('position', new BufferAttribute(first, 3));
      geometry.morphAttributes['position'] = [
        new BufferAttribute(second, 3),
        new BufferAttribute(third, 3),
      ];
    }
    geometry.computeVertexNormals();
    this.mesh = new Mesh(
      geometry,
      new MeshStandardMaterial({ color: 0xf6f0dc, roughness: 0.75, side: DoubleSide }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }

  /** 0 is packed, 1 is open, 2 lies around the thing. */
  fold(state: number): void {
    const shares = this.mesh.morphTargetInfluences;
    if (!shares) return;
    shares[0] = Math.max(0, 1 - state);
    shares[1] = Math.min(1, Math.max(0, state - 1));
    this.mesh.visible = state > 0.001;
  }
}

/** Thin square cords along the rays and around the rings. */
function cords(fold: Fold): Float32Array {
  const list: number[] = [];
  const thick = 0.0085;
  const cord = (a: readonly number[], b: readonly number[]) => {
    const [ax = 0, ay = 0, az = 0] = a;
    const [bx = 0, by = 0, bz = 0] = b;
    const way = new Vector3(bx - ax, by - ay, bz - az).normalize();
    const side = new Vector3(0.31, 0.87, 0.38).cross(way).normalize().multiplyScalar(thick);
    const up = side.clone().cross(way);
    const corner = (from: readonly number[], i: number): number[] => {
      const [s, u] = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ][i % 4] ?? [0, 0];
      return [
        (from[0] ?? 0) + side.x * (s ?? 0) + up.x * (u ?? 0),
        (from[1] ?? 0) + side.y * (s ?? 0) + up.y * (u ?? 0),
        (from[2] ?? 0) + side.z * (s ?? 0) + up.z * (u ?? 0),
      ];
    };
    for (let i = 0; i < 4; i++)
      list.push(
        ...corner(a, i),
        ...corner(b, i),
        ...corner(a, i + 1),
        ...corner(a, i + 1),
        ...corner(b, i),
        ...corner(b, i + 1),
      );
  };
  for (let j = 0; j < RAYS; j++) {
    const turn = (j / RAYS) * Math.PI * 2;
    const next = ((j + 1) / RAYS) * Math.PI * 2;
    for (let i = 0; i < RINGS; i++) {
      const [from, to] = [i / RINGS, (i + 1) / RINGS];
      cord(fold(from, turn), fold(to, turn));
      cord(fold(to, turn), fold(to, next));
    }
  }
  return Float32Array.from(list);
}

/** What shiny parts mirror: a dark sky, the bright Earth below, and its thin blue edge. */
export function spaceMirror(gl: WebGLRenderer, noise: Texture): Texture {
  const scene = new Scene();
  const ball = new Mesh(
    new SphereGeometry(1, 32, 24),
    new ShaderMaterial({
      side: BackSide,
      uniforms: { noiseMap: { value: noise } },
      vertexShader:
        'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        varying vec3 d;
        uniform sampler2D noiseMap;
        void main() {
          vec3 n = normalize(d);
          float over = n.y + 0.38;
          vec2 at = n.xz / max(0.14, -n.y);
          float clouds = 0.1 + 0.8 * smoothstep(0.42, 0.75, texture2D(noiseMap, at * 0.06).r);
          vec3 earth = mix(vec3(0.03, 0.08, 0.18), vec3(0.72), clouds) * 3.4;
          vec3 color = mix(earth, vec3(0.6, 1.0, 1.9), smoothstep(-0.13, 0.0, over));
          if (over > 0.0) color = vec3(0.4, 0.9, 2.0) * exp(-over * 38.0) + 0.018;
          // A little of the white craft itself, so that metal never looks like a black hole.
          color += vec3(0.10, 0.11, 0.13) * smoothstep(0.1, 0.9, abs(n.x));
          gl_FragColor = vec4(color, 1.0);
        }`,
    }),
  );
  scene.add(ball);
  const maker = new PMREMGenerator(gl);
  const { texture } = maker.fromScene(scene, 0, 0.1, 100, { size: 256 });
  maker.dispose();
  ball.geometry.dispose();
  ball.material.dispose();
  return texture;
}
