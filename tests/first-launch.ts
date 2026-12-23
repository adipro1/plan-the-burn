import { play, startCompany } from '../src/game/company/company.ts';
import { sign } from '../src/game/company/contracts.ts';
import { saveDesign } from '../src/game/company/design.ts';
import { act } from '../src/game/company/engine.ts';
import type { Change } from '../src/game/company/engine.ts';
import { launch } from '../src/game/company/flight.ts';
import { nextStep } from '../src/game/company/guide.ts';
import type { Step } from '../src/game/company/guide.ts';
import { placeBuilding } from '../src/game/company/land.ts';
import { hireLeader, setTeamSize } from '../src/game/company/people.ts';
import type { Company } from '../src/game/company/state.ts';
import { startCraft } from '../src/game/company/workshop.ts';
import { LEADERS } from '../src/data/company/leaders.ts';

const PARTS = { antenna: 'rod-antenna', battery: 'small-battery', panels: 'fixed-panels' };

function must(company: Company, change: Change): Company {
  const result = act(company, change);
  if (!result.ok) throw new Error(result.why);
  return result.company;
}

/** Plays from the first day until the first satellite is on its rocket, and notes each suggestion. */
export function toTheLaunch(seed: number): { company: Company; steps: Step[] } {
  const steps: Step[] = [];
  let company = startCompany('Test', 'normal', seed);
  const note = () => steps.push(nextStep(company));
  note();
  company = must(company, placeBuilding('hall', 1));
  note();
  const offer = company.contracts[0]!;
  company = must(company, sign(offer.id));
  note();
  for (const team of ['engineering', 'assembly'] as const) {
    const person = company.applicants.find((key) => LEADERS[key]?.team === team)!;
    company = must(company, hireLeader(team, person));
  }
  note();
  company = must(company, setTeamSize('assembly', 1));
  note();
  company = play(company, 15);
  note();
  company = must(company, saveDesign('First', 'small-satellite', PARTS));
  company = must(company, startCraft(company.designs[0]!.id, offer.id));
  note();
  for (let i = 0; i < 200 && company.crafts[0]!.stage !== 'ready'; i++)
    company = play(company, company.day + 1);
  note();
  company = must(company, launch(company.crafts[0]!.id, { insured: false }));
  return { company, steps };
}
