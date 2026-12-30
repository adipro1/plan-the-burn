import type { TestKind } from '../../game/company/state.ts';
import { type Loop, follow, loop, shot } from './engine.ts';

/**
 * The sound of the test bench. It follows the lever: `set` can be called for every picture. The table
 * shakes with loose things on it, the chamber heats with metal that pings, the engine roars.
 */
export function createRattle(): { set(test: TestKind, level: number): void; stop(): void } {
  let loops: Loop[] = [];
  let kind: TestKind | null = null;
  let held = false;
  let nextPing = 0;
  const stop = () => {
    for (const one of loops) one.stop(0.35);
    loops = [];
    kind = null;
  };
  return {
    set(test, level) {
      const power = Math.abs(level);
      if (power > 0.06 !== held) {
        held = !held;
        shot(held ? 'lever' : 'release');
      }
      if (kind !== test || loops.length === 0) {
        if (power === 0) return;
        stop();
        const names = { shaking: ['shake', 'rattle'], firing: ['roar', 'flame'], vacuum: ['heat'] };
        loops = names[test].flatMap((name) => loop(name) ?? []);
        kind = test;
      }
      const [first, second] = loops;
      if (first) {
        const top = { firing: 0.55, vacuum: 1.3, shaking: 1.25 }[test];
        follow(first.gain, top * power ** 1.3, 0.07);
        follow(first.rate, (test === 'shaking' ? 0.7 : 0.85) + 0.45 * power, 0.09);
        if (test === 'vacuum') follow(first.tone, 500 + (level > 0 ? 6000 : 900) * power, 0.1);
        if (test === 'firing') follow(first.tone, 700 + 7000 * power, 0.1);
      }
      if (second) {
        // Loose parts begin to jump only when the table is quick enough.
        const jump = Math.max(0, (power - 0.25) / 0.75);
        follow(second.gain, test === 'shaking' ? 0.75 * jump ** 1.4 : 0.6 * power, 0.07);
        if (test === 'shaking') {
          follow(second.rate, 0.8 + 0.35 * power, 0.09);
          // The highest tones are only hiss, and the lever is held for a long time.
          follow(second.tone, 5200, 0.1);
        }
      }
      const now = performance.now();
      if (test === 'vacuum' && power > 0.3 && now > nextPing) {
        nextPing = now + 350 + 900 * Math.random() * (1.3 - power);
        shot('ping', { gain: 0.5 + power * 0.6, pan: Math.random() - 0.5 });
      }
    },
    stop,
  };
}
