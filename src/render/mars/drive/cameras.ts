import { type PerspectiveCamera, Vector3 } from 'three';
import type { DriveView } from './film.ts';

export interface DriveStage {
  readonly camera: PerspectiveCamera;
  /** The rover on the ground, which way it looks, and how large it is. */
  readonly rover: Vector3;
  turn: number;
  scale: number;
  /** Which way it looks in the middle of this view. A camera that stands still keeps to this. */
  heading: number;
  /** Where its eyes are, over its middle. */
  eyes: readonly [x: number, y: number, z: number];
  /** Towards the Sun. */
  readonly sun: Vector3;
  /** What the picture is about, and whether that is far away. */
  readonly find: Vector3;
  far: boolean;
  /** What it could not get past. Then the picture shows that. */
  trouble: 'sand' | 'storm' | 'wheel' | null;
  floor: (x: number, z: number) => number;
  /** Seconds that never stop. */
  time: number;
}

const EYE = new Vector3();
const LOOK = new Vector3();
const mix = (a: number, b: number, s: number) => a + (b - a) * s;
const soft = (s: number) => {
  const c = Math.min(1, Math.max(0, s));
  return c * c * (3 - 2 * c);
};

/** Every view of the drive. Long and calm: a camera moves only as far as a person would walk. */
export function aim(stage: DriveStage, key: DriveView, share: number): void {
  const { camera, rover, sun, find, floor, time } = stage;
  // The small one is filmed from nearer, but not so near that it looks like the large one.
  const k = stage.scale ** 0.75;
  const s = soft(share);
  const local = (out: Vector3, turn: number, ahead: number, right: number, from: Vector3) => {
    const [c, n] = [Math.cos(turn) * k, Math.sin(turn) * k];
    out.set(from.x + ahead * c + right * n, 0, from.z - ahead * n + right * c);
  };
  /** Beside the rover, moving with it. */
  const ride = (eye: readonly number[], look: readonly number[]) => {
    const [a = 0, b = 0, c = 0] = eye;
    const [d = 0, e = 0, f = 0] = look;
    local(EYE, stage.turn, a, c, rover);
    EYE.y = Math.max(rover.y + b * k, floor(EYE.x, EYE.z) + 0.16);
    local(LOOK, stage.turn, d, f, rover);
    LOOK.y = rover.y + e * k;
  };
  /** Standing on the ground, looking after it. */
  const stand = (eye: readonly number[], up: number, ahead = 0) => {
    const [a = 0, b = 0, c = 0] = eye;
    local(EYE, stage.heading, a, c, ZERO);
    local(LOOK, stage.turn, ahead, 0, rover);
    LOOK.y = rover.y + up * k;
    // Never behind a rise.
    let y = floor(EYE.x, EYE.z) + b * k;
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const rise = floor(mix(EYE.x, rover.x, t), mix(EYE.z, rover.z, t)) + 0.25;
      y = Math.max(y, rover.y + 0.5 * k + (rise - rover.y - 0.5 * k) / (1 - t));
    }
    EYE.y = y;
  };
  let fov = 40;
  switch (key) {
    case 'wide':
      stand([mix(-13, -11, s), 4.6, mix(25, 24, s)], 2.6, 4);
      fov = 34;
      break;
    case 'wheel':
      ride([mix(2.5, 2.1, s), 0.4, mix(2.75, 2.6, s)], [mix(0.1, 0.35, s), 0.52, 0.3]);
      fov = 42;
      break;
    case 'behind':
      ride([mix(-7.4, -6.9, s), mix(2.3, 2.9, s), mix(3.4, 2.9, s)], [5, 1.35, -3.0]);
      fov = 42;
      break;
    case 'front':
      stand([mix(8.4, 8.2, s), 0.8, 3.1], 1.02);
      fov = 34;
      break;
    case 'mast': {
      const [ex, ey] = stage.eyes;
      ride([ex / k + 0.12, ey / k + 0.04, 0], [ex / k + 9, mix(-1.2, -0.7, s), mix(-1.6, 0.8, s)]);
      fov = 60;
      break;
    }
    case 'dusk': {
      // Into the light. The Sun stands beside the rover, never behind its mast.
      const long = Math.hypot(sun.x, sun.z) || 1;
      const [ux, uz] = [sun.x / long, sun.z / long];
      const back = mix(9.4, 8.8, s) * k;
      const side = mix(2.1, 1.75, s) * k;
      EYE.set(rover.x - ux * back + uz * side, 0, rover.z - uz * back - ux * side);
      EYE.y = floor(EYE.x, EYE.z) + 0.62 * k;
      LOOK.set(rover.x - uz * 0.1 * k, rover.y + 1.55 * k, rover.z + ux * 0.1 * k);
      fov = 35;
      break;
    }
    case 'dig':
      ride([mix(-2.7, -2.5, s), 0.55, mix(2.7, 2.5, s)], [-0.6, 0.42, 0.7]);
      fov = 40;
      break;
    case 'caught':
    case 'shake':
      ride([mix(3.0, 2.75, s), 0.55, mix(2.7, 2.5, s)], [0.9, 0.3, 0.8]);
      fov = 34;
      break;
    case 'free':
      stand([-6.4, 1.3, 4.8], 0.85);
      fov = 38;
      break;
    case 'sleeps':
      stand([mix(7.8, 7.4, s), 1.3, mix(6.4, 6.0, s)], 1.0);
      fov = 34;
      break;
    case 'blind':
    case 'storm':
      stand([mix(-7.5, -7, s), 1.7, mix(11, 10.4, s)], 2.0, 2);
      fov = 36;
      break;
    case 'clears':
      stand([6.5, 1.1, 6.6], 1.1);
      fov = 36;
      break;
    case 'drag':
      ride([mix(-5.2, -4.8, s), mix(1.0, 1.25, s), mix(2.6, 2.3, s)], [0.6, 0.25, 0.4]);
      fov = 40;
      break;
    case 'work':
      ride(
        [mix(4.0, 3.5, s), mix(1.25, 0.95, s), mix(2.5, 2.0, s)],
        [mix(1.4, 1.9, s), mix(0.6, 0.34, s), -0.3],
      );
      fov = 38;
      break;
    case 'photo': {
      const [ex, ey, ez] = stage.eyes;
      local(EYE, stage.turn, ex / k + 0.25, ez / k, rover);
      if (stage.trouble === 'sand' || stage.trouble === 'wheel') {
        // A look down at its own wheel.
        local(EYE, stage.turn, 1.15, 2.15, rover);
        EYE.y = rover.y + 1.5 * k;
        local(LOOK, stage.turn, 0.72, 0.8, rover);
        LOOK.y = rover.y + 0.12;
        fov = 48;
      } else if (stage.far) {
        EYE.y = rover.y + ey;
        LOOK.copy(find);
        fov = 30;
      } else {
        // The stone lies in the lower half, and the valley goes on behind it.
        EYE.y = rover.y + ey * 0.92;
        const away = Math.hypot(find.x - EYE.x, find.z - EYE.z) || 1;
        const down = Math.tan(Math.atan((EYE.y - find.y) / away) - 0.15) * away;
        LOOK.set(mix(EYE.x, find.x, 1), EYE.y - down, mix(EYE.z, find.z, 1));
        fov = 56;
      }
      break;
    }
    case 'stand': {
      const slow = 0.5 + 0.5 * Math.sin(time * 0.045 - 1.2);
      stand([mix(7.4, 6.2, slow), mix(1.25, 1.6, slow), mix(4.6, 6.4, slow)], 1.0, -0.2);
      fov = 34;
      break;
    }
  }
  camera.position.copy(EYE);
  camera.up.set(0, 1, 0);
  camera.lookAt(LOOK);
  camera.fov = fov;
}
const ZERO = new Vector3();
