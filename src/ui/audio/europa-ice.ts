import { audio, busOf, follow, shot } from './engine.ts';
import type { FilmSound } from './mars.ts';

/**
 * What the films at the ice sound like. There is no air: everything comes through the hull, over the
 * radio, or from a piano in an empty hall.
 */
type Heard = (sound: FilmSound, beat: string | null) => void;
interface Of<Now> {
  readonly now: Now;
}

/** A hull that hums lower and louder the closer the ice is. Radiation ticks on the plates. */
export const diveSound = (
  { now }: Of<{ close: number; beat: string; waits: number }>,
  risk: number,
): Heard => {
  let next = 1.5;
  let last = performance.now();
  return (sound, beat) => {
    const since = (performance.now() - last) / 1000;
    last = performance.now();
    sound.level('mars-engine', 0.05 + 0.2 * now.close, 0.5);
    sound.level('mars-wind', now.beat === 'saves' ? 0 : 0.16 + 0.5 * now.close, 0.6);
    sound.level('mars-creak', now.close * (0.12 + 0.5 * risk), 0.6);
    // The radar: a small soft knock, again and again, quicker near the ice.
    next -= Math.min(0.1, since);
    if (next < 0 && now.beat !== 'falls' && now.beat !== 'answers' && now.beat !== 'saves') {
      shot('tap', { gain: 0.16 + 0.1 * now.close, pan: 0.45 });
      next = 1.25 - 0.75 * now.close;
    }
    if (beat === 'falls') shot('radio', { gain: 0.28, after: 0.5 });
    if (beat === 'skims') shot('control', { gain: 0.28, after: 0.6 });
    if (beat === 'lowest') shot('note', { gain: 0.38, after: 0.3 });
    if (beat === 'leaves') shot('release', { gain: 0.16, after: 0.2 });
  };
};
/** One find lands in the memory. Each is a little higher than the one before. */
export const findSound = (index: number): void => {
  shot('tick', { gain: 0.5, pan: 0.3 - index * 0.05 });
};
/** The memory goes dark: a switch, and a low sigh of metal. No alarm. */
export const lostSound = (): void => {
  shot('mars-lets-go', { gain: 0.4 });
  shot('mars-lost', { gain: 0.3, after: 0.15 });
  shot('weak', { gain: 0.25, after: 1.1 });
};
export const troubleSound = (): void => {
  shot('weak', { gain: 0.35 });
  shot('ooh', { gain: 0.14, after: 0.5 });
};
/** The sign of a trouble can be heard as well: it ticks quicker and quicker, or it calms down. */
export const signSound = (): ((bad: boolean, waits: number) => void) => {
  let next = 0.6;
  return (bad, waits) => {
    if (waits < next) return;
    next = waits + (bad ? Math.max(0.24, 1 - 0.1 * waits) : Math.min(2.2, 0.4 + 0.19 * waits));
    shot('tick', { gain: 0.34, pan: 0.5 });
  };
};
export const answerSound = (well: boolean): void => {
  shot(well ? 'note' : 'crack', { gain: well ? 0.45 : 0.3, after: 0.4 });
  if (well) shot('control', { gain: 0.3, after: 0.9 });
};

/** Notes of a slow chord, as quiet as breath. Made here, because a recording would need a tune. */
const CHORD = [73.42, 110, 146.83, 220, 277.18] as const;
/** A soft tone that swells and fades: the only music of the last dive. */
export function deepTone(): { level(gain: number, open: number): void; stop(): void } {
  const now = audio();
  const out = busOf('effects');
  if (!now || !out) return { level: () => undefined, stop: () => undefined };
  const sum = now.createGain();
  const filter = now.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 180;
  sum.gain.value = 0;
  sum.connect(filter).connect(out);
  const nodes = CHORD.flatMap((hertz, i) =>
    [-1, 1].map((side) => {
      const node = now.createOscillator();
      const gain = now.createGain();
      // Two that are never quite the same, so that the tone breathes.
      node.frequency.value = hertz * (1 + side * 0.0016);
      node.type = 'sine';
      gain.gain.value = 0.05 / (1 + i * 0.55);
      node.connect(gain).connect(sum);
      node.start();
      return node;
    }),
  );
  return {
    level(gain, open) {
      follow(sum.gain, gain, gain > 0 ? 1.4 : 0.35);
      follow(filter.frequency, 120 + 900 * open, 1.6);
    },
    stop() {
      follow(sum.gain, 0, 0.5);
      for (const node of nodes) node.stop(now.currentTime + 3);
      setTimeout(() => filter.disconnect(), 3200);
    },
  };
}

export const lastSound = ({ now }: Of<{ close: number; beat: string; dark: boolean }>): Heard => {
  let dark = false;
  return (sound, beat) => {
    const flies = now.beat === 'falls' || now.beat === 'lowest';
    sound.level('mars-wind', flies ? 0.2 + 0.5 * now.close : 0, flies ? 0.6 : 1.6);
    sound.level('mars-engine', flies ? 0.22 * now.close : 0, 1);
    if (beat === 'falls') shot('radio', { gain: 0.25, after: 0.5 });
    if (beat === 'turns') shot('snap-panel', { gain: 0.2 });
    if (beat === 'bottom') shot('note', { gain: 0.5, after: 0.25 });
    if (!dark && now.dark) {
      shot('mars-lets-go', { gain: 0.45 });
      shot('weak', { gain: 0.25, after: 1.2 });
    }
    if (dark && !now.dark) shot('tap', { gain: 0.5 });
    dark = now.dark;
    // Nothing at all is heard while something is there that nobody can explain.
    if (beat === 'end') shot('note', { gain: 0.32, after: 0.8 });
  };
};

/** The heartbeat of the ship: one soft signal for every time that it is seen. */
export const pulseSound = (strong: number): void => {
  shot('signal', { gain: 0.16 * strong });
};
export const goodbyeSound = ({ now }: Of<{ pressed: number }>): Heard => {
  let pressed = now.pressed > 0;
  return (_, beat) => {
    if (beat === 'sent') shot('radio', { gain: 0.25, after: 0.6 });
    if (beat === 'grows') shot('note', { gain: 0.3, after: 0.6 });
    if (!pressed && now.pressed > 0) {
      shot('grab-metal', { gain: 0.5 });
      shot('snap-metal', { gain: 0.3, after: 0.09 });
    }
    pressed = now.pressed > 0;
  };
};
