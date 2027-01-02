import {
  type BufferGeometry,
  type IUniform,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
} from 'three';
import { Kit } from '../../land/Kit.ts';
import { extension, plainBuilding } from '../../land/PlainBuildings.ts';
import { loadModel, loadPicture } from '../../land/load.ts';
import { GLOW } from '../../land/outdoor.ts';
import { BASE_AT, CAPE, FLOOR, HALL_AT, type Lamp, coast } from './townPlan.ts';
import { LEVEL, NIGHT, OUT, POOLS } from './townLight.ts';

/** The base of the player on the cape, with the same buildings that stand on the land. */

/** The first hall as it stands on the land, with its colours and the light inside. */
export interface HallModel {
  readonly model: Object3D;
  readonly color: Texture;
  readonly light: Texture;
}
/** Null if it cannot be loaded. Then the film goes on with a plainer hall. */
export async function loadHall(): Promise<HallModel | null> {
  try {
    const [model, color, light] = await Promise.all([
      loadModel('hall'),
      loadPicture('hall', { color: true }),
      loadPicture('hall-light'),
    ]);
    return { model, color, light };
  } catch (error) {
    console.warn('The hall could not be loaded.', error);
    return null;
  }
}

/** A little larger than life, because it is seen from so far away. */
const SIZE = 1.4;
export const HALL = { x: 396, z: coast(396) - 66 } as const;
const PAD = { x: 548, z: coast(548) - 64 } as const;
const GATE = HALL.z + 15 * SIZE;
/** What stands behind the first hall, in the order in which most players build it. */
const ROWS = [
  ['lab', 1, 474, 116],
  ['control', 1, 352, 138],
  ['tests', 1, 414, 142],
  ['warehouse', 1, 470, 190],
  ['station', 1, 356, 200],
  ['lab', 2, 420, 200],
  ['warehouse', 2, 490, 252],
] as const;

export function baseLamps(buildings: number): Lamp[] {
  const lamps: Lamp[] = [];
  const add = (
    x: number,
    z: number,
    high: number,
    wide: number,
    power: number,
    { at = BASE_AT, color = 1, wet = false }: Partial<Lamp> = {},
  ) => lamps.push({ x, y: FLOOR + high, z, at, wide, power, color, wet });
  for (const [, , x, inland] of ROWS.slice(0, Math.max(1, buildings - 1)))
    add(x + 6, coast(x) - inland + 24, 9, 30, 0.75, { color: 0 });
  for (const a of [0.6, 2.2, 3.8, 5.4])
    add(PAD.x + 30 * Math.cos(a), PAD.z + 30 * Math.sin(a), 9, 38, 1.1, { wet: a < 3 });
  lamps.push({
    x: PAD.x - 12,
    y: FLOOR + 74,
    z: PAD.z,
    at: BASE_AT,
    wide: 0,
    power: 1.5,
    color: 2,
  });
  // The road along the shore to the pad.
  for (const x of [326, 348, 446, 474, 502])
    add(x, coast(x) - 15, 6, 17, 0.55, { color: 0, wet: true, at: BASE_AT - 0.1 });
  // The open gate of the first hall throws its light far over the concrete, down to the water.
  for (const [x, z, wide, power] of [
    [0, 4, 21, 1.9],
    [0, 15, 30, 1.5],
    [0, 31, 40, 0.9],
  ] as const)
    lamps.push({
      x: HALL.x + x,
      y: FLOOR + 5,
      z: GATE + z,
      at: HALL_AT,
      wide,
      // The gate itself shines. These only light the ground.
      power,
      color: 0,
      wet: z === 31,
    });
  return lamps;
}

/** The pad with its rocket and tower, tanks, and the concrete in front of the hall. */
function grounds(): BufferGeometry {
  const kit = new Kit();
  kit.at(HALL.x, HALL.z, 0, 1, FLOOR);
  kit.box([0, -1, 14], [72, 1.15, 74], 'concrete');
  for (const x of [-24, 0, 24]) kit.box([x, 0.16, 38], [0.5, 0.05, 20], 'yellow');
  kit.at(PAD.x, PAD.z, 0, 1, FLOOR);
  kit.box([-70, -1, 22], [150, 1.1, 8], 'asphalt');
  kit.tube([0, -1, 0], 30, 1.5, 'concrete', { sides: 40 }).tube([0, 0.5, 0], 12, 2.4, 'stone');
  // The rocket: white, with dark rings between its stages.
  kit
    .tube([0, 4, 0], 3, 26, 'gloss')
    .tube([0, 30, 0], 3.05, 3, 'black')
    .tube([0, 33, 0], 3, 14, 'gloss')
    .tube([0, 47, 0], 3.05, 1, 'blue')
    .lathe(
      [0, 48, 0],
      [
        [3, 0],
        [3.5, 1.5],
        [3.5, 7],
        [2.7, 11],
        [1.3, 14],
        [0, 15.4],
      ],
      'gloss',
    )
    .tube([0, 2.9, 0], 2.2, 1.2, 'dark');
  for (const a of [0.8, 2.37, 3.94, 5.5])
    kit.box([3.1 * Math.cos(a), 4, 3.1 * Math.sin(a)], [1.6, 6, 1.6], 'dark');
  // The tower beside it, as an open frame.
  const [w, high] = [5, 66];
  for (const x of [-15, -15 + w])
    for (const z of [-w / 2, w / 2]) kit.beam([x, 0, z], [x, high, z], 0.7, 'orange', 4);
  for (let y = 0; y < high; y += 6) {
    for (const z of [-w / 2, w / 2]) {
      kit.beam([-15, y, z], [-15 + w, y + 6, z], 0.4, 'white', 4);
      kit.beam([-15, y + 6, z], [-15 + w, y + 6, z], 0.5, 'orange', 4);
    }
    kit.beam([-15 + w, y, -w / 2], [-15 + w, y + 6, w / 2], 0.4, 'white', 4);
  }
  for (const y of [28, 50]) kit.box([-6.5, y, 0], [7.5, 1.2, 1.6], 'steel');
  kit.beam([-12.5, high, 0], [-12.5, high + 8, 0], 0.4, 'white', 4);
  for (const [x, z] of [
    [32, -26],
    [-30, 30],
    [34, 20],
  ] as const)
    kit.beam([x, 0, z], [x, 78, z], 0.6, 'white', 4);
  kit.at(PAD.x - 34, PAD.z - 48, 0, 1, FLOOR);
  for (const x of [0, 17])
    kit
      .ball([x, 9, 0], 7, 'white')
      .tube([x, 0, 0], 3.6, 4, 'steel')
      .tube([x, 0, 0], 8, 0.3, 'stone');
  return kit.mesh('base').geometry;
}

export class TownBase {
  readonly root = new Scene();
  readonly #owned: { dispose(): void }[] = [];

  constructor(
    uniforms: Readonly<Record<string, IUniform>>,
    hall: HallModel | null,
    buildings: number,
  ) {
    const parts = (at: number) => this.#own(partsNight(uniforms, at));
    const late = parts(BASE_AT);
    const last = parts(HALL_AT);
    this.root.add(new Mesh(this.#own(grounds()), late));
    // Shapes of whole buildings belong to the land, which keeps them.
    const put = (shape: BufferGeometry, material: ShaderMaterial, x: number, z: number) => {
      const mesh = new Mesh(shape, material);
      mesh.position.set(x, FLOOR, z);
      mesh.scale.setScalar(SIZE);
      this.root.add(mesh);
    };
    for (const [kind, level, x, inland] of ROWS.slice(0, Math.max(1, buildings - 1))) {
      const one = plainBuilding(kind, level);
      if (one) put(one.geometry, late, x, coast(x) - inland);
    }
    const tower = extension('hall', 2);
    if (tower) put(tower.geometry, late, HALL.x, HALL.z);
    if (hall) this.#hall(uniforms, hall);
    else
      put(
        this.#own(
          new Kit()
            .box([-10, 0, 0], [8, 9, 30], 'sheet')
            .box([10, 0, 0], [8, 9, 30], 'sheet')
            .box([0, 7.5, 0], [28, 2.5, 30], 'navy')
            .mesh('hall').geometry,
        ),
        last,
        HALL.x,
        HALL.z,
      );
    this.#gate(uniforms);
  }
  #own<T extends { dispose(): void }>(thing: T): T {
    this.#owned.push(thing);
    return thing;
  }

  #hall(uniforms: Readonly<Record<string, IUniform>>, { model, color, light }: HallModel): void {
    color.anisotropy = 4;
    this.#own(color);
    this.#own(light);
    const walls = this.#own(
      new ShaderMaterial({
        uniforms: { ...uniforms, map: { value: color }, light: { value: light } },
        vertexShader: /* glsl */ `
          varying vec2 at;
          varying vec3 place;
          varying vec3 side;
          void main() {
            at = uv;
            vec4 seen = modelMatrix * vec4(position, 1.0);
            place = seen.xyz;
            side = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * seen;
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D map;
          uniform sampler2D light;
          varying vec2 at;
          varying vec3 place;
          varying vec3 side;
          ${GLOW}
          ${NIGHT}
          ${LEVEL}
          void main() {
            float level = levelOf(${HALL_AT.toFixed(2)});
            // On a quiet night hardly anybody works.
            level *= level;
            vec3 baked = texture2D(light, at).rgb;
            vec3 n = normalize(side);
            vec3 falls = (DUSK * 1.5 + MOONLIGHT * 1.4 * max(0.0, dot(n, MOON))) * baked.r * baked.r;
            falls += WARM * dot(baked.gb * baked.gb, vec2(9.0)) * level;
            // The lit concrete in front of it shines back up its face.
            falls += WARM * 0.34 * level * max(0.0, n.z) * exp(-(place.y - ${FLOOR.toFixed(1)}) / 11.0);
            vec3 color = hazy(texture2D(map, at).rgb * falls, length(place - cameraPosition));
            gl_FragColor = vec4(color, 1.0 - glowOf(color));
            ${OUT}
          }`,
      }),
    );
    model.position.set(HALL.x, FLOOR, HALL.z);
    model.scale.setScalar(SIZE);
    model.traverse((one) => {
      if (!(one instanceof Mesh)) return;
      this.#own((one as Mesh).geometry);
      // Only the large surfaces. Tools and shelves would be smaller than a dot.
      one.visible = one.name === 'hall';
      one.material = one.visible ? walls : new MeshBasicMaterial();
    });
    this.root.add(model);
  }

  /** The light in the open gate, soft at its edges. */
  #gate(uniforms: Readonly<Record<string, IUniform>>): void {
    const gate = new Mesh(
      this.#own(new PlaneGeometry(1, 1)),
      this.#own(
        new ShaderMaterial({
          uniforms: { ...uniforms },
          vertexShader:
            'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: /* glsl */ `
            varying vec2 at;
            ${GLOW}
            ${NIGHT}
            ${LEVEL}
            void main() {
              float level = levelOf(${HALL_AT.toFixed(2)});
              level *= level;
              // Lamps under the roof, shelves against the wall, and somebody's satellite in the middle.
              float lamps = smoothstep(0.03, 0.0, abs(at.y - 0.84)) * step(0.3, abs(fract(at.x * 4.0) - 0.5) * 2.0);
              float dark = step(0.5, at.y) * step(at.y, 0.53) + step(abs(at.x - 0.5), 0.07) * step(at.y, 0.3) + step(abs(at.x - 0.5), 0.19) * step(abs(at.y - 0.2), 0.05);
              vec3 color = mix(vec3(1.0, 0.50, 0.17), vec3(1.0, 0.66, 0.32), at.y) * (1.05 - 0.6 * min(dark, 1.0));
              color = mix(vec3(0.004, 0.005, 0.009), color + vec3(3.0, 2.2, 1.2) * lamps, level);
              gl_FragColor = vec4(color, 1.0 - glowOf(color));
              ${OUT}
            }`,
        }),
      ),
    );
    gate.position.set(HALL.x, FLOOR + 3.7 * SIZE, HALL.z + 8 * SIZE);
    gate.scale.set(12.4 * SIZE, 7.2 * SIZE, 1);
    this.root.add(gate);
  }

  dispose(): void {
    for (const one of this.#owned) one.dispose();
  }
}

/** Buildings made of blocks at night: the Moon, the lamps around them, and the rooms behind glass. */
const partsNight = (uniforms: Readonly<Record<string, IUniform>>, at: number): ShaderMaterial =>
  new ShaderMaterial({
    uniforms: { ...uniforms, at: { value: at } },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute vec3 color_1;
      varying vec3 stuff;
      varying vec3 place;
      varying vec3 side;
      varying vec3 what;
      void main() {
        stuff = color * color;
        what = vec3(uv.x, color_1.g, color_1.r * color_1.r);
        vec4 seen = modelMatrix * vec4(position, 1.0);
        place = seen.xyz;
        side = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      uniform float at;
      varying vec3 stuff;
      varying vec3 place;
      varying vec3 side;
      varying vec3 what;
      ${GLOW}
      ${NIGHT}
      ${LEVEL}
      ${POOLS}
      void main() {
        float level = levelOf(at);
        level *= level;
        vec3 n = normalize(side);
        vec3 light = (DUSK * 1.5 + MOONLIGHT * 1.4 * max(0.0, dot(n, MOON))) * what.z;
        light += lightOn(place.xz + n.xz * 6.0) * (n.y > 0.5 ? 0.5 * exp(-(place.y - ${FLOOR.toFixed(1)}) / 5.0) : 0.5 * exp(-(place.y - ${FLOOR.toFixed(1)}) / 24.0));
        vec3 color = stuff * light;
        // Rooms behind glass, lamps and screens.
        if (what.x < 0.1 && what.y > 0.1) color += vec3(1.0, 0.58, 0.24) * (0.15 + 0.8 * what.y) * level;
        if (what.x > 1.5) color += stuff * 3.2 * level;
        color = hazy(color, length(place - cameraPosition));
        gl_FragColor = vec4(color, 1.0 - glowOf(color));
        ${OUT}
      }`,
  });
/** The middle of the cape, which the last view of the town looks at. */
export const BASE = { x: CAPE, z: HALL.z } as const;
