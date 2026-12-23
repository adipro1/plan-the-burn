import {
  CatmullRomCurve3,
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Object3D,
  Quaternion,
  Vector3,
} from 'three';
import { LAND, WAYS } from '../../data/land.ts';
import { makeOutdoor, outdoor } from './outdoor.ts';

interface Walker {
  readonly path: CatmullRomCurve3;
  readonly length: number;
  readonly speed: number;
  readonly start: number;
  readonly color: Color;
}
interface Driver {
  readonly model: Object3D;
  readonly path: CatmullRomCurve3;
  readonly length: number;
  readonly speed: number;
  readonly start: number;
  /** Metres along the way where it stops, and for how long, s. */
  readonly stop?: readonly [at: number, seconds: number];
}

const JACKETS = [0xd9d6cc, 0x2f5f8a, 0xe0832b, 0xd9d6cc, 0x7a2f2f, 0xe0b52b, 0x3b4148, 0x2f5f8a];
const HIP = 0.86;
const SHOULDER = 1.38;
/** Everything lies a hair above the ground, so that the shadows do not flicker. */
const SHADOW_HEIGHT = 0.05;

const way = (points: readonly (readonly [number, number])[], closed: boolean) =>
  new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, LAND.level + 0.03, z)),
    closed,
    'centripetal',
  );

/** People and trucks. Their shadows are flat copies, so the big shadow picture can stay as it is. */
export class Movers {
  readonly group = new Group();
  readonly #walkers: Walker[] = [];
  readonly #drivers: Driver[] = [];
  readonly #limbs: { mesh: InstancedMesh; shadow: InstancedMesh; part: string }[] = [];
  readonly #flat = new Matrix4();
  readonly #shadowMaterial = new MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  readonly #shadows: { from: Object3D; shadow: Object3D }[] = [];

  constructor(models: Object3D) {
    const material = makeOutdoor(new MeshLambertMaterial({ vertexColors: true }), {
      onGround: true,
    });
    const find = (name: string) => {
      const found = models.getObjectByName(name.replace(/ /g, '_')) ?? models.getObjectByName(name);
      if (!(found instanceof Mesh)) throw new Error(`No model called ${name}.`);
      return found as Mesh;
    };
    // People.
    const walk = way(WAYS.walk, true);
    const hall = way(WAYS.hall, true);
    const yard = way(WAYS.yard, true);
    [walk, walk, walk, hall, hall, yard, walk, yard].forEach((path, i) => {
      this.#walkers.push({
        path,
        length: path.getLength(),
        speed: 1.15 + ((i * 0.37) % 0.4),
        start: (i * 0.618) % 1,
        color: new Color(JACKETS[i % JACKETS.length]),
      });
    });
    const count = this.#walkers.length;
    const people = makeOutdoor(new MeshLambertMaterial({ vertexColors: true }), { onGround: true });
    for (const part of ['body', 'leg -1', 'leg 1', 'arm -1', 'arm 1']) {
      const { geometry } = find(`person ${part}`);
      const mesh = new InstancedMesh(geometry, people, count);
      const shadow = new InstancedMesh(geometry, this.#shadowMaterial, count);
      mesh.frustumCulled = shadow.frustumCulled = false;
      this.#walkers.forEach((w, i) => {
        mesh.setColorAt(i, part.startsWith('leg') ? new Color(1, 1, 1) : w.color);
        shadow.setColorAt(i, new Color(0, 0, 0));
      });
      shadow.matrixAutoUpdate = false;
      this.#limbs.push({ mesh, shadow, part });
      this.group.add(mesh, shadow);
    }
    // Trucks.
    const { geometry } = find('truck');
    const add = (
      points: readonly (readonly [number, number])[],
      speed: number,
      start: number,
      back = false,
      stop?: readonly [number, number],
    ) => {
      const path = way(back ? points.toReversed() : points, false);
      const model = new Mesh(geometry, material);
      const shadow = new Mesh(geometry, this.#shadowMaterial);
      shadow.matrixAutoUpdate = false;
      this.group.add(model, shadow);
      this.#shadows.push({ from: model, shadow });
      const length = path.getLength();
      path.arcLengthDivisions = 800;
      path.updateArcLengths();
      this.#drivers.push({ model, path, length, speed, start, ...(stop && { stop }) });
    };
    add(WAYS.delivery, 6.5, 0.24, false, [497, 24]);
    add(WAYS.road, 15, 0.1);
    add(WAYS.road, 13, 0.7, true);
  }

  /** On launch day the roads are closed, so that no truck stands before the camera. */
  roadsOpen = true;

  update(time: number): void {
    // Everything on the shadow is pushed down along the sunlight, onto the ground.
    const sun = outdoor.sun.value;
    const up = Math.max(sun.y, 0.06);
    const ground = LAND.level + SHADOW_HEIGHT;
    this.#flat.set(
      1,
      -sun.x / up,
      0,
      (ground * sun.x) / up,
      0,
      0,
      0,
      ground,
      0,
      -sun.z / up,
      1,
      (ground * sun.z) / up,
      0,
      0,
      0,
      1,
    );
    this.#shadowMaterial.opacity = 0.5 * Math.min(1, Math.max(0, (sun.y - 0.02) / 0.1));

    this.#walkers.forEach((w, i) => {
      const gone = w.start * w.length + time * w.speed;
      const at = w.path.getPointAt((gone / w.length) % 1, POINT);
      const ahead = w.path.getTangentAt((gone / w.length) % 1, AHEAD);
      TURN.setFromAxisAngle(UP, Math.atan2(-ahead.z, ahead.x));
      const stride = gone * 4.1;
      BASE.compose(at.setY(at.y + 0.03 * Math.abs(Math.cos(stride))), TURN, ONE);
      for (const { mesh, shadow, part } of this.#limbs) {
        MATRIX.copy(BASE);
        if (part !== 'body') {
          const side = part.endsWith('-1') ? 1 : -1;
          const leg = part.startsWith('leg');
          const pivot = leg ? HIP : SHOULDER;
          const swing = Math.sin(stride) * side * (leg ? 0.5 : -0.4);
          MATRIX.multiply(LIMB.makeTranslation(0, pivot, 0))
            .multiply(LIMB.makeRotationZ(swing))
            .multiply(LIMB.makeTranslation(0, -pivot, 0));
        }
        mesh.setMatrixAt(i, MATRIX);
        shadow.setMatrixAt(i, MATRIX);
      }
    });
    for (const { mesh, shadow } of this.#limbs) {
      mesh.instanceMatrix.needsUpdate = shadow.instanceMatrix.needsUpdate = true;
      shadow.matrix.copy(this.#flat);
      shadow.matrixWorldNeedsUpdate = true;
    }
    for (const d of this.#drivers) this.#drive(d, time);
    for (const { from, shadow } of this.#shadows) {
      from.updateMatrixWorld();
      shadow.matrix.multiplyMatrices(this.#flat, from.matrixWorld);
      shadow.matrixWorldNeedsUpdate = true;
      shadow.visible = from.visible;
    }
  }

  #drive(d: Driver, time: number): void {
    const wait = d.stop?.[1] ?? 0;
    const pause = 14;
    const whole = d.length / d.speed + wait + pause;
    let t = (time + d.start * whole) % whole;
    let gone = t * d.speed;
    if (d.stop && gone > d.stop[0]) {
      t -= d.stop[0] / d.speed;
      gone = d.stop[0] + Math.max(0, t - wait) * d.speed;
      // It rolls to a halt and starts again softly.
      if (t < wait) gone = d.stop[0];
    }
    d.model.visible = gone < d.length && this.roadsOpen;
    if (!d.model.visible) return;
    const share = Math.min(1, gone / d.length);
    d.model.position.copy(d.path.getPointAt(share, POINT));
    const ahead = d.path.getTangentAt(share, AHEAD);
    d.model.rotation.y = Math.atan2(-ahead.z, ahead.x);
  }
}

const POINT = new Vector3();
const AHEAD = new Vector3();
const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const TURN = new Quaternion();
const BASE = new Matrix4();
const MATRIX = new Matrix4();
const LIMB = new Matrix4();
