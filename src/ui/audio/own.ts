import { airDensity } from '../../sim/ascent.ts';
import { ownNow, useLand } from '../../state/landStore.ts';
import { type Loop, duck, follow, loop, shot } from './engine.ts';

const ENGINES = ['roar', 'crackle', 'flame', 'deep'] as const;
/** In the bunker, behind thick glass. */
const WALLS: readonly string[] = ['button', 'after'];
/** The camera flies along from here on, so less of the thunder reaches it. */
const ALONG: readonly string[] = [
  'beside',
  'climb',
  'cough',
  'cutoff',
  'thin',
  'strap',
  'split',
  'jam',
  'line',
  'up',
  'shell',
  'stiff',
  'leak',
  'proud',
  'push',
  'relight',
  'stop',
  'dry',
  'rise',
];
/** Something lets go in these views, or should. */
const PARTS: readonly string[] = ['part', 'strap', 'split', 'jam', 'shell', 'stiff', 'release'];

const QUIET: readonly string[] = ['round', 'sunrise', 'coast', 'glow', 'stray'];

/** An own rocket as a microphone next to the camera would hear it. A small one is a little lighter. */
export function createOwnSound() {
  let loops: Partial<Record<(typeof ENGINES)[number], Loop>> = {};
  let last = 0;
  let before = -9;
  let beat = '';
  const quiet = (seconds: number) => {
    for (const one of Object.values(loops)) one.stop(seconds);
    loops = {};
  };
  return {
    quiet,
    follow(): void {
      const { seconds, t, altitude, power, lossAt, touches, opens, lights } = ownNow;
      if (useLand.getState().mode !== 'launch') {
        quiet(0.4);
        last = 0;
        before = -9;
        beat = '';
        return;
      }
      // A jump of the film is not heard, only what it runs over.
      const runs = seconds > last && seconds - last < 0.6;
      const passes = (at: number) => runs && before < at && t >= at;
      const air = Math.sqrt(airDensity(Math.max(0, altitude)) / airDensity(0));
      if (passes(-4.4)) shot('valves', { gain: 0.8 });
      if (passes(lights)) shot('ignite', { gain: 0.85 });
      if (passes(lossAt)) {
        const slow = ownNow.beat === 'again';
        const loud = 0.25 + 0.75 * air;
        shot(slow ? 'blast-slow' : 'blast', { gain: 0.85 * loud });
        duck('bang', slow ? 3 : 5);
        if (!slow) shot('gasp', { after: 1.1, gain: 0.5 });
      }
      if (passes(opens)) shot('parting', { gain: 0.6 });
      if (runs && last < touches && seconds >= touches) shot('splash', { gain: 0.9 });
      if (ownNow.beat !== beat) {
        beat = ownNow.beat;
        if (beat === 'line') duck('sting', shot('cheer', { gain: 0.5 }));
        else if (beat === 'raise') shot('works', { gain: 0.9 });
        else if (beat === 'stands') shot('cheer', { gain: 0.7 });
        else if (beat === 'watch') shot('valves', { gain: 0.9 });
        else if (beat === 'button') shot('lever', { after: 0.75, gain: 1 });
        else if (beat === 'after') shot('radio', { gain: 0.7 });
        else if (beat === 'orbit') duck('sting', shot('cheer', { after: 0.5, gain: 0.7 }));
        else if (PARTS.includes(beat)) shot('parting', { after: 0.25, gain: 0.6 });
        // Up there it is quiet.
        else if (seconds > 1 && !QUIET.includes(beat)) shot('radio', { gain: 0.7 });
      }
      const near =
        power *
        (WALLS.includes(beat)
          ? 0.5
          : ALONG.includes(beat) && lights < 0
            ? 0.12 + 0.5 * air
            : beat === 'away'
              ? 0.8
              : 1);
      if (power > 0.01) {
        const wanted = {
          roar: 0.75 * near,
          crackle: 1.5 * near * air,
          flame: 0.5 * near,
          deep: 0.35 * near,
        };
        for (const name of ENGINES) {
          const made = loops[name] ?? loop(name);
          if (!made) continue;
          loops[name] = made;
          follow(made.gain, wanted[name]);
          const tone = 700 + 11000 * near * air;
          if (name !== 'deep')
            follow(made.tone, name === 'crackle' ? Math.min(20000, tone * 2.5) : tone, 0.2);
        }
      } else quiet(0.35);
      last = seconds;
      before = t;
    },
  };
}
