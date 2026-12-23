import {
  BoxGeometry,
  type BufferAttribute,
  type BufferGeometry,
  CylinderGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { alsoCompile } from './Paint.ts';
import { makeOutdoor, outdoor } from './outdoor.ts';

/** What somebody does. The numbers are the ones in the shader. */
export const ACTS = {
  stand: 0,
  talk: 1,
  lie: 2,
  sit: 3,
  work: 4,
  film: 5,
  point: 6,
  dance: 7,
  jump: 8,
  wave: 9,
  despair: 10,
  mourn: 11,
  scope: 12,
} as const;
export type Act = keyof typeof ACTS;

export interface Somebody {
  readonly at: readonly [x: number, y: number, z: number];
  /** 0 looks east, a quarter turn north. */
  readonly turn: number;
  /** Guests choose what they do by the mood of the day. */
  readonly act: Act | 'guest';
  /** Children are smaller. */
  readonly size?: number;
}

const LIMB = { body: 0, leftLeg: 1, rightLeg: 2, leftArm: 3, rightArm: 4, head: 5 } as const;
const PAINT = { jacket: 1, trousers: 2, skin: 3, hair: 4, shoes: 5, phone: 6 } as const;

/** A round limb without its ends. */
const rod = (top: number, low: number, y0: number, y1: number, z: number, sides = 6) =>
  new CylinderGeometry(top, low, y1 - y0, sides, 1, true).translate(0, (y0 + y1) / 2, z);

/** A person from few triangles. Each corner knows its limb and its paint. Looks along x. */
function person(): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const add = (shape: BufferGeometry, limb: number, paint: number, lower = false) => {
    const plain = shape.index ? shape.toNonIndexed() : shape;
    const uv = plain.getAttribute('uv') as BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, limb + (lower ? 10 : 0), paint);
    parts.push(plain);
  };
  for (const [limb, z] of [
    [LIMB.leftLeg, -0.095],
    [LIMB.rightLeg, 0.095],
  ] as const) {
    add(rod(0.095, 0.07, 0.46, 0.95, z), limb, PAINT.trousers);
    add(rod(0.07, 0.05, 0.06, 0.48, z), limb, PAINT.trousers, true);
    add(new BoxGeometry(0.25, 0.09, 0.1).translate(0.05, 0.045, z), limb, PAINT.shoes, true);
  }
  const torso = [
    [0.128, 0.86],
    [0.132, 1.0],
    [0.165, 1.22],
    [0.172, 1.34],
    [0.14, 1.42],
    [0.06, 1.475],
  ].map(([r, y]) => new Vector2(r, y));
  add(new LatheGeometry(torso, 9).scale(0.68, 1, 1.08), LIMB.body, PAINT.jacket);
  add(rod(0.05, 0.055, 1.44, 1.56, 0, 6), LIMB.body, PAINT.skin);
  for (const [limb, z] of [
    [LIMB.leftArm, -0.205],
    [LIMB.rightArm, 0.205],
  ] as const) {
    add(rod(0.05, 0.043, 1.1, 1.39, z), limb, PAINT.jacket);
    add(new SphereGeometry(0.056, 6, 4).translate(0, 1.385, z), limb, PAINT.jacket);
    add(rod(0.044, 0.03, 0.86, 1.13, z), limb, PAINT.jacket, true);
    add(
      new SphereGeometry(0.043, 5, 4).scale(0.9, 1.35, 0.7).translate(0, 0.82, z),
      limb,
      PAINT.skin,
      true,
    );
  }
  add(
    new BoxGeometry(0.02, 0.145, 0.07).translate(0.03, 0.73, 0.205),
    LIMB.rightArm,
    PAINT.phone,
    true,
  );
  add(
    new SphereGeometry(0.108, 8, 6).scale(1, 1.18, 0.88).translate(0.015, 1.63, 0),
    LIMB.head,
    PAINT.skin,
  );
  add(
    new SphereGeometry(0.122, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.52)
      .rotateZ(0.35)
      .scale(1, 1.12, 0.94)
      .translate(-0.012, 1.645, 0),
    LIMB.head,
    PAINT.hair,
  );
  return mergeGeometries(parts);
}

/** Bends everybody. `act` says how, and people change from one act to the next one by one. */
const HEAD = /* glsl */ `
  attribute vec4 who; // a number of their own, what they do, how tall, and which way they leave
  uniform float lifeTime;
  uniform vec4 crowd; // mood now, mood before, seconds since it changed, how far everybody has left
  struct Pose { vec2 hip; vec2 knee; vec2 arm; vec2 elbow; vec2 side; float lean; float nod; float up; };
  float dice(float n) { return fract(sin(who.x * 91.7 + n * 37.3) * 4375.5); }
  Pose standing() {
    float sway = 0.03 * sin(lifeTime * 0.9 + who.x * 40.0);
    return Pose(vec2(0.0), vec2(0.03), vec2(0.06 + sway), vec2(0.25), vec2(0.03), sway * 0.4, 0.0, 0.0);
  }
  Pose poseOf(float act) {
    Pose p = standing();
    float t = lifeTime + who.x * 50.0;
    if (act < 0.5) {
      if (dice(3.0) > 0.6) { p.arm = vec2(0.35); p.elbow = vec2(1.75, 1.9); p.side = vec2(-0.12); }
      p.nod = 0.12 * sin(t * 0.37);
    } else if (act < 1.5) {
      p.arm = vec2(0.3 + 0.25 * sin(t * 2.1), 0.1); p.elbow = vec2(1.3 + 0.4 * sin(t * 2.7), 0.3);
      p.nod = 0.1 * sin(t * 1.9);
    } else if (act < 2.5) {
      p.hip = vec2(1.45, 1.6); p.knee = vec2(0.45, 1.2); p.up = -0.80; p.lean = -0.25;
      p.arm = vec2(-0.55, 0.5); p.elbow = vec2(0.1, 0.9); p.nod = 0.2;
    } else if (act < 3.5) {
      p.hip = vec2(1.5); p.knee = vec2(1.5, 1.42); p.up = -0.44; p.lean = 0.05;
      p.arm = vec2(0.5, 0.45 + 0.35 * max(0.0, sin(t * 0.6))); p.elbow = vec2(1.0, 1.1 + 0.9 * max(0.0, sin(t * 0.6)));
    } else if (act < 4.5) {
      p.arm = vec2(0.75, 0.85) + 0.12 * sin(t * vec2(2.3, 2.9)); p.elbow = vec2(0.9, 0.7) + 0.2 * sin(t * vec2(3.1, 2.2));
      p.lean = 0.12; p.nod = -0.25;
    } else if (act < 5.5) {
      p.arm = vec2(1.45, 2.05); p.elbow = vec2(1.1, 0.75); p.side = vec2(-0.25, 0.05); p.lean = -0.05;
      if (dice(7.0) > 0.45) { p.arm.x = 0.1; p.elbow.x = 0.3; p.side.x = 0.08; }
    } else if (act < 6.5) {
      p.arm = vec2(0.1, 1.75 + 0.05 * sin(t * 1.3)); p.elbow = vec2(0.3, 0.08);
    } else if (act < 7.5) {
      float beat = t * 7.0;
      p.hip = 0.28 * vec2(sin(beat), -sin(beat)); p.knee = 0.35 + 0.3 * vec2(sin(beat), -sin(beat));
      p.arm = vec2(1.6 + 0.9 * sin(beat * 0.5), 1.6 - 0.9 * sin(beat * 0.5)); p.elbow = vec2(0.9);
      p.side = vec2(0.5, 0.5); p.lean = 0.08 * sin(beat); p.up = 0.06 * abs(sin(beat)) - 0.03;
    } else if (act < 8.5) {
      float beat = t * (5.2 + dice(5.0) * 2.0), high = max(0.0, sin(beat));
      p.up = 0.38 * high; p.knee = vec2(0.1 + 0.5 * (1.0 - high)); p.hip = vec2(0.05 + 0.22 * (1.0 - high));
      if (high <= 0.0) p.up = -0.05;
      p.arm = vec2(2.8 + 0.2 * sin(beat), 2.9 - 0.2 * sin(beat)); p.elbow = vec2(0.2); p.side = vec2(0.35);
    } else if (act < 9.5) {
      p.arm = vec2(0.1, 2.85); p.elbow = vec2(0.3, 0.35 + 0.1 * sin(t * 8.0)); p.side = vec2(0.08, 0.15 + 0.4 * sin(t * 8.0));
    } else if (act < 10.5) {
      p.arm = vec2(1.9, 1.85); p.elbow = vec2(2.45); p.side = vec2(0.3); p.lean = 0.12 + 0.03 * sin(t); p.nod = -0.3;
    } else if (act < 11.5) {
      p.arm = vec2(0.22, 0.24); p.elbow = vec2(0.55); p.side = vec2(-0.2); p.lean = 0.06; p.nod = -0.55;
    } else {
      p.hip = vec2(0.05); p.lean = 0.5; p.arm = vec2(0.6); p.elbow = vec2(1.2); p.nod = 0.35;
    }
    return p;
  }
  float guestAct(float mood) {
    float d = dice(1.0);
    if (mood < 0.5) return d < 0.36 ? 0.0 : d < 0.56 ? 1.0 : d < 0.82 ? 2.0 : d < 0.92 ? 6.0 : 5.0;
    if (mood < 1.5) return d < 0.62 ? 5.0 : d < 0.76 ? 6.0 : d < 0.88 ? 9.0 : 0.0;
    if (mood < 2.5) return d < 0.55 ? 8.0 : d < 0.75 ? 9.0 : d < 0.9 ? 7.0 : 5.0;
    return d < 0.45 ? 10.0 : d < 0.85 ? 11.0 : 0.0;
  }
  Pose blend(Pose a, Pose b, float s) {
    return Pose(mix(a.hip, b.hip, s), mix(a.knee, b.knee, s), mix(a.arm, b.arm, s), mix(a.elbow, b.elbow, s),
      mix(a.side, b.side, s), mix(a.lean, b.lean, s), mix(a.nod, b.nod, s), mix(a.up, b.up, s));
  }
  // Turns around a joint that lies across the body.
  void bend(inout vec3 p, inout vec3 n, float y, float a) {
    float c = cos(a), s = sin(a);
    p.y -= y; p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); p.y += y;
    n.xy = vec2(c * n.x - s * n.y, s * n.x + c * n.y);
  }
  void spread(inout vec3 p, inout vec3 n, vec2 at, float a) {
    float c = cos(a), s = sin(a);
    p.zy -= at; p.zy = vec2(c * p.z - s * p.y, s * p.z + c * p.y); p.zy += at;
    n.zy = vec2(c * n.z - s * n.y, s * n.z + c * n.y);
  }
  vec3 posed(vec3 p, inout vec3 n, out float leaving) {
    float limb = mod(uv.x, 10.0);
    bool low = uv.x > 9.5;
    float act = who.y;
    leaving = 0.0;
    Pose pose;
    if (act > 50.0) {
      // People notice things one after the other.
      float s = smoothstep(0.0, 0.5, crowd.z - dice(2.0) * 1.6);
      pose = blend(poseOf(guestAct(crowd.y)), poseOf(guestAct(crowd.x)), s);
      leaving = clamp(crowd.w * 1.6 - dice(4.0) * 0.6, 0.0, 1.0);
      if (leaving > 0.0) {
        float t = lifeTime * 6.5 + who.x * 9.0;
        Pose walk = standing();
        walk.hip = 0.42 * vec2(sin(t), -sin(t)); walk.knee = 0.35 + 0.35 * vec2(cos(t), -cos(t));
        walk.arm = 0.35 * vec2(-sin(t), sin(t)); walk.lean = 0.05;
        pose = blend(pose, walk, min(1.0, leaving * 12.0));
      }
    } else pose = poseOf(act);
    if (uv.y > 5.5 && !(pose.arm.y > 1.95 && pose.arm.y < 2.2)) return vec3(0.0, 0.9, 0.0);
    // Long hair falls to the shoulders.
    if (uv.y > 3.5 && uv.y < 4.5 && p.x < 0.05 && p.y < 1.66 && dice(15.0) > 0.55) p.y -= 0.17;
    bool left = limb < 1.5 || (limb > 2.5 && limb < 3.5);
    if (limb > 0.5 && limb < 2.5) {
      float hip = left ? pose.hip.x : pose.hip.y, knee = left ? pose.knee.x : pose.knee.y;
      if (low) bend(p, n, 0.47, -knee);
      bend(p, n, 0.92, hip);
    } else {
      if (limb > 2.5 && limb < 4.5) {
        float arm = left ? pose.arm.x : pose.arm.y, elbow = left ? pose.elbow.x : pose.elbow.y;
        float side = left ? -pose.side.x : pose.side.y;
        if (low) bend(p, n, 1.11, elbow);
        bend(p, n, 1.40, arm);
        spread(p, n, vec2(left ? -0.205 : 0.205, 1.40), arm > 1.57 ? -side : side);
      } else if (limb > 4.5) bend(p, n, 1.48, pose.nod);
      bend(p, n, 0.92, -pose.lean);
    }
    p.y += pose.up;
    p *= who.z * (1.0 - smoothstep(0.9, 1.0, leaving));
    return p;
  }`;

/** Everybody leaves to the south, a little to both sides, and never through each other's tents. */
const LEAVE = /* glsl */ `vec3 wayHome(float leaving) { return leaving * vec3(who.w * 9.0, 0.35, 26.0); }`;

const COLORS = /* glsl */ `
  vec3 jacketOf(float d) {
    return d < 0.13 ? vec3(0.42, 0.045, 0.035) : d < 0.26 ? vec3(0.035, 0.13, 0.27) : d < 0.38 ? vec3(0.62, 0.30, 0.03)
      : d < 0.48 ? vec3(0.60, 0.58, 0.52) : d < 0.58 ? vec3(0.05, 0.22, 0.13) : d < 0.68 ? vec3(0.07, 0.30, 0.46)
      : d < 0.77 ? vec3(0.24, 0.10, 0.30) : d < 0.87 ? vec3(0.07, 0.075, 0.09) : vec3(0.52, 0.20, 0.24);
  }
  vec3 trousersOf(float d) { return d < 0.4 ? vec3(0.03, 0.05, 0.10) : d < 0.7 ? vec3(0.05, 0.05, 0.055) : d < 0.85 ? vec3(0.22, 0.17, 0.11) : vec3(0.10, 0.13, 0.17); }
  vec3 skinOf(float d) { return mix(vec3(0.68, 0.36, 0.23), vec3(0.13, 0.058, 0.03), d * d); }
  vec3 hairOf(float d) { return d < 0.5 ? vec3(0.022, 0.014, 0.010) : d < 0.75 ? vec3(0.10, 0.05, 0.022) : d < 0.9 ? vec3(0.36, 0.22, 0.08) : vec3(0.33, 0.31, 0.29); }`;

export const MOODS = { waiting: 0, flying: 1, cheering: 2, shocked: 3 } as const;

/** Values that both materials read. One place changes them for everybody. */
const shared = {
  lifeTime: outdoor.time,
  crowd: { value: [0, 0, 100, 0] as [number, number, number, number] },
  /** 1 when the camera looks against the light and people are only dark shapes. */
  against: { value: 0 },
  shade: { value: 0.4 },
};

const clothes = () =>
  alsoCompile(
    makeOutdoor(new MeshLambertMaterial(), {
      onGround: true,
      vertexHead: `${HEAD}\n${LEAVE}\n${COLORS}\nvarying vec3 worn; varying float bright; vec3 gone;`,
      vertex: `{
        vec3 n = normal; float leaving;
        transformed = posed(position, n, leaving);
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * n);
        gone = wayHome(leaving);
        bright = uv.y > 5.5 ? 1.0 : 0.0;
        worn = uv.y < 1.5 ? jacketOf(dice(11.0)) : uv.y < 2.5 ? trousersOf(dice(12.0)) : uv.y < 3.5 ? skinOf(dice(13.0))
          : uv.y < 4.5 ? hairOf(dice(14.0)) : uv.y < 5.5 ? vec3(0.03) : vec3(0.02);
      }`,
      head: 'varying vec3 worn; varying float bright; uniform float against;',
      color:
        'diffuseColor.rgb = mix(worn, vec3(dot(worn, vec3(0.3, 0.5, 0.2))), 0.18 + 0.5 * against) * mix(0.8, 0.10, against); openSky = mix(1.0, 0.5, against);',
      glow: 'outgoingLight += bright * vec3(0.16, 0.24, 0.36);',
    }),
    'life person',
    (shader) => {
      Object.assign(shader.uniforms, shared);
      // The way home is a way over the land, whichever way somebody looks.
      shader.vertexShader = shader.vertexShader
        .replace('#include <project_vertex>', PROJECT)
        .replace('onLand = (modelMatrix * landPlace).xyz;', 'onLand = mvLand;');
    },
  );

/** Three.js puts the corners in place here. Those who leave are moved a bit further. */
const PROJECT = /* glsl */ `
  vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
  mvPosition.xyz += gone;
  vec3 mvLand = mvPosition.xyz;
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;`;

/** Flat, dark and long in the evening: everybody's shadow, pushed down along the sunlight. */
const shadow = () =>
  new ShaderMaterial({
    uniforms: { ...shared, sunDirection: outdoor.sun },
    vertexShader: /* glsl */ `
      ${HEAD}
      ${LEAVE}
      uniform vec3 sunDirection;
      void main() {
        vec3 n = normal; float leaving;
        vec3 p = posed(position, n, leaving);
        vec4 place = instanceMatrix * vec4(p, 1.0);
        float ground = instanceMatrix[3].y + 0.05;
        float high = max(place.y - ground, 0.0);
        place.xz -= sunDirection.xz / max(sunDirection.y, 0.12) * high;
        place.y = ground;
        place.xyz += wayHome(leaving);
        gl_Position = projectionMatrix * modelViewMatrix * place;
      }`,
    fragmentShader: /* glsl */ `
      uniform float shade;
      void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, shade); }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

let body: BufferGeometry | null = null;
let paints: { clothes: ReturnType<typeof clothes>; shadow: ShaderMaterial } | null = null;

/** A group of people. The graphics chip moves them, so they cost nothing but their triangles. */
export class LifePeople {
  readonly group = new Group();
  readonly #most: number;
  readonly #meshes: readonly InstancedMesh[];
  readonly #who: InstancedBufferAttribute;

  constructor(most: number) {
    this.#most = most;
    body ??= person();
    paints ??= { clothes: clothes(), shadow: shadow() };
    this.#who = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    const shape = body.clone();
    shape.setAttribute('who', this.#who);
    const matrices = new InstancedBufferAttribute(new Float32Array(most * 16), 16);
    this.#meshes = [paints.clothes, paints.shadow].map((material) => {
      const mesh = new InstancedMesh(shape, material, 0);
      mesh.instanceMatrix = matrices;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    });
    const [people] = this.#meshes;
    if (people) people.receiveShadow = true;
    this.group.visible = false;
  }

  show(people: readonly Somebody[]): void {
    const count = Math.min(people.length, this.#most);
    const [first] = this.#meshes;
    if (!first) return;
    for (let i = 0; i < count; i++) {
      const one = people[i];
      if (!one) continue;
      TURN.setFromAxisAngle(UP, one.turn);
      first.setMatrixAt(i, MATRIX.compose(AT.set(...one.at), TURN, ONE));
      const own = (i * 0.61803) % 1;
      const tall = (one.size ?? 1) * (0.93 + ((i * 0.37) % 1) * 0.12);
      this.#who.setXYZW(
        i,
        own,
        one.act === 'guest' ? 99 : ACTS[one.act],
        tall,
        ((i * 0.77) % 2) - 1,
      );
    }
    first.instanceMatrix.needsUpdate = this.#who.needsUpdate = true;
    for (const mesh of this.#meshes) mesh.count = count;
    this.group.visible = count > 0;
  }

  get count(): number {
    return this.#meshes[0]?.count ?? 0;
  }
}

/** The mood of all guests: what they do now and did before, since when, and who has gone home. */
export function setCrowd(now: number, before: number, since: number, left: number): void {
  const { value } = shared.crowd;
  value[0] = now;
  value[1] = before;
  value[2] = since;
  value[3] = left;
}
/** Shadows of people grow long and pale in the evening. */
export function lightPeople(against: number): void {
  shared.against.value = against;
  shared.shade.value = 0.5 * Math.min(1, Math.max(0, (outdoor.sun.value.y - 0.02) / 0.1));
}

const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const AT = new Vector3();
const TURN = new Quaternion();
const MATRIX = new Matrix4();
