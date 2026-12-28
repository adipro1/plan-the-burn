import {
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Object3D,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';
import { LAND, WAYS } from '../../data/land.ts';
import type { Barrier } from './Barrier.ts';
import { type Level, addLevels } from './far.ts';
import { makeOutdoor, outdoor } from './outdoor.ts';
import { Kit } from './Kit.ts';
import { forklift } from './PlainBuildings.ts';
import { alsoCompile, contactMaterial, vehicleMaterial } from './Paint.ts';

interface Walker {
  readonly path: CatmullRomCurve3;
  readonly length: number;
  /** How far it has walked, m, and how fast it goes now: 0 stands, 1 walks. */
  gone: number;
  pace: number;
}
interface Driver {
  readonly model: Object3D;
  readonly path: CatmullRomCurve3;
  readonly length: number;
  /** When it sets off, s after the start of every round of the timetable. */
  readonly start: number;
  /** Where it is, m along its way, for every half second of its trip. */
  readonly trip: readonly number[];
  /** It brings parts, so it only comes when there is a hall. */
  readonly delivers: boolean;
  /** A trip that is not on the timetable: when it began, s. Null without one. */
  extra: number | null;
  /** After such a trip it waits until the next round of the timetable begins. */
  waits: boolean;
}

/**
 * Everybody on the road drives by one timetable with this round, s. So nobody ever catches up
 * with anybody else, however long the game runs.
 */
export const TIMETABLE = 170;
/** When each leaves in every round, s, and where the delivery stops: after how many metres, how long. */
export const DEPARTURES = {
  delivery: { start: -40, stop: [448, 24] },
  road: { start: 34 },
  back: { start: 8 },
} as const;
/** An ordered delivery begins just outside the picture, m along its way, and is in a hurry. */
const EXTRA = { from: 238, pace: 1.6 } as const;
/** Nobody comes closer to somebody who drives the same way, m. */
const APART = 22;
/** The forklift: m/s, and the rest at both ends of its way, s. */
const FORK = { speed: 2.4, rest: 3.4 } as const;
/** Everybody walks as fast as the others, so that nobody catches up with anybody, m/s. */
const WALK = 1.3;
/** How long and wide the vehicles are, m, and how far the middle of the forklift is from its own. */
export const SIZES = { truck: [10.4, 2.6], fork: [3.4, 1.3], forkAhead: 0.6 } as const;
/** So much room people want beside a vehicle, m, and so far they look ahead, s. */
const ROOM = 0.55;
const FORESEE = Array.from({ length: 15 }, (_, i) => i * 0.35);
/** What they do about it: go on, stop, or hurry. */
const PACES = [1, 0, 1.5] as const;
/** How fast it goes on the road and on the land, m/s. */
const ON_ROAD = 11;
const ON_LAND = 5;
const HALF = 0.5;

/** Works out a trip: slower in bends and on the land, a soft halt, a rest, and off again. */
export function tripOf(
  path: CatmullRomCurve3,
  stop?: readonly [at: number, seconds: number],
): number[] {
  const length = path.getLength();
  const [halt, rest] = stop ?? [Infinity, 0];
  const speedAt = (gone: number) => {
    const share = Math.min(1, gone / length);
    const here = path.getTangentAt(share);
    const next = path.getTangentAt(Math.min(1, share + 6 / length));
    const bend = here.angleTo(next) / 6;
    const inside = Math.abs(path.getPointAt(share).x) < 70 && path.getPointAt(share).z < 74;
    return Math.min(inside ? ON_LAND : ON_ROAD, Math.sqrt(1.1 / Math.max(bend, 1e-4)));
  };
  // The fastest that still allows to brake in time for everything ahead.
  const steps = Math.ceil(length);
  const most = Array.from({ length: steps + 1 }, (_, i) => speedAt(i));
  if (stop) most[Math.round(halt)] = 0.35;
  for (let i = steps - 1; i >= 0; i--)
    most[i] = Math.min(most[i] ?? 0, Math.sqrt((most[i + 1] ?? 0) ** 2 + 2 * 1.3));
  for (let i = 1; i <= steps; i++)
    most[i] = Math.min(most[i] ?? 0, Math.sqrt((most[i - 1] ?? 0) ** 2 + 2 * 0.9));
  const trip = [0];
  let gone = 0;
  let waited = false;
  while (gone < length) {
    if (!waited && gone >= halt - 0.5) {
      waited = true;
      for (let t = 0; t < rest; t += HALF) trip.push(gone);
    }
    gone = Math.min(length, gone + (most[Math.min(steps, Math.floor(gone))] ?? 1) * HALF);
    trip.push(gone);
  }
  return trip;
}

/** Everything lies a hair above the ground, so that the shadows do not flicker. */
const SHADOW_HEIGHT = 0.05;

/** What somebody wears: colours of jacket, trousers, skin and hair, and the extras. */
type Looks = readonly [
  jacket: number,
  trousers: number,
  skin: number,
  hair: number,
  extras: number,
];
const HAT = 1;
const VEST = 2;
const LONG_HAIR = 4;
const BAG = 8;
const LOOKS: readonly Looks[] = [
  [0xb9c4cc, 0x2c3440, 0xc98f6c, 0x2a1c12, BAG],
  [0x35608a, 0x3b3a38, 0x8a5a3c, 0x15100c, LONG_HAIR],
  [0xa8463a, 0x27303c, 0xd6a07e, 0x6b4423, LONG_HAIR | BAG],
  [0x34465c, 0x2b3a52, 0xc48a66, 0x23180f, HAT | VEST],
  [0x4a5058, 0x3a4658, 0x6d4630, 0x120d0a, HAT | VEST],
  [0x2f5272, 0x4a4438, 0xd3a383, 0x7a5a34, HAT | VEST | LONG_HAIR],
  [0xd8d2c2, 0x54504a, 0xb37a55, 0x1c1410, 0],
  [0x3d4a44, 0x2d3542, 0xc9936f, 0x3a2616, HAT | VEST],
  [0xdfe3e6, 0xdfe3e6, 0xc08864, 0x20160f, 0],
  [0x3a5878, 0x2c3645, 0x7c4f35, 0x120d0a, VEST],
  [0x6e8a78, 0x35332f, 0xd2a07c, 0x8a6236, LONG_HAIR],
  [0x8c6f9c, 0x2a313d, 0x9b6748, 0x17100b, BAG],
];
/** People who stand and work or talk: place, the way they look, and what their arms do. */
export const STANDING: readonly (readonly [x: number, z: number, turn: number, arms: 1 | 2])[] = [
  [42.5, -21.2, 0.1, 2],
  [36.0, -23.2, Math.PI, 2],
  [-37.2, 34.1, 0.5, 1],
  [-36.1, 33.3, 0.5 + Math.PI, 1],
];

/**
 * Bends the arms, legs, knees and elbows of a person. The models carry the limb and the kind of
 * each corner in place of a picture position; see `person` in `land/vehicles.py`.
 */
const PERSON_HEAD = /* glsl */ `
  attribute vec4 pose; // place in the stride, 0 walking 1 standing 2 working, open sky, height
  attribute vec4 jacketColor; // and the extras
  attribute vec3 trousersColor;
  attribute vec3 skinColor;
  attribute vec3 hairColor;
  varying float personSky;
  void turnAt(inout vec3 p, inout vec3 n, float y, float a) {
    float c = cos(a), s = sin(a);
    p.y -= y;
    p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    p.y += y;
    n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
  }
  float hipAngle(float t) { return 0.40 * cos(t) + 0.03; }
  float kneeAngle(float t) {
    t = mod(t, 6.2831853);
    float press = (t - 0.95) / 0.45;
    float swing = (t - 4.45) / 0.72;
    return 0.09 + 0.17 * exp(-press * press) + 0.95 * exp(-swing * swing);
  }
  float reach(float t) { return 0.42 * cos(hipAngle(t)) + 0.48 * cos(hipAngle(t) - kneeAngle(t)); }
  bool has(float extras, float which) { return mod(floor(extras / which), 2.0) > 0.5; }`;
const personPose = (colored: boolean) => /* glsl */ `
  {
    int limb = int(uv.x + 0.5), kind = int(uv.y + 0.5);
    vec3 n = normal;
    // Whoever stops for a truck comes to rest softly, so the stride fades into standing.
    float still = clamp(pose.y, 0.0, 1.0);
    float t = pose.x + (limb == 2 || limb == 4 ? 3.14159265 : 0.0);
    if (limb == 1 || limb == 2) {
      float hip = hipAngle(t) * (1.0 - still), knee = mix(kneeAngle(t), 0.02, still);
      turnAt(transformed, n, 0.08, -(hip - knee) * 0.55 * smoothstep(0.13, 0.07, transformed.y));
      turnAt(transformed, n, 0.48, -knee * smoothstep(0.55, 0.41, position.y));
      turnAt(transformed, n, 0.90, hip);
    } else if (limb > 2) {
      bool busy = pose.y > 1.5, talks = pose.y > 0.5 && fract(pose.y) == 0.0;
      float arm = busy ? 0.55 + 0.05 * sin(pose.x * 1.7 + t) : mix(-0.42 * cos(t) - 0.04, 0.05, still);
      float elbow = busy ? 0.95 + 0.14 * sin(pose.x * 2.3 + t * 1.3) : mix(0.38 - 0.24 * cos(t), 0.25 + (limb == 3 && talks ? 1.25 : 0.0), still);
      turnAt(transformed, n, 1.12, elbow * smoothstep(1.19, 1.05, position.y));
      turnAt(transformed, n, 1.41, arm);
    }
    transformed.x += (1.0 - still) * transformed.z * 0.16 * cos(pose.x) * smoothstep(0.95, 1.4, position.y);
    transformed.x += (1.0 - still) * (position.y - 0.9) * 0.035 * float(position.y > 0.9);
    transformed.y -= (1.0 - still) * (0.90 - max(reach(pose.x), reach(pose.x + 3.14159265)));
    if (pose.y > 0.999) transformed.x += 0.012 * sin(pose.x * 0.6) * position.y;
    if ((kind == 5 && !has(jacketColor.a, 1.0)) || (kind == 6 && !has(jacketColor.a, 2.0)) ||
        (kind == 7 && !has(jacketColor.a, 4.0)) || (kind == 8 && !has(jacketColor.a, 8.0)))
      transformed = vec3(0.0, 1.2, 0.0);
    transformed *= pose.w;
    personSky = pose.z;
    ${
      colored
        ? `if (kind == 1) vColor.rgb *= jacketColor.rgb;
    if (kind == 2) vColor.rgb *= trousersColor;
    if (kind == 3) vColor.rgb *= skinColor;
    if (kind == 4 || kind == 7) vColor.rgb *= hairColor;
    vNormal = normalize(normalMatrix * mat3(instanceMatrix) * n);`
        : ''
    }
  }`;

/** A place on the land that a vehicle takes. */
export interface Taken {
  readonly x: number;
  readonly z: number;
  /** Cosine and sine of its direction. */
  readonly c: number;
  readonly s: number;
  readonly long: number;
  readonly wide: number;
}

/** Whether one of these vehicles is, or nearly is, at this place. */
const inWay = (x: number, z: number, then: readonly Taken[]) =>
  then.some((one) => {
    const [dx, dz] = [x - one.x, z - one.z];
    return (
      Math.abs(dx * one.c - dz * one.s) < one.long / 2 + ROOM &&
      Math.abs(dx * one.s + dz * one.c) < one.wide / 2 + ROOM
    );
  });
const heightOf = (i: number) => 0.95 + ((i * 0.37) % 1) * 0.09;
const both = (hall: boolean, office: boolean) => hall && office;
const inHall = (hall: boolean) => hall;
const atOffice = (_: boolean, office: boolean) => office;

const way = (points: readonly (readonly [number, number])[], closed: boolean) =>
  new CatmullRomCurve3(
    points.map(([x, z]) => new Vector3(x, LAND.level + 0.03, z)),
    closed,
    'centripetal',
  );

/** How much sky somebody sees: little inside the hall. */
const underRoof = (x: number, z: number) => {
  const inside = Math.abs(x - LAND.hall[0]) < 11 ? LAND.hall[1] + 15 - z : 0;
  return 1 - 0.8 * Math.min(1, Math.max(0, inside / 6));
};

/** People and trucks. Their shadows are flat copies, so the big shadow picture can stay as it is. */
export class Movers {
  readonly group = new Group();
  readonly #walkers: Walker[] = [];
  readonly #drivers: Driver[] = [];
  readonly #people: InstancedMesh;
  readonly #peopleShadow: InstancedMesh;
  readonly #pose: InstancedBufferAttribute;
  readonly #contact: InstancedMesh;
  /** The people in full, and simpler for a camera that sees the whole land. */
  readonly #levels: (readonly [BufferGeometry, readonly Level[]])[] = [];
  readonly #barrier: Barrier | null;
  /** Vehicles, for whoever looks after their detail. */
  readonly vehicles: Mesh[] = [];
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
  readonly #shadeMaterials: Material[];
  readonly #shadows: { from: Object3D; shadow: Object3D }[] = [];

  constructor(
    models: Object3D,
    car: { shape: BufferGeometry | undefined; paint: Material } | null,
    barrier: Barrier | null = null,
  ) {
    this.#barrier = barrier;
    const find = (name: string) => {
      const found = models.getObjectByName(name.replace(/ /g, '_')) ?? models.getObjectByName(name);
      if (!(found instanceof Mesh)) throw new Error(`No model called ${name}.`);
      return found as Mesh;
    };
    // People.
    const walk = way(WAYS.walk, true);
    const hall = way(WAYS.hall, true);
    const yard = way(WAYS.yard, true);
    const ways = [walk, walk, walk, hall, hall, yard, walk, yard];
    ways.forEach((path, i) => {
      // They begin evenly along their way.
      const [before, all] = [
        ways.slice(0, i).filter((one) => one === path).length,
        ways.filter((one) => one === path).length,
      ];
      const length = path.getLength();
      const gone = ((before + 0.3) / all) * length;
      this.#walkers.push({ path, length, gone, pace: 1 });
    });
    const count = this.#walkers.length + STANDING.length;
    const people = alsoCompile(
      makeOutdoor(new MeshLambertMaterial({ vertexColors: true }), {
        onGround: true,
        vertexHead: PERSON_HEAD,
        vertex: personPose(true),
        head: 'varying float personSky;',
        color: 'openSky = personSky; lampLight.x += (1.0 - personSky) * 0.9;',
      }),
      'person',
      () => undefined,
    );
    const shade = alsoCompile(this.#shadowMaterial.clone(), 'person shade', (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${PERSON_HEAD}\nvoid main() {`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${personPose(false)}`);
    });
    this.#shadeMaterials = [this.#shadowMaterial, shade];
    const color = new Color();
    const looks = {
      jacketColor: new InstancedBufferAttribute(new Float32Array(count * 4), 4),
      trousersColor: new InstancedBufferAttribute(new Float32Array(count * 3), 3),
      skinColor: new InstancedBufferAttribute(new Float32Array(count * 3), 3),
      hairColor: new InstancedBufferAttribute(new Float32Array(count * 3), 3),
    };
    this.#pose = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.#pose.setUsage(DynamicDrawUsage);
    for (let i = 0; i < count; i++) {
      const [jacket, trousers, skin, hair, extras] = LOOKS[i % LOOKS.length] as Looks;
      color.set(jacket).toArray(looks.jacketColor.array, i * 4);
      looks.jacketColor.setW(i, extras);
      color.set(trousers).toArray(looks.trousersColor.array, i * 3);
      color.set(skin).toArray(looks.skinColor.array, i * 3);
      color.set(hair).toArray(looks.hairColor.array, i * 3);
      // Nobody is as tall as the next.
      this.#pose.setXYZW(i, 0, 0, 1, heightOf(i));
    }
    const crowd = (name: string, material: Material) => {
      const geometry = find(name).geometry.clone();
      for (const [key, value] of Object.entries(looks)) geometry.setAttribute(key, value);
      geometry.setAttribute('pose', this.#pose);
      this.#levels.push([geometry, addLevels(geometry, [0.05], true)]);
      const mesh = new InstancedMesh(geometry, material, count);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    this.#people = crowd('person', people);
    this.#people.receiveShadow = true;
    this.#peopleShadow = crowd('shade person', shade);
    this.#peopleShadow.matrixAutoUpdate = false;
    STANDING.forEach(([x, z, turn, arms], k) => {
      const i = this.#walkers.length + k;
      TURN.setFromAxisAngle(UP, turn);
      MATRIX.compose(POINT.set(x, LAND.level + 0.06, z), TURN, ONE);
      this.#people.setMatrixAt(i, MATRIX);
      this.#peopleShadow.setMatrixAt(i, MATRIX);
      this.#pose.setY(i, arms);
      this.#pose.setZ(i, underRoof(x, z));
    });
    // Trucks.
    const { geometry } = find('truck');
    const { geometry: plainShape } = find('shade truck');
    const material = vehicleMaterial(true);
    const add = (
      points: readonly (readonly [number, number])[],
      start: number,
      stop?: readonly [number, number],
      own: { shape: BufferGeometry; paint: Material } | null = null,
    ) => {
      const path = way(points, false);
      path.arcLengthDivisions = 800;
      path.updateArcLengths();
      const model = new Mesh((own?.shape ?? geometry).clone(), own?.paint ?? material);
      this.vehicles.push(model);
      model.receiveShadow = true;
      const shadow = new Mesh(own?.shape ?? plainShape, this.#shadowMaterial);
      shadow.matrixAutoUpdate = false;
      this.group.add(model, shadow);
      this.#shadows.push({ from: model, shadow });
      const trip = tripOf(path, stop);
      this.#drivers.push({
        model,
        path,
        length: path.getLength(),
        start,
        trip,
        delivers: stop !== undefined,
        extra: null,
        waits: false,
      });
    };
    const { delivery, road, back } = DEPARTURES;
    add(WAYS.delivery, delivery.start, delivery.stop);
    add(
      WAYS.road,
      road.start,
      undefined,
      car?.shape ? { shape: car.shape, paint: car.paint } : null,
    );
    add(WAYS.back, back.start);
    if (barrier) {
      this.group.add(barrier.group);
      for (const part of barrier.parts) {
        const shadow = new Mesh(part.geometry, this.#shadowMaterial);
        shadow.matrixAutoUpdate = false;
        this.group.add(shadow);
        this.#shadows.push({ from: part, shadow });
      }
    }
    // The soft dark patch below everybody and below the trucks.
    const patch = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.#contact = new InstancedMesh(patch, contactMaterial(), count + this.#drivers.length + 1);
    this.#contact.frustumCulled = false;
    this.#fork.castShadow = false;
    this.group.add(this.#contact, this.#fork);
    STANDING.forEach(([x, z], k) => {
      this.#patch(this.#walkers.length + k, x, z, 0, 0.75, 0.75);
    });
  }

  /** Carries boxes into the hall while people build there. */
  readonly #fork = forklift(new Kit(), 0, 0, 0).mesh('forklift');
  #forked = 0;

  readonly #forkWay = way(WAYS.fork, false);
  readonly #forkLong = this.#forkWay.getLength();

  /** Where the forklift is some seconds from now: a rest, there, a rest, and backwards again. */
  #forkAt(later: number, at: Vector3): number {
    const { speed, rest } = FORK;
    const drive = this.#forkLong / speed;
    const t = (this.#forked + later) % (2 * (drive + rest));
    const along = t < drive ? t / drive : t < drive + rest ? 1 : 1 - (t - drive - rest) / drive;
    const share = Math.max(0, along);
    const gone = share * share * (3 - 2 * share);
    this.#forkWay.getPointAt(gone, at);
    const { x, z } = this.#forkWay.getTangentAt(gone, AHEAD);
    // Its fork is at the end that looks along minus x.
    return Math.atan2(z, -x);
  }

  #carry(seconds: number, on: boolean): void {
    this.#fork.visible = on && this.#delivers;
    const i = this.#walkers.length + STANDING.length + this.#drivers.length;
    if (!this.#fork.visible) {
      this.#patch(i, 0, 0, 0, 0, 0);
      return;
    }
    this.#forked += seconds;
    const turn = this.#forkAt(0, POINT);
    const { x, z } = POINT;
    this.#fork.position.set(x, LAND.level + 0.02, z);
    this.#fork.rotation.y = turn;
    this.#patch(i, x, z, turn, 4, 2.2);
  }

  /** For each of the next moments: the places that vehicles take then. */
  #foresee(time: number): Taken[][] {
    return FORESEE.map((later) => this.#takenAt(time, later));
  }

  #takenAt(time: number, later: number): Taken[] {
    const taken: Taken[] = [];
    const add = (at: Vector3, turn: number, [long, wide]: readonly [number, number]) =>
      taken.push({ x: at.x, z: at.z, c: Math.cos(turn), s: Math.sin(turn), long, wide });
    for (const d of this.#drivers) {
      if (!d.model.visible) continue;
      const gone = this.#goneOf(d, time + later);
      if (gone === null) continue;
      const share = Math.min(1, gone / d.length);
      d.path.getPointAt(share, POINT);
      // Those on the public road are nobody's business here.
      if (POINT.z > 70) continue;
      const { x, z } = d.path.getTangentAt(share, AHEAD);
      add(POINT, Math.atan2(-z, x), SIZES.truck);
    }
    if (!this.#fork.visible) return taken;
    const turn = this.#forkAt(later, POINT);
    POINT.x -= Math.cos(turn) * SIZES.forkAhead;
    POINT.z += Math.sin(turn) * SIZES.forkAhead;
    add(POINT, turn, SIZES.fork);
    return taken;
  }

  /** Everybody goes on, unless a vehicle or somebody else is in the way. */
  #walk(time: number, seconds: number): void {
    const taken = this.#foresee(time);
    const quiet = taken.every((then) => then.length === 0);
    /** How many moments go well for somebody who keeps this pace. */
    const goesWell = (w: Walker, pace: number) => {
      const first = taken.findIndex((then, k) => {
        if (then.length === 0) return false;
        const gone = w.gone + pace * WALK * (FORESEE[k] ?? 0);
        const { x, z } = w.path.getPointAt((gone / w.length) % 1, POINT);
        return inWay(x, z, then);
      });
      return first < 0 ? taken.length : first;
    };
    const places = this.#walkers.map((w) => {
      const share = (w.gone / w.length) % 1;
      const { x, z } = w.path.getPointAt(share, POINT);
      const ahead = w.path.getTangentAt(share, AHEAD);
      return { x, z, dx: ahead.x, dz: ahead.z };
    });
    this.#walkers.forEach((w, i) => {
      const me = places[i];
      if (!me || this.#here[i] === false) return;
      const queue = places.some((you, k) => {
        if (k === i || this.#here[k] === false) return false;
        const [x, z] = [you.x - me.x, you.z - me.z];
        const ahead = x * me.dx + z * me.dz;
        // Where two ways meet, both can have the other ahead. Then the first one goes.
        if (i < k && x * you.dx + z * you.dz < -0.1) return false;
        return ahead > 0.1 && Math.hypot(x, z) < 1.2 && you.dx * me.dx + you.dz * me.dz > 0.2;
      });
      let wanted: number = queue ? 0 : 1;
      if (!quiet && !(queue && goesWell(w, 0) === taken.length)) {
        const chances = PACES.map((pace) => goesWell(w, pace));
        wanted = PACES[chances.indexOf(Math.max(...chances))] ?? 0;
      }
      w.pace += Math.max(-3 * seconds, Math.min(3 * seconds, wanted - w.pace));
      w.gone += w.pace * WALK * seconds;
    });
  }

  /** For tests: where everybody and every vehicle is now. */
  get places(): {
    readonly people: readonly { x: number; z: number }[];
    readonly vehicles: readonly Taken[];
  } {
    const people = this.#walkers.flatMap((w, i) => {
      if (this.#here[i] === false) return [];
      const { x, z } = w.path.getPointAt((w.gone / w.length) % 1, POINT);
      return [{ x, z }];
    });
    const vehicles: Taken[] = [];
    for (const { model } of this.#drivers) {
      if (!model.visible) continue;
      const [c, s] = [Math.cos(model.rotation.y), Math.sin(model.rotation.y)];
      const [long, wide] = SIZES.truck;
      vehicles.push({ x: model.position.x, z: model.position.z, c, s, long, wide });
    }
    if (this.#fork.visible) {
      const turn = this.#fork.rotation.y;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const { x, z } = this.#fork.position;
      const [long, wide] = SIZES.fork;
      const { forkAhead: far } = SIZES;
      vehicles.push({ x: x - c * far, z: z + s * far, c, s, long, wide });
    }
    return { people, vehicles };
  }

  /** Somebody brings the parts that were ordered, unless a truck is on its way already. */
  deliver(): void {
    this.#wanted = true;
  }
  #wanted = false;

  #setOff(time: number): void {
    const d = this.#drivers.find(({ delivers }) => delivers);
    if (!d || !this.roadsOpen || !this.#delivers) return;
    if (d.model.visible || d.extra !== null) {
      this.#wanted = false;
      return;
    }
    const start = d.trip.findIndex((gone) => gone >= EXTRA.from);
    // It waits for a gap in the traffic.
    for (const other of this.#drivers) {
      if (other === d) continue;
      for (let k = start; k < d.trip.length; k += 4) {
        const here = d.trip[k] ?? 0;
        const later = time + ((k - start) * HALF) / EXTRA.pace;
        const there = other.trip[Math.floor(roundOf(later, other.start) / HALF)];
        if (there === undefined) continue;
        const [a, b] = [here / d.length, Math.min(1, there / other.length)];
        d.path.getPointAt(Math.min(1, a), POINT).sub(other.path.getPointAt(b, AHEAD));
        if (POINT.length() > APART) continue;
        const same = d.path
          .getTangentAt(Math.min(1, a), POINT)
          .dot(other.path.getTangentAt(b, AHEAD));
        if (same > 0.3) return;
      }
    }
    this.#wanted = false;
    d.extra = time - (start * HALF) / EXTRA.pace;
  }

  /** On launch day the roads are closed, so that no truck stands before the camera. */
  roadsOpen = true;

  #patch(i: number, x: number, z: number, turn: number, long: number, wide: number): void {
    TURN.setFromAxisAngle(UP, turn);
    MATRIX.compose(
      POINT.set(x, LAND.level + SHADOW_HEIGHT + 0.01, z),
      TURN,
      SIZE.set(long, 1, wide),
    );
    this.#contact.setMatrixAt(i, MATRIX);
  }

  /** Only people who have somewhere to go are there, and nobody delivers to an empty field. */
  show(hall: boolean, office: boolean): void {
    // In the order in which they were made: between both, to the hall, to its yard.
    const goes = [both, both, both, inHall, inHall, inHall, both, inHall];
    this.#here = [...goes, inHall, inHall, atOffice, atOffice].map((rule) => rule(hall, office));
    STANDING.forEach(([x, z], k) => {
      const i = this.#walkers.length + k;
      const size = this.#here[i] ? 1 : 0;
      this.#pose.setW(i, size * heightOf(i));
      this.#patch(i, x, z, 0, 0.75 * size, 0.75 * size);
    });
    this.#walkers.forEach((_, i) => this.#pose.setW(i, this.#here[i] ? heightOf(i) : 0));
    this.#delivers = hall;
  }
  #here: boolean[] = [];
  #delivers = true;

  /** `seconds` have gone by. `building` says whether people work in the hall. */
  update(time: number, eye: Vector3, seconds = 0, building = false): void {
    if (this.#wanted && Math.floor(time) !== Math.floor(time - seconds)) this.#setOff(time);
    this.#carry(seconds, building);
    const far = Math.hypot(eye.x, eye.y - LAND.level, eye.z) > 150 ? 1 : 0;
    for (const [geometry, levels] of this.#levels) {
      const { from, count } = levels[far] ?? { from: 0, count: Infinity };
      if (geometry.drawRange.start !== from) geometry.setDrawRange(from, count);
    }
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
    const opacity = outdoor.shade.value;
    for (const material of this.#shadeMaterials) material.opacity = opacity;

    this.#walk(time, seconds);
    this.#walkers.forEach((w, i) => {
      const { gone } = w;
      const at = w.path.getPointAt((gone / w.length) % 1, POINT);
      const ahead = w.path.getTangentAt((gone / w.length) % 1, AHEAD);
      TURN.setFromAxisAngle(UP, Math.atan2(-ahead.z, ahead.x));
      BASE.compose(at, TURN, ONE);
      this.#people.setMatrixAt(i, BASE);
      this.#peopleShadow.setMatrixAt(i, BASE);
      // One turn of the stride is two steps, 1.45 m together.
      this.#pose.setX(i, (gone * 4.33) % (Math.PI * 2));
      this.#pose.setY(i, Math.max(0, Math.min(0.99, 1 - w.pace)));
      this.#pose.setZ(i, underRoof(at.x, at.z));
      const size = this.#here[i] === false ? 0 : 0.75;
      this.#patch(i, at.x, at.z, 0, size, size);
    });
    STANDING.forEach((_, k) => {
      this.#pose.setX(this.#walkers.length + k, time + k * 2.1);
    });
    this.#pose.needsUpdate = true;
    this.#people.instanceMatrix.needsUpdate = true;
    this.#peopleShadow.instanceMatrix.needsUpdate = true;
    this.#peopleShadow.matrix.copy(this.#flat);
    this.#peopleShadow.matrixWorldNeedsUpdate = true;
    this.#drivers.forEach((d, k) => {
      this.#drive(d, time);
      const { x, z } = d.model.position;
      const size = d.model.visible ? 1 : 0;
      const i = this.#walkers.length + STANDING.length + k;
      this.#patch(i, x, z, d.model.rotation.y, 10.4 * size, 4.4 * size);
    });
    this.#contact.instanceMatrix.needsUpdate = true;
    this.#barrier?.update(this.#arrives(time), seconds);
    for (const { from, shadow } of this.#shadows) {
      from.updateMatrixWorld();
      shadow.matrix.multiplyMatrices(this.#flat, from.matrixWorld);
      shadow.matrixWorldNeedsUpdate = true;
      shadow.visible = from.visible;
    }
  }

  /** Whether somebody drives in now or in a moment. */
  #arrives(time: number): boolean {
    return [0, 1.5, 3].some((later) =>
      this.#drivers.some((d) => {
        const gone = d.model.visible ? this.#goneOf(d, time + later) : null;
        if (gone === null || gone > d.length / 2) return false;
        const { x, z } = d.path.getPointAt(gone / d.length, POINT);
        return Math.abs(x) < 4 && Math.abs(z - 63) < 8;
      }),
    );
  }

  /** How far a vehicle has come at a time, m, or null while it is not on its way. */
  #goneOf(d: Driver, time: number): number | null {
    const k =
      (d.extra === null ? roundOf(time, d.start) : Math.max(0, time - d.extra) * EXTRA.pace) / HALF;
    const [from, to] = [d.trip[Math.floor(k)], d.trip[Math.floor(k) + 1]];
    return from === undefined || to === undefined ? null : from + (to - from) * (k % 1);
  }

  #drive(d: Driver, time: number): void {
    const t = roundOf(time, d.start);
    if (d.waits && t < 1) d.waits = false;
    const k = (d.extra === null ? t : Math.max(0, time - d.extra) * EXTRA.pace) / HALF;
    if (d.extra !== null && k >= d.trip.length - 1) {
      d.extra = null;
      d.waits = true;
    }
    const gone = this.#goneOf(d, time);
    d.model.visible =
      gone !== null && !d.waits && this.roadsOpen && (!d.delivers || this.#delivers);
    if (!d.model.visible || gone === null) return;
    const share = Math.min(1, gone / d.length);
    d.model.position.copy(d.path.getPointAt(share, POINT));
    const ahead = d.path.getTangentAt(share, AHEAD);
    d.model.rotation.y = Math.atan2(-ahead.z, ahead.x);
  }
}

/** How far this round of the timetable is for somebody who sets off at `start`, s. */
const roundOf = (time: number, start: number) =>
  (((time - start) % TIMETABLE) + TIMETABLE) % TIMETABLE;

const POINT = new Vector3();
const AHEAD = new Vector3();
const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const TURN = new Quaternion();
const BASE = new Matrix4();
const MATRIX = new Matrix4();
const SIZE = new Vector3();
