import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SKIPS } from '../../src/data/company/skips.ts';
import type { Company, Notice } from '../../src/game/company/state.ts';
import { firstFlight, signed, start } from './company-c-help.ts';

// The clock of the game with a browser that only has what the clock asks for.
const page = {
  hidden: false,
  title: 'Game',
  look: () => undefined as void,
  addEventListener: (_: string, look: () => void) => void (page.look = look),
  removeEventListener: () => undefined,
};
/** The player goes to another tab, or comes back. */
const hide = (hidden: boolean) => {
  page.hidden = hidden;
  page.look();
};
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

const {
  alertOf,
  closeAlert,
  endAdvert,
  isRunning,
  open,
  passDay,
  rewardAdvert,
  runClock,
  runTime,
  skipAhead,
  useAgency,
} = await import('../../src/state/agencyStore.ts');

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
  it('ends on the day that it promised, tells the news then, and time goes on by itself', () => {
    play(waiting(20));
    skipAhead();
    expect(now().company!.skips).toBe(SKIPS.most - 1);
    expect(now().skipFor).toMatchObject({ kind: 'works', building: 902, until: 20, days: 20 });
    vi.advanceTimersByTime(300);
    expect(now().skipTo).not.toBeNull();
    vi.advanceTimersByTime(700);
    expect(now()).toMatchObject({ skipTo: null, skipFor: null, skipKept: false });
    expect(day()).toBe(20);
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
    expect(now()).toMatchObject({ skipKept: true });
    expect(now().company!.skips).toBe(SKIPS.most);
    closeAlert(letter);
    expect(now().skipKept).toBe(false);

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

  it('is given back only if less than a third of the promise has passed', () => {
    for (const [days, kept] of [
      [12, true],
      [25, false],
    ] as const) {
      play(waiting(50));
      skipAhead();
      while (day() < days) passDay();
      const news: Notice = { id: 1e6, day: days, kind: 'deadline-missed', values: {}, stop: true };
      useAgency.setState({ company: { ...now().company!, notices: [news] } });
      vi.advanceTimersByTime(50);
      expect(now()).toMatchObject({ skipTo: null, skipKept: kept });
      expect(now().company!.skips).toBe(SKIPS.most - (kept ? 0 : 1));
    }
  });

  it('does not tell again after a reload what was not worth telling', () => {
    const idea: Notice = { id: 5000, day: 9, kind: 'research-done', values: {}, stop: true };
    const site: Notice = { ...idea, id: 5001, kind: 'building-ready' };
    const company = { ...waiting(20), notices: [{ ...site, id: 4999 }, idea, site] };
    play({ ...company, nextId: 6000 });
    useAgency.setState({ skipTo: 60 });
    runTime(true);
    // The first one is behind us already, the last one follows as soon as the idea is read.
    expect(now().seen).toBe(4999);
    expect(alertOf(now())?.id).toBe(5000);
    closeAlert(idea);
    expect(now().seen).toBe(5001);
    useAgency.setState({ passed: [] });
    expect(alertOf(now())).toBeNull();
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
    expect(day()).toBe(50);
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

    // The skips are there as soon as the advertisement ends, and only once.
    play(waiting(50, { skips: 0 }));
    skipAhead();
    rewardAdvert();
    expect(now()).toMatchObject({ advert: true, skipTo: null });
    expect(now().company!.skips).toBe(SKIPS.perAd);
    endAdvert(false);
    rewardAdvert();
    expect(now().company!.skips).toBe(SKIPS.perAd);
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

describe('behind another tab', () => {
  const site = (days: number, more: Partial<Company> = {}) => waiting(days, { money: 40, ...more });
  const month = { id: 1001, day: 30, type: 'month', about: 0 };

  it('time goes on at the same speed, even if the browser wakes the page once a minute', () => {
    play(site(400));
    hide(true);
    vi.advanceTimersByTime(20_000);
    expect(day()).toBeGreaterThanOrEqual(39);
    expect(day()).toBeLessThanOrEqual(40);
    expect(page.title).toBe('Game');
    hide(false);
    expect(now().away).toEqual({ days: day(), why: null });
    // It is told until the player does something.
    runTime(true);
    expect(now().away).toBeNull();
    // A page that sleeps for a minute catches up in one go.
    hide(true);
    const at = day();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 60_000);
    vi.advanceTimersByTime(50);
    clock.mockRestore();
    expect(day() - at).toBeGreaterThanOrEqual(119);
    expect(day() - at).toBeLessThanOrEqual(121);
  });

  it('time stops for whatever needs an answer, and the tab says so', () => {
    play(site(20));
    hide(true);
    vi.advanceTimersByTime(60_000);
    expect(day()).toBe(20);
    expect(alertOf(now())?.kind).toBe('building-ready');
    expect(page.title).toContain('Your turn!');
    hide(false);
    expect(page.title).toBe('Game');
    expect(now().away).toEqual({ days: 20, why: null });
  });

  it('time stops long before the bank is empty', () => {
    const teams = {
      ...site(400).teams,
      assembly: { leader: null, size: 60, tired: 0 },
    };
    play(site(400, { money: 4, teams, calendar: [month] }));
    hide(true);
    vi.advanceTimersByTime(120_000);
    expect(now().company!.money).toBeGreaterThan(0.5);
    expect(now().company!.rescue).toBe(false);
    expect(day()).toBeGreaterThan(30);
    hide(false);
    expect(now().away).toMatchObject({ why: 'money' });
    expect(isRunning(now())).toBe(false);
    // The player may go on all the same, as long as somebody looks.
    runTime(true);
    const at = day();
    vi.advanceTimersByTime(3000);
    expect(day()).toBeGreaterThan(at);
  });

  it('time stops two weeks before a deadline, and after a year at the latest', () => {
    const contract = { ...signed(7, 'earth-photos'), deadline: 60 };
    const craft = { id: 8, contract: 7, stage: 'parts' };
    play(site(400, { contracts: [contract], crafts: [craft as never] }));
    useAgency.setState({ running: true });
    hide(true);
    vi.advanceTimersByTime(120_000);
    expect(day()).toBe(46);
    hide(false);
    expect(now().away).toEqual({ days: 46, why: 'deadline' });

    play(site(900));
    hide(true);
    vi.advanceTimersByTime(400_000);
    expect(day()).toBe(365);
    hide(false);
    expect(now().away).toEqual({ days: 365, why: 'year' });
  });

  it('time stays where it is if it stood still before', () => {
    play(site(400));
    runTime(false);
    hide(true);
    vi.advanceTimersByTime(60_000);
    expect(day()).toBe(0);
    expect(page.title).toBe('Game');
    hide(false);
    expect(now().away).toBeNull();
  });
});
