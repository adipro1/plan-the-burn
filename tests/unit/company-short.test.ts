import { describe, expect, it } from 'vitest';
import { playGame, STYLES } from '../../scripts/chapter-one.ts';
import { BUILDINGS } from '../../src/data/company/buildings.ts';
import { MOMENTS } from '../../src/data/company/moments.ts';
import { TECHNOLOGIES } from '../../src/data/company/technologies.ts';
import { play } from '../../src/game/company/company.ts';
import { restOf, settle } from '../../src/game/company/contracts.ts';
import { act } from '../../src/game/company/engine.ts';
import type { Change } from '../../src/game/company/engine.ts';
import { launch, launchOffer } from '../../src/game/company/flight.ts';
import { GOOD_SIZE, isIdle, nextStep } from '../../src/game/company/guide.ts';
import { moneyLasts, rescueOptions, takeRescue } from '../../src/game/company/money.ts';
import { rankedRescues } from '../../src/game/company/rescue.ts';
import { runningProjects } from '../../src/game/company/research.ts';
import { readSave, writeSave } from '../../src/game/company/save.ts';
import type { Company } from '../../src/game/company/state.ts';

const quiet = (company: Company): Company => ({
  ...structuredClone(company),
  ...(company.crew && { crew: { ...structuredClone(company.crew), moment: null, told: null } }),
});
/** An agency out of a real game. */
function moment(fits: (company: Company) => boolean): Company {
  for (let seed = 1; seed < 20; seed++) {
    let found: Company | undefined;
    playGame(STYLES.curious, 'normal', seed, (company) => {
      if (!found && fits(company)) found = quiet(company);
    });
    if (found) return found;
  }
  throw new Error('There was no such day.');
}
const must = (company: Company, change: Change): Company => {
  const result = act(company, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
};
const readyOne = (company: Company) => company.crafts.find(({ stage }) => stage === 'ready');

describe('when money is short', () => {
  const ready = moment((one) => one.reports.length > 1 && readyOne(one) !== undefined);

  it('never leaves a finished satellite standing: the client pays the launch earlier', () => {
    const craft = readyOne(ready)!;
    const poor = { ...ready, money: 0.1 };
    const after = must(poor, launch(craft.id, { insured: false }));
    const { launch: price, control } = launchOffer(poor, craft);
    const paid = (one: Company) => one.contracts.find(({ id }) => id === craft.contract)!.paid;
    expect(after.money).toBeGreaterThanOrEqual(0);
    expect(after.money).toBeLessThan(0.1001);
    // Nothing is a present. The same money is missing after the flight.
    expect(paid(after) - paid(poor)).toBeCloseTo(price + control - 0.1, 1);
  });

  it('is said early, with the coming launch in mind', () => {
    expect(moneyLasts({ ...ready, money: 30 })).toBeNull();
    const days = moneyLasts({ ...ready, money: 1.3 });
    expect(days).toBeGreaterThan(0);
    expect(days).toBeLessThan(120);
    expect(moneyLasts({ ...ready, money: 0.5 })).toBe(0);
  });

  it('does not send anybody to hire people or to build', () => {
    const free = moment((one) => one.reports.length > 1 && isIdle(one));
    const lonely = structuredClone({ ...free, money: 0.3, crafts: [] });
    lonely.teams.assembly.size = 0;
    expect(['sign', 'design', 'free']).toContain(nextStep(lonely).kind);
  });

  it('always has a way out that takes nothing away', () => {
    let broke: Company = { ...ready, money: -0.6, rescue: true };
    const kinds: string[] = [];
    for (let time = 0; time < 8; time++) {
      const [best] = rankedRescues(broke).best;
      expect(best && 'gain' in best && best.kind !== 'sell').toBe(true);
      kinds.push(best!.kind);
      const helped = must(broke, takeRescue(best!));
      expect(helped.money).toBeGreaterThan(0);
      expect(helped.rescue).toBe(false);
      expect(readSave(writeSave({ company: helped, seen: 0 }))?.company).toEqual(helped);
      broke = { ...helped, money: -0.6, rescue: true };
    }
    expect(new Set(kinds)).toEqual(new Set(['contract', 'aunt', 'bet', 'early']));
  });

  it('gives Toni’s aunt a quarter of every pay until she has it back', () => {
    const owing = must(
      { ...ready, money: -0.6, rescue: true },
      takeRescue(
        rescueOptions({ ...ready, money: -0.6, rescue: true }).find((o) => o.kind === 'aunt')!,
      ),
    );
    const contract = owing.contracts.find(({ id }) => id === readyOne(owing)!.contract)!;
    const [money, owed] = [owing.money, owing.aunt!];
    expect(owed).toBeCloseTo(2.6);
    const due = settle(owing, contract.id, 'success');
    expect(owing.aunt).toBeCloseTo(owed - due / 4, 1);
    expect(owing.money - money).toBeCloseTo(due * 0.75, 1);
    expect(restOf(owing, contract)).toBeCloseTo(0);
  });
});

it('knows an idle agency from a busy one', () => {
  const busy = moment((one) => one.crafts.some(({ stage }) => stage === 'assembly'));
  expect(isIdle(busy)).toBe(false);
  const waiting = moment(
    (one) =>
      one.reports.length > 1 &&
      readyOne(one) !== undefined &&
      one.crafts.every(({ stage }) => stage === 'ready' || stage === 'gone') &&
      one.buildings.every(({ works }) => works === null) &&
      runningProjects(one).length === 0,
  );
  expect(isIdle(waiting)).toBe(true);
  // Scientists and builders are somebody too.
  const [first] = waiting.buildings;
  const works = { level: 2, ready: waiting.day + 40 } as const;
  expect(isIdle({ ...waiting, buildings: [{ ...first!, works }] })).toBe(false);
  const entry = { id: 1e6, day: waiting.day + 1, type: 'research', about: 0 };
  const about = TECHNOLOGIES['insulating-foil']!.number;
  const research = [{ technology: 'insulating-foil', done: 0, needed: 240 }];
  const calendar = [{ ...entry, about }, ...waiting.calendar];
  expect(isIdle({ ...waiting, research, calendar })).toBe(false);
  expect(isIdle(play(waiting, waiting.day + 3))).toBe(true);
});

it('has a desk for everybody whom Toni asks for', () => {
  const people = Object.values(GOOD_SIZE).reduce((sum, size) => sum + size, 0);
  expect(people).toBeLessThanOrEqual(BUILDINGS.office[1].room);
});

it('tells no story whose end is nothing', () => {
  for (const { choices } of Object.values(MOMENTS))
    for (const { ends } of choices)
      for (const { odds: _, ...end } of ends) expect(Object.keys(end).length).toBeGreaterThan(0);
});
