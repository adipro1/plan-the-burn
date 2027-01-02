import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DataTexture,
  LinearFilter,
  Mesh,
  OneFactor,
  PMREMGenerator,
  type PerspectiveCamera,
  Points,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
  ZeroFactor,
} from 'three';
import { GLOW } from '../../land/outdoor.ts';

/** The empty space between the planets: the real stars, the Milky Way and the Sun. Two draw calls. */

/** Six bytes a star: two angles, brightness and colour. See scripts/build-stars.py. */
async function loadStars(): Promise<BufferGeometry> {
  const shape = new BufferGeometry();
  let data = new DataView(new ArrayBuffer(0));
  try {
    const answer = await fetch(`${import.meta.env.BASE_URL}stars.bin`);
    if (answer.ok) data = new DataView(await answer.arrayBuffer());
  } catch (error) {
    console.warn('The stars could not be loaded.', error);
  }
  const count = Math.floor(data.byteLength / 6);
  const place = new Float32Array(count * 3);
  const shade = new Float32Array(count * 4);
  const color = new Color();
  for (let i = 0; i < count; i++) {
    const lon = (data.getUint16(i * 6, true) / 65535) * 2 * Math.PI;
    const lat = ((data.getInt16(i * 6 + 2, true) / 32767) * Math.PI) / 2;
    const magnitude = data.getUint8(i * 6 + 4) / 32 - 1.5;
    const hue = data.getUint8(i * 6 + 5) / 100 - 0.4;
    place.set(
      [Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)],
      i * 3,
    );
    // Real brightness differs a thousand times. The eye sees much less than that.
    const light = 8 * 10 ** (-0.4 * 0.66 * (magnitude - 0.5));
    color.setRGB(
      Math.min(1, 0.72 + 0.32 * hue),
      0.86 - 0.08 * Math.abs(hue - 0.4),
      Math.min(1, 1.08 - 0.42 * hue),
    );
    shade.set(
      [color.r * light, color.g * light, color.b * light, 1.7 + 0.3 * Math.min(8, light)],
      i * 4,
    );
  }
  shape.setAttribute('position', new BufferAttribute(place, 3));
  shape.setAttribute('shade', new BufferAttribute(shade, 4));
  return shape;
}

/** The pale band of the Milky Way with its dark lanes, painted once. */
function paintBand(): DataTexture {
  const [w, h] = [512, 160];
  const sum = new Float32Array(w * h * 3);
  let seed = 41;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const middle = (x: number) =>
    h / 2 + 5 * Math.sin((x / w) * 6.283 * 2) + 3 * Math.sin((x / w) * 6.283 * 5);
  /** One soft cloud. Whatever leaves on one side comes back on the other. */
  const cloud = (x: number, y: number, r: number, set: (i: number, k: number) => void) => {
    for (let v = Math.max(0, Math.ceil(y - r)); v <= Math.min(h - 1, y + r); v++)
      for (let u = Math.ceil(x - r); u <= x + r; u++) {
        const k = 1 - ((u - x) ** 2 + (v - y) ** 2) / (r * r);
        if (k > 0) set((v * w + ((u + w) % w)) * 3, k * k);
      }
  };
  for (let i = 0; i < 2200; i++) {
    const x = dice() * w;
    const bulge = Math.exp(-(((x / w - 0.5) * 5.2) ** 2));
    const off = (dice() + dice() + dice() - 1.5) * (11 + 15 * bulge);
    const warm = dice() < 0.3 + 0.5 * bulge;
    const light = (0.02 + 0.05 * bulge) * dice();
    const r = 6 + 18 * dice() ** 2;
    cloud(x, middle(x) + off, r, (at, k) => {
      const add = (k * light * 9) / Math.sqrt(r);
      sum[at] = (sum[at] ?? 0) + add * (warm ? 1 : 0.66);
      sum[at + 1] = (sum[at + 1] ?? 0) + add * (warm ? 0.84 : 0.77);
      sum[at + 2] = (sum[at + 2] ?? 0) + add * (warm ? 0.67 : 1);
    });
  }
  for (let i = 0; i < 520; i++) {
    const x = dice() * w;
    const y = middle(x) + 2 + 3 * Math.sin(x * 0.1) + (dice() + dice() - 1) * 8;
    cloud(x, y, 2 + 8 * dice(), (at, k) => {
      for (const c of [0, 1, 2]) sum[at + c] = (sum[at + c] ?? 0) * (1 - 0.3 * k);
    });
  }
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    for (const c of [0, 1, 2])
      data[i * 4 + c] = Math.round(Math.sqrt(Math.min(1, sum[i * 3 + c] ?? 0)) * 255);
    data[i * 4 + 3] = 255;
  }
  const picture = new DataTexture(data, w, h);
  picture.wrapS = RepeatWrapping;
  picture.minFilter = picture.magFilter = LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

export class Deep {
  readonly #scene = new Scene();
  readonly #stars: Points<BufferGeometry, ShaderMaterial>;
  readonly #back: Mesh<SphereGeometry, ShaderMaterial>;
  readonly #band: DataTexture;
  /** From where the Sun shines. Length 1. */
  readonly sun = new Vector3(1, 0, 0);
  readonly #values = {
    sun: { value: this.sun },
    light: { value: 1 },
    size: { value: 1 },
    disc: { value: 0.0046 },
    glare: { value: 1 },
  };

  private constructor(stars: BufferGeometry) {
    this.#band = paintBand();
    this.#back = new Mesh(
      new SphereGeometry(10, 24, 16),
      new ShaderMaterial({
        side: BackSide,
        uniforms: { ...this.#values, band: { value: this.#band } },
        vertexShader: /* glsl */ `
          varying vec3 way;
          void main() {
            way = position;
            gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D band;
          uniform vec3 sun;
          uniform float light;
          uniform float disc;
          uniform float glare;
          varying vec3 way;
          ${GLOW}
          const mat3 LEAN = mat3(0.62, 0.55, -0.56, -0.68, 0.73, -0.04, 0.39, 0.41, 0.83);
          void main() {
            vec3 ray = normalize(way), g = LEAN * ray;
            float lat = asin(clamp(g.y, -1.0, 1.0));
            vec2 p = vec2(atan(g.z, g.x) / 6.2831853 + 0.5, lat * 0.82 + 0.5);
            vec3 color = abs(lat) < 0.6 ? pow(textureLod(band, p, 0.0).rgb, vec3(2.2)) * 0.055 * light * smoothstep(0.6, 0.3, abs(lat)) : vec3(0.0);
            float r = acos(clamp(dot(ray, sun), -1.0, 1.0));
            vec3 shine = vec3(1.0, 0.96, 0.9) * smoothstep(disc * 1.25, disc * 0.85, r) * 42.0;
            shine += mix(vec3(1.0, 0.8, 0.6), vec3(1.0, 0.97, 0.92), exp(-r * 30.0)) * (0.0009 / (r * r + 0.0005) + 0.035 * exp(-r * 6.0)) * glare;
            color += shine;
            gl_FragColor = vec4(color, 1.0 - glowOf(color));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.#stars = new Points(
      stars,
      new ShaderMaterial({
        uniforms: this.#values,
        vertexShader: /* glsl */ `
          attribute vec4 shade;
          uniform float size;
          uniform float light;
          varying vec3 color;
          void main() {
            // Where the picture is coarse a star stays small, and gives its light to fewer dots.
            float wanted = shade.a * size, drawn = max(wanted, 1.6);
            color = shade.rgb * light * wanted * wanted / (drawn * drawn);
            gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
            gl_Position.z = 0.0;
            gl_PointSize = drawn;
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 color;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(color * exp(-r * r * 4.0), 0.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        // They add their light, and what glows stays as it is.
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    for (const one of [this.#back, this.#stars]) one.frustumCulled = false;
    this.#stars.renderOrder = 1;
    this.#scene.add(this.#back, this.#stars);
  }
  static async load(): Promise<Deep> {
    return new Deep(await loadStars());
  }

  /** Fills the picture. `light` is how well the stars are seen, `away` how far the Sun is, in AU. */
  draw(gl: WebGLRenderer, camera: PerspectiveCamera, high: number, light: number, away = 1): void {
    this.#values.light.value = light;
    this.#values.size.value = Math.max(0.55, high / 1080);
    this.#values.disc.value = 0.0046 / away;
    this.#values.glare.value = 1 / away ** 0.7;
    gl.render(this.#scene, camera);
    gl.clearDepth();
  }

  dispose(): void {
    this.#band.dispose();
    for (const { geometry, material } of [this.#back, this.#stars]) {
      geometry.dispose();
      material.dispose();
    }
  }
}

/** What foil and glass mirror out here: a planet on one side, a dark sky, and the glow of the Sun. */
export function planetMirror(
  gl: WebGLRenderer,
  planet: Color,
  /** From the ship to the planet, and to the Sun. */
  below: Vector3,
  sun: Vector3,
): Texture {
  const scene = new Scene();
  const ball = new Mesh(
    new SphereGeometry(1, 32, 24),
    new ShaderMaterial({
      side: BackSide,
      uniforms: {
        planet: { value: planet },
        below: { value: below.clone().normalize() },
        sun: { value: sun.clone().normalize() },
      },
      vertexShader:
        'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 planet;
        uniform vec3 below;
        uniform vec3 sun;
        varying vec3 d;
        void main() {
          vec3 n = normalize(d);
          float into = dot(n, below);
          float bands = 0.8 + 0.2 * sin(n.y * 34.0) + 0.1 * sin(n.y * 81.0);
          vec3 color = planet * bands * smoothstep(0.55, 0.8, into);
          // Wide and soft, so that no piece of metal is ever a black hole.
          color += vec3(0.030, 0.036, 0.052) + vec3(0.10, 0.11, 0.13) * smoothstep(0.0, 1.0, abs(n.y));
          color += vec3(1.0, 0.95, 0.88) * (3.2 * smoothstep(0.93, 0.99, dot(n, sun)) + 0.22 * smoothstep(-0.2, 1.0, dot(n, sun)));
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
