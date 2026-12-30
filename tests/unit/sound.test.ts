import { existsSync, readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  type Moment,
  PIECES,
  around,
  busGain,
  ducked,
  engines,
  master,
  mayPlay,
  musicGain,
  pause,
  staysOn,
  sceneOf,
  softTop,
  takeOf,
  trim,
} from '../../src/ui/audio/mix.ts';
import { SOUNDS } from '../../src/ui/audio/sounds.ts';

const LAND: Moment = {
  company: true,
  mode: 'land',
  t: 0,
  ignition: -2.8,
  boosterCutoff: 150,
  asking: false,
  lost: false,
  hour: 9,
  workshop: false,
  pages: false,
  chapter: false,
  party: false,
};
const early = (t: number) => (t > 3 ? 1 : 0);
const full = (t: number) => (t > -2.8 && t < 150 ? 1 : 0);

describe('what is heard when', () => {
  it('knows the scene', () => {
    expect(sceneOf(LAND)).toBe('day');
    expect(sceneOf({ ...LAND, hour: 21 })).toBe('night');
    expect(sceneOf({ ...LAND, company: false })).toBe('title');
    expect(sceneOf({ ...LAND, workshop: true, party: true })).toBe('workshop');
    expect(sceneOf({ ...LAND, party: true })).toBe('party');
    const launch = { ...LAND, mode: 'launch' } as const;
    expect(sceneOf({ ...launch, t: -8 })).toBe('count');
    expect(sceneOf({ ...launch, t: 60, asking: true })).toBe('trouble');
    expect(sceneOf({ ...launch, t: 200 })).toBe('space');
  });

  it('has no music while the engines run through the air, or after a loss', () => {
    for (const t of [-2, 0, 10, 60, 149]) {
      const scene = sceneOf({ ...LAND, mode: 'launch', t });
      expect(PIECES[scene]).toEqual([]);
      expect(musicGain(scene)).toBe(0);
    }
    expect(PIECES[sceneOf({ ...LAND, mode: 'launch', t: 300, lost: true })]).toEqual([]);
  });

  it('leaves long pauses between two tunes on the land', () => {
    expect(pause('day', 0)).toBeGreaterThanOrEqual(45);
    expect(pause('night', 1)).toBeLessThan(120);
    // The workshop is where people stay longest, so its tunes come back slowly.
    expect(pause('workshop', 0)).toBeGreaterThanOrEqual(60);
    expect(pause('workshop', 1)).toBeLessThanOrEqual(120);
    for (const scene of ['day', 'night', 'workshop'] as const)
      expect(PIECES[scene].length).toBeGreaterThan(1);
    expect(PIECES.night).not.toContain('tide');
  });

  it('is never quite dead on the pages after a flight and in space', () => {
    const pages = sceneOf({ ...LAND, mode: 'done', pages: true });
    expect(around(12, pages).surf).toBeGreaterThan(0);
    expect(PIECES[pages].length).toBeGreaterThan(0);
    const space = sceneOf({ ...LAND, mode: 'done' });
    // No sea up there, but the piece of the flight may end in peace.
    expect(around(12, space).surf).toBe(0);
    expect(staysOn('orbit', space)).toBe(true);
    expect(staysOn('bench', space)).toBe(false);
  });

  it('has a quiet land, quieter than the music, and no crickets by day', () => {
    const { surf, crickets } = around(9, 'day');
    expect(crickets).toBe(0);
    // Surf is recorded at -30 LUFS, music at -20.
    const below = 20 * Math.log10(musicGain('day') / surf) + 10;
    expect(below).toBeGreaterThan(18);
    expect(around(23, 'night').crickets).toBeGreaterThan(0);
    expect(around(9, 'workshop')).toEqual({ surf: 0, crickets: 0 });
  });
});

describe('the engines', () => {
  it('reach the land nine seconds late', () => {
    expect(engines(-1, 150, 1, full).roar).toBeGreaterThan(0.5);
    expect(engines(10, 150, 1, early).far).toBe(0);
    expect(engines(13, 150, 1, early).far).toBeGreaterThan(0.4);
  });

  it('fade with the air, and are silent without thrust', () => {
    const low = engines(40, 150, 0.8, full).roar;
    const high = engines(140, 150, 0, full).roar;
    expect(high).toBeLessThan(low / 5);
    expect(engines(140, 150, 0, full).crackle).toBe(0);
    const { roar, crackle, flame, deep, far } = engines(160, 150, 0, full);
    expect(roar + crackle + flame + deep + far).toBe(0);
  });
});

/** Loudness as recorded (LUFS, 0.4 s) plus the trim is what a player hears at the default. */
const heard = (name: string, recorded: number) => recorded + 20 * Math.log10(trim(name));

describe('levels and voices', () => {
  it('plays as mixed at the default and nothing when muted', () => {
    expect(master(0.6, false)).toBeCloseTo(1);
    expect(busGain(0.7)).toBeCloseTo(1);
    expect(master(1, true)).toBe(0);
    expect(master(0.3, false)).toBeLessThan(0.4);
  });

  it('keeps the alarm, the hiss and the bangs down', () => {
    expect(heard('alarm', -23)).toBeLessThan(-30);
    expect(heard('tick', -35)).toBeLessThan(-36);
    expect(heard('cheer', -19)).toBeLessThan(-22);
    // The bang stays the loudest of all, a little above the engines.
    expect(heard('blast', -10.2)).toBeLessThan(-12);
    expect(heard('blast', -10.2)).toBeGreaterThan(heard('ignite', -13.8));
    expect(trim('surf')).toBe(1);
  });

  it('makes room for a voice and much more for a bang', () => {
    expect(ducked('bang')).toBeLessThan(ducked('sting'));
    expect(ducked('sting')).toBeLessThan(ducked('voice'));
    // Captions are read, not spoken: they take less than 1.5 dB.
    expect(20 * Math.log10(ducked('voice'))).toBeGreaterThan(-1.5);
    expect(ducked(null)).toBe(1);
  });

  it('limits how much plays at once', () => {
    expect(mayPlay('tap', [], 1)).toBe(true);
    expect(mayPlay('tap', [], 0.01)).toBe(false);
    expect(mayPlay('tap', ['tap', 'tap', 'tap', 'tap'], 1)).toBe(false);
    expect(
      mayPlay(
        'tap',
        Array.from({ length: 24 }, () => 'snap'),
        1,
      ),
    ).toBe(false);
  });

  it('never plays the same take twice in a row', () => {
    for (let last = 0; last < 4; last++)
      for (const dice of [0, 0.3, 0.6, 0.999]) {
        const take = takeOf(4, last, dice);
        expect(take).not.toBe(last);
        expect(take).toBeLessThan(4);
      }
  });
});

describe('the files', () => {
  it('are all there and small enough', () => {
    const folder = 'public/audio';
    for (const group of Object.keys(SOUNDS))
      expect(existsSync(`${folder}/${group}.mp3`)).toBe(true);
    for (const piece of Object.values(PIECES).flat())
      expect(existsSync(`${folder}/music/${piece}.mp3`) || piece in SOUNDS.film, piece).toBe(true);
    // The first sounds have to come in quickly.
    expect(statSync(`${folder}/desk.mp3`).size).toBeLessThan(400 * 1024);
    const sizes = [folder, `${folder}/music`].flatMap((one) =>
      readdirSync(one).map((file) => statSync(`${one}/${file}`)),
    );
    const total = sizes.reduce((sum, one) => sum + (one.isFile() ? one.size : 0), 0);
    expect(total).toBeLessThan(14 * 1024 * 1024);
  });
});

describe('the last stage of the mix', () => {
  // The curve is read with half the signal: its ends stand for twice full scale.
  const curve = softTop();
  const through = (x: number) => curve[Math.round(((x / 2 + 1) / 2) * (curve.length - 1))] ?? NaN;

  it('leaves everything at the usual volume as it is', () => {
    for (const x of [-0.79, -0.3, 0, 0.1, 0.5, 0.79]) expect(through(x)).toBeCloseTo(x, 3);
  });
  it('never cuts off hard, however far the sliders are up', () => {
    for (const x of [0.9, 1.3, 2]) {
      expect(through(x)).toBeLessThanOrEqual(0.97);
      expect(through(-x)).toBeCloseTo(-through(x), 5);
    }
  });
});
