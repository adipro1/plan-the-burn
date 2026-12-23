import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  type Texture,
  Vector3,
} from 'three';
import { createRandom } from '../../sim/rng.ts';
import { makeOutdoor } from './outdoor.ts';

/** The square of the picture that each kind of plant uses: spray, branch, flowers, grass. */
const SQUARES = [
  [0, 0.5],
  [0.5, 0.5],
  [0, 0],
  [0.5, 0],
] as const;

/** Collects flat cards that carry a picture of leaves. */
class Cards {
  readonly places: number[] = [];
  readonly normals: number[] = [];
  readonly uvs: number[] = [];
  readonly shades: number[] = [];
  readonly index: number[] = [];

  /** `right` and `up` reach from the middle to the edges. */
  add(
    middle: Vector3,
    right: Vector3,
    up: Vector3,
    square: number,
    normal: (corner: Vector3) => Vector3,
    shade: (corner: Vector3) => number,
    tint: readonly [number, number, number] = [1, 1, 1],
  ): void {
    const first = this.places.length / 3;
    const [u, v] = SQUARES[square] ?? [0, 0];
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const corner = middle.clone().addScaledVector(right, a).addScaledVector(up, b);
      this.places.push(...corner.toArray());
      this.normals.push(...normal(corner).normalize().toArray());
      this.uvs.push(u + (a * 0.49 + 0.5) * 0.5, v + (b * 0.49 + 0.5) * 0.5);
      const s = shade(corner);
      this.shades.push(s * tint[0], s * tint[1], s * tint[2]);
    }
    this.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  /** A trunk with a few sides. It uses a brown spot of the picture. */
  trunk(height: number, low: number, high: number): void {
    const first = this.places.length / 3;
    const sides = 6;
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      for (const [y, r] of [
        [-0.5, low],
        [height, high],
      ] as const) {
        this.places.push(Math.cos(a) * r, y, Math.sin(a) * r);
        this.normals.push(Math.cos(a), 0, Math.sin(a));
        this.uvs.push(0.5 + 0.25 + (y > 0 ? 0.05 : 0), 0.7495);
        this.shades.push(0.8, 0.8, 0.8);
      }
    }
    for (let k = 0; k < sides; k++) {
      const a = first + k * 2;
      this.index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }

  build(): BufferGeometry {
    const geometry = new BufferGeometry();
    const set = (name: string, values: number[], size: number) =>
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
    set('position', this.places, 3);
    set('normal', this.normals, 3);
    set('uv', this.uvs, 2);
    set('color', this.shades, 3);
    geometry.setIndex(this.index);
    return geometry;
  }
}

/** A crown made of balls of leaves. Light falls on it as on one soft, round shape. */
function crown(
  seed: number,
  options: {
    high: number;
    balls: readonly (readonly [x: number, y: number, z: number, r: number])[];
    cards: number;
    size: number;
    square: number;
    trunk: number;
    /** Every third card shows green leaves instead, and the others get this colour. */
    bloom?: readonly [number, number, number];
  },
): BufferGeometry {
  const random = createRandom(seed);
  const cards = new Cards();
  if (options.trunk > 0) cards.trunk(options.high * 0.62, options.trunk, options.trunk * 0.5);
  const heart = new Vector3(0, options.high * 0.55, 0);
  for (const [x, y, z, r] of options.balls) {
    const ball = new Vector3(x, y, z);
    for (let k = 0; k < options.cards; k++) {
      const out = new Vector3(random() * 2 - 1, random() * 1.7 - 0.7, random() * 2 - 1).normalize();
      const at = ball.clone().addScaledVector(out, r * (0.45 + 0.45 * random()));
      // Cards lie roughly across the direction out of the ball, turned at random.
      const right = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
        .cross(out)
        .normalize();
      const up = new Vector3().crossVectors(out, right).normalize();
      const size = options.size * (0.75 + 0.5 * random());
      cards.add(
        at,
        right.multiplyScalar(size),
        up.multiplyScalar(size),
        options.bloom && k % 3 === 0 ? 0 : options.square,
        (corner) =>
          corner
            .clone()
            .sub(ball)
            .normalize()
            .multiplyScalar(0.35)
            .add(corner.clone().sub(heart).normalize())
            .add(new Vector3(0, 0.35, 0)),
        (corner) => {
          const deep = corner.distanceTo(ball) / (r * 1.25);
          return 0.45 + 0.55 * Math.min(1, deep * 0.45 + (corner.y / options.high) * 0.6);
        },
        options.bloom && k % 3 ? options.bloom : undefined,
      );
    }
  }
  return cards.build();
}

function conifer(): BufferGeometry {
  const random = createRandom(21);
  const cards = new Cards();
  const high = 11;
  cards.trunk(high * 0.9, 0.24, 0.06);
  const levels = 21;
  for (let level = 0; level < levels; level++) {
    const t = level / (levels - 1);
    const y = high * (0.07 + 0.9 * t);
    const wide = (2.75 * (1 - t) ** 0.8 + 0.3) * (0.86 + 0.28 * random());
    const count = t < 0.4 ? 8 : t < 0.8 ? 6 : 4;
    for (let k = 0; k < count; k++) {
      const reach = wide * (0.8 + 0.35 * random());
      const a = ((k + random() * 0.6) / count) * Math.PI * 2 + level * 0.8;
      // Low branches hang, high ones point up. Each one is a flat spray with a second hanging from it.
      const out = new Vector3(
        Math.cos(a),
        -0.55 + 0.9 * t - 0.2 * random(),
        Math.sin(a),
      ).normalize();
      const side = new Vector3(-Math.sin(a), 0, Math.cos(a));
      const tilt = side.clone().applyAxisAngle(out, 0.9 * (random() - 0.5));
      const across = new Vector3().crossVectors(out, tilt);
      const middle = new Vector3(0, y, 0).addScaledVector(out, reach * 0.52);
      const normal = (corner: Vector3) =>
        new Vector3(corner.x, 0.9 + 0.15 * (corner.y - y), corner.z)
          .normalize()
          .add(new Vector3(0, 0.45, 0));
      const shade = (corner: Vector3) =>
        0.3 + 0.7 * Math.min(1, Math.hypot(corner.x, corner.z) / (wide * 0.95)) ** 1.3;
      const along = out.clone().multiplyScalar(reach * 0.56);
      cards.add(middle, along, tilt.multiplyScalar(reach * 0.5), 1, normal, shade);
      if (t < 0.9)
        cards.add(
          middle.clone().setY(middle.y - 0.1),
          along,
          across.multiplyScalar(reach * 0.36),
          1,
          normal,
          shade,
        );
    }
  }
  return cards.build();
}

function grass(): BufferGeometry {
  const cards = new Cards();
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI;
    cards.add(
      new Vector3(0, 0.36, 0),
      new Vector3(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62),
      new Vector3(0, 0.4, 0),
      3,
      () => new Vector3(0, 1, 0),
      (corner) => (corner.y < 0.2 ? 0.55 : 1.05),
    );
  }
  return cards.build();
}

const SWAY = /* glsl */ `
  #ifdef USE_INSTANCING
    vec2 root = instanceMatrix[3].xz;
    float lean = max(position.y, 0.0) * 0.012;
    float gusts = sin(windTime * 1.1 + root.x * 0.05 + root.y * 0.03) + 0.5 * sin(windTime * 2.7 + root.x * 0.21 + position.x);
    transformed.xz += vec2(gusts, gusts * 0.4) * lean;
  #endif`;

/** Every tree, bush and tuft of grass, from the list that `land/ground.py` wrote. */
export function createPlants(list: ArrayBuffer, picture: Texture): InstancedMesh[] {
  const data = new Float32Array(list);
  picture.anisotropy = 2;
  const material = makeOutdoor(
    new MeshLambertMaterial({
      map: picture,
      vertexColors: true,
      side: DoubleSide,
      alphaTest: 0.42,
    }),
    {
      vertex: SWAY,
      onGround: true,
      // Small copies of the picture lose leaves. This keeps far trees as full as near ones.
      color: 'diffuseColor.a *= 1.0 + 0.35 * clamp(length(fwidth(vMapUv)) * 260.0, 0.0, 2.4);',
      // Leaves let some light through.
      shade: 'reflectedLight.directDiffuse *= 1.12;',
    },
  );
  // Both faces of a card are lit from outside, as the crown is one round thing.
  const compile = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, gl) => {
    compile(shader, gl);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = normalize(vNormal);',
    );
  };
  const shapes = [
    crown(3, {
      high: 8.6,
      trunk: 0.26,
      balls: [
        [0, 5.3, 0, 2.4],
        [2.0, 4.0, 0.8, 1.7],
        [-1.9, 3.6, 1.2, 1.6],
        [0.3, 3.4, -2.0, 1.7],
        [0.7, 3.2, 1.9, 1.5],
        [-0.9, 7.0, -0.5, 1.5],
        [0.9, 6.6, 0.9, 1.3],
        [-1.6, 5.7, -1.3, 1.4],
      ],
      cards: 17,
      size: 0.86,
      square: 0,
    }),
    conifer(),
    crown(5, {
      high: 1.9,
      trunk: 0,
      balls: [
        [0, 0.85, 0, 0.85],
        [0.55, 0.65, 0.3, 0.6],
        [-0.5, 0.6, -0.3, 0.6],
      ],
      cards: 6,
      size: 0.62,
      square: 0,
    }),
    crown(6, {
      high: 1.5,
      trunk: 0,
      balls: [
        [0, 0.68, 0, 0.72],
        [0.5, 0.52, -0.25, 0.5],
        [-0.45, 0.5, 0.3, 0.5],
      ],
      cards: 6,
      size: 0.54,
      square: 2,
      bloom: [0.8, 0.82, 1.75],
    }),
    grass(),
  ];
  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const place = new Vector3();
  const scale = new Vector3();
  return shapes.map((shape, kind) => {
    const rows: number[] = [];
    for (let i = 0; i < data.length; i += 6) if (data[i + 5] === kind) rows.push(i);
    // In random order, so that any share of them is spread evenly.
    const random = createRandom(9);
    if (kind === 4)
      for (const [k, row] of rows.entries()) {
        const other = Math.floor(random() * rows.length);
        rows[k] = rows[other] ?? row;
        rows[other] = row;
      }
    const mesh = new InstancedMesh(shape, material, rows.length);
    rows.forEach((i, k) => {
      const size = data[i + 3] ?? 1;
      place.set(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      turn.setFromAxisAngle(up, data[i + 4] ?? 0);
      scale.set(size, size * (0.9 + 0.2 * ((k * 0.618) % 1)), size);
      mesh.setMatrixAt(k, matrix.compose(place, turn, scale));
    });
    mesh.castShadow = kind !== 4;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  });
}
