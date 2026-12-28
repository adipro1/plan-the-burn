import {
  BoxGeometry,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
} from 'three';
import { Kit } from './Kit.ts';
import { outdoor } from './outdoor.ts';

/** The way of the fishing boat through the bay: middle, how far it goes out, and seconds for a round. */
const ROUND = { x: 40, z: -520, wide: 330, deep: 130, seconds: 620 } as const;
/** Where gulls circle: over the edge of the land, and behind the boat. m from the sea up. */
const OVER_LAND = [
  [-60, 44, -205],
  [90, 40, -190],
] as const;
const GULLS = 16;

/** What lives on the water between the land and the pad: a fishing boat and some gulls. */
export class Bay {
  readonly group = new Group();
  readonly #boat = boat();
  readonly #gulls = gulls();

  constructor() {
    this.#gulls.frustumCulled = false;
    this.group.add(this.#boat, this.#gulls);
  }

  update(time: number): void {
    const turn = (time / ROUND.seconds) * Math.PI * 2;
    const { position, rotation } = this.#boat;
    position.set(
      ROUND.x + Math.cos(turn) * ROUND.wide,
      0.1 + 0.16 * Math.sin(time * 0.9),
      ROUND.z + Math.sin(turn) * ROUND.deep,
    );
    rotation.set(
      0.035 * Math.sin(time * 1.1),
      -Math.atan2(Math.cos(turn) * ROUND.deep, -Math.sin(turn) * ROUND.wide),
      0.025 * Math.sin(time * 0.8 + 1),
    );
    this.#gulls.material.uniforms['boatAt']?.value.copy(position);
    // Gulls sleep at night.
    this.#gulls.visible = outdoor.trueSun.value.y > -0.03;
  }
}

/** A small wooden boat. Its bow points towards +x. */
function boat(): Mesh {
  const kit = new Kit();
  const hull = new BoxGeometry(11, 1.7, 3.6, 6, 1, 2).translate(0, 0.35, 0);
  const at = hull.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i);
    const along = Math.max(0, (x + 0.5) / 6);
    const low = at.getY(i) < 0;
    at.setZ(i, at.getZ(i) * (1 - along ** 2.2 * 0.97) * (low ? 0.62 : 1));
    at.setX(i, x + (low ? -0.5 * along : 0.7 * along));
    if (!low) at.setY(i, at.getY(i) + 0.75 * along ** 2);
  }
  hull.computeVertexNormals();
  kit.add(hull, 'blue');
  kit
    .box([-1.2, 1.16, 0], [6.4, 0.1, 2.9], 'plank')
    .box([-1.7, 1.2, 0], [2.6, 2, 2], 'white')
    .box([-1.7, 3.2, 0], [3, 0.14, 2.4], 'orange')
    .box([-0.38, 2.2, 0], [0.06, 0.7, 1.6], 'glass')
    .box([-1.7, 2.2, 0], [1.8, 0.65, 2.06], 'glass')
    .tube([-2.2, 3.3, 0], 0.06, 2.6, 'steel', { sides: 6 })
    .beam([-4.6, 1.2, 0], [-3.9, 3.9, 0], 0.12, 'yellow')
    .box([-3.8, 1.2, 0.6], [0.9, 0.5, 0.8], 'red')
    .box([1.2, 1.2, 0], [0.8, 0.5, 1.1], 'sky')
    .ball([-2.2, 5.95, 0], 0.13, 'lamp', { sides: 8 });
  return kit.mesh('boat');
}

/** White birds that glide in wide circles and beat their wings now and then. */
function gulls(): Mesh<BufferGeometry, ShaderMaterial> {
  const place: number[] = [];
  const bird: number[] = [];
  const middle: number[] = [];
  // One wing: from the body to the elbow to the tip.
  const wing = [
    [0, 0.24],
    [0, -0.14],
    [0.42, 0.2],
    [0.42, -0.16],
    [1, 0.02],
  ] as const;
  for (let i = 0; i < GULLS; i++) {
    const dice = (n: number) => {
      const v = Math.sin(i * 57.31 + n * 113.7) * 43758.5;
      return v - Math.floor(v);
    };
    const follows = i % 3 === 0;
    const [x, y, z] = OVER_LAND[i % 2] ?? OVER_LAND[0];
    const corner = (px: number, pz: number) => {
      place.push(px, 0, pz);
      bird.push(
        dice(1) * 6.28,
        follows ? 6 + 9 * dice(2) : 14 + 34 * dice(2),
        dice(3),
        0.9 + 0.3 * dice(4),
      );
      middle.push(
        follows ? 0 : x,
        follows ? 7 + 4 * dice(5) : y + 14 * dice(5),
        follows ? 0 : z,
        follows ? 1 : 0,
      );
    };
    for (const side of [-1, 1])
      for (const [a, b, c] of [
        [0, 1, 2],
        [1, 3, 2],
        [2, 3, 4],
      ] as const)
        for (const k of [a, b, c]) corner((wing[k]?.[0] ?? 0) * side, wing[k]?.[1] ?? 0);
    corner(0.09, 0.2);
    corner(-0.09, 0.2);
    corner(0, -0.5);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(place, 3));
  shape.setAttribute('bird', new Float32BufferAttribute(bird, 4));
  shape.setAttribute('middle', new Float32BufferAttribute(middle, 4));
  const mesh = new Mesh(
    shape,
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: {
        windTime: outdoor.time,
        trueSun: outdoor.trueSun,
        boatAt: { value: new Vector3() },
      },
      vertexShader: /* glsl */ `
        attribute vec4 bird; // phase, radius, dice, size
        attribute vec4 middle; // where it circles, and 1 for a gull that follows the boat
        uniform float windTime;
        uniform vec3 boatAt;
        varying float tip;
        void main() {
          float way = bird.z > 0.5 ? 1.0 : -1.0;
          float turn = bird.x + way * windTime * 7.5 / bird.y;
          float beat = smoothstep(0.1, 0.6, sin(windTime * 0.55 + bird.x * 5.0));
          float up = abs(position.x) * (0.16 + beat * 0.5 * sin(windTime * 8.5 + bird.x * 9.0));
          vec3 own = vec3(position.x, up + position.x * way * 0.35, position.z) * bird.w * 1.25;
          vec2 ahead = vec2(-sin(turn), cos(turn)) * way;
          vec3 at = middle.xyz + boatAt * middle.w * vec3(1.0, 0.0, 1.0);
          at += vec3(cos(turn) * bird.y, 2.5 * sin(windTime * 0.21 + bird.x * 3.0), sin(turn) * bird.y);
          at += vec3(-ahead.y, 0.0, ahead.x) * own.x + vec3(0.0, own.y, 0.0) - vec3(ahead.x, 0.0, ahead.y) * own.z;
          tip = abs(position.x);
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 trueSun;
        varying float tip;
        void main() {
          float day = 0.12 + 0.88 * smoothstep(-0.03, 0.35, trueSun.y);
          vec3 color = mix(vec3(0.95, 0.95, 0.93), vec3(0.18, 0.19, 0.2), smoothstep(0.84, 0.92, tip));
          gl_FragColor = vec4(color * day, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  mesh.name = 'gulls';
  return mesh;
}
