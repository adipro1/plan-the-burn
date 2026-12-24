import { describe, expect, it } from 'vitest';
import { HEADLAND } from '../../src/data/company/buildings.ts';
import { chaptersOf } from '../../src/game/company/chapters.ts';
import { play } from '../../src/game/company/company.ts';
import { act } from '../../src/game/company/engine.ts';
import { placeBuilding } from '../../src/game/company/land.ts';
import {
  beginRockets,
  buildRocket,
  canBeginRockets,
  designChance,
  flightOfReport,
  launchRocket,
  rocketJobs,
  rollOut,
} from '../../src/game/company/rocket/agency.ts';
import { hangarOf } from '../../src/game/company/rocket/hangar.ts';
import { SAMPLES } from '../../src/game/company/rocket/samples.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';
import { firstFlight, must, start } from './company-c-help.ts';

const planOf = (key: string) => {
  const plan = SAMPLES.find((one) => one.key === key)?.plan;
  if (!plan) throw new Error(key);
  return plan;
};
const jump = planOf('first-jump');
const space = planOf('edge-of-space');

const finished = (): Company =>
  start({
    money: 40,
    achieved: ['university-radio', 'earth-photos'],
    technologies: ['earth-camera', 'better-antenna', 'reliable-electronics'],
    reports: [firstFlight],
    hadLab: true,
  });
const withPad = (): Company => {
  const company = must(finished(), beginRockets());
  return { ...company, buildings: [...company.buildings, pad] };
};
const pad = { id: 950, kind: 'pad', plot: HEADLAND, level: 1, works: null } as const;

/** Builds a rocket, brings it out and launches it. */
function flyOne(company: Company, plan = jump, job: string | null = null): Company {
  let now = must(company, buildRocket('Test', plan, job));
  while (hangarOf(now).rocket?.stage === 'building') now = play(now, now.day + 1);
  now = must(now, rollOut());
  while (hangarOf(now).rocket?.stage === 'rolling') now = play(now, now.day + 1);
  return must(now, launchRocket());
}

describe('the start of chapter 2', () => {
  it('opens only after chapter 1, and only when the player turns the page', () => {
    expect(act(start(), beginRockets()).ok).toBe(false);
    const company = finished();
    expect(canBeginRockets(company)).toBe(true);
    expect(chaptersOf(company)[1]?.goals).toEqual([]);
    const begun = must(company, beginRockets());
    expect(chaptersOf(begun)[1]).toMatchObject({ state: 'now' });
    expect(chaptersOf(begun)[1]?.goals[0]).toBe('launch-pad');
    expect(act(begun, beginRockets()).ok).toBe(false);
  });

  it('puts the launch pad on the headland and nowhere else', () => {
    expect(act(finished(), placeBuilding('pad', HEADLAND)).ok).toBe(false);
    const begun = must(finished(), beginRockets());
    expect(act(begun, placeBuilding('pad', 1)).ok).toBe(false);
    expect(act(begun, placeBuilding('office', HEADLAND)).ok).toBe(false);
    expect(act(begun, placeBuilding('pad', HEADLAND)).ok).toBe(true);
  });
});

describe('own rockets', () => {
  it('need a pad', () => {
    const begun = must(finished(), beginRockets());
    expect(act(begun, buildRocket('Test', jump, null))).toMatchObject({ why: 'rocket-no-pad' });
  });

  it('fly quietly the first time, and as high as the workshop has promised', () => {
    const flown = flyOne(withPad());
    const [report] = hangarOf(flown).reports;
    expect(report).toMatchObject({ success: true, record: true, failures: [] });
    expect(report?.highest).toBeGreaterThan(20);
    expect(report && flightOfReport(report).highest).toBeCloseTo(report?.highest ?? 0, 6);
    expect(hangarOf(flown).rocket).toBeNull();
  });

  it('tip over without fins, even the first one', () => {
    const [report] = hangarOf(flyOne(withPad(), { ...jump, fins: false })).reports;
    expect(report).toMatchObject({ success: false, end: 'tipped-over' });
  });

  it('are paid for a job only if they get high enough', () => {
    const once = flyOne(withPad());
    expect(rocketJobs(withPad())).toEqual([]);
    expect(rocketJobs(once)).toEqual(['weather-balloon']);
    expect(designChance(once, jump, 'weather-balloon')).toEqual([0, 0]);
    const [low, high] = designChance(once, space, 'weather-balloon');
    expect(low).toBeGreaterThan(0.4);
    expect(high).toBeLessThan(1);
    const low26 = hangarOf(flyOne(once, jump, 'weather-balloon')).reports.at(-1);
    expect(low26).toMatchObject({ success: false, pay: 0 });
  });

  it('give the same result however often the launch is loaded', () => {
    let now = must(flyOne(withPad()), buildRocket('Two', space, 'weather-balloon'));
    now = play(now, now.day + 60);
    now = play(now, now.day + 60);
    now = must(now, rollOut());
    now = play(now, now.day + 10);
    const again = readSave(writeSave({ company: now, seen: 0 }))?.company;
    expect(again && must(again, launchRocket())).toEqual(must(now, launchRocket()));
  });

  it('survive a save, and a broken hangar does not cost the agency', () => {
    const company = must(withPad(), buildRocket('Test', jump, null));
    expect(readSave(writeSave({ company, seen: 0 }))?.company).toEqual(company);
    const broken = { ...company, hangar: { rocket: 7 } } as unknown as Company;
    const read = readSave(writeSave({ company: broken, seen: 0 }))?.company;
    expect(read?.hangar).toBeUndefined();
    expect(read?.calendar.some(({ type }) => type.startsWith('rocket-'))).toBe(false);
  });
});
