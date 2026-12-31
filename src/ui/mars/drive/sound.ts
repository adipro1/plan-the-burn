import type { DriveNow } from '../../../render/mars/drive/DriveScene.ts';
import type { Heard } from '../films/sound.ts';

/** The wind and the wheels as a rover on Mars has recorded them. Hardly more than nothing, on purpose. */
export const driveSound =
  (now: DriveNow, live: () => boolean): Heard =>
  (sound) => {
    const on = live() ? 1 : 0;
    // Under a closed picture the wheels are far away.
    const near = now.view === 'wheel' || now.view === 'caught' || now.view === 'dig' ? 1 : 0.55;
    sound.level('mars-wind', on * (0.3 + 0.75 * now.storm), 0.8);
    sound.level('mars-creak', on * near * Math.min(0.7, 0.55 * now.speed + 0.5 * now.spins), 0.3);
    // The drill shakes the whole rover.
    sound.level('mars-engine', on * 0.05 * now.drill, 0.3);
  };
