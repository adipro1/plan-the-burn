import {
  AdditiveBlending,
  Color,
  ConeGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Quaternion,
  Vector3,
} from 'three';

const COUNT = 22;

/** What is left of a capsule that burned through: pieces that glow, each with its own tail. */
export class Pieces {
  readonly mesh: InstancedMesh<ConeGeometry, MeshBasicMaterial>;

  constructor() {
    // The point is far behind, and the round end flies ahead.
    const shape = new ConeGeometry(0.5, 1, 7, 1, true).translate(0, 0.5, 0);
    this.mesh = new InstancedMesh(
      shape,
      new MeshBasicMaterial({
        color: new Color(3.4, 1.7, 0.62),
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
      COUNT,
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    this.mesh.visible = false;
  }

  /** `since` it broke, s. Light pieces are left behind, and heavy ones fly on ahead. */
  set(since: number, time: number): void {
    this.mesh.visible = since > 0;
    if (since <= 0) return;
    for (let i = 0; i < COUNT; i++) {
      const own = (i * 0.7549 + 0.13) % 1;
      const other = (i * 0.5698 + 0.4) % 1;
      const turn = i * 2.399;
      const out = (0.15 + 1.1 * other) * (0.25 + 0.75 * since) * 0.8;
      const back = 0.2 + own * own * (2.2 * since + 0.9 * since * since) - 0.35 * since * (1 - own);
      const burns = Math.exp(-since * (0.18 + 0.5 * own)) * (0.8 + 0.2 * Math.sin(time * 31 + i));
      const wide = (0.05 + 0.1 * other * other) * burns * (1 + 0.25 * since);
      AT.set(Math.sin(turn) * out, back, Math.cos(turn) * out);
      SIZE.set(wide, wide * (14 + 12 * own), wide);
      this.mesh.setMatrixAt(i, PLACE.compose(AT, STRAIGHT, SIZE));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

const AT = new Vector3();
const SIZE = new Vector3();
const STRAIGHT = new Quaternion();
const PLACE = new Matrix4();
