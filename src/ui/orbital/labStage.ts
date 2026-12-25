import { ACESFilmicToneMapping, PCFShadowMap, WebGLRenderer } from 'three';
import type { Room } from '../../render/land/LandStage.ts';
import { Planet } from '../../render/land/Planet.ts';
import { Screen } from '../../render/land/Screen.ts';
import { createNoise } from '../../render/noise.ts';
import type { OrbitStage } from './stage.ts';

/** A canvas with the Earth on it and nothing of the land, for the lab page. */
export async function labStage(): Promise<
  OrbitStage & {
    readonly gl: WebGLRenderer;
    room(): Room | null;
    run(seconds: number, step?: number): void;
    play(): void;
  }
> {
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
  const noise = createNoise();
  const planet = new Planet(noise, { latitude: 40, longitude: 10 });
  const screen = new Screen();
  await planet.load();
  const [wide, high] = [innerWidth, innerHeight];
  screen.resize(gl, wide, high, 1, 1);
  planet.width = Math.round(wide * 0.6);
  planet.height = Math.round(high * 0.6);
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
    space: { planet, noise },
    async host(ready) {
      const made = await ready(gl, screen);
      if (made) room = made;
      return made;
    },
    room: () => room,
    run(seconds, step = 0.1) {
      still = true;
      for (let left = seconds; left > 0; left -= step) draw(step);
    },
    play() {
      still = false;
    },
  };
}
