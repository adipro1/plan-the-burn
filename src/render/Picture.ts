import {
  GLSL1,
  HalfFloatType,
  type PerspectiveCamera,
  RawShaderMaterial,
  type Scene,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

/** The share of the picture's pixels in each direction that the planet and the stars get now. */
export const planetShare = { now: 1 };

/** The glow is soft, so its longer side needs no more pixels than this. */
const GLOW_PIXELS = 900;

const QUAD_VERTEX = /* glsl */ `
  precision highp float;
  attribute vec3 position;
  attribute vec2 uv;
  varying vec2 at;
  void main() {
    at = uv;
    gl_Position = vec4(position, 1.0);
  }`;

/** The craft lies over the planet. Its exhaust has no cover of its own, only light. */
const OVER_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D planet;
  uniform sampler2D craft;
  varying vec2 at;
  void main() {
    vec4 near = texture2D(craft, at);
    gl_FragColor = vec4(texture2D(planet, at).rgb * (1.0 - near.a) + near.rgb, 1.0);
  }`;

const FINAL_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform sampler2D planet;
  uniform sampler2D craft;
  uniform sampler2D glow;
  uniform float withCraft;
  varying vec2 at;
  #include <tonemapping_pars_fragment>
  #include <colorspace_pars_fragment>
  void main() {
    vec3 color = texture2D(planet, at).rgb;
    if (withCraft > 0.0) {
      vec4 near = texture2D(craft, at);
      color = color * (1.0 - near.a) + near.rgb;
    }
    color = ACESFilmicToneMapping(color + texture2D(glow, at).rgb);
    color = sRGBTransferOETF(vec4(color, 1.0)).rgb;
    // A trace of noise, so that soft gradients show no bands.
    float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    gl_FragColor = vec4(color + (noise - 0.5) / 255.0, 1.0);
  }`;

/**
 * Puts the picture together. The planet is soft and costs the most, so it has a sharpness of
 * its own, which can fall on a slow computer while the craft and the lines stay sharp. Only
 * the craft has edges that need smoothing, so only the craft pays for it.
 */
export class Picture {
  readonly #planet = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  readonly #craft = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
  /** Both together in a small size, for the glow of the brightest things. */
  readonly #both = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false });
  /** The finished picture before its edges are smoothed. */
  readonly #flat = new WebGLRenderTarget(1, 1, { depthBuffer: false });
  readonly #glow = new UnrealBloomPass(new Vector2(1, 1), 0.3, 0.25, 5);
  readonly #edges = new FXAAPass();
  readonly #over = new RawShaderMaterial({
    glslVersion: GLSL1,
    uniforms: { planet: { value: null }, craft: { value: null } },
    vertexShader: QUAD_VERTEX,
    fragmentShader: OVER_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  readonly #final = new RawShaderMaterial({
    glslVersion: GLSL1,
    uniforms: {
      planet: { value: null },
      craft: { value: null },
      glow: { value: null },
      withCraft: { value: 0 },
      toneMappingExposure: { value: 1 },
    },
    vertexShader: QUAD_VERTEX,
    fragmentShader: FINAL_FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  readonly #quad = new FullScreenQuad();
  #size = '';

  constructor() {
    this.#edges.renderToScreen = true;
    // The glow is added at the end, and not into the picture that it was made from.
    const added = (this.#glow.copyUniforms as Record<string, { value: number }>)['opacity'];
    if (added) added.value = 0;
    this.#set(this.#over, 'planet', this.#planet.texture);
    this.#set(this.#over, 'craft', this.#craft.texture);
    this.#set(this.#final, 'planet', this.#planet.texture);
    this.#set(this.#final, 'craft', this.#craft.texture);
    this.#set(this.#final, 'glow', this.#glow.renderTargetsHorizontal[0]?.texture);
  }

  /** `width` and `height` in CSS pixels, `ratio` real pixels for each, `planet` and `craft` the share of those that each gets. */
  setSize(width: number, height: number, ratio: number, planet: number, craft: number): void {
    planetShare.now = planet;
    const wanted = [width, height, ratio, planet, craft].join();
    if (wanted === this.#size) return;
    this.#size = wanted;
    const size = (share: number) =>
      [Math.max(1, Math.round(width * share)), Math.max(1, Math.round(height * share))] as const;
    this.#planet.setSize(...size(ratio * planet));
    this.#craft.setSize(...size(ratio * craft));
    this.#flat.setSize(...size(ratio));
    this.#edges.setSize(...size(ratio));
    const small = Math.min(1, GLOW_PIXELS / Math.max(width, height));
    this.#both.setSize(...size(small));
    this.#glow.setSize(...size(small));
  }

  render(
    gl: WebGLRenderer,
    /** Null in the workshop, where the near picture fills everything. */
    planet: { scene: Scene; camera: PerspectiveCamera } | null,
    craft: { scene: Scene; camera: PerspectiveCamera } | null,
  ): void {
    gl.setRenderTarget(this.#planet);
    if (planet) gl.render(planet.scene, planet.camera);
    else gl.clear();
    if (craft) {
      const alpha = gl.getClearAlpha();
      gl.setClearAlpha(0);
      gl.setRenderTarget(this.#craft);
      gl.clear();
      gl.render(craft.scene, craft.camera);
      gl.setClearAlpha(alpha);
      this.#draw(gl, this.#over, this.#both);
    }
    this.#glow.render(gl, this.#both, craft ? this.#both : this.#planet, 0, false);
    this.#set(this.#final, 'withCraft', craft ? 1 : 0);
    this.#set(this.#final, 'toneMappingExposure', gl.toneMappingExposure);
    this.#draw(gl, this.#final, craft ? this.#flat : null);
    // Very bright edges are still jagged once the light is translated for the screen.
    if (craft) this.#edges.render(gl, this.#flat, this.#flat, 0, false);
    gl.setRenderTarget(null);
  }

  dispose(): void {
    for (const part of [this.#planet, this.#craft, this.#both, this.#flat, this.#over])
      part.dispose();
    for (const part of [this.#final, this.#glow, this.#edges, this.#quad]) part.dispose();
  }

  #draw(gl: WebGLRenderer, material: RawShaderMaterial, target: WebGLRenderTarget | null): void {
    this.#quad.material = material;
    gl.setRenderTarget(target);
    this.#quad.render(gl);
  }

  #set(material: RawShaderMaterial, name: string, value: unknown): void {
    const uniform = material.uniforms[name];
    if (uniform) uniform.value = value;
  }
}
