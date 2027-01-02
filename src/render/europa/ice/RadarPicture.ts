import {
  CustomBlending,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  type WebGLRenderer,
  ZeroFactor,
} from 'three';

/** Where the surface lies, and the bottom of the ice, as shares of the picture from its upper edge. */
export const SURFACE = 0.21;
export const BOTTOM = 0.66;

/**
 * The large picture of the last dive. One column is one echo, and it moves to the left while the ship
 * flies. The longer the radar listens, the deeper it sees: `front` is how far down by now, where 1 is
 * the bottom of the ice. All patterns are looked up in one small picture of noise.
 */
const FRAGMENT = /* glsl */ `
  uniform sampler2D noiseMap;
  uniform float aspect;
  uniform float scroll;
  uniform float start;
  uniform float front;
  uniform float sharp;
  uniform float cover;
  uniform float spot;
  uniform vec2 spotAt;
  uniform float hush;
  varying vec2 at;
  vec4 noise(vec2 p, float soft) { return textureLod(noiseMap, p, soft); }
  float bump(float x, float wide) { x /= wide; return exp(-x * x); }
  void main() {
    float blur = 1.0 - sharp;
    float columns = mix(150.0, 620.0, sharp);
    float x = floor((at.x * aspect + scroll) * columns) / columns;
    // Where the radar has not been yet, there is nothing.
    float there = step(start, x);
    float one = noise(vec2(x * 7.31, 0.37), 0.0).r;
    float y = 1.0 - at.y;
    float d = (y - ${SURFACE.toFixed(3)}) / ${(BOTTOM - SURFACE).toFixed(3)};
    float ground = 0.05 * (noise(vec2(x * 0.17, 0.1), 0.0).g - 0.5) + 0.034 * (noise(vec2(x * 0.9, 0.6), 0.0).b - 0.5);
    float deep = d - ground;
    float light = 0.0;
    float thick = mix(0.024, 0.006, sharp);
    light += 1.25 * bump(deep, thick) + 0.34 * bump(deep - 0.026, thick) + 0.16 * bump(deep - 0.049, thick * 1.2);

    float floor_ = 1.0 + 0.2 * (noise(vec2(x * 0.09, 0.83), 1.0).r - 0.5) + 0.03 * (noise(vec2(x * 0.9, 0.23), 0.5).g - 0.5) * 2.0;
    float inIce = smoothstep(0.0, 0.01, deep) * smoothstep(0.004 + 0.02 * blur, -0.004 - 0.02 * blur, deep - floor_);
    float q = deep / floor_;
    float soft = blur * 4.6;
    // Layers that have sagged and risen, as in every old ice.
    float sag = 0.34 * (noise(vec2(x * 0.11, 0.41 + q * 0.09), 1.0).b - 0.5) * q;
    float layers = 0.0;
    for (int i = 0; i < 3; i++) {
      float k = float(i);
      float line = noise(vec2(x * 0.02 + k * 0.3, (q + sag) * (0.85 + 0.9 * k) + k * 0.17), soft).r;
      layers += pow(smoothstep(0.44, 0.86, line), 1.5) * (0.62 - 0.14 * k);
    }
    // Bows under the cracks near the surface.
    float bows = 0.0;
    for (int i = -1; i <= 1; i++) {
      float cell = floor(x / 0.17) + float(i);
      vec4 dice = noise(vec2(cell * 0.137, 0.77), 0.0);
      float dx = x - (cell + 0.2 + 0.6 * dice.r) * 0.17;
      float top = 0.05 + 0.34 * dice.g;
      bows += bump(deep - sqrt(top * top + dx * dx * 7.0), mix(0.027, 0.007, sharp)) * exp(-abs(dx) * 17.0) * smoothstep(0.38, 0.8, dice.b) * 1.9;
    }
    float grain = noise(vec2(x * 3.9, y * 2.7 * aspect), soft * 0.5).a * 0.6 + noise(vec2(x * 11.3, y * 8.1), soft * 0.5).r * 0.4;
    // Warm ice rises in slow domes, and swallows the signal.
    float domes = smoothstep(0.42, 0.68, noise(vec2(x * 0.16, q * 0.32 + 0.5), 2.0).g) * smoothstep(0.35, 0.9, q);
    // Small lenses of water and salt, scattered through the cold part.
    float lens = pow(smoothstep(0.55, 0.9, noise(vec2(x * 0.9, q * 3.1), soft).g), 2.0) * exp(-q * 1.1);
    float grit = mix(0.55, 1.45, noise(vec2(x * 9.7, y * 23.0), soft * 0.5).b);
    float ice = (0.05 + layers * 0.62 * exp(-q * 1.0) + lens * 0.5 + bows * 0.6 + 0.3 * pow(grain, 2.0) * exp(-q * 1.5)) * grit * (1.0 - 0.72 * domes) + 0.02 * domes;
    light += ice * inIce;
    // The end of the ice: soft above, where it melts, and hard below.
    float over = floor_ - deep;
    float glint = 0.72 + 0.5 * noise(vec2(x * 0.7, 0.93), 0.0).g;
    light += glint * (over > 0.0 ? (0.85 * exp(-over / mix(0.045, 0.014, sharp)) + 0.3 * exp(-over / 0.075)) : bump(over, mix(0.03, 0.007, sharp)));
    // Water. Nothing comes back from it, except almost nothing.
    float inWater = smoothstep(0.0, 0.02, deep - floor_);
    light += inWater * 0.018 * grain;

    // Every echo is a bit stronger or weaker than the one before, and blurred ones are noisy.
    light *= mix(0.62, 0.9, sharp) + mix(0.5, 0.2, sharp) * one;
    light += blur * 0.13 * (grain - 0.35) * step(0.0, deep) * (1.0 - 0.75 * inWater);
    float seen = smoothstep(front + 0.012, front - 0.05, deep);
    light *= seen * there * (1.0 - 0.8 * hush);
    // The line at which it listens now.
    float edge = bump(deep - front, 0.0035) * step(0.02, front) * step(front, 1.69);
    float newest = exp(-(1.0 - at.x) * aspect * 26.0) * seen * smoothstep(-0.01, 0.0, deep) * (1.0 - 0.6 * inWater);
    newest *= 1.0 - 0.8 * hush;
    light = clamp(light, 0.0, 1.35);
    // All of the ice answers in layers and bows that move on with it. This one stands upright, as
    // thin as a needle, and does not move on. It is not drawn in the columns of the picture.
    vec2 off = vec2((at.x - spotAt.x) * aspect, y - spotAt.y);
    off.x += off.y * 0.13;
    float thin = mix(0.0052, 0.0017, sharp), tall = mix(0.021, 0.017, sharp);
    float taper = max(0.0, 1.0 - off.y * off.y / (tall * tall));
    float needle = bump(off.x, thin * (0.35 + 0.65 * taper)) * smoothstep(0.0, 0.35, taper);
    float around = exp(-length(off * vec2(1.0, 0.62)) * 62.0);
    light += spot * mix(0.3, 1.0, sharp) * (needle * 1.5 + around * 0.2);

    vec3 night = mix(vec3(0.0006, 0.0014, 0.0038), vec3(0.0003, 0.0014, 0.0042), inWater);
    vec3 color = night + vec3(0.045, 0.14, 0.31) * light + vec3(0.62, 0.72, 0.72) * pow(light, 2.1);
    color += inWater * seen * there * vec3(0.0, 0.0024, 0.0068) * (1.0 - 0.5 * smoothstep(1.0, 1.8, d));
    color += vec3(0.10, 0.27, 0.46) * (edge * 0.45 + newest * 0.3) * there;
    gl_FragColor = vec4(pow(color, vec3(1.0 / 2.2)) * cover, cover);
  }`;

const put = <T>(value: T) => ({ value });

export class RadarPicture {
  readonly #scene = new Scene();
  readonly #flat = new OrthographicCamera();
  readonly #page: Mesh<PlaneGeometry, ShaderMaterial>;

  constructor(noise: Texture) {
    this.#page = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        uniforms: {
          noiseMap: put(noise),
          aspect: put(16 / 9),
          scroll: put(0),
          start: put(0),
          front: put(0),
          sharp: put(1),
          cover: put(0),
          spot: put(0),
          spotAt: put(new Vector2(0.6, 0.86)),
          hush: put(0),
        },
        vertexShader:
          'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: FRAGMENT,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        transparent: true,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
      }),
    );
    this.#page.frustumCulled = false;
    this.#scene.add(this.#page);
  }

  draw(gl: WebGLRenderer, now: Readonly<Record<string, number | Vector2>>): void {
    const { uniforms } = this.#page.material;
    for (const name in now) {
      const uniform = uniforms[name];
      if (uniform) uniform.value = now[name];
    }
    gl.render(this.#scene, this.#flat);
  }

  dispose(): void {
    this.#page.geometry.dispose();
    this.#page.material.dispose();
  }
}
