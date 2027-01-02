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
const FLOOR = LAND.level + 0.05;
/** Where the eye stands: behind everybody, as tall as one of them, and beside the hall. */
const EYE = [HALL_X + 28, LAND.level + 2, HALL_Z + 50] as const;
/**
 * How far to the east of north it looks, rad: the hall on the left, the sky on the right. At last it
 * turns away from the hall.
 */
const HEADING = -0.2;
const TURN = { land: HEADING, face: HEADING, sky: 0.1 };
/** Where the dot stands: to the east of north, and how high, rad. */
const DOT = { turn: -0.25, high: 0.54 };
/** The first page, the moment with Mina, and at last nothing but sky. */
const VIGIL_UP = { land: 0.27, face: 0.4, sky: 0.8 };
export type VigilLook = keyof typeof VIGIL_UP;
const NEAR = 14;

/** The view from the eye, which stays where it is and only looks higher. */
export function vigilView(look: VigilLook) {
  const up = VIGIL_UP[look];
  const turn = TURN[look];
  const flat = NEAR * Math.cos(up);
  return {
    look: [
      EYE[0] + Math.sin(turn) * flat,
      EYE[1] + NEAR * Math.sin(up),
      EYE[2] - Math.cos(turn) * flat,
    ] as const,
    rest: { far: NEAR, turn: -turn, level: -up, fov: 43 },
  };
}
/** The lamp over the door of the hall, and how bright the dot is. */
export const VIGIL = {
  lamp: [HALL_X + 6, LAND.level + 6, HALL_Z + 16],
  jupiter: 1,
} as const;
/** Long after sunset. */
export const VIGIL_HOUR = 22.4;

/** A place on the ground so many metres ahead of the eye, and so many to the right. */
const inFront = (away: number, aside: number): [x: number, y: number, z: number] => [
  EYE[0] + Math.sin(HEADING) * away + Math.cos(HEADING) * aside,
  FLOOR,
  EYE[2] - Math.cos(HEADING) * away + Math.sin(HEADING) * aside,
];

/** `size` is how tall Mina has become, 1 for a grown-up. */
export function vigilPeople(crew: number, size: number): Somebody[] {
  const random = createRandom(23);
  // Everybody stands so that the dot is right in front of them.
  const north = NORTH - DOT.turn;
  const list: Somebody[] = [
    { at: inFront(6.6, -0.8), turn: north - 0.1, act: 'point', size, known: 'mina' },
    { at: inFront(6.3, 0.25), turn: north + 0.1, act: 'gaze', known: 'toni' },
  ];
  const free = (x: number, z: number) =>
    list.every(({ at }) => Math.hypot(at[0] - x, at[2] - z) > 0.72);
  const count = Math.min(54, 32 + crew);
  for (let tries = 0; list.length < count && tries < 900; tries++) {
    // Loose groups between the eye and the hall, and nobody right behind Mina.
    const away = 12.5 + random() ** 0.8 * 9;
    const aside = -15 + random() * 29;
    const [x, , z] = inFront(away, aside);
    if (Math.abs(aside + 0.03 * away) < 1.3 || !free(x, z)) continue;
    const child = random() < 0.1;
    list.push({
      at: [x, FLOOR, z],
      turn: north + (random() - 0.5) * 0.3,
      act: random() < 0.05 ? 'point' : 'gaze',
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
      uniforms: { bright: { value: 0 }, moons: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform float moons;
        varying vec2 at;
        void main() {
          at = position.xy;
          vec4 seen = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          seen.xy += position.xy * 95.0 * (1.0 + 1.5 * moons);
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: /* glsl */ `
        uniform float bright;
        uniform float moons;
        float moon(vec2 at, float x) {
          return smoothstep(0.017, 0.006, length(at - x * vec2(0.94, -0.34)));
        }
        varying vec2 at;
        void main() {
          float r = length(at);
          if (r > 1.0) discard;
          float fade = (1.0 - r) * (1.0 - r);
          float core = smoothstep(0.052, 0.030, r);
          float halo = 0.0042 / (r * r + 0.007) * fade;
          float rays = 0.016 * fade * (exp(-abs(at.x) * 90.0) + exp(-abs(at.y) * 90.0));
          float four = moon(at, -0.52) * 0.8 + moon(at, -0.20) + moon(at, 0.30) + moon(at, 0.71) * 0.7;
          gl_FragColor = vec4(bright * (moons * four * vec3(0.9, 0.93, 1.0) + vec3(1.0, 0.95, 0.84) * core * 1.5 + vec3(1.0, 0.84, 0.62) * (halo * 0.62 + rays * 8.0)), 1.0);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  mesh.name = 'jupiter';
  const flat = 1600 * Math.cos(DOT.high);
  mesh.position.set(
    EYE[0] + Math.sin(DOT.turn) * flat,
    EYE[1] + 1600 * Math.sin(DOT.high),
    EYE[2] - Math.cos(DOT.turn) * flat,
  );
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}
