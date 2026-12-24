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

const money = (list: ReturnType<typeof games>) => middle(list.map((game) => game.money));

/** Automatic players go from empty land to the milestone. `npm run chapter-one` shows more. */
describe('chapter 1', () => {
  const careful = games(STYLES.careful);
  const normal = games(STYLES.normal);
  const hasty = games(STYLES.hasty);

  it('can be finished by everybody', () => {
    for (const game of [...careful, ...normal]) expect(game.milestone).not.toBeNull();
    expect(hasty.filter(({ milestone }) => milestone === null).length).toBeLessThanOrEqual(1);
  });

  it('carries somebody who plays it for the first time', () => {
    const curious = games(STYLES.curious);
    const late = curious.filter(({ milestone }) => (milestone ?? Infinity) > 1000);
    expect(days(curious)).toBeLessThan(900);
    expect(late.length).toBeLessThanOrEqual(GAMES * 0.15);
    // Once or twice the money gets tight, on purpose, but nobody sits in front of nothing.
    expect(middle(curious.map(({ lowestMoney }) => lowestMoney))).toBeGreaterThan(0.8);
    expect(curious.filter(({ rescues }) => rescues > 0).length).toBeLessThan(GAMES * 0.13);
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
    expect(average(hasty.map(({ lost }) => lost))).toBeGreaterThan(
      average(careful.map(({ lost }) => lost)) * 2,
    );
  });

  it('pays those who dare: more jobs and more money, for whoever can live with the losses', () => {
    expect(money(hasty)).toBeGreaterThan(money(careful));
    // Comfortable for the careful ones, but never so much that nothing matters.
    expect(money(careful)).toBeGreaterThan(3);
    expect(money(hasty)).toBeLessThan(25);
  });

  it('does not make junk and a hard shake the best way for everybody', () => {
    const junk = games(STYLES.junk);
    expect(successRate(junk)).toBeLessThan(successRate(normal) - 0.04);
    expect(days(junk)).toBeGreaterThan(days(normal) * 0.9);
  });

  it('brings hardly any trouble twice', () => {
    for (const list of [careful, normal])
      expect(average(list.map(({ repeats }) => repeats))).toBeLessThan(0.3);
    // Whoever never tests is asked on nearly every flight, so something comes back at times.
    expect(average(hasty.map(({ repeats }) => repeats))).toBeLessThan(1.2);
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
