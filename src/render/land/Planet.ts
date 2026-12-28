import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  ClampToEdgeWrapping,
  Float32BufferAttribute,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector2,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { AIR_FRAGMENT, AIR_VERTEX, GROUND_FRAGMENT } from '../earthShader.ts';
import { EARTH_RADIUS } from '../scale.ts';
import { loadPicture } from './load.ts';
import { GLOW } from './outdoor.ts';

/**
 * The part of the globe that can be seen from the rocket: a bowl of rings around the point
 * straight below it, finer in the middle, so the horizon never shows corners.
 */
function cap(): BufferGeometry {
  const rings = 110;
  const around = 160;
  const places = [0, EARTH_RADIUS, 0];
  const index: number[] = [];
  for (let j = 1; j <= rings; j++) {
    const angle = 0.47 * (j / rings) ** 2;
    for (let i = 0; i < around; i++) {
      const turn = (i / around) * 2 * Math.PI;
      places.push(
        EARTH_RADIUS * Math.sin(angle) * Math.cos(turn),
        EARTH_RADIUS * Math.cos(angle),
        EARTH_RADIUS * Math.sin(angle) * Math.sin(turn),
      );
      const a = 1 + (j - 1) * around + i;
      const b = 1 + (j - 1) * around + ((i + 1) % around);
      if (j === 1) index.push(0, b, a);
      if (j < rings) index.push(a, b, a + around, b, b + around, a + around);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(places, 3));
  geometry.setIndex(index);
  return geometry;
}

const VERTEX = /* glsl */ `
  varying vec3 place;
  void main() {
    place = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }`;

/** The place on the map is worked out for every pixel, from the direction out of the centre. */
const FRAGMENT = GROUND_FRAGMENT.replace(
  'varying vec2 mapPlace;',
  'uniform mat3 toGlobe; vec2 mapPlace; float closeUp;',
)

  // Close to the clouds they need finer structure than from orbit.
  .replace(
    'float shape = (cells',
    'grain = mix(grain, texture2D(noiseMap, at * vec2(3400.0, 1700.0)).r, 0.6 * closeUp);\n    float shape = (cells',
  )
  .replace('varying vec3 east;', 'vec3 east;')
  // The map is coarse for this height, so the land gets some structure.
  .replace(
    '// Bright deserts',
    'ground *= 0.62 + 0.38 * (texture2D(noiseMap, mapPlace * vec2(420.0, 210.0)).r + texture2D(noiseMap, mapPlace * vec2(1500.0, 750.0)).g);\n    // Bright deserts',
  )
  .replace('varying vec3 north;', 'vec3 north;')
  .replace(
    'vec3 up = normalize(place);',
    /* glsl */ `vec3 up = normalize(place);
    closeUp = exp(-distance(cameraPosition, place) / 0.05);
    vec3 g = normalize(toGlobe * up);
    mapPlace = vec2(atan(-g.z, g.x) / 6.2831853 + 0.5, asin(clamp(g.y, -1.0, 1.0)) / 3.14159265 + 0.5);
    vec3 eastwards = normalize(vec3(g.z, 0.0, -g.x) + vec3(1e-6, 0.0, 0.0));
    east = eastwards * toGlobe;
    north = cross(g, eastwards) * toGlobe;`,
  );

/**
 * At night every town is a handful of single lamps. The map only says how many there are, and each
 * cell of a fine grid decides whether it has one. Far away they flow together to the same light.
 */
const NIGHT_FRAGMENT = FRAGMENT.replace(
  'void main() {',
  /* glsl */ `float lampsAt(vec2 q, float town) {
    float blur = length(fwidth(q));
    q += 0.45 * sin(q.yx * 1.7 + 2.1 * sin(q * 0.61));
    vec2 cell = floor(q);
    vec3 p = fract(vec3(cell.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    vec3 dice = fract((p.xxy + p.yzz) * p.zyx);
    float size = max(0.2, blur);
    float lamp = (1.0 - smoothstep(0.0, size, length(q - cell - 0.12 - 0.76 * dice.xy))) * 0.055 / (size * size);
    return mix(lamp * (dice.z < town ? 1.0 : 0.0) * (0.4 + 1.2 * fract(dice.z * 57.0)), town * 0.3, smoothstep(0.2, 0.55, blur));
  }
  void main() {`,
).replace(
  'color += vec3(1.0, 0.62, 0.30) * min(lamps, 0.8)',
  /* glsl */ `// The soft map becomes quarters and streets first, and then lamps.
      float quarters = texture2D(noiseMap, mapPlace * vec2(190.0, 95.0)).r * 0.5 + texture2D(noiseMap, mapPlace * vec2(520.0, 260.0) + 0.3).g * 0.5;
      float town = smoothstep(0.10, 0.95, cities) * (0.12 + 1.5 * smoothstep(0.42, 0.72, quarters));
      lamps = 0.035 * town + 0.9 * lampsAt(mapPlace * mat2(3300.0, 1300.0, -1000.0, 1950.0), town * 0.55) + 0.8 * lampsAt(mapPlace * mat2(7900.0, -2900.0, 3100.0, 4700.0), town * town * 0.8);
      color += vec3(1.0, 0.68, 0.36) * min(lamps, 1.6)`,
);

/** In a full Moon the clouds and the coasts can be seen, pale and blue. */
const MOON_FRAGMENT = NIGHT_FRAGMENT.replace(
  'uniform mat3 toGlobe;',
  'uniform mat3 toGlobe; uniform float moonlight;',
).replace(
  '// Where the line of sight enters the air.',
  `color += (ground * vec3(0.36, 0.44, 0.7) + cloud * vec3(0.11, 0.135, 0.175) + vec3(0.004, 0.007, 0.012)) * moonlight * (1.0 - smoothstep(-0.16, 0.02, height));
    // Where the line of sight enters the air.`,
);

/** The rim of the planet ends softly within one pixel, instead of in steps. */
const SOFT_FRAGMENT = MOON_FRAGMENT.replace(
  '#include <tonemapping_fragment>',
  /* glsl */ `{
      float ahead = dot(-cameraPosition, ray);
      float rim = sqrt(max(dot(cameraPosition, cameraPosition) - ahead * ahead, 0.0));
      gl_FragColor.a = clamp((${EARTH_RADIUS.toFixed(4)} - rim) / max(fwidth(rim) * 1.5, 1e-6), 0.0, 1.0);
    }
    #include <tonemapping_fragment>`,
);

const AIR = `uniform float starlight;\n${AIR_FRAGMENT}`.replace(
  'gl_FragColor = vec4(added * soft, 1.0);',
  /* glsl */ `
    // The Sun, with the glare that a lens makes of it.
    float r = acos(clamp(dot(ray, sun), -1.0, 1.0));
    vec3 disc = vec3(1.0, 0.95, 0.88) * (smoothstep(0.0062, 0.0046, r) * 60.0 + 0.0009 / (r * r + 0.0009) * 0.9 + 0.05 * exp(-r * 7.0));
    // A hint of stars. The planet is so bright that a camera hardly sees them.
    vec3 q = abs(ray);
    vec2 flat_ = q.y > q.x && q.y > q.z ? ray.xz / q.y : q.x > q.z ? ray.yz / q.x + 7.0 : ray.xy / q.z + 13.0;
    vec2 grid = flat_ * 46.0, cell = floor(grid);
    vec3 dice = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
    float size = max(length(fwidth(ray)) * 46.0, 0.02);
    float star = smoothstep(size, 0.0, length(fract(grid) - 0.25 - 0.5 * dice.xy)) * (pow(dice.z, 7.0) * 0.55 + 0.05 * step(0.6, dice.z));
    disc += mix(vec3(1.0, 0.88, 0.76), vec3(0.78, 0.88, 1.0), dice.x) * star * starlight * smoothstep(0.06, 0.16, low);
    gl_FragColor = vec4(added * soft + (floor_ > 0.0 ? vec3(0.0) : disc), 1.0);`,
);

interface Place {
  readonly latitude: number;
  readonly longitude: number;
}

/** From x east, y up and z south at a place on the ground to the globe of the map. */
function globeAt({ latitude, longitude }: Place): Matrix4 {
  // Three.js puts north at +y and longitude 0 at +x, with east towards -z.
  const lat = (latitude * Math.PI) / 180;
  const lon = (longitude * Math.PI) / 180;
  const up = new Vector3(
    Math.cos(lat) * Math.cos(lon),
    Math.sin(lat),
    -Math.cos(lat) * Math.sin(lon),
  );
  const east = new Vector3(-Math.sin(lon), 0, -Math.cos(lon));
  return new Matrix4().makeBasis(east, up, new Vector3().crossVectors(east, up));
}

/** The Earth behind the rocket. It is drawn at fewer pixels than the rocket in front of it. */
export class Planet {
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(30, 1, 0.0005, 20);
  readonly #sun = new Vector3();
  readonly #toGlobe = new Matrix3();
  readonly #target = new WebGLRenderTarget(16, 16, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  readonly #page = new Scene();
  readonly #size = new Vector2();
  readonly #flat = new OrthographicCamera();
  readonly #ground: ShaderMaterial;
  readonly #padToGlobe: Matrix4;
  /** The size it is drawn at, in pixels. */
  /** How bright the stars are. A camera that looks at the Earth hardly sees them. */
  stars = 1;
  readonly #starlight = { value: 1 };
  /** How much the Moon lights the night side: 0 in a launch, up to 1 beside another craft. */
  moon = 0;
  readonly #moonlight = { value: 0 };
  /** Which way the flight goes, as a turn around the pad: 0 to the east. */
  heading = 0;
  width = 960;
  height = 540;

  constructor(noise: Texture, place: Place) {
    this.#padToGlobe = globeAt(place);
    this.#ground = new ShaderMaterial({
      uniforms: {
        dayMap: { value: null },
        nightMap: { value: null },
        cloudMap: { value: null },
        europeMap: { value: null },
        atlanticMap: { value: null },
        stormMap: { value: null },
        noiseMap: { value: noise },
        loaded: { value: 0 },
        sharp: { value: 0 },
        cloudDrift: { value: 0 },
        sun: { value: this.#sun },
        toGlobe: { value: this.#toGlobe },
        moonlight: this.#moonlight,
      },
      vertexShader: VERTEX,
      fragmentShader: SOFT_FRAGMENT,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const air = new Mesh(
      new SphereGeometry(1, 32, 24),
      new ShaderMaterial({
        side: BackSide,
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { sun: { value: this.#sun }, starlight: this.#starlight },
        vertexShader: AIR_VERTEX,
        fragmentShader: AIR,
      }),
    );
    air.onBeforeRender = () => undefined;
    const ground = new Mesh(cap(), this.#ground);
    ground.renderOrder = 1;
    ground.frustumCulled = air.frustumCulled = false;
    this.#air = air;
    this.#scene.add(air, ground);
    const page = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: { picture: { value: this.#target.texture }, size: { value: this.#size } },
        vertexShader: `varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D picture;
          uniform vec2 size;
          varying vec2 at;
          ${GLOW}
          // The Sun is so bright that the curve would swing below black around it.
          vec3 seen(vec2 p) {
            vec3 c = texture2D(picture, p).rgb;
            return c / (1.0 + max(c.r, max(c.g, c.b)));
          }
          // Enlarges with a smooth curve (Catmull-Rom) instead of straight lines, for sharper coasts.
          void main() {
            vec2 p = at * size, middle = floor(p - 0.5) + 0.5, f = p - middle;
            vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
            vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
            vec2 w12 = w1 + w2;
            vec2 a = (middle - 1.0) / size, b = (middle + w2 / w12) / size, c = (middle + 2.0) / size;
            vec3 color = seen(vec2(b.x, a.y)) * w12.x * w0.y;
            color += seen(vec2(a.x, b.y)) * w0.x * w12.y;
            color += seen(b) * w12.x * w12.y;
            color += seen(vec2(c.x, b.y)) * w3.x * w12.y;
            color += seen(vec2(b.x, c.y)) * w12.x * w3.y;
            float all = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
            color = clamp(color / all, 0.0, 0.985);
            color /= 1.0 - max(color.r, max(color.g, color.b));
            gl_FragColor = vec4(color, 1.0 - glowOf(color));
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        depthTest: false,
        depthWrite: false,
      }),
    );
    page.frustumCulled = false;
    this.#page.add(page);
  }

  readonly #air: Mesh;

  async load(): Promise<void> {
    const folder = '../earth/';
    const [day, night, clouds] = await Promise.all([
      loadPicture(`${folder}day-4096`, { color: true, flip: true }),
      loadPicture(`${folder}night-2048`, { flip: true }),
      loadPicture(`${folder}clouds-2048`, { flip: true }),
    ]);
    for (const [name, texture] of Object.entries({
      dayMap: day,
      nightMap: night,
      cloudMap: clouds,
    })) {
      texture.wrapS = RepeatWrapping;
      texture.wrapT = ClampToEdgeWrapping;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.anisotropy = 4;
      const uniform = this.#ground.uniforms[name];
      if (uniform) uniform.value = texture;
    }
    // The other maps are not needed over the open Atlantic, but every sampler wants a picture.
    for (const name of ['europeMap', 'atlanticMap', 'stormMap']) {
      const uniform = this.#ground.uniforms[name];
      if (uniform) uniform.value = night;
    }
    const loaded = this.#ground.uniforms['loaded'];
    if (loaded) loaded.value = 1;
  }

  /**
   * Draws the planet as seen from the rocket. `camera` stands in metres around it, with y up and
   * x east; `altitude` in km; `downrange` is the angle travelled from the pad, rad. A photo can be
   * taken over another place than the pad.
   */
  draw(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    altitude: number,
    downrange: number,
    sun: Vector3,
    over?: Place,
  ): void {
    const { width, height } = this;
    this.#size.set(width, height);
    if (this.#target.width !== width || this.#target.height !== height)
      this.#target.setSize(width, height);
    this.#sun.copy(sun);
    // From the place of the rocket back to the pad, then onto the map.
    const from = over ? globeAt(over) : this.#padToGlobe;
    this.#toGlobe.setFromMatrix4(
      TURN.makeRotationZ(-downrange)
        .premultiply(HEAD.makeRotationY(this.heading))
        .premultiply(from),
    );
    const view = this.#camera;
    view.position.copy(camera.position).multiplyScalar(1e-6);
    view.position.y += EARTH_RADIUS + altitude / 1000;
    view.quaternion.copy(camera.quaternion);
    view.fov = camera.fov;
    view.aspect = camera.aspect;
    view.view = camera.view;
    this.#starlight.value = this.stars;
    this.#moonlight.value = this.moon * 0.3;
    view.updateProjectionMatrix();
    this.#air.position.copy(view.position);
    const before = gl.getRenderTarget();
    gl.setRenderTarget(this.#target);
    gl.clear();
    gl.render(this.#scene, view);
    gl.setRenderTarget(before);
    gl.render(this.#page, this.#flat);
  }
}

const TURN = new Matrix4();
const HEAD = new Matrix4();
