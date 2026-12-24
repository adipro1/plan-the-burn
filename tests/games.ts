import { playGame, STYLES } from '../scripts/chapter-one.ts';
import { openJobs } from '../src/game/company/guide.ts';
import { writeSave } from '../src/game/company/save.ts';
import type { Company } from '../src/game/company/state.ts';
import { startCompany } from '../src/game/company/company.ts';

/** Agencies at moments that show every screen, taken out of games that were played by the rules. */
const WANTED = {
  /** After the first flight. */
  young: (one: Company) => one.reports.length === 1,
  /** Every building, scientists at work, a job to build for. */
  busy: (one: Company) =>
    one.technologies.length >= 3 &&
    one.research.length > 0 &&
    openJobs(one).length > 0 &&
    one.money > 3,
  /** A finished satellite waits for its tests. */
  ready: (one: Company) =>
    one.reports.length > 3 && one.crafts.some(({ stage }) => stage === 'ready') && one.money > 2,
  /** Two people of the crew disagree. */
  scene: (one: Company) => one.reports.length > 2 && one.crew?.moment != null,
  late: (one: Company) =>
    one.contracts.some(
      ({ stage, deadline, mission }) =>
        stage === 'signed' && deadline === one.day && mission.startsWith('small'),
    ),
} as const satisfies Record<string, (company: Company) => boolean>;
export type Moment = keyof typeof WANTED;

const quiet = (company: Company): Company => ({
  ...company,
  ...(company.crew && { crew: { ...company.crew, moment: null, told: null } }),
});

const text = (company: Company) => writeSave({ company, seen: company.nextId });

/** Saves for the moments that can be found, as text for the browser's storage. */
export function saves(): Partial<Record<Moment | 'new' | 'poor', string>> {
  const found: Partial<Record<Moment, Company>> = {};
  for (const style of Object.values(STYLES))
    for (let seed = 1; seed < 9; seed++) {
      if (Object.keys(found).length === Object.keys(WANTED).length) break;
      playGame(style, 'normal', seed, (company) => {
        for (const [name, fits] of Object.entries(WANTED))
          if (!(name in found) && fits(company)) found[name as Moment] = structuredClone(company);
      });
    }
  return {
    new: text(startCompany('Test', 'normal', 7)),
    ...(found.busy && { poor: text(quiet({ ...found.busy, money: -0.6, rescue: true })) }),
    ...Object.fromEntries(
      Object.entries(found).map(([name, company]) => [
        name,
        text(name === 'scene' ? company : quiet(company)),
      ]),
    ),
  };
}
