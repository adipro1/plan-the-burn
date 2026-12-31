import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import type { Room } from '../../../render/land/LandStage.ts';
import { Screen } from '../../../render/land/Screen.ts';
import { createNoise } from '../../../render/noise.ts';
import type { FilmStage } from './stage.ts';

/** A canvas without the land that shows one film after the other, for the lab page. */
export function labPage() {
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
  const [wide, high] = [innerWidth, innerHeight];
  screen.resize(gl, wide, high, 1, 1);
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
  const stage: FilmStage = {
    space: { noise: createNoise() },
    async host(ready) {
      const made = await ready(gl, screen);
      if (made) {
        room?.dispose?.();
        room = made;
        made.on = true;
      }
      return made;
    },
  };
  return {
    gl,
    stage,
    room: () => room,
    /** Stops the film; `draw` shows one picture of it. */
    stop: () => {
      still = true;
    },
    play: () => {
      still = false;
    },
    draw,
    /** ms for a picture, with everything done that the chip has to do for it. */
    time(count = 4): number {
      const dot = new Uint8Array(4);
      const wait = () => gl.getContext().readPixels(0, 0, 1, 1, 6408, 5121, dot);
      draw(0);
      wait();
      const from = performance.now();
      for (let i = 0; i < count; i++) {
        draw(0);
        wait();
      }
      return Math.round((performance.now() - from) / count);
    },
  };
}
