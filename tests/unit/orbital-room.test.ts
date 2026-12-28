import { describe, expect, it } from 'vitest';
import {
  EVENTS,
  type EventKey,
  GUESTS,
  MODULES,
  MODULE_JOBS,
  type ModuleKey,
  SITES_OUTSIDE,
  SUPPLY_JOBS,
} from '../../src/data/company/orbital.ts';
import { corpsOf, newAstronaut } from '../../src/game/company/astronauts/crew.ts';
import { startCompany } from '../../src/game/company/company.ts';
import { act } from '../../src/game/company/engine.ts';
import { flyWalk, planWalk } from '../../src/game/company/orbital/spacewalk.ts';
import { dockModule, orbitalOf, seeModule } from '../../src/game/company/orbital/station.ts';
import type { Company } from '../../src/game/company/state.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import { TURN, placeOf, roleOf, troubleAt } from '../../src/render/land/own/orbital/cast.ts';
import { secondsOf } from '../../src/render/land/own/orbital/walkPlan.ts';
import { createRandom } from '../../src/sim/rng.ts';
import { orbitalText as text } from '../../src/text/orbital.ts';

const KEYS = Object.keys(EVENTS) as EventKey[];
const STATIONS: readonly (readonly ModuleKey[])[] = [
  ['living'],
  ['living', 'greenhouse'],
  ['living', 'power', 'dock'],
  MODULES,
];

describe('who is where on the station', () => {
  it('puts nobody into a room that is not there, whatever happens', () => {
    for (const modules of STATIONS) {
      const people = ['ines', 'callum', 'priya'].map((key) => ({ key, mood: 0.7 }));
      const rooms = ['lab', ...modules];
      for (const key of [null, ...KEYS]) {
        const event = key && { key, day: 1, who: ['ines', 'callum'] as const };
        for (let turn = 0; turn < 12; turn++)
          for (let at = 0; at < people.length; at++)
            expect(rooms).toContain(
              roleOf({ modules, people, event, trouble: null }, at, turn * TURN).room,
            );
        const place = event && placeOf(event, modules);
        if (place) expect(rooms).toContain(place);
      }
      for (const guest of GUESTS) {
        const all = [...people, { key: guest, mood: 0.7 }];
        const found = roleOf({ modules, people: all, event: null, trouble: guest }, 3, 0);
        expect(rooms).toContain(found.room);
        expect(troubleAt(guest, modules)).toBe(found.room);
      }
    }
  });
  it('lets no two people float in the same place', () => {
    for (const modules of STATIONS)
      for (let count = 2; count <= (modules.includes('dock') ? 5 : 3); count++) {
        const people = Array.from({ length: count }, (_, i) => ({ key: String(i), mood: 0.7 }));
        for (let turn = 0; turn < 30; turn++) {
          const all = people.map((_, at) =>
            roleOf({ modules, people, event: null, trouble: null }, at, turn * TURN),
          );
          const places = new Set(all.map(({ room, x, y }) => `${room} ${String(x)} ${String(y)}`));
          expect(places.size, `${modules.join()} ${String(count)} ${String(turn)}`).toBe(count);
        }
      }
  });
});

describe('the film of a spacewalk', () => {
  it('takes about a minute, and never drags', () => {
    const lengths: number[] = [];
    for (const kind of SITES_OUTSIDE)
      for (let seed = 1; seed <= 60; seed++) {
        const dice = createRandom(seed);
        const plan = planWalk(kind, newAstronaut('emil', []), newAstronaut('kenji', []), dice);
        const said: string[] = [];
        let flight = flyWalk(plan, said);
        while (flight.next) {
          said.push(flight.next.crew);
          flight = flyWalk(plan, said);
        }
        // With five seconds to read and answer each question.
        lengths.push(
          flight.sections
            .filter(({ key }) => key !== 'ask')
            .reduce((all, { key, from, to }) => all + secondsOf(key, to - from), 0) +
            said.length * 5,
        );
      }
    const sorted = lengths.toSorted((a, b) => a - b);
    expect(sorted[Math.floor(sorted.length / 2)]).toBeGreaterThan(60);
    expect(sorted[Math.floor(sorted.length / 2)]).toBeLessThan(80);
    expect(sorted.at(-1)).toBeLessThan(95);
  });
});

describe('the words of the station', () => {
  it('has two answers for every event and a face for every guest', () => {
    for (const key of KEYS) {
      expect(text.events[key].answers).toHaveLength(2);
      for (const { name, well } of text.events[key].answers) {
        expect(name).not.toBe('');
        expect(well('Emil', 'Davi')).not.toMatch(/undefined|null|—/);
      }
    }
    for (const key of GUESTS) expect(JSON.stringify(text.guests.people[key])).not.toMatch(/—/);
  });
});

const reload = (company: Company) => readSave(writeSave({ company, seen: 0 }))?.company ?? company;
function docked() {
  const company = startCompany('Test', 'normal', 1);
  corpsOf(company).crew = [newAstronaut('emil', [])];
  dockModule(company, 'living');
  return company;
}

describe('a module that has arrived', () => {
  it('is shown once, also after a reload', () => {
    const again = reload(docked());
    expect(again.orbital?.fresh).toBe('living');
    const seen = act(again, seeModule());
    expect(seen.ok && seen.company.orbital?.fresh).toBeNull();
  });
  it('is forgotten when the save names one that does not hang there', () => {
    const company = docked();
    orbitalOf(company).fresh = 'dock';
    expect(reload(company).orbital?.fresh).toBeNull();
  });
  it('comes with a rocket job that has a mass, a price and a time', () => {
    for (const job of Object.values({ ...MODULE_JOBS, ...SUPPLY_JOBS }))
      expect(JSON.stringify(job)).not.toMatch(/null/);
    expect(Object.keys(MODULE_JOBS)).toHaveLength(MODULES.length);
  });
});
