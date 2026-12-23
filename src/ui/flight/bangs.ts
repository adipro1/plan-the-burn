import type { LandStage } from '../../render/land/LandStage.ts';
import type { LandSound } from '../land/sound.ts';

let last = 0;

/** Plays the sound of a blast when the film passes the moment in which it is heard. */
export function hearBangs(sound: LandSound, stage: LandStage, t: number): void {
  for (const { at, loud, slow } of stage.launch.bangs)
    if (last < at && t >= at && t - last < 3) sound.bang(loud, slow);
  last = t;
}
