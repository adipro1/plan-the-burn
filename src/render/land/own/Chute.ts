import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
} from 'three';
import type { OwnMoment } from './schedule.ts';

/** 20 m² of cloth in two colours. */
const RADIUS = 2.6;
const GORES = 16;
const LINES = 4.6;

/** The parachute that brings the nose back, and the ring on the water where it lands. */
export class Chute {
  readonly group = new Group();
  readonly #cloth: Mesh<BufferGeometry, MeshStandardMaterial>;
  readonly #lines: LineSegments;
  readonly #air = new Group();
  readonly #ring: Mesh<RingGeometry, MeshBasicMaterial>;

  constructor() {
    this.#cloth = new Mesh(
      canopy(),
      new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.85 }),
    );
    this.#cloth.castShadow = true;
    const ends: number[] = [];
    for (let k = 0; k < GORES; k++) {
      const a = (k / GORES) * Math.PI * 2;
      ends.push(0, 0.04, 0, Math.sin(a) * RADIUS, LINES, Math.cos(a) * RADIUS);
    }
    const lines = new BufferGeometry();
    lines.setAttribute('position', new BufferAttribute(new Float32Array(ends), 3));
    this.#lines = new LineSegments(lines, new LineBasicMaterial({ color: 0x30343a }));
    this.#ring = new Mesh(
      new RingGeometry(0.72, 1, 48).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ color: 0xdfeaf0, transparent: true, depthWrite: false }),
    );
    this.#ring.renderOrder = 3;
    this.#air.add(this.#cloth, this.#lines);
    this.group.add(this.#air, this.#ring);
    this.group.visible = false;
  }

  paint(accent: number): void {
    const color = this.#cloth.geometry.getAttribute('color');
    const own = new Color(accent);
    const white = new Color(0xf0eee8);
    for (let i = 0; i < color.count; i++) {
      const { r, g, b } = Math.floor(i / CORNERS) % 2 ? white : own;
      color.setXYZ(i, r, g, b);
    }
    color.needsUpdate = true;
  }

  show(moment: OwnMoment | null, opens: number, touches: number, time: number): void {
    this.group.visible = moment !== null;
    if (!moment) return;
    const { beat, share, t } = moment;
    const wet = beat.key === 'splash' ? (share - touches) * beat.lasts : -1;
    const since = beat.key === 'chute' ? t - opens : 9;
    this.#air.visible = since > 0;
    // It opens with a jerk, breathes twice and stays full.
    const open = Math.min(1, Math.max(0, since / 0.7));
    const full = open * open * (3 - 2 * open) + 0.2 * Math.exp(-since * 1.6) * Math.sin(since * 7);
    const wide = 0.1 + 0.9 * Math.max(0, full);
    this.#air.scale.set(wide, 1.25 - 0.25 * open, wide);
    this.#air.position.set(0, 0, 0);
    this.#air.rotation.set(
      0.07 * Math.sin(time * 1.3),
      0.12 * Math.sin(time * 0.4),
      0.09 * Math.sin(time * 1.05),
    );
    this.#ring.visible = wet > 0;
    if (wet <= 0) return;
    // On the water the cloth sinks down beside the nose and spreads out.
    const fallen = Math.min(1, wet / 2.4) ** 1.6;
    this.#air.scale.set(1 + 0.12 * fallen, 1 - 0.94 * fallen, 1 + 0.12 * fallen);
    this.#air.position.set(-3.4 * fallen, 0.12 * fallen, -1.7 * fallen);
    this.#air.rotation.set(
      0.05 * Math.sin(time * 1.4) * fallen,
      0.3,
      0.05 * Math.sin(time * 1.1) * fallen,
    );
    this.#ring.scale.setScalar(0.6 + 3.1 * wet);
    this.#ring.position.y = 0.16 - this.group.position.y;
    this.#ring.material.opacity = 0.5 * Math.exp(-wet * 1.1);
  }
}

const ROWS = 7;
const CORNERS = ROWS * 3 * 6;

/** Gores that bulge between their seams, with a hole at the top. */
function canopy(): BufferGeometry {
  const places: number[] = [];
  const point = (gore: number, side: number, row: number): readonly number[] => {
    const up = (row / ROWS) * 1.38;
    const bulge = 1 + 0.07 * Math.sin(side * Math.PI) * Math.cos(up);
    const a = ((gore + side) / GORES) * Math.PI * 2;
    const r = Math.cos(up) * RADIUS * bulge;
    return [
      Math.sin(a) * r,
      LINES + Math.sin(up) * RADIUS * 0.82 - 0.16 * Math.sin(side * Math.PI) * (row === 0 ? -1 : 0),
      Math.cos(a) * r,
    ];
  };
  for (let g = 0; g < GORES; g++)
    for (let row = 0; row < ROWS; row++)
      for (let k = 0; k < 3; k++) {
        const [a, b] = [k / 3, (k + 1) / 3];
        const [p, q, r, s] = [
          point(g, a, row),
          point(g, b, row),
          point(g, b, row + 1),
          point(g, a, row + 1),
        ];
        places.push(...p, ...q, ...r, ...p, ...r, ...s);
      }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
  shape.setAttribute('color', new BufferAttribute(new Float32Array(places.length).fill(1), 3));
  shape.computeVertexNormals();
  return shape;
}
