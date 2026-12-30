import { type PerspectiveCamera, Vector3 } from 'three';
import type { MarsBeat } from './schedule.ts';

/** What a camera has to know. */
export interface Stage {
  readonly camera: PerspectiveCamera;
  /** The ground under the wheels while the rover hangs right below its crane. */
  readonly craft: Vector3;
  /** The ground under the wheels of the rover, wherever it hangs. */
  readonly rover: Vector3;
  readonly heightAt: (x: number, z: number) => number;
  /** Seconds that never stop, and since the contact. */
  film: number;
  over: number;
  /** How hard the air shakes it, 0 to 1. */
  rattle: number;
}

const EYE = new Vector3();
const LOOK = new Vector3();
const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};
const mix = (a: number, b: number, s: number) => a + (b - a) * s;

function put(camera: PerspectiveCamera, fov: number, shake = 0, time = 0): void {
  camera.position.copy(EYE);
  camera.up.set(0, 1, 0);
  camera.lookAt(LOOK);
  camera.fov = fov;
  if (shake <= 0) return;
  camera.rotateX(shake * (Math.sin(time * 41) + 0.6 * Math.sin(time * 67.3)));
  camera.rotateY(shake * (Math.sin(time * 37.7) + 0.6 * Math.sin(time * 59.1)));
}

/** Every view of the film. The flight goes towards +x, and the Sun stands behind it on the side of +z. */
export function aim(stage: Stage, key: MarsBeat, share: number): void {
  const { camera, craft: c, rover: r, film, over, rattle } = stage;
  const s = smooth(0, 1, share);
  const by = (x: number, y: number, z: number) => EYE.set(c.x + x, c.y + y, c.z + z);
  const at = (x: number, y: number, z: number) => LOOK.set(c.x + x, c.y + y, c.z + z);
  /** On the ground, however it is, and never behind a rise. */
  const stand = (x: number, z: number, high: number) => {
    const foot = stage.heightAt(x, z);
    let y = foot + high;
    const feet = stage.heightAt(r.x, r.z) + 0.4;
    for (let i = 1; i < 8; i++) {
      const k = i / 8;
      const rise = stage.heightAt(x + (r.x - x) * k, z + (r.z - z) * k) + 0.2;
      y = Math.max(y, feet + (rise - feet) / (1 - k));
    }
    EYE.set(x, Math.min(y, foot + 14), z);
  };
  switch (key) {
    case 'near':
      by(mix(-9.5, -8, s), mix(3.6, 3.1, s), mix(6.4, 5.8, s));
      at(3.2, mix(0.6, -0.2, s), -1.9);
      return put(camera, 42);
    case 'edge':
      by(mix(-11, -9.5, s), mix(3.8, 3.4, s), mix(8, 7.4, s));
      at(2.6, 0.2, -0.8);
      return put(camera, 42, 0.0006 * rattle, film);
    case 'fire':
      // Beside it and a little ahead, so that the glowing shield and the long tail are both there.
      by(mix(7.5, 4.6, s), mix(0.4, 1.4, s), mix(12.5, 14, s));
      at(mix(-1.4, -2.6, s), mix(0.9, 1.3, s), 0);
      return put(camera, 44, 0.004 * rattle, film);
    case 'slower':
      by(mix(-9.5, -8.6, s), mix(5.6, 5, s), mix(8.6, 9.2, s));
      at(3.4, -1.4, -1.2);
      return put(camera, 46, 0.001, film);
    case 'opens':
      // From behind and below the cloth, which shoots out towards the lens.
      by(mix(9, 17, s), mix(7, 21, s), mix(22, 57, s));
      at(mix(-4, -11, s), mix(5, 14, s), 0);
      return put(camera, 52, 0.003 * (1 - s), film);
    case 'twist':
      by(mix(15, 13, s), mix(12, 10, s), mix(42, 39, s));
      at(-7, 18, 0);
      return put(camera, 62, 0.0012, film);
    case 'held':
      by(mix(7.6, 7, s), mix(-1.4, -1.8, s), mix(7.4, 6.8, s));
      at(-0.4, 0.8, 0);
      return put(camera, 40, 0.001, film);
    case 'drops':
      // Down past the shell: the shield falls away and gets small over the land.
      by(mix(-3, -4, s), mix(6.5, 8.5, s), mix(12, 11, s));
      at(mix(1.5, 5.5, s), mix(-1.5, -5, s), -1);
      return put(camera, 50, 0.0008, film);
    case 'hang':
      by(mix(-40, -35, s), mix(21, 19, s), mix(50, 46, s));
      at(2, mix(18, 17, s), -5);
      return put(camera, 46, 0.0004, film);
    case 'leaves':
      by(mix(8.5, 11, s), mix(-0.5, 1.8, s), mix(11, 14, s));
      at(-1, mix(3.4, 4.6, s), 0);
      return put(camera, 44, 0.0014, film);
    case 'fly':
      by(-11.5, 5.4, 7.2);
      at(4.6, -1.2, -1.8);
      return put(camera, 46, 0.0007, film);
    case 'hover':
    case 'move':
      // Straight down past the wheels, so that the player sees the ground that they decide about.
      by(-7.6, 10.5, 5);
      at(1.4, -2.5, -1.4);
      return put(camera, 52, 0.0005, film);
    case 'sink':
      by(mix(9, 10, s), mix(-1.5, 0.5, s), mix(12, 13, s));
      at(-1, 0.6, -1);
      return put(camera, 44, 0.0005, film);
    case 'ropes':
      // Under the crane: the rover comes down past the lens.
      by(mix(7, 8, s), mix(-1.4, -4, s), mix(8, 10, s));
      at(-0.6, mix(0.2, -3.6, s), 0);
      return put(camera, 58, 0.0006, film);
    case 'calm':
      by(9, -5.5, 12.5);
      at(-0.4, -3.2, 0);
      return put(camera, 50, 0.0005, film);
    case 'touch': {
      stand(r.x + 8.4, 14.5, 1.15);
      const rest = smooth(1, 4.5, over);
      LOOK.set(r.x - 0.6, stage.heightAt(r.x, 0) + mix(mix(5.4, 4.7, s), 2.6, rest), -0.8);
      return put(camera, mix(44, 40, rest), over < 0 ? 0.0006 : 0.003 * Math.exp(-over * 5), film);
    }
    case 'still':
      stand(r.x + mix(6.6, 5.4, s), mix(6.4, 6.9, s), mix(1.15, 1.3, s));
      LOOK.set(r.x + 0.1, r.y + 0.95, r.z - 0.3);
      return put(camera, 36);
    case 'photo':
      // What its own eyes see: a piece of its deck, a wheel, and all that lies ahead.
      EYE.set(r.x + 0.5, r.y + 2.25, r.z + 0.4);
      LOOK.set(r.x + 6, r.y + 0.9, r.z - 2.1);
      return put(camera, 58);
    case 'gone': {
      stand(r.x + 10, 21, 2.2);
      LOOK.set(r.x, mix(Math.max(3, r.y * 0.72), 3.2, smooth(0, 1.6, over)), -2);
      return put(camera, 42, over > 0 ? 0.006 * Math.exp(-over * 2.6) : 0, film);
    }
  }
}
