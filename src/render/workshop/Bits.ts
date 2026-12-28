import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DynamicDrawUsage,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  ShaderMaterial,
  type Vector3,
} from 'three';

const MOST = 360;

interface Bit {
  life: number;
  left: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  grow: number;
  pull: number;
  drag: number;
  color: readonly [number, number, number];
  /** 0 covers what is behind it like smoke, 1 only adds light like a spark. */
  light: number;
  alpha: number;
}

const some = (reach: number) => (Math.random() - 0.5) * 2 * reach;

/** Sparks, smoke and frost: small soft dots, all drawn in one go. */
export class Bits {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  readonly #bits: Bit[] = [];
  readonly #place = new BufferAttribute(new Float32Array(MOST * 3), 3).setUsage(DynamicDrawUsage);
  readonly #color = new BufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage);
  readonly #size = new BufferAttribute(new Float32Array(MOST), 1).setUsage(DynamicDrawUsage);

  constructor() {
    const shape = new BufferGeometry();
    shape.setAttribute('position', this.#place);
    shape.setAttribute('shade', this.#color);
    shape.setAttribute('size', this.#size);
    this.points = new Points(
      shape,
      new ShaderMaterial({
        uniforms: { high: { value: 700 } },
        vertexShader: /* glsl */ `
          attribute vec4 shade;
          attribute float size;
          uniform float high;
          varying vec4 color;
          void main() {
            color = shade;
            vec4 at = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * at;
            gl_PointSize = max(1.5, size * high * projectionMatrix[1][1] / -at.z);
          }`,
        fragmentShader: /* glsl */ `
          varying vec4 color;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            float soft = smoothstep(1.0, 0.0, r);
            gl_FragColor = color * soft;
          }`,
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 9;
  }

  #add(bit: Bit): void {
    if (this.#bits.length >= MOST) this.#bits.shift();
    this.#bits.push(bit);
  }

  sparks({ x, y, z }: Vector3, count = 34, speed = 2.4): void {
    for (let i = 0; i < count; i++) {
      const life = 0.25 + Math.random() * 0.45;
      this.#add({
        life,
        left: life,
        x: x + some(0.05),
        y: y + some(0.05),
        z: z + some(0.05),
        vx: some(speed),
        vy: some(speed) + 0.9,
        vz: some(speed),
        size: 0.018 + Math.random() * 0.022,
        grow: 0,
        pull: 6,
        drag: 1.4,
        color: Math.random() < 0.6 ? [1, 0.72, 0.25] : [0.55, 0.85, 1],
        light: 1,
        alpha: 1,
      });
    }
  }

  smoke({ x, y, z }: Vector3, dark = 0.32): void {
    const life = 1.1 + Math.random() * 0.9;
    this.#add({
      life,
      left: life,
      x: x + some(0.06),
      y: y + some(0.05),
      z: z + some(0.06),
      vx: some(0.12),
      vy: 0.55 + Math.random() * 0.35,
      vz: some(0.12),
      size: 0.13,
      grow: 0.32,
      pull: 0,
      drag: 0.5,
      color: [dark, dark * 1.04, dark * 1.1],
      light: 0,
      alpha: 0.5,
    });
  }

  /** Ice crystals that hang in the air around the satellite and sink slowly. */
  frost({ x, y, z }: Vector3, reach: number): void {
    const life = 1.2 + Math.random() * 1.4;
    this.#add({
      life,
      left: life,
      x: x + some(reach),
      y: y + some(reach * 0.7),
      z: z + some(reach * 0.6),
      vx: some(0.1),
      vy: -0.12 - Math.random() * 0.15,
      vz: some(0.1),
      size: 0.012 + Math.random() * 0.03,
      grow: 0,
      pull: 0,
      drag: 0,
      color: [0.8, 0.93, 1],
      light: 0.6,
      alpha: 0.85,
    });
  }

  get busy(): boolean {
    return this.#bits.length > 0;
  }

  /** `high` is the height of the drawn picture in pixels. */
  update(seconds: number, high: number): void {
    const { uniforms } = this.points.material;
    if (uniforms['high']) uniforms['high'].value = high / 2;
    let count = 0;
    for (let i = this.#bits.length - 1; i >= 0; i--) {
      const bit = this.#bits[i];
      if (!bit) continue;
      bit.left -= seconds;
      if (bit.left <= 0) {
        this.#bits.splice(i, 1);
        continue;
      }
      const slow = Math.exp(-bit.drag * seconds);
      bit.vx *= slow;
      bit.vy = bit.vy * slow - bit.pull * seconds;
      bit.vz *= slow;
      bit.x += bit.vx * seconds;
      bit.y += bit.vy * seconds;
      bit.z += bit.vz * seconds;
      if (bit.y < 0.02 && bit.pull > 0) bit.vy = Math.abs(bit.vy) * 0.35;
      bit.size += bit.grow * seconds;
      const age = bit.left / bit.life;
      const strong = bit.alpha * Math.min(1, age * 1.6, (1 - age) * 9);
      this.#place.setXYZ(count, bit.x, bit.y, bit.z);
      const [r, g, b] = bit.color;
      this.#color.setXYZW(count, r * strong, g * strong, b * strong, strong * (1 - bit.light));
      this.#size.setX(count, bit.size);
      count++;
    }
    this.points.geometry.setDrawRange(0, count);
    this.points.visible = count > 0;
    for (const one of [this.#place, this.#color, this.#size]) one.needsUpdate = count > 0;
  }
}
