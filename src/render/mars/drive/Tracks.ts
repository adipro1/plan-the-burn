import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  DstColorFactor,
  DynamicDrawUsage,
  Mesh,
  OneFactor,
  ShaderMaterial,
  SrcColorFactor,
  Vector2,
  ZeroFactor,
} from 'three';
import type { Floor } from './Floor.ts';
import { DRIVE_AIR, type DriveLook } from './look.ts';
import type { Way } from './way.ts';

/** m of track behind the middle of the picture, and how fine it is near and far. */
const BEHIND = 210;
const AHEAD = 30;
const NEAR = 16;
const FINE = 0.22;
const COARSE = 0.9;
const ACROSS = 4;
const ROWS = Math.ceil((2 * NEAR) / FINE + (BEHIND + AHEAD) / COARSE) + 8;

/**
 * Two bands on the ground behind the wheels. They make the ground below them darker and brighter, as
 * the prints on the Moon do, so every shadow that falls on the ground falls on them too.
 */
export class Tracks {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  readonly #place = new BufferAttribute(new Float32Array(ROWS * 2 * ACROSS * 3), 3);
  readonly #along = new BufferAttribute(new Float32Array(ROWS * 2 * ACROSS * 4), 4);
  readonly #values = {
    /** m along the way that the front wheels have reached. */
    reached: { value: 0 },
    /** From where to where the wheel on the right drags. */
    dragged: { value: new Vector2(1e9, 1e9) },
    /** Where wheels have dug themselves in, and how deep, 0 to 1. */
    dug: { value: new Vector2(-1e9, 0) },
    hard: { value: 0 },
  };

  constructor(look: DriveLook, hard: boolean) {
    const shape = new BufferGeometry();
    this.#place.usage = this.#along.usage = DynamicDrawUsage;
    shape.setAttribute('position', this.#place);
    shape.setAttribute('along', this.#along);
    const list: number[] = [];
    for (let side = 0; side < 2; side++)
      for (let i = 0; i + 1 < ROWS; i++)
        for (let k = 0; k + 1 < ACROSS; k++) {
          const a = (i * 2 + side) * ACROSS + k;
          const b = a + 2 * ACROSS;
          list.push(a, b, a + 1, a + 1, b, b + 1);
        }
    shape.setIndex(list);
    this.#values.hard.value = hard ? 1 : 0;
    const material = new ShaderMaterial({
      uniforms: {
        ...this.#values,
        sun: look.marks.sun,
        noiseMap: look.noise,
        airHigh: look.high,
        airPower: look.power,
        airThick: look.thick,
        airDusk: look.dusk,
        airStorm: look.storm,
      },
      vertexShader: /* glsl */ `
        attribute vec4 along;
        varying vec4 at;
        varying vec3 here;
        varying vec2 light;
        uniform vec3 sun;
        void main() {
          at = vec4(along.xy, along.z, along.w);
          vec2 ahead = vec2(cos(along.w), -sin(along.w));
          light = vec2(dot(sun.xz, ahead), dot(sun.xz, vec2(-ahead.y, ahead.x)));
          here = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec4 at;
        varying vec3 here;
        varying vec2 light;
        uniform sampler2D noiseMap;
        uniform vec3 sun;
        uniform float reached;
        uniform vec2 dragged;
        uniform vec2 dug;
        uniform float hard;
        ${DRIVE_AIR}
        void main() {
          // x runs along the way in m, y across from -1 to 1, z tells the side.
          float m = at.x, y = at.y;
          if (m > reached) discard;
          float right = step(0.0, at.z);
          float drag = right * step(dragged.x, m) * step(m, dragged.y);
          float dot_ = max(length(dFdx(here.xz)), length(dFdy(here.xz)));
          vec4 crumb = texture2D(noiseMap, here.xz * 0.9);
          float edge = abs(y) + 0.10 * (crumb.r - 0.5);
          float wide = mix(0.70, 0.60, drag);
          float bed = smoothstep(wide + 0.05, wide - 0.06, edge);
          // The sand that was pushed aside lies along both edges.
          float bank = smoothstep(wide - 0.04, wide + 0.10, edge) * smoothstep(1.0, wide + 0.12, edge);
          // The tread: bars across, as far as the eye can tell them apart.
          float seen = smoothstep(0.035, 0.008, dot_) * (1.0 - drag);
          float bars = sin(m * mix(94.0, 74.0, hard) + (1.0 - hard) * 2.6 * abs(y));
          float tread = smoothstep(-0.35, 0.45, bars) * bed * seen;
          float slope = cos(m * mix(94.0, 74.0, hard) + (1.0 - hard) * 2.6 * abs(y)) * bed * seen;
          // Walls of the groove: one side is lit and one is dark.
          float walls = (smoothstep(wide - 0.16, wide, abs(y)) * smoothstep(wide + 0.12, wide, abs(y))) * sign(y);
          float deep = mix(0.34, 0.5, drag);
          float lit = -walls * light.y * deep + slope * light.x * 0.16 + bank * light.y * sign(y) * 0.19;
          vec3 tone = vec3(1.0);
          // Under the pale dust the soil is darker, and pressed flat it is smoother.
          tone *= mix(vec3(1.0), vec3(0.70, 0.66, 0.64) + 0.12 * (crumb.g - 0.5), bed * (1.0 - drag));
          tone *= 1.0 - 0.17 * tread;
          // A wheel that does not turn digs up what is pale and lies deeper.
          float pale = smoothstep(0.36, 0.62, crumb.b * 0.5 + texture2D(noiseMap, here.xz * 0.11).g * 0.5);
          float scratch = texture2D(noiseMap, vec2(y * 0.7, m * 0.03)).r;
          tone *= mix(vec3(1.0), mix(vec3(0.62, 0.58, 0.57), vec3(1.08, 1.13, 1.18), pale) * (0.74 + 0.5 * scratch), bed * drag);
          tone += lit;
          float hole = dug.y * smoothstep(0.62, 0.12, abs(m - dug.x)) * smoothstep(1.0, 0.55, abs(y));
          tone *= 1.0 - 0.62 * hole;
          // It ends under the wheel, and gets lost in the haze.
          float far_ = distance(here, cameraPosition);
          float shown = smoothstep(1.0, 0.82, abs(y) + 0.10 * (crumb.a - 0.5)) * (1.0 - dustTo(far_, 0.0)) * (1.0 - 0.85 * airStorm);
          shown *= mix(1.0, 0.8, smoothstep(30.0, 160.0, far_));
          gl_FragColor = vec4(mix(vec3(0.5), 0.5 * clamp(tone, 0.12, 1.9), shown), 1.0);
        }`,
      side: DoubleSide,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -6,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: DstColorFactor,
      blendDst: SrcColorFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: OneFactor,
    });
    this.mesh = new Mesh(shape, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** Lays the band along the way around this place, on the ground that is on the screen. */
  lay(
    way: Way,
    middle: number,
    centre: { x: number; z: number },
    floor: Floor,
    scale: number,
  ): void {
    const place = this.#place.array as Float32Array;
    const along = this.#along.array as Float32Array;
    const [side, half] = [0.98 * scale, 0.31 * scale];
    let m = Math.max(0, middle - BEHIND);
    for (let i = 0; i < ROWS; i++) {
      const { x, z, turn } = way.at(m);
      const [ox, oz] = [Math.sin(turn), Math.cos(turn)];
      for (let s = 0; s < 2; s++)
        for (let k = 0; k < ACROSS; k++) {
          const y = (k / (ACROSS - 1)) * 2 - 1;
          const out = (s ? 1 : -1) * side + y * half;
          const [px, pz] = [x + ox * out - centre.x, z + oz * out - centre.z];
          const at = (i * 2 + s) * ACROSS + k;
          place.set([px, floor.heightAt(px, pz) + 0.004, pz], at * 3);
          along.set([m, y, s ? 1 : -1, turn], at * 4);
        }
      const step = Math.abs(m - middle) < NEAR ? FINE : COARSE;
      // What is left over lies on the last point and shows nothing.
      m = Math.min(middle + AHEAD, m + step);
    }
    this.#place.needsUpdate = this.#along.needsUpdate = true;
  }

  show(reached: number, from: number, to: number, dug: number, deep: number): void {
    this.#values.reached.value = reached;
    this.#values.dragged.value.set(Math.min(1e9, from), Math.min(1e9, to));
    this.#values.dug.value.set(dug, deep);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
