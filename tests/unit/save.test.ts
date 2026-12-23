import { describe, expect, it } from 'vitest';
import { findMission } from '../../src/data/missions.ts';
import { EMPTY_SAVE, LONGEST_NAME, type Save, cleanName, readSave } from '../../src/game/save.ts';

const { design } = findMission('first-orbit');
const FULL: Save = {
  version: 2,
  agency: 'Nordlicht',
  results: {
    'first-orbit': {
      score: 90,
      points: 58,
      ambitious: false,
      design,
      orbit: [0, 6628, -7.75, 0],
    },
    'weather-eye': { score: 80, points: 64, ambitious: false, design, orbit: null },
  },
  research: ['s1'],
  tries: { 'long-look': 2 },
  designs: { 'higher-ground': { ...design, tank: 'm' } },
  flight: {
    mission: 'higher-ground',
    ambitious: false,
    design: { ...design, tank: 'm' },
    seed: 1234,
    burns: [
      { time: 800, push: 136.5, at: null },
      { time: 3500, push: 134, at: 'highest' },
    ],
    t: 950.5,
  },
};
/** The full save with one entry replaced, read back. */
const readWith = (change: object) => readSave(JSON.stringify({ ...FULL, ...change }));

describe('save', () => {
  it('reads what it wrote', () => {
    expect(readSave(JSON.stringify(FULL))).toEqual(FULL);
    expect(readSave(JSON.stringify(EMPTY_SAVE))).toEqual(EMPTY_SAVE);
  });

  it('turns anything broken or unknown into an empty save', () => {
    for (const stored of [null, '', '{', 'null', '7', '[]', '{"version":99,"agency":"x"}'])
      expect(readSave(stored), String(stored)).toEqual(EMPTY_SAVE);
    expect(readSave('{"version":1,"agency":{"a":1}}')).toEqual(EMPTY_SAVE);
    expect(readSave('{"version":2}')).toEqual(EMPTY_SAVE);
  });

  it('brings an agency from the first version along, with its first orbit done', () => {
    const save = readSave('{"version":1,"agency":"Nordlicht"}');
    expect(save.version).toBe(2);
    expect(save.agency).toBe('Nordlicht');
    expect(save.results['first-orbit']?.points).toBe(36);
    // What was brought along is itself a save that can be stored and read.
    expect(readSave(JSON.stringify(save))).toEqual(save);
    expect(readSave('{"version":1,"agency":null}')).toEqual(EMPTY_SAVE);
  });

  it('leaves out only what is broken', () => {
    expect(
      readWith({ results: { ...FULL.results, 'weather-eye': { score: 'x' } } }).results,
    ).toEqual({ 'first-orbit': FULL.results['first-orbit'] });
    expect(readWith({ results: 5 }).agency).toBe('Nordlicht');
    expect(
      readWith({ designs: { 'long-look': { ...design, engine: 'toString' } } }).designs,
    ).toEqual({});
    for (const flight of [
      7,
      { ...FULL.flight, mission: 'mars' },
      { ...FULL.flight, t: -1 },
      { ...FULL.flight, burns: [{ time: 'soon', push: 1, at: null }] },
      { ...FULL.flight, burns: Array.from({ length: 6 }, () => ({ time: 1, push: 1, at: null })) },
    ])
      expect(readWith({ flight })).toEqual({ ...FULL, flight: null });
  });

  it('never keeps research that was not paid for or came in the wrong order', () => {
    // 58 + 64 points are earned.
    expect(readWith({ research: ['s1', 's2', 'w1', 's1', 'magic'] }).research).toEqual([
      's1',
      'w1',
    ]);
    expect(readWith({ research: ['n2'] }).research).toEqual([]);
  });

  it('tidies names', () => {
    expect(cleanName('  Deep \n\t Blue  ')).toBe('Deep Blue');
    expect(cleanName('\u0000 \u200b ')).toBeNull();
    expect([...(cleanName('🚀'.repeat(99)) ?? '')]).toHaveLength(LONGEST_NAME);
  });
});
