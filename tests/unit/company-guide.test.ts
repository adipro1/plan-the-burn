import { describe, expect, it } from 'vitest';
import { flyNext, nextFlight, play, startCompany } from '../../src/game/company/company.ts';
import { sign } from '../../src/game/company/contracts.ts';
import { saveDesign } from '../../src/game/company/design.ts';
import { act } from '../../src/game/company/engine.ts';
import type { Change } from '../../src/game/company/engine.ts';
import { launch } from '../../src/game/company/flight.ts';
import { nextStep } from '../../src/game/company/guide.ts';
import { placeBuilding } from '../../src/game/company/land.ts';
import { hireLeader, setTeamSize } from '../../src/game/company/people.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';
import { startCraft } from '../../src/game/company/workshop.ts';
import { LEADERS } from '../../src/data/company/leaders.ts';

const PARTS = { antenna: 'rod-antenna', battery: 'small-battery', panels: 'fixed-panels' };

function must(company: Company, change: Change): Company {
  const result = act(company, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
}

/** Follows the suggestions from the first day up to the first launch day. */
function toTheLaunch(seed: number): Company {
  let company = startCompany('Test', 'normal', seed);
  expect(nextStep(company)).toEqual({ kind: 'build', building: 'hall' });
  company = must(company, placeBuilding('hall', 1));
  expect(nextStep(company).kind).toBe('sign');
  const offer = company.contracts[0]!;
  company = must(company, sign(offer.id));
  expect(nextStep(company).kind).toBe('hire-builders');
  for (const team of ['engineering', 'assembly'] as const) {
    const person = company.applicants.find((key) => LEADERS[key]?.team === team)!;
    company = must(company, hireLeader(team, person));
  }
  expect(nextStep(company).kind).toBe('hire-builders');
  company = must(company, setTeamSize('assembly', 1));
  expect(nextStep(company)).toEqual({ kind: 'wait', why: 'works' });
  company = play(company, 15);
  expect(nextStep(company)).toEqual({ kind: 'design', contract: offer.id });
  company = must(company, saveDesign('First', 'small-satellite', PARTS));
  company = must(company, startCraft(company.designs[0]!.id, offer.id));
  expect(nextStep(company)).toEqual({ kind: 'build', building: 'office' });
  for (let i = 0; i < 200 && company.crafts[0]!.stage !== 'ready'; i++)
    company = play(company, company.day + 1);
  const craft = company.crafts[0]!;
  expect(nextStep(company)).toEqual({ kind: 'finish', craft: craft.id });
  return must(company, launch(craft.id, { insured: false }));
}

describe('the next step', () => {
  it('leads a new player from empty land to the first launch', () => {
    const company = toTheLaunch(1);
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
    const company = toTheLaunch(2);
    expect(readSave(writeSave({ company, seen: 7 }))).toEqual({ company, seen: 7 });
  });

  it('is refused when it is broken, and never throws', () => {
    const company = toTheLaunch(3);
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
