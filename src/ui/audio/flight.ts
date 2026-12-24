import type { LandStage } from '../../render/land/LandStage.ts';
import { HOLD } from '../../render/land/LandStage.ts';
import { IGNITION } from '../../render/land/Launcher.ts';
import { airDensity } from '../../sim/ascent.ts';
import { flightNow, useLand } from '../../state/landStore.ts';
import { type Loop, duck, follow, loop, shot } from './engine.ts';
import { engines } from './mix.ts';

const ENGINES = ['roar', 'crackle', 'flame', 'deep', 'far'] as const;

/** The launch as a microphone next to the camera would hear it. */
export function createFlightSound(stage: LandStage) {
  let loops: Partial<Record<(typeof ENGINES)[number], Loop>> = {};
  let last = HOLD;
  let caption: string | null = null;

  /** True in the frame in which the film passes a moment. A jump over it does not count. */
  const passes = (at: number, t: number) => last < at && t >= at && t - last < 3;

  const quiet = (seconds: number) => {
    for (const one of Object.values(loops)) one.stop(seconds);
    loops = {};
  };

  return {
    quiet,
    follow(mode: 'ready' | 'launch' | 'done'): void {
      const { launch } = stage;
      const { ascent } = launch;
      const { boosterCutoff, fairing } = ascent.events;
      const t = mode === 'launch' ? flightNow.t : mode === 'done' ? launch.end : HOLD;
      if (mode === 'launch') {
        if (passes(-6, t)) shot('valves');
        if (passes(IGNITION, t)) shot('ignite');
        if (passes(DISTANT, t)) shot('gasp', { gain: 0.35 });
        if (passes(boosterCutoff, t)) shot('parting', { gain: 0.7 });
        if (passes(fairing, t)) shot('parting', { gain: 0.5 });
        for (const { at, loud, slow } of launch.bangs)
          if (passes(at, t)) {
            // From the land it comes late and deep, high up there is hardly any air to carry it.
            const far = !slow && at > 8.5 && at < 40;
            const name = slow ? 'blast-slow' : far ? 'blast-far' : 'blast';
            shot(name, { gain: (0.35 + 0.65 * loud) * (far ? 1.6 : slow ? 0.85 : 1) });
            duck('bang', slow ? 3 : 5);
            if (!slow) shot('gasp', { after: 1.1, gain: 0.5 });
          }
      }
      const power = (at: number) =>
        at < IGNITION || at > Math.min(boosterCutoff, launch.lossAt)
          ? 0
          : Math.min(1, (at - IGNITION) / 1.6);
      const air = airDensity(launch.state(t).altitude) / airDensity(0);
      const mix = engines(t, boosterCutoff, air, power);
      if (t < boosterCutoff && mode !== 'done') {
        for (const name of ENGINES) {
          const made = loops[name] ?? loop(name);
          if (!made) continue;
          loops[name] = made;
          follow(made.gain, mix[name]);
          // Snaps need their highest tones, or they turn into knocks.
          const tone = name === 'crackle' ? Math.min(20000, mix.tone * 2.5) : mix.tone;
          if (name !== 'deep' && name !== 'far') follow(made.tone, tone, 0.2);
        }
      } else quiet(0.4);

      const now = useLand.getState().caption;
      if (now !== caption && mode === 'launch') {
        if (now === 'signal') {
          shot('radio');
          shot('signal', { after: 0.4 });
          shot('control', { after: 2 });
        } else if (now === 'weak') shot('weak', { after: 0.2 });
        else if (now) {
          // Only a click of the radio: the words are read, not heard. In space the music stays.
          shot('radio', { gain: t < IGNITION || t > boosterCutoff ? 1 : 0.7 });
          if (t < boosterCutoff) duck('voice', 0.4);
        }
      }
      caption = now;
      last = t;
    },
  };
}

/** From here on the film is seen from the player's land, where the guests stand. */
const DISTANT = 8.6;
