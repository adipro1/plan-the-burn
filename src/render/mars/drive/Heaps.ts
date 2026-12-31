import {
  DynamicDrawUsage,
  InstancedMesh,
  type Material,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';
import type { Spot } from '../../rocket/Shape.ts';

/** The sand that a digging wheel throws up around itself. It is made of the ground itself. */
export class Heaps {
  readonly mesh: InstancedMesh<PlaneGeometry>;

  constructor(ground: Material | Material[]) {
    const shape = new PlaneGeometry(1.5, 1.15, 30, 24).rotateX(-Math.PI / 2);
    const place = shape.getAttribute('position');
    for (let i = 0; i < place.count; i++) {
      const [x, z] = [place.getX(i), place.getZ(i)];
      // A ring around the wheel, higher behind it, where the sand flies to.
      const far = Math.hypot(x / 0.4, z / 0.32);
      const bumps = 1 + 0.22 * Math.sin(x * 11 + z * 5) * Math.sin(z * 13 - x * 4);
      const ring =
        Math.exp(-(((far - 1) / 0.36) ** 2)) * (1 + 0.55 * Math.max(-1, Math.min(1, -x / 0.4)));
      const edge = Math.min(1, (0.75 - Math.abs(x)) / 0.2, (0.575 - Math.abs(z)) / 0.16);
      place.setY(i, 0.13 * ring * bumps * Math.max(0, edge) - 0.012);
    }
    shape.computeVertexNormals();
    this.mesh = new InstancedMesh(shape, ground as Material, 6);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }

  /** `high` is 0 to 1. The wheels stand where `hubs` says, on ground that `floor` knows. */
  pile(
    hubs: readonly Spot[],
    turn: number,
    high: number,
    scale: number,
    floor: (x: number, z: number) => number,
  ) {
    this.mesh.visible = high > 0.02;
    if (!this.mesh.visible) return;
    TURN.setFromAxisAngle(UP, turn);
    SIZE.set(scale, scale * high, scale);
    hubs.forEach(([x, , z], i) => {
      this.mesh.setMatrixAt(i, PLACE.compose(AT.set(x, floor(x, z), z), TURN, SIZE));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
const UP = new Vector3(0, 1, 0);
const AT = new Vector3();
const SIZE = new Vector3();
const TURN = new Quaternion();
const PLACE = new Matrix4();
