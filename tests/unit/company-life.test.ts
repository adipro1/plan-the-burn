import { describe, expect, it } from 'vitest';
import { startCompany } from '../../src/game/company/company.ts';
import { GROWTH, lifeOf, MOST_GUESTS } from '../../src/game/company/life.ts';
import type { Company, FlightReport, Outcome } from '../../src/game/company/state.ts';

const flown = (...outcomes: Outcome[]): Company => ({
  ...startCompany('Test', 'normal', 3),
  reports: outcomes.map((outcome, craft): FlightReport => ({
    craft,
    day: craft,
    outcome,
    fault: null,
    test: null,
    pay: 0,
  })),
});
const wins = (n: number) => flown(...Array.from({ length: n }, () => 'success' as const));

describe('the life on the land', () => {
  it('starts with a camp and grows by one thing with every success', () => {
    expect(lifeOf(wins(0)).grown).toEqual(['camp']);
    for (let n = 1; n < GROWTH.length; n++) {
      const before = lifeOf(wins(n - 1));
      const now = lifeOf(wins(n));
      expect(now.grown).toEqual([...before.grown, before.next]);
      expect(now.guests).toBeGreaterThan(before.guests);
    }
    expect(lifeOf(wins(GROWTH.length)).next).toBeNull();
    expect(lifeOf(wins(80)).guests).toBe(MOST_GUESTS);
  });

  it('keeps everything after a loss and shows the wreck', () => {
    const before = lifeOf(wins(2));
    const after = lifeOf(flown('success', 'success', 'lost'));
    expect(after.grown).toEqual(before.grown);
    expect(after.guests).toBeGreaterThanOrEqual(before.guests);
    expect([before.wreck, after.wreck]).toEqual([false, true]);
  });

  it('counts the people who work there and what they do', () => {
    const company = startCompany('Test', 'normal', 3);
    expect(lifeOf(company)).toMatchObject({
      crew: 0,
      cars: 0,
      bicycles: 0,
      mood: expect.any(Number),
    });
    company.teams.assembly = {
      leader: { person: 'kofi-adomako', experience: 0 },
      size: 9,
      tired: 0,
    };
    company.research = [{ technology: 'any', done: 0, needed: 5 }];
    company.rescue = true;
    const life = lifeOf(company);
    expect(life).toMatchObject({ crew: 10, cars: 3, bicycles: 4, mood: 0 });
    expect(life.work).toEqual({
      parts: false,
      hall: false,
      tests: false,
      lab: true,
      warehouse: false,
    });
  });

  it('hangs up a patch for every finished job', () => {
    const company = startCompany('Test', 'normal', 3);
    const [first] = company.contracts;
    if (!first) throw new Error('No job.');
    expect(lifeOf(company).patches).toEqual([]);
    first.stage = 'done';
    expect(lifeOf(company).patches).toEqual([first.mission]);
  });
});
