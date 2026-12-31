import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import type { Room } from '../../../render/land/LandStage.ts';
import { Screen } from '../../../render/land/Screen.ts';
import { createNoise } from '../../../render/noise.ts';
import type { DriveStage } from './stage.ts';

/** A canvas without the land, for the lab page. */
export function labStage(): DriveStage & {
  readonly gl: WebGLRenderer;
  /** Draws so many pictures one after the other, each so many seconds later. */
  run(seconds: number, step?: number): number;
  hold(on: boolean): void;
} {
  const canvas = document.createElement('canvas');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%' });
  document.body.prepend(canvas);
  Object.assign(document.body.style, { margin: '0', background: '#000', overflow: 'hidden' });
  const gl = new WebGLRenderer({ canvas, antialias: false, depth: false });
  gl.toneMapping = ACESFilmicToneMapping;
  gl.autoClear = false;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = PCFShadowMap;
  gl.shadowMap.autoUpdate = false;
  gl.info.autoReset = false;
  const screen = new Screen();
  const noise = createNoise();
  const [wide, high] = [innerWidth, innerHeight];
  let room: Room | null = null;
  let still = false;
  let last = performance.now();
  const draw = (seconds: number) => {
    gl.info.reset();
    room?.draw(gl, screen, seconds, wide, high);
  };
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    const seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!still) draw(seconds);
  };
  requestAnimationFrame(tick);
  return {
    gl,
    space: { noise },
    furnish: (load) => load(gl, screen),
    async host(ready) {
      screen.resize(gl, 256, 144, 1, 1);
      const made = await ready(gl, screen);
      screen.resize(gl, wide, high, 1, 1);
      if (made) {
        room?.dispose?.();
        room = made;
      }
      return made;
    },
    run(seconds, step = 0.1) {
      still = true;
      const from = performance.now();
      let count = 0;
      for (let left = seconds; left > -1e-6; left -= step, count++) draw(step);
      // Only reading a dot makes the browser wait until all is drawn.
      const context = gl.getContext();
      context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, new Uint8Array(4));
      return (performance.now() - from) / count;
    },
    hold(on) {
      still = on;
    },
  };
}
