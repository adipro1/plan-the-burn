import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Company, Notice } from '../../src/game/company/state.ts';

// How chapter 4 lies in the days of the agency: what comes first, what waits, and when time goes on.
const box = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
};
vi.stubGlobal('window', { addEventListener: () => undefined });
vi.stubGlobal('document', { hidden: false, title: '', addEventListener: () => undefined });
vi.stubGlobal('localStorage', box());
vi.stubGlobal('sessionStorage', box());

const { alertOf, closeAlert, crewSpeaks, doIt, goOn, isRunning, open, runTime, useAgency } =
  await import('../../src/state/agencyStore.ts');
const { readSave } = await import('../../src/game/company/save.ts');
const { beginMars } = await import('../../src/game/company/mars/agency.ts');
const { marsNeeds } = await import('../../src/game/company/mars/way.ts');
const { marsLead, needsPlayer, optionsOf } = await import('../../src/game/company/options.ts');
const { startResearch } = await import('../../src/game/company/research.ts');
const { freshAreas } = await import('../../src/game/company/tips.ts');
const { looksAtMars, tooManyLetters } = await import('../../src/game/company/skips.ts');

const saved = (name: string): Company =>
  readSave(readFileSync(new URL(`../saves/${name}.json`, import.meta.url), 'utf8'))!.company;
const now = () => useAgency.getState();
const company = () => now().company!;
const play = (one: Company) =>
  useAgency.setState({
    ...useAgency.getInitialState(),
    company: one,
    title: null,
    seen: one.nextId - 1,
  });
/** Something that stops the clock has come with the last day. */
const comes = (kind: string, day = company().day, values: Notice['values'] = {}): Notice => {
  const one = structuredClone(company());
  const notice: Notice = { id: one.nextId++, day, kind, values, stop: true };
  one.notices.push(notice);
  useAgency.setState({ company: one, ran: now().running });
  return notice;
};

describe('the beginning of chapter 4', () => {
  beforeEach(() => {
    play(saved('chapter-4-start'));
    expect(doIt(beginMars())).toBe(true);
  });

  it('puts what Mars needs from the lab first, until somebody works on it', () => {
    const need = marsNeeds(company());
    expect(need?.readyOn).toBeNull();
    const [first, ...rest] = optionsOf(company());
    expect(first).toEqual(marsLead(company()));
    expect(first).toEqual({ kind: 'research', idea: need?.idea });
    expect(rest.length).toBeLessThan(3);
    expect(rest.map(({ kind }) => kind)).not.toContain('research');
    expect(doIt(startResearch(need!.idea))).toBe(true);
    expect(marsLead(company())).toBeNull();
  });

  it('marks nothing as new that was there before', () => {
    expect(freshAreas(company()).filter((area) => area !== 'mars')).toEqual([]);
  });

  it('goes on after news that ask for nothing, but not if the player has stopped the clock', () => {
    runTime(true);
    expect(needsPlayer(company())).toBe(false);
    closeAlert(comes('astronaut-tired', undefined, { person: 'emil' }));
    goOn();
    expect(now().running).toBe(true);
    runTime(false);
    closeAlert(comes('astronaut-tired', undefined, { person: 'emil' }));
    goOn();
    expect(now().running).toBe(false);
  });

  it('brings a letter that asks for nothing once a month', () => {
    const { day } = company();
    const letters = [0, 10, 29, 31, 45, 62].map((after) => comes('mars-dust', day + after));
    const over = tooManyLetters(company());
    // Another one may have come before the first of them.
    const told = letters.filter(({ id }) => !over.has(id)).map((one) => one.day);
    for (const [i, one] of told.entries())
      if (i > 0) expect(one - told[i - 1]!).toBeGreaterThanOrEqual(30);
    expect(told.length).toBeGreaterThan(1);
    expect(told.length).toBeLessThan(4);
  });

  it('opens a card in the Mars room only for whoever was sent to it', () => {
    open('mars', { marsAt: 'bench' });
    expect(now().marsAt).toBe('bench');
    open('mars');
    expect(now().marsAt).toBeNull();
  });
});

describe('while the rover drives', () => {
  beforeEach(() => {
    const one = saved('on-the-mars-drive');
    one.mars!.drive!.until = one.day + 3;
    play(one);
    runTime(true);
  });

  it('nobody at home interrupts, and it is told after the picture', () => {
    expect(looksAtMars(company())).toBe(true);
    const news = comes('astronaut-tired', undefined, { person: 'emil' });
    expect(alertOf(now())).toBeNull();
    const asked = structuredClone(company());
    asked.crew!.moment = { id: 1, key: 'fair', day: asked.day, people: ['toni', 'toni'] };
    useAgency.setState({ company: asked });
    expect(crewSpeaks(company())).toBe(false);
    expect(isRunning(now())).toBe(true);
    const seen = structuredClone(company());
    seen.mars!.drive!.until = null;
    useAgency.setState({ company: seen });
    expect(alertOf(now())?.id).toBe(news.id);
    expect(crewSpeaks(company())).toBe(true);
  });

  it('a late job is told at once, and what came before it is not lost', () => {
    const news = comes('astronaut-tired', undefined, { person: 'emil' });
    const late = comes('deadline-missed');
    expect(alertOf(now())?.id).toBe(late.id);
    closeAlert(late);
    expect(alertOf(now())).toBeNull();
    const seen = structuredClone(company());
    seen.mars!.drive!.until = null;
    useAgency.setState({ company: seen });
    expect(alertOf(now())?.id).toBe(news.id);
  });
});
