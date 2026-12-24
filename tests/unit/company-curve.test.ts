import { describe, expect, it } from 'vitest';
import { play, startCompany } from '../../src/game/company/company.ts';
import { placeBuilding } from '../../src/game/company/land.ts';
import { act } from '../../src/game/company/engine.ts';
import { comingMoney, emptyDay, pastMoney } from '../../src/ui/agency/curve.ts';

const start = startCompany('Test', 'normal', 3);

describe('the curve of the money', () => {
  it('begins with what was there and ends with what is there now', () => {
    const built = act(start, placeBuilding('hall', 1));
    if (!built.ok) throw new Error(built.why);
    const later = play(play(built.company, 70), 70);
    const past = pastMoney(later);
    expect(past[0]).toMatchObject({ day: 0 });
    expect(past[0]?.money).toBeCloseTo(start.money, 6);
    expect(past.at(-1)).toEqual({ day: later.day, money: later.money });
    for (const [i, { day }] of past.entries())
      expect(day).toBeGreaterThanOrEqual(past[i - 1]?.day ?? 0);
  });

  it('goes on from today, and knows when the money is gone', () => {
    expect(comingMoney(start)[0]).toEqual({ day: 0, money: start.money });
    expect(emptyDay(start)).toBeNull();
    const poor = { ...play(start, 5), money: -1 };
    expect(emptyDay(poor)).toBe(comingMoney(poor)[1]?.day);
  });
});
