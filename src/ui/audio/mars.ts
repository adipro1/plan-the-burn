import type { MarsNow } from '../../render/mars/MarsScene.ts';
import { type Loop, follow, loop, shot } from './engine.ts';

const LOOPS = ['mars-wind', 'mars-fire', 'mars-engine', 'mars-creak'] as const;
type Name = (typeof LOOPS)[number];
/** What a view begins with. */
const STARTS: Readonly<Record<string, readonly [name: string, gain: number, after?: number]>> = {
  edge: ['radio', 0.3],
  opens: ['mars-chute', 1],
  drops: ['mars-lets-go', 1],
  leaves: ['mars-lets-go', 0.9],
};
const ROPES: ReadonlySet<string> = new Set(['ropes', 'calm', 'touch']);
const DOWN: ReadonlySet<string> = new Set(['touch', 'still', 'photo', 'gone']);

/** How loud each loop is at a moment. 1 is as it was mixed. */
export function marsLevels(now: MarsNow, lands: number, waits: boolean): Record<Name, number> {
  const fire = Math.min(1, now.heat / 5e5) ** 0.8;
  const engine = Math.min(1, now.engine * 1.5);
  const down = now.seconds >= lands;
  // While the player thinks, everything steps back.
  const back = waits ? 0.45 : 1;
  return {
    // Behind the engines nobody hears it. When they are gone, it is all that is left.
    'mars-wind':
      (now.beat === 'near' ? 0 : down ? 1.25 : 0.25 + 0.75 * now.thick * (1 - fire)) *
      (1 - 0.7 * engine) *
      back,
    'mars-fire': (fire + 0.22 * now.thick * (1 - fire)) * back,
    'mars-engine': (now.beat === 'touch' && down ? 0.6 : 1) * engine * back,
    'mars-creak': ROPES.has(now.beat) && !down ? back : 0,
  };
}

/** The landing as a microphone on board would hear it: the fire, the thin wind, the engines. */
export function createMarsSound() {
  let loops: Partial<Record<Name, Loop>> = {};
  let beat = '';
  let last = 0;
  const quiet = (seconds: number) => {
    for (const one of Object.values(loops)) one.stop(seconds);
    loops = {};
  };
  return {
    quiet,
    /** `lands` is the second of the film in which it touches the ground. */
    follow(now: MarsNow, lands: number, end: string | null, waits: boolean): void {
      if (now.beat !== beat) {
        beat = now.beat;
        const start = STARTS[beat];
        if (start) shot(start[0], { gain: start[1], after: start[2] ?? 0 });
      }
      if (last < lands && now.seconds >= lands && now.seconds - last < 0.6) {
        shot(end === 'lost' ? 'mars-lost' : 'mars-stands');
        // The people at home hold their breath, and then they do not.
        if (end !== 'lost') shot('control', { gain: end === 'success' ? 0.7 : 0.35, after: 2.2 });
      }
      last = now.seconds;
      const levels = marsLevels(now, lands, waits);
      // Up is quick enough for the picture, down is slow: a cut of the film is no cut of the sound.
      for (const name of LOOPS) {
        const one = loops[name] ?? loop(name);
        if (!one) continue;
        loops[name] = one;
        follow(one.gain, levels[name], DOWN.has(beat) ? 0.7 : 0.35);
      }
    },
  };
}

/** The loops and single sounds of a film that says itself how loud each one is. */
export function createFilmSound() {
  const loops = new Map<string, Loop>();
  return {
    level(name: string, gain: number, quick = 0.35): void {
      let one = loops.get(name);
      if (!one) {
        // What is not heard yet is not started either.
        if (gain < 0.004) return;
        const made = loop(name);
        if (!made) return;
        loops.set(name, (one = made));
      }
      follow(one.gain, gain, quick);
    },
    quiet(seconds: number): void {
      for (const one of loops.values()) one.stop(seconds);
      loops.clear();
    },
  };
}
export type FilmSound = ReturnType<typeof createFilmSound>;
