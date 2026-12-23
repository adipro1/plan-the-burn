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
    /** A burn is put on the path. */
    placed() {
      note(620, context.currentTime, 0.09, 0.12, 'triangle');
    },
    /** A part slides onto its mount and the bolts catch. */
    landed() {
      const now = context.currentTime;
      const thud = note(118, now, 0.24, 0.4, 'triangle');
      thud.frequency.exponentialRampToValueAtTime(52, now + 0.14);
      for (const [i, frequency] of [1720, 2140, 1880].entries())
        note(frequency, now + 0.05 + i * 0.055, 0.05, 0.035, 'square');
    },
    /** The path has become an orbit. */
    closed() {
      const now = context.currentTime;
      for (const [i, frequency] of [392, 587.3, 784, 1174.7].entries()) {
        note(frequency, now + i * 0.05, 1.3 - i * 0.12, 0.17);
      }
    },
    /**
     * The engine. There is no air to carry sound, so this is what the craft itself passes on:
     * a jolt when it lights, then a deep, dull shaking.
     */
    engine(seconds: number) {
      const now = context.currentTime;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + 0.05);
      gain.connect(output);
      const layer = (type: BiquadFilterType, from: number, to: number, volume: number) => {
        const source = context.createBufferSource();
        source.buffer = noise;
        source.loop = true;
        const filter = context.createBiquadFilter();
        filter.type = type;
        filter.Q.value = type === 'bandpass' ? 2.5 : 0.7;
        filter.frequency.setValueAtTime(from, now);
        filter.frequency.exponentialRampToValueAtTime(to, now + 0.7);
        const level = context.createGain();
        level.gain.value = volume;
        source.connect(filter).connect(level).connect(gain);
        source.start(now, Math.random());
        source.stop(now + seconds);
        return source;
      };
      const hum = context.createOscillator();
      hum.frequency.setValueAtTime(34, now);
      hum.frequency.exponentialRampToValueAtTime(47, now + 0.9);
      const humLevel = context.createGain();
      humLevel.gain.value = 0.35;
      hum.connect(humLevel).connect(gain);
      hum.start(now);
      hum.stop(now + seconds);
      const parts = [
        layer('lowpass', 420, 150, 0.95),
        layer('bandpass', 700, 260, 0.35),
        layer('highpass', 2600, 4200, 0.012),
        hum,
      ];
      const jolt = note(88, now, 0.4, 0.55, 'triangle');
      jolt.frequency.exponentialRampToValueAtTime(32, now + 0.3);
      return () => {
        gain.gain.cancelScheduledValues(context.currentTime);
        gain.gain.setTargetAtTime(0, context.currentTime, 0.025);
        for (const part of parts) part.stop(context.currentTime + 0.25);
      };
    },
    /** Valves close, and then nothing: the silence says that the engine is off. */
    cutoff() {
      const now = context.currentTime;
      const knock = note(140, now, 0.16, 0.32, 'triangle');
      knock.frequency.exponentialRampToValueAtTime(60, now + 0.1);
      note(1180, now + 0.012, 0.09, 0.03);
      note(1730, now + 0.02, 0.06, 0.02);
    },
    /** A slow, open chord. Each voice is two tones a hair apart, so it breathes. */
    success() {
      const now = context.currentTime;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(300, now);
      filter.frequency.linearRampToValueAtTime(1700, now + 1.4);
      filter.frequency.linearRampToValueAtTime(400, now + 5);
      filter.connect(output);
      for (const [i, frequency] of [73.4, 146.8, 220, 293.7, 370, 554.4].entries()) {
        const start = now + i * 0.09;
        const gain = context.createGain();
        gain.gain.setValueAtTime(0, start);
        gain.gain.linearRampToValueAtTime(0.055, start + 0.7);
        gain.gain.linearRampToValueAtTime(0.0001, start + 4.6);
        gain.connect(filter);
        for (const detune of [-5, 5]) {
          const voice = context.createOscillator();
          voice.type = 'sawtooth';
          voice.frequency.value = frequency;
          voice.detune.value = detune;
          voice.connect(gain);
          voice.start(start);
          voice.stop(start + 4.7);
        }
      }
      note(1108.7, now + 0.75, 2.6, 0.05);
      note(1480, now + 1.0, 2.6, 0.035);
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
