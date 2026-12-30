import type { MarsNow } from '../../render/mars/MarsScene.ts';
import { type Loop, follow, loop, shot } from './engine.ts';

const LOOPS = ['roar', 'flame', 'deep'] as const;
/** What a view begins with. */
const STARTS: Readonly<Record<string, readonly [name: string, gain: number, after?: number]>> = {
  edge: ['radio', 0.5],
  opens: ['parting', 0.9],
  drops: ['parting', 0.6],
  held: ['snap-metal', 0.6],
  leaves: ['parting', 0.8],
  photo: ['note', 0.6],
};

/** The landing as a microphone on board would hear it: the fire, the thin wind, the engines. */
export function createMarsSound() {
  let loops: Partial<Record<(typeof LOOPS)[number], Loop>> = {};
  let beat = '';
  let last = 0;
  const quiet = (seconds: number) => {
    for (const one of Object.values(loops)) one.stop(seconds);
    loops = {};
  };
  return {
    quiet,
    /** `lands` is the second of the film in which it touches the ground. */
    follow(now: MarsNow, lands: number, lost: boolean): void {
      if (now.beat !== beat) {
        beat = now.beat;
        const start = STARTS[beat];
        if (start && !(lost && beat === 'photo'))
          shot(start[0], { gain: start[1], after: start[2] ?? 0 });
      }
      if (last < lands && now.seconds >= lands && now.seconds - last < 0.6)
        shot(lost ? 'blast-far' : 'snap-metal', { gain: lost ? 0.8 : 0.35 });
      last = now.seconds;
      const fire = Math.min(1, now.heat / 5e5);
      const levels = {
        // Thin air carries little of it.
        roar: 0.34 * now.engine,
        flame: 0.6 * fire + 0.16 * now.thick,
        deep: Math.min(0.75, 0.65 * fire + 0.4 * now.engine + 0.25 * now.thick),
      };
      for (const name of LOOPS) {
        const one = loops[name] ?? loop(name);
        if (!one) continue;
        loops[name] = one;
        follow(one.gain, levels[name], 0.12);
        follow(one.tone, 1900);
      }
    },
  };
}
