import {
  BackSide,
  CustomBlending,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  type Quaternion,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
  ZeroFactor,
} from 'three';
import { AIR_FRAGMENT, AIR_VERTEX, GROUND_FRAGMENT, GROUND_VERTEX } from '../../earthShader.ts';
import { loadPicture } from '../../land/load.ts';
import { EARTH_RADIUS } from '../../scale.ts';

/** The rim of the planet ends softly within one dot. */
const GROUND = GROUND_FRAGMENT.replace(
  '#include <tonemapping_fragment>',
  /* glsl */ `{
      float ahead = dot(-cameraPosition, ray);
      float rim = sqrt(max(dot(cameraPosition, cameraPosition) - ahead * ahead, 0.0));
      gl_FragColor.a = clamp((${EARTH_RADIUS.toFixed(4)} - rim) / max(fwidth(rim) * 1.5, 1e-6), 0.0, 1.0);
    }
    #include <tonemapping_fragment>`,
);

/**
 * The whole Earth, from any distance. The one behind the rockets is a bowl that ends a little behind
 * the horizon of a low orbit. Both share their light and their clouds. Drawn at fewer dots than the
 * craft in front of it, in units of 1000 km.
 */
const value = <T>(one: T) => ({ value: one });

export class EarthBall {
  readonly #scene = new Scene();
  readonly #camera = new PerspectiveCamera(30, 1, 0.01, 900);
  readonly sun = new Vector3(1, 0, 0);
  readonly #globe: Mesh<SphereGeometry, ShaderMaterial>;
  readonly #air: Mesh<SphereGeometry, ShaderMaterial>;
  /** A coarse one for when it fills the view, and a fine one. So a cut never has to make one. */
  readonly #targets = [picture(), picture()] as const;
  readonly #page = new Scene();
  readonly #sheet: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #flat = new OrthographicCamera();
  readonly #maps: readonly Texture[];

  private constructor(noise: Texture, [day, night, clouds]: readonly [Texture, Texture, Texture]) {
    this.#maps = [day, night, clouds];
    this.#globe = new Mesh(
      new SphereGeometry(EARTH_RADIUS, 160, 100),
      new ShaderMaterial({
        uniforms: {
          dayMap: value(day),
          nightMap: value(night),
          cloudMap: value(clouds),
          // Nobody looks at these places from near by, but every sampler wants a picture.
          europeMap: value(night),
          atlanticMap: value(night),
          stormMap: value(night),
          noiseMap: value(noise),
          loaded: value(1),
          sharp: value(0),
          cloudDrift: value(0),
          sun: value(this.sun),
        },
        vertexShader: GROUND_VERTEX,
        fragmentShader: GROUND,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.#globe.renderOrder = 1;
    this.#globe.frustumCulled = false;
    this.#air = new Mesh(
      new SphereGeometry(1, 32, 24),
      new ShaderMaterial({
        uniforms: { sun: value(this.sun) },
        vertexShader: AIR_VERTEX,
        fragmentShader: AIR_FRAGMENT,
        side: BackSide,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        // The air adds its light and hides nothing.
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
      }),
    );
    this.#air.frustumCulled = false;
    this.#scene.add(this.#air, this.#globe);
    this.#sheet = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: { picture: value(this.#targets[0].texture) },
        vertexShader:
          'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: /* glsl */ `
          uniform sampler2D picture;
          varying vec2 at;
          void main() {
            gl_FragColor = texture2D(picture, at);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        // What glows is written there, and the Earth does not.
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
      }),
    );
    this.#sheet.frustumCulled = false;
    this.#page.add(this.#sheet);
  }

  static async load(noise: Texture): Promise<EarthBall> {
    const maps = await Promise.all([
      loadPicture('../earth/day-4096', { color: true, flip: true }),
      loadPicture('../earth/night-2048', { flip: true }),
      loadPicture('../earth/clouds-2048', { flip: true }),
    ]);
    for (const map of maps) {
      map.wrapS = RepeatWrapping;
      map.minFilter = LinearMipmapLinearFilter;
      map.anisotropy = 4;
    }
    return new EarthBall(noise, maps);
  }

  /** Which way the globe is turned under the way of the craft. */
  get turn(): Quaternion {
    return this.#globe.quaternion;
  }

  /**
   * `eye` in 1000 km from the middle of the Earth. Only the way `camera` looks counts. `dots` is how
   * many the picture in front has, and `share` how many of them the Earth gets in each direction.
   */
  draw(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    eye: Vector3,
    dots: readonly [number, number],
    share = 1,
  ): void {
    const [width, height] = [Math.round(dots[0] * share), Math.round(dots[1] * share)];
    const target = this.#targets[share < 1 ? 0 : 1];
    if (target.width !== width || target.height !== height) target.setSize(width, height);
    const { picture: page } = this.#sheet.material.uniforms;
    if (page) page.value = target.texture;
    const view = this.#camera;
    view.position.copy(eye);
    view.quaternion.copy(camera.quaternion);
    view.fov = camera.fov;
    view.aspect = camera.aspect;
    view.view = camera.view;
    view.updateProjectionMatrix();
    this.#air.position.copy(eye);
    const before = gl.getRenderTarget();
    const alpha = gl.getClearAlpha();
    gl.setRenderTarget(target);
    gl.setClearAlpha(0);
    gl.clear();
    gl.render(this.#scene, view);
    gl.setClearAlpha(alpha);
    gl.setRenderTarget(before);
    gl.render(this.#page, this.#flat);
  }

  dispose(): void {
    for (const one of this.#targets) one.dispose();
    for (const map of this.#maps) map.dispose();
    for (const { geometry, material } of [this.#globe, this.#air, this.#sheet]) {
      geometry.dispose();
      material.dispose();
    }
  }
}

function picture() {
  return new WebGLRenderTarget(16, 16, {
    type: HalfFloatType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
}
