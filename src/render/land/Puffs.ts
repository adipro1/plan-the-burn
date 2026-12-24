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

/**
 * The light on a ball of smoke is worked out once per corner instead of once per pixel, because
 * hundreds of them lie over each other. `side0` to `side5` are the colours that come from the
 * six sides of the picture: right, left, top, low, front, back.
 */
const VERTEX = /* glsl */ `
  attribute vec4 spot;
  attribute vec4 look;
  attribute vec2 heat;
  ${SKY_LOOKUP}
  uniform vec3 fireAt;
  uniform vec3 sunColor;
  uniform vec3 skyColor;
  uniform vec3 lightAbove;
  uniform float litFrom;
  uniform vec3 fireColor;
  uniform vec3 tint;
  uniform float hazeAmount;
  varying vec2 onSheet;
  varying vec2 grainAt;
  varying float cover;
  varying float high;
  varying vec3 side0, side1, side2, side3, side4, side5;
  varying vec3 own;
  void main() {
    float c = cos(look.x), s = sin(look.x);
    vec2 corner = position.xy;
    vec4 middle = viewMatrix * vec4(spot.xyz, 1.0);
    vec2 turned = mat2(c, s, -s, c) * corner;
    middle.xy += turned * spot.w;
    gl_Position = projectionMatrix * middle;
    vec3 place = spot.xyz + (transpose(mat3(viewMatrix)) * vec3(turned, 0.0)) * spot.w;
    high = place.y;
    onSheet = (vec2(mod(look.y, 2.0), 1.0 - floor(look.y / 2.0)) + (corner * 0.96 + 1.0) * 0.5) * 0.5;
    grainAt = corner * 0.55 + vec2(look.x, look.w);
    cover = look.z;

    // Directions as the picture of this puff sees them, turned with it.
    mat3 v = mat3(viewMatrix);
    mat2 back = mat2(c, -s, s, c);
    vec3 toSun = v * sunDirection; toSun.xy = back * toSun.xy;
    vec3 toSky = v * vec3(0.0, 1.0, 0.0); toSky.xy = back * toSky.xy;
    vec3 away = fireAt - spot.xyz;
    float d = length(away);
    vec3 toFire = v * (away / max(d, 0.01)); toFire.xy = back * toFire.xy;
    vec3 fire = fireColor / (1.0 + d * d / 420.0);
    vec3 a2 = toSun * toSun, b2 = toSky * toSky, c2 = toFire * toFire;
    vec3 even = (skyColor * 0.75 + fire * 0.35) / 6.0;
    vec3 sun = mix(sunColor, lightAbove, step(-1e5, litFrom) * smoothstep(litFrom, litFrom * 1.7 + 150.0, high)) * 0.85, sky = skyColor * 0.55;
    side0 = even + sun * a2.x * step(0.0, toSun.x) + sky * b2.x * step(0.0, toSky.x) + fire * c2.x * step(0.0, toFire.x);
    side1 = even + sun * a2.x * step(toSun.x, 0.0) + sky * b2.x * step(toSky.x, 0.0) + fire * c2.x * step(toFire.x, 0.0);
    side2 = even + sun * a2.y * step(0.0, toSun.y) + sky * b2.y * step(0.0, toSky.y) + fire * c2.y * step(0.0, toFire.y);
    side3 = even + sun * a2.y * step(toSun.y, 0.0) + sky * b2.y * step(toSky.y, 0.0) + fire * c2.y * step(toFire.y, 0.0);
    side4 = even + sun * a2.z * step(0.0, toSun.z) + sky * b2.z * step(0.0, toSky.z) + fire * c2.z * step(0.0, toFire.z);
    side5 = even + sun * a2.z * step(toSun.z, 0.0) + sky * b2.z * step(toSky.z, 0.0) + fire * c2.z * step(toFire.z, 0.0);

    float far = length(place - cameraPosition);
    float veil = 1.0 - exp(-far * hazeAmount * (0.35 + 0.65 * exp(-max(cameraPosition.y, 0.0) / 2600.0)) * exp(-max(high, 0.0) / 5000.0));
    vec3 ray = (place - cameraPosition) / far;
    vec3 hot = mix(vec3(9.0, 3.4, 0.8), vec3(6.5, 1.35, 0.07), heat.y) * heat.x * heat.x;
    vec3 through = tint * (1.0 - 0.9 * heat.y) / 3.14159 * (1.0 - veil);
    side0 = side0 * through + hot / 6.0 * (1.0 - veil);
    side1 = side1 * through + hot / 6.0 * (1.0 - veil);
    side2 = side2 * through + hot / 6.0 * (1.0 - veil);
    side3 = side3 * through + hot / 6.0 * (1.0 - veil);
    side4 = side4 * through + hot / 6.0 * (1.0 - veil);
    side5 = side5 * through + hot / 6.0 * (1.0 - veil);
    own = hot * 0.4 * (1.0 - veil) + skyIn(normalize(vec3(ray.x, max(ray.y, 0.02), ray.z))) * veil;
  }`;

const FRAGMENT = /* glsl */ `
  uniform sampler2D sheetA;
  uniform sampler2D sheetB;
  uniform sampler2D detailMap;
  uniform float floorHeight;
  uniform float softness;
  varying vec2 onSheet;
  varying vec2 grainAt;
  varying float cover;
  varying float high;
  varying vec3 side0, side1, side2, side3, side4, side5;
  varying vec3 own;
  void main() {
    vec4 a = texture2D(sheetA, onSheet);
    float base = a.a * cover * smoothstep(floorHeight, floorHeight + softness, high);
    if (base < 0.004) discard;
    vec3 b = texture2D(sheetB, onSheet).rgb;
    // Finer curls than the picture has, mostly at the rim.
    float grain = texture2D(detailMap, grainAt).r - 0.5;
    float alpha = clamp(base + grain * 1.8 * base * (1.0 - a.a * 0.85), 0.0, 1.0);
    vec3 color = a.r * side0 + a.g * side1 + a.b * side2 + b.r * side3 + b.g * side4 + b.b * side5;
    gl_FragColor = vec4(color * (1.0 + grain * 0.3) + own, alpha);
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
  /** How dark it is, 0 for steam and 1 for soot. */
  soot?: number;
  /** Its size at the start. Only used to give every puff its own grain. */
  first?: number;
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
  /** Sunlight over the height, m, up to which the land still lies in the dark. */
  readonly lightAbove = new Color(0, 0, 0);
  readonly litFrom = { value: -1e6 };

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
    this.#heat = make(2);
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
          trueSun: outdoor.trueSun,
          hazeAmount: outdoor.haze,
          detailMap: outdoor.detail,
          sheetA: { value: pictures.a },
          sheetB: { value: pictures.b },
          sunColor: { value: light.sun },
          skyColor: { value: light.sky },
          lightAbove: { value: this.lightAbove },
          litFrom: this.litFrom,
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
    // The list keeps its order from one picture to the next, so sorting it again is quick.
    for (let i = count; i < this.#order.length; i++) {
      const slot = this.#order[i];
      if (slot) slot.far = Infinity;
    }
    this.#order.sort(farFirst);
    for (let k = 0; k < count; k++) {
      const p = puffs[this.#order[k]?.index ?? 0];
      if (!p) continue;
      this.#spot.setXYZW(k, p.x, p.y, p.z, p.size);
      this.#look.setXYZW(k, p.turn, p.cell, p.cover, p.first ?? 0);
      this.#heat.setXY(k, p.heat, p.soot ?? 0);
    }
    for (const attribute of [this.#spot, this.#look, this.#heat]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * attribute.itemSize);
    }
    this.#spot.needsUpdate = this.#look.needsUpdate = this.#heat.needsUpdate = true;
    this.mesh.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
  }
}

const VIEW = new Matrix4();
const farFirst = (a: { far: number }, b: { far: number }) => a.far - b.far;
