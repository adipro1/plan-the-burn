import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HEADLAND } from '../../src/data/company/buildings.ts';
import type { RocketPlan } from '../../src/game/company/rocket/design.ts';
import { goalOf } from '../../src/game/company/rocket/design.ts';
import { bodyOf } from '../../src/game/company/rocket/design.ts';
import type { RocketFault } from '../../src/game/company/rocket/faults.ts';
import type { BuiltRocket, RocketReport } from '../../src/game/company/rocket/hangar.ts';
import { hangarOf } from '../../src/game/company/rocket/hangar.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import type { Company } from '../../src/game/company/state.ts';
import { EDGE, momentAt, ownFilm, skipTo } from '../../src/render/land/own/schedule.ts';
import type { RocketFailure } from '../../src/sim/rocketAscent.ts';
import { flyRocket } from '../../src/sim/rocketAscent.ts';
import { climbed, climbedOf } from '../../src/ui/format.ts';
import { firstFlight, start } from './company-c-help.ts';

const box = () => {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
};
vi.stubGlobal('window', { addEventListener: () => undefined });
vi.stubGlobal('document', { hidden: false });
vi.stubGlobal('localStorage', box());
vi.stubGlobal('sessionStorage', box());
const { alertOf, isRunning, newAgency, open, playSlot, save, useAgency } =
  await import('../../src/state/agencyStore.ts');
const {
  closeFiring,
  closeOwnResult,
  endFiringFilm,
  endOwnFilm,
  endRollOut,
  fireOwn,
  launchOwn,
  rollOutOwn,
} = await import('../../src/state/ownFlight.ts');
const { useLand } = await import('../../src/state/landStore.ts');

const planOf = (key: string): RocketPlan => {
  const plan = SAMPLES.find((one) => one.key === key)?.plan;
  if (!plan) throw new Error(key);
  return plan;
};
const jump = planOf('first-jump');
const space = planOf('edge-of-space');

const onPad = (plan: RocketPlan, more: Partial<BuiltRocket> = {}): Company => {
  const company = start({
    chapter: 2,
    money: 10,
    reports: [firstFlight],
    contracts: [],
    calendar: [],
  });
  return {
    ...company,
    buildings: [
      ...company.buildings,
      { id: 950, kind: 'pad', plot: HEADLAND, level: 1, works: null },
    ],
    hangar: {
      ...hangarOf(company),
      rocket: {
        id: 7,
        name: 'Skylark',
        plan,
        goal: 'height',
        payload: 60,
        job: null,
        stage: 'pad',
        until: null,
        risks: [],
        faults: [],
        cost: 0.4,
        ...more,
      },
    },
  };
};
const play = (company: Company) =>
  useAgency.setState({ ...useAgency.getInitialState(), company, title: null, running: true });
const now = () => useAgency.getState();

const ready = (more: Partial<Company> = {}): Company => ({
  ...onPad(jump, { stage: 'ready' }),
  ...more,
}); /** Starts and saves a game with this agency, and returns what loading the page again does. */
const load = (company: Company) => {
  useAgency.setState({ ...useAgency.getInitialState() });
  newAgency('Test', 'normal');
  const { slot } = now();
  useAgency.setState({ company });
  save();
  return () => {
    if (slot === null) throw new Error('No slot.');
    expect(playSlot(slot)).toBe(true);
  };
};

describe('the launch of an own rocket', () => {
  beforeEach(() => {
    useLand.setState({ mode: 'land' });
    play(onPad(jump));
  });

  it('shows the film first and lets the flight count afterwards', () => {
    expect(isRunning(now())).toBe(true);
    const before = now().company;
    expect(launchOwn()).toBe(true);
    expect(now().company).toBe(before);
    expect(now().own?.step).toBe('film');
    expect(isRunning(now())).toBe(false);
    endOwnFilm();
    expect(now().own?.step).toBe('result');
    expect(now().company?.hangar?.rocket).toBeNull();
    expect(now().company?.hangar?.highest).toBeCloseTo(26, 0);
    expect(isRunning(now())).toBe(false);
    closeOwnResult();
    expect(now().own).toBeNull();
    expect(now().company?.hangar?.reports).toHaveLength(1);
  });

  it('gives the same result when the page is loaded again during the film', () => {
    const risky = onPad(space, {
      faults: Array.from({ length: 8 }, (_, i) => ({
        id: i,
        kind: 'x',
        place: 'engine',
        stage: 0,
        chance: 0.5,
        effect: 'engine-stop',
        after: 10 + i,
        found: false,
      })) as unknown as BuiltRocket['faults'],
    });
    const fly = () => {
      play(structuredClone(risky));
      launchOwn();
      return now().own?.report;
    };
    expect(fly()).toEqual(fly());
  });

  it('allows one launch at a time', () => {
    expect(launchOwn()).toBe(true);
    expect(launchOwn()).toBe(false);
    open('jobs');
    expect(now().screen).toBeNull();
    play(onPad(jump));
    useAgency.setState({ launchDay: 3 });
    expect(launchOwn()).toBe(false);
    play(onPad(jump, { stage: 'ready' }));
    expect(launchOwn()).toBe(false);
    expect(now().why).toBe('rocket-not-on-pad');
    expect(now().own).toBeNull();
  });
});

describe('the way to the pad', () => {
  beforeEach(() => {
    useLand.setState({ mode: 'land' });
    play(ready());
  });

  it('takes one click, and the days have passed when it stands there', () => {
    const before = now().company;
    expect(rollOutOwn()).toBe(true);
    // Until the film is over nothing has changed, so a page that is loaded again begins here.
    expect(now().company).toBe(before);
    expect(isRunning(now())).toBe(false);
    expect(rollOutOwn()).toBe(false);
    expect(launchOwn()).toBe(false);
    open('jobs');
    expect(now().screen).toBeNull();
    endRollOut();
    expect(now().arrival).toBeNull();
    expect(now().company?.hangar?.rocket?.stage).toBe('pad');
    expect(now().company?.day).toBe((before?.day ?? 0) + 2);
    expect(launchOwn()).toBe(true);
  });

  it('loses nothing that happens on these days', () => {
    const company = ready();
    const { day } = company;
    play({
      ...company,
      buildings: company.buildings.map((one) =>
        one.kind === 'pad' ? { ...one, works: { level: 2, ready: day + 1 } } : one,
      ),
      calendar: [{ id: 990, day: day + 1, type: 'works', about: 950 }],
    });
    rollOutOwn();
    endRollOut();
    expect(now().company?.buildings.find(({ kind }) => kind === 'pad')?.works).toBeNull();
    expect(now().company?.hangar?.rocket?.stage).toBe('pad');
    // The news waits for the player on the land.
    expect(alertOf(now())).not.toBeNull();
  });

  it('lets the calendar go on day by day when a launch comes first', () => {
    const company = ready();
    play({ ...company, calendar: [{ id: 990, day: company.day + 2, type: 'flight', about: 3 }] });
    expect(rollOutOwn()).toBe(true);
    expect(now().arrival).toBeNull();
    expect(now().company?.hangar?.rocket?.stage).toBe('rolling');
    expect(now().company?.day).toBe(company.day);
  });

  it('says why it cannot go', () => {
    play(onPad(jump, { stage: 'building', until: 900 }));
    expect(rollOutOwn()).toBe(false);
    expect(now().why).toBe('rocket-not-ready');
  });
});

/** A second rocket in the hall, after a first one that has flown. */
const second = (more: Partial<BuiltRocket> = {}): Company => {
  const company = onPad(space, { stage: 'ready', ...more });
  const report = { id: 5, end: 'landed', highest: 26, plan: jump } as unknown as RocketReport;
  return { ...company, hangar: { ...hangarOf(company), reports: [report] } };
};
const seam: RocketFault = {
  kind: 'worn-pump',
  part: 'wren',
  chance: 0.5,
  stage: 0,
  unit: 0,
  found: false,
};

describe('the engines on the stand', () => {
  beforeEach(() => {
    useLand.setState({ mode: 'land' });
    play(second());
  });

  it('shows the film first, and then the days have passed', () => {
    const before = now().company;
    expect(fireOwn('normal')).toBe(true);
    expect(now().company).toBe(before);
    expect(now().firing).toMatchObject({ step: 'film' });
    expect(isRunning(now())).toBe(false);
    expect(fireOwn('normal')).toBe(false);
    expect(rollOutOwn()).toBe(false);
    open('jobs');
    expect(now().screen).toBeNull();
    endFiringFilm();
    const firing = now().firing?.rocket.firings?.at(-1);
    expect(now().firing?.step).toBe('result');
    expect(now().company?.hangar?.rocket?.stage).toBe('ready');
    expect(now().company?.day).toBe((before?.day ?? 0) + (firing?.days ?? 0));
    expect(isRunning(now())).toBe(false);
    closeFiring();
    expect(now().firing).toBeNull();
    // The card has told it, so no notice tells it again.
    expect(alertOf(now())).toBeNull();
    expect(rollOutOwn()).toBe(true);
  });

  it('ends the same way when the page is loaded again during the film', () => {
    const again = load(second({ faults: [seam] }));
    fireOwn('hard');
    const first = now().firing?.rocket.firings;
    again();
    expect(now().firing).toBeNull();
    expect(now().company?.hangar?.rocket?.stage).toBe('ready');
    expect(now().company?.hangar?.rocket?.firings).toBeUndefined();
    fireOwn('hard');
    expect(now().firing?.rocket.firings).toEqual(first);
  });

  it('shows the card again until it was closed', () => {
    const again = load(second());
    fireOwn('normal');
    endFiringFilm();
    const { rocket } = now().firing ?? {};
    again();
    expect(now().firing).toMatchObject({ step: 'result', rocket: { firings: rocket?.firings } });
    closeFiring();
    again();
    expect(now().firing).toBeNull();
    expect(now().company?.hangar?.rocket?.firings).toHaveLength(1);
  });

  it('lets the calendar go on day by day when a launch comes first', () => {
    const company = second();
    play({ ...company, calendar: [{ id: 990, day: company.day + 2, type: 'flight', about: 3 }] });
    expect(fireOwn('normal')).toBe(true);
    endFiringFilm();
    expect(now().firing?.step).toBe('result');
    expect(now().company?.day).toBe(company.day);
    expect(now().company?.hangar?.rocket?.stage).toBe('firing');
  });

  it('says why it cannot be done', () => {
    play(onPad(space, { stage: 'ready' }));
    expect(fireOwn('normal')).toBe(false);
    expect(now().why).toBe('first-flight');
    play({ ...second(), money: 0 });
    expect(fireOwn('normal')).toBe(false);
    expect(now().why).toBe('not-enough-money');
    expect(now().firing).toBeNull();
  });
});

describe('a page that is loaded again', () => {
  it('shows the card of the last flight until it was closed', () => {
    useLand.setState({ mode: 'land' });
    const again = load(onPad({ ...jump, fins: false }));
    launchOwn();
    again();
    expect(now().own).toBeNull();
    expect(now().company?.hangar?.rocket?.stage).toBe('pad');
    launchOwn();
    endOwnFilm();
    const report = now().own?.report;
    again();
    expect(now().own).toMatchObject({ step: 'result', report });
    expect(isRunning(now())).toBe(false);
    closeOwnResult();
    again();
    expect(now().own).toBeNull();
    expect(now().company?.hangar?.reports).toHaveLength(1);
  });

  it('finds the rocket in the hall when it was on its way', () => {
    useLand.setState({ mode: 'land' });
    const again = load(onPad(jump, { stage: 'ready' }));
    rollOutOwn();
    again();
    expect(now().arrival).toBeNull();
    expect(now().company?.hangar?.rocket?.stage).toBe('ready');
  });
});

describe('heights on the screen', () => {
  it('rounds to the nearest km, but never over a line that counts', () => {
    expect(climbed(228.6)).toBe('229 km');
    expect(climbed(99.6)).toBe('99 km');
    expect(climbed(100)).toBe('100 km');
    expect(climbed(26.2)).toBe('26 km');
    expect(climbed(0.4)).toBe('400 m');
    expect(climbedOf(26.2, 100)).toBe('26 of 100 km');
    expect(climbedOf(0.4, 100)).toBe('400 m of 100 km');
  });
});

const goal = goalOf('height');
const fly = (plan: RocketPlan, failures: readonly RocketFailure[] = []) =>
  flyRocket(bodyOf(plan, 60), goal, 0.03, { failures, record: true });
const keys = (flight: ReturnType<typeof fly>) => ownFilm(flight).beats.map(({ key }) => key);

describe('the film of an own rocket', () => {
  const cases = {
    jump: fly(jump),
    space: fly(space),
    'no fins': fly({ ...jump, fins: false }),
    burst: fly(space, [{ kind: 'explosion', stage: 0, after: 31 }]),
    'one engine stops': fly(space, [{ kind: 'engine-stop', stage: 0, after: 30 }]),
    'the only engine stops': fly(jump, [{ kind: 'engine-stop', stage: 0, after: 12 }]),
    'stops at once': fly(jump, [{ kind: 'engine-stop', stage: 0, after: 1 }]),
    'weak engine': fly(space, [{ kind: 'weak-engine', stage: 0, after: 8 }]),
    'too heavy': fly({
      ...jump,
      stages: [{ engine: 'wren', count: 1, width: 'slim', tank: 3 }],
    }),
    'nine small ones': flyRocket(bodyOf(planOf('nine-small'), 200), goalOf('low'), 0.2, {
      record: true,
    }),
  };

  it('takes 35 to 50 seconds for a good flight', () => {
    for (const flight of [cases.jump, cases.space]) {
      const { lasts } = ownFilm(flight);
      expect(lasts).toBeGreaterThan(35);
      expect(lasts).toBeLessThan(50.5);
    }
  });

  it('shows the edge of space only to a rocket that gets there', () => {
    expect(keys(cases.jump)).not.toContain('line');
    const film = ownFilm(cases.space);
    expect(film.beats.map(({ key }) => key)).toContain('line');
    const line = film.beats.find(({ key }) => key === 'line');
    expect(line?.from).toBeLessThan(film.spaceAt);
    expect(line?.to).toBeGreaterThan(film.spaceAt);
  });

  it('tells every end in its own way', () => {
    expect(keys(cases['no fins'])).toEqual([
      'count',
      'ignite',
      'wobble',
      'tumble',
      'loss',
      'again',
    ]);
    expect(keys(cases.burst).slice(-2)).toEqual(['loss', 'again']);
    expect(ownFilm(cases.burst).lossAt).toBeCloseTo(31, 0);
    expect(keys(cases['one engine stops'])).toContain('cough');
    expect(keys(cases['too heavy'])).toEqual(['count', 'ignite', 'stuck', 'still']);
    for (const flight of [cases.jump, cases.space, cases['one engine stops']])
      expect(keys(flight).slice(-2)).toEqual(['chute', 'splash']);
  });

  it('lets a rocket that sinks with burning engines fall until it meets the ground', () => {
    const flight = fly(space, [{ kind: 'engine-stop', stage: 0, after: 12 }]);
    expect(flight.end).toBe('fell-back');
    const film = ownFilm(flight);
    const views = film.beats.map(({ key }) => key);
    expect(views.slice(-3)).toEqual(['highest', 'impact', 'loss']);
    expect(views).not.toContain('cutoff');
    const last = film.beats.at(-1);
    expect(momentAt(film, flight, goal, last?.start ?? 0).altitude).toBeCloseTo(0, 1);
    expect(film.lossAt).toBeLessThanOrEqual(flight.time);
  });

  it('keeps a rocket that is too heavy on its pad', () => {
    const flight = cases['too heavy'];
    const film = ownFilm(flight);
    const { state } = momentAt(film, flight, goal, film.lasts - 1);
    expect(state.downrange).toBeCloseTo(0, 6);
    expect(state.altitude).toBeCloseTo(0, 6);
  });

  for (const [name, flight] of Object.entries(cases))
    it(`runs without a gap in the film: ${name}`, () => {
      const film = ownFilm(flight);
      let begins = 0;
      for (const beat of film.beats) {
        expect(beat.start).toBeCloseTo(begins, 6);
        expect(beat.lasts).toBeGreaterThan(0.5);
        expect(beat.to).toBeGreaterThanOrEqual(beat.from);
        begins += beat.lasts;
      }
      expect(film.lasts).toBeCloseTo(begins, 6);
      expect(film.lasts).toBeLessThan(60);
      let [last, key] = [-Infinity, ''];
      for (let s = 0; s <= film.lasts; s += 0.05) {
        const { t, beat, altitude, speed } = momentAt(film, flight, goal, s);
        expect(Number.isFinite(altitude + speed + t)).toBe(true);
        // Only a replay goes back in time.
        if (beat.key !== 'again' || key === beat.key) expect(t).toBeGreaterThanOrEqual(last - 1e-9);
        // The numbers never show more than the calculation has.
        expect(altitude).toBeLessThanOrEqual(flight.highest + 1e-3);
        [last, key] = [t, beat.key];
      }
      expect(momentAt(film, flight, goal, 0).altitude).toBe(0);
      expect(skipTo(film, 1)).toBeGreaterThan(1);
      expect(skipTo(film, skipTo(film, 1))).toBe(film.lasts);
    });

  it('shows an only engine that fails from near by, and not as its planned end', () => {
    const film = keys(fly(jump, [{ kind: 'engine-stop', stage: 0, after: 12 }]));
    expect(film).toContain('cough');
    expect(film).not.toContain('cutoff');
  });

  it('shows the highest point that was calculated', () => {
    for (const flight of [cases.jump, cases.space]) {
      const film = ownFilm(flight);
      const beat = film.beats.find(({ key }) => key === 'highest');
      const seen = momentAt(film, flight, goal, (beat?.start ?? 0) + (beat?.lasts ?? 0) / 2);
      expect(seen.altitude).toBeCloseTo(flight.highest, 1);
    }
    expect(cases.space.highest).toBeGreaterThan(EDGE);
  });
});
