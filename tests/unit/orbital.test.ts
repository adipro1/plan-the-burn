import { describe, expect, it } from 'vitest';
import {
  EVENTS,
  GUESTS,
  GUEST_INFOS,
  MODULES,
  MODULE_INFOS,
  MODULE_JOBS,
  STATION,
} from '../../src/data/company/orbital.ts';
import { ASTRONAUTS } from '../../src/data/company/astronauts.ts';
import { corpsOf, newAstronaut } from '../../src/game/company/astronauts/crew.ts';
import { play, startCompany } from '../../src/game/company/company.ts';
import { type Change, act, clone } from '../../src/game/company/engine.ts';
import {
  answerEvent,
  answerWalk,
  beginWalk,
  bedsOf,
  chooseModule,
  closeEvent,
  closeWalk,
  comeHome,
  daysLeft,
  dockModule,
  isUp,
  lettersOf,
  moduleClosed,
  moveClosed,
  moveIn,
  orbitalOf,
  powerOf,
  researchOf,
  roomOf,
  supply,
  useOf,
} from '../../src/game/company/orbital/station.ts';
import { flyWalk } from '../../src/game/company/orbital/spacewalk.ts';
import {
  answerGuest,
  answerWish,
  closeReview,
  fits,
  guestArrives,
  peace,
  signClosed,
  signGuest,
  visitChance,
} from '../../src/game/company/orbital/tourists.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';

const TEAM = ['emil', 'davi', 'zofia', 'odile', 'kenji', 'priya'];
function begin(seed = 1, up = ['emil', 'davi'], modules = ['living'] as const): Company {
  const company = startCompany('Test', 'normal', seed);
  company.money = 100;
  // Only the station is looked at here.
  company.calendar = [];
  corpsOf(company).crew = TEAM.map((one) => newAstronaut(one, []));
  for (const one of modules) dockModule(company, one);
  moveIn(company, up);
  return company;
}
const go = (company: Company, change: Change): Company => {
  const result = act(company, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
};
const refused = (company: Company, change: Change) => {
  const result = act(company, change);
  return result.ok ? null : result.why;
};

/** Answers everything, and flies up food when Toni says so. */
function live(company: Company, until: number, seen: string[] = []): Company {
  let now = company;
  for (let i = 0; i < 2000 && now.day < until; i++) {
    now = play(now, until);
    const { orbital } = now;
    if (!orbital) break;
    if (orbital.event) {
      seen.push(orbital.event.key);
      now = go(now, answerEvent(i % 2 === 0 ? 0 : 1));
      if (now.orbital?.told) now = go(now, closeEvent());
      const damage = now.orbital?.broken[0];
      const who = now.orbital?.residents[0]?.person;
      if (damage && who) {
        now = go(now, beginWalk(damage, who));
        while (now.orbital?.walk?.end === null) {
          const { next } = flyWalk(now.orbital.walk.plan, now.orbital.walk.choices);
          now = go(now, answerWalk(next?.crew ?? ''));
        }
        now = go(now, closeWalk());
      }
    }
    if (now.orbital?.reminded === now.day) {
      now = clone(now);
      now.day += 25;
      supply(now);
    }
  }
  return now;
}

describe('the own station', () => {
  it('runs by itself for months, and Toni says in time when it needs food', () => {
    let company = begin();
    const { orbital } = company;
    if (!orbital) throw new Error('No station.');
    expect(daysLeft(orbital)).toBeGreaterThan(80);
    company = {
      ...company,
      calendar: company.calendar.filter(({ type }) => type === 'orbital-week'),
    };
    // It stops for letters from guests on the way.
    for (let i = 0; i < 3 && company.orbital?.reminded === null; i++) company = play(company, 200);
    const low = company.notices.find(({ kind }) => kind === 'orbital-low');
    expect(low?.stop).toBe(true);
    // Enough for a rocket with groceries, which takes about a month.
    expect(low?.values['days']).toBeGreaterThan(35);
    expect(company.orbital?.residents).toHaveLength(2);
  });

  it('brings everybody home before anything is empty', () => {
    let company = begin();
    for (let i = 0; i < 40; i++) {
      company = play(company, 300);
      if (company.orbital?.event) company = go(company, answerEvent(0));
      if (company.orbital?.told) company = go(company, closeEvent());
    }
    expect(company.orbital?.residents).toHaveLength(0);
    expect(corpsOf(company).crew).toHaveLength(TEAM.length);
    expect(corpsOf(company).lost).toHaveLength(0);
    expect(company.notices.some(({ kind }) => kind === 'orbital-empty')).toBe(true);
  });

  it('needs power for what it does', () => {
    const company = begin();
    const orbital = orbitalOf(company);
    expect(powerOf(orbital).share).toBe(1);
    dockModule(company, 'greenhouse');
    expect(powerOf(orbital).share).toBeLessThan(1);
    const dark = researchOf(company);
    const eats = useOf(orbital).food;
    dockModule(company, 'power');
    expect(powerOf(orbital).share).toBe(1);
    expect(researchOf(company)).toBeGreaterThan(dark);
    expect(useOf(orbital).food).toBeLessThan(eats);
    orbital.broken.push('leak');
    expect(useOf(orbital, 0).air).toBeGreaterThan(0);
  });

  it('grows in the order that the player wants, once somebody can sleep there', () => {
    const empty = startCompany('Test', 'normal', 1);
    expect(moduleClosed(empty, 'cupola')).toBe('orbital-needs-living');
    expect(moduleClosed(empty, 'power')).toBeNull();
    const company = begin();
    expect(refused(company, chooseModule('living'))).toBe('orbital-has-it');
    for (const key of MODULES.slice(1)) expect(refused(company, chooseModule(key))).toBeNull();
    // Everything fits on the rocket that has carried the station.
    for (const { mass } of Object.values(MODULE_INFOS)) expect(mass).toBeLessThan(3000);
    expect(Object.keys(MODULE_JOBS)).toHaveLength(MODULES.length);
  });

  it('knows who is up there, and has only so many beds', () => {
    const company = begin();
    expect(isUp(company, 'emil')).toBe(true);
    expect(isUp(company, 'odile')).toBe(false);
    expect(moveClosed(company, ['emil'])).toBe('astronaut-away');
    expect(moveClosed(company, ['odile', 'kenji'])).toBe('orbital-no-beds');
    const home = go(company, comeHome(['emil']));
    expect(isUp(home, 'emil')).toBe(false);
    expect(corpsOf(home).crew.find(({ person }) => person === 'emil')?.flights).toBe(1);
    supply(company, 1e6);
    expect(orbitalOf(company).food).toBe(roomOf(orbitalOf(company)));
  });

  it('has something new every few weeks, and never two things at once', () => {
    const seen: string[] = [];
    let company = begin(3);
    for (const key of ['power', 'greenhouse', 'cupola', 'dock'] as const) dockModule(company, key);
    company = live(company, 420, seen);
    expect(seen.length).toBeGreaterThan(9);
    expect(seen.length).toBeLessThan(20);
    // The first year has no repeats, as long as there is something new.
    expect(new Set(seen.slice(0, 9)).size).toBe(9);
    for (const { choices } of Object.values(EVENTS)) expect(choices).toHaveLength(2);
  });

  it('opens again from a save at any moment', () => {
    let company = begin(3);
    for (let i = 0; i < 30; i++) {
      company = play(company, company.day + 20);
      const back = readSave(writeSave({ company, seen: 0 }));
      expect(back?.company).toEqual(JSON.parse(JSON.stringify(company)));
      if (company.orbital?.event) company = go(company, answerEvent(0));
      const damage = company.orbital?.broken[0];
      const who = company.orbital?.residents[0]?.person;
      if (damage && who && !company.orbital?.walk) {
        company = go(company, beginWalk(damage, who));
        company = go(company, answerWalk('hooks'));
      }
    }
  });

  it('survives a broken save', () => {
    const save = (change: (orbital: Record<string, unknown>) => void) => {
      const company = clone(begin());
      change(company.orbital as unknown as Record<string, unknown>);
      return readSave(writeSave({ company, seen: 0 }))?.company;
    };
    expect(save((one) => (one['food'] = 'much'))?.orbital).toBeUndefined();
    expect(
      save((one) => (one['walk'] = { plan: {}, choices: ['x'], end: null }))?.orbital?.walk,
    ).toBeNull();
    expect(
      save((one) => (one['event'] = { key: 'aliens', who: ['emil', null] }))?.orbital?.event,
    ).toBeNull();
    expect(save((one) => (one['visit'] = { guest: 'nobody' }))?.orbital?.visit).toBeNull();
    expect(
      save((one) => (one['residents'] = [{ person: 'nobody', since: 1 }]))?.orbital?.residents,
    ).toEqual([]);
    const gone = save((one) => (one['modules'] = ['castle']));
    expect(gone?.calendar.some(({ type }) => type.startsWith('orbital-'))).toBe(false);
    expect(corpsOf(gone as Company).crew).toHaveLength(TEAM.length);
  });
});

describe('guests', () => {
  const open = (seed = 5): Company => {
    const company = begin(seed);
    for (const key of ['power', 'cupola', 'dock'] as const) dockModule(company, key);
    supply(company);
    let now = company;
    for (let i = 0; i < 20 && lettersOf(now).length === 0; i++) {
      now = play(now, now.day + 10);
      if (now.orbital?.event) now = go(now, answerEvent(1));
      if (now.orbital?.told) now = go(now, closeEvent());
    }
    return now;
  };

  it('write after the first weeks, fly, complain, and write a review', () => {
    let company = open();
    const [guest] = lettersOf(company);
    if (!guest) throw new Error('No letters.');
    const before = company.money;
    company = go(company, signGuest(guest, ['zofia', 'odile']));
    expect(company.money).toBeGreaterThan(before + 1.5);
    company = go(company, answerWish(true));
    guestArrives(company);
    expect(isUp(company, 'zofia')).toBe(true);
    company = play(company, company.day + 5);
    expect(company.orbital?.visit?.stage).toBe('trouble');
    company = go(company, answerGuest(0));
    expect(refused(company, closeReview())).toBe('nothing-to-answer');
    for (let i = 0; i < 4; i++) company = play(company, company.day + 3);
    const end = company.orbital?.visit?.end;
    expect(end?.stars).toBeGreaterThan(0);
    expect(isUp(company, 'zofia')).toBe(false);
    company = go(company, closeReview());
    expect(company.orbital?.past).toHaveLength(1);
    expect(readSave(writeSave({ company, seen: 0 }))?.company.orbital?.past).toHaveLength(1);
  });

  it('need two seats and three free beds', () => {
    const company = open();
    const guest = lettersOf(company)[0] ?? 'opera';
    expect(signClosed(company, guest, ['zofia'])).toBe('orbital-two-seats');
    expect(signClosed(company, guest, ['zofia', 'emil'])).toBe('astronaut-away');
    expect(signClosed(company, guest, ['zofia', 'odile'])).toBeNull();
    moveIn(company, ['kenji']);
    expect(bedsOf(orbitalOf(company))).toBe(5);
    expect(signClosed(company, guest, ['zofia', 'odile'])).toBe('orbital-no-beds');
  });

  it('are easier with the right people beside them', () => {
    const company = open();
    for (const guest of GUESTS) {
      const people = Object.keys(ASTRONAUTS);
      expect(people.some((one) => fits(guest, one) === 1)).toBe(true);
      expect(people.some((one) => fits(guest, one) === -1)).toBe(true);
      expect(GUEST_INFOS[guest].pay).toBeGreaterThan(5);
    }
    const good = peace(company, 'opera', ['zofia', 'kenji']);
    corpsOf(company).crew.push(newAstronaut('maren', []));
    expect(peace(company, 'opera', ['maren', 'davi'])).toBeLessThan(good);
    const signed = clone(company);
    orbitalOf(signed).visit = {
      guest: 'opera',
      crew: ['zofia', 'kenji'],
      wish: true,
      stage: 'trouble',
      answer: null,
      end: null,
    };
    expect(visitChance(signed, 0)).toBeGreaterThan(visitChance(signed, 1));
  });
});

describe('the money', () => {
  it('pays for a good part of the Moon within two years, and is not needed for it', () => {
    const results = Array.from({ length: 12 }, (_, seed) => {
      let company = begin(seed);
      const first = company.money;
      const modules = [...MODULES.slice(1)];
      let guests = 0;
      let spent = MODULE_INFOS.living.price;
      let last = 0;
      while (company.day < 720) {
        company = live(company, company.day + 15);
        const { orbital } = company;
        if (!orbital) break;
        const next = modules[0];
        // A module every ten weeks. A rocket whose stage came home costs about 2 M.
        if (next && company.day > last + 70) {
          dockModule(company, next);
          modules.shift();
          spent += MODULE_INFOS[next].price + 2;
          last = company.day;
        }
        const guest = lettersOf(company)[0];
        if (guest && signClosed(company, guest, ['zofia', 'odile']) === null) {
          company = go(company, signGuest(guest, ['zofia', 'odile']));
          company = go(company, answerWish(true));
          guestArrives(company);
          spent += 3.5;
          const until = (stage: string) => {
            for (let i = 0; i < 9 && company.orbital?.visit?.stage !== stage; i++)
              company = play(company, company.day + 1);
          };
          until('trouble');
          company = go(company, answerGuest(0));
          until('home');
          company = go(company, closeReview());
          guests++;
        }
      }
      return { won: company.money - first - spent, guests };
    });
    const middle = results.map(({ won }) => won).toSorted((a, b) => a - b)[6] ?? 0;
    expect(middle).toBeGreaterThan(15);
    expect(middle).toBeLessThan(60);
    expect(STATION.reminds).toBeGreaterThan(30);
  });
});
