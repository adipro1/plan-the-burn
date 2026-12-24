import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SKIPS } from '../../src/data/company/skips.ts';
import type { Company, Notice } from '../../src/game/company/state.ts';
import { firstFlight, start } from './company-c-help.ts';

// The clock of the game with a browser that only has what the clock asks for.
const page = { hidden: false };
const box = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
};
vi.stubGlobal('window', { addEventListener: () => undefined });
vi.stubGlobal('document', page);
vi.stubGlobal('localStorage', box());
vi.stubGlobal('sessionStorage', box());

const { alertOf, endAdvert, isRunning, open, passDay, runClock, runTime, skipAhead, useAgency } =
  await import('../../src/state/agencyStore.ts');

/** The builders make the hall larger for so many days, and nobody has anything else to do. */
const waiting = (days: number, more: Partial<Company> = {}): Company =>
  start({
    reports: [firstFlight, firstFlight],
    technologies: ['earth-camera', 'better-antenna', 'reliable-electronics'],
    contracts: [],
    buildings: [
      { id: 901, kind: 'hall', plot: 1, level: 1, works: null },
      { id: 902, kind: 'office', plot: 2, level: 2, works: { level: 3, ready: days } },
      { id: 903, kind: 'lab', plot: 0, level: 1, works: null },
    ],
    calendar: [{ id: 1000, day: days, type: 'works', about: 902 }],
    nextId: 2000,
    ...more,
  });
const play = (company: Company) =>
  useAgency.setState({ ...useAgency.getInitialState(), company, title: null, running: true });
const now = () => useAgency.getState();
const day = () => now().company!.day;

let stop: () => void;
beforeEach(() => {
  vi.useFakeTimers();
  page.hidden = false;
  stop = runClock();
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe('a skip', () => {
  it('runs through news to its last day, tells them then, and time goes on by itself', () => {
    play(waiting(20));
    skipAhead();
    expect(now().company!.skips).toBe(SKIPS.most - 1);
    vi.advanceTimersByTime(800);
    expect(day()).toBeGreaterThan(20);
    expect(now().skipTo).not.toBeNull();
    expect(alertOf(now())).toBeNull();
    vi.advanceTimersByTime(1000);
    expect(now().skipTo).toBeNull();
    expect(day()).toBe(SKIPS.days);
    expect(alertOf(now())?.kind).toBe('building-ready');
    expect(now()).toMatchObject({ held: false, running: true });
    useAgency.setState({ seen: 1e9 });
    expect(isRunning(now())).toBe(true);
    // It was a whole skip, so it is used up.
    expect(now().company!.skips).toBe(SKIPS.most - 1);
  });

  it('comes back when something interrupts it at once, but not when the player does', () => {
    const letter: Notice = { id: 1e6, day: 2, kind: 'deadline-missed', values: {}, stop: true };
    play(waiting(50));
    skipAhead();
    vi.advanceTimersByTime(50);
    useAgency.setState({ company: { ...now().company!, notices: [letter] } });
    vi.advanceTimersByTime(50);
    expect(now().skipTo).toBeNull();
    expect(alertOf(now())?.kind).toBe('deadline-missed');
    expect(now().company!.skips).toBe(SKIPS.most);

    for (const interrupt of [() => runTime(false), () => open('jobs')]) {
      play(waiting(50));
      skipAhead();
      vi.advanceTimersByTime(50);
      interrupt();
      vi.advanceTimersByTime(50);
      expect(now().skipTo).toBeNull();
      expect(now().company!.skips).toBe(SKIPS.most - 1);
    }
  });

  it('waits behind another tab and then goes on', () => {
    play(waiting(50));
    skipAhead();
    vi.advanceTimersByTime(100);
    const at = day();
    page.hidden = true;
    vi.advanceTimersByTime(5000);
    expect(day()).toBe(at);
    expect(now().skipTo).not.toBeNull();
    page.hidden = false;
    vi.advanceTimersByTime(2000);
    expect(day()).toBeGreaterThanOrEqual(SKIPS.days);
  });

  it('is offered for an advertisement only before a long wait, and then starts at once', () => {
    play(waiting(SKIPS.worthAd - 1, { skips: 0 }));
    skipAhead();
    expect(now()).toMatchObject({ advert: false, skipTo: null });

    play(waiting(50, { skips: 0 }));
    skipAhead();
    expect(now().advert).toBe(true);
    endAdvert(false);
    expect(now()).toMatchObject({ advert: false, skipTo: null });
    skipAhead();
    endAdvert(true);
    expect(now().skipTo).toBe(SKIPS.days);
    expect(now().company!.skips).toBe(SKIPS.perAd - 1);
  });
});

describe('the evening before a launch', () => {
  it('ends a skip, and no screen can open over it', () => {
    const flight = { id: 1001, day: 30, type: 'flight', about: 7 };
    const company = waiting(50);
    play({ ...company, calendar: [flight, ...company.calendar] });
    skipAhead();
    vi.advanceTimersByTime(2000);
    expect(now()).toMatchObject({ launchDay: 7, skipTo: null });
    expect(day()).toBe(29);
    open('journey');
    expect(now().screen).toBeNull();
    passDay();
    expect(day()).toBe(29);
    useAgency.setState({ launchDay: null, company: { ...now().company!, rescue: true } });
    open('jobs');
    expect(now().screen).toBeNull();
    useAgency.setState({ company: { ...now().company!, rescue: false } });
    open('jobs');
    expect(now().screen).toBe('jobs');
  });
});
