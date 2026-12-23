import {
  type Camera,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector3,
} from 'three';
import { SKY_LOOKUP, outdoor } from './outdoor.ts';

const VERTEX = /* glsl */ `
  attribute vec4 spot;
  attribute vec4 look;
  attribute float heat;
  uniform vec3 fireAt;
  uniform vec3 sunDirection;
  varying vec2 onSheet;
  varying float cover;
  varying float glow;
  varying float high;
  varying vec3 toSun;
  varying vec3 toSky;
  varying vec4 toFire;
  varying vec3 place;
  void main() {
    float c = cos(look.x), s = sin(look.x);
    vec2 corner = position.xy;
    vec4 middle = viewMatrix * vec4(spot.xyz, 1.0);
    vec2 turned = mat2(c, s, -s, c) * corner;
    middle.xy += turned * spot.w;
    gl_Position = projectionMatrix * middle;
    place = spot.xyz + (transpose(mat3(viewMatrix)) * vec3(turned, 0.0)) * spot.w;
    high = place.y;
    onSheet = (vec2(mod(look.y, 2.0), 1.0 - floor(look.y / 2.0)) + (corner * 0.96 + 1.0) * 0.5) * 0.5;
    cover = look.z;
    glow = heat;
    // Directions as the picture of this puff sees them, turned with it.
    mat3 v = mat3(viewMatrix);
    mat2 back = mat2(c, -s, s, c);
    toSun = v * sunDirection; toSun.xy = back * toSun.xy;
    toSky = v * vec3(0.0, 1.0, 0.0); toSky.xy = back * toSky.xy;
    vec3 away = fireAt - spot.xyz;
    float d = length(away);
    toFire.xyz = v * (away / max(d, 0.01)); toFire.xy = back * toFire.xy;
    toFire.w = 1.0 / (1.0 + d * d / 420.0);
  }`;

const FRAGMENT = /* glsl */ `
  ${SKY_LOOKUP}
  uniform sampler2D sheetA;
  uniform sampler2D sheetB;
  uniform vec3 sunColor;
  uniform vec3 skyColor;
  uniform vec3 fireColor;
  uniform vec3 tint;
  uniform float floorHeight;
  uniform float softness;
  uniform float hazeAmount;
  varying vec2 onSheet;
  varying float cover;
  varying float glow;
  varying float high;
  varying vec3 toSun;
  varying vec3 toSky;
  varying vec4 toFire;
  varying vec3 place;
  // How bright the smoke is when light comes from a direction. Six sides were worked out before.
  float lit(vec3 d, vec4 a, vec3 b) {
    vec3 w = d * d;
    return w.x * (d.x > 0.0 ? a.r : a.g) + w.y * (d.y > 0.0 ? a.b : b.r) + w.z * (d.z > 0.0 ? b.g : b.b);
  }
  void main() {
    vec4 a = texture2D(sheetA, onSheet);
    float alpha = a.a * cover * smoothstep(floorHeight, floorHeight + softness, high);
    if (alpha < 0.004) discard;
    vec3 b = texture2D(sheetB, onSheet).rgb;
    float soft = (a.r + a.g + a.b + b.r + b.g + b.b) / 6.0;
    vec3 light = sunColor * lit(toSun, a, b) * 0.85 + skyColor * (0.55 * lit(toSky, a, b) + 0.75 * soft);
    light += fireColor * (lit(toFire.xyz, a, b) + 0.35 * soft) * toFire.w;
    vec3 color = tint * light / 3.14159;
    color += vec3(9.0, 3.4, 0.8) * glow * glow * (0.4 + soft);
    float far = length(place - cameraPosition);
    float veil = 1.0 - exp(-far * hazeAmount * (0.35 + 0.65 * exp(-max(cameraPosition.y, 0.0) / 2600.0)) * exp(-max(high, 0.0) / 5000.0));
    vec3 ray = (place - cameraPosition) / far;
    color = mix(color, skyIn(normalize(vec3(ray.x, max(ray.y, 0.02), ray.z))), veil);
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export interface Puff {
  x: number;
  y: number;
  z: number;
  /** Half its width, m. */
  size: number;
  turn: number;
  cell: number;
  /** How well it hides what is behind it, 0 to 1. */
  cover: number;
  /** How much it glows by itself, 0 to 1. */
  heat: number;
}

/** Many balls of smoke or cloud, sorted from far to near and drawn in one go. */
export class Puffs {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly #spot: InstancedBufferAttribute;
  readonly #look: InstancedBufferAttribute;
  readonly #heat: InstancedBufferAttribute;
  readonly #order: { index: number; far: number }[];
  readonly fireAt = new Vector3();
  readonly fireColor = new Color(0, 0, 0);

  constructor(
    most: number,
    pictures: { a: Texture; b: Texture },
    light: { sun: Color; sky: Color },
    tint = new Color(0.86, 0.85, 0.83),
  ) {
    const geometry = new InstancedBufferGeometry();
    const square = new PlaneGeometry(2, 2);
    geometry.setIndex(square.getIndex());
    geometry.setAttribute('position', square.getAttribute('position'));
    const make = (size: number) => {
      const attribute = new InstancedBufferAttribute(new Float32Array(most * size), size);
      attribute.setUsage(DynamicDrawUsage);
      return attribute;
    };
    this.#spot = make(4);
    this.#look = make(4);
    this.#heat = make(1);
    geometry.setAttribute('spot', this.#spot);
    geometry.setAttribute('look', this.#look);
    geometry.setAttribute('heat', this.#heat);
    geometry.instanceCount = 0;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        uniforms: {
          skyMap: outdoor.sky,
          sunDirection: outdoor.sun,
          hazeAmount: outdoor.haze,
          sheetA: { value: pictures.a },
          sheetB: { value: pictures.b },
          sunColor: { value: light.sun },
          skyColor: { value: light.sky },
          fireAt: { value: this.fireAt },
          fireColor: { value: this.fireColor },
          tint: { value: tint },
          floorHeight: { value: -1e6 },
          softness: { value: 1 },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.#order = Array.from({ length: most }, () => ({ index: 0, far: 0 }));
  }

  /** Smoke fades out where it touches the ground, instead of being cut off there. */
  setFloor(height: number, softness: number): void {
    const { floorHeight, softness: soft } = this.mesh.material.uniforms;
    if (floorHeight) floorHeight.value = height;
    if (soft) soft.value = softness;
  }

  draw(puffs: readonly Puff[], camera: Camera): void {
    const count = Math.min(puffs.length, this.#order.length);
    // The third row of the view matrix gives the distance from the camera.
    const e = VIEW.copy(camera.matrixWorld).invert().elements;
    for (let i = 0; i < count; i++) {
      const p = puffs[i];
      const slot = this.#order[i];
      if (!p || !slot) continue;
      slot.index = i;
      slot.far = (e[2] ?? 0) * p.x + (e[6] ?? 0) * p.y + (e[10] ?? 0) * p.z;
    }
    const sorted = this.#order.slice(0, count).toSorted((a, b) => a.far - b.far);
    sorted.forEach((slot, k) => {
      const p = puffs[slot.index];
      if (!p) return;
      this.#spot.setXYZW(k, p.x, p.y, p.z, p.size);
      this.#look.setXYZW(k, p.turn, p.cell, p.cover, 0);
      this.#heat.setX(k, p.heat);
    });
    this.#spot.needsUpdate = this.#look.needsUpdate = this.#heat.needsUpdate = true;
    this.mesh.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
  }
}

const VIEW = new Matrix4();
