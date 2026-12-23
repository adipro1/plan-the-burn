import { describe, expect, it } from 'vitest';
import { average, middle, playGame, STYLES } from '../../scripts/chapter-one.ts';
import type { Style } from '../../scripts/chapter-one.ts';

const GAMES = 24;
const games = (style: Style, difficulty: 'easy' | 'normal' | 'hard' = 'normal') =>
  Array.from({ length: GAMES }, (_, i) => playGame(style, difficulty, (i + 1) * 7919));
const successRate = (list: ReturnType<typeof games>) =>
  average(list.map(({ successes, flights }) => successes / flights));
const days = (list: ReturnType<typeof games>) =>
  middle(list.map(({ milestone }) => milestone ?? Infinity));

/** Automatic players go from empty land to the milestone. `npm run chapter-one` shows more. */
describe('chapter 1', () => {
  const careful = games(STYLES.careful);
  const normal = games(STYLES.normal);
  const hasty = games(STYLES.hasty);

  it('can be finished by everybody', () => {
    for (const game of [...careful, ...normal]) expect(game.milestone).not.toBeNull();
    expect(hasty.filter(({ milestone }) => milestone === null).length).toBeLessThanOrEqual(1);
  });

  it('has the first launch after about three months', () => {
    const first = middle(normal.map(({ firstLaunch }) => firstLaunch));
    expect(first).toBeGreaterThanOrEqual(80);
    expect(first).toBeLessThanOrEqual(110);
  });

  it('takes one and a half to two years for players who never lose a day', () => {
    // People think longer than this player, so for them it is about the two years of the spec.
    for (const list of [careful, normal]) {
      expect(days(list)).toBeGreaterThan(450);
      expect(days(list)).toBeLessThan(730);
    }
  });

  it('hardly ever ruins a careful player, even when it is hard', () => {
    for (const list of [careful, games(STYLES.careful, 'hard')])
      expect(average(list.map(({ rescues }) => rescues))).toBeLessThan(0.1);
  });

  it('punishes haste with failures and lost time, and rewards tests', () => {
    expect(successRate(careful)).toBeGreaterThan(successRate(normal));
    expect(successRate(normal)).toBeGreaterThan(successRate(hasty) + 0.1);
    expect(days(hasty)).toBeGreaterThan(days(normal));
    expect(average(hasty.map(({ money }) => money))).toBeLessThan(
      average(normal.map(({ money }) => money)),
    );
  });

  it('is never won in half the time by one simple trick', () => {
    const tricks: Style[] = [
      { ...STYLES.normal, supplier: 'premium', tests: 'none' },
      { ...STYLES.normal, supplier: 'budget', tests: 'all' },
      { ...STYLES.normal, crafts: 3 },
    ];
    for (const trick of tricks) expect(days(games(trick))).toBeGreaterThan(days(normal) * 0.8);
  });

  it('is the same again with the same seed', () => {
    expect(playGame(STYLES.normal, 'normal', 7919)).toEqual(normal[0]);
  });
}, 60_000);
