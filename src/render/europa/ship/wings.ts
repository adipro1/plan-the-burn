import {
  CanvasTexture,
  Euler,
  Group,
  InstancedMesh,
  LinearMipmapLinearFilter,
  Matrix4,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Yard } from '../../moon/craft.ts';
import type { Shape } from '../../rocket/Shape.ts';

/** The two wings: five panels each, which fold like an accordion. All of them are three draw calls. */
export const PANELS = 5;
/** Along the flight, and out from the ship, m. */
export const PANEL = { wide: 4.1, long: 2.52, gap: 0.07 } as const;
/** Where the first hinge sits, from the middle of the ship. */
const ROOT = { x: -0.24, z: 2.1 } as const;
const STEP = PANEL.long + PANEL.gap;
/** rad of each panel when it is folded: not quite a right angle, so that they never touch. */
const FOLDED = 1.51;

/** The back and the frame of one panel. Its hinge is at z = 0, and it goes on to +z. */
function addFrame(s: Shape): void {
  const { wide, long } = PANEL;
  const z = long / 2;
  s.box('white', [0, -0.012, z], [wide, 0.024, long], 0.004);
  for (const x of [-1, 1]) {
    s.box('dull', [(x * (wide - 0.05)) / 2, 0.002, z], [0.05, 0.062, long], 0.006);
    s.box('dull', [x * wide * 0.24, -0.05, z], [0.07, 0.06, long * 0.97], 0.008);
  }
  for (const [at, high] of [
    [0.025, 0.062],
    [long - 0.025, 0.062],
  ] as const)
    s.box('dull', [0, 0.002, at], [wide, high, 0.05], 0.006);
  for (const t of [0.25, 0.5, 0.75])
    s.box('dull', [0, -0.034, long * t], [wide * 0.97, 0.022, 0.035], 0.004);
  for (const x of [-1.5, -0.5, 0.5, 1.5]) {
    s.bar('dark', [x - 0.12, 0, -0.03], [x + 0.12, 0, -0.03], 0.032, 14);
    s.box('dull', [x, 0, 0.02], [0.14, 0.05, 0.1], 0.006);
  }
  // A cable down the back.
  s.pipe(
    'copper',
    [
      [0.3, -0.04, 0.05],
      [0.36, -0.045, long * 0.35],
      [0.28, -0.045, long * 0.7],
      [0.3, -0.04, long - 0.05],
    ],
    0.014,
    { sides: 6 },
  );
}

/** Cells, drawn once: dark blue glass with cut corners, silver threads and a little gold between. */
function drawCells(): { color: CanvasTexture; shine: CanvasTexture } {
  const [w, h] = [1024, 640];
  const make = () => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  };
  const [one, two] = [make(), make()];
  const [page, rough] = [one.getContext('2d'), two.getContext('2d')];
  const [across, up] = [24, 15];
  let seed = 7;
  const dice = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (page && rough) {
    page.fillStyle = '#5a5140';
    page.fillRect(0, 0, w, h);
    // Green is how rough it is, blue how much it is metal.
    rough.fillStyle = 'rgb(0,130,150)';
    rough.fillRect(0, 0, w, h);
    const [cw, ch] = [w / across, h / up];
    for (let j = 0; j < up; j++)
      for (let i = 0; i < across; i++) {
        const [x, y] = [i * cw + 1.6, j * ch + 1.6];
        const [a, b, cut] = [cw - 3.2, ch - 3.2, 6.5];
        const cell = (pen: CanvasRenderingContext2D) => {
          pen.beginPath();
          pen.moveTo(x + cut, y);
          pen.lineTo(x + a - cut, y);
          pen.lineTo(x + a, y + cut);
          pen.lineTo(x + a, y + b);
          pen.lineTo(x, y + b);
          pen.lineTo(x, y + cut);
          pen.fill();
        };
        const k = dice();
        const light = 0.82 + 0.36 * k + (dice() < 0.06 ? 0.3 : 0);
        const shade = page.createLinearGradient(x, y, x + a, y + b);
        const tone = (r: number, g: number, c: number) =>
          `rgb(${String(Math.round(r * light))},${String(Math.round(g * light))},${String(Math.round(c * light))})`;
        shade.addColorStop(0, tone(20, 34, 82));
        shade.addColorStop(0.55, tone(13, 24, 62));
        shade.addColorStop(1, tone(24, 30, 84));
        page.fillStyle = shade;
        cell(page);
        rough.fillStyle = `rgb(0,${String(Math.round(52 + 26 * k))},120)`;
        cell(rough);
        page.fillStyle = 'rgba(190,202,222,0.34)';
        for (let t = 1; t < 7; t++) page.fillRect(x + (a * t) / 7, y + 2, 0.8, b - 4);
        page.fillStyle = 'rgba(214,222,236,0.75)';
        page.fillRect(x + 1, y + b - 4, a - 2, 1.7);
      }
    // Every fifth row a strip that gathers the current.
    page.fillStyle = '#b9bcc2';
    rough.fillStyle = 'rgb(0,90,255)';
    for (const at of [1, 2])
      for (const pen of [page, rough]) pen.fillRect((w * at) / 3 - 2.5, 0, 5, h);
  }
  const [color, shine] = [new CanvasTexture(one), new CanvasTexture(two)];
  color.colorSpace = SRGBColorSpace;
  for (const picture of [color, shine]) {
    picture.minFilter = LinearMipmapLinearFilter;
    picture.anisotropy = 8;
  }
  return { color, shine };
}

/** The long poles of the radar and the short ones across them. They grow out of the wing. */
function addPoles(s: Shape): void {
  const [from, half] = [STEP * 2, 8.2];
  for (const side of [-1, 1]) {
    s.bar('white', [0, -0.16, from], [side * half * 0.5, -0.16, from], 0.05, 10);
    s.bar('white', [side * half * 0.5, -0.16, from], [side * half, -0.16, from], 0.034, 10);
    s.bar('gold', [side * half, -0.16, from], [side * (half + 0.12), -0.16, from], 0.06, 12);
  }
  s.box('gold', [0, -0.16, from], [0.5, 0.2, 0.2], 0.02);
  for (const z of [STEP * 0.5, STEP * 4.45]) {
    s.bar('white', [-2.7, -0.2, z], [2.7, -0.2, z], 0.03, 8);
    s.box('gold', [0, -0.18, z], [0.26, 0.14, 0.14], 0.016);
  }
}

const smooth = (from: number, to: number, x: number): number => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

export class Wings {
  readonly object = new Group();
  readonly #frames: InstancedMesh;
  readonly #cells: InstancedMesh;
  readonly #poles: InstancedMesh;
  readonly #color: CanvasTexture;
  readonly #shine: CanvasTexture;
  /** How far each wing is open, and how far the last panel of the second one is bent. */
  readonly #open = [1, 1];
  #bent = 0;
  #antenna = 1;
  #shake = 0;
  /** Turned to the Sun, rad around the long axis. */
  #turn = 0;

  constructor(yard: Yard) {
    const shape = (add: (s: Shape) => void, fine: number) => {
      const made = yard.make(add, fine).children[0] as InstancedMesh;
      return made.geometry;
    };
    const count = PANELS * 2;
    this.#frames = new InstancedMesh(shape(addFrame, 0.03), yard.surface, count);
    const { color, shine } = drawCells();
    this.#color = color;
    this.#shine = shine;
    const sheet = new PlaneGeometry(PANEL.wide - 0.14, PANEL.long - 0.14)
      .rotateX(-Math.PI / 2)
      .translate(0, 0.012, PANEL.long / 2);
    this.#cells = new InstancedMesh(
      sheet,
      new MeshStandardMaterial({
        map: color,
        roughnessMap: shine,
        metalnessMap: shine,
        roughness: 1,
        metalness: 1,
      }),
      count,
    );
    this.#poles = new InstancedMesh(shape(addPoles, 0.06), yard.surface, 2);
    this.#frames.castShadow = this.#frames.receiveShadow = true;
    this.#cells.receiveShadow = true;
    this.#poles.castShadow = true;
    for (const one of [this.#frames, this.#cells, this.#poles]) {
      one.frustumCulled = false;
      this.object.add(one);
    }
    // The arms that hold the wings never move against the ship.
    this.object.add(
      yard.make((s) => {
        for (const side of [-1, 1]) {
          s.bar('dull', [ROOT.x, 0, side * 1.3], [ROOT.x, 0, side * 1.72], 0.09, 20);
          for (const x of [-1.5, 1.5]) {
            s.bar(
              'white',
              [ROOT.x, 0, side * 1.6],
              [ROOT.x + x, 0, side * (ROOT.z - 0.06)],
              0.05,
              14,
            );
            s.bar(
              'dull',
              [ROOT.x + x - 0.2, 0, side * 2.06],
              [ROOT.x + x + 0.2, 0, side * 2.06],
              0.05,
              14,
            );
          }
          s.bar('dull', [ROOT.x - 1.5, 0, side * 2.04], [ROOT.x + 1.5, 0, side * 2.04], 0.03, 12);
        }
      }, 0.03),
    );
    this.#place();
  }

  set(which: 0 | 1, open: number): void {
    if (this.#open[which] === open) return;
    this.#open[which] = open;
    this.#place();
  }
  /** The end of the second wing stays crooked. */
  bend(share: number): void {
    this.#bent = share;
    this.#place();
  }
  poles(share: number): void {
    this.#antenna = share;
    this.#place();
  }
  /** Both wings tremble, rad at the end of each panel. */
  shake(size: number): void {
    if (size === 0 && this.#shake === 0) return;
    this.#shake = size;
    this.#place();
  }
  turn(angle: number): void {
    if (Math.abs(angle - this.#turn) < 1e-5) return;
    this.#turn = angle;
    this.#place();
  }

  #place(): void {
    for (const which of [0, 1] as const) {
      const side = which === 0 ? 1 : -1;
      // The first wing goes out along +z. The second one is the same, turned half around.
      BASE.makeTranslation(ROOT.x, 0, 0)
        .multiply(PART.makeRotationZ(this.#turn))
        .multiply(PART.makeTranslation(0, 0, side * ROOT.z));
      if (side < 0) BASE.multiply(PART.makeRotationY(Math.PI));
      const open = this.#open[which] ?? 1;
      let [y, z] = [0, 0];
      for (let i = 0; i < PANELS; i++) {
        // The inner ones go first, and the outer ones follow.
        const fold = 1 - smooth(i * 0.11, i * 0.11 + 0.56, open);
        let angle = (i % 2 ? 1 : -1) * FOLDED * fold;
        angle += this.#shake * (i + 1) * (which ? 1 : 0.6);
        const twisted = which === 1 && i >= PANELS - 2 ? this.#bent : 0;
        angle += twisted * (i === PANELS - 1 ? -0.5 : 0.1);
        TURNED.setFromEuler(EULER.set(angle, 0, twisted * (i === PANELS - 1 ? 0.13 : 0)));
        PART.compose(SPOT.set(0, y, z), TURNED, ONE).premultiply(BASE);
        const at = which * PANELS + i;
        this.#frames.setMatrixAt(at, PART);
        this.#cells.setMatrixAt(at, PART);
        y -= Math.sin(angle) * STEP;
        z += Math.cos(angle) * STEP;
      }
      const grown = Math.max(0.0001, this.#antenna * smooth(0.97, 1, open));
      PART.makeScale(grown, grown < 0.001 ? 0.0001 : 1, grown < 0.001 ? 0.0001 : 1).premultiply(
        BASE,
      );
      this.#poles.setMatrixAt(which, PART);
    }
    for (const one of [this.#frames, this.#cells, this.#poles])
      one.instanceMatrix.needsUpdate = true;
  }

  /** Where a place on a panel of the second wing is, in the ship: for hands and for cameras. */
  spot(into: Vector3, panel: number, x: number, y: number, z: number): Vector3 {
    this.#frames.getMatrixAt(PANELS + panel, PART);
    return into.set(x, y, z).applyMatrix4(PART);
  }

  dispose(): void {
    this.object.traverse((one: Object3D) => {
      if ('geometry' in one) (one as InstancedMesh).geometry.dispose();
    });
    (this.#cells.material as MeshStandardMaterial).dispose();
    this.#color.dispose();
    this.#shine.dispose();
    for (const one of [this.#frames, this.#cells, this.#poles]) one.dispose();
  }
}
const BASE = new Matrix4();
const PART = new Matrix4();
const TURNED = new Quaternion();
const EULER = new Euler();
const SPOT = new Vector3();
const ONE = new Vector3(1, 1, 1);
