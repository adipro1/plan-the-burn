import { describe, expect, it } from 'vitest';
import { startCompany } from '../../src/game/company/company.ts';
import { act } from '../../src/game/company/engine.ts';
import { areasOf } from '../../src/game/company/guide.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';
import { freshAreas, isNew, learn, type Tip, tipsOf } from '../../src/game/company/tips.ts';
import { tipText } from '../../src/text/tips.ts';
import { playGame, STYLES } from '../../scripts/chapter-one.ts';

const [style] = Object.values(STYLES);
const games: Company[] = [];
playGame(style!, 'normal', 3, (company) => {
  if (company.reports.length !== games.length) games.push(structuredClone(company));
});
const after = (flights: number): Company => {
  const found = games.find((one) => one.reports.length === flights);
  if (!found) throw new Error(`No game with ${String(flights)} flights`);
  return structuredClone(found);
};
const told = (company: Company, tip: Tip): Company => {
  const result = act(company, learn(tip));
  if (!result.ok) throw new Error(result.why);
  return result.company;
};

describe('what Toni explains once', () => {
  it('is all new in a new agency, and each thing only once', () => {
    let company = startCompany('Test', 'normal', 1);
    expect(isNew(company, 'jobs')).toBe(true);
    company = told(told(company, 'jobs'), 'jobs');
    expect(company.tips).toEqual(['jobs']);
    expect(isNew(company, 'jobs')).toBe(false);
    expect(isNew(company, 'research')).toBe(true);
  });

  it('stays known in a saved game', () => {
    const company = told(startCompany('Test', 'normal', 1), 'jobs');
    expect(readSave(writeSave({ company, seen: 0 }))?.company.tips).toEqual(['jobs']);
  });

  it('does not lose a game over a list that is broken', () => {
    const company = { ...startCompany('Test', 'normal', 1), tips: [7] };
    const save = readSave(writeSave({ company: company as unknown as Company, seen: 0 }));
    expect(save).not.toBeNull();
    expect(save?.company.tips).toBeUndefined();
  });

  it('spares agencies from before what they use already, but not what comes later', () => {
    const { tips: _, ...old } = after(4);
    for (const area of areasOf(old)) expect(isNew(old, area), area).toBe(false);
    expect(freshAreas(old)).toEqual([]);
    expect(isNew(old, 'rocket')).toBe(true);
    // The first thing learned must not make the rest new again.
    expect(tipsOf(told(old, 'rocket'))).toEqual([...tipsOf(old), 'rocket']);
  });

  it('helps agencies from before that have hardly begun', () => {
    const { tips: _, ...old } = after(1);
    expect(isNew(old, 'jobs')).toBe(true);
  });

  it('marks in the menu what came later and was never opened', () => {
    const company = after(2);
    expect(freshAreas(company)).toContain('extras');
    expect(freshAreas(company)).not.toContain('jobs');
    expect(freshAreas(told(company, 'extras'))).not.toContain('extras');
  });

  it('is short', () => {
    for (const text of Object.values(tipText.tips)) {
      expect(text.length, text).toBeLessThanOrEqual(110);
      expect(text.split(/[.!?](?:\s|$)/).length - 1, text).toBeLessThanOrEqual(2);
    }
  });
});
