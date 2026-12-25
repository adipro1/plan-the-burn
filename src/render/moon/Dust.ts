import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  LineSegments,
  Mesh,
  NormalBlending,
  ShaderMaterial,
} from 'three';
import { regolith } from './regolith.ts';

/**
 * What the engine blows away. Without air there are no clouds: every grain flies straight out, low
 * over the ground, and falls down far away. The moment the engine stops, all of it is gone.
 */
const GRAINS = 900;
/** Steps that spread evenly between 0 and 1, one for each dice of a grain. */
const SPREAD = [0.618034, 0.754878, 0.569841, 0.819173] as const;
const AROUND = 72;
const OUT = 26;

const shared = {
  time: { value: 0 },
  power: { value: 0 },
  /** When the engine stopped, s. */
  stopped: { value: 1e9 },
  tileMap: regolith.tile,
  sun: regolith.sun,
  bright: { value: 1 },
  /** A hard landing throws everything at once. */
  burst: { value: 0 },
};

/** A flat, wide funnel over the ground: near the lander at its foot, and rising outwards. */
function funnel(): BufferGeometry {
  const places: number[] = [];
  const index: number[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const first = places.length / 3;
    for (let j = 0; j <= OUT; j++)
      for (let i = 0; i <= AROUND; i++)
        places.push((i / AROUND) * 2 * Math.PI, (j / OUT) ** 2, layer);
    for (let j = 0; j < OUT; j++)
      for (let i = 0; i < AROUND; i++) {
        const a = first + j * (AROUND + 1) + i;
        const b = a + AROUND + 1;
        index.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(Float32Array.from(places), 3));
  shape.setIndex(index);
  return shape;
}

const SHEET_VERTEX = /* glsl */ `
  varying vec3 at;
  varying vec3 there;
  void main() {
    at = position;
    float r = 0.5 + position.y * 64.0;
    float rise = 0.005 + 0.012 * position.z;
    vec3 p = vec3(cos(position.x) * r, 0.05 + 0.07 * position.z + r * rise, -sin(position.x) * r);
    vec4 world = modelMatrix * vec4(p, 1.0);
    there = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;
const SHEET_FRAGMENT = /* glsl */ `
  uniform float time;
  uniform float power;
  uniform float stopped;
  uniform float bright;
  uniform vec3 sun;
  uniform sampler2D tileMap;
  varying vec3 at;
  varying vec3 there;
  void main() {
    float turn = at.x * 0.1591549;
    float r = 0.5 + at.y * 64.0;
    // Everything that left before the engine stopped is still on its way.
    float speed = 46.0;
    float left = time - r / speed;
    float gone = smoothstep(stopped + 0.05, stopped - 0.05, left);
    if (gone * power <= 0.002) discard;
    float a = texture2D(tileMap, vec2(turn * 3.0 + at.z * 0.37, r * 0.010 - time * 0.46)).b;
    float b = texture2D(tileMap, vec2(turn * 11.0 + at.z * 0.61, r * 0.017 - time * 0.81)).r;
    float c = texture2D(tileMap, vec2(turn * 1.0 + 0.2, r * 0.004 - time * 0.19)).a;
    float streaks = smoothstep(0.30, 0.78, a * 0.5 + b * 0.52 + (c - 0.55) * 0.9);
    float near = smoothstep(0.7, 3.0, r) * exp(-r * 0.047);
    float cover = power * gone * near * (0.16 + 0.84 * streaks) * (0.62 - 0.14 * at.z);
    vec3 eye = normalize(cameraPosition - there);
    // Fine dust shines when the Sun stands behind it.
    float through = 0.72 + 0.5 * pow(max(0.0, -dot(eye, sun)), 3.0);
    gl_FragColor = vec4(vec3(1.0, 0.965, 0.90) * bright * through * (0.75 + 0.4 * streaks), clamp(cover, 0.0, 0.96));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const GRAIN_VERTEX = /* glsl */ `
  uniform float time;
  uniform float power;
  uniform float stopped;
  uniform float burst;
  attribute vec4 dice;
  varying float cover;
  void main() {
    // Each grain starts again and again, as long as the engine blows.
    float lasts = mix(1.1, 2.6, dice.y);
    float cycle = time / lasts + dice.x;
    float age = fract(cycle) * lasts;
    float born = time - age;
    float speed = mix(9.0, 58.0, dice.z * dice.z);
    float up = mix(0.02, 0.17, dice.w * dice.w);
    float strong = power;
    if (burst > 0.5) {
      age = max(0.0, time - stopped);
      born = stopped - 1.0;
      speed = mix(3.0, 42.0, dice.z * dice.z);
      up = mix(0.06, 1.1, dice.w * dice.w);
      strong = 1.0;
    }
    age = max(0.0, age - position.x * mix(0.012, 0.035, dice.y));
    float turn = dice.x * 40.0;
    float r = 0.7 + speed * age;
    float high = 0.04 + speed * up * age - 0.812 * age * age;
    vec4 world = modelMatrix * vec4(cos(turn) * r, max(high, 0.0), -sin(turn) * r, 1.0);
    cover = strong * step(born, stopped) * step(0.0, high) * smoothstep(0.0, 0.05, age);
    cover *= burst > 0.5 ? 1.0 : smoothstep(lasts, lasts * 0.4, age);
    gl_Position = cover > 0.01 ? projectionMatrix * viewMatrix * world : vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const GRAIN_FRAGMENT = /* glsl */ `
  uniform float bright;
  varying float cover;
  void main() {
    gl_FragColor = vec4(vec3(1.0, 0.97, 0.91) * bright * 1.25, cover * 0.8);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function grains(): BufferGeometry {
  const place = new Float32Array(GRAINS * 6);
  const dice = new Float32Array(GRAINS * 8);
  for (let i = 0; i < GRAINS; i++) {
    place[i * 6 + 3] = 1;
    for (let k = 0; k < 4; k++) {
      const value = (i * (SPREAD[k] ?? 0.5) + k * 0.31) % 1;
      dice[i * 8 + k] = dice[i * 8 + 4 + k] = value;
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(place, 3));
  shape.setAttribute('dice', new BufferAttribute(dice, 4));
  return shape;
}

export class Dust {
  readonly group = new Group();

  constructor() {
    const make = (vertexShader: string, fragmentShader: string) =>
      new ShaderMaterial({
        uniforms: shared,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: NormalBlending,
      });
    const sheet = new Mesh(funnel(), make(SHEET_VERTEX, SHEET_FRAGMENT));
    const lines = new LineSegments(grains(), make(GRAIN_VERTEX, GRAIN_FRAGMENT));
    sheet.renderOrder = 4;
    lines.renderOrder = 5;
    sheet.frustumCulled = lines.frustumCulled = false;
    this.group.add(sheet, lines);
    this.group.visible = false;
  }

  /** `power` is how much is blown away, `stopped` when the engine went off. */
  set(power: number, time: number, stopped: number, burst = false): void {
    this.group.visible = burst || (power > 0.004 && time < stopped + 3);
    shared.power.value = power;
    shared.time.value = time;
    shared.stopped.value = stopped;
    shared.burst.value = burst ? 1 : 0;
  }
  light(bright: number): void {
    shared.bright.value = bright;
  }

  dispose(): void {
    for (const one of this.group.children) {
      const mesh = one as Mesh<BufferGeometry, ShaderMaterial>;
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
