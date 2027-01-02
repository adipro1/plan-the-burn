import {
  CustomBlending,
  DoubleSide,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MirroredRepeatWrapping,
  BufferAttribute,
  BufferGeometry,
  Color,
  OneFactor,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { CAPE, COAST, type Lamp, type Street } from './townPlan.ts';

/** What the shaders of the town share, and the pictures that are painted once. */

/** m from one side of the painted ground to the other. */
export const WIDE = 2200;
/** Low over the sea, so that its light makes a long path. */
export const MOON = new Vector3(-0.5, 0.4, -0.78).normalize();

/**
 * How bright something burns that is switched at `t`: `wave` are seconds, and `spread` is how long
 * the light needs from one end of the town to the other.
 */
export const LEVEL = /* glsl */ `
  uniform float wave;
  uniform float spread;
  uniform float before;
  uniform float after;
  float levelOf(float t) { return mix(before, after, smoothstep(0.0, 0.22, wave - t * spread)); }`;
export const NIGHT = /* glsl */ `
  const vec3 MOON = vec3(${MOON.toArray()
    .map((one) => one.toFixed(4))
    .join(', ')});
  const vec3 WARM = vec3(1.0, 0.56, 0.21);
  const vec3 WHITE = vec3(0.86, 0.93, 1.0);
  const vec3 HAZE = vec3(0.0042, 0.0074, 0.0150);
  // Distance swallows the colours of a night.
  vec3 hazy(vec3 color, float far) { return mix(HAZE, color, exp(-max(0.0, far - 700.0) / 1500.0)); }
  const vec3 DUSK = vec3(0.021, 0.029, 0.052);
  const vec3 MOONLIGHT = vec3(0.072, 0.094, 0.150);`;
/** The light of the lamps on the ground. */
export const POOLS = /* glsl */ `
  uniform sampler2D pools;
  vec3 lightOn(vec2 p) {
    vec4 pool = texture2D(pools, p / ${WIDE.toFixed(1)} + 0.5);
    float level = levelOf(pool.b / max(pool.r + pool.g, 1e-4));
    return (WARM * pool.r + WHITE * pool.g) * level * (0.45 + 0.75 * level);
  }`;
export const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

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
  scene.traverse((one) => {
    if (!(one instanceof Mesh)) return;
    (one as Mesh<BufferGeometry, ShaderMaterial>).geometry.dispose();
    (one as Mesh<BufferGeometry, ShaderMaterial>).material.dispose();
    if (one instanceof InstancedMesh) one.dispose();
  });
}
const PAGE = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const sheet = (material: ShaderMaterial): Mesh => {
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  return mesh;
};

/** What the lamps throw on the ground: warm, white, and when they are switched. */
export function paintPools(gl: WebGLRenderer, lamps: readonly Lamp[]): WebGLRenderTarget {
  const target = new WebGLRenderTarget(1024, 1024, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  const list = lamps.filter(({ wide }) => wide > 0);
  const shape = new PlaneGeometry(2, 2);
  const about = new Float32Array(list.flatMap(({ at, power, color }) => [at, power, color]));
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
  const put = new Matrix4();
  const half = WIDE / 2;
  list.forEach(({ x, z, wide }, i) =>
    mesh.setMatrixAt(
      i,
      put.makeScale(wide / half, wide / half, 1).setPosition(x / half, z / half, 0),
    ),
  );
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  develop(gl, target, scene);
  return target;
}

/** The slopes of small waves, as a tile without a seam: many wave trains, none of them alike. */
export function paintWaves(gl: WebGLRenderer): WebGLRenderTarget {
  const target = new WebGLRenderTarget(512, 512, {
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    wrapS: RepeatWrapping,
    wrapT: RepeatWrapping,
    anisotropy: 8,
    depthBuffer: false,
  });
  const scene = new Scene();
  scene.add(
    sheet(
      new ShaderMaterial({
        vertexShader: PAGE,
        fragmentShader: /* glsl */ `
          varying vec2 at;
          float dice(float i) { return fract(sin(i * 91.345) * 47453.5453); }
          void main() {
            vec2 slope = vec2(0.0);
            for (int i = 0; i < 90; i++) {
              float n = float(i);
              float turn = 1.57 + 2.3 * (dice(n) + dice(n + 200.0) - 1.0);
              float many = 4.0 + 40.0 * pow(dice(n + 400.0), 1.5);
              // Whole numbers of waves fit into the tile, so its sides meet.
              vec2 k = floor(many * vec2(cos(turn), sin(turn)) + 0.5);
              slope += normalize(k + 0.001) * cos(6.2831853 * (dot(k, at) + dice(n + 600.0))) * pow(many, -0.25);
            }
            gl_FragColor = vec4(0.5 + slope * 0.056, 0.0, 1.0);
          }`,
        depthTest: false,
      }),
    ),
  );
  develop(gl, target, scene);
  return target;
}

/** Ribbons along the streets, in the numbers of the painted ground. */
function ribbons(streets: readonly Street[], wideOf: (one: Street) => number): BufferGeometry {
  const place: number[] = [];
  const edge: number[] = [];
  const index: number[] = [];
  const half = WIDE / 2;
  for (const street of streets) {
    const wide = wideOf(street) / 2;
    if (!wide) continue;
    const { way } = street;
    way.forEach(([x, z], i) => {
      const [a, b] = [way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 1)]];
      if (!a || !b) return;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [sx, sz] = [(-(b[1] - a[1]) / long) * wide, ((b[0] - a[0]) / long) * wide];
      const end = i === 0 || i === way.length - 1 ? 1 : 0;
      const at = place.length / 3;
      place.push((x - sx) / half, (z - sz) / half, 0, (x + sx) / half, (z + sz) / half, 0);
      edge.push(-1, end, 1, end);
      if (i) index.push(at - 2, at - 1, at, at, at - 1, at + 1);
    });
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
  shape.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 2));
  shape.setIndex(index);
  return shape;
}

/** Streets, gardens, fields, woods and the beach, as they look by day. */
export function paintGround(
  gl: WebGLRenderer,
  noise: Texture,
  streets: readonly Street[],
): WebGLRenderTarget {
  const target = new WebGLRenderTarget(2048, 2048, {
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    generateMipmaps: true,
    wrapS: MirroredRepeatWrapping,
    wrapT: MirroredRepeatWrapping,
    anisotropy: 8,
    depthBuffer: false,
  });
  const uniforms = { noiseMap: { value: noise } };
  const land = new ShaderMaterial({
    uniforms,
    vertexShader: PAGE,
    fragmentShader: /* glsl */ `
      uniform sampler2D noiseMap;
      varying vec2 at;
      ${COAST}
      float dice(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        vec2 p = (at - 0.5) * ${WIDE.toFixed(1)};
        float v = coast(p.x) - p.y;
        vec3 rough = texture2D(noiseMap, p / 190.0).rgb;
        // Fields lie in strips, each with its own colour, and hedges between them.
        vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p + 34.0 * (texture2D(noiseMap, p / 2600.0).rg - 0.5);
        vec2 field = vec2(floor(q.x / 126.0), 0.0);
        float row = (q.y + 47.0 * field.x) / 84.0;
        field.y = floor(row);
        vec2 in_ = vec2(fract(q.x / 126.0), fract(row));
        vec2 edge = min(in_, 1.0 - in_) * vec2(126.0, 84.0);
        float kind = dice(field);
        vec3 color = mix(vec3(0.15, 0.22, 0.10), mix(vec3(0.34, 0.30, 0.16), vec3(0.20, 0.27, 0.12), step(0.5, kind)), 0.25 + 0.75 * fract(kind * 7.0));
        color = mix(vec3(0.11, 0.16, 0.075), color, smoothstep(0.8, 2.6, min(edge.x, edge.y)));
        vec3 loose = texture2D(noiseMap, p / 620.0).rgb - 0.5;
        float wood = smoothstep(0.16, 0.24, sin(p.x / 92.0 + 1.4) * sin(v / 74.0 + p.x / 260.0) + 0.9 * loose.g + 0.5 * (rough.b - 0.5));
        color = mix(color, vec3(0.075, 0.115, 0.06), wood * smoothstep(40.0, 90.0, v));
        // The grass and the concrete of the base.
        float cape = smoothstep(190.0, 160.0, abs(p.x - ${CAPE.toFixed(1)})) * smoothstep(330.0, 290.0, v);
        color = mix(color, vec3(0.16, 0.22, 0.10), cape);
        color = mix(color, vec3(0.50, 0.46, 0.38), smoothstep(11.0, 5.0, v));
        gl_FragColor = vec4(color * (0.78 + 0.44 * rough.r), 1.0);
      }`,
    depthTest: false,
  });
  const ribbon = (wide: (one: Street) => number, color: string, cover: string, order: number) => {
    const mesh = new Mesh(
      ribbons(streets, wide),
      new ShaderMaterial({
        uniforms,
        vertexShader: /* glsl */ `
          attribute vec2 edge;
          varying vec2 side;
          varying vec2 at;
          void main() {
            side = edge;
            at = position.xy * ${(WIDE / 2).toFixed(1)};
            gl_Position = vec4(position.xy, 0.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D noiseMap;
          varying vec2 side;
          varying vec2 at;
          void main() {
            vec3 rough = texture2D(noiseMap, at / 31.0).rgb;
            float away = max(abs(side.x), side.y * 0.6);
            gl_FragColor = vec4(${color}, ${cover});
          }`,
        transparent: true,
        side: DoubleSide,
        depthTest: false,
      }),
    );
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    return mesh;
  };
  const scene = new Scene();
  scene.add(
    sheet(land),
    ribbon(
      ({ green }) => green * 2,
      'vec3(0.20, 0.215, 0.14) * (0.55 + 0.9 * rough.r)',
      '0.9 * smoothstep(1.0, 0.7, away + 0.5 * (rough.g - 0.5))',
      1,
    ),
    ribbon(({ wide }) => wide + 3.4, 'vec3(0.33, 0.32, 0.30)', 'smoothstep(1.0, 0.9, away)', 2),
    ribbon(({ wide }) => wide, 'vec3(0.20, 0.20, 0.21)', '1.0', 3),
  );
  develop(gl, target, scene);
  return target;
}

/** Three or four corners as one or two triangles. */
const flat = (...corners: number[][]) => {
  const [a = [], b = [], c = [], d] = corners;
  return [...a, ...b, ...c, ...(d ? [...a, ...c, ...d] : [])];
};
/** A house with a roof, 1 m in each direction, standing on the ground. */
export function gable(): BufferGeometry {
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
