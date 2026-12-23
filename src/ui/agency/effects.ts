import { useLand } from '../../state/landStore.ts';

/**
 * Short sounds that answer a click, made by the browser. `play('snap')` is all that a screen needs.
 * Nothing is heard before the first click, because browsers do not allow it.
 */
export type Effect =
  'tap' | 'confirm' | 'grab' | 'snap' | 'wrong' | 'coin' | 'crack' | 'alarm' | 'firework' | 'cheer';

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;

interface Note {
  readonly at?: number;
  readonly from: number;
  readonly to?: number;
  readonly length: number;
  readonly loud: number;
  readonly type?: OscillatorType;
}

function note(
  audio: AudioContext,
  { at = 0, from, to = from, length, loud, type = 'sine' }: Note,
): void {
  const start = audio.currentTime + at;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(loud * level(), start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + length + 0.02);
}

/** A burst of noise around one pitch: things that touch, crack or fall. */
function burst(audio: AudioContext, pitch: number, length: number, loud: number, at = 0): void {
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const start = audio.currentTime + at;
  const source = audio.createBufferSource();
  source.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = pitch;
  filter.Q.value = 1.4;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(loud * level(), start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(start, Math.random() * 0.5, length + 0.02);
}

const level = () => Math.max(0.0002, useLand.getState().volume ** 1.5 * 2);

/** Many people at once: several bands of noise that swell and fade. */
function crowd(audio: AudioContext, length: number, loud: number): void {
  for (const [pitch, at] of [
    [620, 0],
    [980, 0.12],
    [1500, 0.2],
    [820, 0.55],
    [1240, 0.8],
  ] as const) {
    burst(audio, pitch, length * 0.7, loud, at);
    burst(audio, pitch * 1.1, length * 0.5, loud * 0.8, at + 0.35);
  }
}

const EFFECTS: Readonly<Record<Effect, (audio: AudioContext) => void>> = {
  tap(audio) {
    burst(audio, 2400, 0.03, 0.05);
    note(audio, { from: 520, to: 420, length: 0.05, loud: 0.03 });
  },
  confirm(audio) {
    burst(audio, 900, 0.05, 0.08);
    note(audio, { from: 330, length: 0.12, loud: 0.05, type: 'triangle' });
    note(audio, { from: 495, length: 0.2, loud: 0.05, type: 'triangle', at: 0.07 });
  },
  grab(audio) {
    burst(audio, 1500, 0.04, 0.07);
    note(audio, { from: 300, to: 460, length: 0.07, loud: 0.03 });
  },
  // A heavy click with a little ring: metal that locks into metal.
  snap(audio) {
    burst(audio, 700, 0.07, 0.3);
    burst(audio, 3200, 0.025, 0.16, 0.012);
    note(audio, { from: 150, to: 70, length: 0.12, loud: 0.16 });
    note(audio, { from: 1180, length: 0.25, loud: 0.018, at: 0.015 });
  },
  wrong(audio) {
    note(audio, { from: 190, to: 150, length: 0.12, loud: 0.07, type: 'triangle' });
    note(audio, { from: 150, to: 115, length: 0.16, loud: 0.07, type: 'triangle', at: 0.11 });
  },
  coin(audio) {
    note(audio, { from: 1046, length: 0.09, loud: 0.04, type: 'triangle' });
    note(audio, { from: 1568, length: 0.32, loud: 0.045, type: 'triangle', at: 0.08 });
  },
  crack(audio) {
    burst(audio, 1800, 0.05, 0.4);
    burst(audio, 500, 0.22, 0.3, 0.02);
    burst(audio, 2600, 0.08, 0.14, 0.12);
  },
  // Far away over the bay: a thud first, and then the crackle.
  firework(audio) {
    note(audio, { from: 95, to: 42, length: 0.4, loud: 0.09 });
    burst(audio, 260, 0.35, 0.1);
    for (const at of [0.25, 0.33, 0.38, 0.47, 0.55]) burst(audio, 3000, 0.03, 0.035, at);
  },
  cheer(audio) {
    crowd(audio, 2.6, 0.035);
    for (const [at, from] of [
      [0.3, 700],
      [0.9, 860],
      [1.4, 760],
    ] as const)
      note(audio, { at, from, to: from * 1.7, length: 0.28, loud: 0.008 });
  },
  alarm(audio) {
    for (const at of [0, 0.22, 0.44])
      note(audio, { from: 880, to: 660, length: 0.16, loud: 0.07, type: 'square', at });
  },
};

export function play(effect: Effect): void {
  if (useLand.getState().muted) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    EFFECTS[effect](context);
  } catch {
    // Without sound the game goes on.
  }
}

function answer(event: MouseEvent): void {
  const button = event.target instanceof Element ? event.target.closest('button') : null;
  if (!button || button.disabled || button.dataset['silent'] !== undefined) return;
  play(button.matches('.action-tag, .land-tag-act, .badge') ? 'confirm' : 'tap');
}

/** Every button answers. The one that matters sounds a little fuller. */
export function answerClicks(root: HTMLElement): () => void {
  root.addEventListener('click', answer);
  return () => root.removeEventListener('click', answer);
}
