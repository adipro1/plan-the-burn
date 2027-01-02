import {
  CustomBlending,
  type CubeTexture,
  Matrix3,
  Matrix4,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  type WebGLRenderer,
  ZeroFactor,
} from 'three';
import { type Jupiter, buildJupiter } from '../way/jupiter.ts';
import { type Ground, bakeGround } from './bake.ts';
import { bakeMoon } from './globe.ts';
import { DETAIL, TILE, type Terrain } from './terrain.ts';

/**
 * Everything large in one picture: Jupiter, and a moon of ice from the
 * whole ball down to single cracks. Each dot of the screen asks what lies on its line of sight, and
 * all light on the ground was worked out before. Lengths in km around the eye.
 */
const FRAGMENT = /* glsl */ `
  uniform vec3 sun;
  uniform float radius;
  uniform float high;
  uniform vec3 up;
  uniform vec3 ahead;
  /** Where the eye is over the large piece, and over the small one. */
  uniform vec4 over;
  uniform vec4 tile;
  /** 1 close to the ground, 0 where only the whole ball is seen. */
  uniform float near;
  uniform float power;
  /** How much of the small cracks is seen. */
  uniform float rough;
  uniform vec3 fill;
  uniform vec3 tone;
  /** km over the ground that go by while the picture is open. */
  uniform float runs;
  uniform vec3 jupiter;
  uniform vec3 pole;
  /** Half its width in the sky, as a sine, and its light. */
  uniform vec2 large;
  /** The small moon Io: where it is, and half its width as a sine. 0 if it is not seen. */
  uniform vec4 io;
  uniform mat3 turn;
  uniform samplerCube moonMap;
  uniform sampler2D leanMap;
  uniform sampler2D colorMap;
  uniform sampler2D detailMap;
  uniform sampler2D jupiterMap;
  varying vec3 way;
  vec4 jupiterAt(vec3 ray) {
    float c = dot(ray, jupiter);
    vec3 off = ray - jupiter * c;
    float r = length(off) / large.x;
    float edge = c > 0.0 ? clamp((1.0 - r) * large.x / max(length(fwidth(ray)) * 0.75, 1e-6) + 0.5, 0.0, 1.0) : 0.0;
    if (edge <= 0.0) return vec4(0.0);
    float deep = sqrt(max(0.0, 1.0 - r * r));
    vec3 n = normalize(off / large.x - jupiter * deep);
    vec3 east = normalize(cross(pole, jupiter));
    vec3 front = cross(east, pole);
    vec2 at = vec2(atan(dot(n, east), -dot(n, front)) / 6.2831853 + 0.5, asin(clamp(dot(n, pole), -1.0, 1.0)) / 3.14159265 + 0.5);
    vec3 c_ = textureLod(jupiterMap, at, max(0.0, log2(length(fwidth(ray)) / large.x * 600.0))).rgb;
    float lit = max(0.0, dot(n, sun));
    return vec4(c_ * pow(lit, 0.8) * (0.5 + 0.5 * deep) * large.y, edge);
  }
  vec3 iceAt(vec3 ray, float t) {
    float deep = radius + high + dot(ray, up) * t;
    vec3 n = normalize(up * (radius + high) + ray * t);
    vec2 p = vec2(atan(dot(ray, ahead) * t, deep), asin(clamp(ray.z * t / radius, -1.0, 1.0))) * radius;
    float facing = max(0.02, dot(n, -ray));
    float dot_ = t * length(fwidth(ray)) * 0.7;
    float wide = dot_ / sqrt(facing);
    vec3 tx = normalize(ahead - n * dot(ahead, n)), tz = cross(tx, n);
    float rise = dot(n, sun);
    vec2 sunFlat = vec2(dot(sun, tx), dot(sun, tz));
    float tall = rise / max(length(sunFlat), 0.02);
    vec4 ball = textureLod(moonMap, turn * n, log2(max(1.0, wide * tile.z / radius)));
    ball.rgb *= ball.rgb;
    vec3 color = ball.rgb;
    vec2 lean = vec2(0.0);
    float open = 1.0, shadow = smoothstep(-0.02, 0.03, tall);
    if (near > 0.001) {
      vec2 dx = dFdx(p), dy = dFdy(p);
      dx.x += sign(dx.x + 1e-9) * runs * 0.5;
      // The large piece once as it is, under the way of the ship, and once much larger around it.
      vec2 a = (p + over.xy) / tile.xy, b = (p + over.xy) / (tile.xy * 4.3) + vec2(0.13, 0.37);
      float side = smoothstep(0.47, 0.36, abs(a.y - 0.5));
      vec4 la = textureGrad(leanMap, a, dx / tile.xy, dy / tile.xy), lb = textureGrad(leanMap, b, dx / tile.xy / 4.3, dy / tile.xy / 4.3);
      vec4 ca = textureGrad(colorMap, a, dx / tile.xy, dy / tile.xy), cb = textureGrad(colorMap, b, dx / tile.xy / 4.3, dy / tile.xy / 4.3);
      vec4 l = mix(lb, la, side), c = mix(cb, ca, side);
      float fine = smoothstep(0.34, 0.05, wide), finer = smoothstep(0.07, 0.01, wide);
      lean = (l.xy - 0.5) * 1.6;
      float low = l.z - 0.2;
      vec3 close = c.rgb * c.rgb;
      open = c.a / 0.85;
      float lows = 1.0;
      if (fine > 0.0) {
        vec2 d = (p + over.zw) / ${DETAIL.x.toFixed(1)};
        vec4 ld = textureGrad(detailMap, d, dx / ${DETAIL.x.toFixed(1)}, dy / ${DETAIL.x.toFixed(1)});
        lean += (ld.xy - 0.5) * 1.6 * fine * rough;
        close *= 1.0 + (ld.a - 0.5) * 0.7 * rough * fine;
        lows = mix(1.0, smoothstep(-0.02, 0.05, tall - (ld.z - 0.2) * rough), fine);
        if (finer > 0.0) {
          vec4 le = textureGrad(detailMap, d.yx * 5.3, dx.yx * 5.3 / ${DETAIL.x.toFixed(1)}, dy.yx * 5.3 / ${DETAIL.x.toFixed(1)});
          lean += (le.yx - 0.5) * finer * rough;
          close *= 1.0 + (le.a - 0.5) * 0.4 * finer;
        }
      }
      float thrown = smoothstep(low - 0.02, low + 0.05, tall) * lows;
      shadow = mix(shadow, thrown, near);
      color = mix(color, close * mix(vec3(1.0), ball.rgb / vec3(0.6, 0.57, 0.53), 0.25), near);
      lean *= near;
      open = mix(1.0, open, near);
    }
    float lit = max(0.0, (rise - dot(lean, sunFlat)) / sqrt(1.0 + dot(lean, lean))) * shadow;
    // Ice throws light back more evenly than chalk, so the ball is not dark towards its edge.
    lit = mix(lit, lit / (lit + facing + 0.05) * 1.25, 0.3);
    // The sunny sides throw a little light into the long shadows beside them.
    float back = (0.022 + 0.13 * clamp(rise, 0.0, 0.4)) * smoothstep(0.0, 0.08, rise) * (1.0 - shadow) * open * near;
    return color * tone * ((lit + back) * power + fill * open * (0.35 + 0.65 * smoothstep(-0.25, 0.3, rise)));
  }
  void main() {
    vec3 ray = normalize(way);
    vec3 color = vec3(0.0);
    float cover = 0.0;
    if (large.x > 0.0) {
      vec4 big = jupiterAt(ray);
      color = big.rgb;
      cover = big.a;
    }
    if (io.w > 0.0) {
      vec3 off = (ray - io.xyz * dot(ray, io.xyz)) / io.w;
      float r = length(off);
      float soft = length(fwidth(ray)) * 0.8 / io.w;
      float there = dot(ray, io.xyz) > 0.0 ? smoothstep(1.0 + soft, 1.0 - soft, r) : 0.0;
      if (there > 0.0) {
        vec3 n = off - io.xyz * sqrt(max(0.0, 1.0 - r * r));
        float spots = sin(n.x * 9.0 + 3.0 * sin(n.y * 7.0)) * sin(n.y * 11.0 + 2.0 * sin(n.z * 8.0));
        vec3 yellow = mix(vec3(0.80, 0.66, 0.28), vec3(0.46, 0.25, 0.09), smoothstep(0.35, 0.8, spots) + 0.5 * smoothstep(0.6, 1.0, abs(n.y)));
        color = mix(color, yellow * max(0.0, dot(n, sun)) * 1.9, there);
        cover = max(cover, there);
      }
    }
    vec3 toMoon = -up * (radius + high);
    float ahead_ = dot(toMoon, ray);
    float gap = radius - length(toMoon - ray * ahead_);
    float outside = high * (2.0 * radius + high);
    float root = ahead_ * ahead_ - outside;
    float dot_ = max(ahead_, 1.0) * length(fwidth(ray)) * 0.75;
    float edge = ahead_ > 0.0 ? clamp(gap / dot_ + 0.5, 0.0, 1.0) : 0.0;
    float t = outside / (ahead_ + sqrt(max(root, 0.0)));
    vec3 ice = iceAt(ray, edge > 0.0 ? t : outside / max(ahead_, 1.0));
    color = mix(color, ice, edge);
    cover = max(cover, edge);
    if (cover <= 0.0) discard;
    gl_FragColor = vec4(color, cover);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb *= cover;
  }`;

export interface IceLook {
  readonly moon: 'europa' | 'ganymede';
  readonly ground: Terrain;
  readonly radius: number;
  /** Towards the Sun and towards Jupiter, where the ship is lowest: x ahead, y up, z to the right. */
  readonly sun: Vector3;
  readonly jupiter: Vector3;
  /** Half of its width in the sky, radians. */
  readonly wide: number;
  /** Towards the small moon Io, if it is seen. */
  readonly io?: Vector3;
}

const put = <T>(value: T) => ({ value });
const wrap = (value: number, size: number) => value - Math.floor(value / size) * size;

export class Ice {
  readonly #scene = new Scene();
  readonly #material: ShaderMaterial;
  readonly #page: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly #unproject = new Matrix4();
  readonly #turned = new Matrix4();
  readonly #gone: { dispose(): void }[];
  readonly #up = new Vector3(0, 1, 0);
  readonly #ahead = new Vector3(1, 0, 0);
  readonly #over = new Vector4();
  readonly #large: Vector2;
  readonly look: IceLook;
  /** Which part of the large piece the ship flies over when it is lowest, km. */
  readonly from = new Vector2(TILE.x / 2, TILE.y / 2);

  constructor(gl: WebGLRenderer, look: IceLook) {
    this.look = look;
    const flat = new Vector2(look.sun.x, look.sun.z).normalize();
    const fine = gl.capabilities.maxTextureSize >= 4096;
    const near: Ground = bakeGround(gl, look.ground, flat, fine ? 4096 : 2048);
    const detail: Ground = bakeGround(gl, 'detail', flat, 1024);
    const moon: { map: CubeTexture; dispose(): void } = bakeMoon(gl, look.moon, 1024);
    // The same clouds as in the other films. Only their picture is used here.
    const jupiter: Jupiter = buildJupiter(1);
    jupiter.bake(gl);
    this.#gone = [near, detail, moon, jupiter];
    this.#large = new Vector2(Math.sin(look.wide), 1.5);
    this.#material = new ShaderMaterial({
      uniforms: {
        unproject: put(this.#unproject),
        sun: put(look.sun),
        radius: put(look.radius),
        high: put(100),
        up: put(this.#up),
        ahead: put(this.#ahead),
        over: put(this.#over),
        tile: put(new Vector4(TILE.x, TILE.y, (1024 * 2) / Math.PI, 0)),
        near: put(1),
        power: put(3),
        rough: put({ crack: 0.75, broken: 0.6, plain: 0.34, grooves: 0.8, detail: 1 }[look.ground]),
        fill: put(new Vector3(0.045, 0.056, 0.078)),
        tone: put(new Vector3(1, 1, 1)),
        runs: put(0),
        jupiter: put(look.jupiter),
        pole: put(new Vector3(0.1, 0.86, -0.5).normalize()),
        large: put(this.#large),
        // 1821 km, and about 290,000 km away when it stands between us and Jupiter.
        io: put(look.io ? new Vector4(look.io.x, look.io.y, look.io.z, 0.0063) : new Vector4()),
        turn: put(new Matrix3()),
        moonMap: put(moon.map),
        leanMap: put(near.lean),
        colorMap: put(near.color),
        detailMap: put(detail.lean),
        jupiterMap: put(jupiter.mesh.material.uniforms['map']?.value as Texture),
      },
      vertexShader: /* glsl */ `
        uniform mat4 unproject;
        varying vec3 way;
        void main() {
          vec4 far = unproject * vec4(position.xy, 1.0, 1.0);
          way = far.xyz / far.w;
          gl_Position = vec4(position.xy, 1.0, 1.0);
        }`,
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      // Nothing here glows, and the stars behind it keep what they have written.
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    });
    this.#page = new Mesh(new PlaneGeometry(2, 2), this.#material);
    this.#page.frustumCulled = false;
    this.#scene.add(this.#page);
  }

  set(name: 'power' | 'near' | 'runs', value: number): void {
    const uniform = this.#material.uniforms[name];
    if (uniform) uniform.value = value;
  }
  /** Turns the map of the whole moon under the way of the ship. */
  place(x: number, y: number, z: number): void {
    const turn = this.#material.uniforms['turn']?.value as Matrix3;
    turn.setFromMatrix4(this.#turned.makeRotationY(y).multiply(new Matrix4().makeRotationX(x)));
    turn.premultiply(new Matrix3().setFromMatrix4(new Matrix4().makeRotationZ(z)));
  }
  shineOfJupiter(light: number): void {
    this.#large.y = light;
  }

  /** `x` and `y` of the ship in km from the middle of the moon. Fills the picture. */
  draw(gl: WebGLRenderer, camera: PerspectiveCamera, x: number, y: number): void {
    const far = Math.hypot(x, y);
    this.#up.set(x / far, y / far, 0);
    this.#ahead.set(y / far, -x / far, 0);
    const along = Math.atan2(x, y) * this.look.radius + this.from.x;
    // Kept small, so that the graphics chip stays exact. The larger piece meets itself after 4.3.
    this.#over.set(
      wrap(along, TILE.x * 43),
      this.from.y,
      wrap(along, DETAIL.x * 10),
      wrap(this.from.y, DETAIL.y),
    );
    this.#unproject
      .copy(this.#turned.extractRotation(camera.matrixWorld))
      .multiply(camera.projectionMatrixInverse);
    const { high } = this.#material.uniforms;
    if (high) high.value = Math.max(0.5, far - this.look.radius);
    gl.render(this.#scene, camera);
  }

  dispose(): void {
    for (const one of this.#gone) one.dispose();
    this.#page.geometry.dispose();
    this.#material.dispose();
  }
}
