/**
 * Small sounds made by the browser itself, so there is nothing to download.
 * The browser only allows sound after a click or key press, and so does the game.
 */
const LOUDNESS = 0.9;

/** An engine that can play the game's sounds into any audio context. */
export function createSounds(context: BaseAudioContext) {
  const output = context.createGain();
  output.gain.value = LOUDNESS;
  output.connect(context.destination);

  function note(
    frequency: number,
    start: number,
    length: number,
    volume: number,
    type: OscillatorType = 'sine',
  ) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(output);
    oscillator.start(start);
    oscillator.stop(start + length);
    return oscillator;
  }

  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  return {
    output,
    /** One click of the control. It rises with the strength of the burn, from 0 to 1. */
    step(share: number) {
      note(220 * 2 ** (share * 2.5), context.currentTime, 0.07, 0.12, 'triangle');
    },
    /** The path has become an orbit. */
    closed() {
      const now = context.currentTime;
      for (const [i, frequency] of [392, 587.3, 784, 1174.7].entries()) {
        note(frequency, now + i * 0.05, 1.3 - i * 0.12, 0.17);
      }
    },
    engine(seconds: number) {
      const now = context.currentTime;
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(180, now);
      filter.frequency.linearRampToValueAtTime(620, now + seconds);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.55, now + 0.06);
      gain.gain.setValueAtTime(0.55, now + seconds);
      gain.gain.linearRampToValueAtTime(0, now + seconds + 0.12);
      source.connect(filter).connect(gain).connect(output);
      source.start(now);
      source.stop(now + seconds + 0.15);
      return () => {
        gain.gain.cancelScheduledValues(context.currentTime);
        gain.gain.setTargetAtTime(0, context.currentTime, 0.03);
        source.stop(context.currentTime + 0.2);
      };
    },
    /** The launch film: a deep rumble that fades as the air gets thin. */
    launch() {
      const now = context.currentTime;
      const source = context.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(90, now);
      filter.frequency.linearRampToValueAtTime(420, now + 1);
      filter.frequency.linearRampToValueAtTime(110, now + 5.5);
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.8, now + 0.5);
      gain.gain.setValueAtTime(0.8, now + 2.4);
      gain.gain.linearRampToValueAtTime(0.08, now + 5.8);
      gain.gain.linearRampToValueAtTime(0, now + 6.4);
      source.connect(filter).connect(gain).connect(output);
      source.start(now);
      source.stop(now + 6.5);
      return () => {
        gain.gain.cancelScheduledValues(context.currentTime);
        gain.gain.setTargetAtTime(0, context.currentTime, 0.05);
      };
    },
    /** The booster lets go. In space it would only be felt through the craft. */
    separation() {
      const thump = note(95, context.currentTime, 0.35, 0.4, 'triangle');
      thump.frequency.exponentialRampToValueAtTime(40, context.currentTime + 0.3);
    },
    success() {
      const now = context.currentTime;
      for (const [i, frequency] of [196, 392, 493.9, 587.3, 784].entries()) {
        note(frequency, now + i * 0.06, 2 - i * 0.15, 0.15);
      }
    },
    failure() {
      const now = context.currentTime;
      const fall = note(196, now, 1.1, 0.3, 'triangle');
      fall.frequency.exponentialRampToValueAtTime(58, now + 0.9);
    },
  };
}

export type Sounds = ReturnType<typeof createSounds>;

let sounds: Sounds | null = null;
let context: AudioContext | null = null;

/** Call this from a click or key press. */
export function allowSound(): void {
  if (!context) {
    context = new AudioContext();
    sounds = createSounds(context);
  }
  if (context.state === 'suspended') void context.resume();
}

/** Plays something if sound is allowed. */
export function play<T>(action: (sounds: Sounds) => T): T | null {
  return sounds && context?.state === 'running' ? action(sounds) : null;
}

export function setMuted(muted: boolean): void {
  if (sounds) sounds.output.gain.value = muted ? 0 : LOUDNESS;
}
