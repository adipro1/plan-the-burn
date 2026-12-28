import { type PerspectiveCamera, Vector3 } from 'three';
import type { MoonBeat } from './schedule.ts';

/** What a camera has to know. */
export interface Stage {
  readonly camera: PerspectiveCamera;
  /** The middle of the feet of the craft. */
  readonly craft: Vector3;
  /** 1 for the robot, more for the lander of the crew. */
  readonly size: number;
  readonly heightAt: (x: number, z: number) => number;
  /** Towards the Earth and the Sun. */
  readonly earth: Vector3;
  readonly sun: Vector3;
  /** Seconds that the film runs, and since the contact. */
  film: number;
  over: number;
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
export function aim(stage: Stage, key: MoonBeat, share: number): void {
  const { camera, craft, size, film, over } = stage;
  const s = smooth(0, 1, share);
  const c = craft;
  /** Never below the ground, however the ground is. */
  const stand = (x: number, z: number, high: number) => {
    let y = stage.heightAt(x, z) + high;
    // Never behind a rise either: from here the feet of the craft can be seen.
    for (let i = 1; i < 8; i++) {
      const k = i / 8;
      const rise = stage.heightAt(x + (c.x - x) * k, z + (c.z - z) * k) + 0.12 * size;
      const feet = stage.heightAt(c.x, c.z) + 0.25 * size;
      y = Math.max(y, feet + (rise - feet) / (1 - k));
    }
    EYE.set(x, Math.min(y, stage.heightAt(x, z) + 14 * size), z);
  };
  const by = (x: number, y: number, z: number) =>
    EYE.set(c.x + x * size, c.y + y * size, c.z + z * size);
  const at = (x: number, y: number, z: number) =>
    LOOK.set(c.x + x * size, c.y + y * size, c.z + z * size);
  switch (key) {
    case 'away':
      // Back over the craft to the Earth, which gets small.
      by(mix(5.6, 6.6, s), mix(1.5, 1.2, s), mix(3.6, 3.2, s));
      at(-1.6, mix(0.2, 0.35, s), mix(-0.4, -0.7, s));
      return put(camera, 40);
    case 'near':
      by(mix(-7.4, -6.6, s), mix(1.7, 1.3, s), mix(3.3, 3, s));
      at(2.6, 0.2, mix(-0.9, -1.2, s));
      return put(camera, 38);
    case 'behind':
      // From the side, so that the engine and the Earth that rises ahead are in one picture.
      by(mix(-3.4, -2.6, s), mix(1.4, 1.0, s), mix(6.2, 5.6, s));
      at(mix(2.1, 2.5, s), mix(-0.3, -0.05, s), -0.5);
      return put(camera, 42, share > 0.12 && share < 0.82 ? 0.0009 : 0, film);
    case 'orbit':
      by(mix(-5.2, -4.4, s), mix(4.4, 3.8, s), mix(5.2, 5.8, s));
      // It stays above the card with the first question.
      at(1.5, mix(-0.9, -1.9, s), -0.6);
      return put(camera, 46);
    case 'low':
      by(mix(-5.6, -5, s), mix(2.5, 2.2, s), mix(4.6, 4.2, s));
      at(1.8, mix(-0.7, -1.5, s), -0.5);
      return put(camera, 46);
    case 'round':
      by(mix(-5, -7, s), 1.8, mix(4, 5, s));
      at(2, -0.4, -0.4);
      return put(camera, 42);
    case 'brake':
      // The engine starts against the flight, and the ground runs away below.
      by(mix(5.6, 6.6, s), mix(3.3, 2.8, s), mix(4.4, 5.6, s));
      at(-1.4, -0.4, -0.9);
      return put(camera, 46, 0.0012, film);
    case 'high':
    case 'stopped':
    case 'look':
      by(mix(-7.6, -7, s), mix(4.4, 4, s), mix(5.4, 4.8, s));
      at(2.6, -0.9, -0.7);
      return put(camera, 46, key === 'stopped' ? 0 : 0.0009, film);
    case 'climb':
      by(mix(-6.8, -9, s), mix(-1.4, -3.4, s), mix(6, 7.5, s));
      at(1, 1.6, -0.5);
      return put(camera, 44, 0.0009, film);
    case 'over':
      // Over its shoulder, down to where it wants to go.
      by(mix(-8.6, -7.4, s), mix(4.6, 5.4, s), mix(4.6, 4, s));
      at(3.2, -1.4, -1.2);
      return put(camera, 48, 0.0006, film);
    case 'hover':
    case 'move': {
      // Straight down past its feet, so that the player sees the ground that they decide about.
      by(-5.4, 8.4, 3.4);
      at(0.9, -1.2, -0.9);
      return put(camera, 50, 0.0004, film);
    }
    case 'hold':
    case 'sink': {
      if (c.y > 21 * size && over < 0) {
        by(-6.4, 5.8, 5.2);
        at(1.6, -1.6, -1.1);
        return put(camera, 46, 0.0004, film);
      }
      // From the ground, as if somebody had been here first.
      const people = size > 1.2;
      // Whoever comes with people lands closer, in front of the crater that would fill the picture.
      if (people) stand(c.x + 4.2 * size, 7.4 * size, 1.5 * size);
      else stand(c.x + 4.2 * size, 11.2 * size, 1.25 * size);
      const rest = smooth(0, 2.5, over);
      LOOK.set(
        c.x + mix(1.1, 0.5, rest) * size,
        mix(Math.max(1.5 * size, c.y * 0.62 + 1.1 * size), 1.35 * size, rest),
        c.z - 0.6 * size,
      );
      return put(
        camera,
        people ? mix(52, 46, rest) : mix(40, 36, rest),
        over < 0 ? 0.0005 : 0.004 * Math.exp(-over * 6),
        film,
      );
    }
    case 'still': {
      // Far away and long: the small craft in front of everything that nobody has ever stood on.
      // Across the light, so that every stone and the craft itself lay down their long shadows.
      const far = mix(25, 21, s) * size;
      if (size > 1.2) {
        // The one of the crew is large enough to come near. Below it there is room for a question.
        const near = mix(11.5, 9.4, s) * size;
        stand(c.x + near * 0.5, near * 0.86, mix(2.5, 2.1, s) * size);
        LOOK.set(c.x + 0.7 * size, c.y + 0.1 * size, c.z);
        return put(camera, 34);
      }
      stand(c.x + far * 0.36, far * 0.93, mix(2.3, 1.9, s) * size);
      LOOK.set(c.x + 1.6 * size, c.y + 2.9 * size, c.z - 2.4 * size);
      return put(camera, 26);
    }
    case 'rover':
      stand(c.x + mix(6.6, 8.6, s) * size, mix(4.2, 4.6, s) * size, 0.7 * size);
      LOOK.set(c.x + mix(1.6, 4.1, s) * size, c.y + mix(0.95, 0.72, s) * size, c.z - 0.6 * size);
      return put(camera, 40);
    case 'photo': {
      // The first photo: the craft and the Earth, both in one picture.
      const { earth } = stage;
      const flat = Math.hypot(earth.x, earth.z);
      const far = 15 * size;
      const x = c.x - (earth.x / flat) * far - (earth.z / flat) * 2.4 * size;
      const z = c.z - (earth.z / flat) * far + (earth.x / flat) * 2.4 * size;
      stand(x, z, 0.75 * size);
      const up = Math.atan2(earth.y, flat);
      LOOK.copy(EYE).add(AHEAD.set(earth.x / flat, Math.tan(up * 0.5 + 0.012), earth.z / flat));
      return put(camera, Math.min(44, (up * 57.3 + 9) * 1.32));
    }
    case 'gone': {
      stand(c.x + 9 * size, 21 * size, 2 * size);
      // It follows what flies away.
      const away = 12 * smooth(0, 4.5, over);
      LOOK.set(c.x + 1 + away, mix(Math.max(2, c.y * 0.6), 2.2, smooth(0, 1.6, over)), c.z - 2);
      return put(camera, 42, over > 0 ? 0.006 * Math.exp(-over * 2.6) : 0, film);
    }
    case 'ladder':
      // First the boots and the ground, then the person.
      stand(
        mix(5.1, 6.4, smooth(0.45, 1, share)),
        mix(1.9, 3.4, smooth(0.45, 1, share)),
        mix(0.34, 1.1, smooth(0.4, 0.95, share)),
      );
      LOOK.set(3.15, mix(0.42, 1.15, smooth(0.4, 0.95, share)), 0);
      return put(camera, 40);
    case 'two':
      stand(mix(9.5, 13.5, s), mix(9.4, 9, s), 1.35);
      LOOK.set(mix(4.6, 8.6, s), 1.25, 1.4);
      return put(camera, 38);
    case 'flag':
      stand(mix(6.4, 6.1, s), mix(8.9, 8.4, s), 1.05);
      LOOK.set(8.2, 1.95, 2.4);
      return put(camera, 44);
    case 'stand': {
      // The Earth between the two of them. It is as high in the sky as it really is.
      const away = mix(9.6, 11.4, s);
      const x = 7.15 - ((away - 3.1) * stage.earth.x) / Math.max(0.3, -stage.earth.z);
      const side = mix(0.12, -0.12, s);
      stand(x + side, away, 0.75);
      LOOK.set(x + side - 0.75, 3.1, 0);
      return put(camera, 44);
    }
  }
}
const AHEAD = new Vector3();
