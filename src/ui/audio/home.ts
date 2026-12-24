import type { HomeNow } from '../../render/land/own/home/HomeScene.ts';
import { type Loop, duck, follow, loop, shot } from './engine.ts';

/** The engine, the fire around the capsule, the wind at the parachute and the sea below it. */
const LOOPS = ['roar', 'flame', 'deep', 'surf'] as const;

/** What a view begins with. */
const STARTS: Readonly<Record<string, readonly [name: string, gain: number, after?: number]>> = {
  night: ['radio', 0.6],
  burn: ['ignite', 0.5, 0.4],
  apart: ['parting', 0.7, 0.5],
  out: ['radio', 0.4],
  gone: ['blast-far', 0.6],
  blue: ['radio', 0.6],
  bang: ['parting', 0.9],
  knife: ['snap-metal', 0.9],
  opens: ['parting', 0.8],
  cheer: ['cheer', 0.8, 0.4],
  field: ['bird', 0.6],
  drift: ['weak', 0.4],
};

/** The way home as somebody inside would hear it: space is dull, the fire is loud, then nothing. */
export function createHomeSound() {
  let loops: Partial<Record<(typeof LOOPS)[number], Loop>> = {};
  let beat = '';
  let last = 0;
  const quiet = (seconds: number) => {
    for (const one of Object.values(loops)) one.stop(seconds);
    loops = {};
  };
  return {
    quiet,
    /** `lands` is the second of the film in which it touches the water or the ground. */
    follow(now: HomeNow, lands: number): void {
      if (now.beat !== beat) {
        beat = now.beat;
        const start = STARTS[beat];
        if (start) shot(start[0], { gain: start[1], after: start[2] ?? 0 });
      }
      if (last < lands && now.seconds >= lands && now.seconds - last < 0.6) {
        shot(beat === 'field' ? 'building' : 'splash', { gain: 0.9 });
        duck('bang', 1.5);
      }
      last = now.seconds;
      const silent = beat === 'silence' || beat === 'gone' || beat === 'drift';
      const inside = beat === 'window';
      const fire = silent ? 0 : Math.min(1, now.heat / 5e5);
      const low = ['blue', 'under', 'stuck', 'splash', 'cheer', 'opens', 'bang'].includes(beat);
      const levels = {
        roar: 0.45 * now.engine,
        flame: 0.7 * fire * (inside ? 1 : 0.7),
        deep: silent ? 0.12 : Math.min(0.8, 0.5 * now.engine + 0.7 * fire),
        surf: low && now.altitude < 0.4 ? 0.5 : 0,
      };
      for (const name of LOOPS) {
        const one = loops[name] ?? loop(name);
        if (!one) continue;
        loops[name] = one;
        follow(one.gain, levels[name], silent ? 0.25 : 0.1);
        // Through the wall of the capsule only the low part comes in.
        follow(one.tone, name === 'surf' ? 9000 : inside ? 900 : 2600);
      }
    },
  };
}
