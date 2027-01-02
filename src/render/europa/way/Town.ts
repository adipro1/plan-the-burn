import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CustomBlending,
  CylinderGeometry,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MirroredRepeatWrapping,
  OneFactor,
  OrthographicCamera,
  type PerspectiveCamera,
  PlaneGeometry,
  Points,
  Quaternion,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
  ZeroFactor,
} from 'three';
import { GLOW } from '../../land/outdoor.ts';
import {
  ACROSS,
  ALONG,
  type Block,
  COAST,
  ENDS,
  GROUPS,
  type Lamp,
  ends,
  planTown,
} from './townPlan.ts';

/** m from one side of the painted ground to the other. */
const WIDE = 2200;
/** How far the land goes on behind it, until the haze has it. */
const FAR = 9000;
const MOON = new Vector3(-0.34, 0.5, -0.8).normalize();

/** How many of the lights burn, for a quarter that is switched as number `g`. */
const LEVEL = /* glsl */ `
  uniform float wave;
  uniform float before;
  uniform float after;
  float levelOf(float g) { return g < -0.5 ? 1.0 : mix(before, after, smoothstep(0.0, 0.3, wave - g)); }`;
const NIGHT = /* glsl */ `
  const vec3 MOON = vec3(${MOON.toArray()
    .map((one) => one.toFixed(4))
    .join(', ')});
  const vec3 WARM = vec3(1.0, 0.56, 0.21);
  const vec3 WHITE = vec3(0.86, 0.93, 1.0);
  // Distance swallows the colours of a night.
  vec3 hazy(vec3 color, float far) { return mix(vec3(0.0034, 0.0056, 0.0110), color, exp(-max(0.0, far - 650.0) / 620.0)); }`;
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

/** A small town at night on a coast, whose quarters can switch their lights. */
export class Town {
  readonly #scene = new Scene();
  readonly #pools: WebGLRenderTarget;
  readonly #paint: WebGLRenderTarget;
  readonly #owned: { dispose(): void }[] = [];
  readonly #values = {
    wave: { value: 0 },
    before: { value: 0.4 },
    after: { value: 0.4 },
    clock: { value: 0 },
    dots: { value: 1 },
    pools: { value: null as Texture | null },
    paint: { value: null as Texture | null },
    noiseMap: { value: null as Texture | null },
  };

  constructor(gl: WebGLRenderer, noise: Texture, buildings: number) {
    const plan = planTown(buildings);
    this.#values.noiseMap.value = noise;
    this.#paint = paintGround(gl, noise);
    this.#pools = paintPools(gl, plan.lamps);
    this.#values.paint.value = this.#paint.texture;
    this.#values.pools.value = this.#pools.texture;
    this.#scene.add(
      this.#ground(),
      this.#blocks(gable(), plan.gables),
      this.#blocks(new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), plan.boxes),
      this.#blocks(new CylinderGeometry(0.5, 0.5, 1, 18).translate(0, 0.5, 0), plan.rounds),
      this.#trees(plan.trees),
      this.#lamps(plan.lamps),
      this.#cars(),
    );
  }
  #own<T extends { dispose(): void }>(thing: T): T {
    this.#owned.push(thing);
    return thing;
  }

  #ground(): Mesh {
    const ground = new Mesh(
      this.#own(new PlaneGeometry(FAR, FAR).rotateX(-Math.PI / 2)),
      this.#own(
        new ShaderMaterial({
          uniforms: this.#values,
          vertexShader: /* glsl */ `
            varying vec3 place;
            void main() {
              place = position;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
          fragmentShader: /* glsl */ `
            uniform sampler2D pools;
            uniform sampler2D paint;
            uniform sampler2D noiseMap;
            uniform float clock;
            varying vec3 place;
            ${GLOW}
            ${NIGHT}
            ${LEVEL}
            ${COAST}
            vec3 lightOn(vec2 p) {
              vec4 pool = texture2D(pools, p / ${WIDE.toFixed(1)} + 0.5);
              float all = max(pool.r + pool.g, 1e-4);
              float level = levelOf(floor(pool.b / all + 0.5));
              return (WARM * pool.r + WHITE * pool.g) * level * (0.45 + 0.75 * level);
            }
            void main() {
              vec2 p = place.xz;
              vec3 ray = place - cameraPosition;
              float far = length(ray);
              ray /= far;
              float out_ = p.y - coast(p.x);
              vec3 color = vec3(0.0);
              if (out_ < 3.0) {
                vec3 stuff = texture2D(paint, p / ${WIDE.toFixed(1)} + 0.5).rgb;
                color = stuff * (vec3(0.062, 0.084, 0.135) + 1.25 * lightOn(p));
              }
              if (out_ > -1.0) {
                vec2 a = texture2D(noiseMap, p / 47.0 + clock * vec2(0.012, 0.018)).rg - 0.5;
                vec2 b = texture2D(noiseMap, p / 13.0 - clock * vec2(0.021, 0.013)).rg - 0.5;
                vec3 n = normalize(vec3((0.6 * a.x + b.x) * 0.2, 1.0, (0.6 * a.y + b.y) * 0.2));
                vec3 back = reflect(ray, n);
                float shine = pow(max(dot(back, MOON), 0.0), 150.0) * 0.30 + pow(max(dot(back, MOON), 0.0), 12.0) * 0.016;
                float edge = 0.03 + 0.97 * pow(1.0 - max(dot(-ray, n), 0.0), 5.0);
                vec3 sea = vec3(0.0016, 0.0042, 0.0078) + vec3(0.022, 0.034, 0.058) * edge + vec3(0.72, 0.84, 1.0) * shine;
                // The lamps of the shore stretch over the water towards whoever looks.
                vec2 towards = normalize(ray.xz);
                vec3 lamps = vec3(0.0);
                for (int i = 0; i < 7; i++) {
                  float s = (float(i) + 0.4 + 0.6 * b.x) * 15.0 + out_ * 0.35;
                  vec2 q = p + towards * s + vec2(n.x, 0.0) * 34.0;
                  lamps += lightOn(q) * step(q.y - coast(q.x), 4.0);
                }
                sea += lamps * 0.10 * (0.55 + 1.5 * max(a.y + b.y, 0.0)) * exp(-max(out_, 0.0) / 95.0);
                // White water at the beach.
                float wash = sin(out_ * 0.55 - clock * 0.8 + 5.0 * a.x);
                sea += vec3(0.05, 0.062, 0.08) * smoothstep(7.0, 0.0, out_) * smoothstep(0.1, 0.9, wash + 3.0 * b.y);
                // A lamp on a pier or a boat shines straight on it.
                sea += lightOn(p) * vec3(0.035, 0.05, 0.055);
                color = mix(color, sea, smoothstep(-1.0, 2.0, out_));
              }
              color = hazy(color, far);
              gl_FragColor = vec4(color, 1.0 - glowOf(color));
              ${OUT}
            }`,
        }),
      ),
    );
    return ground;
  }

  #blocks(shape: BufferGeometry, list: readonly Block[]): InstancedMesh {
    const mesh = new InstancedMesh(
      this.#own(shape),
      this.#own(
        new ShaderMaterial({
          uniforms: this.#values,
          vertexShader: /* glsl */ `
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
          fragmentShader: /* glsl */ `
            uniform sampler2D pools;
            uniform float clock;
            varying vec3 inside;
            varying vec3 side;
            varying vec3 place;
            varying vec3 worldSide;
            flat varying vec4 what;
            ${GLOW}
            ${NIGHT}
            ${LEVEL}
            float dice(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
            void main() {
              float level = levelOf(what.x), seed = what.y;
              vec3 n = normalize(worldSide);
              bool roof = side.y > 0.3;
              vec3 stuff = roof
                ? mix(vec3(0.20, 0.075, 0.045), vec3(0.085, 0.09, 0.105), step(0.6, seed))
                : mix(vec3(0.55, 0.50, 0.42), vec3(0.62, 0.60, 0.58), seed);
              if (what.z > 0.5) stuff = roof ? vec3(0.16, 0.17, 0.19) : vec3(0.42, 0.45, 0.49);
              if (what.z > 1.5) stuff = vec3(0.72);
              vec3 light = vec3(0.034, 0.046, 0.078) + vec3(0.085, 0.108, 0.16) * max(0.0, dot(n, MOON));
              // What the street lamps in front of it send up its wall.
              vec4 pool = texture2D(pools, (place.xz + n.xz * 7.0) / ${WIDE.toFixed(1)} + 0.5);
              float up = what.z > 1.5 ? exp(-place.y / 42.0) * 2.0 : exp(-place.y / 7.0);
              light += (WARM * pool.r + WHITE * pool.g) * level * up * (roof ? 0.10 : 0.55);
              vec3 color = stuff * light;
              if (!roof && side.y > -0.5 && what.z < 1.5) {
                float along = abs(side.x) > 0.5 ? inside.z : inside.x;
                vec2 cell = what.z > 0.5 ? vec2(4.2, 4.0) : vec2(2.7, 2.9);
                vec2 at = vec2(along, inside.y - 0.5) / cell;
                vec2 in_ = abs(fract(at) - 0.5);
                float glass = step(in_.x, 0.27) * step(in_.y, 0.29) * step(0.0, at.y);
                float mine = dice(vec3(floor(at), seed * 91.0 + side.x * 3.0 + side.z * 7.0));
                // Somebody always goes to bed, and somebody always gets up.
                float lit = step(mine, level * 0.74 + 0.02 * sin(clock * 0.5 + mine * 60.0));
                vec3 lamp = mix(WARM, vec3(1.0, 0.83, 0.56), fract(mine * 13.0)) * (0.7 + 0.7 * fract(mine * 29.0));
                if (what.z > 0.5) lamp = WHITE * 0.75;
                color = mix(color, vec3(0.006, 0.009, 0.015) + lamp * lit * 1.15, glass);
              }
              color = hazy(color, length(place - cameraPosition));
              gl_FragColor = vec4(color, 1.0 - glowOf(color));
              ${OUT}
            }`,
        }),
      ),
      list.length,
    );
    const about = new Float32Array(list.length * 4);
    const size = new Float32Array(list.length * 3);
    list.forEach((one, i) => {
      about.set([one.group, ((i * 7919) % 997) / 997, one.kind, 0], i * 4);
      size.set(one.size, i * 3);
      AT.set(one.x, one.up ?? 0, one.z);
      mesh.setMatrixAt(
        i,
        PUT.compose(AT, SPIN.setFromAxisAngle(UP, one.turn), SIZE.fromArray(one.size)),
      );
    });
    shape.setAttribute('about', new InstancedBufferAttribute(about, 4));
    shape.setAttribute('size', new InstancedBufferAttribute(size, 3));
    mesh.frustumCulled = false;
    this.#own(mesh);
    return mesh;
  }

  #trees(list: readonly (readonly [number, number, number])[]): InstancedMesh {
    const mesh = new InstancedMesh(
      this.#own(new ConeGeometry(0.36, 1, 6).translate(0, 0.5, 0)),
      this.#own(
        new ShaderMaterial({
          uniforms: this.#values,
          vertexShader: /* glsl */ `
            varying vec3 place;
            varying vec3 side;
            void main() {
              vec4 at = instanceMatrix * vec4(position, 1.0);
              place = at.xyz;
              side = normal;
              gl_Position = projectionMatrix * modelViewMatrix * at;
            }`,
          fragmentShader: /* glsl */ `
            uniform sampler2D pools;
            varying vec3 place;
            varying vec3 side;
            ${GLOW}
            ${NIGHT}
            ${LEVEL}
            void main() {
              vec4 pool = texture2D(pools, place.xz / ${WIDE.toFixed(1)} + 0.5);
              float level = levelOf(floor(pool.b / max(pool.r + pool.g, 1e-4) + 0.5));
              vec3 light = vec3(0.05, 0.068, 0.11) + vec3(0.09, 0.115, 0.17) * max(0.0, dot(normalize(side), MOON));
              light += (WARM * pool.r + WHITE * pool.g) * level * 0.4 * exp(-place.y / 9.0);
              vec3 color = hazy(vec3(0.10, 0.16, 0.085) * light, length(place - cameraPosition));
              gl_FragColor = vec4(color, 1.0 - glowOf(color));
              ${OUT}
            }`,
        }),
      ),
      list.length,
    );
    list.forEach(([x, z, high], i) =>
      mesh.setMatrixAt(i, PUT.makeScale(high, high, high).setPosition(x, 0, z)),
    );
    mesh.frustumCulled = false;
    this.#own(mesh);
    return mesh;
  }

  /** Every lamp as a small light of its own. They only add light. */
  #lamps(list: readonly Lamp[]): Points {
    const place = new Float32Array(list.flatMap(({ x, y, z }) => [x, y, z]));
    const about = new Float32Array(
      list.flatMap(({ group, power, color }, i) => [group, power, color, ((i * 617) % 101) / 101]),
    );
    return this.#dotsOf(
      place,
      about,
      /* glsl */ `
        float level = levelOf(about.x);
        // On a quiet night every second one is off.
        float on = smoothstep(about.w * 0.42, about.w * 0.42 + 0.05, level) * (0.6 + 0.5 * level);
        color = about.z < 0.5 ? WARM : about.z < 1.5 ? WHITE : vec3(1.0, 0.08, 0.04);
        if (about.z > 1.5) on = smoothstep(0.2, 0.7, sin(clock * 2.1));
        color *= on * about.y;
        wide = 13.0 * (0.7 + 0.3 * about.y);`,
    );
  }

  /** A few cars that are always on their way, on the street along the sea. */
  #cars(): Points {
    const count = 22;
    const place = new Float32Array(count * 3);
    const about = new Float32Array(count * 4);
    for (let i = 0; i < count; i++)
      about.set([i % 2, (i * 0.618) % 1, 0.7 + 0.5 * ((i * 0.37) % 1), (i >> 1) % 3], i * 4);
    const [from, to] = ends(ALONG[0]);
    return this.#dotsOf(
      place,
      about,
      /* glsl */ `
        float goes = about.x < 0.5 ? 1.0 : -1.0;
        float x = mix(${from.toFixed(1)}, ${(to + 150).toFixed(1)}, fract(about.y + goes * clock * 0.011 * about.z));
        float street = ${ALONG[0].toFixed(1)} + (about.w > 1.5 ? ${(ALONG[2] - ALONG[0]).toFixed(1)} : about.w > 0.5 ? ${(ALONG[1] - ALONG[0]).toFixed(1)} : 0.0);
        at = vec3(x, 1.2, coast(x) - street + goes * 1.8);
        color = goes > 0.0 ? vec3(1.0, 0.93, 0.8) * 0.9 : vec3(1.0, 0.1, 0.05) * 0.6;
        wide = 6.5;`,
    );
  }

  #dotsOf(place: Float32Array, about: Float32Array, says: string): Points {
    const shape = this.#own(new BufferGeometry());
    shape.setAttribute('position', new BufferAttribute(place, 3));
    shape.setAttribute('about', new BufferAttribute(about, 4));
    const points = new Points(
      shape,
      this.#own(
        new ShaderMaterial({
          uniforms: this.#values,
          vertexShader: /* glsl */ `
            attribute vec4 about;
            uniform float clock;
            uniform float dots;
            varying vec3 color;
            ${NIGHT}
            ${LEVEL}
            ${COAST}
            void main() {
              vec3 at = position;
              float wide = 1.0;
              ${says}
              vec4 seen = modelViewMatrix * vec4(at, 1.0);
              gl_Position = projectionMatrix * seen;
              gl_PointSize = clamp(wide * dots / -seen.z, 2.0, 90.0);
            }`,
          fragmentShader: /* glsl */ `
            varying vec3 color;
            void main() {
              float r = length(gl_PointCoord - 0.5) * 2.0;
              vec3 light = color * (2.6 * smoothstep(0.24, 0.06, r) + 0.20 * exp(-r * 4.0) * smoothstep(1.0, 0.5, r));
              gl_FragColor = vec4(light, 0.0);
              ${OUT}
            }`,
          blending: CustomBlending,
          blendSrc: OneFactor,
          blendDst: OneFactor,
          blendSrcAlpha: ZeroFactor,
          blendDstAlpha: OneFactor,
          transparent: true,
          depthWrite: false,
        }),
      ),
    );
    points.frustumCulled = false;
    return points;
  }

  /** `wave` runs from 0 to `GROUPS + 1`: quarters behind it have gone from `before` to `after`. */
  set(wave: number, before: number, after: number, clock: number): void {
    const { wave: w, before: b, after: a, clock: c } = this.#values;
    [w.value, b.value, a.value, c.value] = [wave, before, after, clock];
  }
  draw(gl: WebGLRenderer, camera: PerspectiveCamera, high: number): void {
    this.#values.dots.value = high / (2 * Math.tan((camera.fov * Math.PI) / 360));
    gl.render(this.#scene, camera);
  }
  dispose(): void {
    this.#pools.dispose();
    this.#paint.dispose();
    for (const one of this.#owned) one.dispose();
  }
}
/** How many quarters a wave has switched. */
export const switched = (wave: number): number =>
  Math.min(GROUPS, Math.max(0, Math.floor(wave + 0.85)));

/** Three or four corners as one or two triangles. */
const flat = (...corners: number[][]) => {
  const [a = [], b = [], c = [], d] = corners;
  return [...a, ...b, ...c, ...(d ? [...a, ...c, ...d] : [])];
};
/** A house with a roof, 1 m in each direction, standing on the ground. */
function gable(): BufferGeometry {
  const [w, eaves] = [0.5, 0.64];
  const at = [
    ...flat([-w, 0, w], [w, 0, w], [w, eaves, w], [-w, eaves, w]),
    ...flat([w, 0, -w], [-w, 0, -w], [-w, eaves, -w], [w, eaves, -w]),
    ...flat([w, 0, w], [w, 0, -w], [w, eaves, -w], [w, eaves, w]),
    ...flat([w, eaves, w], [w, eaves, -w], [w, 1, 0]),
    ...flat([-w, 0, -w], [-w, 0, w], [-w, eaves, w], [-w, eaves, -w]),
    ...flat([-w, eaves, -w], [-w, eaves, w], [-w, 1, 0]),
    ...flat([-w, eaves, w], [w, eaves, w], [w, 1, 0], [-w, 1, 0]),
    ...flat([w, eaves, -w], [-w, eaves, -w], [-w, 1, 0], [w, 1, 0]),
  ];
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  shape.computeVertexNormals();
  return shape;
}

/** Draws one page into a picture that then stays. */
function develop(gl: WebGLRenderer, target: WebGLRenderTarget, scene: Scene): void {
  const before = gl.getRenderTarget();
  const [alpha, color] = [gl.getClearAlpha(), gl.getClearColor(new Color())];
  gl.setRenderTarget(target);
  gl.setClearColor(0x000000, 0);
  gl.clear();
  gl.render(scene, new OrthographicCamera(-1, 1, 1, -1, -1, 1));
  gl.setRenderTarget(before);
  gl.setClearColor(color, alpha);
}

/** What the lamps throw on the ground: warm, white, and which quarter they belong to. */
function paintPools(gl: WebGLRenderer, lamps: readonly Lamp[]): WebGLRenderTarget {
  const target = new WebGLRenderTarget(1024, 1024, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  const list = lamps.filter(({ wide }) => wide > 0);
  const shape = new PlaneGeometry(2, 2);
  const about = new Float32Array(list.flatMap(({ group, power, color }) => [group, power, color]));
  shape.setAttribute('about', new InstancedBufferAttribute(about, 3));
  const material = new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 about;
      varying vec2 at;
      flat varying vec3 what;
      void main() {
        at = position.xy;
        what = about;
        gl_Position = vec4((instanceMatrix * vec4(position, 1.0)).xy, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 at;
      flat varying vec3 what;
      void main() {
        float k = max(0.0, 1.0 - dot(at, at));
        float light = what.y * k * k * (0.35 + 0.65 * k);
        gl_FragColor = vec4(what.z < 0.5 ? light : 0.0, what.z < 0.5 ? 0.0 : light, light * what.x, 1.0);
      }`,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    depthTest: false,
  });
  const mesh = new InstancedMesh(shape, material, list.length);
  list.forEach(({ x, z, wide }, i) =>
    mesh.setMatrixAt(
      i,
      PUT.makeScale((wide * 2) / WIDE, (wide * 2) / WIDE, 1).setPosition(
        (x / WIDE) * 2,
        (z / WIDE) * 2,
        0,
      ),
    ),
  );
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  develop(gl, target, scene);
  mesh.dispose();
  shape.dispose();
  material.dispose();
  return target;
}

/** Streets, gardens, fields, woods and the beach, as they look by day. */
function paintGround(gl: WebGLRenderer, noise: Texture): WebGLRenderTarget {
  const target = new WebGLRenderTarget(2048, 2048, {
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    wrapS: MirroredRepeatWrapping,
    wrapT: MirroredRepeatWrapping,
    anisotropy: 8,
    depthBuffer: false,
  });
  const streets = ALONG.map((v) => `way = min(way, abs(v - ${v.toFixed(1)}) - 3.4);`).join('\n');
  const material = new ShaderMaterial({
    uniforms: { noiseMap: { value: noise } },
    vertexShader:
      'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D noiseMap;
      varying vec2 at;
      ${COAST}
      ${ENDS}
      float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 p = (at - 0.5) * ${WIDE.toFixed(1)};
        float v = coast(p.x) - p.y;
        vec3 rough = texture2D(noiseMap, p / 190.0).rgb, fine = texture2D(noiseMap, p / 31.0).rgb;
        // Fields lie in strips, each with its own colour.
        vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p + 26.0 * (texture2D(noiseMap, p / 900.0).rg - 0.5);
        vec2 field = vec2(floor(q.x / 126.0), 0.0);
        field.y = floor((q.y + 47.0 * field.x) / 84.0);
        vec2 edge = min(fract(vec2(q.x / 126.0, (q.y + 47.0 * field.x) / 84.0)), 1.0 - fract(vec2(q.x / 126.0, (q.y + 47.0 * field.x) / 84.0))) * vec2(126.0, 84.0);
        float kind = dice(field);
        vec3 color = mix(vec3(0.15, 0.22, 0.10), mix(vec3(0.34, 0.30, 0.16), vec3(0.20, 0.27, 0.12), step(0.5, kind)), 0.25 + 0.75 * fract(kind * 7.0));
        color *= 0.88 + 0.16 * sin(q.x * (0.9 + kind)) * step(0.35, kind);
        color = mix(vec3(0.07, 0.11, 0.05), color, smoothstep(1.0, 3.0, min(edge.x, edge.y)));
        float wood = smoothstep(0.18, 0.28, sin(p.x / 92.0 + 1.4) * sin(v / 74.0 + p.x / 260.0));
        color = mix(color, vec3(0.055, 0.085, 0.045), wood);
        vec2 wide = ends(v);
        float town = smoothstep(-14.0, 4.0, min(p.x - wide.x, wide.y - p.x)) * step(v, 496.0);
        color = mix(color, vec3(0.20, 0.215, 0.14) * (0.6 + 0.8 * fine.r), town);
        float centre = smoothstep(210.0, 150.0, length(vec2(p.x + 90.0, v - 90.0)));
        color = mix(color, vec3(0.34, 0.31, 0.28), centre * town * 0.85);
        color = mix(color, vec3(0.13, 0.21, 0.09), smoothstep(46.0, 43.0, length(vec2(p.x + 250.0, v - 190.0))));
        float way = 1e3;
        ${streets}
        float over = abs(fract(p.x / ${ACROSS.toFixed(1)} + 0.5) - 0.5) * ${ACROSS.toFixed(1)} - 2.9;
        way = min(way, max(over, 20.0 - v));
        way = town > 0.5 ? way : 1e3;
        // The road to the base, and one that leads away over the hills.
        way = min(way, max(abs(v - 26.0) - 3.4, max(-1100.0 - p.x, p.x - 470.0)));
        way = min(way, max(abs(p.x + 30.0 * sin(v / 130.0) - 6.0) - 3.2, 480.0 - v));
        // The concrete of the base.
        vec2 base = abs(p - vec2(560.0, 62.0)) - vec2(140.0, 92.0);
        float paved = smoothstep(2.0, -2.0, max(base.x, base.y)) * step(6.0, v);
        color = mix(color, vec3(0.36, 0.36, 0.35) * (0.88 + 0.2 * rough.g), paved);
        color = mix(color, vec3(0.36, 0.36, 0.35), smoothstep(2.0, 0.0, max(abs(p.x - 575.0) - 9.0, abs(p.y - 180.0) - 40.0)));
        color = mix(color, vec3(0.20, 0.20, 0.21), smoothstep(0.8, -0.6, way));
        color = mix(color, vec3(0.34, 0.33, 0.31), smoothstep(0.7, 0.0, abs(way - 1.3)) * town * 0.7);
        color = mix(color, vec3(0.62, 0.54, 0.40), smoothstep(13.0, 8.0, v) * smoothstep(-6.0, 3.0, v));
        gl_FragColor = vec4(color * (0.82 + 0.36 * rough.r), 1.0);
      }`,
    depthTest: false,
  });
  const page = new Mesh(new PlaneGeometry(2, 2), material);
  page.frustumCulled = false;
  const scene = new Scene();
  scene.add(page);
  develop(gl, target, scene);
  page.geometry.dispose();
  material.dispose();
  return target;
}

const AT = new Vector3();
const SIZE = new Vector3();
const UP = new Vector3(0, 1, 0);
const SPIN = new Quaternion();
const PUT = new Matrix4();
