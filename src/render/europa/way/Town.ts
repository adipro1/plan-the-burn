import {
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  ConeGeometry,
  CustomBlending,
  CylinderGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  OneFactor,
  type PerspectiveCamera,
  PlaneGeometry,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
  type WebGLRenderTarget,
  ZeroFactor,
} from 'three';
import { GLOW } from '../../land/outdoor.ts';
import { type HallModel, TownBase, baseLamps } from './TownBase.ts';
import {
  LEVEL,
  NIGHT,
  OUT,
  POOLS,
  WIDE,
  gable,
  paintGround,
  paintPools,
  paintWaves,
} from './townLight.ts';
import {
  BASE_AT,
  type Block,
  COAST,
  HALL_AT,
  type Lamp,
  type Street,
  inland,
  planTown,
  rise,
} from './townPlan.ts';

/** What burns in the town at a moment. */
export interface TownLights {
  /** Seconds since the first switch, and how many of them the light needs to the other end. */
  readonly wave: number;
  readonly spread: number;
  /** Share of the lights that burn before it, and after it. */
  readonly before: number;
  readonly after: number;
  /** The window of Mina, 0 to 1. */
  readonly mina: number;
}
const CARS = 16;

/** A small town at night on a coast, whose streets can switch their lights. */
export class Town {
  readonly #scene = new Scene();
  readonly #pictures: WebGLRenderTarget[];
  readonly #owned: { dispose(): void }[] = [];
  readonly #base: TownBase;
  readonly #cars: BufferAttribute;
  readonly #ways: readonly Street[];
  readonly #values = {
    wave: { value: 0 },
    spread: { value: 1 },
    before: { value: 0 },
    after: { value: 0 },
    mina: { value: 0 },
    clock: { value: 0 },
    dots: { value: 1 },
    pools: { value: null as Texture | null },
    paint: { value: null as Texture | null },
    waves: { value: null as Texture | null },
    noiseMap: { value: null as Texture | null },
  };

  constructor(gl: WebGLRenderer, noise: Texture, buildings: number, hall: HallModel | null) {
    const plan = planTown();
    const lamps = [...plan.lamps, ...baseLamps(buildings)];
    const [paint, pools, waves] = [
      paintGround(gl, noise, plan.streets),
      paintPools(gl, lamps),
      paintWaves(gl),
    ];
    this.#pictures = [paint, pools, waves];
    this.#values.noiseMap.value = noise;
    this.#values.paint.value = paint.texture;
    this.#values.pools.value = pools.texture;
    this.#values.waves.value = waves.texture;
    this.#base = this.#own(new TownBase(this.#values, hall, buildings));
    // Every car keeps to one of the first streets.
    this.#ways = plan.streets.slice(0, 4);
    const cars = this.#carDots();
    this.#cars = cars.geometry.getAttribute('position') as BufferAttribute;
    this.#scene.add(
      this.#sky(),
      this.#land(),
      this.#sea(),
      this.#blocks(gable(), plan.gables),
      this.#blocks(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), plan.boxes),
      this.#blocks(new CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0), plan.rounds),
      this.#blocks(new ConeGeometry(0.55, 1, 8).translate(0, 0.5, 0), plan.cones),
      this.#trees(plan.trees),
      ...this.#base.root.children.slice(),
      this.#paths(lamps.filter(({ wet }) => wet)),
      this.#lamps(lamps.filter(({ at, color }) => at < HALL_AT || color > 1)),
      cars,
    );
  }
  #own<T extends { dispose(): void }>(thing: T): T {
    this.#owned.push(thing);
    return thing;
  }
  #paint(vertexShader: string, fragmentShader: string): ShaderMaterial {
    return this.#own(new ShaderMaterial({ uniforms: this.#values, vertexShader, fragmentShader }));
  }
  /** For light that is added to what is there. What glows stays as it is. */
  #light(vertexShader: string, fragmentShader: string): ShaderMaterial {
    const material = this.#paint(vertexShader, fragmentShader);
    Object.assign(material, {
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
      transparent: true,
      depthWrite: false,
    });
    return material;
  }

  /** The haze over the horizon, and the warm breath of the town in it. */
  #sky(): Mesh {
    const material = this.#light(
      /* glsl */ `
        varying vec3 way;
        void main() {
          way = position;
          gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0);
        }`,
      /* glsl */ `
        varying vec3 way;
        ${NIGHT}
        ${LEVEL}
        void main() {
          vec3 ray = normalize(way);
          float up = max(0.0, ray.y);
          vec3 color = HAZE * (exp(-up * 9.0) + 0.35 * exp(-up * 2.2));
          color += WARM * 0.012 * levelOf(0.5) * exp(-up * 15.0) * exp(-pow((ray.x - 0.05) * 2.2, 2.0));
          gl_FragColor = vec4(color, 0.0);
          ${OUT}
        }`,
    );
    material.side = BackSide;
    material.depthTest = false;
    const mesh = new Mesh(this.#own(new SphereGeometry(1, 32, 24)), material);
    mesh.renderOrder = -1;
    mesh.frustumCulled = false;
    return mesh;
  }

  /** The land as a net whose rows follow the coast, so that the shore is smooth. */
  #land(): Mesh {
    const xs: number[] = [];
    for (let x = -1080; x <= 1080; x += 15) xs.push(x);
    for (let x = 1120, step = 50; x < 6000; x += step, step *= 1.25) {
      xs.push(x);
      xs.unshift(-x);
    }
    const vs = [-24, -8, 0, 2, 5, 9, 16, 25, 36, 50];
    for (let v = 66, step = 16; v < 7000; v += step, step = v > 620 ? step * 1.06 : 16) vs.push(v);
    const place = new Float32Array(xs.length * vs.length * 3);
    const index: number[] = [];
    vs.forEach((v, row) =>
      xs.forEach((x, i) => {
        const at = row * xs.length + i;
        const z = inland(x, v);
        place.set([x, rise(x, z), z], at * 3);
        if (!row || !i) return;
        index.push(at - xs.length - 1, at - xs.length, at - 1, at - 1, at - xs.length, at);
      }),
    );
    const shape = this.#own(new BufferGeometry());
    shape.setAttribute('position', new BufferAttribute(place, 3));
    shape.setIndex(index);
    shape.computeVertexNormals();
    return new Mesh(
      shape,
      this.#paint(
        /* glsl */ `
          varying vec3 place;
          varying vec3 side;
          void main() {
            place = position;
            side = normal;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        /* glsl */ `
          uniform sampler2D paint;
          varying vec3 place;
          varying vec3 side;
          ${GLOW}
          ${NIGHT}
          ${LEVEL}
          ${POOLS}
          void main() {
            vec3 stuff = texture2D(paint, place.xz / ${WIDE.toFixed(1)} + 0.5).rgb;
            vec3 light = DUSK * 0.85 + MOONLIGHT * max(0.0, dot(normalize(side), MOON));
            if (max(abs(place.x), abs(place.z)) < ${(WIDE / 2).toFixed(1)}) light += 1.15 * lightOn(place.xz);
            vec3 color = hazy(stuff * light, length(place - cameraPosition));
            gl_FragColor = vec4(color, 1.0 - glowOf(color));
            ${OUT}
          }`,
      ),
    );
  }

  #sea(): Mesh {
    const shape = this.#own(new PlaneGeometry(12000, 4200).rotateX(-Math.PI / 2));
    return new Mesh(
      shape.translate(0, 0, 1900),
      this.#paint(
        /* glsl */ `
          varying vec3 place;
          void main() {
            place = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        /* glsl */ `
          uniform sampler2D waves;
          uniform sampler2D noiseMap;
          uniform float clock;
          varying vec3 place;
          ${GLOW}
          ${NIGHT}
          ${LEVEL}
          ${COAST}
          ${POOLS}
          void main() {
            vec2 p = place.xz;
            vec3 ray = place - cameraPosition;
            float far = length(ray);
            ray /= far;
            float off = p.y - coast(p.x);
            // Two sizes of waves that cross each other, under slow patches of wind.
            vec2 a = texture2D(waves, mat2(0.921, 0.389, -0.389, 0.921) * p / 173.0 + clock * vec2(0.003, 0.0052)).rg - 0.5;
            vec2 b = texture2D(waves, mat2(0.825, -0.565, 0.565, 0.825) * p / 61.7 - clock * vec2(0.006, -0.011)).rg - 0.5;
            vec2 wind = texture2D(noiseMap, mat2(0.6, 0.8, -0.8, 0.6) * p / vec2(1900.0, 1100.0) + clock * 0.0004).rg;
            float calm = smoothstep(4.0, 130.0, off) * (0.45 + 0.9 * wind.r) + 0.2;
            vec2 c = texture2D(waves, mat2(0.174, 0.985, -0.985, 0.174) * p / 23.3 + clock * vec2(0.019, 0.008)).rg - 0.5;
            vec2 slope = (0.55 * a + 0.8 * b + 0.8 * c) * 0.42 * calm;
            vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
            float edge = 0.02 + 0.98 * pow(1.0 - max(dot(-ray, n), 0.0), 5.0);
            vec3 sea = vec3(0.0012, 0.0030, 0.0062) + HAZE * 2.6 * edge;
            // The path of the Moon: every wave that leans the right way is one glint of it.
            vec3 h = MOON - ray;
            vec2 miss = h.xz / h.y + slope;
            float path = exp(-dot(miss, miss) / 0.016) * 0.050 + exp(-dot(miss, miss) / 0.10) * 0.016;
            sea += vec3(0.62, 0.76, 1.0) * path * (0.6 + 0.8 * wind.g);
            // White water at the beach, and the lamps that stand right over it.
            float wash = sin(off * 0.55 - clock * 0.8 + 30.0 * a.x);
            sea += vec3(0.030, 0.038, 0.050) * smoothstep(7.0, 0.0, off) * smoothstep(0.1, 0.9, wash + 3.0 * b.y);
            sea += lightOn(p) * vec3(0.030, 0.036, 0.034) * (1.0 + 4.0 * b.y);
            vec3 color = hazy(sea, far);
            gl_FragColor = vec4(color, 1.0 - glowOf(color));
            ${OUT}
          }`,
      ),
    );
  }

  /** What each lamp at the shore draws on the water: a path towards whoever looks, broken by waves. */
  #paths(list: readonly Lamp[]): InstancedMesh {
    const shape = this.#own(new PlaneGeometry(1, 1).translate(0, 0.5, 0));
    const from = new Float32Array(list.flatMap(({ x, y, z }) => [x, y, z]));
    const about = new Float32Array(list.flatMap(({ at, power, color }) => [at, power, color]));
    shape.setAttribute('from', new InstancedBufferAttribute(from, 3));
    shape.setAttribute('about', new InstancedBufferAttribute(about, 3));
    const mesh = new InstancedMesh(
      shape,
      this.#light(
        /* glsl */ `
          attribute vec3 from;
          attribute vec3 about;
          varying vec2 at;
          varying vec2 place;
          varying vec3 color;
          ${NIGHT}
          ${LEVEL}
          void main() {
            vec2 way = cameraPosition.xz - from.xz;
            float far = length(way);
            way /= far;
            // The water mirrors a lamp a little in front of its foot. Waves pull that into a path.
            float near = far * from.y / (cameraPosition.y + from.y);
            at = vec2(position.x * 2.0, position.y);
            float along = near * 0.3 + position.y * (110.0 + 5.0 * from.y);
            place = from.xz + way * along + vec2(-way.y, way.x) * position.x * 30.0;
            float level = levelOf(about.x);
            color = (about.z < 0.5 ? WARM : WHITE) * about.y * level;
            gl_Position = projectionMatrix * viewMatrix * vec4(place.x, 0.12, place.y, 1.0);
          }`,
        /* glsl */ `
          uniform sampler2D waves;
          uniform float clock;
          varying vec2 at;
          varying vec2 place;
          varying vec3 color;
          ${NIGHT}
          void main() {
            float a = texture2D(waves, place / vec2(97.0, 41.0) + clock * vec2(0.004, 0.012)).g - 0.5;
            float b = texture2D(waves, place.yx / vec2(23.0, 61.0) - clock * vec2(0.017, 0.005)).r - 0.5;
            float glint = smoothstep(-0.10, 0.26, a + b);
            float core = exp(-pow(at.x + 0.5 * b, 2.0) * mix(34.0, 12.0, at.y));
            float wide = exp(-at.x * at.x * 5.0) * smoothstep(1.0, 0.7, abs(at.x));
            float fades = smoothstep(0.0, 0.07, at.y) * exp(-at.y * 3.4) * smoothstep(1.0, 0.75, at.y);
            vec3 light = color * fades * (0.52 * core * (0.25 + 1.1 * glint) + 0.075 * wide * (0.5 + 0.8 * glint));
            gl_FragColor = vec4(light, 0.0);
            ${OUT}
          }`,
      ),
      list.length,
    );
    const still = new Matrix4();
    list.forEach((_, i) => mesh.setMatrixAt(i, still));
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    return this.#own(mesh);
  }

  #blocks(shape: BufferGeometry, list: readonly Block[]): InstancedMesh {
    const mesh = new InstancedMesh(
      this.#own(shape),
      this.#paint(
        /* glsl */ `
          attribute vec4 about;
          attribute vec3 size;
          varying vec3 inside;
          varying vec3 side;
          varying vec3 place;
          varying vec3 worldSide;
          flat varying vec4 what;
          void main() {
            what = about;
            inside = position * size;
            side = normal;
            vec4 at = instanceMatrix * vec4(position, 1.0);
            place = at.xyz;
            worldSide = normalize(mat3(instanceMatrix) * (normal / (size * size)));
            gl_Position = projectionMatrix * modelViewMatrix * at;
          }`,
        /* glsl */ `
          uniform float clock;
          varying vec3 inside;
          varying vec3 side;
          varying vec3 place;
          varying vec3 worldSide;
          flat varying vec4 what;
          ${GLOW}
          ${NIGHT}
          ${LEVEL}
          ${POOLS}
          float dice(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
          void main() {
            float level = levelOf(what.x), seed = what.y;
            vec3 n = normalize(worldSide);
            bool roof = side.y > 0.3;
            vec3 stuff = roof
              ? mix(vec3(0.27, 0.10, 0.06), vec3(0.11, 0.115, 0.13), step(0.6, seed))
              : mix(vec3(0.58, 0.50, 0.38), vec3(0.64, 0.61, 0.58), seed);
            if (what.z > 0.5) stuff = vec3(0.50, 0.49, 0.46);
            if (what.z > 1.5) stuff = mix(vec3(0.62), vec3(0.34, 0.40, 0.46), step(0.5, seed));
            vec3 light = DUSK + MOONLIGHT * max(0.0, dot(n, MOON));
            // What the street lamps in front of it send up its wall.
            light += lightOn(place.xz + n.xz * 6.0) * exp(-(inside.y - 1.0) / (what.z > 0.5 ? 26.0 : 8.0)) * (roof ? 0.10 : 0.62);
            vec3 color = stuff * light;
            if (!roof && side.y > -0.5 && what.z < 0.5) {
              vec2 at = vec2(abs(side.x) > 0.5 ? inside.z : inside.x, inside.y - 1.7) / vec2(2.7, 2.9);
              vec2 in_ = abs(fract(at) - 0.5);
              float glass = step(in_.x, 0.27) * step(in_.y, 0.29) * step(0.0, at.y);
              float mine = dice(vec3(floor(at), seed * 91.0 + side.x * 3.0 + side.z * 7.0));
              // Somebody always goes to bed, and somebody always gets up.
              float lit = step(0.004, level) * step(mine, level * 0.8 + 0.02 * level * sin(clock * 0.5 + mine * 60.0));
              vec3 lamp = mix(WARM, vec3(1.0, 0.70, 0.36), fract(mine * 13.0)) * (0.35 + 0.6 * fract(mine * 29.0));
              color = mix(color, vec3(0.006, 0.009, 0.015) + lamp * lit * 1.2, glass);
            }
            color = hazy(color, length(place - cameraPosition));
            gl_FragColor = vec4(color, 1.0 - glowOf(color));
            ${OUT}
          }`,
      ),
      list.length,
    );
    const about = new Float32Array(list.length * 4);
    const size = new Float32Array(list.length * 3);
    list.forEach((one, i) => {
      about.set([one.at, ((i * 7919) % 997) / 997, one.kind, 0], i * 4);
      size.set(one.size, i * 3);
      AT.set(one.x, one.y, one.z);
      mesh.setMatrixAt(
        i,
        PUT.compose(AT, SPIN.setFromAxisAngle(UP, one.turn), SIZE.fromArray(one.size)),
      );
    });
    shape.setAttribute('about', new InstancedBufferAttribute(about, 4));
    shape.setAttribute('size', new InstancedBufferAttribute(size, 3));
    mesh.frustumCulled = false;
    return this.#own(mesh);
  }

  #trees(list: readonly (readonly [number, number, number])[]): InstancedMesh {
    const mesh = new InstancedMesh(
      this.#own(new SphereGeometry(0.42, 7, 5).scale(1, 1.15, 1).translate(0, 0.45, 0)),
      this.#paint(
        /* glsl */ `
          varying vec3 place;
          varying vec3 side;
          varying float up;
          void main() {
            vec4 at = instanceMatrix * vec4(position, 1.0);
            place = at.xyz;
            side = normal;
            up = position.y;
            gl_Position = projectionMatrix * modelViewMatrix * at;
          }`,
        /* glsl */ `
          varying vec3 place;
          varying vec3 side;
          varying float up;
          ${GLOW}
          ${NIGHT}
          ${LEVEL}
          ${POOLS}
          void main() {
            vec3 light = DUSK + MOONLIGHT * max(0.0, dot(normalize(side), MOON));
            light += lightOn(place.xz) * 0.55 * exp(-up * 1.6);
            vec3 color = hazy(vec3(0.10, 0.16, 0.085) * light * (0.5 + 0.6 * up), length(place - cameraPosition));
            gl_FragColor = vec4(color, 1.0 - glowOf(color));
            ${OUT}
          }`,
      ),
      list.length,
    );
    list.forEach(([x, z, high], i) =>
      mesh.setMatrixAt(i, PUT.makeScale(high, high, high).setPosition(x, rise(x, z) - 0.5, z)),
    );
    mesh.frustumCulled = false;
    return this.#own(mesh);
  }

  /** Every lamp as a small light of its own. They only add light. */
  #lamps(list: readonly Lamp[]): Points {
    const place = new Float32Array(list.flatMap(({ x, y, z }) => [x, y, z]));
    const about = new Float32Array(
      list.flatMap(({ at, power, color }, i) => [at, power, color, ((i * 617) % 101) / 101]),
    );
    return this.#dotsOf(
      place,
      about,
      /* glsl */ `
        float level = levelOf(about.x);
        // On a quiet night most of them are off. One that is switched on flares up for a moment.
        float on = smoothstep(about.w, about.w + 0.08, level * 1.08) * (0.6 + 0.5 * level);
        float since = (wave - about.x * spread - 0.12) / 0.22;
        on *= 1.0 + 0.9 * step(before, after - 0.01) * exp(-since * since);
        color = about.z < 0.5 ? WARM : about.z < 1.5 ? WHITE : vec3(1.0, 0.08, 0.04);
        if (about.z > 1.5) on = level * smoothstep(0.2, 0.7, sin(clock * 2.1));
        wide = 12.0 * (0.7 + 0.3 * about.y);
        if (about.z > 2.5) { on = mina * 2.6; color = vec3(1.0, 0.60, 0.25); wide = 25.0; }
        color *= on * about.y;`,
    );
  }

  /** A few cars that are always on their way. */
  #carDots(): Points {
    const about = new Float32Array(CARS * 4);
    for (let i = 0; i < CARS; i++) about.set([0.5, 1, i % 2, 0], i * 4);
    return this.#dotsOf(
      new Float32Array(CARS * 3),
      about,
      /* glsl */ `
        color = (about.z < 0.5 ? vec3(0.9, 0.84, 0.72) : vec3(0.6, 0.06, 0.03)) * smoothstep(0.0, 0.2, levelOf(0.5));
        wide = 6.0;`,
    );
  }
  #drive(clock: number): void {
    for (let i = 0; i < CARS; i++) {
      const { way } = this.#ways[i % this.#ways.length] ?? { way: [] };
      const last = way.length - 1;
      const goes = (i * 0.618 + clock * (0.9 + (i % 5) * 0.14) * (1 / Math.max(1, last))) % 1;
      const at = (i % 2 ? goes : 1 - goes) * last;
      const [a, b] = [way[Math.floor(at)], way[Math.min(last, Math.floor(at) + 1)]];
      if (!a || !b) continue;
      const s = at % 1;
      const [x, z] = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
      this.#cars.setXYZ(i, x, rise(x, z) + 1.3, z + (i % 2 ? 1.6 : -1.6));
    }
    this.#cars.needsUpdate = true;
  }

  #dotsOf(place: Float32Array, about: Float32Array, says: string): Points {
    const shape = this.#own(new BufferGeometry());
    shape.setAttribute('position', new BufferAttribute(place, 3));
    shape.setAttribute('about', new BufferAttribute(about, 4));
    const points = new Points(
      shape,
      this.#light(
        /* glsl */ `
          attribute vec4 about;
          uniform float clock;
          uniform float dots;
          uniform float mina;
          varying vec3 color;
          ${NIGHT}
          ${LEVEL}
          void main() {
            float wide = 1.0;
            ${says}
            vec4 seen = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * seen;
            gl_PointSize = clamp(wide * dots / -seen.z, 2.0, 90.0);
          }`,
        /* glsl */ `
          varying vec3 color;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            vec3 light = color * (2.6 * smoothstep(0.24, 0.06, r) + 0.20 * exp(-r * 4.0) * smoothstep(1.0, 0.5, r));
            gl_FragColor = vec4(light, 0.0);
            ${OUT}
          }`,
      ),
    );
    points.frustumCulled = false;
    points.renderOrder = 2;
    return points;
  }

  set({ wave, spread, before, after, mina }: TownLights, clock: number): void {
    const to = this.#values;
    to.wave.value = wave;
    to.spread.value = spread;
    to.before.value = before;
    to.after.value = after;
    to.mina.value = mina;
    to.clock.value = clock;
    this.#drive(clock);
  }
  draw(gl: WebGLRenderer, camera: PerspectiveCamera, high: number): void {
    this.#values.dots.value = high / (2 * Math.tan((camera.fov * Math.PI) / 360));
    gl.render(this.#scene, camera);
  }
  dispose(): void {
    for (const one of this.#pictures) one.dispose();
    for (const one of this.#owned) one.dispose();
  }
}

/** Into so many steps the wave is divided for the ear. */
const STEPS = 9;
/** How many of them have been switched after `wave` seconds. The base and the hall come on top. */
export const switched = (wave: number, spread: number): number => {
  let count = Math.min(STEPS, Math.max(0, Math.ceil((wave / spread) * STEPS)));
  if (wave > BASE_AT * spread) count++;
  return count;
};
export const hallIsOn = (wave: number, spread: number): boolean => wave > HALL_AT * spread;

const AT = new Vector3();
const SIZE = new Vector3();
const UP = new Vector3(0, 1, 0);
const SPIN = new Quaternion();
const PUT = new Matrix4();
