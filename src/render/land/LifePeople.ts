import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshLambertMaterial,
  Quaternion,
  ShaderMaterial,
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
  walk: 13,
  gaze: 14,
} as const;
export type Act = keyof typeof ACTS;

export interface Somebody {
  readonly at: readonly [x: number, y: number, z: number];
  /** 0 looks east, a quarter turn north. */
  readonly turn: number;
  /** Guests choose what they do by the mood of the day. */
  readonly act: Act | 'guest';
  /** Two whom everybody knows look the same wherever they are seen. */
  readonly known?: 'mina' | 'toni';
  /** Children are smaller. */
  readonly size?: number;
}

const LIMB = { body: 0, leftLeg: 1, rightLeg: 2, leftArm: 3, rightArm: 4, head: 5 } as const;
const PAINT = {
  jacket: 1,
  trousers: 2,
  skin: 3,
  hair: 4,
  shoes: 5,
  phone: 6,
  hat: 7,
  bag: 8,
} as const;

/** One ring of a body: height, half its depth and width, its middle, and how far it bends. */
type Ring = readonly [
  y: number,
  deep: number,
  wide: number,
  ahead?: number,
  bends?: number,
  aside?: number,
];

/** A soft skin around rings. Knees and elbows are part of it, so nobody has joints like a doll. */
function skin(
  rings: readonly Ring[],
  sides: number,
  limb: number,
  paint: number,
  z = 0,
): BufferGeometry {
  const places: number[] = [];
  const marks: number[] = [];
  const index: number[] = [];
  rings.forEach(([y, deep, wide, ahead = 0, bends = 0, aside = 0], j) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      places.push(ahead + Math.cos(a) * deep, y, z + Math.sign(z) * aside + Math.sin(a) * wide);
      marks.push(limb + bends * 0.9, paint);
      if (j === 0) continue;
      const [here, next] = [j * sides + i, j * sides + ((i + 1) % sides)];
      // The rings run from the top down.
      index.push(here - sides, next, here, here - sides, next - sides, next);
    }
  });
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(places, 3));
  shape.setAttribute('uv', new Float32BufferAttribute(marks, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

/** Only the rings that matter from far away. */
const some = (rings: readonly Ring[], fine: boolean, keep: readonly number[]) =>
  fine ? rings : rings.filter((_, i) => keep.includes(i));

const TORSO: readonly Ring[] = [
  [1.475, 0.045, 0.05],
  [1.445, 0.072, 0.1],
  [1.405, 0.098, 0.172],
  [1.31, 0.118, 0.182],
  [1.18, 0.114, 0.168],
  [1.04, 0.103, 0.146],
  [0.92, 0.12, 0.172],
  [0.8, 0.108, 0.168],
];
const LEG: readonly Ring[] = [
  [0.93, 0.05, 0.05],
  [0.8, 0.084, 0.072],
  [0.62, 0.072, 0.07],
  [0.52, 0.063, 0.06, 0, 0.2],
  [0.47, 0.06, 0.058, 0, 0.5],
  [0.42, 0.057, 0.055, 0, 0.8],
  [0.3, 0.058, 0.055, -0.008, 1],
  [0.06, 0.044, 0.044, 0, 1],
];
const SHOE: readonly Ring[] = [
  [0.1, 0.05, 0.042, 0, 1],
  [0.065, 0.1, 0.045, 0.045, 1],
  [0.0, 0.13, 0.05, 0.055, 1],
];
const ARM: readonly Ring[] = [
  [1.448, 0.03, 0.045, 0, 0, -0.09],
  [1.43, 0.055, 0.062, 0, 0, -0.045],
  [1.38, 0.068, 0.068, 0, 0, -0.018],
  [1.25, 0.052, 0.05],
  [1.16, 0.046, 0.044, 0, 0.2],
  [1.11, 0.045, 0.043, 0, 0.5],
  [1.06, 0.043, 0.041, 0, 0.8],
  [0.96, 0.039, 0.037, 0, 1],
  [0.865, 0.033, 0.03, 0, 1],
];
const HAND: readonly Ring[] = [
  [0.885, 0.023, 0.02, 0, 1],
  [0.84, 0.037, 0.022, 0.004, 1],
  [0.785, 0.034, 0.02, 0.01, 1],
  [0.74, 0.012, 0.01, 0.012, 1],
];
const NECK: readonly Ring[] = [
  [1.57, 0.046, 0.045, 0.004],
  [1.44, 0.056, 0.058, -0.006],
];
const SKULL: readonly Ring[] = [
  [1.765, 0.02, 0.02, 0.01],
  [1.75, 0.056, 0.05, 0.01],
  [1.71, 0.09, 0.072, 0.012],
  [1.645, 0.1, 0.077, 0.012],
  [1.585, 0.086, 0.068, 0.02],
  [1.535, 0.058, 0.05, 0.034],
  [1.51, 0.02, 0.02, 0.045],
];
const HAIR: readonly Ring[] = [
  [1.795, 0.015, 0.015, -0.005],
  [1.782, 0.056, 0.05, -0.006],
  [1.74, 0.095, 0.08, -0.008],
  [1.685, 0.108, 0.087, -0.012],
  [1.63, 0.082, 0.082, -0.045],
  [1.575, 0.052, 0.058, -0.058],
  [1.555, 0.02, 0.03, -0.05],
];
const EAR: readonly Ring[] = [
  [1.678, 0.008, 0.006],
  [1.66, 0.021, 0.013],
  [1.625, 0.016, 0.011],
  [1.6, 0.006, 0.005],
];
const HAT: readonly Ring[] = [
  [1.822, 0.02, 0.02, 0.0],
  [1.812, 0.075, 0.065, 0.0],
  [1.735, 0.108, 0.093, 0.0],
  [1.725, 0.185, 0.155, 0.03],
  [1.715, 0.105, 0.09, 0.0],
];
const BAG: readonly Ring[] = [
  [1.42, 0.03, 0.08, -0.13],
  [1.38, 0.075, 0.125, -0.165],
  [1.08, 0.085, 0.13, -0.175],
  [1.02, 0.03, 0.09, -0.14],
];

/** A person. Each corner knows its limb and its paint. Looks along x. */
function person(fine: boolean): BufferGeometry {
  const [round, thin] = fine ? [12, 8] : [6, 4];
  const parts = [
    skin(some(TORSO, fine, [0, 2, 3, 5, 7]), round, LIMB.body, PAINT.jacket),
    skin(some(SKULL, fine, [0, 2, 4, 6]), fine ? 10 : 6, LIMB.head, PAINT.skin),
    skin(some(HAIR, fine, [0, 1, 3, 5, 6]), fine ? 10 : 6, LIMB.head, PAINT.hair),
    skin(some(HAT, fine, [0, 1, 2, 3]), round, LIMB.head, PAINT.hat),
    skin(NECK, thin, LIMB.body, PAINT.skin),
  ];
  for (const [limb, z] of [
    [LIMB.leftLeg, -0.084],
    [LIMB.rightLeg, 0.084],
  ] as const) {
    parts.push(skin(some(LEG, fine, [0, 1, 4, 7]), thin, limb, PAINT.trousers, z));
    parts.push(skin(some(SHOE, fine, [0, 2]), thin, limb, PAINT.shoes, z));
  }
  for (const [limb, z] of [
    [LIMB.leftArm, -0.178],
    [LIMB.rightArm, 0.178],
  ] as const) {
    parts.push(skin(some(ARM, fine, [0, 2, 5, 8]), thin, limb, PAINT.jacket, z));
    parts.push(skin(some(HAND, fine, [0, 2]), thin, limb, PAINT.skin, z));
  }
  const phone: readonly Ring[] = [
    [0.81, 0.012, 0.05, 0.035, 1],
    [0.65, 0.012, 0.05, 0.035, 1],
  ];
  parts.push(skin(phone, 4, LIMB.rightArm, PAINT.phone, 0.178));
  if (fine) {
    parts.push(skin(BAG, 8, LIMB.body, PAINT.bag));
    for (const z of [-0.082, 0.082]) parts.push(skin(EAR, 5, LIMB.head, PAINT.skin, z));
  }
  return mergeGeometries(parts);
}

/** Bends everybody. `act` says how, and people change from one act to the next one by one. */
const HEAD = /* glsl */ `
  attribute vec4 who; // a number of their own, what they do, how tall, and which way they leave
  uniform float lifeTime;
  uniform float gaze; // 1 when everybody looks up at the same dot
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
    } else if (act > 13.5) {
      // Looking up at the sky, some with folded arms, and nobody quite still.
      float up = smoothstep(0.0, 0.5, gaze - 0.5 * dice(6.0));
      p.nod = 0.46 * up + 0.05 * sin(t * 0.21); p.lean = -0.045 * up;
      if (dice(3.0) > 0.62) { p.arm = vec2(0.35); p.elbow = vec2(1.75, 1.9); p.side = vec2(-0.12); }
      else if (dice(3.0) < 0.2) { p.arm = vec2(-0.12); p.elbow = vec2(0.75); p.side = vec2(0.14); }
    } else if (act > 12.5) {
      float beat = lifeTime * 9.5 + who.x * 9.0;
      p.hip = 0.5 * vec2(sin(beat), -sin(beat)); p.knee = 0.4 + 0.4 * vec2(cos(beat), -cos(beat));
      p.arm = 0.5 * vec2(-sin(beat), sin(beat)); p.elbow = vec2(0.9); p.lean = 0.1; p.up = 0.04 * abs(cos(beat)) - 0.03;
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
    float limb = floor(uv.x + 0.01);
    float low = (uv.x - limb) / 0.9;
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
    bool known = who.w > 2.5;
    bool hat = !known && dice(16.0) > 0.80;
    bool gone_ = uv.y > 7.5 ? known || dice(18.0) < 0.84 : uv.y > 6.5 ? !hat : uv.y > 5.5 && !(pose.arm.y > 1.95 && pose.arm.y < 2.2);
    if (gone_) return vec3(0.0, 0.9, 0.0);
    // Long hair falls to the shoulders. Under a hat there is less of it.
    if (uv.y > 3.5 && uv.y < 4.5) {
      if (p.y < 1.66) {
        if (known ? who.w < 3.5 : dice(15.0) > 0.55) {
          p.z *= 1.0 + (1.66 - p.y) * 5.5;
          p.y -= 0.01 + (1.66 - p.y) * 1.25;
        }
      }
      if (hat && p.y > 1.66) p.y -= (p.y - 1.66) * 0.25;
    }
    // Nobody is built like the next one, and children have big heads.
    if (limb < 4.5) p.xz *= 0.92 + 0.24 * dice(19.0);
    else {
      if (who.z < 0.8) p = (p - vec3(0.0, 1.48, 0.0)) * 1.22 + vec3(0.0, 1.48, 0.0);
      else p = (p - vec3(0.0, 1.48, 0.0)) * 0.95 + vec3(0.0, 1.48, 0.0);
      float look = 0.35 * sin(lifeTime * 0.23 + who.x * 71.0) * sin(lifeTime * 0.61 + who.x * 19.0);
      // Until then they look at each other.
      if (act > 13.5) look = mix((dice(8.0) - 0.5) * 2.0, look * 0.3, smoothstep(0.0, 0.5, gaze - 0.5 * dice(6.0)));
      float c = cos(look), s = sin(look);
      p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz;
    }
    bool left = limb < 1.5 || (limb > 2.5 && limb < 3.5);
    if (limb > 0.5 && limb < 2.5) {
      float hip = left ? pose.hip.x : pose.hip.y, knee = left ? pose.knee.x : pose.knee.y;
      bend(p, n, 0.47, -knee * low);
      bend(p, n, 0.92, hip);
    } else {
      if (limb > 2.5 && limb < 4.5) {
        float arm = left ? pose.arm.x : pose.arm.y, elbow = left ? pose.elbow.x : pose.elbow.y;
        float side = left ? -pose.side.x : pose.side.y;
        bend(p, n, 1.11, elbow * low);
        bend(p, n, 1.40, arm);
        spread(p, n, vec2(left ? -0.178 : 0.178, 1.40), arm > 1.57 ? -side : side);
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

/**
 * What makes cloth of a colour: collars, cuffs, a zip, stripes, folds, and a face for those who look
 * back. All of it is worked out for each dot, and lines finer than a dot fade away, so far people
 * stay as calm and as cheap as they were.
 */
const CLOTH = /* glsl */ `
  varying vec4 wear; // where on the body, as it stands still, and which paint
  varying vec2 mine; // a number of their own, and the limb
  float lot(float n) { return fract(sin(mine.x * 91.7 + n * 37.3) * 4375.5); }
  // 1 between two heights, soft over one dot, and nothing when the line is finer than a dot.
  float band(float x, float from, float to) {
    float soft = max(fwidth(x), 1e-5);
    return smoothstep(from - soft, from + soft, x) * (1.0 - smoothstep(to - soft, to + soft, x)) * min(1.0, (to - from) / soft);
  }
  vec3 dressed(vec3 color) {
    vec3 p = wear.xyz;
    float dot_ = length(fwidth(p));
    if (dot_ > 0.05) return color;
    float near = 1.0 - smoothstep(0.012, 0.05, dot_);
    float limb = floor(mine.y + 0.01), kind = lot(31.0);
    if (wear.w < 1.5) {
      bool sleeve = limb > 2.5 && limb < 4.5;
      vec3 trim = kind < 0.4 ? color * 0.45 : kind < 0.7 ? mix(color, vec3(0.62, 0.60, 0.55), 0.75) : color * 1.6 + 0.02;
      // Every third one wears stripes, a yoke or sleeves of another colour.
      float how = lot(32.0);
      if (how < 0.16) color = mix(color, trim, near * band(fract(p.y * 9.0), 0.25, 0.62));
      else if (how < 0.30) color = mix(color, trim, near * step(1.27, p.y));
      else if (how < 0.42 && sleeve) color = mix(color, trim, near);
      else if (how < 0.50) color = mix(color, trim, near * band(p.y, 1.2, 1.28));
      // Folds at the waist and in the elbows.
      float fold = sin(p.y * 46.0 + p.z * 17.0 + sin(p.x * 23.0 + mine.x * 40.0) * 2.2);
      float bends_ = sleeve ? 1.0 - smoothstep(0.03, 0.17, abs(p.y - 1.11)) : 1.0 - smoothstep(0.05, 0.24, abs(p.y - 1.0));
      color *= 1.0 + near * (0.05 + 0.13 * bends_) * fold;
      if (sleeve) color = mix(color, trim, near * band(p.y, 0.8, 0.9));
      else {
        color = mix(color, trim, near * max(band(p.y, 0.78, 0.835), band(p.y, 1.432, 1.5)));
        if (p.x > 0.0 && kind < 0.62) color = mix(color, trim, near * band(p.z, -0.006, 0.006));
        // Where the arm leaves the shoulder, and under it, less light comes.
        color *= 1.0 - 0.28 * near * smoothstep(0.125, 0.18, abs(p.z)) * (1.0 - smoothstep(1.36, 1.44, p.y));
      }
    } else if (wear.w < 2.5) {
      color *= 1.0 + near * 0.12 * sin(p.y * 60.0 + p.x * 30.0) * (1.0 - smoothstep(0.02, 0.14, abs(p.y - 0.47)));
      // Trousers are a little worn at the knees, and end over the shoes.
      color *= 1.0 + near * (0.22 * exp(-90.0 * (p.y - 0.5) * (p.y - 0.5)) - 0.3 * band(p.y, 0.05, 0.085));
    } else if (wear.w > 3.5 && wear.w < 4.5) {
      // Strands that fall from the crown.
      float strand = sin(atan(p.z, p.x + 0.01) * 34.0 + sin(p.y * 40.0 + mine.x * 30.0) * 0.8);
      color *= 1.0 + near * (0.28 * strand + 0.35 * smoothstep(1.7, 1.77, p.y));
    } else if (wear.w < 3.5 && limb > 4.5 && p.x > 0.05) {
      float z = abs(p.z);
      float eye = band(z, 0.021, 0.036) * band(p.y, 1.652, 1.668);
      float brow = band(z, 0.016, 0.042) * band(p.y, 1.682, 1.689);
      float mouth = band(z, -1.0, 0.021) * band(p.y, 1.571, 1.578);
      color = mix(color, vec3(0.012), near * max(eye, 0.75 * brow));
      color = mix(color, color * vec3(0.62, 0.34, 0.32), near * mouth);
      color *= 1.0 + near * 0.12 * band(z, -1.0, 0.011) * band(p.y, 1.605, 1.65);
    }
    return color;
  }`;

export const MOODS = { waiting: 0, flying: 1, cheering: 2, shocked: 3 } as const;

/** Values that both materials read. One place changes them for everybody. */
const shared = {
  lifeTime: outdoor.time,
  crowd: { value: [0, 0, 100, 0] as [number, number, number, number] },
  gaze: { value: 0 },
  /** 1 when the camera looks against the light and people are only dark shapes. */
  against: { value: 0 },
  shade: { value: 0.4 },
};

const clothes = () =>
  alsoCompile(
    makeOutdoor(new MeshLambertMaterial(), {
      onGround: true,
      vertexHead: `${HEAD}\n${LEAVE}\n${COLORS}\nvarying vec3 worn; varying float bright; varying vec4 wear; varying vec2 mine; vec3 gone;`,
      vertex: `{
        vec3 n = normal; float leaving;
        transformed = posed(position, n, leaving);
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * n);
        gone = wayHome(leaving);
        wear = vec4(position, uv.y);
        mine = vec2(who.w > 2.5 ? 0.57 : who.x, uv.x);
        bright = uv.y > 5.5 && uv.y < 6.5 ? 1.0 : 0.0;
        bool mina = who.w > 2.5 && who.w < 3.5, toni = who.w > 3.5;
        worn = mina && uv.y < 1.5 ? vec3(0.80, 0.42, 0.03) : toni && uv.y < 1.5 ? vec3(0.06, 0.22, 0.50)
          : mina && uv.y > 3.5 && uv.y < 4.5 ? vec3(0.06, 0.027, 0.012) : toni && uv.y > 3.5 && uv.y < 4.5 ? vec3(0.62, 0.10, 0.025)
          : uv.y < 1.5 ? jacketOf(dice(11.0)) : uv.y < 2.5 ? trousersOf(dice(12.0)) : uv.y < 3.5 ? skinOf(dice(13.0))
          : uv.y < 4.5 ? hairOf(dice(14.0)) * (1.0 + 0.45 * sin(atan(position.z, position.x) * 15.0)) + 0.012 : uv.y < 5.5 ? vec3(0.03) : uv.y < 6.5 ? vec3(0.02) : jacketOf(dice(uv.y * 3.0)) * 0.8 + 0.03;
      }`,
      head: `varying vec3 worn; varying float bright; uniform float against;\n${CLOTH}`,
      color: `vec3 cloth = dressed(worn);
        diffuseColor.rgb = mix(cloth, vec3(dot(cloth, vec3(0.3, 0.5, 0.2))), 0.18 + 0.12 * against) * mix(0.8, 0.5, against);
        openSky = mix(1.0, 1.2, against);`,
      glow: `outgoingLight += bright * vec3(0.16, 0.24, 0.36);
        if (against > 0.0) {
          // The bright sky and the Sun draw a thin line of light around heads and shoulders.
          float rim = 1.0 - abs(dot(normal, normalize(vViewPosition)));
          outgoingLight += against * rim * rim * rim * rim * (0.35 + 0.65 * max(normal.y, 0.0)) * vec3(1.1, 0.90, 0.66) * (1.0 - bright);
        }`,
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

let bodies: { fine: BufferGeometry; plain: BufferGeometry } | null = null;
let paints: { clothes: ReturnType<typeof clothes>; shadow: ShaderMaterial } | null = null;

/**
 * A group of people. The graphics chip moves them, so they cost nothing but their triangles. The
 * first `near` of them are round, all others and all shadows are plain.
 */
export class LifePeople {
  readonly group = new Group();
  readonly #most: number;
  readonly #near: number;
  readonly #meshes: readonly InstancedMesh[];

  constructor(most: number, near = most) {
    this.#most = most;
    this.#near = near;
    bodies ??= { fine: person(true), plain: person(false) };
    paints ??= { clothes: clothes(), shadow: shadow() };
    const make = (shape: BufferGeometry, material: Material, count: number) => {
      const own = shape.clone();
      own.setAttribute('who', new InstancedBufferAttribute(new Float32Array(count * 4), 4));
      const mesh = new InstancedMesh(own, material, count);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.receiveShadow = material === paints?.clothes;
      this.group.add(mesh);
      return mesh;
    };
    this.#meshes = [
      make(bodies.fine, paints.clothes, near),
      ...(most > near ? [make(bodies.plain, paints.clothes, most - near)] : []),
      make(bodies.plain, paints.shadow, most),
    ];
    this.group.visible = false;
  }

  /** Seen from the launch pad they are a few dots behind the trees, so they are not drawn then. */
  draw(on: boolean): void {
    for (const mesh of this.#meshes) mesh.visible = on;
  }

  show(people: readonly Somebody[]): void {
    const count = Math.min(people.length, this.#most);
    const [fine, plain] = this.#meshes;
    const shadows = this.#meshes.at(-1);
    if (!fine || !plain || !shadows) return;
    for (let i = 0; i < count; i++) {
      const one = people[i];
      if (!one) continue;
      TURN.setFromAxisAngle(UP, one.turn);
      MATRIX.compose(AT.set(...one.at), TURN, ONE);
      const own = (i * 0.61803) % 1;
      const tall = (one.size ?? 1) * (0.93 + ((i * 0.37) % 1) * 0.12);
      const act = one.act === 'guest' ? 99 : ACTS[one.act];
      const put = (mesh: InstancedMesh, k: number) => {
        mesh.setMatrixAt(k, MATRIX);
        mesh.geometry
          .getAttribute('who')
          .setXYZW(k, own, act, tall, one.known ? KNOWN[one.known] : ((i * 0.77) % 2) - 1);
      };
      put(shadows, i);
      if (i < this.#near) put(fine, i);
      else put(plain, i - this.#near);
    }
    fine.count = Math.min(count, this.#near);
    if (plain !== shadows) plain.count = Math.max(0, count - this.#near);
    shadows.count = count;
    for (const mesh of this.#meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.getAttribute('who').needsUpdate = true;
    }
    this.group.visible = count > 0;
  }

  /** Puts the first of them somewhere else, for a walk. */
  moveFirst(x: number, y: number, z: number, turn: number, size: number): void {
    this.move(0, x, y, z, turn, size);
  }
  /** Moves one of the round ones. */
  move(i: number, x: number, y: number, z: number, turn: number, size: number): void {
    if (i >= Math.min(this.count, this.#near)) return;
    TURN.setFromAxisAngle(UP, turn);
    MATRIX.compose(AT.set(x, y, z), TURN, SIZE.setScalar(size));
    const [fine] = this.#meshes;
    const shadows = this.#meshes.at(-1);
    for (const mesh of [fine, shadows]) {
      if (!mesh) continue;
      mesh.setMatrixAt(i, MATRIX);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  get count(): number {
    return this.#meshes.at(-1)?.count ?? 0;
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
/** How far everybody has turned to the same dot, 0 to 1. */
export const turnHeads = (share: number): void => void (shared.gaze.value = share);
/** Shadows of people grow long and pale in the evening. */
export function lightPeople(against: number): void {
  shared.against.value = against;
  shared.shade.value = outdoor.shade.value;
}

/** Nobody of them goes home with the guests, so that number can say who they are. */
const KNOWN = { mina: 3, toni: 4 } as const;
const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);
const AT = new Vector3();
const SIZE = new Vector3();
const TURN = new Quaternion();
const MATRIX = new Matrix4();
