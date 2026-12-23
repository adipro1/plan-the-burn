import type { TestKind } from '../../game/company/state.ts';
import { useLand } from '../../state/landStore.ts';

/** The sound of the test bench. It follows the lever: `set` can be called for every picture. */
export function createRattle(): { set(test: TestKind, level: number): void; stop(): void } {
  let audio: AudioContext | null = null;
  let hum: BiquadFilterNode | null = null;
  let beat: OscillatorNode | null = null;
  let depth: GainNode | null = null;
  let loud: GainNode | null = null;
  const start = () => {
    audio = new AudioContext();
    const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = audio.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    hum = audio.createBiquadFilter();
    hum.type = 'bandpass';
    const knock = audio.createGain();
    beat = audio.createOscillator();
    beat.type = 'square';
    depth = audio.createGain();
    beat.connect(depth).connect(knock.gain);
    loud = audio.createGain();
    loud.gain.value = 0;
    source.connect(hum).connect(knock).connect(loud).connect(audio.destination);
    source.start();
    beat.start();
  };
  return {
    set(test, level) {
      const { muted, volume } = useLand.getState();
      const power = Math.abs(level);
      if (!audio) {
        if (power === 0 || muted) return;
        try {
          start();
        } catch {
          return;
        }
      }
      if (!audio || !hum || !beat || !depth || !loud) return;
      const now = audio.currentTime;
      const shaking = test === 'shaking';
      const pitch = shaking ? 260 + 500 * power : test === 'firing' ? 190 + 160 * power : 520;
      hum.frequency.setTargetAtTime(pitch, now, 0.05);
      hum.Q.setTargetAtTime(shaking ? 1.6 : 0.5, now, 0.05);
      beat.frequency.setTargetAtTime(9 + 17 * power, now, 0.05);
      depth.gain.setTargetAtTime(shaking ? 0.9 : 0.06, now, 0.05);
      const top = shaking ? 0.55 : test === 'firing' ? 0.9 : 0.12;
      const sound = muted ? 0 : top * power * volume ** 1.5 * 2;
      loud.gain.setTargetAtTime(sound, now, 0.06);
    },
    stop() {
      void audio?.close();
      audio = null;
    },
  };
}
