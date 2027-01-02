import {
  BoxGeometry,
  CubeCamera,
  type CubeTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  Scene,
  ShaderMaterial,
  type WebGLRenderer,
  WebGLCubeRenderTarget,
} from 'three';

const NOISE = /* glsl */ `
  vec3 hash3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i).x, hash3(i + vec3(1, 0, 0)).x, f.x), mix(hash3(i + vec3(0, 1, 0)).x, hash3(i + vec3(1, 1, 0)).x, f.x), f.y),
      mix(mix(hash3(i + vec3(0, 0, 1)).x, hash3(i + vec3(1, 0, 1)).x, f.x), mix(hash3(i + vec3(0, 1, 1)).x, hash3(i + vec3(1, 1, 1)).x, f.x), f.y), f.z);
  }
  float hills(vec3 p, int count) {
    float sum = 0.0, all = 0.0, strong = 1.0;
    for (int i = 0; i < count; i++) {
      sum += strong * (noise(p) * 2.0 - 1.0);
      all += strong;
      strong *= 0.55;
      p = p.yzx * 2.03 + 11.7;
    }
    return sum / all * 1.5;
  }`;

/** Europa from far away: a smooth bright ball, scratched all around, brown where the ice is old and broken. */
const EUROPA = /* glsl */ `
  varying vec3 way;
  ${NOISE}
  void main() {
    vec3 d = normalize(way);
    float large = hills(d * 1.7 + 3.0, 5), rough = hills(d * 9.0, 6), small = hills(d * 46.0, 5);
    float broken = smoothstep(-0.3, 0.26, large * 0.9 + rough * 0.42);
    float mottled = broken * smoothstep(-0.25, 0.4, hills(d * 17.0 + 4.0, 6));
    float dirt = 0.14 + 0.34 * broken + 0.4 * mottled + 0.16 * small + 0.12 * rough;
    float bright = 0.16 * hills(d * 4.0 + 9.0, 6) + 0.1 * small;
    vec3 warp = vec3(hills(d * 1.5, 5), hills(d * 1.5 + 7.0, 5), hills(d * 1.5 + 19.0, 5)) * 0.045;
    for (int i = 0; i < 170; i++) {
      vec3 a = hash3(vec3(float(i) * 7.31 + 1.0, 3.7, 9.1)) * 2.0 - 1.0;
      vec3 b = hash3(vec3(float(i) * 3.17 + 5.0, 8.3, 2.9));
      vec3 axis = normalize(a + 1e-3);
      float young = float(i) / 170.0;
      // Most are long arcs of a circle around the whole ball. Each fades out somewhere.
      float off = dot(d + warp * (0.5 + b.z), axis) - (b.x - 0.5) * 0.9;
      vec3 middle = normalize(cross(axis, b - 0.5) + axis * (b.x - 0.5) * 0.9);
      float least = mix(0.8, -0.3, b.y);
      float reach = smoothstep(least, least + 0.22, dot(d, middle) + 0.16 * rough);
      float wide = mix(0.0017, 0.0072, pow(b.z, 4.0)) * (0.8 + 0.5 * rough);
      float c = abs(off) / wide;
      float line = exp(-c * c * 0.5) * reach * (0.5 + 0.5 * young);
      // A pale stripe runs along the middle of the widest ones.
      float pale = b.z > 0.8 ? exp(-c * c * 9.0) : 0.0;
      dirt = mix(dirt, 0.74 + 0.2 * b.y, line * (1.0 - 0.8 * pale) * (0.8 + 0.2 * b.x));
      bright += pale * line * 0.3;
    }
    // One young crater, with bright rays that run over half of the ball.
    vec3 hit = normalize(vec3(0.35, -0.5, 0.79));
    float far = acos(clamp(dot(d, hit), -1.0, 1.0));
    vec3 side = normalize(cross(hit, vec3(0.0, 1.0, 0.0)));
    float turn = atan(dot(d, cross(hit, side)), dot(d, side));
    float rays = pow(noise(vec3(cos(turn) * 7.0, sin(turn) * 7.0, 1.0)), 3.0) * 2.2;
    bright += (smoothstep(0.045, 0.01, far) * 0.5 + rays * exp(-far * 7.0) * 0.45) * smoothstep(0.006, 0.014, far);
    dirt *= 1.0 - 0.7 * smoothstep(0.08, 0.015, far);
    dirt = clamp(dirt * (0.86 + 0.3 * small + 0.16 * rough), 0.0, 1.0);
    vec3 ice = vec3(0.77, 0.765, 0.745) + bright * vec3(0.5, 0.48, 0.44);
    vec3 brown = mix(vec3(0.53, 0.37, 0.25), vec3(0.30, 0.165, 0.10), smoothstep(0.35, 1.0, dirt));
    gl_FragColor = vec4(sqrt(clamp(mix(ice, brown, pow(dirt, 0.9) * 0.95), 0.0, 1.0)), clamp(0.5 + 0.5 * rough, 0.0, 1.0));
  }`;

/** Ganymede: old dark plates full of craters, and between them bright lanes of grooves. */
const GANYMEDE = /* glsl */ `
  varying vec3 way;
  ${NOISE}
  void main() {
    vec3 d = normalize(way);
    vec3 q = d + 0.17 * vec3(hills(d * 2.1, 7), hills(d * 2.1 + 7.0, 7), hills(d * 2.1 + 19.0, 7));
    // The nearest two of some places on the ball: what lies between two plates is a lane.
    float one = 9.0, two = 9.0;
    vec3 mine = vec3(0.0), next = vec3(0.0);
    for (int i = 0; i < 74; i++) {
      vec3 at = normalize(hash3(vec3(float(i) * 5.3 + 2.0, 4.1, 7.7)) * 2.0 - 1.0 + 1e-3);
      float far = distance(q, at);
      if (far < one) { two = one; next = mine; one = far; mine = at; }
      else if (far < two) { two = far; next = at; }
    }
    vec3 dice = hash3(mine * 91.0);
    float gap = two - one;
    float old = smoothstep(0.02, 0.05, gap - 0.13 * dice.y) * step(0.3, dice.x);
    float rough = hills(d * 12.0, 6), small = hills(d * 60.0, 5);
    vec3 along = normalize(mix(mine - next, hash3(next * 31.0 + mine * 17.0) - 0.5, step(0.05, gap)) + 1e-3);
    float rows = sin(dot(d, along) * 260.0 + 1.5 * rough) * 0.6 + sin(dot(d, along) * 610.0) * 0.4;
    float shade = mix(0.5 + 0.035 * rows + 0.15 * rough + 0.05 * small, 0.27 + 0.13 * rough + 0.07 * small, old);
    // Frost at both ends.
    shade += 0.14 * smoothstep(0.55, 0.9, abs(d.y) + 0.12 * rough);
    float bright = 0.0, dark = 0.0;
    for (int i = 0; i < 320; i++) {
      vec3 dice_ = hash3(vec3(float(i) * 2.9 + 7.0, 1.7, 5.9));
      vec3 at = normalize(hash3(vec3(float(i) * 11.3, 6.1, 3.3)) * 2.0 - 1.0 + 1e-3);
      float wide = mix(0.005, 0.045, pow(dice_.x, 5.0));
      float far = distance(d, at) / wide;
      if (far > 9.0) continue;
      float fresh = step(0.84, dice_.y);
      float rim = exp(-pow((far - 1.0) / 0.16, 2.0));
      bright += rim * 0.13 + fresh * (smoothstep(1.3, 0.6, far) * 0.16 + exp(-far * 0.75) * 0.3 * pow(noise(normalize(d - at) * 6.0 + 20.0), 2.0) * 3.0);
      dark += (1.0 - fresh) * smoothstep(1.0, 0.7, far) * 0.07;
    }
    shade = clamp(shade + bright - dark, 0.05, 0.98);
    vec3 c = mix(vec3(0.33, 0.27, 0.215), vec3(0.78, 0.755, 0.72), smoothstep(0.22, 0.85, shade)) * (0.5 + 0.5 * shade);
    gl_FragColor = vec4(sqrt(clamp(c, 0.0, 1.0)), clamp(0.5 + 0.3 * rows * (1.0 - old) + 0.3 * small, 0.0, 1.0));
  }`;

const plain = (vertexShader: string, fragmentShader: string) =>
  new ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: DoubleSide,
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

/** The whole ball of a moon, seen from its middle. Painted once. */
export function bakeMoon(
  gl: WebGLRenderer,
  which: 'europa' | 'ganymede',
  wide: number,
): { readonly map: CubeTexture; dispose(): void } {
  const target = new WebGLCubeRenderTarget(wide, {
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  const scene = new Scene();
  const room = new Mesh(
    new BoxGeometry(2, 2, 2),
    plain(
      'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      which === 'europa' ? EUROPA : GANYMEDE,
    ),
  );
  scene.add(room);
  new CubeCamera(0.1, 10, target).update(gl, scene);
  room.geometry.dispose();
  room.material.dispose();
  return { map: target.texture, dispose: () => target.dispose() };
}
