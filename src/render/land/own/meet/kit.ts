import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  type BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  Group,
  LatheGeometry,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  type Texture,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { craftMaterial } from '../../../craftMaterials.ts';

/**
 * Shapes for the craft that meet in orbit. Everything lies along x: a craft that comes looks to
 * +x, and what it comes to turns its port to -x. Lengths in m.
 */
export type Spot = readonly [x: number, y: number, z: number];
export type Look =
  | 'gold foil'
  | 'silver foil'
  | 'calm gold foil'
  | 'calm silver foil'
  | 'craft paint'
  | 'carbon'
  | 'steel'
  | 'bell'
  | 'bell inside'
  | 'glass'
  | 'old skin'
  | 'solar cells';

export const WHITE = 0xf1f0ea;
export const NAVY = 0x1d3f74;
export const AMBER = 0xffa51e;
export const SLATE = 0x39465c;

const UP = new Vector3(0, 1, 0);

const paint = (geometry: BufferGeometry, color: number): BufferGeometry => {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const count = plain.getAttribute('position').count;
  const { r, g, b } = new Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  plain.setAttribute('color', new BufferAttribute(colors, 3));
  for (const name of Object.keys(plain.attributes))
    if (!['position', 'normal', 'color'].includes(name)) plain.deleteAttribute(name);
  return plain;
};

/** Collects shapes and makes one mesh of each material. */
export class Build {
  readonly #shapes = new Map<Look, BufferGeometry[]>();
  readonly #stack: Matrix4[] = [new Matrix4()];

  add(look: Look, shape: BufferGeometry, color = 0xffffff): this {
    const list = this.#shapes.get(look) ?? [];
    const top = this.#stack.at(-1);
    list.push(paint(top ? shape.applyMatrix4(top) : shape, color));
    this.#shapes.set(look, list);
    return this;
  }

  /** Everything that `make` adds is moved by this. */
  put(move: Matrix4, make: () => void): this {
    this.#stack.push((this.#stack.at(-1) ?? new Matrix4()).clone().multiply(move));
    make();
    this.#stack.pop();
    return this;
  }
  at(x: number, y: number, z: number, make: () => void): this {
    return this.put(new Matrix4().makeTranslation(x, y, z), make);
  }
  /** The same thing several times around the long axis, each with its outside along +y. */
  around(count: number, make: (i: number) => void, from = 0): this {
    for (let i = 0; i < count; i++)
      this.put(new Matrix4().makeRotationX(from + (i / count) * 2 * Math.PI), () => {
        make(i);
      });
    return this;
  }

  box(look: Look, size: Spot, at: Spot, color?: number): this {
    return this.add(look, new BoxGeometry(...size).translate(...at), color);
  }
  ball(look: Look, r: number, at: Spot, color?: number, flat = 1): this {
    return this.add(look, new SphereGeometry(r, 28, 18).scale(flat, 1, 1).translate(...at), color);
  }
  /** A round bar from one point to another. */
  bar(look: Look, from: Spot, to: Spot, r: number, r2 = r, color?: number, sides = 12): this {
    const [a, b] = [new Vector3(...from), new Vector3(...to)];
    const way = b.clone().sub(a);
    const turn = new Matrix4().compose(
      a.add(b).multiplyScalar(0.5),
      new Quaternion().setFromUnitVectors(UP, way.clone().normalize()),
      new Vector3(1, 1, 1),
    );
    return this.add(
      look,
      new CylinderGeometry(r2, r, way.length(), sides).applyMatrix4(turn),
      color,
    );
  }
  /**
   * Turned around the long axis: pairs of a place along x and a distance from the axis. From the
   * back to the front it is seen from outside, the other way round from inside.
   */
  turned(
    look: Look,
    points: readonly (readonly [x: number, r: number])[],
    color?: number,
    sides = 56,
  ) {
    // Sharp corners stay sharp: every piece between two points is a surface of its own.
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      if (!a || !b) continue;
      this.add(
        look,
        new LatheGeometry([new Vector2(a[1], a[0]), new Vector2(b[1], b[0])], sides).rotateZ(
          -Math.PI / 2,
        ),
        color,
      );
    }
    return this;
  }
  /** The same with soft bends. */
  smooth(
    look: Look,
    points: readonly (readonly [x: number, r: number])[],
    color?: number,
    sides = 56,
  ) {
    return this.add(
      look,
      new LatheGeometry(
        points.map(([x, r]) => new Vector2(r, x)),
        sides,
      ).rotateZ(-Math.PI / 2),
      color,
    );
  }
  /** A ring around the long axis. */
  ring(look: Look, r: number, thick: number, x: number, color?: number, sides = 48): this {
    return this.add(
      look,
      new TorusGeometry(r, thick, 10, sides).rotateY(Math.PI / 2).translate(x, 0, 0),
      color,
    );
  }
  capsule(look: Look, r: number, length: number, at: Spot, turn = 0, color?: number): this {
    return this.add(
      look,
      new CapsuleGeometry(r, length, 8, 18).rotateZ(turn).translate(...at),
      color,
    );
  }

  /** Four small nozzles in a cross on a block, with the block's foot at this place. */
  jets(at: Spot, scale = 1): this {
    return this.at(...at, () => {
      const s = scale;
      this.box('craft paint', [0.13 * s, 0.09 * s, 0.13 * s], [0, 0.045 * s, 0], WHITE);
      for (const [x, y, z] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 0, 1],
        [0, 0, -1],
      ] as const)
        this.bar(
          'bell',
          [x * 0.05 * s, 0.055 * s + y, z * 0.05 * s],
          [x * 0.15 * s, 0.055 * s + y, z * 0.15 * s],
          0.013 * s,
          0.036 * s,
          0xffffff,
          14,
        );
      this.bar('bell', [0, 0.08 * s, 0], [0, 0.17 * s, 0], 0.013 * s, 0.036 * s, 0xffffff, 14);
    });
  }

  /** A yellow handle, as they are on everything that people may hold one day. */
  rail(from: Spot, to: Spot, out: Spot, color = 0xf2c12e): this {
    const lift = (p: Spot): Spot => [p[0] + out[0], p[1] + out[1], p[2] + out[2]];
    this.bar('craft paint', lift(from), lift(to), 0.014, 0.014, color, 8);
    this.bar('craft paint', from, lift(from), 0.012, 0.012, color, 8);
    return this.bar('craft paint', to, lift(to), 0.012, 0.012, color, 8);
  }

  done(kit: Pick<MeetKit, 'material'>): Group {
    const group = new Group();
    for (const [look, shapes] of this.#shapes) {
      const mesh = new Mesh(mergeGeometries(shapes), kit.material(look));
      mesh.castShadow = look !== 'bell inside';
      mesh.receiveShadow = true;
      group.add(mesh);
      for (const shape of shapes) shape.dispose();
    }
    return group;
  }
}

/** Where each sign lies on the one picture that all craft share. */
const SIGNS = {
  agency: [0, 0, 320, 200],
  stage: [0, 210, 1024, 150],
  slogan: [0, 370, 1024, 100],
  weather: [330, 0, 300, 200],
  label: [640, 0, 380, 200],
  cross: [0, 480, 256, 256],
  stripes: [270, 480, 754, 80],
  number: [270, 570, 200, 160],
  eye: [480, 570, 300, 160],
} as const;
export type Sign = keyof typeof SIGNS;
export interface SignWords {
  readonly stage: string;
  readonly slogan: string;
  readonly weather: string;
  readonly paint: string;
  readonly drips: string;
  readonly eye: string;
}

function drawSigns(words: SignWords): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const page = canvas.getContext('2d');
  if (page) {
    const inside = (key: Sign, draw: (w: number, h: number) => void) => {
      const [x, y, w, h] = SIGNS[key];
      page.save();
      page.beginPath();
      page.rect(x, y, w, h);
      page.clip();
      page.translate(x, y);
      draw(w, h);
      page.restore();
    };
    const write = (
      text: string,
      size: number,
      x: number,
      y: number,
      most: number,
      weight = 800,
    ) => {
      page.font = `${String(weight)} ${String(size)}px 'Archivo', system-ui, sans-serif`;
      page.fillText(text, x, y, most);
    };
    page.textBaseline = 'middle';
    page.textAlign = 'center';
    inside('agency', (w, h) => {
      page.fillStyle = '#13294a';
      page.fillRect(0, 0, w, h);
      page.strokeStyle = page.fillStyle = '#f4f7fb';
      page.lineWidth = 5;
      page.strokeRect(9, 9, w - 18, h - 18);
      page.beginPath();
      page.arc(w / 2, h / 2, 42, 0, Math.PI * 2);
      page.fill();
      page.strokeStyle = '#ffb71b';
      page.lineWidth = 9;
      page.beginPath();
      page.ellipse(w / 2, h / 2, 98, 32, -0.42, -0.35, Math.PI + 0.35);
      page.stroke();
    });
    // Old paint: the letters have holes where the Sun and the frost have worked on them.
    const worn = (w: number, h: number, color: string) => {
      page.fillStyle = color;
      for (let i = 0; i < 240; i++) {
        const [a, b] = [Math.sin(i * 91.7) * 43758.5, Math.sin(i * 37.3) * 24634.6];
        const [x, y] = [(a - Math.floor(a)) * w, (b - Math.floor(b)) * h];
        page.fillRect(x, y, 2 + ((i * 7) % 15), 1 + ((i * 3) % 5));
      }
    };
    inside('stage', (w, h) => {
      page.fillStyle = '#b9b3a4';
      page.fillRect(0, 0, w, h);
      page.fillStyle = '#7c2b22';
      write(words.stage, 128, w / 2, h / 2 + 8, w - 40);
      worn(w, h, '#a9a294');
    });
    inside('slogan', (w, h) => {
      page.fillStyle = '#7c2b22';
      page.fillRect(0, 0, w, h);
      page.fillStyle = '#d8d2c2';
      write(words.slogan, 66, w / 2, h / 2 + 5, w - 60, 650);
      worn(w, h, '#8c4238');
    });
    inside('weather', (w, h) => {
      page.fillStyle = '#d9d6cc';
      page.fillRect(0, 0, w, h);
      page.fillStyle = '#54708f';
      for (const [x, y, r] of [
        [70, 78, 30],
        [110, 58, 40],
        [152, 80, 28],
      ] as const) {
        page.beginPath();
        page.arc(x, y, r, 0, Math.PI * 2);
        page.fill();
      }
      page.fillRect(62, 78, 96, 30);
      for (let i = 0; i < 4; i++) page.fillRect(72 + i * 24, 118, 6, 26);
      write(words.weather, 70, 226, 100, 100);
      worn(w, h, '#c3bfb3');
    });
    inside('label', (w, h) => {
      page.fillStyle = '#e9e2cf';
      page.fillRect(0, 0, w, h);
      page.fillStyle = '#d0392b';
      page.fillRect(0, 0, w, 58);
      page.fillStyle = '#f6f2e6';
      write(words.paint, 40, w / 2, 32, w - 24);
      page.fillStyle = '#23304a';
      write(words.drips, 30, w / 2, 100, w - 30, 600);
      page.fillStyle = '#d0392b';
      page.beginPath();
      page.arc(w / 2, 154, 28, 0, Math.PI * 2);
      page.fill();
    });
    // What a docking camera aims at.
    inside('cross', (w, h) => {
      page.fillStyle = '#0d1118';
      page.fillRect(0, 0, w, h);
      page.strokeStyle = page.fillStyle = '#f4f7fb';
      page.lineWidth = 7;
      page.beginPath();
      page.arc(w / 2, h / 2, 104, 0, Math.PI * 2);
      page.stroke();
      page.fillRect(w / 2 - 6, 16, 12, h - 32);
      page.fillRect(16, h / 2 - 6, w - 32, 12);
    });
    inside('stripes', (w, h) => {
      page.fillStyle = '#ffb71b';
      page.fillRect(0, 0, w, h);
      page.fillStyle = '#15171b';
      for (let x = -h; x < w; x += 76) {
        page.beginPath();
        page.moveTo(x, h);
        page.lineTo(x + h, 0);
        page.lineTo(x + h + 38, 0);
        page.lineTo(x + 38, h);
        page.fill();
      }
    });
    inside('number', (w, h) => {
      page.fillStyle = '#ffb71b';
      page.fillRect(0, 0, w, h);
      page.fillStyle = '#13233b';
      write('1', 140, w / 2, h / 2 + 8, w);
    });
    inside('eye', (w, h) => {
      page.fillStyle = '#13294a';
      page.fillRect(0, 0, w, h);
      page.fillStyle = '#f4f7fb';
      write(words.eye, 74, w / 2, h / 2 + 5, w - 30);
    });
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

function drawHalo(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const page = canvas.getContext('2d');
  if (page) {
    const soft = page.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, light] of [
      [0, 1],
      [0.08, 0.8],
      [0.2, 0.28],
      [0.45, 0.07],
      [1, 0],
    ] as const)
      soft.addColorStop(at, `rgba(255,255,255,${String(light)})`);
    page.fillStyle = soft;
    page.fillRect(0, 0, 128, 128);
  }
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  return picture;
}

/** A lamp that can be switched: small glowing glass with a soft shine around it. */
export class Lamp {
  readonly glass: MeshBasicMaterial;
  readonly #halos: Sprite[] = [];
  readonly #color: Color;
  readonly shine: SpriteMaterial;

  constructor(color: number, halo: Texture) {
    this.#color = new Color(color);
    this.glass = new MeshBasicMaterial({ color: 0x0c1017, toneMapped: false });
    this.shine = new SpriteMaterial({
      map: halo,
      color,
      blending: AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
      opacity: 0,
    });
  }

  /** Glass and shine in one place of a group. */
  put(group: Group, shape: BufferGeometry, at: Spot, shine: number): void {
    const mesh = new Mesh(shape, this.glass);
    mesh.position.set(...at);
    const halo = new Sprite(this.shine);
    halo.position.set(...at);
    halo.scale.setScalar(shine);
    halo.renderOrder = 6;
    group.add(mesh, halo);
    this.#halos.push(halo);
  }

  /** 0 is off, 1 is on. */
  set(power: number): void {
    this.glass.color.setRGB(0.006, 0.008, 0.013).lerp(this.#color, Math.min(1, power));
    this.shine.opacity = Math.min(1, power * 0.9);
    for (const halo of this.#halos) halo.visible = power > 0.01;
  }
}

/** Everything that the craft share. */
export class MeetKit {
  readonly folds: Texture;
  readonly halo = drawHalo();
  readonly #signs: MeshStandardMaterial;
  readonly #own: Material[] = [];
  readonly #materials = new Map<Look, MeshStandardMaterial>();

  constructor(folds: Texture, words: SignWords) {
    this.folds = folds;
    this.#signs = new MeshStandardMaterial({ map: drawSigns(words), roughness: 0.5 });
  }

  dispose(): void {
    for (const material of [...this.#materials.values(), this.#signs, ...this.#own])
      material.dispose();
    this.#signs.map?.dispose();
    this.halo.dispose();
  }
  material(look: Look): MeshStandardMaterial {
    let found = this.#materials.get(look);
    if (!found) this.#materials.set(look, (found = craftMaterial(look, this.folds)));
    return found;
  }
  lamp(color: number): Lamp {
    const lamp = new Lamp(color, this.halo);
    this.#own.push(lamp.glass, lamp.shine);
    return lamp;
  }

  #uv(shape: BufferGeometry, key: Sign): BufferGeometry {
    const [x, y, w, h] = SIGNS[key];
    const uv = shape.getAttribute('uv');
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (x + uv.getX(i) * w) / 1024, 1 - (y + (1 - uv.getY(i)) * h) / 1024);
    return shape;
  }
  /** A flat sign that looks along +z, before it is turned. */
  sign(key: Sign, wide: number, high: number): Mesh {
    const mesh = new Mesh(this.#uv(new PlaneGeometry(wide, high), key), this.#signs);
    mesh.receiveShadow = true;
    return mesh;
  }
  /** A sign bent around the long axis, to be read from +z. */
  band(key: Sign, long: number, high: number, r: number): Mesh {
    const shape = new PlaneGeometry(long, high, 1, 14);
    const at = shape.getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      const turn = at.getY(i) / r;
      at.setXYZ(i, at.getX(i), Math.sin(turn) * r, Math.cos(turn) * r);
    }
    shape.computeVertexNormals();
    const mesh = new Mesh(this.#uv(shape, key), this.#signs);
    mesh.receiveShadow = true;
    return mesh;
  }
}
