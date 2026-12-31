import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  type PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  type WebGLRenderer,
} from 'three';

const SOLID = 900;
const DASHED = 420;
/** Dots of the straight way, and how many of every group are seen. */
const [GROUP, SEEN] = [14, 6];

type Way = (share: number) => readonly [number, number];

/**
 * The way past a planet as a line, with a light where the craft is, and in dashes where it would have
 * gone without the planet. In units of 1000 km around its middle.
 */
export class WayLine {
  readonly #scene = new Scene();
  readonly #points: Points<BufferGeometry, ShaderMaterial>;
  readonly #values = { now: { value: 0 }, thick: { value: 3 }, radius: { value: 1 } };

  /**
   * `radius` is that of the planet. `way` says the place at a share of the line, `time` at which share
   * of its time that is, and `straight` where it would be without the planet.
   */
  constructor(radius: number, way: Way, time: (share: number) => number, straight?: Way) {
    this.#values.radius.value = radius;
    const places: number[] = [];
    // The share of the way, and what it is: 0 the way, 1 the dashes, 2 the craft.
    const kinds: number[] = [];
    for (let i = 0; i < SOLID; i++) {
      const share = i / (SOLID - 1);
      places.push(...way(share), 0);
      kinds.push(time(share), 0);
    }
    for (let i = 0; i < DASHED; i++) {
      if (!straight || i % GROUP >= SEEN) continue;
      const share = i / (DASHED - 1);
      places.push(...straight(share), 0);
      kinds.push(share, 1);
    }
    places.push(0, 0, 0);
    kinds.push(0, 2);
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
    shape.setAttribute('kind', new BufferAttribute(new Float32Array(kinds), 2));
    this.#points = new Points(
      shape,
      new ShaderMaterial({
        uniforms: this.#values,
        vertexShader: /* glsl */ `
          attribute vec2 kind;
          uniform float now;
          uniform float thick;
          uniform float radius;
          varying vec4 color;
          varying float craft;
          void main() {
            craft = step(1.5, kind.y);
            float behind = now - kind.x;
            float line_ = step(0.0, behind) * (0.5 + 0.5 * exp(-behind * 5.0));
            color = craft > 0.5 ? vec4(1.0, 0.95, 0.82, 1.0)
              : kind.y > 0.5 ? vec4(0.72, 0.80, 0.92, 0.6)
              : vec4(vec3(1.0, 0.72, 0.11) * line_, line_);
            gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
            gl_PointSize = craft > 0.5 ? thick * 9.0 : kind.y > 0.5 ? thick * 0.8 : thick;
            // Whatever lies behind the planet is not seen.
            vec3 ray = position - cameraPosition;
            float far = length(ray);
            ray /= far;
            float middle = -dot(cameraPosition, ray);
            float miss = dot(cameraPosition, cameraPosition) - middle * middle;
            if (miss < radius * radius && middle < far) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          varying vec4 color;
          varying float craft;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            float soft = craft > 0.5 ? smoothstep(0.34, 0.24, r) + 0.45 * pow(max(0.0, 1.0 - r), 2.0) : smoothstep(1.0, 0.55, r);
            gl_FragColor = vec4(color.rgb * soft * (craft > 0.5 ? 1.0 : color.a), color.a * soft);
          }`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
    );
    this.#points.frustumCulled = false;
    this.#scene.add(this.#points);
  }

  /** `now` is the share of the line that has been flown, and the place of the craft there. */
  draw(
    gl: WebGLRenderer,
    camera: PerspectiveCamera,
    now: number,
    [x, y]: readonly [number, number],
    high: number,
  ): void {
    this.#values.now.value = now;
    this.#values.thick.value = Math.max(1.5, high / 240);
    const place = this.#points.geometry.getAttribute('position') as BufferAttribute;
    place.setXYZ(place.count - 1, x, y, 0);
    place.needsUpdate = true;
    gl.render(this.#scene, camera);
  }

  dispose(): void {
    this.#points.geometry.dispose();
    this.#points.material.dispose();
  }
}
