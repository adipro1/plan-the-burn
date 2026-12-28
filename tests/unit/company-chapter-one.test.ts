import { describe, expect, it } from 'vitest';
import { average, largerOf, middle, playGame, STYLES } from '../../scripts/chapter-one.ts';
import type { Style } from '../../scripts/chapter-one.ts';

const GAMES = 48;
const games = (style: Style, difficulty: 'easy' | 'normal' | 'hard' = 'normal', count = GAMES) =>
  Array.from({ length: count }, (_, i) => playGame(style, difficulty, (i + 1) * 7919));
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
    // One game in ten needs help. With 48 of them, luck alone could make that one in six.
    const many = GAMES * 3;
    const curious = games(STYLES.curious, 'normal', many);
    // The lab waits for the shepherd's land, so whoever strays from the way takes longer than before.
    const late = curious.filter(({ milestone }) => (milestone ?? Infinity) > 1200);
    expect(days(curious)).toBeLessThan(900);
    expect(late.length).toBeLessThanOrEqual(many * 0.15);
    // Land and larger buildings are worth saving for, so the money gets tight once or twice, on
    // purpose, but nobody sits in front of nothing.
    expect(middle(curious.map(({ lowestMoney }) => lowestMoney))).toBeGreaterThan(0.5);
    expect(curious.filter(({ rescues }) => rescues > 0).length).toBeLessThan(many * 0.13);
  }, 90_000);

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

  it('does not make haste the way to get rich, and leaves nobody with a pile of money', () => {
    // The losses of the hasty ones eat what their many jobs bring.
    expect(money(careful)).toBeGreaterThan(money(hasty) * 0.85);
    for (const list of [careful, normal, hasty]) {
      expect(money(list)).toBeGreaterThan(3);
      expect(money(list)).toBeLessThan(9);
    }
  });

  it('makes everybody choose: land for some of the buildings, and money for some larger ones', () => {
    for (const list of [careful, normal, hasty]) {
      const plots = average(list.map((game) => game.plots));
      expect(plots).toBeGreaterThanOrEqual(3.7);
      expect(plots).toBeLessThanOrEqual(5.4);
      expect(average(list.map(largerOf))).toBeGreaterThan(1);
      for (const { buildings } of list) {
        // Nobody goes without people and research, and nobody has it all.
        expect(buildings).toMatchObject({ hall: expect.any(Number), office: expect.any(Number) });
        expect(buildings.lab).toBeGreaterThan(0);
        expect(Object.values(buildings).filter((level) => level > 1).length).toBeLessThan(6);
      }
      // The second neighbour is hard to win, but most have won four plots by the end.
      expect(list.filter((game) => game.plots >= 4).length).toBeGreaterThan(GAMES * 0.7);
      const kinds = list.map(({ buildings }) => Object.keys(buildings).length);
      expect(kinds.filter((count) => count >= 6).length).toBeLessThan(GAMES * 0.2);
    }
  });

  it('pays off to make buildings larger', () => {
    for (const [style, list] of [
      [STYLES.normal, normal],
      [STYLES.hasty, hasty],
    ] as const)
      expect(days(list)).toBeLessThan(days(games({ ...style, larger: [] })));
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
}, 180_000);
