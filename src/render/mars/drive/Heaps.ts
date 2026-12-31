import {
  DynamicDrawUsage,
  InstancedMesh,
  type Material,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';
import { smooth } from '../voyage/Reel.ts';
import type { Spot } from '../../rocket/Shape.ts';

/**
 * The same ground, but fresh from below, where no pale dust lies: as dark as the bed of the tracks.
 * Without that the heaps shine like flour.
 */
function dugUp(ground: Material): Material {
  const dug = ground.clone();
  dug.onBeforeCompile = (shader, gl) => {
    ground.onBeforeCompile(shader, gl);
    shader.fragmentShader = shader.fragmentShader.replace(
      'diffuseColor.rgb = soil',
      'soil *= vec3(0.66, 0.6, 0.57);\ndiffuseColor.rgb = soil',
    );
  };
  dug.customProgramCacheKey = () => `${ground.customProgramCacheKey()} dug up`;
  return dug;
}

/** The sand that a digging wheel throws up around itself. It is made of the ground itself. */
export class Heaps {
  readonly mesh: InstancedMesh<PlaneGeometry>;

  constructor(ground: Material) {
    const shape = new PlaneGeometry(1.5, 1.15, 30, 24).rotateX(-Math.PI / 2);
    const place = shape.getAttribute('position');
    for (let i = 0; i < place.count; i++) {
      const [x, z] = [place.getX(i), place.getZ(i)];
      // A ring around the wheel, higher behind it, where the sand flies to.
      const far = Math.hypot(x / 0.4, z / 0.32);
      const bumps =
        1 +
        0.3 * Math.sin(x * 11 + z * 5) * Math.sin(z * 13 - x * 4) +
        0.16 * Math.sin(x * 27 - z * 9) * Math.sin(z * 31 + x * 6);
      const ring =
        Math.exp(-(((far - 1) / 0.44) ** 2)) * (1 + 0.55 * Math.max(-1, Math.min(1, -x / 0.4)));
      const edge = Math.min(1, (0.75 - Math.abs(x)) / 0.2, (0.575 - Math.abs(z)) / 0.16);
      place.setY(
        i,
        0.095 * ring * bumps * Math.max(0, edge) - 0.012 - 0.04 * smooth(0.45, 0.05, ring),
      );
    }
    shape.computeVertexNormals();
    this.mesh = new InstancedMesh(shape, dugUp(ground), 6);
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
    (this.mesh.material as Material).dispose();
    this.mesh.dispose();
  }
}
const UP = new Vector3(0, 1, 0);
const AT = new Vector3();
const SIZE = new Vector3();
const TURN = new Quaternion();
const PLACE = new Matrix4();
