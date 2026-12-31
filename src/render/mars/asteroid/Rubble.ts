import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  Quaternion,
  type Texture,
  Vector3,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '../../../sim/rng.ts';
import { soften } from '../stones.ts';
import { DEEP, type Place, type Stone, stones, surfaceAt } from './shape.ts';

/** Rings around the place of the touch. They grow with the distance, so one mesh is the whole ball. */
const AROUND = 160;
const RINGS = 132;
const FIRST = 0.12;

/**
 * Darker than coal, but that would be a black picture, so the camera opens up. The pattern of the
 * Moon serves for the grain: one look for each of three sizes, on the side that faces most.
 */
function rubbleMaterial(tile: Texture): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ color: 0x43413f });
  material.onBeforeCompile = (shader) => {
    shader.uniforms['tileMap'] = { value: tile };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 spot; varying vec3 faces;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 there = vec4(transformed, 1.0);
        vec3 side = objectNormal;
        #ifdef USE_INSTANCING
          there = instanceMatrix * there;
          side = mat3(instanceMatrix) * side;
        #endif
        spot = (modelMatrix * there).xyz;
        faces = normalize(mat3(modelMatrix) * side);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 spot; varying vec3 faces;
        uniform sampler2D tileMap;
        vec3 leans; float grain;
        void look() {
          vec3 q = abs(faces), n = normalize(faces);
          float dot_ = length(fwidth(spot)) * 0.75;
          vec2 at = q.y >= q.x && q.y >= q.z ? spot.xz : q.x > q.z ? spot.zy : spot.xy;
          leans = vec3(0.0); grain = 0.0;
          float size = 47.0, strong = 0.42;
          for (int i = 0; i < 3; i++) {
            // Finer than a dot nothing can be seen, and it would only flicker.
            float seen = smoothstep(0.02, 0.004, dot_ / size);
            if (seen > 0.0) {
              vec4 t = textureLod(tileMap, at / size + float(i) * 0.37, log2(max(1.0, dot_ * 512.0 / size)));
              vec2 l = (t.rg * 2.0 - 1.0) * seen * strong;
              leans += q.y >= q.x && q.y >= q.z ? vec3(l.x, 0.0, l.y) : q.x > q.z ? vec3(0.0, l.y, l.x) : vec3(l.x, l.y, 0.0);
              grain += (t.b - 0.46) * seen;
            }
            size /= 7.3;
            strong *= 0.72;
          }
          leans -= n * dot(leans, n);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nlook();\ndiffuseColor.rgb *= clamp(1.0 + 1.25 * grain, 0.3, 2.0);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize(normal - (viewMatrix * vec4(leans, 0.0)).xyz);',
      );
  };
  material.customProgramCacheKey = () => 'rubble';
  return material;
}

/** The whole body as one net that is as fine as a hand at the touch and coarse behind. */
function bodyShape(place: Place): BufferGeometry {
  const count = 2 + (RINGS - 1) * AROUND;
  const places = new Float32Array(count * 3);
  const index: number[] = [];
  const put = (i: number, turn: number, off: number) =>
    places.set(surfaceAt(turn, off, place), i * 3);
  put(0, 0, 0);
  const grows = Math.log((Math.PI * DEEP) / FIRST) / (RINGS - 1);
  for (let j = 1; j < RINGS; j++) {
    const off = Math.min(Math.PI * 0.992, (FIRST * Math.exp(grows * (j - 1))) / DEEP);
    for (let i = 0; i < AROUND; i++) {
      const k = 1 + (j - 1) * AROUND + i;
      put(k, ((i + 0.5 * (j % 2)) / AROUND) * Math.PI * 2, off);
      const n = 1 + (j - 1) * AROUND + ((i + 1) % AROUND);
      if (j === 1) index.push(0, n, k);
      else index.push(k - AROUND, n, k, k - AROUND, n - AROUND, n);
      if (j === RINGS - 1) index.push(k, n, count - 1);
    }
  }
  put(count - 1, 0, Math.PI);
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(places, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** A broken stone with flat sides. */
export function stoneShape(detail: number, seed: number, worn = 0.35): BufferGeometry {
  const random = createRandom(seed);
  const shape = mergeVertices(
    new IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'),
  );
  const cuts = Array.from({ length: 8 }, () => ({
    way: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
    at: 0.55 + 0.3 * random(),
  }));
  const place = shape.getAttribute('position');
  for (let i = 0; i < place.count; i++) {
    AT.fromBufferAttribute(place, i);
    // One with many sides is lumpy, and only a little rough on top of it.
    const { x, y, z } = AT;
    const lumps =
      0.1 * Math.sin(x * 3.7 + seed) * Math.sin(y * 3.1 + 2 * z) +
      0.045 * Math.sin(x * 8.3 - z * 6.1) * Math.sin(y * 9.7 + seed);
    AT.multiplyScalar(detail > 1 ? 1 + lumps + 0.05 * random() : 0.9 + 0.2 * random());
    for (const { way, at } of cuts) {
      const over = AT.dot(way) - at;
      if (over > 0) AT.addScaledVector(way, -over * 0.9);
    }
    place.setXYZ(i, AT.x * 1.1, AT.y * 0.78, AT.z * 0.92);
  }
  const flat = shape.toNonIndexed();
  shape.dispose();
  flat.computeVertexNormals();
  return soften(flat, worn);
}

/** From this size on, m, a stone near the camera shows that it has only a few sides. */
const HAND = 0.09;
/** A stone of the middle size gets the good shape from here on, m. */
const LARGE = 0.55;
/** m from the touch, along the ground. Behind the first one nothing can be seen from low down. */
const HORIZON = 135;
const BESIDE = 70;
const farOf = ({ at: [x, y, z] }: Stone): number =>
  DEEP * Math.acos((y + DEEP) / Math.hypot(x, y + DEEP, z));
const sorted = (list: readonly Stone[]): Stone[] => list.toSorted((a, b) => farOf(a) - farOf(b));

function scatter(
  shape: BufferGeometry,
  material: MeshLambertMaterial,
  list: readonly Stone[],
): InstancedMesh {
  const mesh = new InstancedMesh(shape, material, list.length);
  list.forEach(({ at, r, own: [a, b, c] }, i) => {
    UP.set(at[0], at[1] + DEEP, at[2]).normalize();
    TURN.setFromUnitVectors(Y, UP).multiply(SPIN.setFromAxisAngle(Y, a * 6.283));
    SPIN.setFromAxisAngle(X, (b - 0.5) * 1.1);
    // Most of them lie deep in the rubble, a few on top of it.
    AT.set(...at).addScaledVector(UP, r * (0.5 * c - 0.12));
    mesh.setMatrixAt(i, PLACE.compose(AT, TURN.multiply(SPIN), SIZE.setScalar(r)));
    // A few are bright, and come from another asteroid.
    const bright = b * c > 0.86 ? 2.1 : 0.72 + 0.5 * a;
    mesh.setColorAt(i, COLOR.setRGB(bright * (1 + 0.05 * c), bright, bright * (1 - 0.05 * c)));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** One of the two places, with the ball that it lies on and everything that is near it. */
class Ground {
  readonly group = new Group();
  constructor(place: Place, material: MeshLambertMaterial, shapes: readonly BufferGeometry[]) {
    const body = new Mesh(bodyShape(place), material);
    body.castShadow = body.receiveShadow = true;
    body.frustumCulled = false;
    const [rough, fine, worn, good] = shapes;
    this.group.add(body);
    if (!rough || !fine || !worn || !good) return;
    const more = place === 'ridge';
    const near = (list: readonly Stone[], shape: BufferGeometry) =>
      this.group.add(scatter(shape, material, list));
    const gravel = stones(3600, [0.0024, 0.075], [0.016, more ? 0.3 : 0.14], place, 3, 1.9);
    near(
      gravel.filter(({ r }) => r < HAND),
      rough,
    );
    near(
      gravel.filter(({ r }) => r >= HAND),
      worn,
    );
    const middle = stones(more ? 460 : 400, [0.01, 0.24], [0.17, 2.6], place, 4, 1.25);
    near(
      middle.filter(({ r }) => r < LARGE),
      fine,
    );
    near(
      middle.filter(({ r }) => r >= LARGE),
      good,
    );
  }
}

/** The asteroid. Its far stones are the same ones at both places. */
export class Rubble {
  readonly group = new Group();
  readonly #material: MeshLambertMaterial;
  readonly #grounds: Readonly<Record<Place, Ground>>;
  readonly #far: readonly InstancedMesh[];
  /** How many of them lie in front of the horizon. They come first in the list. */
  readonly #seen: readonly number[];
  readonly #shapes: readonly BufferGeometry[];

  constructor(tile: Texture) {
    this.#material = rubbleMaterial(tile);
    this.#shapes = [
      stoneShape(0, 5),
      stoneShape(1, 9),
      stoneShape(3, 23, 0.6),
      stoneShape(4, 9, 0.6),
    ];
    const [rough, fine, other, good] = this.#shapes as [
      BufferGeometry,
      BufferGeometry,
      BufferGeometry,
      BufferGeometry,
    ];
    this.#grounds = {
      pond: new Ground('pond', this.#material, this.#shapes),
      ridge: new Ground('ridge', this.#material, this.#shapes),
    };
    // The large ones are round enough to be looked at, the thousands of small ones are not.
    const small = sorted(stones(5600, [0.08, Math.PI], [1.2, 5], 'pond', 11));
    const middle = sorted(stones(800, [0.1, Math.PI], [3.6, 13], 'pond', 12));
    const large = sorted(stones(90, [0.2, Math.PI], [9, 30], 'pond', 13));
    const close = small.findIndex((one) => farOf(one) > 48);
    const beside = middle.findIndex((one) => farOf(one) > BESIDE);
    const lists = [
      [good, small.slice(0, close)],
      [rough, small.slice(close)],
      [good, middle.slice(0, beside)],
      [fine, middle.slice(beside)],
      [other, large],
    ] as const;
    this.#far = lists.map(([shape, list]) => scatter(shape, this.#material, list));
    this.#seen = lists.map(([, list]) => list.filter((one) => farOf(one) < HORIZON).length);
    this.group.add(this.#grounds.pond.group, this.#grounds.ridge.group, ...this.#far);
    this.show('pond', 'far');
  }

  /** How far the shadows go: over everything, only near the touch, or not on the ground at all. */
  show(place: Place, shadows: 'far' | 'near' | 'none'): void {
    for (const key of ['pond', 'ridge'] as const) {
      const { group } = this.#grounds[key];
      group.visible = key === place;
      for (const mesh of group.children) mesh.castShadow = shadows !== 'none';
      // From high up nobody can see the gravel.
      for (const gravel of group.children.slice(1, 3)) gravel.visible = shadows !== 'far';
    }
    this.#far.forEach((mesh, i) => {
      mesh.castShadow = shadows === 'far';
      mesh.count = shadows === 'near' ? (this.#seen[i] ?? 0) : mesh.instanceMatrix.count;
    });
  }

  dispose(): void {
    this.#material.dispose();
    for (const shape of this.#shapes) shape.dispose();
    this.group.traverse((one) => {
      if (one instanceof InstancedMesh) one.dispose();
      if (one instanceof Mesh) (one as Mesh).geometry.dispose();
    });
  }
}

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const UP = new Vector3();
const AT = new Vector3();
const SIZE = new Vector3();
const TURN = new Quaternion();
const SPIN = new Quaternion();
const PLACE = new Matrix4();
const COLOR = new Color();
