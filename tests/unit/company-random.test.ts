import { describe, expect, it } from 'vitest';
import { playGame, STYLES } from '../../scripts/chapter-one.ts';
import type { Company } from '../../src/game/company/state.ts';
import { playAtRandom, troublesOf } from '../random-player.ts';

const ends: Company[] = [];
const seeds = Array.from({ length: 12 }, (_, i) => i + 1);

describe('an agency in the hands of the dice', () => {
  it.each(seeds)('never breaks, whatever is pressed (game %i)', { timeout: 60_000 }, (seed) => {
    const { company, problem } = playAtRandom(seed, 500);
    expect(problem).toBeNull();
    expect(company.day).toBe(500);
    ends.push(company);
  });

  it('gets land and larger buildings, and never all of them', () => {
    expect(ends.filter(({ plots }) => plots > 2).length).toBeGreaterThan(ends.length / 2);
    expect(ends.some(({ buildings }) => buildings.some(({ level }) => level === 2))).toBe(true);
    expect(Math.max(...ends.map(({ plots }) => plots))).toBeLessThanOrEqual(6);
  });

  it('never breaks when somebody takes over a grown agency', { timeout: 60_000 }, () => {
    for (const style of [STYLES.normal, STYLES.junk]) {
      let grown: Company | undefined;
      playGame(style, 'normal', 3, (company) => {
        grown = company;
      });
      expect(grown && playAtRandom(5, 300, grown).problem).toBeNull();
    }
  });

  it('would notice if something was wrong', () => {
    const { company } = playAtRandom(2, 200);
    expect(troublesOf(company)).toEqual([]);
    const wrong: Company[] = [
      { ...company, money: NaN },
      { ...company, day: company.day + 40 },
      { ...company, calendar: company.calendar.slice(0, -1).toReversed() },
      { ...company, nextId: 1 },
      { ...company, teams: { ...company.teams, research: { leader: null, size: -1, tired: 0 } } },
    ];
    for (const one of wrong) expect(troublesOf(one)).not.toEqual([]);
  });
});
