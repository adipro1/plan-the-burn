import { describe, expect, it } from 'vitest';
import { EXTRAS_FOR_SALE } from '../../src/data/company/extras.ts';
import type { ExtraKey } from '../../src/data/company/extras.ts';
import { GOALS } from '../../src/data/company/goals.ts';
import { MISSIONS } from '../../src/data/company/missions.ts';
import { TWISTS } from '../../src/data/company/twists.ts';
import { freshTwists } from '../../src/game/company/answers.ts';
import {
  damages,
  openOffers,
  settle,
  stakeOf,
  startContracts,
} from '../../src/game/company/contracts.ts';
import { needsOf, works } from '../../src/game/company/design.ts';
import { buyExtra, extrasOnOffer } from '../../src/game/company/extras.ts';
import { nextRocket } from '../../src/game/company/flight.ts';
import {
  ALL_PATCHES,
  checkGoals,
  openGoals,
  patches,
  recordsOf,
} from '../../src/game/company/records.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company, FlightReport } from '../../src/game/company/state.ts';
import { missionText } from '../../src/text/agency.ts';
import { betNews, jobNews, sideStories } from '../../src/text/paper.ts';
import { extrasText, goalText, photoText, wishText } from '../../src/text/jobs.ts';
import { sideNews } from '../../src/text/flight.ts';
import { basics, firstFlight, must, refusal, signed, start } from './company-c-help.ts';

const flight = (mission: string, more: Partial<FlightReport> = {}): FlightReport => ({
  ...firstFlight,
  mission,
  ...more,
});
const reached = (reports: FlightReport[], more: Partial<Company> = {}): Company => {
  const company = start({ reports, ...more });
  checkGoals(company);
  return company;
};

describe('goals', () => {
  it('are reached once, bring what they say, and have words', () => {
    const company = reached([
      flight('university-radio'),
      flight('weather-camera'),
      flight('small-load-low'),
    ]);
    expect(company.goals).toEqual(['three-up']);
    checkGoals(company);
    expect(company.goals).toEqual(['three-up']);
    for (const key of Object.keys(GOALS)) expect(goalText[key]?.text, key).toBeTruthy();
    expect(openGoals(company).map(({ key }) => key)).not.toContain('three-up');
  });

  it('can all be reached: there are enough patches for the full wall', () => {
    for (const { counts, needed } of Object.values(GOALS))
      if (counts === 'patches') expect(needed).toBeLessThanOrEqual(ALL_PATCHES.length);
  });

  it('count patches once, whatever the orbit was, and read saves from before', () => {
    const two = [flight('small-message-low'), flight('small-message-high')];
    expect(patches(start({ reports: two }))).toEqual(['small-message']);
    const old = start({ reports: [firstFlight], achieved: ['university-radio'] });
    expect(patches(old)).toEqual(['university-radio']);
    expect(recordsOf(old).longestRun).toBe(1);
  });
});

describe('things that nobody needs', () => {
  it('can be bought once, for money, after some launches', () => {
    const company = start({ reports: Array.from({ length: 5 }, () => firstFlight) });
    expect(extrasOnOffer(company)).toEqual(Object.keys(EXTRAS_FOR_SALE));
    expect(refusal(start(), buyExtra('statue'))).toBe('not-on-offer');
    expect(refusal({ ...company, money: 0.1 }, buyExtra('statue'))).toBe('not-enough-money');
    const richer = must(company, buyExtra('seat'));
    expect(richer.money).toBeCloseTo(company.money - EXTRAS_FOR_SALE.seat.price);
    expect(refusal(richer, buyExtra('seat'))).toBe('already-yours');
    expect(nextRocket(richer)).toBeLessThanOrEqual(nextRocket(company));
    expect(damages(must(company, buyExtra('lawyer')), 2)).toBe(1);
  });

  it('are described, and are still there after loading', () => {
    for (const key of Object.keys(EXTRAS_FOR_SALE))
      expect(extrasText.items[key]?.text).toBeTruthy();
    const company = start({ extras: ['coffee' satisfies ExtraKey], goals: ['three-up'] });
    const again = readSave(writeSave({ company, seen: 0 }))!.company;
    expect(again.extras).toEqual(['coffee']);
    expect(again.goals).toEqual(['three-up']);
  });
});

/** An agency that has won the chapter. */
const winner = (wins: number) =>
  start({
    achieved: ['university-radio', 'earth-photos'],
    reports: Array.from({ length: wins }, () => firstFlight),
  });

describe('after the milestone', () => {
  it('raises the stakes with every success in a row, and a loss ends the row', () => {
    expect(stakeOf(start({ reports: [firstFlight] }))).toBe(0);
    // One success is no row.
    expect(stakeOf(winner(1))).toBe(0);
    expect(stakeOf(winner(2))).toBe(2);
    expect(stakeOf(winner(3))).toBe(3);
    expect(stakeOf(winner(30))).toBe(8);
    const fallen = winner(5);
    fallen.reports.push({ ...firstFlight, outcome: 'lost' });
    expect(stakeOf(fallen)).toBe(0);
  });

  it('offers jobs with two wishes at once that pay more and cost more if they are lost', () => {
    const company = winner(5);
    company.contracts = [signed(500, 'small-message-low')];
    startContracts(company);
    settle(company, 500, 'success');
    const small = openOffers(company).filter(({ mission }) => mission.startsWith('small-'));
    expect(small.length).toBeGreaterThan(0);
    for (const { twists, penalty } of small) {
      expect(twists).toHaveLength(2);
      expect(penalty).toBeGreaterThan(1);
    }
    const [risky] = small;
    company.contracts = [{ ...risky!, stage: 'signed' }];
    const before = company.money;
    settle(company, risky!.id, 'lost');
    expect(company.money).toBeCloseTo(before - risky!.penalty!);
  });
});

describe('wishes', () => {
  it('are new for whoever has built the same satellite three times', () => {
    const last = { id: 9, name: 'A', body: 'small-satellite', parts: basics, flown: 3 };
    const company = start({
      designs: [last],
      crafts: [1, 2, 3].map((id) => ({
        id,
        design: 9,
        contract: null,
        stage: 'gone' as const,
        until: null,
        risks: [],
        faults: [],
        tests: [],
        insured: false,
        cost: 1,
      })),
    });
    const names = Object.keys(TWISTS['message']!).map((name) => `message-${name}`);
    const wishes = freshTwists(company, 'small-message-low', names);
    expect(wishes.length).toBeGreaterThan(2);
    for (const wish of wishes)
      expect(works(last, needsOf('small-message-low', [wish]), company), wish).toBe(false);
  });

  it('are said by the client in their own words', () => {
    for (const [job, list] of Object.entries(TWISTS))
      for (const name of Object.keys(list)) expect(wishText(`${job}-${name}`)).toBeTruthy();
    for (const { key, twist } of MISSIONS) if (twist) expect(wishText(key), key).toBeTruthy();
  });
});

describe('the newspaper', () => {
  it('has more than forty small stories and prints none twice before all have been told', () => {
    expect(sideStories.length).toBeGreaterThan(40);
    const told = Array.from({ length: Math.floor(sideStories.length / 2) }, (_, i) =>
      sideNews(i),
    ).flat();
    expect(new Set(told.map(([title]) => title)).size).toBe(told.length);
  });

  it('says something else about each part of the big goal, and the last one leads to all three', () => {
    const say = (leg: number, last = false) =>
      photoText.of('earth-photos', false, { craft: 9, leg, last });
    const all = [0, 1, 2].map((leg) => say(leg));
    expect(new Set(all.map(({ title }) => title)).size).toBe(3);
    expect(new Set(all.map(({ line }) => line)).size).toBe(3);
    expect(say(2, true).title).toBe(all[2]!.title);
    expect(say(2, true).line).toMatch(/all three/);
  });

  it('has a story for every job with a character and two for every crazy one', () => {
    for (const { key, type } of MISSIONS) {
      if (type === 'bet') expect(betNews[key.slice(4)], key).toHaveLength(2);
      if (type !== 'bet') continue;
      expect(photoText.of(key, false, { craft: 0 }).line).toBeTruthy();
      expect(missionText(key).name).toBeTruthy();
    }
    for (const key of Object.keys(jobNews)) expect(missionText(key).name).toBeTruthy();
  });
});
