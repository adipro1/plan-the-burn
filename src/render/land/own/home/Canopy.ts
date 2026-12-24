import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
} from 'three';

const GORES = 18;
const SPLIT = 4;
const ROWS = 9;
const ACROSS = GORES * SPLIT;
const CORNERS = (ACROSS + 1) * (ROWS + 1);
/** The top of the cloth has a hole. */
const TOP = 1.4;

/**
 * A parachute whose cloth is worked out anew for every picture: a streamer at first, a tight bulb
 * while a line holds its rim, two lobes when a line lies across it, and a full round roof.
 * The lines meet at its origin.
 */
export class Canopy {
  readonly group = new Group();
  readonly #radius: number;
  readonly #long: number;
  readonly #place: BufferAttribute;
  readonly #normal: BufferAttribute;
  readonly #ends: BufferAttribute;
  readonly #across: BufferAttribute;
  readonly #strap: LineSegments;

  constructor(radius: number, accent: number) {
    this.#radius = radius;
    this.#long = radius * 2.1;
    const shape = new BufferGeometry();
    this.#place = new BufferAttribute(new Float32Array(CORNERS * 3), 3);
    this.#normal = new BufferAttribute(new Float32Array(CORNERS * 3), 3);
    this.#place.setUsage(DynamicDrawUsage);
    this.#normal.setUsage(DynamicDrawUsage);
    const colors = new Float32Array(CORNERS * 3);
    const [own, white] = [new Color(accent), new Color(0xf1ede2)];
    const index: number[] = [];
    // Neighbours of another colour do not share corners in the shader, so each gore is one colour
    // up to its last column, and the seam between them is sharp.
    for (let i = 0; i <= ACROSS; i++)
      for (let j = 0; j <= ROWS; j++) {
        const { r, g, b } = Math.floor(i / SPLIT) % 2 && j < ROWS - 1 ? white : own;
        colors.set([r, g, b], (i * (ROWS + 1) + j) * 3);
        if (i === ACROSS || j === ROWS) continue;
        const a = i * (ROWS + 1) + j;
        const c = a + ROWS + 1;
        // The last corner of each side decides the colour of a flat one.
        index.push(c, c + 1, a, c + 1, a + 1, a);
      }
    shape.setAttribute('position', this.#place);
    shape.setAttribute('normal', this.#normal);
    shape.setAttribute('color', new BufferAttribute(colors, 3));
    shape.setIndex(index);
    const paint = new MeshStandardMaterial({
      vertexColors: true,
      side: DoubleSide,
      roughness: 0.85,
    });
    paint.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_pars_vertex>',
        'flat varying vec4 vColor;',
      );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <color_pars_fragment>', 'flat varying vec4 vColor;')
        // Sunlight comes through thin cloth.
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight += diffuseColor.rgb * reflectedLight.directDiffuse * 0.12 + diffuseColor.rgb * 0.05;\n#include <opaque_fragment>',
        );
    };
    paint.customProgramCacheKey = () => 'canopy';
    const cloth = new Mesh(shape, paint);
    cloth.castShadow = true;
    cloth.frustumCulled = false;
    const lines = new BufferGeometry();
    this.#ends = new BufferAttribute(new Float32Array(GORES * 6), 3);
    this.#ends.setUsage(DynamicDrawUsage);
    lines.setAttribute('position', this.#ends);
    const rope = new LineBasicMaterial({ color: 0x3a3f46 });
    const ropes = new LineSegments(lines, rope);
    ropes.frustumCulled = false;
    const strap = new BufferGeometry();
    this.#across = new BufferAttribute(new Float32Array(ROWS * 2 * 6), 3);
    this.#across.setUsage(DynamicDrawUsage);
    strap.setAttribute('position', this.#across);
    this.#strap = new LineSegments(strap, rope);
    this.#strap.frustumCulled = false;
    this.group.add(cloth, ropes, this.#strap);
  }

  /** `cloth` is the share that is open, and the other two how it is held, each 0 to 1. */
  set(cloth: number, bulb: number, across: number, time: number): void {
    const R = this.#radius;
    const open = Math.sqrt(Math.max(0, Math.min(1, cloth)));
    // A held one pulls and breathes.
    const breath = bulb * 0.09 * Math.sin(time * 5.2) + across * 0.05 * Math.sin(time * 9);
    const place = this.#place.array as Float32Array;
    const tall = R * (1.5 - 0.62 * open);
    const start = this.#long * (1 + 0.12 * (1 - open));
    for (let i = 0; i <= ACROSS; i++) {
      const a = (i / ACROSS) * Math.PI * 2;
      const seam = Math.sin(((i % SPLIT) / SPLIT) * Math.PI);
      const [sin, cos] = [Math.sin(a), Math.cos(a)];
      const pinch = across * Math.exp(-((sin / 0.42) ** 2));
      for (let j = 0; j <= ROWS; j++) {
        const v = j / ROWS;
        const angle = v * TOP;
        const round = Math.cos(angle);
        const flutter =
          (1 - open) * 0.05 * Math.sin(time * 13 + a * 3 + v * 7) * Math.sin(time * 7.3 - v * 5);
        // The rim is tied together, and the belly above it is not.
        const belly = bulb * (0.13 + breath) * Math.sin(Math.min(1, v * 1.25) * Math.PI);
        const lobes = across * (0.2 + breath) * Math.sin((0.25 + v * 0.75) * Math.PI);
        let r = (open * (1 + 0.06 * seam) + belly + lobes + flutter) * round + 0.028;
        r *= 1 - 0.78 * pinch * (0.4 + 0.6 * Math.sin(Math.min(1, v * 1.4) * Math.PI * 0.5));
        const up = Math.sin(angle) * (1 - 0.34 * pinch);
        const k = (i * (ROWS + 1) + j) * 3;
        place[k] = sin * r * R;
        place[k + 1] = start + up * tall + (j === 0 ? 0.05 * R * seam * open : 0);
        place[k + 2] = cos * r * R;
      }
    }
    this.#place.needsUpdate = true;
    this.#turn(place);
    const ends = this.#ends.array as Float32Array;
    for (let g = 0; g < GORES; g++) {
      const from = g * SPLIT * (ROWS + 1) * 3;
      for (let c = 0; c < 3; c++) ends[g * 6 + 3 + c] = place[from + c] ?? 0;
    }
    this.#ends.needsUpdate = true;
    this.#strap.visible = across > 0.5;
    if (!this.#strap.visible) return;
    // The line that should hang below and lies over the top.
    const over = this.#across.array as Float32Array;
    for (let half = 0; half < 2; half++) {
      const column = half * (ACROSS / 2) * (ROWS + 1);
      for (let j = 0; j < ROWS; j++)
        for (let end = 0; end < 2; end++)
          for (let c = 0; c < 3; c++)
            over[(half * ROWS + j) * 6 + end * 3 + c] =
              (place[(column + j + end) * 3 + c] ?? 0) * (c === 1 ? 1.004 : 1.09);
    }
    this.#across.needsUpdate = true;
  }

  /** Which way the cloth faces, from the corners next to each. */
  #turn(place: Float32Array): void {
    const normal = this.#normal.array as Float32Array;
    const at = (i: number, j: number) => (i * (ROWS + 1) + j) * 3;
    for (let i = 0; i <= ACROSS; i++) {
      const [left, right] = [i === 0 ? ACROSS - 1 : i - 1, i === ACROSS ? 1 : i + 1];
      for (let j = 0; j <= ROWS; j++) {
        const [a, b] = [at(left, j), at(right, j)];
        const [c, d] = [at(i, Math.max(0, j - 1)), at(i, Math.min(ROWS, j + 1))];
        const ux = (place[b] ?? 0) - (place[a] ?? 0);
        const uy = (place[b + 1] ?? 0) - (place[a + 1] ?? 0);
        const uz = (place[b + 2] ?? 0) - (place[a + 2] ?? 0);
        const wx = (place[d] ?? 0) - (place[c] ?? 0);
        const wy = (place[d + 1] ?? 0) - (place[c + 1] ?? 0);
        const wz = (place[d + 2] ?? 0) - (place[c + 2] ?? 0);
        const nx = uy * wz - uz * wy;
        const ny = uz * wx - ux * wz;
        const nz = ux * wy - uy * wx;
        const long = Math.hypot(nx, ny, nz) || 1;
        const k = at(i, j);
        normal[k] = nx / long;
        normal[k + 1] = ny / long;
        normal[k + 2] = nz / long;
      }
    }
    this.#normal.needsUpdate = true;
  }
}
