import type { CrewNow } from '../../render/land/own/crew/CrewScene.ts';
import { type Loop, duck, follow, loop, shot } from './engine.ts';

/** The engine, the fire around the capsule, the wind at the parachute and the sea below it. */
const LOOPS = ['roar', 'flame', 'deep', 'surf'] as const;

/** What a view begins with. */
const STARTS: Readonly<Record<string, readonly [name: string, gain: number, after?: number]>> = {
  dawn: ['bird', 0.5],
  hatch: ['parting', 0.4, 4],
  town: ['cheer', 0.4],
  pulled: ['ignite', 1],
  turned: ['parting', 0.7, 0.5],
  quiet: ['radio', 0.5],
  round: ['radio', 0.4],
  burn: ['ignite', 0.5, 0.4],
  apart: ['parting', 0.7, 0.5],
  gone: ['blast-far', 0.6],
  cloth: ['parting', 0.9, 0.8],
  under: ['radio', 0.6],
  boat: ['cheer', 0.8, 0.4],
  parade: ['cheer', 1],
};
const SILENT: ReadonlySet<string> = new Set(['silence', 'gone', 'hush', 'shore', 'earth']);
const NEAR_SEA: ReadonlySet<string> = new Set(['splash', 'boat', 'shore', 'dawn']);

/** Somebody inside hears it. Space is dull, the fire is loud, and a loss makes no sound at all. */
export function createCrewSound() {
  let loops: Partial<Record<(typeof LOOPS)[number], Loop>> = {};
  let beat = '';
  let last = 0;
  const quiet = (seconds: number) => {
    for (const one of Object.values(loops)) one.stop(seconds);
    loops = {};
  };
  return {
    quiet,
    /** `lands` is the second of the film in which it touches the water. */
    follow(now: CrewNow, lands: number): void {
      if (now.beat !== beat) {
        beat = now.beat;
        const start = STARTS[beat];
        if (start) shot(start[0], { gain: start[1], after: start[2] ?? 0 });
      }
      if (last < lands && now.seconds >= lands && now.seconds - last < 0.6) {
        shot('splash', { gain: 0.9 });
        duck('bang', 1.5);
      }
      last = now.seconds;
      const silent = SILENT.has(beat);
      const inside = beat === 'window';
      const fire = silent ? 0 : Math.min(1, now.heat / 5e5);
      const levels = {
        roar: (beat === 'burn' ? 0.45 : 1) * now.engine,
        flame: 0.7 * fire * (inside ? 1 : 0.7),
        deep: silent ? 0.1 : Math.min(0.8, 0.5 * now.engine + 0.7 * fire),
        surf: NEAR_SEA.has(beat) ? 0.45 : 0,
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
