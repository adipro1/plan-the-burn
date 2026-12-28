import { openJobs } from '../../game/company/guide.ts';
import { levelOf } from '../../game/company/land.ts';
import type { Contract, Craft } from '../../game/company/state.ts';
import { type useAgency } from '../../state/agencyStore.ts';

/** What stands in the workshop: something to build for a job, or a finished satellite to test. */
export type InWorkshop =
  | { readonly kind: 'build'; readonly contract: Contract }
  | { readonly kind: 'bench'; readonly craft: Craft };

/** What the workshop shows now, or null while the player is somewhere else. */
export function workshopNow(state: ReturnType<typeof useAgency.getState>): InWorkshop | null {
  const { company, screen, launchDay, result, after, designing, bench } = state;
  if (!company || screen !== 'craft' || company.rescue) return null;
  if (launchDay !== null || result !== null || after !== null) return null;
  const craft = company.crafts.find((one) => one.id === bench);
  if (craft && (craft.stage === 'ready' || craft.stage === 'testing'))
    return { kind: 'bench', craft };
  if (levelOf(company, 'hall') === 0) return null;
  const jobs = openJobs(company);
  // The first satellite is the only thing in the workshop, so nobody has to choose it.
  const contract =
    company.reports.length === 0 ? jobs[0] : jobs.find((one) => one.id === designing);
  return contract ? { kind: 'build', contract } : null;
}
