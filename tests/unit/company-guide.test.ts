import { describe, expect, it } from 'vitest';
import { flyNext, nextFlight, play, startCompany } from '../../src/game/company/company.ts';
import { sign } from '../../src/game/company/contracts.ts';
import { act } from '../../src/game/company/engine.ts';
import type { Change } from '../../src/game/company/engine.ts';
import {
  applicantsFor,
  areasOf,
  hireFirstTeam,
  lessonOf,
  nextStep,
} from '../../src/game/company/guide.ts';
import { placeBuilding } from '../../src/game/company/land.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import { toTheLaunch } from '../first-launch.ts';

describe('the next step', () => {
  it('leads a new player from empty land to the first launch', () => {
    const { company, steps } = toTheLaunch(1);
    expect(steps).toEqual([
      { kind: 'build', building: 'hall' },
      { kind: 'sign' },
      { kind: 'hire-builders' },
      { kind: 'hire-builders' },
      { kind: 'wait', why: 'works' },
      { kind: 'design', contract: company.contracts[0]!.id },
      { kind: 'build', building: 'office' },
      { kind: 'finish', craft: company.crafts[0]!.id },
    ]);
    expect(nextFlight(company)?.craft).toBe(company.crafts[0]!.id);
    const after = flyNext(company)!;
    expect(after.reports).toHaveLength(1);
    // Nothing has happened yet in the state that the player still sees.
    expect(company.reports).toHaveLength(0);
    expect(flyNext(company)).toEqual(after);
  });

  it('asks only for the next job right after the first flight', () => {
    const { company } = toTheLaunch(1);
    expect(nextStep(flyNext(company)!)).toEqual({ kind: 'sign' });
  });
});

describe('the guided first satellite', () => {
  it('has one task at a time, and one person to choose', () => {
    let company = startCompany('Test', 'normal', 5);
    const lessons = [lessonOf(company)];
    const take = (change: Change) => {
      const result = act(company, change);
      if (!result.ok) throw new Error(result.why);
      company = result.company;
      lessons.push(lessonOf(company));
    };
    take(placeBuilding('hall', 1));
    company = play(company, 15);
    lessons.push(lessonOf(company));
    take(sign(company.contracts[0]!.id));
    expect(applicantsFor(company, 'assembly').length).toBeGreaterThan(1);
    const chosen = applicantsFor(company, 'assembly')[1]!;
    take(hireFirstTeam(chosen));
    expect(company.teams.assembly).toMatchObject({ leader: { person: chosen }, size: 1 });
    expect(company.teams.engineering.leader).not.toBeNull();
    expect(lessons).toEqual(['hall', 'works', 'job', 'team', 'design']);
  });

  it('cannot fail, and opens the rest of the agency one area at a time', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { company } = toTheLaunch(seed);
      expect(lessonOf(company)).toBe('rocket');
      expect(areasOf(company)).toEqual([]);
      const after = flyNext(company)!;
      expect(after.reports[0]?.outcome).toBe('success');
      expect(lessonOf(after)).toBeNull();
      expect(areasOf(after)).toEqual(['jobs', 'craft', 'build']);
    }
  });
});

describe('a save', () => {
  it('comes back exactly as it was', () => {
    const { company } = toTheLaunch(2);
    expect(readSave(writeSave({ company, seen: 7 }))).toEqual({ company, seen: 7 });
  });

  it('is refused when it is broken, and never throws', () => {
    const { company } = toTheLaunch(3);
    const good = JSON.parse(writeSave({ company, seen: 0 })) as { company: object };
    const broken = [
      null,
      '',
      '{',
      '[]',
      'null',
      JSON.stringify({ ...good, version: 99 }),
      JSON.stringify({ ...good, seen: 'x' }),
      JSON.stringify({ ...good, company: { ...good.company, money: null } }),
      JSON.stringify({ ...good, company: { ...good.company, teams: {} } }),
      JSON.stringify({ ...good, company: { ...good.company, crafts: 3 } }),
      JSON.stringify({ ...good, company: { ...good.company, calendar: [{ type: 'nonsense' }] } }),
      JSON.stringify({
        ...good,
        company: { ...good.company, designs: [{ body: 'x', parts: {} }] },
      }),
    ];
    for (const text of broken) expect(readSave(text)).toBeNull();
  });
});
