import type { ComebackNow } from '../../render/land/own/comeback/ComebackScene.ts';
import { type Loop, duck, follow, loop, shot } from './engine.ts';

/** The engines, the air that rushes past, the low part of both, and the sea around the ship. */
const LOOPS = ['roar', 'flame', 'deep', 'surf'] as const;

/** What a view begins with. */
const STARTS: Readonly<Record<string, readonly [name: string, gain: number, after?: number]>> = {
  parted: ['parting', 0.7],
  back: ['ignite', 0.6, 0.5],
  high: ['radio', 0.5],
  entry: ['ignite', 0.7, 0.7],
  clouds: ['radio', 0.5],
  light: ['ignite', 0.8, 1.1],
  joy: ['cheer', 0.9],
  home: ['bird', 0.5],
};

/** The way back as it would be heard from beside it: dull in space, loud below, and then quiet. */
export function createComebackSound() {
  let loops: Partial<Record<(typeof LOOPS)[number], Loop>> = {};
  let beat = '';
  let last: ComebackNow = {
    beat: 'parted',
    altitude: 0,
    speed: 0,
    left: 0,
    engine: 0,
    heat: 0,
    seconds: 0,
    over: -1,
    bang: -1,
  };
  const quiet = (seconds: number) => {
    for (const one of Object.values(loops)) one.stop(seconds);
    loops = {};
  };
  return {
    quiet,
    follow(now: ComebackNow, wet: boolean): void {
      if (now.beat !== beat) {
        beat = now.beat;
        const start = STARTS[beat];
        if (start) shot(start[0], { gain: start[1], after: start[2] ?? 0 });
      }
      const slow = beat === 'again';
      const same = now.seconds - last.seconds < 0.6 && beat === last.beat;
      if (same && last.over < 0 && now.over >= 0 && now.bang < 0)
        shot(wet ? 'splash' : 'building', { gain: slow ? 0.4 : 0.8 });
      if (same && last.bang < 0 && now.bang >= 0 && beat !== 'after') {
        shot('blast-far', { gain: slow ? 0.4 : 1 });
        if (!slow) duck('bang', 1.5);
      }
      last = { ...now };
      const space = now.altitude > 25;
      const rush = Math.min(1, now.speed / 320) * (space ? 0.3 + now.heat : now.over > 0 ? 0 : 0.8);
      const levels = {
        roar: (space ? 0.35 : 0.9) * now.engine * (slow ? 0.35 : 1),
        flame: 0.45 * rush,
        deep: Math.min(0.9, 0.6 * now.engine + 0.6 * now.heat),
        surf: now.altitude < 0.3 && beat !== 'home' ? 0.4 : 0,
      };
      for (const name of LOOPS) {
        const one = loops[name] ?? loop(name);
        if (!one) continue;
        loops[name] = one;
        follow(one.gain, levels[name], 0.1);
        follow(one.tone, name === 'surf' ? 9000 : space ? 1400 : slow ? 900 : 5200);
      }
    },
  };
}
