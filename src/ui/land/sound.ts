import { type Ascent, airDensity, type AscentState } from '../../sim/ascent.ts';

/** Sound travels three kilometres in this many seconds. */
const DELAY = 9;

const smooth = (from: number, to: number, x: number) => {
  const s = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return s * s * (3 - 2 * s);
};

/**
 * The sounds of the land and the launch, all made by the browser. Outside the air there is none:
 * only the radio is left.
 */
export function createLandSound(context: AudioContext) {
  const master = context.createGain();
  const limit = context.createDynamicsCompressor();
  limit.threshold.value = -10;
  limit.ratio.value = 8;
  master.connect(limit).connect(context.destination);

  const seconds = 6;
  const make = (fill: (data: Float32Array) => void) => {
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    fill(buffer.getChannelData(0));
    return buffer;
  };
  // Deep noise, as wind and engines have it.
  const brown = make((data) => {
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03;
      data[i] = last * 4;
    }
    // The end melts into the start, so the loop has no click.
    const blend = 4000;
    for (let i = 0; i < blend; i++) {
      const share = i / blend;
      const k = data.length - blend + i;
      data[k] = (data[k] ?? 0) * (1 - share) + (data[i] ?? 0) * share;
    }
  });
  // The crackle of a big rocket: short, sharp bursts with quiet between them.
  const crackle = make((data) => {
    let level = 0;
    for (let i = 0; i < data.length; i++) {
      if (Math.random() < 90 / context.sampleRate) level = 0.3 + Math.random();
      level *= 0.9965;
      data[i] = (Math.random() * 2 - 1) * level;
    }
  });

  const layer = (buffer: AudioBuffer, type: BiquadFilterType, frequency: number) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start(0, Math.random() * seconds);
    return { gain: gain.gain, tone: filter.frequency };
  };
  const wind = layer(brown, 'bandpass', 420);
  const deep = layer(brown, 'lowpass', 95);
  const roar = layer(brown, 'lowpass', 700);
  const snap = layer(crackle, 'bandpass', 1300);
  const follow = (target: AudioParam, value: number, quick = 0.08) =>
    target.setTargetAtTime(value, context.currentTime, quick);

  const tone = (frequency: number, at: number, length: number, volume: number) => {
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.006);
    gain.gain.setValueAtTime(volume, start + length - 0.01);
    gain.gain.linearRampToValueAtTime(0, start + length);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
  };

  /** Mission control claps and shouts: a few hundred hands, and voices that slide up. */
  const cheer = (at: number) => {
    const begin = context.currentTime + at;
    const clap = context.createBufferSource();
    const sheet = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    const data = sheet.getChannelData(0);
    for (let k = 0; k < 340; k++) {
      const from = Math.floor((Math.random() ** 1.5 * 3.7 + 0.05) * context.sampleRate);
      const loud = 0.12 + 0.3 * Math.random();
      for (let i = 0; i < 900 && from + i < data.length; i++)
        data[from + i] =
          (data[from + i] ?? 0) + (Math.random() * 2 - 1) * loud * Math.exp(-i / 160);
    }
    clap.buffer = sheet;
    const room = context.createBiquadFilter();
    room.type = 'bandpass';
    room.frequency.value = 1500;
    room.Q.value = 0.7;
    const gain = context.createGain();
    gain.gain.value = 0.28;
    clap.connect(room).connect(gain).connect(master);
    clap.start(begin);
    for (let k = 0; k < 7; k++) {
      const voice = context.createOscillator();
      const mouth = context.createBiquadFilter();
      const breath = context.createGain();
      const from = begin + 0.1 * Math.random();
      const pitch = 170 + 190 * Math.random();
      const lasts = 0.7 + 0.8 * Math.random();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(pitch, from);
      voice.frequency.linearRampToValueAtTime(pitch * 1.45, from + 0.25);
      voice.frequency.linearRampToValueAtTime(pitch * 1.15, from + lasts);
      mouth.type = 'bandpass';
      mouth.frequency.value = 850 + 350 * Math.random();
      mouth.Q.value = 2.5;
      breath.gain.setValueAtTime(0.0001, from);
      breath.gain.linearRampToValueAtTime(0.03, from + 0.12);
      breath.gain.exponentialRampToValueAtTime(0.0001, from + lasts);
      voice.connect(mouth).connect(breath).connect(master);
      voice.start(from);
      voice.stop(from + lasts + 0.05);
    }
  };

  return {
    context,
    /** From 0, silent, to 1. */
    volume(share: number) {
      follow(master.gain, 0.9 * share ** 1.5, 0.03);
    },
    /** The land is quiet, so that a launch is loud. */
    land() {
      for (const { gain } of [wind, deep, roar, snap]) follow(gain, 0, 0.3);
    },
    /** What a microphone next to the camera would hear at this moment of the flight. */
    flight(t: number, ascent: Ascent, state: AscentState, power: (t: number) => number) {
      const { boosterCutoff } = ascent.events;
      const air = airDensity(state.altitude) / airDensity(0);
      let near = 0;
      let far = 0;
      let breeze = 0;
      if (t < 8.5) {
        near = power(t) * (1 - 0.55 * smooth(2, 9, t));
        breeze = 0.02;
      } else if (t < 33) {
        // The player's land lies three kilometres away.
        far = power(t - DELAY) * (1 - 0.5 * smooth(14, 33, t));
        breeze = 0.02;
      } else if (t < boosterCutoff) {
        // Flying along, the sound fades with the air. The hull passes on the rest.
        near = power(t) * (0.05 + 0.6 * Math.sqrt(air));
        breeze = 0.08 * smooth(0, 1, air);
      }
      follow(wind.gain, breeze, 0.2);
      follow(deep.gain, near * 1.1 + far * 0.9);
      follow(roar.gain, near * 0.55 + far * 0.2);
      follow(roar.tone, 260 + 900 * near, 0.2);
      follow(snap.gain, near * 0.32 * air + far * 0.09);
    },
    /** The short beep before somebody speaks on the radio. */
    radio() {
      tone(2475, 0, 0.09, 0.02);
    },
    /** The first signal of the satellite. */
    signal(clear = true) {
      for (const [k, high] of [1, 0, 1, 1, 0, 1, 0, 0, 1, 1].entries())
        if (clear || k % 3 !== 1)
          tone(high ? 1320 : 990, 0.15 + k * 0.13, 0.1, clear ? 0.05 : 0.025);
      if (clear) cheer(1.5);
    },
    /** Something large bursts. Slowed down it is deeper and longer. */
    bang(loud: number, slow: boolean) {
      const start = context.currentTime;
      const long = slow ? 3.2 : 2.6;
      for (const [buffer, type, from, to, share, lasts] of [
        [brown, 'lowpass', slow ? 240 : 900, 45, 5.5, long],
        [brown, 'lowpass', 110, 32, 7, long * 1.5],
        [crackle, 'bandpass', slow ? 380 : 1500, 240, slow ? 0.5 : 1.3, 1.1],
      ] as const) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        const filter = context.createBiquadFilter();
        filter.type = type;
        filter.frequency.setValueAtTime(from, start);
        filter.frequency.exponentialRampToValueAtTime(to, start + lasts);
        const gain = context.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(share * loud, start + (slow ? 0.09 : 0.02));
        gain.gain.exponentialRampToValueAtTime(0.0001, start + lasts);
        source.connect(filter).connect(gain).connect(master);
        source.start(start, Math.random() * 2, lasts + 0.05);
      }
    },
  };
}

export type LandSound = ReturnType<typeof createLandSound>;
