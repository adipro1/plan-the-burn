import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HEADLAND } from '../../src/data/company/buildings.ts';
import { TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import { homeChoices } from '../../src/game/company/rocket/home.ts';
import { hangarOf } from '../../src/game/company/rocket/hangar.ts';
import type { BuiltRocket } from '../../src/game/company/rocket/hangar.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import type { Company, Craft } from '../../src/game/company/state.ts';
import { firstFlight, signed, start } from './company-c-help.ts';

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
const { isRunning, newAgency, playSlot, save, useAgency } =
  await import('../../src/state/agencyStore.ts');
const { answerOwn, closeOwnResult, endOwnFilm, endOwnPhase, flyWithoutScene, launchOwn } =
  await import('../../src/state/ownFlight.ts');

/** A small rocket without a fault on its pad. */
const onPad = (more: Partial<BuiltRocket>, extra: Partial<Company> = {}): Company => {
  const plan = SAMPLES.find(({ key }) => key === 'nine-small')!.plan;
  const rocket: BuiltRocket = {
    id: 40,
    name: 'Gull',
    plan,
    goal: 'low',
    payload: 180,
    job: 'there-and-back',
    stage: 'pad',
    until: null,
    risks: [],
    faults: [],
    cost: 6,
    ...more,
  };
  return start({
    chapter: 2,
    money: 10,
    reports: [firstFlight, firstFlight],
    technologies: Object.keys(TECHNOLOGIES),
    buildings: [
      { id: 901, kind: 'hall', plot: 0, level: 2, works: null },
      { id: 950, kind: 'pad', plot: HEADLAND, level: 1, works: null },
    ],
    hangar: {
      ...hangarOf(start()),
      rocket,
      highest: 300,
      orbits: 1,
      jobs: { 'weather-balloon': 1 },
      paid: { 'there-and-back': 4.2 },
    },
    ...extra,
  });
};
const state = () => useAgency.getState();
/** What somebody finds who loads the page again now. */
const reload = () => {
  const { slot } = state();
  useAgency.setState({ company: null, own: null, result: null, title: 'home' });
  expect(playSlot(slot!)).toBe(true);
};
beforeEach(() => {
  vi.stubGlobal('localStorage', box());
  newAgency('Test', 'normal');
});
const begin = (company: Company) => {
  useAgency.setState({ company, screen: null });
  save();
  expect(launchOwn()).toBe(true);
};

describe('a flight that is not over with the climb', () => {
  it('goes from the film to the way home, and every answer survives loading the page', () => {
    begin(onPad({}));
    expect(state().own?.step).toBe('film');
    // In the film the rocket still stands on its pad.
    reload();
    expect(hangarOf(state().company!).rocket?.stage).toBe('pad');
    expect(launchOwn()).toBe(true);
    endOwnFilm();
    expect(state().own?.step).toBe('home');
    expect(isRunning(state())).toBe(false);
    endOwnPhase();
    expect(state().own?.step).toBe('home');
    const { money } = state().company!;
    reload();
    expect(state().own?.step).toBe('home');
    for (let i = 0; i < 4 && state().own?.step === 'home'; i += 1) {
      const { phase } = state().own!.report;
      if (phase?.kind !== 'home') throw new Error('no way home');
      const question = homeChoices(phase.plan, phase.choice);
      if (!question) break;
      const report = answerOwn({ [question.ask]: question.options[0]!.key });
      expect(report?.phase).toEqual(state().company!.hangar!.reports.at(-1)!.phase);
      const before = state().company;
      reload();
      expect(state().company).toEqual(before);
    }
    const { report } = state().own!;
    expect(report.phase?.end).not.toBeNull();
    expect(state().company!.money).toBeCloseTo(money + report.pay, 6);
    // Whoever loads the page after the last answer gets the card.
    expect(state().own?.step).toBe('result');
    closeOwnResult();
    expect(state().own).toBeNull();
    expect(hangarOf(state().company!).unread).toBeUndefined();
  });

  it('ends with the choices of the crew when the way home cannot be shown', () => {
    begin(onPad({}));
    endOwnFilm();
    expect(state().own?.step).toBe('home');
    flyWithoutScene();
    expect(state().own?.step).toBe('result');
    expect(state().own?.report.phase).toMatchObject({ end: { choice: { way: 'middle' } } });
  });

  it('shows the card of a satellite after the card of its rocket', () => {
    const craft: Craft = {
      id: 7,
      design: 5,
      contract: 1,
      stage: 'waiting',
      until: null,
      risks: [],
      faults: [],
      tests: [],
      insured: false,
      cost: 1,
    };
    begin(
      onPad(
        { job: 'craft-7', craft: 7, goal: 'high', payload: 45 },
        {
          designs: [{ id: 5, name: 'Finch', body: 'small-satellite', parts: {}, flown: 3 }],
          contracts: [signed(1, 'university-radio')],
          crafts: [craft],
        },
      ),
    );
    endOwnFilm();
    expect(state().own?.step).toBe('result');
    expect(state().result).toBeNull();
    closeOwnResult();
    expect(state().result).toMatchObject({ craft: 7, own: 'arrived' });
  });
});
