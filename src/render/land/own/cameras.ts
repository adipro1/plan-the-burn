import { type PerspectiveCamera, Vector3 } from 'three';
import type { BeatKey } from './schedule.ts';

/** What a camera has to know about the rocket. All places in m. */
export interface Seen {
  /** 0 to 1 over the view. */
  share: number;
  /** A clock for everything that only shakes. */
  time: number;
  /** The foot of the rocket, the way its nose points, and its middle or what is left of it. */
  readonly at: Vector3;
  readonly nose: Vector3;
  readonly middle: Vector3;
  /** Where the nozzles are while it stands on the pad, and where the nose comes down. */
  readonly foot: Vector3;
  readonly sea: Vector3;
  /** Its length. */
  long: number;
  power: number;
  lean: number;
  /** Seconds since it was lost, or 0. */
  left: number;
  /** Where the next two parts let go of each other, and the middle of the payload. */
  readonly joint: Vector3;
  readonly cargo: Vector3;
  /** The length of the payload, of the rocket as it stood on the pad, and half its width. */
  cargoLong: number;
  whole: number;
  wide: number;
}

const EYE = new Vector3();
const LOOK = new Vector3();
const HERE = new Vector3();
const mix = (a: number, b: number, s: number) => a + (b - a) * s;
const ease = (s: number) => s * s * (3 - 2 * s);

function put(camera: PerspectiveCamera, fov: number, shake = 0, time = 0): void {
  camera.position.copy(EYE);
  camera.up.set(0, 1, 0);
  camera.lookAt(LOOK);
  camera.fov = fov;
  if (shake <= 0) return;
  const s = (shake * fov) / 40;
  camera.rotateX(s * (Math.sin(time * 41) + 0.6 * Math.sin(time * 67.3)));
  camera.rotateY(s * (Math.sin(time * 37.7) + 0.6 * Math.sin(time * 59.1)));
}

/** Stands around the middle of the rocket: `far` in lengths of it, turned and raised, rad. */
function fly(seen: Seen, far: number, turn: number, level: number): void {
  const r = far * Math.max(seen.long, 3.6);
  LOOK.copy(seen.middle);
  EYE.set(
    Math.sin(turn) * Math.cos(level) * r,
    Math.sin(level) * r,
    Math.cos(turn) * Math.cos(level) * r,
  ).add(LOOK);
}

/** The same around any other point, `r` in m. */
function around(place: Vector3, r: number, turn: number, level: number): void {
  LOOK.copy(place);
  EYE.set(
    Math.sin(turn) * Math.cos(level) * r,
    Math.sin(level) * r,
    Math.cos(turn) * Math.cos(level) * r,
  ).add(LOOK);
}

/** A camera for every view of the film. Each is a plain function of the moment, so cuts are clean. */
export function aimAt(key: BeatKey, camera: PerspectiveCamera, seen: Seen): void {
  const { share, foot, at, middle, time, power, long, left } = seen;
  const s = ease(share);
  const big = Math.max(1, long / 5);
  switch (key) {
    case 'count':
      // From beside the shelter: the rocket, its tower, and the sea behind.
      EYE.set(foot.x - mix(15.5, 13.6, s), foot.y - 0.6, foot.z + mix(17.5, 15.4, s));
      LOOK.set(foot.x - 1, foot.y + 2 + (long - 5) * 0.4, foot.z);
      put(camera, 30 * Math.min(1.5, big ** 0.6));
      return;
    case 'ignite': {
      // Low over the trench, where the fire comes out.
      // A long rocket needs a wider lens, because the fence is close behind.
      const back = Math.min(1.75, big ** 0.6);
      EYE.set(foot.x + 6.6 * back, foot.y - 1.5, foot.z + 9.4 * back);
      // At a long one the camera first watches the fire, and then looks up along it.
      const up = mix(big > 2 ? 0.13 : 0.34, 0.34, ease(Math.min(1, share * 1.25)));
      LOOK.set(foot.x - 0.5, foot.y + long * up + Math.max(0, at.y - foot.y) * 0.8, foot.z);
      put(camera, 40 * Math.min(1.6, big / back), 0.0022 * power, time);
      return;
    }
    case 'away': {
      // From the meadow beside the pad: it leaves the tower and gets small quickly.
      // A long rocket needs no such distance to look small in the end.
      const back = Math.min(1.5, big ** 0.4);
      EYE.set(foot.x + 62 * back, foot.y - 1.6, foot.z + 80 * back);
      const fov = mix(37 + 9 * (back - 1), 13 * Math.min(2, big / back), s);
      const far = EYE.distanceTo(middle);
      // The rocket flies into the upper part of the picture, and its trail hangs below it.
      LOOK.copy(middle).y = Math.max(
        foot.y + 8,
        middle.y - far * Math.tan((fov * Math.PI) / 360) * 0.72,
      );
      put(camera, fov, 0.0009 * power, time);
      return;
    }
    case 'beside':
      // The camera flies along above it, and the land falls away below.
      fly(seen, mix(3.9, 4.9, s), Math.PI + mix(0.75, 0.3, s), mix(0.42, 0.56, s));
      LOOK.y -= long * mix(0.6, 0.95, 1 / big);
      put(camera, 46, 0.0012 * power, time);
      return;
    case 'climb':
      fly(seen, mix(3.1, 4.4, s), mix(0.5, 1, s), mix(0.3, 0.04, s));
      LOOK.y -= long * mix(0.85, 0.35, s);
      put(camera, 44, 0.0014 * power, time);
      return;
    case 'cough':
      // Close to the engines, because this is where it goes wrong.
      fly(seen, mix(1.25, 1.05, s), 0.7, -0.2);
      LOOK.copy(at).addScaledVector(seen.nose, long * 0.08);
      put(camera, 42, 0.003 * power, time);
      return;
    case 'cutoff':
      fly(seen, mix(1.7, 2.1, s), mix(-0.8, -0.55, s), mix(-0.1, 0.1, s));
      put(camera, 40);
      return;
    case 'part':
      fly(seen, mix(2, 2.5, s), mix(0.7, 0.45, s), 0.12);
      put(camera, 42);
      return;
    case 'rise':
      fly(seen, mix(2.9, 2.4, s), mix(0.35, 0.15, s), 0.28);
      put(camera, 42);
      return;
    case 'line':
      // The nose points into the black, and the blue line of the air lies below.
      fly(seen, mix(2.1, 2.9, s), mix(-0.6, -0.95, s), mix(0.06, 0.16, s));
      // It leaves the upper part of the picture to the words.
      LOOK.y += long * 0.34;
      put(camera, 44);
      return;
    case 'up':
      fly(seen, mix(4.4, 3.4, s), mix(0.6, 0.35, s), 0.3);
      put(camera, 40);
      return;
    case 'highest':
      fly(seen, mix(2.3, 2.9, s), mix(-0.25, 0.42, s), mix(0.2, 0.13, s));
      put(camera, 46);
      return;
    case 'fall':
      fly(seen, mix(2.6, 2.2, s), mix(0.9, 0.6, s), mix(0.62, 0.5, s));
      put(camera, 44, 0.0015 * s, time);
      return;
    case 'thin':
      // It leans over to the side, and the blue of the air becomes a line.
      fly(seen, mix(2.1, 2.7, s), mix(-0.75, -0.35, s), mix(0.34, 0.14, s));
      put(camera, 42, 0.0016 * power, time);
      return;
    case 'strap':
      fly(seen, mix(1.35, 1.75, s), mix(0.75, 0.45, s), mix(0.5, 0.42, s));
      LOOK.addScaledVector(seen.nose, -long * mix(0.1, 0.34, s));
      put(camera, 44, 0.0015 * power, time);
      return;
    case 'split':
      // From the side: one half stays behind, and the other one lights its engine.
      around(seen.joint, seen.whole * mix(0.78, 1.3, s), mix(0.42, 0.05, s), mix(0.16, 0.1, s));
      LOOK.addScaledVector(seen.nose, -seen.whole * mix(0.02, 0.2, s));
      put(camera, 42);
      return;
    case 'jam':
      around(seen.joint, seen.whole * mix(0.62, 0.8, s), mix(0.5, 0.25, s), 0.12);
      put(camera, 40);
      return;
    case 'shell':
      // The Earth lies behind it when the two halves open.
      fly(seen, mix(1.75, 2.5, s), mix(0.5, 0.12, s), mix(0.2, 0.14, s));
      put(camera, 42);
      return;
    case 'stiff':
      fly(seen, mix(1.6, 1.4, s), mix(0.35, 0.2, s), 0.13);
      LOOK.addScaledVector(seen.nose, long * 0.18);
      put(camera, 40);
      return;
    case 'leak':
      fly(seen, mix(1.05, 1.35, s), mix(0.75, 0.5, s), 0.1);
      put(camera, 42, 0.0016 * power, time);
      return;
    case 'proud':
      // From below at the side of the dead nozzle, so that it stands dark before the others.
      around(HERE.copy(at), long * mix(0.27, 0.36, s), 0.7, -0.62);
      put(camera, 42, 0.0018 * power, time);
      return;
    case 'push':
      fly(seen, mix(2.6, 3.7, s), mix(-0.45, 0.75, s), mix(0.12, 0.28, s));
      put(camera, 42);
      return;
    case 'coast':
      fly(seen, mix(3.4, 2.6, s), mix(0.9, 0.3, s), mix(0.35, 0.2, s));
      put(camera, 42);
      return;
    case 'relight':
      fly(seen, mix(2, 2.5, s), mix(-0.7, -0.4, s), 0.14);
      put(camera, 42);
      return;
    case 'stop':
    case 'dry':
      // From behind, where the fire is, until there is none.
      fly(seen, mix(2.1, 1.9, s), mix(-0.85, -0.6, s), mix(0.02, 0.12, s));
      put(camera, 42);
      return;
    case 'orbit':
      // It leaves the upper half to the word.
      fly(seen, mix(2.6, 3.7, s), mix(-0.1, 0.3, s), mix(0.2, 0.27, s));
      LOOK.y += long * mix(0.45, 0.6, s);
      put(camera, 44);
      return;
    case 'stray':
      fly(seen, mix(2.2, 3.4, s), mix(-0.4, 0.2, s), 0.2);
      put(camera, 42);
      return;
    case 'release': {
      // First both of them, then more and more the one that flies on alone.
      const r = Math.max(long, seen.cargoLong * 3) * mix(1.25, 1.1, s);
      LOOK.copy(middle).lerp(seen.cargo, mix(0.35, 0.8, s));
      around(HERE.copy(LOOK), r, mix(0.5, 0.95, s), mix(0.12, 0.2, s));
      put(camera, 40);
      return;
    }
    case 'round':
      around(seen.cargo, seen.cargoLong * mix(4.4, 6, s), mix(0.95, -0.4, s), mix(0.24, 0.3, s));
      put(camera, 42);
      return;
    case 'sunrise':
      // It looks along the way, where the light comes from.
      around(
        seen.cargo,
        seen.cargoLong * mix(5.4, 6.4, s),
        -Math.PI / 2 + mix(0.3, 0.12, s),
        mix(0.12, 0.06, s),
      );
      LOOK.x += seen.cargoLong * 6;
      LOOK.y -= seen.cargoLong * mix(1.5, 1, s);
      LOOK.z += seen.cargoLong * mix(3.4, 2.6, s);
      put(camera, 40);
      return;
    case 'glow':
      fly(seen, mix(2.6, 3.4, s), mix(0.6, 0.35, s), 0.18);
      put(camera, 42, 0.004 * share, time);
      return;
    case 'why':
      // Close to the place that decided, and slowly.
      around(seen.joint, seen.whole * mix(0.5, 0.42, s), mix(0.45, 0.3, s), 0.1);
      put(camera, 40);
      return;
    case 'chute':
      LOOK.copy(at).y += 1.3;
      EYE.copy(LOOK).add(OFF.set(mix(-8, -10.5, s), mix(-1.2, -2.4, s), mix(10, 12.5, s)));
      put(camera, 42);
      return;
    case 'splash':
      // From a second boat, close to the water.
      EYE.set(seen.sea.x - mix(8.6, 7.4, s), 1.45 + 0.1 * Math.sin(time * 1.2), seen.sea.z + 11.5);
      LOOK.set(seen.sea.x + 1.4, Math.max(1.5, at.y + 0.9), seen.sea.z);
      put(camera, 42);
      return;
    case 'wobble':
    case 'tumble': {
      EYE.set(foot.x + 17 * big, foot.y - 0.9, foot.z + 30 * big);
      LOOK.copy(middle);
      LOOK.y = Math.max(LOOK.y - 1, foot.y + 3);
      // The lens follows it, so that the lean stays plain to see.
      const near = (360 / Math.PI) * Math.atan((long * 3.1) / EYE.distanceTo(middle));
      put(camera, Math.min(34, near), 0.0015 * power, time);
      return;
    }
    case 'loss':
      if (seen.sea.distanceTo(middle) < 400) {
        EYE.set(seen.sea.x - 42, 5, seen.sea.z + 58);
        LOOK.copy(middle);
        LOOK.y = Math.max(LOOK.y, 5);
      } else if (at.lengthSq() < 1) fly(seen, 8, 0.6, 0.15);
      else if (at.y - foot.y > 900) {
        LOOK.copy(middle);
        EYE.copy(middle).add(OFF.set(34, 9, 62).multiplyScalar(big * mix(0.9, 1.25, s)));
      } else {
        EYE.set(foot.x + mix(24, 27, s) * big, foot.y - 0.6, foot.z + mix(44, 48, s) * big);
        LOOK.copy(middle);
        LOOK.y = Math.max(LOOK.y, foot.y + 2);
      }
      const wide = (360 / Math.PI) * Math.atan((33 * big) / EYE.distanceTo(LOOK));
      put(camera, Math.min(mix(44, 50, s), wide), 0.012 * Math.exp(-left * 3.2), time);
      return;
    case 'again':
      if (at.lengthSq() < 1) fly(seen, 3.4, -0.5, 0.05);
      else {
        // Beside it and turned to its side, so that the lean is plain to see.
        LOOK.copy(middle);
        // Of a long one the lower part counts, because that is where it breaks.
        const near = big > 2 && left <= 0;
        if (near) LOOK.addScaledVector(seen.nose, -long * 0.22);
        const r =
          Math.max(long, 4) * (left > 0 ? (big > 2 ? 5.5 : 3.6) : near ? 1.35 : 2.7) +
          left * 40 * Math.sqrt(big);
        EYE.set(LOOK.x + r * 0.22, Math.max(foot.y - 1, LOOK.y - r * 0.24), LOOK.z + r);
      }
      put(camera, 44, 0.008 * (left > 0 ? Math.exp(-left * 3) : 0), time);
      return;
    case 'stuck':
      EYE.set(foot.x + mix(8, 7, s), foot.y - 0.9, foot.z + mix(12, 10.6, s));
      LOOK.set(foot.x - 0.4, foot.y + long * 0.38, foot.z);
      put(camera, 42 * Math.min(1.5, big ** 0.7), 0.0028 * power, time);
      return;
    case 'still':
      EYE.set(foot.x - mix(14, 15, s), foot.y - 1, foot.z + mix(17, 18.6, s));
      LOOK.set(foot.x - 0.8, foot.y + 2.4 + (long - 5) * 0.35, foot.z);
      put(camera, 38 * Math.min(1.4, big ** 0.6));
      return;
    case 'impact':
      if (seen.sea.distanceTo(at) < 4000) {
        EYE.set(seen.sea.x - 42, 5, seen.sea.z + 58);
        LOOK.copy(at);
      } else {
        EYE.set(foot.x + 24 * big, foot.y - 0.6, foot.z + 40 * big);
        LOOK.copy(middle);
        LOOK.y = Math.max(LOOK.y, foot.y + 2);
      }
      put(camera, 40);
  }
}
const OFF = new Vector3();
