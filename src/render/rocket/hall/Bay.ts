import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  EquirectangularReflectionMapping,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MirroredRepeatWrapping,
  PMREMGenerator,
  type PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  ShadowMaterial,
  SphereGeometry,
  type Texture,
  TorusGeometry,
  Vector2,
  Vector4,
  type WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { craftMaterial } from '../../craftMaterials.ts';
import { loadPicture } from '../../land/load.ts';
import { sunAt } from '../../land/light.ts';

/** The place of the camera and what the picture shows where the rocket stands, m, as in
 * land/rocket_hall.py. */
export const EYE = { far: 17, height: 2.3 } as const;
const PICTURE = { low: -1.6, high: 14.4, shape: 16 / 9 } as const;
const NEAR = 1;
const FAR = 60;
/** Height of the lowest nozzle over the floor. */
export const STAND = 0.62;
/** Radius of the round foot. */
const FOOT = 1.42;

/** The tall hall: a picture behind everything, the stand of the rocket, and all light. */
export class Bay {
  readonly scene = new Scene();
  /** Turns with the rocket. */
  readonly table = new Group();
  /** The clamps that hold the rocket. They reach as high as its lowest rim. */
  readonly #clamps = new Group();
  readonly key = new DirectionalLight(0xfff3e4, 2.6);
  readonly #back: ShaderMaterial;
  /** The part of the picture that fills the screen, and the light behind the door. */
  readonly #shows = new Vector4(0, 0, 1, 1);
  readonly #outside = new Color(1, 1, 1);

  constructor() {
    this.#back = new ShaderMaterial({
      uniforms: {
        picture: { value: null },
        shows: { value: this.#shows },
        outside: { value: this.#outside },
      },
      vertexShader: /* glsl */ `
        uniform vec4 shows;
        varying vec2 at;
        void main() {
          at = mix(shows.xy, shows.zw, position.xy * 0.5 + 0.5);
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D picture;
        uniform vec3 outside;
        varying vec2 at;
        void main() {
          vec3 seen = texture2D(picture, at).rgb;
          // The open door shows the hour of the day, the hall itself is always lit.
          vec2 door = min(at - vec2(0.6212, 0.1500), vec2(0.7508, 0.5405) - at);
          seen *= mix(vec3(1.0), outside, smoothstep(0.0, 0.0012, min(door.x, door.y)));
          gl_FragColor = vec4(seen, 1.0);
          #include <colorspace_fragment>
        }`,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  }

  async load(gl: WebGLRenderer): Promise<void> {
    const [picture, light] = await Promise.all([
      loadPicture('rocket-hall', { color: true, flip: true }),
      loadPicture('rocket-hall-light', { color: true, flip: true }),
    ]);
    // Below its edge the picture shows the floor once more, for the space behind the panels.
    picture.wrapS = picture.wrapT = MirroredRepeatWrapping;
    const { uniforms } = this.#back;
    if (uniforms['picture']) uniforms['picture'].value = picture;
    const sheet = new Mesh(new PlaneGeometry(2, 2), this.#back);
    sheet.frustumCulled = false;
    sheet.renderOrder = -10;
    const floor = new Mesh(new PlaneGeometry(26, 14), new ShadowMaterial({ opacity: 0.42 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.004;
    floor.receiveShadow = true;
    floor.renderOrder = -8;
    this.scene.add(sheet, softSpot(), floor, this.table);
    this.#mirror(gl, light);
    this.#light();
    this.#stand();
  }

  /** What the door shows: the hour of the day on the land. */
  setHour(hour: number): void {
    const height = sunAt(hour).y;
    const day = MathUtils.smoothstep(height, -0.1, 0.3);
    const low = Math.max(0, 1 - Math.abs(height - 0.06) / 0.2);
    this.#outside
      .setRGB(0.05, 0.08, 0.17)
      .lerp(new Color(1, 1, 1), day)
      .lerp(new Color(1, 0.7, 0.52), low * 0.6);
  }

  /** The clamps hold the lower rim of the hull, wherever the engines put it. */
  hold(radius: number, rim: number): void {
    this.#clamps.children.forEach((clamp, i) => {
      const turn = (i * Math.PI) / 2;
      clamp.position.set(Math.sin(turn) * radius, rim, Math.cos(turn) * radius);
      clamp.rotation.y = turn;
      const [, post] = clamp.children;
      if (post) post.scale.y = rim - 0.2;
    });
  }

  /**
   * Looks from the fixed place through a window of this size at the rocket's plane, without tilting.
   * So upright things stay upright, and the picture of the hall fits at every zoom.
   */
  frame(camera: PerspectiveCamera, x: number, y: number, width: number, height: number): void {
    const near = NEAR / EYE.far;
    const [left, right] = [x - width / 2, x + width / 2];
    const [low, high] = [y - height / 2, y + height / 2];
    camera.position.set(0, EYE.height, EYE.far);
    camera.projectionMatrix.makePerspective(
      left * near,
      right * near,
      (high - EYE.height) * near,
      (low - EYE.height) * near,
      NEAR,
      FAR,
      camera.coordinateSystem,
      camera.reversedDepth,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    const tall = PICTURE.high - PICTURE.low;
    const wide = tall * PICTURE.shape;
    this.#shows.set(
      left / wide + 0.5,
      (low - PICTURE.low) / tall,
      right / wide + 0.5,
      (high - PICTURE.low) / tall,
    );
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
            vec2 at = vec2(atan(d.x, -d.z) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
            vec3 light = textureLod(picture, at, 0.0).rgb;
            float bright = max(light.r, max(light.g, light.b));
            gl_FragColor = vec4(light * (1.2 + 6.0 * smoothstep(0.85, 1.0, bright)), 1.0);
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
    key.position.set(-7, 15, 11);
    key.target.position.set(0, 4, 0);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 6;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.025;
    key.shadow.autoUpdate = false;
    const { camera } = key.shadow;
    camera.near = 4;
    camera.far = 36;
    // Morning light from the open door runs down one side of the hull.
    const door = new DirectionalLight(0xffdcb4, 2.1);
    door.position.set(9, 5, -7);
    this.scene.add(key, key.target, door, new HemisphereLight(0xdcebff, 0x3c4d66, 0.6));
  }

  /** The shadow picture covers just this rocket, so that it stays sharp. */
  reach(height: number): void {
    const { camera } = this.key.shadow;
    const half = Math.max(3.2, height * 0.56 + 0.8);
    if (Math.abs(camera.top - half) < 0.1) return;
    camera.left = camera.bottom = -half;
    camera.right = camera.top = half;
    this.key.target.position.y = height / 2;
    this.key.position.y = 11 + height / 2;
    camera.updateProjectionMatrix();
  }

  /** A round foot with a hole for the engines, and four clamps. */
  #stand(): void {
    this.table.add(
      solid(
        turned([
          [FOOT, 0],
          [FOOT, 0.1],
          [FOOT - 0.06, 0.17],
          [0.86, 0.21],
          [0.82, 0.21],
          [0.72, 0.06],
          [0, 0.05],
        ]),
        0x22395c,
      ),
      solid(
        new TorusGeometry(FOOT - 0.02, 0.024, 8, 96).rotateX(Math.PI / 2).translate(0, 0.105, 0),
        0xffb71b,
      ),
    );
    const claw = [
      new BoxGeometry(0.2, 0.17, 0.12).translate(0, 0.045, 0.1),
      new BoxGeometry(0.2, 0.05, 0.16).translate(0, -0.03, 0.04),
      new BoxGeometry(0.1, 0.12, 0.12).translate(0, 0.02, 0.2),
    ];
    const post = new CylinderGeometry(0.05, 0.075, 1, 16).translate(0, -0.5, 0.22).toNonIndexed();
    const top = mergeGeometries(claw);
    for (let i = 0; i < 4; i++) {
      const clamp = new Group();
      clamp.add(solid(top.clone(), 0xffb71b), solid(post.clone(), 0xd9dee6, 'steel'));
      this.#clamps.add(clamp);
    }
    this.table.add(this.#clamps);
  }
}

function solid(geometry: BufferGeometry, color: number, look = 'craft paint'): Mesh {
  const count = geometry.getAttribute('position').count;
  const { r, g, b } = new Color(color);
  const colors = Array.from({ length: count }, () => [r, g, b]).flat();
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const mesh = new Mesh(geometry, craftMaterial(look, null));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A round thing from its outline. */
const turned = (points: readonly (readonly [number, number])[]) =>
  new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    80,
  );

/** The dark place on the floor under something heavy. */
function softSpot(): Mesh {
  const size = FOOT * 1.75;
  const shape = new CircleGeometry(size, 48).rotateX(-Math.PI / 2);
  const place = shape.getAttribute('position');
  const colors = new Float32Array(place.count * 4);
  colors[3] = 0.72;
  shape.setAttribute('color', new Float32BufferAttribute(colors, 4));
  const spot = new Mesh(
    shape,
    new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  );
  spot.position.y = 0.003;
  spot.renderOrder = -9;
  return spot;
}
