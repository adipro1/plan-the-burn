import { useLand } from '../../state/landStore.ts';
import { type Bus, busGain, ducked, master, mayPlay, softTop, takeOf, trim } from './mix.ts';
import { useMix } from './settings.ts';
import { SOUNDS } from './sounds.ts';

/**
 * The only place that makes sound. One audio context with four buses, a limiter at the end, and
 * groups of recordings that are loaded when they are first needed. Without sound the game goes on:
 * nothing here ever throws.
 */
export type Group = keyof typeof SOUNDS;
interface Entry {
  readonly loop: boolean;
  readonly takes: readonly (readonly number[])[];
}
interface Loaded {
  readonly buffer: AudioBuffer;
  /** How far this browser has shifted the file, s. */
  readonly shift: number;
}

const GROUPS = SOUNDS as unknown as Readonly<Record<Group, Readonly<Record<string, Entry>>>>;
const GROUP_OF = new Map<string, Group>();
for (const [group, sounds] of Object.entries(GROUPS))
  for (const name of Object.keys(sounds)) GROUP_OF.set(name, group as Group);

const BUS_OF: Readonly<Record<string, Bus>> = {
  radio: 'radio',
  over: 'radio',
  signal: 'radio',
  weak: 'radio',
  alarm: 'radio',
  control: 'radio',
  hired: 'music',
  mission: 'music',
  built: 'music',
  win: 'music',
  half: 'music',
  loss: 'music',
  surf: 'around',
  crickets: 'around',
  gull: 'around',
  bird: 'around',
  murmur: 'around',
  building: 'around',
};
/** Foley sounds a little different each time. Music and signals never do. */
const FIXED = new Set(['music', 'radio']);

const address = (file: string) => `${import.meta.env.BASE_URL}audio/${file}`;

let context: AudioContext | null = null;
let out: GainNode | null = null;
let buses: Record<Bus, GainNode> | null = null;
/** The music makes room through this one, so that its own fades stay untouched. */
let room: GainNode | null = null;

const bytes = new Map<Group, Promise<ArrayBuffer>>();
const loaded = new Map<Group, Loaded>();
const loading = new Map<Group, Promise<void>>();
const playing: { name: string; level: GainNode }[] = [];
const lastTake = new Map<string, number>();
const lastTime = new Map<string, number>();
let duckedUntil = 0;

export const audio = (): AudioContext | null => (context?.state === 'running' ? context : null);
export const busOf = (bus: Bus): GainNode | null =>
  bus === 'music' ? room : (buses?.[bus] ?? null);

/** Fetches a file ahead of time. It is turned into sound only when the context exists. */
export function fetchGroup(group: Group): Promise<ArrayBuffer> {
  const known = bytes.get(group);
  if (known) return known;
  const asked = fetch(address(`${group}.mp3`)).then((answer) => {
    if (!answer.ok) throw new Error(`No sound file ${group}.`);
    return answer.arrayBuffer();
  });
  bytes.set(group, asked);
  asked.catch(() => bytes.delete(group));
  return asked;
}

export function loadGroup(group: Group): Promise<void> {
  const known = loading.get(group);
  if (known) return known;
  const current = context;
  if (!current) return Promise.resolve();
  const work = fetchGroup(group)
    .then((data) => current.decodeAudioData(data.slice(0)))
    .then((buffer) => {
      loaded.set(group, { buffer, shift: shiftOf(buffer) });
    })
    .catch(() => {
      loading.delete(group);
    });
  loading.set(group, work);
  return work;
}

/** Frees the memory of a group. Its file stays in the cache of the browser. */
export function dropGroup(group: Group): void {
  loaded.delete(group);
  loading.delete(group);
  bytes.delete(group);
}

/** Browsers cut the start of an MP3 differently. A knock at 0.05 s shows by how much. */
function shiftOf(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0);
  const end = Math.min(data.length, Math.round(buffer.sampleRate * 0.14));
  let top = 0;
  let at = 0;
  for (let i = 0; i < end; i++) {
    const level = Math.abs(data[i] ?? 0);
    if (level > top) {
      top = level;
      at = i;
    }
  }
  return top > 0.1 ? at / buffer.sampleRate - 0.05 : 0;
}

/** Starts the sound. The browser allows it only from a click or a key press. */
export function wake(): void {
  try {
    if (!context) {
      const made = new AudioContext({ latencyHint: 'interactive' });
      context = made;
      out = made.createGain();
      // Catches peaks when much happens at once. Usually it does nothing.
      const limiter = made.createDynamicsCompressor();
      limiter.threshold.value = -1.2;
      limiter.knee.value = 1.5;
      limiter.ratio.value = 16;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.16;
      // Chrome makes a compressor louder by itself. This takes it back and keeps a little room.
      const ceiling = made.createGain();
      ceiling.gain.value = 0.82;
      // With the sliders far up, the launch would still be cut off hard. This bends its peaks instead.
      // The curve reads only -1 to 1, so the signal goes in at half its size.
      const half = made.createGain();
      half.gain.value = 0.5;
      const bend = made.createWaveShaper();
      bend.curve = softTop();
      out.connect(limiter).connect(ceiling).connect(half).connect(bend).connect(made.destination);
      const bus = () => {
        const gain = made.createGain();
        if (out) gain.connect(out);
        return gain;
      };
      buses = { music: bus(), effects: bus(), around: bus(), radio: bus() };
      room = made.createGain();
      room.connect(buses.music);
      setLevels(0);
      useLand.subscribe((now, before) => {
        if (now.volume !== before.volume || now.muted !== before.muted) setLevels(0.03);
      });
      useMix.subscribe(() => setLevels(0.03));
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) void made.suspend();
        else void made.resume();
      });
      void loadGroup('desk');
    }
    if (context.state === 'suspended' && !document.hidden) void context.resume();
  } catch {
    context = null;
  }
}

function setLevels(quick: number): void {
  if (!context || !out || !buses) return;
  const { volume, muted } = useLand.getState();
  const { volumes } = useMix.getState();
  const set = (gain: AudioParam, value: number) => {
    if (quick === 0) gain.value = value;
    else gain.setTargetAtTime(value, context?.currentTime ?? 0, quick);
  };
  set(out.gain, master(volume, muted));
  for (const bus of ['music', 'effects', 'around', 'radio'] as const)
    set(buses[bus].gain, busGain(volumes[bus]));
}

/** The music and the land make room for a while, s. */
export function duck(cause: 'voice' | 'bang' | 'sting', seconds: number): void {
  const now = context?.currentTime;
  if (now === undefined || !room) return;
  if (now + seconds < duckedUntil && cause !== 'bang') return;
  duckedUntil = now + seconds;
  room.gain.cancelScheduledValues(now);
  room.gain.setTargetAtTime(ducked(cause), now, cause === 'bang' ? 0.02 : 0.12);
  room.gain.setTargetAtTime(1, now + seconds, cause === 'voice' ? 0.25 : 0.7);
}

export interface How {
  /** 1 plays it as mixed. */
  readonly gain?: number;
  /** Seconds from now. */
  readonly after?: number;
  /** Left -1, right 1. */
  readonly pan?: number;
  /** A certain take instead of the next one. */
  readonly take?: number;
}

/** Plays a recording once. Answers how long it lasts, or 0 if it is not heard. */
export function shot(name: string, { gain = 1, after = 0, pan = 0, take }: How = {}): number {
  const now = audio();
  const group = GROUP_OF.get(name);
  if (!now || !group || !buses || useLand.getState().muted) return 0;
  const file = loaded.get(group);
  if (!file) {
    void loadGroup(group);
    return 0;
  }
  const since = now.currentTime - (lastTime.get(name) ?? -1);
  if (
    after === 0 &&
    !mayPlay(
      name,
      playing.map((one) => one.name),
      since,
    )
  )
    return 0;
  const { takes } = GROUPS[group][name] ?? { takes: [] };
  const which = take ?? takeOf(takes.length, lastTake.get(name) ?? -1, Math.random());
  const [from = 0, length = 0] = takes[which] ?? [];
  if (length === 0) return 0;
  lastTake.set(name, which);
  lastTime.set(name, now.currentTime);
  const bus = BUS_OF[name] ?? 'effects';
  const live = !FIXED.has(bus);
  const node = now.createBufferSource();
  const level = now.createGain();
  node.buffer = file.buffer;
  node.playbackRate.value = live ? 0.97 + 0.06 * Math.random() : 1;
  level.gain.value = gain * trim(name) * (live ? 0.88 + 0.2 * Math.random() : 1);
  let end: AudioNode = node.connect(level);
  if (pan !== 0) {
    const side = now.createStereoPanner();
    side.pan.value = pan;
    end = end.connect(side);
  }
  end.connect(bus === 'music' ? buses.music : buses[bus]);
  node.start(now.currentTime + after, Math.max(0, from + file.shift), length);
  const one = { name, level };
  playing.push(one);
  node.addEventListener('ended', () => {
    playing.splice(playing.indexOf(one), 1);
    level.disconnect();
  });
  return length + after;
}

/** Ends a sound that no longer fits, such as the count of a launch that is skipped. */
export function hush(name: string): void {
  for (const { name: one, level } of playing) if (one === name) follow(level.gain, 0, 0.12);
}

export interface Loop {
  readonly gain: AudioParam;
  readonly rate: AudioParam;
  readonly tone: AudioParam;
  stop(seconds: number): void;
}

/** Starts a recording that goes round and round, at first silent. Null until its file is there. */
export function loop(
  name: string,
  bus: Bus = BUS_OF[name] ?? 'effects',
  random = true,
): Loop | null {
  const now = audio();
  const group = GROUP_OF.get(name);
  if (!now || !group) return null;
  const file = loaded.get(group);
  const target = busOf(bus);
  if (!file || !target) {
    void loadGroup(group);
    return null;
  }
  const [from = 0, length = 0] = GROUPS[group][name]?.takes[0] ?? [];
  const node = now.createBufferSource();
  const filter = now.createBiquadFilter();
  const level = now.createGain();
  node.buffer = file.buffer;
  node.loop = true;
  node.loopStart = from + file.shift;
  node.loopEnd = from + file.shift + length;
  filter.type = 'lowpass';
  filter.frequency.value = 20000;
  filter.Q.value = 0.4;
  level.gain.value = 0;
  node.connect(filter).connect(level).connect(target);
  node.start(0, node.loopStart + (random ? Math.random() * length : 0));
  return {
    gain: level.gain,
    rate: node.playbackRate,
    tone: filter.frequency,
    stop(seconds) {
      level.gain.setTargetAtTime(0, now.currentTime, seconds / 4);
      node.stop(now.currentTime + seconds + 0.1);
    },
  };
}

/** Moves a value without a click. */
export const follow = (target: AudioParam, value: number, quick = 0.08): void => {
  if (context) target.setTargetAtTime(value, context.currentTime, quick);
};

/** Long pieces are streamed, so nothing has to be decoded at once. */
export function stream(piece: string): { element: HTMLAudioElement; gain: GainNode } | null {
  const now = audio();
  if (!now || !room) return null;
  const element = new Audio(address(`music/${piece}.mp3`));
  element.preload = 'auto';
  const gain = now.createGain();
  gain.gain.value = 0;
  now.createMediaElementSource(element).connect(gain).connect(room);
  return { element, gain };
}
