import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Matrix4, Vector3 } from 'three';
import type { Look, LookName } from './looks.ts';

export type Spot = readonly [x: number, y: number, z: number];
/** A corner of an outline: distance from the axis and height. */
export type Corner = readonly [r: number, y: number];

const FULL = Math.PI * 2;
/** Two faces that meet at less than this are one round surface; at more they get a bevel. */
const SOFT = 0.42;

export interface TurnedOptions {
  /** Number of sides, before the quality of the picture is taken into account. */
  readonly sides?: number;
  readonly bevel?: number;
  /** Only a part of the circle: where it starts and how far it goes. */
  readonly from?: number;
  readonly arc?: number;
  /** How often the picture of the skin goes around. */
  readonly around?: number;
  /** Frost and soot at a height, each 0 to 1. */
  readonly coat?: ((y: number, r: number) => readonly [frost: number, soot: number]) | undefined;
  /** Another colour at a height, such as metal that turned blue in the heat. */
  readonly tint?:
    ((y: number, r: number) => readonly [r: number, g: number, b: number]) | undefined;
  /** Rows at least this close together, where something changes along the way. */
  readonly every?: number;
  /** Moves the middle towards +z at a height, for a nose that leans towards the rocket. */
  readonly lean?: (y: number) => number;
  /** The outline closes on itself, as the section of a ring does. */
  readonly closed?: boolean;
}

/** Grows into one mesh. All parts share one material, so each corner carries what it is made of. */
export class Shape {
  readonly #place: number[] = [];
  readonly #normal: number[] = [];
  readonly #sheet: number[] = [];
  readonly #tint: number[] = [];
  readonly #surface: number[] = [];
  readonly #coat: number[] = [];
  readonly #index: number[] = [];
  readonly #stack: Matrix4[] = [new Matrix4()];
  readonly looks: Readonly<Record<LookName, Look>>;
  /** 1 for the workshop, less for a rocket that is seen from far away. */
  readonly quality: number;

  constructor(looks: Readonly<Record<LookName, Look>>, quality = 1) {
    this.looks = looks;
    this.quality = quality;
  }

  /** Whether small things such as bolts are worth drawing. */
  get close(): boolean {
    return this.quality > 0.6;
  }
  get corners(): number {
    return this.#place.length / 3;
  }

  /** Everything that `make` adds is moved by this. */
  put(move: Matrix4, make: () => void): void {
    this.#stack.push(this.#top().clone().multiply(move));
    make();
    this.#stack.pop();
  }

  at(x: number, y: number, z: number, make: () => void): void {
    this.put(new Matrix4().makeTranslation(x, y, z), make);
  }

  /** Turned around the upright axis. Then +z points away from the axis. */
  turned(angle: number, make: () => void): void {
    this.put(new Matrix4().makeRotationY(angle), make);
  }

  scaled(size: number, make: () => void): void {
    this.put(new Matrix4().makeScale(size, size, size), make);
  }

  /** The same thing several times in a circle, each looking outwards along +z. */
  ring(count: number, r: number, y: number, make: (i: number) => void, from = 0): void {
    for (let i = 0; i < count; i++)
      this.turned(from + (i / count) * FULL, () => {
        this.at(0, y, r, () => {
          make(i);
        });
      });
  }

  /** So that the upright axis of what is made runs from one point to the other. */
  along(from: Spot, to: Spot, make: (length: number) => void): void {
    const a = new Vector3(...from);
    const up = new Vector3(...to).sub(a);
    const length = up.length();
    up.normalize();
    const side = new Vector3(Math.abs(up.x) > 0.9 ? 0 : 1, 0, Math.abs(up.x) > 0.9 ? 1 : 0);
    const front = side.clone().cross(up).normalize();
    side.copy(up).cross(front);
    this.put(new Matrix4().makeBasis(side, up, front).setPosition(a), () => {
      make(length);
    });
  }

  #top(): Matrix4 {
    return this.#stack.at(-1) ?? new Matrix4();
  }

  readonly #v = new Vector3();
  readonly #n = new Vector3();

  #corner(
    look: Look,
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    coat: readonly [number, number] = CLEAN,
    tint: readonly [number, number, number] | null = null,
  ): number {
    const move = this.#top();
    const at = this.#v.set(x, y, z).applyMatrix4(move);
    const n = this.#n.set(nx, ny, nz).transformDirection(move);
    this.#place.push(at.x, at.y, at.z);
    this.#normal.push(n.x, n.y, n.z);
    this.#sheet.push(u, v);
    if (tint) this.#tint.push(tint[0], tint[1], tint[2], 1);
    else this.#tint.push(look.color.r, look.color.g, look.color.b, 1);
    this.#surface.push(look.rough, look.metal, look.skin, look.fold);
    this.#coat.push(coat[0], coat[1], look.tubes, look.wear);
    return this.#place.length / 3 - 1;
  }

  /**
   * A round thing from its outline, which runs so that the outside lies on its right when it goes
   * up. Corners get a small bevel that catches the light.
   */
  lathe(name: LookName, outline: readonly Corner[], options: TurnedOptions = {}): this {
    const look = this.looks[name];
    const { from = 0, arc = FULL, coat, tint, lean, closed = false } = options;
    const widest = outline.reduce((most, [r]) => Math.max(most, r), 0);
    const wanted = options.sides ?? Math.min(112, Math.max(14, Math.round(34 + widest * 46)));
    const sides = Math.max(
      wanted < 9 ? wanted : 8,
      Math.round(wanted * this.quality * (arc / FULL)),
    );
    const around = options.around ?? Math.max(1, Math.round((widest * FULL) / SHEET));
    const rows = bevelled(
      options.every ? denser(outline, options.every / Math.min(1, this.quality)) : outline,
      options.bevel ?? 0.006,
      closed,
      this.close,
    );
    const first = this.corners;
    let v = rows[0]?.y ?? 0;
    let last = rows[0];
    for (const row of rows) {
      // Height on walls, distance on flat plates, so that nothing is stretched.
      if (last) v += Math.hypot(row.r - last.r, row.y - last.y) * (row.y < last.y ? -1 : 1);
      last = row;
      const c = coat?.(row.y, row.r);
      const t = tint?.(row.y, row.r);
      const push = lean?.(row.y) ?? 0;
      for (let i = 0; i <= sides; i++) {
        const turn = from + (i / sides) * arc;
        const [s, k] = [Math.sin(turn), Math.cos(turn)];
        this.#corner(
          look,
          s * row.r,
          row.y,
          k * row.r + push,
          s * row.nr,
          row.ny,
          k * row.nr,
          (i / sides) * around * (arc / FULL) + (from / FULL) * around,
          v / SHEET,
          c,
          t,
        );
      }
    }
    for (let j = 0; j + 1 < rows.length; j++) {
      const [low, high] = [rows[j], rows[j + 1]];
      if (!low || !high || low.gap) continue;
      for (let i = 0; i < sides; i++) {
        const a = first + j * (sides + 1) + i;
        const c = a + sides + 1;
        if (low.r > 1e-6) this.#index.push(a, a + 1, c + 1);
        if (high.r > 1e-6) this.#index.push(a, c + 1, c);
      }
    }
    return this;
  }

  /** A box with bevelled edges, by its middle and its size. */
  box(name: LookName, middle: Spot, size: Spot, bevel = 0.006): this {
    const look = this.looks[name];
    const half = size.map((s) => s / 2) as [number, number, number];
    const b = this.close ? Math.min(bevel, ...half.map((h) => h * 0.45)) : 0;
    const faces: number[][][] = [];
    // For every side, its four corners as [corner, vertex].
    for (let axis = 0; axis < 3; axis++)
      for (const sign of [-1, 1]) {
        const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
        const four: number[][] = [];
        for (const [sp, sq] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ] as const) {
          const at = [0, 0, 0];
          at[axis] = sign * (half[axis] ?? 0);
          at[p] = sp * ((half[p] ?? 0) - b);
          at[q] = sq * ((half[q] ?? 0) - b);
          const n = [0, 0, 0];
          n[axis] = sign;
          const signs = [0, 0, 0];
          signs[axis] = sign;
          signs[p] = sp;
          signs[q] = sq;
          const [x = 0, y = 0, z = 0] = at;
          const id = this.#corner(
            look,
            middle[0] + x,
            middle[1] + y,
            middle[2] + z,
            n[0] ?? 0,
            n[1] ?? 0,
            n[2] ?? 0,
            (middle[0] + x + z) / SHEET,
            (middle[1] + y) / SHEET,
          );
          four.push([id, signs[0] ?? 0, signs[1] ?? 0, signs[2] ?? 0]);
        }
        faces.push(four);
        const [a = 0, c = 0, d = 0, e = 0] = four.map(([id = 0]) => id);
        if (sign > 0) this.#index.push(a, c, d, a, d, e);
        else this.#index.push(a, d, c, a, e, d);
      }
    if (b === 0) return this;
    const find = (axis: number, signs: readonly number[]) =>
      faces[axis * 2 + ((signs[axis] ?? 0) > 0 ? 1 : 0)]?.find(
        ([, x, y, z]) => x === signs[0] && y === signs[1] && z === signs[2],
      )?.[0] ?? 0;
    // The strip along every edge, and the small triangle at every corner.
    for (let axis = 0; axis < 3; axis++) {
      const [p, q] = [(axis + 1) % 3, (axis + 2) % 3];
      for (const sp of [-1, 1])
        for (const sq of [-1, 1]) {
          const signs = (end: number) => {
            const s = [0, 0, 0];
            s[axis] = end;
            s[p] = sp;
            s[q] = sq;
            return s;
          };
          const [a, c] = [find(p, signs(-1)), find(p, signs(1))];
          const [d, e] = [find(q, signs(-1)), find(q, signs(1))];
          if (sp * sq > 0) this.#index.push(a, d, e, a, e, c);
          else this.#index.push(a, e, d, a, c, e);
        }
    }
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const z of [-1, 1]) {
          const s = [x, y, z];
          const [a, c, d] = [find(0, s), find(1, s), find(2, s)];
          if (x * y * z > 0) this.#index.push(a, c, d);
          else this.#index.push(a, d, c);
        }
    return this;
  }

  /** A round bar, with an end that has a bevel. */
  bar(name: LookName, from: Spot, to: Spot, r: number, sides = 14, bevel = 0.004): this {
    this.along(from, to, (length) => {
      this.lathe(
        name,
        [
          [0, 0],
          [r, 0],
          [r, length],
          [0, length],
        ],
        { sides, bevel: Math.min(bevel, r * 0.4) },
      );
    });
    return this;
  }

  /** A pipe through these points. `bellows` is a stretch of soft folds, 0 to 1 along the way. */
  pipe(
    name: LookName,
    points: readonly Spot[],
    r: number,
    {
      sides = 12,
      steps = 7,
      bellows,
    }: { sides?: number; steps?: number; bellows?: readonly [number, number] } = {},
  ): this {
    const look = this.looks[name];
    const curve = new CatmullRomCurve3(
      points.map((p) => new Vector3(...p)),
      false,
      'centripetal',
    );
    const round = Math.max(5, Math.round(sides * this.quality));
    const parts = Math.max(3, Math.round((points.length - 1) * steps * this.quality));
    const stops: [t: number, r: number][] = [];
    for (let i = 0; i <= parts; i++) stops.push([i / parts, r]);
    if (bellows && this.close) {
      const [a, b] = bellows;
      const folds = Math.max(4, Math.round((curve.getLength() * (b - a)) / (r * 0.42)));
      for (let i = stops.length - 1; i >= 0; i--) {
        const t = stops[i]?.[0] ?? 0;
        if (t > a && t < b) stops.splice(i, 1);
      }
      for (let i = 0; i <= folds * 2; i++)
        stops.push([a + ((b - a) * i) / (folds * 2), i % 2 ? r * 1.3 : r * 1.06]);
      stops.sort((x, y) => x[0] - y[0]);
    }
    const first = this.corners;
    const total = curve.getLength();
    const at = new Vector3();
    const way = new Vector3();
    const side = new Vector3();
    const other = new Vector3();
    const n = new Vector3();
    for (let i = 0; i < stops.length; i++) {
      const [t, wide] = stops[i] ?? [0, r];
      curve.getPointAt(t, at);
      curve.getTangentAt(t, way);
      if (i === 0) side.set(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0);
      // The frame follows the bend without turning around the pipe.
      side.addScaledVector(way, -side.dot(way)).normalize();
      other.copy(way).cross(side);
      const before = stops[i - 1] ?? [t, wide];
      const after = stops[i + 1] ?? [t, wide];
      const lean =
        after[0] > before[0] ? (after[1] - before[1]) / (after[0] - before[0]) / total : 0;
      for (let k = 0; k <= round; k++) {
        const turn = (k / round) * FULL;
        n.copy(side).multiplyScalar(Math.cos(turn)).addScaledVector(other, Math.sin(turn));
        const [x, y, z] = [at.x + n.x * wide, at.y + n.y * wide, at.z + n.z * wide];
        n.addScaledVector(way, -lean).normalize();
        this.#corner(look, x, y, z, n.x, n.y, n.z, k / round / 3, (t * total) / SHEET);
      }
    }
    for (let j = 0; j + 1 < stops.length; j++)
      for (let k = 0; k < round; k++) {
        const a = first + j * (round + 1) + k;
        const c = a + round + 1;
        this.#index.push(a, a + 1, c + 1, a, c + 1, c);
      }
    return this;
  }

  /** A flange with bolts on a pipe: a thick ring around a point, looking along `way`. */
  flange(name: LookName, at: Spot, way: Spot, r: number, bolts = 8, thick = 0.02): this {
    const to: Spot = [at[0] + way[0], at[1] + way[1], at[2] + way[2]];
    this.along(at, to, () => {
      this.at(0, -thick / 2, 0, () => {
        this.lathe(
          name,
          [
            [0, 0],
            [r, 0],
            [r, thick * 0.42],
            [r * 0.94, thick * 0.5],
            [r, thick * 0.58],
            [r, thick],
            [0, thick],
          ],
          { sides: 20, bevel: 0.0025 },
        );
        if (this.close) this.bolts(bolts, r * 0.84, thick, r * 0.1);
      });
    });
    return this;
  }

  /** Bolt heads in a circle, on a plate at height y. They look up, or outwards. */
  bolts(count: number, r: number, y: number, size: number, out = false, name: LookName = 'bright') {
    if (!this.close) return this;
    this.ring(count, r, y, () => {
      const head = () =>
        this.lathe(
          name,
          [
            [size, -size * 0.2],
            [size, size * 0.75],
            [0, size],
          ],
          { sides: 6, bevel: size * 0.25 },
        );
      if (out) this.put(new Matrix4().makeRotationX(Math.PI / 2), head);
      else head();
    });
    return this;
  }

  /**
   * A flat plate with edges that run out thin, such as a fin. The outline lies in the plane of y
   * and z and runs anticlockwise when z points right and y up. `edge` is how wide the slope is on each side.
   */
  plate(
    name: LookName,
    outline: readonly (readonly [z: number, y: number])[],
    thick: number,
    edge: readonly number[],
    thin = 0.006,
  ): this {
    const look = this.looks[name];
    const inner = inset(outline, edge);
    for (const side of [1, -1]) {
      const flat = inner.map(([z, y]) =>
        this.#corner(look, (side * thick) / 2, y, z, side, 0, 0, z / SHEET, y / SHEET),
      );
      for (let i = 1; i + 1 < flat.length; i++) {
        const [a = 0, b = 0, c = 0] = [flat[0], flat[i], flat[i + 1]];
        if (side > 0) this.#index.push(a, c, b);
        else this.#index.push(a, b, c);
      }
      outline.forEach((a, i) => {
        const j = (i + 1) % outline.length;
        const b = outline[j] ?? a;
        const [ia, ib] = [inner[i] ?? a, inner[j] ?? b];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const [oz, oy] = [(b[1] - a[1]) / long, -(b[0] - a[0]) / long];
        const wide = Math.max(edge[i] ?? 0.01, 0.001);
        const rise = (thick - thin) / 2;
        const l = Math.hypot(wide, rise);
        const n = [(side * wide) / l, (oy * rise) / l, (oz * rise) / l] as const;
        const ids = [
          [ia, thick],
          [ib, thick],
          [b, thin],
          [a, thin],
        ] as const;
        const [p = 0, q = 0, r = 0, s = 0] = ids.map(([[z, y], t]) =>
          this.#corner(look, (side * t) / 2, y, z, ...n, z / SHEET, y / SHEET),
        );
        if (side > 0) this.#index.push(p, q, r, p, r, s);
        else this.#index.push(p, r, q, p, s, r);
        if (side > 0) {
          const [e, f, g, h] = [
            this.#corner(look, thin / 2, a[1], a[0], 0, oy, oz, 0, 0),
            this.#corner(look, thin / 2, b[1], b[0], 0, oy, oz, 0, 0),
            this.#corner(look, -thin / 2, b[1], b[0], 0, oy, oz, 0, 0),
            this.#corner(look, -thin / 2, a[1], a[0], 0, oy, oz, 0, 0),
          ];
          this.#index.push(e, f, g, e, g, h);
        }
      });
    }
    return this;
  }

  /** Copies a finished shape in at the current place. `dim` makes it darker, as below a roof. */
  add(geometry: BufferGeometry, dim: (y: number) => number = () => 1): this {
    const get = (name: string) => geometry.getAttribute(name) as BufferAttribute;
    const [place, normal, sheet] = [get('position'), get('normal'), get('uv')];
    const [tint, surface, coat] = [get('tint'), get('surface'), get('coat')];
    const move = this.#top();
    const first = this.corners;
    for (let i = 0; i < place.count; i++) {
      this.#v.fromBufferAttribute(place, i).applyMatrix4(move);
      this.#n.fromBufferAttribute(normal, i).transformDirection(move);
      this.#place.push(this.#v.x, this.#v.y, this.#v.z);
      this.#normal.push(this.#n.x, this.#n.y, this.#n.z);
      this.#sheet.push(sheet.getX(i), sheet.getY(i));
      this.#tint.push(tint.getX(i), tint.getY(i), tint.getZ(i), tint.getW(i) * dim(this.#v.y));
      this.#surface.push(surface.getX(i), surface.getY(i), surface.getZ(i), surface.getW(i));
      this.#coat.push(coat.getX(i), coat.getY(i), coat.getZ(i), coat.getW(i));
    }
    const index = geometry.getIndex();
    if (index) for (let i = 0; i < index.count; i++) this.#index.push(first + index.getX(i));
    return this;
  }

  /** The finished mesh. `shade` darkens corners that see little of the open sky. */
  finish(shade?: (place: Float32Array, normal: Float32Array, index: Uint32Array) => Float32Array) {
    const geometry = new BufferGeometry();
    const place = Float32Array.from(this.#place);
    const normal = Float32Array.from(this.#normal);
    const index = Uint32Array.from(this.#index);
    if (shade)
      shade(place, normal, index).forEach((open, i) => {
        this.#tint[i * 4 + 3] = (this.#tint[i * 4 + 3] ?? 1) * open;
      });
    const bytes = (list: readonly number[]) =>
      new BufferAttribute(
        Uint8Array.from(list, (v) => Math.round(Math.min(1, Math.max(0, v)) * 255)),
        4,
        true,
      );
    const packed = Int16Array.from(normal, (v) => Math.round(v * 32767));
    geometry.setAttribute('position', new BufferAttribute(place, 3));
    geometry.setAttribute('normal', new BufferAttribute(packed, 3, true));
    geometry.setAttribute('uv', new BufferAttribute(Float32Array.from(this.#sheet), 2));
    geometry.setAttribute(
      'tint',
      new BufferAttribute(
        // Dark colours need finer steps than 8 bits have.
        Uint16Array.from(this.#tint, (v) => Math.round(Math.min(1, Math.max(0, v)) * 65535)),
        4,
        true,
      ),
    );
    geometry.setAttribute('surface', bytes(this.#surface));
    geometry.setAttribute('coat', bytes(this.#coat));
    geometry.setIndex(new BufferAttribute(index, 1));
    return geometry;
  }
}

/** The picture of the skin is as wide and as high as this, m. */
export const SHEET = 1.2;
const CLEAN = [0, 0] as const;

interface Row {
  r: number;
  y: number;
  nr: number;
  ny: number;
  /** Nothing is drawn between this row and the next one. */
  gap?: boolean;
}

/** Adds corners in long straight pieces. */
function denser(outline: readonly Corner[], every: number): Corner[] {
  return outline.flatMap((a, i) => {
    const b = outline[i + 1];
    if (!b) return [a];
    const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / every - 0.2));
    return Array.from({ length: count }, (_, k): Corner => {
      const t = k / count;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    });
  });
}

/**
 * Corners become two rows. Each keeps the direction of its own flat side, so that light rolls over
 * the edge as over a real machined one. Gentle bends stay one row with a soft direction.
 */
function bevelled(
  outline: readonly Corner[],
  bevel: number,
  closed: boolean,
  fine: boolean,
): Row[] {
  const points = outline.filter((p, i) => {
    const before = outline[i - 1];
    return !before || Math.hypot(p[0] - before[0], p[1] - before[1]) > 1e-6;
  });
  const count = points.length;
  const side = (i: number) => {
    const [a, b] = [points[(i + count) % count], points[(i + 1 + count) % count]];
    if (!a || !b) return null;
    const [r, y] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(r, y);
    return { nr: y / long, ny: -r / long, r: r / long, y: y / long, long };
  };
  const rows: Row[] = [];
  for (let i = 0; i < count; i++) {
    const [r, y] = points[i] ?? [0, 0];
    const before = i > 0 || closed ? side(i - 1) : null;
    const after = i < count - 1 || closed ? side(i) : null;
    if (!before || !after) {
      const one = before ?? after;
      if (one) rows.push({ r, y, nr: one.nr, ny: one.ny });
      continue;
    }
    const angle = Math.acos(Math.min(1, before.nr * after.nr + before.ny * after.ny));
    if (angle < SOFT || r < 1e-6) {
      const [nr, ny] = [before.nr + after.nr, before.ny + after.ny];
      const long = Math.hypot(nr, ny) || 1;
      rows.push({ r, y, nr: nr / long, ny: ny / long });
      continue;
    }
    const cut = Math.min(bevel, before.long * 0.42, after.long * 0.42);
    const b = fine ? cut : 0;
    rows.push(
      { r: r - before.r * b, y: y - before.y * b, nr: before.nr, ny: before.ny },
      { r: r + after.r * b, y: y + after.y * b, nr: after.nr, ny: after.ny },
    );
  }
  if (closed && rows[0]) rows.push({ ...rows[0] });
  return rows;
}

/** Moves every side of an outline inwards by its own distance. */
function inset(
  outline: readonly (readonly [number, number])[],
  by: readonly number[],
): [number, number][] {
  const count = outline.length;
  const line = (i: number) => {
    const j = (i + count) % count;
    const [a, b] = [outline[j] ?? [0, 0], outline[(j + 1) % count] ?? [0, 0]];
    const [z, y] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(z, y) || 1;
    const move = by[j] ?? 0;
    return { z: a[0] - (y / long) * move, y: a[1] + (z / long) * move, dz: z / long, dy: y / long };
  };
  return outline.map((_, i) => {
    const [a, b] = [line(i - 1), line(i)];
    const cross = a.dz * b.dy - a.dy * b.dz;
    if (Math.abs(cross) < 1e-6) return [b.z, b.y];
    const t = ((b.z - a.z) * b.dy - (b.y - a.y) * b.dz) / cross;
    return [a.z + a.dz * t, a.y + a.dy * t];
  });
}
