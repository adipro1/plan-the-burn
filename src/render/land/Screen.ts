import {
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';

const VERTEX = /* glsl */ `
  varying vec2 at;
  void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/** Only what glows is kept. The scene writes 1 minus its glow where a picture has its cover. */
const BRIGHT = /* glsl */ `
  uniform sampler2D picture;
  uniform vec2 pixel;
  varying vec2 at;
  vec3 bright(vec2 p) {
    vec4 c = texture2D(picture, p);
    return c.rgb * (1.0 - c.a) * smoothstep(0.7, 0.95, max(c.r, max(c.g, c.b)));
  }
  void main() {
    gl_FragColor = vec4((bright(at + pixel * vec2(-1.0, -1.0)) + bright(at + pixel * vec2(1.0, -1.0))
      + bright(at + pixel * vec2(-1.0, 1.0)) + bright(at + pixel)) * 0.25, 1.0);
  }`;

const SMALLER = /* glsl */ `
  uniform sampler2D picture;
  uniform vec2 pixel;
  varying vec2 at;
  void main() {
    vec3 c = texture2D(picture, at).rgb * 4.0;
    c += texture2D(picture, at + pixel * vec2(-1.0, -1.0)).rgb + texture2D(picture, at + pixel * vec2(1.0, -1.0)).rgb;
    c += texture2D(picture, at + pixel * vec2(-1.0, 1.0)).rgb + texture2D(picture, at + pixel).rgb;
    gl_FragColor = vec4(c / 8.0, 1.0);
  }`;

const LARGER = /* glsl */ `
  uniform sampler2D picture;
  uniform sampler2D wide;
  uniform vec2 pixel;
  varying vec2 at;
  void main() {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float turn = float(i) * 0.7853982;
      c += texture2D(wide, at + pixel * 1.5 * vec2(cos(turn), sin(turn))).rgb;
    }
    gl_FragColor = vec4(texture2D(picture, at).rgb * 0.5 + c * 0.0875, 1.0);
  }`;

/** The shine, and a little more contrast and colour, as a lens and film would give. */
const FINISH = /* glsl */ `
  vec3 finish(vec3 color, vec3 shine) {
    color = 1.0 - (1.0 - color) * (1.0 - min(shine, 1.0));
    color = mix(color, color * color * (3.0 - 2.0 * color), 0.09);
    return mix(vec3(dot(color, vec3(0.2126, 0.7152, 0.0722))), color, 1.03);
  }`;

/**
 * Brings the picture to the full size of the screen. It looks at the twelve pixels around each
 * place, finds the direction of the edge there, and stretches its filter along it, so edges stay
 * sharp and without steps. This is the idea of AMD's FSR 1. The last lines add some sharpness.
 */
const ENLARGE = /* glsl */ `
  uniform sampler2D picture;
  uniform sampler2D glow;
  uniform vec2 size;
  uniform vec2 share;
  uniform float sharpen;
  varying vec2 at;
  ${FINISH}
  float bright(vec3 c) { return c.g + 0.5 * (c.r + c.b); }
  void edge(inout vec2 way, inout float len, float w, float up, float left, float mid, float right, float down) {
    vec2 d = vec2(right - left, down - up);
    vec2 most = max(max(abs(vec2(right, down) - mid), abs(mid - vec2(left, up))), 1e-5);
    way += d * w;
    vec2 l = clamp(abs(d) / most, 0.0, 1.0);
    len += dot(l * l, vec2(w));
  }
  void tap(inout vec3 sum, inout float all, vec2 off, vec2 way, vec2 len, float lobe, float end_, vec3 c) {
    vec2 v = vec2(dot(off, way), dot(off, vec2(-way.y, way.x))) * len;
    float d = min(dot(v, v), end_);
    float b = 0.4 * d - 1.0, a = lobe * d - 1.0;
    float w = (1.5625 * b * b - 0.5625) * a * a;
    sum += c * w;
    all += w;
  }
  vec3 pick(ivec2 p) { return texelFetch(picture, clamp(p, ivec2(0), ivec2(size) - 1), 0).rgb; }
  void main() {
    vec2 p = gl_FragCoord.xy * share - 0.5;
    ivec2 i = ivec2(floor(p));
    p -= floor(p);
    vec3 f = pick(i), g = pick(i + ivec2(1, 0)), j = pick(i + ivec2(0, 1)), k = pick(i + ivec2(1, 1));
    vec3 least = min(min(f, g), min(j, k)), most = max(max(f, g), max(j, k));
    vec3 color = mix(mix(f, g, p.x), mix(j, k, p.x), p.y);
    vec3 span = most - least;
    if (share.x > 0.99) {
      // Drawn as large as the screen: nothing to enlarge, only a little sharpness.
      vec3 c = pick(ivec2(gl_FragCoord.xy)), l = pick(ivec2(gl_FragCoord.xy) - ivec2(1, 0)), d = pick(ivec2(gl_FragCoord.xy) - ivec2(0, 1));
      vec3 r = pick(ivec2(gl_FragCoord.xy) + ivec2(1, 0)), u = pick(ivec2(gl_FragCoord.xy) + ivec2(0, 1));
      vec3 low = min(c, min(min(l, r), min(u, d))), high = max(c, max(max(l, r), max(u, d)));
      color = clamp(c + (c - (l + r + u + d) * 0.25) * sharpen * 0.45, low, high);
    }
    // Smooth places such as the sky need no work.
    else if (max(span.r, max(span.g, span.b)) > 0.012) {
      vec3 b = pick(i + ivec2(0, -1)), c = pick(i + ivec2(1, -1)), e = pick(i + ivec2(-1, 0)), h = pick(i + ivec2(2, 0));
      vec3 m = pick(i + ivec2(-1, 1)), l = pick(i + ivec2(2, 1)), n = pick(i + ivec2(0, 2)), o = pick(i + ivec2(1, 2));
      float fL = bright(f), gL = bright(g), jL = bright(j), kL = bright(k);
      vec2 way = vec2(0.0);
      float len = 0.0;
      edge(way, len, (1.0 - p.x) * (1.0 - p.y), bright(b), bright(e), fL, gL, jL);
      edge(way, len, p.x * (1.0 - p.y), bright(c), fL, gL, bright(h), kL);
      edge(way, len, (1.0 - p.x) * p.y, fL, bright(m), jL, kL, bright(n));
      edge(way, len, p.x * p.y, gL, jL, kL, bright(l), bright(o));
      float strong = dot(way, way);
      way = strong < 3e-5 ? vec2(1.0, 0.0) : way * inversesqrt(strong);
      len = len * 0.5;
      len *= len;
      float stretch = 1.0 / max(abs(way.x), abs(way.y));
      vec2 shape = vec2(1.0 + (stretch - 1.0) * len, 1.0 - 0.5 * len);
      float lobe = 0.5 - 0.29 * len;
      float end_ = 1.0 / lobe;
      vec3 sum = vec3(0.0);
      float all = 0.0;
      tap(sum, all, vec2(0.0, -1.0) - p, way, shape, lobe, end_, b);
      tap(sum, all, vec2(1.0, -1.0) - p, way, shape, lobe, end_, c);
      tap(sum, all, vec2(-1.0, 0.0) - p, way, shape, lobe, end_, e);
      tap(sum, all, vec2(0.0, 0.0) - p, way, shape, lobe, end_, f);
      tap(sum, all, vec2(1.0, 0.0) - p, way, shape, lobe, end_, g);
      tap(sum, all, vec2(2.0, 0.0) - p, way, shape, lobe, end_, h);
      tap(sum, all, vec2(-1.0, 1.0) - p, way, shape, lobe, end_, m);
      tap(sum, all, vec2(0.0, 1.0) - p, way, shape, lobe, end_, j);
      tap(sum, all, vec2(1.0, 1.0) - p, way, shape, lobe, end_, k);
      tap(sum, all, vec2(2.0, 1.0) - p, way, shape, lobe, end_, l);
      tap(sum, all, vec2(0.0, 2.0) - p, way, shape, lobe, end_, n);
      tap(sum, all, vec2(1.0, 2.0) - p, way, shape, lobe, end_, o);
      color = clamp(sum / all, least, most);
      // Sharper: away from the average around it, but hardly past the brightest and darkest there.
      vec3 around = (b + c + e + h + m + l + n + o + 2.0 * (f + g + j + k)) / 16.0;
      vec3 low = min(least, min(min(min(b, c), min(e, h)), min(min(m, l), min(n, o))));
      vec3 high = max(most, max(max(max(b, c), max(e, h)), max(max(m, l), max(n, o))));
      color = clamp(color + (color - around) * sharpen, mix(least, low, 0.6), mix(most, high, 0.6));
    }
    gl_FragColor = vec4(finish(color, texture2D(glow, at).rgb), 1.0);
  }`;

/** A small copy of the picture. Every place is the average of what it covers. */
const SHRINK = /* glsl */ `
  uniform sampler2D picture;
  uniform sampler2D glow;
  varying vec2 at;
  ${FINISH}
  void main() {
    vec2 across = dFdx(at), up = dFdy(at);
    vec3 color = vec3(0.0);
    for (int x = 0; x < 4; x++)
      for (int y = 0; y < 4; y++)
        color += texture2D(picture, at + across * (float(x) - 1.5) * 0.25 + up * (float(y) - 1.5) * 0.25).rgb;
    gl_FragColor = vec4(finish(color / 16.0, texture2D(glow, at).rgb), 1.0);
  }`;

/** More pixels than this are not worth their time, on very large screens. */
const MOST_PIXELS = 1920 * 1200;

/** The size of a pixel of the picture that is read. All passes share it. */
const PIXEL = new Vector2();

const small = () => new WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: LinearFilter });

/**
 * The scene is drawn smaller than the screen, with four samples per pixel at the edges, and then
 * brought to the full size of the screen. Things that glow get a soft shine on the way.
 */
export class Screen {
  readonly #flat = new OrthographicCamera();
  readonly #page = new Scene();
  readonly #sheet: Mesh<PlaneGeometry, ShaderMaterial>;
  /** One picture for views of the land and one for space, so that a cut never has to make one. */
  readonly #pictures = [this.#picture(), this.#picture()] as const;
  readonly #glow = [small(), small(), small()] as const;
  readonly #back = [small(), small()] as const;
  readonly #size = new Vector2();
  readonly #share = new Vector2();
  readonly #bright = pass(BRIGHT);
  readonly #smaller = pass(SMALLER);
  readonly #larger = pass(LARGER, { wide: { value: null } });
  readonly #enlarge = pass(ENLARGE, {
    glow: { value: null },
    size: { value: this.#size },
    share: { value: this.#share },
    sharpen: { value: 0.35 },
  });
  readonly #shrink = pass(SHRINK, { glow: { value: null } });
  /** Pixels of the screen under the picture. */
  width = 1;
  height = 1;
  #now = this.#pictures[0];

  constructor() {
    this.#sheet = new Mesh(new PlaneGeometry(2, 2), this.#bright);
    this.#sheet.frustumCulled = false;
    this.#page.add(this.#sheet);
  }

  #picture(): WebGLRenderTarget {
    const target = new WebGLRenderTarget(1, 1, {
      samples: 4,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      colorSpace: SRGBColorSpace,
      resolveDepthBuffer: false,
      stencilBuffer: false,
    });
    // The colours are stored just as the shaders write them.
    target.texture.internalFormat = 'RGBA8';
    // This makes Three.js finish the colours in the materials, as it does for the screen. So the
    // picture needs only 4 bytes per sample instead of 8, and edges next to bright things stay smooth.
    return Object.assign(target, { isXRRenderTarget: true });
  }

  /** `share` of the screen's pixels in each direction, for the land and for space. */
  resize(gl: WebGLRenderer, width: number, height: number, land: number, space: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    const { domElement } = gl;
    if (domElement.width !== this.width || domElement.height !== this.height) {
      gl.setPixelRatio(1);
      gl.setSize(this.width, this.height, false);
    }
    const large = Math.min(1, Math.sqrt(MOST_PIXELS / (this.width * this.height)));
    for (const [i, share] of [land, space].entries()) {
      const w = Math.max(1, Math.round(this.width * share * large));
      const h = Math.max(1, Math.round(this.height * share * large));
      this.#pictures[i]?.setSize(w, h);
    }
  }

  /** For things that are only drawn to be ready later: the page keeps its size. */
  hidden(width: number, height: number): this {
    for (const picture of this.#pictures) picture.setSize(width, height);
    return this;
  }

  /** The size that is drawn, in pixels. */
  drawn(space: boolean): readonly [width: number, height: number] {
    const { width, height } = this.#pictures[space ? 1 : 0];
    return [width, height];
  }

  /** From here on everything is drawn into the picture. */
  begin(gl: WebGLRenderer, space: boolean): void {
    this.#now = this.#pictures[space ? 1 : 0];
    gl.setRenderTarget(this.#now);
    gl.clear();
  }

  /** Puts the finished picture on the screen. */
  end(gl: WebGLRenderer): void {
    const from = this.#now;
    let picture = from.texture;
    let { width, height } = from;
    this.#glow.forEach((target, i) => {
      const by = i ? 2 : 4;
      const w = Math.max(1, Math.ceil(width / by));
      const h = Math.max(1, Math.ceil(height / by));
      if (target.width !== w || target.height !== h) {
        target.setSize(w, h);
        this.#back[i]?.setSize(w, h);
      }
      this.#run(gl, i ? this.#smaller : this.#bright, picture, width, height, target);
      picture = target.texture;
      width = w;
      height = h;
    });
    for (const i of [1, 0] as const) {
      const wide = picture;
      set(this.#larger, 'wide', wide);
      this.#run(gl, this.#larger, this.#glow[i].texture, width, height, this.#back[i]);
      picture = this.#back[i].texture;
      ({ width, height } = this.#back[i]);
    }
    set(this.#enlarge, 'glow', picture);
    this.#size.set(from.width, from.height);
    this.#share.set(from.width / this.width, from.height / this.height);
    this.#run(gl, this.#enlarge, from.texture, from.width, from.height, null);
  }

  /**
   * A small copy of the middle of the picture that `end` has just put on the screen. The graphics
   * chip makes it, and it is fetched only when it is ready. Reading the screen itself would hold up
   * everything for as long as 0.1 s.
   */
  async copy(
    gl: WebGLRenderer,
    width: number,
    height: number,
  ): Promise<Uint8ClampedArray<ArrayBuffer>> {
    const from = this.#now;
    const target = small();
    target.setSize(width, height);
    // A little closer than the player sees it: the rest lies outside of the small picture.
    const wide = Math.min(from.width, (from.height * width) / height) * 0.72;
    const large = width / wide;
    const [w, h] = [from.width * large, from.height * large];
    target.viewport.set((width - w) / 2, (height - h) * 0.38, w, h);
    set(this.#shrink, 'glow', this.#back[0].texture);
    this.#run(gl, this.#shrink, from.texture, from.width, from.height, target);
    gl.setRenderTarget(null);
    const dots = new Uint8Array(width * height * 4);
    try {
      await gl.readRenderTargetPixelsAsync(target, 0, 0, width, height, dots);
    } finally {
      target.dispose();
    }
    return new Uint8ClampedArray(dots.buffer);
  }

  #run(
    gl: WebGLRenderer,
    material: ShaderMaterial,
    picture: Texture,
    width: number,
    height: number,
    to: WebGLRenderTarget | null,
  ): void {
    set(material, 'picture', picture);
    PIXEL.set(1 / width, 1 / height);
    this.#sheet.material = material;
    gl.setRenderTarget(to);
    gl.render(this.#page, this.#flat);
  }

  dispose(): void {
    for (const target of [...this.#pictures, ...this.#glow, ...this.#back]) target.dispose();
  }
}

function pass(fragmentShader: string, more: Record<string, { value: unknown }> = {}) {
  return new ShaderMaterial({
    uniforms: { picture: { value: null }, pixel: { value: PIXEL }, ...more },
    vertexShader: VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

function set(material: ShaderMaterial, name: string, value: unknown): void {
  const uniform = material.uniforms[name];
  if (uniform) uniform.value = value;
}
