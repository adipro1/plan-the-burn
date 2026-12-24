import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LatheGeometry,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  SphereGeometry,
  type Texture,
  TorusGeometry,
  Vector2,
  type WebGLRenderer,
} from 'three';
import { craftMaterial } from '../craftMaterials.ts';
import { loadPicture } from '../land/load.ts';
import { sunAt } from '../land/light.ts';
import { addGlow } from '../land/outdoor.ts';

/** The room and the place of its camera, m, as in land/workshop.py. */
export const EYE = { far: 8.2, height: 2 } as const;
const FIELD = 50;
const BACK = 6;
const SIDE = 8.6;
const TOP = 5.6;
/** Height of the satellite's foot over the floor. */
export const FOOT = 1.22;
/** Where the lamps of the heat chamber hang when nobody needs them. */
const LAMPS_UP = 5.2;

/** The room: a picture that lies on its walls and its floor, the stand, and all light. */
export class Room {
  readonly scene = new Scene();
  /** The upper part of the stand, which shakes. */
  readonly table = new Group();
  readonly key = new DirectionalLight(0xfff3e4, 2.5);
  /** The fire of an engine, or the glow of the lamps. */
  readonly glow = new PointLight(0xffa04a, 0, 9, 1.6);
  readonly #sky = new HemisphereLight(0xdcebff, 0x3c4d66, 0.75);
  readonly #lamps = new Group();
  readonly #tube = new MeshBasicMaterial({ color: 0xffffff });
  readonly #walls: ShaderMaterial;
  #lampsAt = LAMPS_UP;

  constructor() {
    this.#walls = new ShaderMaterial({
      uniforms: {
        picture: { value: null },
        from: { value: new Matrix4() },
        light: { value: new Color(1, 1, 1) },
        outside: { value: new Color(1, 1, 1) },
        dark: { value: 0 },
      },
      vertexShader: /* glsl */ `
        uniform mat4 from;
        varying vec4 at;
        void main() {
          at = from * vec4(position, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D picture;
        uniform vec3 light;
        uniform vec3 outside;
        uniform float dark;
        varying vec4 at;
        void main() {
          vec2 uv = at.xy / at.w * 0.5 + 0.5;
          vec3 seen = texture2D(picture, uv).rgb;
          // The window shows the hour of the day, the room itself is always lit.
          vec2 pane = min(uv - vec2(0.5414, 0.429), vec2(0.8039, 0.683) - uv);
          vec2 bars = vec2(abs(uv.x - 0.62815) - 0.0024, abs(uv.x - 0.71795) - 0.0024);
          float glass = step(0.0, min(min(pane.x, pane.y), min(bars.x, bars.y)));
          if (glass > 0.5 && at.w > 0.0) {
            seen *= outside;
            // The rocket on the pad stands in floodlight.
            vec2 pad = (uv - vec2(0.682, 0.51)) * vec2(1.78, 1.0);
            seen += dark * vec3(0.30, 0.23, 0.14) * exp(-dot(pad, pad) * 420.0);
          }
          gl_FragColor = vec4(seen * light, 1.0);
          #include <colorspace_fragment>
        }`,
      side: DoubleSide,
      toneMapped: false,
    });
  }

  async load(gl: WebGLRenderer): Promise<void> {
    const [picture, light] = await Promise.all([
      loadPicture('workshop', { color: true, flip: true }),
      loadPicture('workshop-light', { color: true, flip: true }),
    ]);
    const eye = new PerspectiveCamera(FIELD, 16 / 9, 0.1, 50);
    eye.position.set(0, EYE.height, EYE.far);
    eye.updateMatrixWorld();
    const { uniforms } = this.#walls;
    if (uniforms['picture']) uniforms['picture'].value = picture;
    if (uniforms['from'])
      uniforms['from'].value = eye.projectionMatrix.clone().multiply(eye.matrixWorldInverse);
    this.scene.add(new Mesh(walls(), this.#walls));
    const floor = new Mesh(new PlaneGeometry(9, 9), new ShadowMaterial({ opacity: 0.42 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.004;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.#mirror(gl, light);
    this.#light();
    this.#stand();
    this.#makeLamps();
  }

  /** What the window shows: the hour of the day on the land. */
  setHour(hour: number): void {
    const height = sunAt(hour).y;
    const day = MathUtils.smoothstep(height, -0.1, 0.3);
    const low = Math.max(0, 1 - Math.abs(height - 0.06) / 0.2);
    const { outside, dark } = this.#walls.uniforms;
    if (!outside || !dark) return;
    (outside.value as Color)
      .setRGB(0.035, 0.05, 0.1)
      .lerp(new Color(1, 1, 1), day)
      .lerp(new Color(0.95, 0.56, 0.38), low * 0.75);
    dark.value = 1 - MathUtils.smoothstep(height, -0.12, 0.08);
  }

  /** What shiny parts mirror. The lamps get back the light that a picture cannot hold. */
  #mirror(gl: WebGLRenderer, picture: Texture): void {
    picture.mapping = EquirectangularReflectionMapping;
    // Otherwise the land's pictures sometimes stay in the way, and shiny parts mirror nothing.
    gl.resetState();
    const around = new Scene();
    const wall = new Mesh(
      new SphereGeometry(10, 48, 32),
      new ShaderMaterial({
        side: BackSide,
        uniforms: { picture: { value: picture } },
        vertexShader: /* glsl */ `
          varying vec3 direction;
          void main() {
            direction = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D picture;
          varying vec3 direction;
          void main() {
            vec3 d = normalize(direction);
            // The middle of the picture is the back wall, which lies towards -z.
            vec2 at = vec2(atan(d.x, -d.z) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
            vec3 light = textureLod(picture, at, 0.0).rgb;
            float bright = max(light.r, max(light.g, light.b));
            gl_FragColor = vec4(light * (1.25 + 7.0 * smoothstep(0.85, 1.0, bright)), 1.0);
          }`,
      }),
    );
    around.add(wall);
    const maker = new PMREMGenerator(gl);
    this.scene.environment = maker.fromScene(around, 0, 0.1, 100, { size: 256 }).texture;
    maker.dispose();
    wall.geometry.dispose();
    wall.material.dispose();
    picture.dispose();
  }

  #light(): void {
    const { key } = this;
    key.position.set(-4.5, 8.5, 7);
    key.target.position.set(0, 1.4, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(1536, 1536);
    key.shadow.radius = 4;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    key.shadow.autoUpdate = false;
    const { camera } = key.shadow;
    camera.left = camera.bottom = -4.2;
    camera.right = camera.top = 4.2;
    camera.near = 3;
    camera.far = 20;
    const day = new DirectionalLight(0xcfe4ff, 1.5);
    day.position.set(7, 4.5, -7);
    this.glow.position.set(0, 1.4, 0.6);
    this.scene.add(key, key.target, day, this.#sky, this.glow);
  }

  /** A low foot, and a table with four posts that hold the satellite. The engine has room below. */
  #stand(): void {
    const solid = (geometry: BufferGeometry, color: number, look = 'craft paint') => {
      const count = geometry.getAttribute('position').count;
      const { r, g, b } = new Color(color);
      const colors = Array.from({ length: count }, () => [r, g, b]).flat();
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      const mesh = new Mesh(geometry, craftMaterial(look, this.folds));
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    };
    this.scene.add(
      solid(
        turned([
          [1.05, 0],
          [1.05, 0.07],
          [1.0, 0.13],
          [0.62, 0.17],
          [0.5, 0.2],
          [0.46, 0.44],
          [0, 0.44],
        ]),
        0x22395c,
      ),
      solid(
        new TorusGeometry(1.03, 0.022, 10, 90).rotateX(Math.PI / 2).translate(0, 0.075, 0),
        0xffb71b,
      ),
    );
    const posts = [-0.4, 0.4].flatMap((x) =>
      [-0.4, 0.4].map((z) =>
        solid(
          new CylinderGeometry(0.035, 0.045, FOOT - 0.6, 18).translate(x, (FOOT + 0.62) / 2, z),
          0xd9dee6,
          'steel',
        ),
      ),
    );
    this.table.add(
      solid(
        turned([
          [0.3, 0.44],
          [0.3, 0.52],
          [0.7, 0.54],
          [0.72, 0.57],
          [0.72, 0.61],
          [0.7, 0.63],
          [0, 0.63],
        ]),
        0xe8edf4,
      ),
      solid(
        new TorusGeometry(0.721, 0.013, 8, 80).rotateX(Math.PI / 2).translate(0, 0.59, 0),
        0xffb71b,
      ),
      ...posts,
    );
    this.scene.add(this.table);
  }
  folds: Texture | null = null;

  /** A half ring of lamps for the heat chamber. It comes down from the ceiling. */
  #makeLamps(): void {
    addGlow(this.#tube);
    const frame = craftMaterial('craft paint', this.folds);
    for (let i = 0; i < 7; i++) {
      const turn = ((i - 3) / 3) * 1.45;
      const lamp = new Group();
      const back = new BoxGeometry(0.34, 2.7, 0.1);
      const colors = Array.from({ length: back.getAttribute('position').count }, () => [
        0.05, 0.09, 0.17,
      ]);
      back.setAttribute('color', new Float32BufferAttribute(colors.flat(), 3));
      const tubes = [-0.08, 0.08].map((x) => {
        const tube = new Mesh(new CylinderGeometry(0.028, 0.028, 2.4, 12), this.#tube);
        tube.position.set(x, 0, 0.08);
        return tube;
      });
      lamp.add(new Mesh(back, frame), ...tubes);
      lamp.position.set(Math.sin(turn) * 2.9, 0, -Math.cos(turn) * 2.3 - 0.2);
      lamp.rotation.y = -turn;
      this.#lamps.add(lamp);
    }
    this.#lamps.position.y = LAMPS_UP;
    this.scene.add(this.#lamps);
  }

  /**
   * The light of one moment. `chamber` lowers the lamps, `warm` goes from -1, as cold as the night
   * side of the Earth, to 1, as hot as the Sun makes it.
   */
  light(seconds: number, chamber: boolean, warm: number, dim: number): void {
    const ease = 1 - Math.exp(-seconds * 3.5);
    this.#lampsAt += ((chamber ? 1.75 : LAMPS_UP) - this.#lampsAt) * ease;
    this.#lamps.position.y = this.#lampsAt;
    this.#lamps.visible = this.#lampsAt < LAMPS_UP - 0.02;
    const [hot, cold] = [Math.max(0, warm), Math.max(0, -warm)];
    this.#tube.color.setRGB(
      0.35 + 5 * hot + 0.2 * cold,
      0.38 + 1.3 * hot * hot + 1.1 * cold,
      0.42 + 0.25 * hot * hot + 2.4 * cold,
    );
    const rest = 1 - dim;
    const light = this.#walls.uniforms['light']?.value as Color;
    light.setRGB(rest * (1 - 0.25 * cold) + 0.12 * hot, rest, rest * (1 - 0.3 * hot) + 0.08 * cold);
    this.key.color.setRGB(1, 0.94 - 0.36 * hot, 0.88 - 0.62 * hot);
    this.key.color.lerp(COLD, cold * 0.85);
    this.key.intensity = 2.5 * (1 - 0.5 * dim) + 2.2 * hot;
    this.#sky.color.setRGB(0.86 + 0.14 * hot, 0.92 - 0.3 * hot, 1 - 0.55 * hot);
    this.scene.environmentIntensity = 0.95 * (1 - 0.6 * dim);
  }
}

/** A round thing from its outline. */
const turned = (points: readonly (readonly [number, number])[]) =>
  new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    72,
  );

const COLD = new Color(0.45, 0.68, 1);

/** The inside of the room as one shape: floor, ceiling and three walls. */
function walls(): BufferGeometry {
  const near = 4;
  const corners = {
    a: [-SIDE, 0, near],
    b: [SIDE, 0, near],
    c: [SIDE, 0, -BACK],
    d: [-SIDE, 0, -BACK],
    e: [-SIDE, TOP, near],
    f: [SIDE, TOP, near],
    g: [SIDE, TOP, -BACK],
    h: [-SIDE, TOP, -BACK],
  } as const;
  const faces = ['abc', 'acd', 'dcg', 'dgh', 'adh', 'ahe', 'bfg', 'bgc', 'ehg', 'egf'];
  const points = faces.flatMap((face) =>
    face.split('').flatMap((name) => [...corners[name as keyof typeof corners]]),
  );
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(points, 3));
  return shape;
}
