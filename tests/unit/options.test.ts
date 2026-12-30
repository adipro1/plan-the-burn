import { describe, expect, it } from 'vitest';
import { playGame, STYLES } from '../../scripts/chapter-one.ts';
import { startCompany } from '../../src/game/company/company.ts';
import { openOffers, sign } from '../../src/game/company/contracts.ts';
import { act } from '../../src/game/company/engine.ts';
import { lessonOf, nextStep } from '../../src/game/company/guide.ts';
import { placeBuilding, freePlots, ownPlots } from '../../src/game/company/land.ts';
import { POOR } from '../../src/game/company/money.ts';
import { optionsOf, stepAmong } from '../../src/game/company/options.ts';
import { setTeamSize } from '../../src/game/company/people.ts';
import { workNow } from '../../src/game/company/skips.ts';
import type { Company } from '../../src/game/company/state.ts';
import { optionsText } from '../../src/text/options.ts';

const moments: Company[] = [];
for (const style of Object.values(STYLES))
  for (const seed of [2, 5])
    playGame(style, 'normal', seed, (company) => {
      moments.push(structuredClone(company));
    });
const choices = moments.filter((one) => optionsOf(one).length > 0);

describe('the good things to do next', () => {
  it('are two or three, all different, and Toni’s own is among them', () => {
    expect(choices.length).toBeGreaterThan(20);
    for (const company of choices) {
      const options = optionsOf(company);
      const kinds = options.map(({ kind }) => kind);
      expect(options.length).toBeGreaterThan(1);
      expect(options.length).toBeLessThan(4);
      expect(new Set(kinds).size).toBe(kinds.length);
      expect(options).toContainEqual(nextStep(company));
    }
  });

  it('can all be done at once', () => {
    for (const company of choices)
      for (const step of optionsOf(company)) {
        if (step.kind === 'sign')
          expect(openOffers(company).some(({ id }) => act(company, sign(id)).ok)).toBe(true);
        if (step.kind === 'hire-builders')
          expect(
            act(company, setTeamSize('assembly', company.teams.assembly.size + 1)).ok ||
              company.teams.assembly.leader === null,
          ).toBe(true);
        if (step.kind === 'build' && freePlots(company) > 0) {
          const taken = company.buildings.map(({ plot }) => plot);
          const plot = ownPlots(company).find((one) => !taken.includes(one))!;
          expect(act(company, placeBuilding(step.building, plot)).ok).toBe(true);
        }
      }
  });

  it('are not there when only one thing makes sense', () => {
    expect(optionsOf(startCompany('Test', 'normal', 1))).toEqual([]);
    const single = ['wait', 'free', 'finish', 'roll-out', 'launch', 'fire', 'pad', 'enlarge'];
    for (const company of moments)
      if (lessonOf(company) || company.money < POOR || single.includes(nextStep(company).kind))
        expect(optionsOf(company)).toEqual([]);
  });

  it('come up right after the first satellite', () => {
    const first = moments.filter(
      (one) => one.reports.length === 1 && nextStep(one).kind === 'sign' && one.money >= POOR,
    );
    expect(first.length).toBeGreaterThan(0);
    expect(first.some((one) => optionsOf(one).length > 1)).toBe(true);
  });

  it('tell a screen what it was opened for', () => {
    for (const company of choices)
      for (const step of optionsOf(company)) expect(stepAmong(company, step.kind)).toEqual(step);
  });

  it('stand beside the work that already goes on', () => {
    const working = choices.filter(({ crafts }) => crafts.some(({ stage }) => stage === 'parts'));
    expect(working.length).toBeGreaterThan(0);
    for (const company of working) expect(workNow(company)?.days).toBeGreaterThanOrEqual(0);
    expect(workNow(startCompany('Test', 'normal', 1))).toBeNull();
  });

  it('have a short name and a reason each', () => {
    for (const company of choices)
      for (const { kind } of optionsOf(company)) {
        expect(optionsText.names[kind]?.length, kind).toBeLessThan(24);
        expect(optionsText.would[kind], kind).toBeTruthy();
      }
  });
});
