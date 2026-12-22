import {
  Color,
  CustomBlending,
  DynamicDrawUsage,
  GreaterDepth,
  Group,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  MaxEquation,
} from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';

/** How much of a line's strength is left where the planet covers it. */
const BEHIND = 0.35;

export interface LineStyle {
  readonly color: string;
  /** Pixels. */
  readonly width: number;
  readonly opacity?: number;
  /** Length of dash and gap, in scene units. */
  readonly dash?: readonly [number, number];
}

/**
 * A line with a width in pixels whose points can change every frame without new memory.
 * The part behind the planet is drawn too, but faintly.
 */
export class PathLine extends Group {
  readonly #geometry = new LineSegmentsGeometry();
  readonly #points: InstancedInterleavedBuffer;
  readonly #lengths: InstancedInterleavedBuffer;
  readonly #front: LineMaterial;
  readonly #behind: LineMaterial;
  readonly #color: Color;
  /** Length of the part in front of the drawn stretch, so that dashes stay where they are. */
  #skipped = 0;

  constructor(maxPoints: number, style: LineStyle) {
    super();
    this.#points = new InstancedInterleavedBuffer(new Float32Array(maxPoints * 6), 6, 1);
    this.#lengths = new InstancedInterleavedBuffer(new Float32Array(maxPoints * 2), 2, 1);
    this.#points.setUsage(DynamicDrawUsage);
    this.#lengths.setUsage(DynamicDrawUsage);
    this.#geometry.setAttribute(
      'instanceStart',
      new InterleavedBufferAttribute(this.#points, 3, 0),
    );
    this.#geometry.setAttribute('instanceEnd', new InterleavedBufferAttribute(this.#points, 3, 3));
    this.#geometry.setAttribute(
      'instanceDistanceStart',
      new InterleavedBufferAttribute(this.#lengths, 1, 0),
    );
    this.#geometry.setAttribute(
      'instanceDistanceEnd',
      new InterleavedBufferAttribute(this.#lengths, 1, 1),
    );
    this.#geometry.instanceCount = 0;

    const [dashSize, gapSize] = style.dash ?? [1, 0];
    const material = (opacity: number) =>
      new LineMaterial({
        color: style.color,
        linewidth: style.width,
        transparent: true,
        opacity,
        depthWrite: false,
        dashed: style.dash !== undefined,
        dashSize,
        gapSize,
      });
    const opacity = style.opacity ?? 1;
    this.#front = material(opacity);
    // The pieces of a line overlap at their ends. Where it is faint, adding them up would show as
    // beads, so there the picture keeps the brighter of the two instead.
    this.#behind = material(1);
    this.#behind.depthFunc = GreaterDepth;
    this.#behind.blending = CustomBlending;
    this.#behind.blendEquation = MaxEquation;
    this.#color = new Color(style.color);
    this.#fade(opacity);
    for (const part of [this.#front, this.#behind]) {
      const line = new LineSegments2(this.#geometry, part);
      line.frustumCulled = false;
      this.add(line);
    }
  }

  /** Draws the first `count` points of a list, then optionally one more point at the end. */
  setPoints(
    positions: Float32Array,
    count: number,
    last?: { x: number; y: number; z: number },
  ): void {
    const points = this.#points.array as Float32Array;
    const lengths = this.#lengths.array as Float32Array;
    this.#skipped = 0;
    let segments = 0;
    let length = 0;
    const add = (from: number, x: number, y: number, z: number) => {
      const x0 = positions[from * 3] ?? 0;
      const y0 = positions[from * 3 + 1] ?? 0;
      const z0 = positions[from * 3 + 2] ?? 0;
      points.set([x0, y0, z0, x, y, z], segments * 6);
      const next = length + Math.hypot(x - x0, y - y0, z - z0);
      lengths.set([length, next], segments * 2);
      length = next;
      segments++;
    };
    for (let i = 1; i < count; i++) {
      add(i - 1, positions[i * 3] ?? 0, positions[i * 3 + 1] ?? 0, positions[i * 3 + 2] ?? 0);
    }
    if (last && count > 0) add(count - 1, last.x, last.y, last.z);
    this.#geometry.instanceCount = segments;
    this.#points.needsUpdate = true;
    this.#lengths.needsUpdate = true;
  }

  /** Draws a stretch of a list, from one point to another. */
  setStretch(positions: Float32Array, from: number, to: number): void {
    this.setPoints(positions.subarray(from * 3, to * 3), Math.max(0, to - from));
    for (let i = 3; i < Math.min(from, to) * 3 + 3; i += 3) {
      this.#skipped += Math.hypot(
        (positions[i] ?? 0) - (positions[i - 3] ?? 0),
        (positions[i + 1] ?? 0) - (positions[i - 2] ?? 0),
      );
    }
  }

  /** Lets the dashes run along the line. */
  setDashOffset(offset: number): void {
    this.#front.dashOffset = offset + this.#skipped;
    this.#behind.dashOffset = offset + this.#skipped;
  }

  /** Sets the length of dash and gap, scene units. */
  setDash(dash: number, gap: number): void {
    for (const part of [this.#front, this.#behind]) {
      part.dashSize = dash;
      part.gapSize = gap;
    }
  }

  setOpacity(opacity: number): void {
    this.visible = opacity > 0.004;
    this.#front.opacity = opacity;
    this.#fade(opacity);
  }

  #fade(opacity: number): void {
    // Halving a colour on the screen takes a stronger change in the light it stands for.
    this.#behind.color.copy(this.#color).multiplyScalar((opacity * BEHIND) ** 2.2);
  }

  setWidth(pixels: number): void {
    this.#front.linewidth = pixels;
  }

  dispose(): void {
    this.#geometry.dispose();
    this.#front.dispose();
    this.#behind.dispose();
  }
}
