import { describe, expect, it } from 'vitest';
import { flyNext, nextFlight } from '../../src/game/company/company.ts';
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
