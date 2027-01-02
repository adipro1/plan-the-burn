import { BufferAttribute, BufferGeometry, MeshBasicMaterial } from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';

/** A joint: its place in cm, and how thick the hand is there. */
type Joint = readonly [x: number, y: number, z: number, r: number];

/** The tip of the first finger touches the button at 0, and the arm comes from +z. */
const FINGERS: readonly (readonly Joint[])[] = [
  [
    [0, 0.72, 0, 0.62],
    [0.15, 1.45, 2.5, 0.7],
    [0.5, 3.4, 5.6, 0.8],
    [1.2, 4.5, 10.3, 1.02],
  ],
  [
    [2.9, 1.75, 7.4, 0.66],
    [2.75, 2.7, 5.7, 0.74],
    [2.85, 4.6, 6.6, 0.87],
    [3.2, 4.9, 10.5, 1.06],
  ],
  [
    [4.6, 1.6, 8.1, 0.62],
    [4.55, 2.5, 6.5, 0.7],
    [4.75, 4.3, 7.4, 0.83],
    [5.1, 4.6, 10.9, 1],
  ],
  [
    [6.1, 1.5, 9.3, 0.53],
    [6.15, 2.2, 8.1, 0.6],
    [6.45, 3.7, 8.9, 0.71],
    [6.8, 4, 11.6, 0.9],
  ],
  [
    [-1.5, 1.7, 8.2, 0.7],
    [-2, 2.1, 10.4, 0.82],
    [-1.3, 2.7, 13.4, 1],
    [1, 3.3, 17, 1.5],
  ],
];
const WRIST: Joint = [3.3, 4.4, 19, 1.85];
const PALM: readonly (readonly [Joint, Joint])[] = [
  ...FINGERS.slice(0, 4).map((one): [Joint, Joint] => [one[3] ?? WRIST, WRIST]),
  [
    [1.6, 3.7, 12.1, 1.1],
    [6.2, 3.5, 13.1, 1],
  ],
  [WRIST, [3.8, 5, 26, 2.1]],
];

const near = (
  [ax, ay, az, ar]: Joint,
  [bx, by, bz, br]: Joint,
  x: number,
  y: number,
  z: number,
) => {
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
  const s = ((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz);
  const t = Math.min(1, Math.max(0, s));
  return Math.hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - ar - (br - ar) * t;
};
/** The nearer of two, with a soft fold where they meet. */
const soft = (a: number, b: number, k: number): number => {
  const h = Math.max(0, k - Math.abs(a - b)) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
function outside(x: number, y: number, z: number): number {
  let palm = 99;
  for (const [a, b] of PALM) palm = soft(palm, near(a, b, x, y, z), 1.3);
  let hand = 99;
  for (const joints of FINGERS) {
    let finger = 99;
    for (let i = 1; i < joints.length; i++) {
      const [a, b] = [joints[i - 1], joints[i]];
      if (a && b) finger = soft(finger, near(a, b, x, y, z), 0.35);
    }
    // Fingers touch each other, but they do not grow together.
    hand = soft(hand, finger, 0.1);
  }
  return soft(hand, palm, 1);
}

/** Middle and half size of the space in which the hand lies. */
const [CX, CY, CZ, HALF] = [2.6, 3.5, 11.6, 12.4];
const DOTS = 88;

/** One smooth skin around all joints. Worked out once, behind the dark. */
export function handShape(): BufferGeometry {
  const rough = new MeshBasicMaterial();
  const cubes = new MarchingCubes(DOTS, rough, false, false, 40_000);
  cubes.isolation = 50;
  // Most of the space is empty. A coarse look first says where nothing needs to be worked out.
  const at = (i: number, c: number) => c + ((i - DOTS / 2) / (DOTS / 2)) * HALF;
  const size = (2 * HALF) / DOTS;
  for (let k = 0; k < DOTS; k += 4)
    for (let j = 0; j < DOTS; j += 4)
      for (let i = 0; i < DOTS; i += 4) {
        const far = outside(at(i + 1.5, CX), at(j + 1.5, CY), at(k + 1.5, CZ)) > size * 5;
        for (let c = k; c < k + 4; c++)
          for (let b = j; b < j + 4; b++)
            for (let a = i; a < i + 4; a++)
              cubes.field[a + b * DOTS + c * DOTS * DOTS] = far
                ? -50
                : 50 - 40 * outside(at(a, CX), at(b, CY), at(c, CZ));
      }
  cubes.update();
  const index = cubes.geometry.index?.array.slice(0, cubes.geometry.drawRange.count);
  let count = 0;
  for (const one of index ?? []) count = Math.max(count, one + 1);
  const shape = new BufferGeometry();
  const place = cubes.positionArray.slice(0, count * 3);
  for (let i = 0; i < place.length; i += 3) {
    place[i] = (place[i] ?? 0) * HALF + CX;
    place[i + 1] = (place[i + 1] ?? 0) * HALF + CY;
    place[i + 2] = (place[i + 2] ?? 0) * HALF + CZ;
  }
  shape.setAttribute('position', new BufferAttribute(place, 3));
  shape.setAttribute('normal', new BufferAttribute(cubes.normalArray.slice(0, count * 3), 3));
  if (index) shape.setIndex(new BufferAttribute(index, 1));
  cubes.geometry.dispose();
  rough.dispose();
  return shape;
}
