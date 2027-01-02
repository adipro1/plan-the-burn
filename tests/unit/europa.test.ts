import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PROOF, ROUND_COSTS } from '../../src/data/company/europa.ts';
import { chapterNow } from '../../src/game/company/journey.ts';
import { chaptersOf } from '../../src/game/company/chapters.ts';
import { play } from '../../src/game/company/company.ts';
import { act, type Change } from '../../src/game/company/engine.ts';
import {
  ageOfMina,
  answerShip,
  beginEuropa,
  canDrawShip,
  drawShip,
  europaAsks,
  halfUp,
  moveShip,
  readShip,
  sendShip,
  tourOf,
  wayOf,
} from '../../src/game/company/europa/agency.ts';
import { ARMOUR, checkShip, type ShipDesign } from '../../src/game/company/europa/ship.ts';
import { answersTo, flyTour, planTour, riskAt } from '../../src/game/company/europa/tour.ts';
import { flyWay, planShip, WAY_ASKS } from '../../src/game/company/europa/voyage.ts';
import { nextStep } from '../../src/game/company/guide.ts';
import { rocketJobs } from '../../src/game/company/rocket/agency.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';
import {
  arrivalSpeed,
  brakeAt,
  passOf,
  radioMinutes,
  shipOn,
  WAY,
} from '../../src/sim/europa/way.ts';

const load = (name: string): Company => {
  const save = readSave(readFileSync(`tests/saves/${name}.json`, 'utf8'));
  if (!save) throw new Error(name);
  return save.company;
};
const must = (company: Company, ...changes: Change[]): Company =>
  changes.reduce((now, change) => {
    const done = act(now, change);
    if (!done.ok) throw new Error(done.why);
    return done.company;
  }, company);
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const SHIP: ShipDesign = { name: 'Kettle', armour: 1, tools: ['camera', 'heat'] };
const up = (company: Company): Company =>
  must(
    company,
    (now) => (halfUp(now, 'tank'), null),
    (now) => (halfUp(now, 'ship'), null),
  );

describe('the way to Jupiter', () => {
  it('is bent by Mars and the Earth for free', () => {
    for (const place of ['mars', 'earth'] as const) {
      const { comes, leaves, height } = passOf(place);
      expect(Math.abs(comes - leaves)).toBeLessThan(0.08);
      expect(height).toBeGreaterThan(500);
    }
  });
  it('meets every planet on its day and never jumps', () => {
    for (let day = 0; day < WAY.jupiter + 50; day += 1) {
      const [a, b] = [shipOn(day), shipOn(day + 1)];
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.03);
    }
  });
  it('brakes cheaper where it is closer, and the radio takes its time', () => {
    expect(arrivalSpeed()).toBeGreaterThan(5);
    expect(brakeAt(5)).toBeLessThan(brakeAt(9));
    expect(radioMinutes(WAY.jupiter)).toBeGreaterThan(33);
    expect(radioMinutes(WAY.jupiter)).toBeLessThan(54);
  });
});

describe('the ship', () => {
  it('has a name and two different tools', () => {
    expect(checkShip(SHIP)).toEqual([]);
    expect(checkShip({ ...SHIP, name: ' ' })).toContain('name');
    expect(checkShip({ ...SHIP, tools: ['camera'] })).toContain('tools');
    expect(checkShip({ ...SHIP, tools: ['camera', 'camera'] })).toContain('twice');
  });
  it('trades armour against dives', () => {
    expect(ARMOUR[0].tank).toBeGreaterThan(ARMOUR[2].tank);
    expect(ARMOUR[0].lets).toBeGreaterThan(ARMOUR[2].lets);
  });
  it('always reaches Jupiter with six dives, whatever anybody says', () => {
    for (let seed = 1; seed < 60; seed++) {
      const plan = planShip(dice(seed * 77), { ...SHIP, armour: 2 });
      for (let mask = 0; mask < 64; mask++) {
        const choices: string[] = [];
        for (let i = 0; i < WAY_ASKS.length; i++) {
          const { next } = flyWay(plan, choices, 60);
          choices.push(next?.options[(mask >> i) & 1]?.key ?? '');
        }
        const end = flyWay(plan, choices, 60);
        expect(end.next).toBeNull();
        expect(end.rounds).toBeGreaterThanOrEqual(6);
        expect(end.health).toBeGreaterThan(0.5);
      }
    }
  });
  it('costs what was said, or something between the least and the most', () => {
    for (let seed = 1; seed < 80; seed++) {
      const plan = planShip(dice(seed * 31), SHIP);
      const choices: string[] = [];
      for (const ask of WAY_ASKS) {
        const { next } = flyWay(plan, choices);
        const option = next?.options[seed % 2];
        if (!option) throw new Error(ask);
        choices.push(option.key);
        const answer = flyWay(plan, choices).answers[ask];
        // A frozen valve makes the start of the engine longer. That was said when it went to sleep.
        const more = ask === 'stutter' ? 0.03 / ROUND_COSTS : 0.35;
        expect(answer?.dives).toBeGreaterThanOrEqual(ask === 'earth' ? 0 : option.dives - 1e-9);
        expect(answer?.dives).toBeLessThanOrEqual((option.worst ?? option.dives) + more);
      }
    }
  });
});

const tour = (seed: number, design = SHIP) =>
  planTour(dice(seed * 131), design, { rounds: 9.4, health: 0.95 });
/** Sends everything home until the scientists say that the last dive may come. */
const until = (seed: number) => {
  const plan = tour(seed);
  const moves: string[] = [];
  let now = flyTour(plan, moves);
  while (now.next && !(now.next.ask === 'where' && now.next.enough)) {
    const { ask } = now.next;
    moves.push(ask === 'week' ? 'send' : (answersTo(now.next)[0] ?? ''));
    now = flyTour(plan, moves);
  }
  return { plan, moves, now };
};
const begun = () => must(load('chapter-5-start'), beginEuropa());

describe('the dives', () => {
  it('count only what was sent home', () => {
    const plan = tour(3);
    const first = flyTour(plan, []).next;
    if (first?.ask !== 'where') throw new Error('No first dive.');
    const dived = flyTour(plan, [first.offers[0]?.place ?? '']);
    expect(dived.home).toBe(0);
    const sent = flyTour(plan, [first.offers[0]?.place ?? '', 'send']);
    expect(sent.home).toBeCloseTo(dived.aboard, 9);
    expect(sent.aboard).toBe(0);
  });
  it('end for everybody, whatever anybody presses', () => {
    for (let seed = 1; seed < 400; seed++) {
      const plan = tour(seed, { ...SHIP, armour: (seed % 3) as 0 | 1 | 2 });
      const press = dice(seed + 9);
      const moves: string[] = [];
      let now = flyTour(plan, moves);
      for (let i = 0; i < 120 && now.next; i++) {
        const all = answersTo(now.next);
        moves.push(all[Math.floor(press() * all.length)] ?? '');
        now = flyTour(plan, moves);
        expect(now.health).toBeGreaterThanOrEqual(0);
        expect(now.health).toBeLessThanOrEqual(1);
        expect(now.home).toBeGreaterThanOrEqual(0);
      }
      expect(now.end).not.toBeNull();
      const { grade, proof } = now.end ?? { grade: 'trace', proof: 0 };
      expect(grade).toBe(
        proof >= PROOF.certain ? 'certain' : proof >= PROOF.strong ? 'strong' : 'trace',
      );
    }
  });
  it('fail as often as the player was told', () => {
    let [said, came] = [0, 0];
    for (let seed = 1; seed < 3000; seed++) {
      const plan = tour(seed);
      const moves: string[] = [];
      let now = flyTour(plan, moves);
      while (now.next && now.next.ask !== 'thin') {
        const { next, dives } = now;
        if (next.ask === 'where') said += next.risk;
        const week = next.ask === 'week' ? (next.ways.includes('aim') ? 'aim' : next.ways[0]) : '';
        moves.push(
          next.ask === 'where'
            ? (next.offers[0]?.place ?? '')
            : next.ask === 'trouble'
              ? 'safe'
              : (week ?? ''),
        );
        now = flyTour(plan, moves);
        const dive = now.dives.at(-1);
        // Nothing else takes finds away from somebody who is careful.
        if (now.dives.length > dives.length && dive && dive.lost > 0 && dive.health > 0) came += 1;
        if (now.dives.length > dives.length && dive?.health === 0)
          said -= next.ask === 'where' ? next.risk : 0;
      }
    }
    expect(came / said).toBeGreaterThan(0.85);
    expect(came / said).toBeLessThan(1.1);
  });
  it('send what is aboard before the last dive, and offer three places that the ship knows', () => {
    const enough = Array.from({ length: 50 }, (_, seed) => until(seed + 1)).find(
      ({ now }) => now.next !== null,
    );
    if (!enough) throw new Error('Never enough.');
    const { plan, moves, now } = enough;
    const went = flyTour(plan, [...moves, 'last']);
    expect(went.aboard).toBe(0);
    expect(went.home).toBeGreaterThanOrEqual(now.home);
    if (went.next?.ask !== 'thin') throw new Error(String(went.next?.ask));
    expect(went.next.places).toHaveLength(3);
    const ice = went.next.places.map(({ place }) => plan.ice[place]);
    const seen = now.dives.map(({ place }) => plan.ice[place]);
    expect(Math.min(...ice)).toBeLessThanOrEqual(Math.min(...seen));
    // The eye for heat has measured it.
    for (const { place, km, sure } of went.next.places) {
      expect(km).toBe(plan.ice[place]);
      expect(sure).toBe(true);
    }
  });
  it('never offer the same three places twice in a row, and grow riskier', () => {
    const plan = tour(8);
    for (let i = 1; i < plan.all.length; i++)
      expect(plan.all[i]?.offers).not.toEqual(plan.all[i - 1]?.offers);
    expect(riskAt(0.2)).toBeGreaterThan(riskAt(0.8));
  });
});

describe('chapter 5 in the agency', () => {
  it('begins after the old river and asks for the drawing first', () => {
    const now = begun();
    expect(chapterNow(now).number).toBe(5);
    expect(now.europa?.first).toBeGreaterThanOrEqual(now.day + 330);
    expect(rocketJobs(now)).not.toContain('europa-tank');
    expect(canDrawShip(now)).toBe(true);
    const drawn = must(now, drawShip(SHIP));
    expect(rocketJobs(drawn)).toContain('europa-tank');
    expect(nextStep(drawn)).not.toMatchObject({ kind: 'mars' });
  });
  it('lets no day pass while the ship waits for an answer', () => {
    let now = up(must(begun(), drawShip(SHIP)));
    expect(canDrawShip(now)).toBe(false);
    for (let i = 0; i < 20 && !europaAsks(now); i++) now = play(now, now.day + 1);
    expect(now.europa?.call).toBe('wing');
    now = must(now, answerShip('walk'), readShip());
    expect(now.europa?.stage).toBe('ready');
    now = { ...now, money: 500 };
    for (let i = 0; i < 900 && !europaAsks(now); i++) now = play(now, now.day + 1);
    expect(now.europa?.call).toBe('go');
    now = must(now, sendShip());
    expect(now.europa?.left).toBe(now.europa?.first);
  });
  it('goes on from a saved game at any moment', () => {
    for (const name of [
      'ready-to-leave',
      'past-home',
      'at-jupiter',
      'last-dive',
      'europa-ending',
    ]) {
      const company = load(name);
      const again = readSave(writeSave({ company, seen: 0 }))?.company;
      expect(again).toEqual(company);
      expect(europaAsks(company)).toBe(true);
    }
  });
  it('mends a broken ship without losing the agency', () => {
    const company = load('at-jupiter') as unknown as { europa: unknown };
    for (const broken of [null, 7, {}, { ...(company.europa as object), tour: { moves: 3 } }]) {
      const text = JSON.stringify({
        ...JSON.parse(writeSave({ company: load('at-jupiter'), seen: 0 })),
        company: { ...company, europa: broken },
      });
      const mended = readSave(text)?.company;
      expect(mended?.europa?.stage).toBe('build');
      expect(mended?.money).toBe(load('at-jupiter').money);
    }
  });
  it('plans the next call again if the calendar has lost it', () => {
    let company = load('past-home');
    company = must(company, answerShip('steer'), readShip());
    company.calendar = company.calendar.filter(({ type }) => !type.startsWith('europa-'));
    const mended = readSave(writeSave({ company, seen: 0 }))?.company;
    const types = mended?.calendar.map(({ type }) => type) ?? [];
    for (const type of ['europa-cold', 'europa-help', 'europa-jupiter', 'europa-month'])
      expect(types.filter((one) => one === type)).toHaveLength(1);
  });
  it('ends with the chapter done, and Mina is a teenager', () => {
    const before = load('europa-ending');
    expect(tourOf(before)?.next?.ask).toBe('button');
    const now = must(before, moveShip('mina'));
    expect(now.europa?.stage).toBe('over');
    expect(chaptersOf(now)[4]?.state).toBe('done');
    expect(europaAsks(now)).toBe(false);
    expect(ageOfMina(now)).toBeGreaterThanOrEqual(12);
    expect(ageOfMina(now)).toBeLessThan(20);
    expect(now.notices.at(-1)?.values['mission']).toBe('ocean');
    expect(wayOf(now)?.next).toBeNull();
    expect(play(now, now.day + 60).day).toBeGreaterThan(now.day);
  });
});
