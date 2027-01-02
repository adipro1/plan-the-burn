import { AdditiveBlending, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { HOME, LAND, PLOTS } from '../../data/land.ts';
import { createRandom } from '../../sim/rng.ts';
import type { Somebody } from './LifePeople.ts';

/**
 * The last evening of the story: everybody stands on the grass in front of the first hall, nobody
 * says much, and over its roof stands one bright dot that is no star.
 */
const [HALL_X, HALL_Z] = PLOTS[HOME.hall] ?? [44, -30];
const NORTH = Math.PI / 2;
/** The first row stands here, m south of the middle of the hall. */
const ROW = 23;
/** Behind everybody, and as tall as one of them. Mina and Toni stand right in front of it. */
export const VIGIL_VIEW = {
  look: [HALL_X + 0.4, LAND.level + 9.4, HALL_Z + 11],
  far: 31,
  turn: 0.07,
  level: -0.242,
  fov: 43,
} as const;
/** The look goes up to the dot, and only heads are left below. */
export const VIGIL_SKY = { rise: 7.5, level: -0.44 } as const;
/** The lamp over the door of the hall, and how bright the dot is. */
export const VIGIL = {
  lamp: [HALL_X, LAND.level + 5, HALL_Z + 15],
  jupiter: 1,
} as const;
/** Long after sunset. */
export const VIGIL_HOUR = 22.4;

/** `size` is how tall Mina has become, 1 for a grown-up. */
export function vigilPeople(crew: number, size: number): Somebody[] {
  const random = createRandom(23);
  const floor = LAND.level + 0.05;
  const list: Somebody[] = [
    { at: [HALL_X + 3.1, floor, HALL_Z + ROW + 10.1], turn: NORTH - 0.12, act: 'point', size },
    { at: [HALL_X + 4.1, floor, HALL_Z + ROW + 10.4], turn: NORTH + 0.12, act: 'gaze' },
  ];
  const free = (x: number, z: number) =>
    list.every(({ at }) => Math.hypot(at[0] - x, at[2] - z) > 0.72);
  const count = Math.min(54, 32 + crew);
  for (let tries = 0; list.length < count && tries < 900; tries++) {
    // Loose groups on both sides. The middle stays open, so that the door can be seen.
    const side = tries % 2 ? 1 : -1;
    const out = 1.1 + random() ** 1.2 * 12.5;
    const x = side * out + 1;
    const z = ROW - 1.5 + out * 0.2 + (random() - 0.5) * 5.5;
    if (!free(HALL_X + x, HALL_Z + z)) continue;
    const child = random() < 0.1;
    list.push({
      at: [HALL_X + x, floor, HALL_Z + z],
      turn: NORTH + side * 0.05 + (random() - 0.5) * 0.3,
      act: random() < 0.06 ? 'point' : 'gaze',
      ...(child && { size: 0.66 + random() * 0.14 }),
    });
  }
  return list;
}

/** Jupiter as the eye sees it: steady, a little warm, and brighter than every star. */
export function jupiterDot(): Mesh<PlaneGeometry, ShaderMaterial> {
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: { bright: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 at;
        void main() {
          at = position.xy;
          vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          seen.xy += position.xy * 95.0;
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: /* glsl */ `
        uniform float bright;
        varying vec2 at;
        void main() {
          float r = length(at);
          if (r > 1.0) discard;
          float fade = (1.0 - r) * (1.0 - r);
          float core = smoothstep(0.052, 0.030, r);
          float halo = 0.0042 / (r * r + 0.007) * fade;
          float rays = 0.016 * fade * (exp(-abs(at.x) * 90.0) + exp(-abs(at.y) * 90.0));
          gl_FragColor = vec4(bright * (vec3(1.0, 0.95, 0.84) * core * 1.5 + vec3(1.0, 0.84, 0.62) * (halo * 0.62 + rays * 8.0)), 1.0);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  mesh.name = 'jupiter';
  // To the right of the roof, and high enough to clear it.
  mesh.position.set(HALL_X + 290, LAND.level + 775, HALL_Z - 1350);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
